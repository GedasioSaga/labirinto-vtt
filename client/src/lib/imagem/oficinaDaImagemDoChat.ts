import { ENVIO_MAX_BYTES, LADO_DA_GRANDE, LADO_DA_MINIATURA, ORIGEM_MAX_BYTES, recusaDaOrigem, type RecorteDaImagem, type RecusaDaImagem } from '../../regras/imagemDoChat'

/**
 * A OFICINA da imagem do chat: abre a imagem, reduz e desenha de novo, no mestre e na página do jogador. O arquivo que sai
 * é outro: sem os metadados do original (lugar, aparelho, autor), parado se era GIF, e do tamanho da mesa.
 */

/** A imagem pronta: a que abre na tela toda e a da conversa. */
export interface ImagemReduzida {
  grande: Blob
  mini: Blob
  largura: number
  altura: number
}

/** A recusa com o motivo, para a tela dizer a frase de `fraseDaRecusa`. */
export class ErroDaImagem extends Error {
  constructor(readonly recusa: RecusaDaImagem) {
    super(recusa)
  }
}

/**
 * Da melhor para a mais leve: a primeira que couber no envio vale. A primeira não é a 0,85 do retrato nem a 0,86 do documento
 * e do puzzle: quase sempre a mesma foto lá e aqui vira dois arquivos. Quando vira um só, quem impede o chat de apagar o do
 * outro é `listaDasImagensDoChat.ts`.
 */
const QUALIDADES = [0.84, 0.7, 0.55] as const
const QUALIDADE_DA_MINIATURA = 0.75
/** O fundo de quem não tem transparência (o JPEG do Safari): o escuro da conversa, e não o preto do canvas. */
const FUNDO_SEM_TRANSPARENCIA = '#16161c'

function desenhar(fonte: CanvasImageSource, largura: number, altura: number, fundo: string | null): HTMLCanvasElement {
  const canvas = document.createElement('canvas')
  canvas.width = Math.max(1, Math.round(largura))
  canvas.height = Math.max(1, Math.round(altura))
  const ctx = canvas.getContext('2d')
  if (ctx === null) throw new ErroDaImagem('estragada')
  if (fundo !== null) {
    ctx.fillStyle = fundo
    ctx.fillRect(0, 0, canvas.width, canvas.height)
  }
  ctx.imageSmoothingQuality = 'high'
  ctx.drawImage(fonte, 0, 0, canvas.width, canvas.height)
  return canvas
}

const paraBlob = (canvas: HTMLCanvasElement, tipo: string, qualidade: number): Promise<Blob | null> => new Promise((resolve) => canvas.toBlob(resolve, tipo, qualidade))

/** Em WebP; o navegador que não sabe gravar WebP devolve PNG (pesado), e aí vai em JPEG, sobre o fundo da conversa. */
async function codificar(canvas: HTMLCanvasElement, qualidade: number): Promise<Blob> {
  const webp = await paraBlob(canvas, 'image/webp', qualidade)
  if (webp !== null && webp.type === 'image/webp') return webp
  const jpeg = await paraBlob(desenhar(canvas, canvas.width, canvas.height, FUNDO_SEM_TRANSPARENCIA), 'image/jpeg', qualidade)
  if (jpeg === null) throw new ErroDaImagem('estragada')
  return jpeg
}

/** Só o pedaço, em tamanho cheio: cortado antes de reduzir, ele sai nítido, e o resto da imagem não vai em arquivo nenhum. */
function cortar(bitmap: ImageBitmap, { x, y, largura, altura, redondo }: RecorteDaImagem): HTMLCanvasElement {
  const canvas = document.createElement('canvas')
  canvas.width = Math.max(1, Math.round(bitmap.width * largura))
  canvas.height = Math.max(1, Math.round(bitmap.height * altura))
  const ctx = canvas.getContext('2d')
  if (ctx === null) throw new ErroDaImagem('estragada')
  if (redondo) {
    ctx.beginPath()
    ctx.ellipse(canvas.width / 2, canvas.height / 2, canvas.width / 2, canvas.height / 2, 0, 0, Math.PI * 2)
    ctx.clip()
  }
  ctx.drawImage(bitmap, bitmap.width * x, bitmap.height * y, bitmap.width * largura, bitmap.height * altura, 0, 0, canvas.width, canvas.height)
  return canvas
}

async function reduzirAte(fonte: ImageBitmap | HTMLCanvasElement, lado: number): Promise<{ blob: Blob; largura: number; altura: number }> {
  const escala = Math.min(1, lado / Math.max(fonte.width, fonte.height))
  const canvas = desenhar(fonte, fonte.width * escala, fonte.height * escala, null)
  for (const qualidade of QUALIDADES) {
    const blob = await codificar(canvas, qualidade)
    if (blob.size <= ENVIO_MAX_BYTES) return { blob, largura: canvas.width, altura: canvas.height }
  }
  // Chuvisco puro pode não caber nem na mais leve: diminui e tenta de novo. O lado cai a cada volta, então sempre acaba.
  return reduzirAte(fonte, Math.round(Math.max(canvas.width, canvas.height) * 0.75))
}

/** Abre os bytes e devolve as duas imagens novas, só com o pedaço de `recorte` se houver um. Lança `ErroDaImagem` com o motivo. */
export async function reduzirImagemDoChat(fonte: Blob, recorte?: RecorteDaImagem): Promise<ImagemReduzida> {
  // O peso antes de ler: um vídeo arrastado por engano não entra inteiro na memória.
  if (fonte.size > ORIGEM_MAX_BYTES) throw new ErroDaImagem('grande')
  const recusa = recusaDaOrigem(new Uint8Array(await fonte.arrayBuffer()))
  if (recusa !== null) throw new ErroDaImagem(recusa)
  let bitmap: ImageBitmap
  try {
    // Já de pé: a foto de celular diz a rotação nos metadados, que não vão junto.
    bitmap = await createImageBitmap(fonte)
  } catch {
    throw new ErroDaImagem('estragada')
  }
  try {
    const inteira = recorte === undefined ? bitmap : cortar(bitmap, recorte)
    const { blob: grande, largura, altura } = await reduzirAte(inteira, LADO_DA_GRANDE)
    const escala = Math.min(1, LADO_DA_MINIATURA / Math.max(largura, altura))
    const mini = await codificar(desenhar(inteira, largura * escala, altura * escala, null), QUALIDADE_DA_MINIATURA)
    return { grande, mini, largura, altura }
  } finally {
    bitmap.close()
  }
}
