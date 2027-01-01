/**
 * O QUE VAI JUNTO COM UM PEDAÇO DA CAVERNA: a água, as luzes e as pontes que a ferramenta Caverna pôs ali dentro. Os objetos comuns, as fichas e os
 * pinos ficam: eles se escolhem com o Selecionar. Pura.
 */
import { comAguas } from '../../../lib/agua/dados'
import { pisoDe } from '../../../lib/pisoDaEntidade'
import type { Agua, MapData, RegionPoint } from '../../../types/map'
import type { LigacaoDaCaverna } from '../../../types/mapa/caverna'
import { curto, type Ponto } from '../../cidade/contas'
import type { CelulasNaCaixa } from '../../formaDoTraco/voltas'
import { ehDaqui } from '../aguaDaCaverna'
import { ligacoesDoPiso } from '../ligacoes'
import { CELULAS } from '../malha'
import { tem } from './celulas'

/** A tocha encosta na rocha, e a margem da água fica na beira: até tantas células para fora ainda é dali. */
const NA_BEIRA = 2

export interface VaoJunto {
  readonly aguas: ReadonlySet<string>
  readonly luzes: ReadonlySet<string>
  readonly ligacoes: ReadonlySet<string>
}

/** O ponto, em quadrados, está dentro de alguma destas, ou encostado nela por dentro da parede? */
export const dentroDe = (celulas: readonly CelulasNaCaixa[]) => ([x, y]: Ponto): boolean => {
  const [i, j] = [Math.floor(x * CELULAS), Math.floor(y * CELULAS)]
  return celulas.some((c) => [[0, 0], [NA_BEIRA, 0], [-NA_BEIRA, 0], [0, NA_BEIRA], [0, -NA_BEIRA]].some(([u, v]) => tem(c, i + u, j + v)))
}

export function oQueVaiJunto(map: MapData, piso: number, grade: number, celulas: readonly CelulasNaCaixa[]): VaoJunto {
  const dentro = dentroDe(celulas)
  const noMundo = ({ x, y }: RegionPoint): boolean => dentro([x / grade, y / grade])
  return {
    aguas: new Set((map.aguas ?? []).filter((a) => ehDaqui(a, piso) && a.pontos.filter(noMundo).length * 2 > a.pontos.length).map((a) => a.id)),
    luzes: new Set(map.props.filter((p) => p.daCaverna === true && pisoDe(p) === piso && noMundo(p)).map((p) => p.id)),
    ligacoes: new Set(ligacoesDoPiso(map, piso).filter((l) => dentro(l.a) && dentro(l.b)).map((l) => l.id)),
  }
}

export const vaiAlguem = ({ aguas, luzes, ligacoes }: VaoJunto): boolean => aguas.size + luzes.size + ligacoes.size > 0

/** Um anel `[x, y, x, y...]` por onde o pedaço foi. */
function anelLevado(anel: readonly number[], leva: (p: RegionPoint) => RegionPoint): number[] {
  const novo: number[] = []
  for (let k = 0; k + 1 < anel.length; k += 2) {
    const { x, y } = leva({ x: anel[k], y: anel[k + 1] })
    novo.push(x, y)
  }
  return novo
}

/** Cada ponto da água por onde o pedaço foi. */
function comPontos(agua: Agua, leva: (p: RegionPoint) => RegionPoint): Agua {
  return {
    ...agua,
    pontos: agua.pontos.map(leva),
    ...(agua.areia === undefined ? {} : { areia: agua.areia.map((t) => ({ ...t, pontos: t.pontos.map(leva) })) }),
    ...(agua.bancos === undefined ? {} : { bancos: agua.bancos.map((anel) => anelLevado(anel, leva)) }),
    ...(agua.ilhas === undefined ? {} : { ilhas: agua.ilhas.map((anel) => anelLevado(anel, leva)) }),
  }
}

/** Como o que vai junto muda: some, vai para outro lugar, ou ganha uma cópia lá. */
export type ComoVaoJunto = { readonly como: 'some' } | { readonly como: 'vai' | 'copia'; readonly leva: (p: Ponto) => Ponto }

function mudarLista<T>(lista: readonly T[], vai: (item: T) => boolean, muda: ComoVaoJunto, levado: (item: T, copia: boolean) => T): T[] {
  if (muda.como === 'some') return lista.filter((item) => !vai(item))
  if (muda.como === 'vai') return lista.map((item) => (vai(item) ? levado(item, false) : item))
  return [...lista, ...lista.filter(vai).map((item) => levado(item, true))]
}

export function levarJunto(map: MapData, piso: number, grade: number, vao: VaoJunto, muda: ComoVaoJunto): MapData {
  if (!vaiAlguem(vao)) return map
  const leva = muda.como === 'some' ? (p: Ponto): Ponto => p : muda.leva
  const noMundo = ({ x, y }: RegionPoint): RegionPoint => {
    const [u, v] = leva([x / grade, y / grade])
    return { x: u * grade, y: v * grade }
  }
  const curtos = (p: Ponto): Ponto => {
    const [x, y] = leva(p)
    return [curto(x), curto(y)]
  }
  let depois = map
  if (vao.aguas.size > 0) depois = comAguas(depois, mudarLista(depois.aguas ?? [], (a) => vao.aguas.has(a.id), muda, (a, copia) => ({ ...comPontos(a, noMundo), ...(copia ? { id: crypto.randomUUID() } : {}) })))
  if (vao.luzes.size > 0) depois = { ...depois, props: mudarLista(depois.props, (p) => vao.luzes.has(p.id), muda, (p, copia) => ({ ...p, ...noMundo(p), ...(copia ? { id: crypto.randomUUID() } : {}) })) }
  if (vao.ligacoes.size === 0) return depois
  let ultimo = Math.max(0, ...ligacoesDoPiso(map, piso).map((l) => Number(l.id.slice(1))))
  const levada = (l: LigacaoDaCaverna, copia: boolean): LigacaoDaCaverna => {
    if (copia) ultimo += 1
    return { ...l, a: curtos(l.a), b: curtos(l.b), ...(copia ? { id: `c${ultimo}` } : {}) }
  }
  return {
    ...depois,
    cavernas: (depois.cavernas ?? []).map((c) => {
      if (pisoDe(c) !== piso || c.ligacoes === undefined) return c
      const { ligacoes, ...resto } = c
      const ficam = mudarLista(ligacoes, (l) => vao.ligacoes.has(l.id), muda, levada)
      return ficam.length === 0 ? resto : { ...resto, ligacoes: ficam }
    }),
  }
}
