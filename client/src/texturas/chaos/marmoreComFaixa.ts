import { empacotar, fbm, hash, luz, misturar, passoSuave, rgb, valor, type Rgb } from '../ruido'
import { corDoMarmore } from './marmore'

/**
 * MÁRMORE COM FAIXA (29/12/2026, a sala de rádio; cartão Pisos de pedra): o Mármore de sempre, com as mesmas placas e os mesmos veios, e uma
 * faixa de pedra azul embutida no meio de cada casa, de ponta a ponta. O mestre pinta um corredor de uma casa e a faixa corre por ele; na
 * sala inteira, as faixas saem paralelas, uma por casa.
 *
 * Na forma de partida a faixa corre DEITADA; a forma EM PÉ é o mesmo ladrilho de lado, para o corredor que sobe (como a faixa de pedestres).
 *
 * A pedra azul é clara e a faixa é estreita de propósito: o portão da biblioteca (`embutidas.test.ts`, desvio da luz até 0,09) não deixa uma
 * cor escura ocupar mais que um fio num chão branco, e o piso é fundo, não desenho.
 */

const CASAS = 8
/** A pedra azul e a nuvem mais funda dela. */
const AZUL: Rgb = rgb('#829ec0')
const AZUL_FUNDO: Rgb = rgb('#7290b5')
/** O rejunte entre a pedra azul e o mármore. */
const REJUNTE: Rgb = rgb('#a9a9a6')
/** Meia largura da faixa e do rejunte, e a beira macia, em casas. */
const FAIXA = { meia: 0.082, rejunte: 0.014, macio: 0.006 } as const

function naVolta(t: number): number {
  return t - Math.floor(t)
}

/** A cor no ponto (uu, vv) do ladrilho: a faixa corre ao comprido de `uu`. A forma em pé chama com u e v trocados. */
function faixa(uu: number, vv: number): number {
  const marmore = corDoMarmore(uu, vv)
  const y = vv * CASAS
  const linha = Math.floor(y)
  const fora = Math.abs(y - linha - 0.5)
  const { meia, rejunte, macio } = FAIXA
  if (fora > meia + rejunte + macio) return empacotar(marmore)
  // Cada pedra da faixa tem duas casas, e a emenda dela cai no meio da placa de mármore.
  const x = (uu * CASAS) / 2
  const pedra = Math.floor(x)
  const nuvem = passoSuave(-0.35, 0.6, fbm(uu, vv, 20, 3, 2902))
  let azul = misturar(AZUL, AZUL_FUNDO, nuvem * 0.7)
  azul = luz(azul, (hash(linha * CASAS + pedra, 0, 2901) - 0.5) * 0.03 + (valor(uu * 256, vv * 256, 256, 2903) - 0.5) * 0.02)
  const emenda = Math.min(x - pedra, 1 - (x - pedra)) * 2
  azul = misturar(azul, REJUNTE, passoSuave(rejunte, rejunte / 2, emenda) * 0.8)
  const comRejunte = misturar(marmore, REJUNTE, passoSuave(meia + rejunte + macio, meia + rejunte - macio, fora) * 0.75)
  return empacotar(misturar(comRejunte, azul, passoSuave(meia + macio, meia - macio, fora)))
}

/** MÁRMORE COM FAIXA deitada (para o corredor que corre de lado). */
export function texturaMarmoreComFaixa(u: number, v: number): number {
  return faixa(naVolta(u), naVolta(v))
}

/** MÁRMORE COM FAIXA em pé (para o corredor que corre de cima para baixo): o mesmo ladrilho, de lado. */
export function texturaMarmoreComFaixaEmPe(u: number, v: number): number {
  return faixa(naVolta(v), naVolta(u))
}
