import type { ImagemDoPacote } from '../desenhado/movel'

/**
 * O DESENHO QUE REPETE (26/12/2026, o tapete do Cassino): esticado, o tapete ganha mais losangos em vez de losangos
 * deformados. A imagem do estúdio tem a beira fixa em volta (`beira`, em casas) e, no meio, módulos iguais (`modulo`). Aqui
 * se monta a imagem do tamanho pedido copiando os pixels: cantos, beiras e quantos módulos inteiros couberem. A sobra de
 * menos de um módulo é o esticar de sempre (`planejar.ts`), pequeno demais para se ver. Pura.
 */
export interface JeitoDeRepetir {
  readonly beira: number
  readonly modulo: number
}

export interface ImagemRepetida {
  readonly img: ImagemDoPacote
  /** O tamanho que a imagem montada cobre, em casas. */
  readonly largura: number
  readonly altura: number
}

/** Teto de módulos em cada lado: um tapete maior que isto estica, em vez de montar uma imagem gigante. */
const MODULOS_NO_MAXIMO = 48

function modulosQueCabem(casas: number, { beira, modulo }: JeitoDeRepetir): number {
  return Math.min(MODULOS_NO_MAXIMO, Math.max(1, Math.round((casas - 2 * beira) / modulo)))
}

/** De onde vem cada px do lado montado: a beira do começo, os módulos do meio em roda, a beira do fim. */
function origemDosPx(lado: number, beiraPx: number, moduloPx: number, modulos: number): Int32Array {
  const deUmModulo = lado - 2 * beiraPx
  const origem = new Int32Array(2 * beiraPx + modulos * moduloPx)
  for (let i = 0; i < origem.length; i += 1) {
    const noMeio = i - beiraPx
    origem[i] = noMeio < 0 ? i : noMeio >= modulos * moduloPx ? lado - (origem.length - i) : beiraPx + (noMeio % deUmModulo)
  }
  return origem
}

/** Metade da imagem, pela média de 2 x 2: o tapete grande visto de longe não monta milhões de px à toa. */
function pelaMetade(img: ImagemDoPacote): ImagemDoPacote {
  const w = img.w >> 1
  const h = img.h >> 1
  const px = new Uint8ClampedArray(w * h * 4)
  for (let y = 0; y < h; y += 1) {
    for (let x = 0; x < w; x += 1) {
      for (let k = 0; k < 4; k += 1) {
        const i = (2 * y * img.w + 2 * x) * 4 + k
        px[(y * w + x) * 4 + k] = (img.px[i] + img.px[i + 4] + img.px[i + img.w * 4] + img.px[i + img.w * 4 + 4]) / 4
      }
    }
  }
  return { ...img, w, h, px }
}

/**
 * A imagem montada para a pegada pedida. `partida` = as casas da imagem do estúdio, `pxPorCasa` = quantos px dela valem uma
 * casa e `pxDaTela` = quantos a camada vai ter: a imagem encolhe pela metade enquanto sobrar o dobro.
 */
export function repetirImagem(
  original: ImagemDoPacote,
  jeito: JeitoDeRepetir,
  partida: { readonly largura: number; readonly altura: number },
  pedido: { readonly casasW: number; readonly casasH: number },
  pxPorCasa: number,
  pxDaTela: number,
): ImagemRepetida & { readonly pxPorCasa: number } {
  let img = original
  let escala = pxPorCasa
  while (escala / 2 >= pxDaTela && escala / 2 >= 16 && img.w % 2 === 0 && img.h % 2 === 0) {
    img = pelaMetade(img)
    escala /= 2
  }
  const colunas = modulosQueCabem(pedido.casasW, jeito)
  const linhas = modulosQueCabem(pedido.casasH, jeito)
  // A margem transparente em volta da pegada anda com a beira.
  const margemX = (img.w - partida.largura * escala) / 2
  const margemY = (img.h - partida.altura * escala) / 2
  const deX = origemDosPx(img.w, Math.round(margemX + jeito.beira * escala), Math.round(jeito.modulo * escala), colunas)
  const deY = origemDosPx(img.h, Math.round(margemY + jeito.beira * escala), Math.round(jeito.modulo * escala), linhas)
  const de = new Uint32Array(img.px.buffer.slice(img.px.byteOffset, img.px.byteOffset + img.px.byteLength))
  const para = new Uint32Array(deX.length * deY.length)
  for (let y = 0; y < deY.length; y += 1) {
    const linha = deY[y] * img.w
    const onde = y * deX.length
    for (let x = 0; x < deX.length; x += 1) para[onde + x] = de[linha + deX[x]]
  }
  return {
    img: { ...img, w: deX.length, h: deY.length, px: new Uint8ClampedArray(para.buffer) },
    largura: 2 * jeito.beira + colunas * jeito.modulo,
    altura: 2 * jeito.beira + linhas * jeito.modulo,
    pxPorCasa: escala,
  }
}
