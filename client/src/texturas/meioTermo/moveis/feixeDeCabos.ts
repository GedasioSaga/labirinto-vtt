/**
 * FEIXE DE CABOS visto de cima (29/12/2026): os cabos grossos que descem do teto juntos, presos por um aro de latão, e se abrem no chão para
 * todo lado, cada um com a presilha dele. O `feixeDeCanos` da fábrica corre deitado; este sobe.
 *
 * Material: nenhum. O que tem canos de cobre e o partido moram em `versoes/feixeDeCabosVersoes.ts`.
 */
import type { Rgb } from '../../ruido'
import { naPegada } from './apoioDaCasaEDoHospital'
import { GRAFITE } from './apoioDaDelegacia'
import type { Obra } from './apoioDaLoja'
import { acaso } from './apoioDoLaboratorioEDaObra'
import { aro, CHAPA, COBRE, DE_LATAO, DO_PONTEIRO, LATAO, LATAO_FUNDO, MARINHO } from './apoioDaTransmissao'
import { cadeia, caixa, elipse, type Ponto } from './formas'

const COR_DO_CABO: readonly Rgb[] = [GRAFITE, MARINHO, GRAFITE, [0x7a, 0x5e, 0x4c], GRAFITE, DO_PONTEIRO, CHAPA, MARINHO, GRAFITE]
/** Onde cada cabo passa no feixe, e a grossura dele. */
const NO_FEIXE: readonly (readonly [number, number, number])[] = [[0, 0, 3.8], [6.4, 1.2, 3], [2.6, 6.2, 3.2], [-4.4, 5, 2.8], [-6.6, -1.4, 3.2], [-2, -6.4, 2.8], [4.6, -4.8, 3], [9, -2.6, 1.9], [-8, 4, 1.8]]

/** Os cabos no chão: saem do pé do feixe em curva e acabam na beira da peça. */
export function porCabosNoChao(o: Obra, quais: readonly number[]): void {
  for (const i of quais) {
    const ang = (i / NO_FEIXE.length) * Math.PI * 2 + 0.3
    const curva = acaso(i + 40) > 0.5 ? 0.5 : -0.5
    const ponto = (longe: number, desvio: number): Ponto => [Math.cos(ang + desvio) * longe, Math.sin(ang + desvio) * longe]
    const pontos = [ponto(6, 0), ponto(13, curva * 0.3), ponto(19.4, curva * 0.8), ponto(25.4, curva * 0.9)]
    o.bloco(cadeia(pontos, 1.7), 0, 3, COR_DO_CABO[i], 1 + i, { contorno: 0.42, bisel: 1 })
    const [px, py] = pontos[2]
    o.em(px, py, ang + curva * 1.2).bloco(caixa(-1.4, -3.2, 1.4, 3.2, 0.8), 2, 4, LATAO_FUNDO, 14 + i, { camada: 2, contorno: 0.42 })
  }
}

/** O feixe em pé, do chão até `alto`, com os aros que o prendem. `cortado` = as pontas em alturas desiguais. */
export function porFeixe(o: Obra, alto: number, quais: readonly number[], cortado = false): void {
  for (const i of quais) {
    const [x, y, r] = NO_FEIXE[i]
    const ate = cortado ? alto * (0.4 + acaso(i + 3) * 0.6) : alto
    o.bloco(elipse(x, y, r, r), 0, ate, COR_DO_CABO[i], 30 + i, { camada: 3, bisel: 1.2, contorno: 0.44, pincel: cortado ? (px, py, s, _z, topo) => { if (topo && Math.hypot(px - x, py - y) < r * 0.5) { s[0] = COBRE[0]; s[1] = COBRE[1]; s[2] = COBRE[2] } } : undefined })
  }
  for (const [i, z] of (cortado ? [10] : [8, 40, alto - 3]).entries()) o.bloco(aro(0, 0, 13, 2.6), z, z + 4, i === 2 ? DE_LATAO : LATAO, 50 + i, { camada: 4, bisel: 1, contorno: 0.46 })
}

/** O pé do feixe: a chapa redonda aparafusada no piso. */
export function porPeDoFeixe(o: Obra): void {
  o.sombra(elipse(0, 0, 13, 13), 60, 0.2)
  o.bloco(elipse(0, 0, 15.4, 15.4), 0, 2, CHAPA, 60, { bisel: 1.4, contorno: 0.42 })
}

export const TODOS_OS_CABOS = [0, 1, 2, 3, 4, 5, 6, 7, 8] as const

export const montarFeixeDeCabos = naPegada(1, 1, (o) => {
  porCabosNoChao(o, [0, 1, 2, 3, 5, 6, 7])
  porPeDoFeixe(o)
  porFeixe(o, 76, TODOS_OS_CABOS)
})
