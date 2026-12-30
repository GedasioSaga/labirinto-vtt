import { pisoDe } from '../../../lib/pisoDaEntidade'
import type { Ponto } from '../../../lib/vida/tipos'
import type { MapData, Prop } from '../../../types/map'
import type { FestaNoLugar } from '../../../types/mapa/festaNoMapa'
import type { Assento } from '../../vida/assentos'
import { noMundo } from './noMundo'

/*
 * O QUE A FESTA DÁ PARA A GENTE FAZER (30/12/2026): onde fica o palco, em volta de que se dança e o lugar de cada músico em cima do palco. Sai das
 * peças como elas estão no mapa: o mestre move o palco e a plateia e os músicos vão atrás; apaga, e ninguém mais toca. Pura.
 */

/** Uma peça da festa em pé no mapa. */
export interface PalcoDaFesta {
  readonly meio: Ponto
  readonly giro: number
  readonly largura: number
  readonly fundo: number
}

export interface FestaViva {
  readonly palco: PalcoDaFesta | null
  /** O meio da roda e até onde vai a peça que está nele, em px. */
  readonly roda: { readonly meio: Ponto; readonly raio: number } | null
  /** Os lugares de quem toca: quem sobe para de andar na frente do palco e desliza até o ponto dele. */
  readonly musicos: readonly Assento[]
}

/** Onde cada músico fica, em partes da largura e do fundo do palco (y para a frente): quem canta, o dos tambores e mais um. */
const LUGARES_NO_PALCO: readonly Ponto[] = [{ x: -0.03, y: 0.12 }, { x: 0.3, y: -0.2 }, { x: -0.32, y: 0 }]
/** Quem vai subir para a isto da frente do palco, em casas. */
const DIANTE_DO_PALCO_CASAS = 0.75
const PREFIXO = 'musico:'

export const ehLugarDeMusico = (chave: string): boolean => chave.startsWith(PREFIXO)

function lugaresDosMusicos(palco: Prop, sala: string, quantos: number, grid: number): Assento[] {
  const giro = palco.rotation ?? 0
  const frente = noMundo({ x: 0, y: 0 }, giro, { x: 0, y: 1 })
  return LUGARES_NO_PALCO.slice(0, quantos).map(({ x, y }, lugar): Assento => ({
    chave: `${PREFIXO}${palco.id}:${lugar}`,
    objeto: palco.id,
    lugar,
    ponto: noMundo(palco, giro, { x: x * palco.width, y: y * palco.height }),
    chegada: noMundo(palco, giro, { x: x * palco.width, y: palco.height / 2 + DIANTE_DO_PALCO_CASAS * grid }),
    olha: Math.atan2(frente.y, frente.x),
    piso: pisoDe(palco),
    sala,
  }))
}

function vivaDe({ props, grid }: Pick<MapData, 'props' | 'grid'>, { sala, pecas, pedidas }: FestaNoLugar): FestaViva {
  const peca = (papel: 'palco' | 'roda'): Prop | undefined => {
    const id = pecas.find((p) => p.papel === papel)?.id
    return id === undefined ? undefined : props.find((p) => p.id === id)
  }
  const [palco, roda] = [peca('palco'), peca('roda')]
  return {
    palco: palco === undefined ? null : { meio: { x: palco.x, y: palco.y }, giro: palco.rotation ?? 0, largura: palco.width, fundo: palco.height },
    roda: roda === undefined ? null : { meio: { x: roda.x, y: roda.y }, raio: Math.max(roda.width, roda.height) / 2 },
    musicos: palco === undefined ? [] : lugaresDosMusicos(palco, sala, pedidas.musicos, grid),
  }
}

const guardadas = new WeakMap<Prop[], Map<string, { readonly festa: FestaNoLugar; readonly viva: FestaViva }>>()

/** A festa deste lugar agora; `null` = nenhuma com enfeites. A mesma lista de objetos devolve a MESMA festa. */
export function festaDoLugar(map: Pick<MapData, 'festaNoMapa' | 'props' | 'grid'>, sala: string): FestaViva | null {
  const festa = map.festaNoMapa?.find((f) => f.sala === sala)
  if (festa === undefined) return null
  const daqui = guardadas.get(map.props) ?? new Map<string, { readonly festa: FestaNoLugar; readonly viva: FestaViva }>()
  guardadas.set(map.props, daqui)
  const antes = daqui.get(sala)
  if (antes?.festa === festa) return antes.viva
  const viva = vivaDe(map, festa)
  daqui.set(sala, { festa, viva })
  return viva
}
