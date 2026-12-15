import { escolherImagemDoItem, type CaminhoDaImagem } from '../../lib/imagemDoItem'
import { guardarMidia } from '../../lib/midiaNoDisco'

/**
 * A IMAGEM DE UM DOCUMENTO (a da página e a do papel "Imagem própria"; plano
 * dos puzzles, §1.1 e §5.2): vai para a mídia da mesa reduzida a 1200 px no
 * lado maior, em WebP, e o documento guarda só `midia:<id>`. O caminho de
 * escolha é o da imagem do item, com outro tamanho (como o fundo do puzzle).
 */
const LADO_MAX = 1200
const QUALIDADE = 0.86

async function emWebp(fonte: Blob): Promise<Blob> {
  const bitmap = await createImageBitmap(fonte)
  const escala = Math.min(1, LADO_MAX / Math.max(bitmap.width, bitmap.height))
  const canvas = document.createElement('canvas')
  canvas.width = Math.max(1, Math.round(bitmap.width * escala))
  canvas.height = Math.max(1, Math.round(bitmap.height * escala))
  const ctx = canvas.getContext('2d')
  if (ctx === null) throw new Error('não deu para preparar a imagem (sem canvas)')
  ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height)
  bitmap.close()
  return new Promise((resolve, reject) => {
    canvas.toBlob((blob) => (blob === null ? reject(new Error('não deu para gravar a imagem em WebP')) : resolve(blob)), 'image/webp', QUALIDADE)
  })
}

const CAMINHO: CaminhoDaImagem = { reduzir: emWebp, guardar: guardarMidia }

/** "Escolher imagem": `null` = cancelou; lança com a frase pronta. */
export function escolherImagemDoDocumento(): Promise<string | null> {
  return escolherImagemDoItem(undefined, CAMINHO)
}

/** Os tipos de arquivo de imagem que o documento aceita: a foto ao lado e o retrato do cartaz (o escolher, o arrastar e o colar). */
const LISTA_DOS_TIPOS_DE_IMAGEM = ['image/png', 'image/jpeg', 'image/webp', 'image/gif'] as const
export const TIPOS_DE_IMAGEM: ReadonlySet<string> = new Set(LISTA_DOS_TIPOS_DE_IMAGEM)
/** O `accept` do campo de arquivo da foto e do cartaz. */
export const ACEITA_IMAGEM = LISTA_DOS_TIPOS_DE_IMAGEM.join(',')

/**
 * A FOTO AO LADO (protótipo `docs/design/documentos-foto/prototipo.html`): o
 * arquivo do campo "Escolher a foto" segue o mesmo caminho (WebP de até 1200
 * px, na mídia da mesa), com teto e frases próprios. Foto de celular passa de
 * 2 MB fácil, e ela é reduzida de qualquer jeito: o teto da entrada é 12 MB.
 */
export const FOTO_MAX_BYTES = 12 * 1024 * 1024
export const FOTO_NAO_E_IMAGEM = 'Essa imagem não é PNG, JPG, WebP nem GIF.'
export const FOTO_GRANDE_DEMAIS = 'Essa foto passa de 12 MB. Escolha uma menor.'
export const FOTO_NAO_ABRE = 'Não deu para abrir essa imagem. Escolha outra.'

/** A foto escolhida, reduzida e guardada: devolve a `midia:<id>`. Confere tipo e tamanho antes de decodificar; lança com a frase pronta. */
export async function fotoDoArquivo(arquivo: Blob, caminho: CaminhoDaImagem = CAMINHO): Promise<string> {
  if (!TIPOS_DE_IMAGEM.has(arquivo.type)) throw new Error(FOTO_NAO_E_IMAGEM)
  if (arquivo.size > FOTO_MAX_BYTES) throw new Error(FOTO_GRANDE_DEMAIS)
  let reduzida: Blob
  try {
    reduzida = await caminho.reduzir(arquivo)
  } catch {
    // Arquivo com a extensão certa e o miolo estragado: o navegador não decodifica.
    throw new Error(FOTO_NAO_ABRE)
  }
  return caminho.guardar(new Uint8Array(await reduzida.arrayBuffer()))
}
