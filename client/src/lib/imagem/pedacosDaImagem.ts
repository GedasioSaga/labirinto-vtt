import { PEDACO_CARACTERES } from '../../regras/imagemDoChat'

/** Quantos bytes viram um pedaço inteiro de base64 (3 bytes = 4 letras). */
const BYTES_POR_PEDACO = (PEDACO_CARACTERES / 4) * 3
/** `String.fromCharCode` com a lista inteira estoura a pilha. */
const BYTES_POR_VEZ = 8_192

function emBase64(bytes: Uint8Array): string {
  let texto = ''
  for (let i = 0; i < bytes.length; i += BYTES_POR_VEZ) texto += String.fromCharCode(...bytes.subarray(i, i + BYTES_POR_VEZ))
  return btoa(texto)
}

/** A imagem reduzida em pedaços que cabem, cada um, numa mensagem do jogador. */
export async function emPedacos(imagem: Blob): Promise<string[]> {
  const bytes = new Uint8Array(await imagem.arrayBuffer())
  const pedacos: string[] = []
  for (let i = 0; i < bytes.length; i += BYTES_POR_PEDACO) pedacos.push(emBase64(bytes.subarray(i, i + BYTES_POR_PEDACO)))
  return pedacos
}

/** O contrário, no mestre. `null` = os pedaços não são base64 de verdade. */
export function dosPedacos(pedacos: readonly string[]): Uint8Array<ArrayBuffer> | null {
  try {
    const partes = pedacos.map((pedaco) => atob(pedaco))
    const bytes = new Uint8Array(partes.reduce((soma, parte) => soma + parte.length, 0))
    let fim = 0
    for (const parte of partes) {
      for (let i = 0; i < parte.length; i += 1) bytes[fim + i] = parte.charCodeAt(i)
      fim += parte.length
    }
    return bytes
  } catch {
    return null
  }
}
