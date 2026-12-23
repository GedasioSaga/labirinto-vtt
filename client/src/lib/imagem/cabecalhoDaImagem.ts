import { tipoDosBytes, type TipoDeMidia } from '../midia'

/**
 * As medidas de uma imagem lidas do CABEÇALHO, sem decodificar: um arquivo de 1 KB pode dizer que tem 60000x60000, e abrir
 * esse arquivo já trava a tela. Só os quatro formatos da mesa. `medidas` nulas = a assinatura é boa, mas o miolo não.
 */
export interface CabecalhoDaImagem {
  tipo: TipoDeMidia
  medidas: { largura: number; altura: number } | null
}

export function bytesDoCabecalho(bytes: Uint8Array): CabecalhoDaImagem | null {
  const tipo = tipoDosBytes(bytes)
  if (tipo === null) return null
  const vista = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength)
  const medidas = LEITORES[tipo](vista)
  return { tipo, medidas: medidas !== null && medidas.largura > 0 && medidas.altura > 0 ? medidas : null }
}

type Medidas = { largura: number; altura: number } | null

const LEITORES: Record<TipoDeMidia, (vista: DataView) => Medidas> = { png: doPng, jpg: doJpg, gif: doGif, webp: doWebp }

/** O IHDR é sempre o primeiro bloco do PNG. */
function doPng(vista: DataView): Medidas {
  if (vista.byteLength < 24 || vista.getUint32(12) !== 0x49484452) return null
  return { largura: vista.getUint32(16), altura: vista.getUint32(20) }
}

/** Anda pelos segmentos até o SOF, que tem as medidas; os outros (EXIF, miniatura embutida, perfil de cor) são pulados. */
function doJpg(vista: DataView): Medidas {
  let i = 2
  while (i + 9 < vista.byteLength) {
    if (vista.getUint8(i) !== 0xff) return null
    const marca = vista.getUint8(i + 1)
    // Preenchimento entre segmentos.
    if (marca === 0xff) {
      i += 1
      continue
    }
    // Marca sem tamanho (enchimento, TEM, reinício, começo e fim) não aparece antes da medida num JPEG de verdade. Ler um tamanho
    // depois dela leva a uma medida falsa, e quem abre a imagem lê a verdadeira.
    if (marca <= 0x01 || (marca >= 0xd0 && marca <= 0xd9)) return null
    // SOF0 a SOF15, menos DHT (C4), JPG (C8) e DAC (CC), que dividem a faixa.
    if (marca >= 0xc0 && marca <= 0xcf && marca !== 0xc4 && marca !== 0xc8 && marca !== 0xcc) return { altura: vista.getUint16(i + 5), largura: vista.getUint16(i + 7) }
    const tamanho = vista.getUint16(i + 2)
    if (tamanho < 2) return null
    i += 2 + tamanho
  }
  return null
}

/** A tela do GIF e o primeiro quadro: há navegador que cresce a tela até caber o quadro. Vale a maior das duas. */
function doGif(vista: DataView): Medidas {
  if (vista.byteLength < 13) return null
  const largura = vista.getUint16(6, true)
  const altura = vista.getUint16(8, true)
  const marcas = vista.getUint8(10)
  let i = 13 + ((marcas & 0x80) === 0 ? 0 : 3 * 2 ** ((marcas & 0x07) + 1))
  while (i + 10 < vista.byteLength) {
    const bloco = vista.getUint8(i)
    if (bloco === 0x2c) {
      return {
        largura: Math.max(largura, vista.getUint16(i + 1, true) + vista.getUint16(i + 5, true)),
        altura: Math.max(altura, vista.getUint16(i + 3, true) + vista.getUint16(i + 7, true)),
      }
    }
    if (bloco !== 0x21) return null
    // Extensão: rótulo e, depois, pedaços com o próprio tamanho até o de tamanho zero.
    i += 2
    while (i < vista.byteLength && vista.getUint8(i) !== 0) i += 1 + vista.getUint8(i)
    i += 1
  }
  return null
}

/** Os três sabores do WebP: com perda (VP8), sem perda (VP8L) e estendido (VP8X: transparência, animação). */
function doWebp(vista: DataView): Medidas {
  if (vista.byteLength < 30) return null
  const sabor = String.fromCharCode(vista.getUint8(12), vista.getUint8(13), vista.getUint8(14), vista.getUint8(15))
  if (sabor === 'VP8X') return { largura: 1 + tres(vista, 24), altura: 1 + tres(vista, 27) }
  if (sabor === 'VP8L') {
    if (vista.getUint8(20) !== 0x2f) return null
    const bits = vista.getUint32(21, true)
    return { largura: 1 + (bits & 0x3fff), altura: 1 + ((bits >>> 14) & 0x3fff) }
  }
  if (sabor !== 'VP8 ' || vista.getUint8(23) !== 0x9d || vista.getUint8(24) !== 0x01 || vista.getUint8(25) !== 0x2a) return null
  return { largura: vista.getUint16(26, true) & 0x3fff, altura: vista.getUint16(28, true) & 0x3fff }
}

/** Inteiro de 24 bits, do menor byte para o maior. */
function tres(vista: DataView, i: number): number {
  return vista.getUint8(i) | (vista.getUint8(i + 1) << 8) | (vista.getUint8(i + 2) << 16)
}
