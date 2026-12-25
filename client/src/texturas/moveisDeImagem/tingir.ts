import type { PinturaDoObjeto } from '../../lib/mobilia/pinturaDoObjeto'
import type { ImagemDoPacote } from '../desenhado/movel'

/**
 * TINGIR A IMAGEM NEUTRA (25/12/2026, a cor à escolha da Marinha): o estúdio entrega a pintura em cinza neutro (o cinza
 * `NEUTRO` é a tinta sem luz nem sombra) e a máscara, vermelho = corpo e verde = faixa. Cada ponto da pintura sai com a tinta
 * vezes a luz que o neutro mostra ali; o que a máscara não cobre fica como veio. A conta é na luz (linear), como a do
 * estúdio (`acabar.py`), e devolve uma imagem nova do mesmo tamanho.
 */

/** O cinza da pintura neutra, em luz linear. */
const NEUTRO = 0.5
/** Até onde a luz clareia a tinta; o que passa daí vira reflexo branco. */
const LUZ_MAXIMA = 1.35
const REFLEXO = 0.06
/** Um fio de luz branca na tinta escura: sem ele o azul-marinho e o preto perdem o volume. */
const VELADURA = 0.012

/** 0..255 -> luz linear. */
const LINEAR = Float32Array.from({ length: 256 }, (_, i) => {
  const c = i / 255
  return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4
})
const PASSOS = 4096
/** Luz linear 0..1 -> 0..255. */
const TELA = Uint8ClampedArray.from({ length: PASSOS + 1 }, (_, i) => {
  const c = i / PASSOS
  return Math.round(255 * (c <= 0.0031308 ? c * 12.92 : 1.055 * c ** (1 / 2.4) - 0.055))
})

const canais = (hex: string): readonly [number, number, number] => [LINEAR[Number.parseInt(hex.slice(1, 3), 16)], LINEAR[Number.parseInt(hex.slice(3, 5), 16)], LINEAR[Number.parseInt(hex.slice(5, 7), 16)]]

export function tingirImagem(neutra: ImagemDoPacote, mascara: ImagemDoPacote, { corpo, faixa }: PinturaDoObjeto): ImagemDoPacote {
  const px = new Uint8ClampedArray(neutra.px)
  if (mascara.w !== neutra.w || mascara.h !== neutra.h) return { ...neutra, px }
  const c = canais(corpo)
  const f = canais(faixa)
  for (let i = 0; i < px.length; i += 4) {
    const noCorpo = mascara.px[i] / 255
    const naFaixa = mascara.px[i + 1] / 255
    if (px[i + 3] === 0 || noCorpo + naFaixa === 0) continue
    const resto = Math.max(0, 1 - noCorpo - naFaixa)
    for (let k = 0; k < 3; k += 1) {
      const era = LINEAR[px[i + k]]
      const luz = era / NEUTRO
      const clara = Math.min(luz, LUZ_MAXIMA)
      const reflexo = REFLEXO * Math.max(0, luz - 1)
      const com = (tinta: number): number => tinta * clara + reflexo + VELADURA * luz * (1 - tinta)
      const sai = era * resto + noCorpo * com(c[k]) + naFaixa * com(f[k])
      px[i + k] = TELA[Math.min(PASSOS, Math.round(sai * PASSOS))]
    }
  }
  return { ...neutra, px }
}
