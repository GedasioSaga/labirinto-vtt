import { ORIGEM_MAX_BYTES, recusaDaOrigem } from '../../regras/imagemDoChat'
import { computeResampleDimensions } from '../imageResample'
import { MIDIA_MAX_BYTES, tipoDosBytes } from '../midia'

/**
 * A IMAGEM DO RETRATO DO VERBETE, do arquivo escolhido (ou colado) aos bytes que
 * vão para `midia/`: a que já cabe vai como veio, e a grande encolhe para 1600 px
 * no lado maior, que enche a tela de quem abre o cartão sem pesar no Prelúdio.
 * Nada é gravado aqui.
 */

const LADO_MAX = 1600
const QUALIDADE = 0.9

const NAO_ABRIU = 'Esse arquivo não abriu como imagem. Use PNG, JPG, WebP ou GIF.'
const GRANDE_DEMAIS = `Essa imagem é grande demais para abrir aqui (até ${ORIGEM_MAX_BYTES / (1024 * 1024)} MB). Diminua e tente de novo.`

export type RetratoPreparado = { readonly ok: true; readonly bytes: Uint8Array; readonly extensao: string } | { readonly ok: false; readonly motivo: string }

function recusado(motivo: string): RetratoPreparado {
  return { ok: false, motivo }
}

async function emWebp(bitmap: ImageBitmap): Promise<Uint8Array | null> {
  const { width, height } = computeResampleDimensions(bitmap.width, bitmap.height, LADO_MAX)
  const canvas = document.createElement('canvas')
  // A tira muito comprida encolhe até 0 px no lado curto, e canvas de 0 px não grava.
  canvas.width = Math.max(1, width)
  canvas.height = Math.max(1, height)
  const ctx = canvas.getContext('2d')
  if (ctx === null) return null
  ctx.imageSmoothingQuality = 'high'
  ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height)
  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/webp', QUALIDADE))
  return blob === null ? null : new Uint8Array(await blob.arrayBuffer())
}

/** Os bytes prontos para gravar, ou o motivo para a tela. Nunca lança. */
export async function prepararRetrato(fonte: Blob): Promise<RetratoPreparado> {
  // O peso antes de ler: um vídeo escolhido por engano não entra inteiro na memória.
  if (fonte.size > ORIGEM_MAX_BYTES) return recusado(GRANDE_DEMAIS)
  let bitmap: ImageBitmap | null = null
  try {
    const bytes = new Uint8Array(await fonte.arrayBuffer())
    // As medidas saem do cabeçalho: abrir uma imagem gigante já trava a tela.
    const recusa = recusaDaOrigem(bytes)
    if (recusa !== null) return recusado(recusa === 'grande' ? GRANDE_DEMAIS : NAO_ABRIU)
    bitmap = await createImageBitmap(fonte)
    const tipo = tipoDosBytes(bytes)
    if (tipo !== null && bytes.length <= MIDIA_MAX_BYTES && Math.max(bitmap.width, bitmap.height) <= LADO_MAX) return { ok: true, bytes, extensao: tipo }
    const reduzida = await emWebp(bitmap)
    // O navegador que não grava WebP devolve PNG: o nome do arquivo segue os bytes.
    return reduzida === null ? recusado(NAO_ABRIU) : { ok: true, bytes: reduzida, extensao: tipoDosBytes(reduzida) ?? 'webp' }
  } catch {
    return recusado(NAO_ABRIU)
  } finally {
    bitmap?.close()
  }
}
