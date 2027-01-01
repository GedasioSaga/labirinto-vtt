/**
 * O MOINHO DE PERTO: o número, o lugar, o tamanho, para que lado as pás olham e se estão paradas. No mapa ele é uma tupla curta
 * (`MoinhoDaCidade`); no quintal, uma peça com nome próprio para cada jeito, que é o que se pinta e o que a jogadora recebe. Pura.
 */
import type { CidadeDoMapa } from '../../types/mapa/cidade'
import type { MoinhoDaCidade } from '../../types/mapa/estiloDaCidade'
import type { PecaDoQuintal, PecaPintada } from './blocoDoQuintal'
import { comprimento } from './contas'
import { ehMoinho } from './doLugar/grupos'
import { giroDoMoinho } from './estilo'

/** `mexido`: o mestre o pegou na mão, e a régua geral dos moinhos não muda o tamanho nem o lugar dele. */
export const MARCAS_DO_MOINHO = { parado: 1, mexido: 2 } as const // as const: cada marca é um bit

export interface Moinho {
  readonly id: number
  readonly x: number
  readonly y: number
  readonly tam: number
  /** Para que lado as pás olham, em radianos; 0 = para baixo na tela. */
  readonly rumo: number
  readonly parado: boolean
  readonly mexido: boolean
}

export function abrirMoinho(m: MoinhoDaCidade): Moinho {
  const [id, x, y, tam] = m
  const [rumo, marcas] = m.length === 6 ? [m[4], m[5]] : [0, 0]
  return { id, x, y, tam, rumo, parado: (marcas & MARCAS_DO_MOINHO.parado) !== 0, mexido: (marcas & MARCAS_DO_MOINHO.mexido) !== 0 }
}
/** O que nunca foi mexido grava como sempre gravou. */
export function fecharMoinho({ id, x, y, tam, rumo, parado, mexido }: Moinho): MoinhoDaCidade {
  const marcas = (parado ? MARCAS_DO_MOINHO.parado : 0) + (mexido ? MARCAS_DO_MOINHO.mexido : 0)
  return rumo === 0 && marcas === 0 ? [id, x, y, tam] : [id, x, y, tam, rumo, marcas]
}
/** O rumo entre meia volta para um lado e para o outro, em milésimos. */
export const rumoCurto = (rumo: number): number => Math.round(Math.atan2(Math.sin(rumo), Math.cos(rumo)) * 1000) / 1000 || 0

const foiMexido = (m: MoinhoDaCidade): boolean => abrirMoinho(m).mexido
/** Um moinho que o mestre pôs segura a cidade mesmo sem casa nenhuma em volta. */
export const temMoinhoDaMao = ({ moinhos }: Pick<CidadeDoMapa, 'moinhos'>): boolean => moinhos?.lugares.some(foiMexido) === true

/** A varanda do moinho de tamanho 1, em casas: é dentro dela que o clique o pega, e é ela que o contorno acompanha. */
export const RAIO_DA_VARANDA = 6
export function moinhoNoLugar({ moinhos }: Pick<CidadeDoMapa, 'moinhos'>, x: number, y: number): Moinho | null {
  const daqui = moinhos?.lugares.find(([, mx, my, tam]) => comprimento(mx - x, my - y) <= RAIO_DA_VARANDA * tam)
  return daqui === undefined ? null : abrirMoinho(daqui)
}
export function moinhoPeloNumero(cidade: Pick<CidadeDoMapa, 'moinhos'> | undefined, id: number): Moinho | null {
  const ele = cidade?.moinhos?.lugares.find((m) => m[0] === id)
  return ele === undefined ? null : abrirMoinho(ele)
}

export function pecaDoMoinho(m: MoinhoDaCidade): PecaPintada {
  const { x, y, tam, rumo, parado } = abrirMoinho(m)
  const comum = { tipo: 'objeto', x, y, tam } as const // as const: o tipo da peça é uma palavra só
  if (!parado && rumo === 0) return { ...comum, peca: 'moinho', giro: giroDoMoinho(x, y) }
  return { ...comum, peca: parado ? 'moinhoParado' : 'moinhoVirado', giro: rumo }
}
/** O que a peça do quintal conta dele; `null` = não é moinho. */
export function moinhoDaPeca(p: PecaDoQuintal): Pick<Moinho, 'x' | 'y' | 'tam' | 'rumo' | 'parado'> | null {
  if (p.tipo !== 'objeto' || !ehMoinho(p.peca)) return null
  return { x: p.x, y: p.y, tam: p.tam, rumo: p.peca === 'moinho' ? 0 : p.giro, parado: p.peca === 'moinhoParado' }
}
