import type { MapData } from '../../types/map'
import type { ArrumacaoGuardada } from '../../types/mapa/festaNoMapa'
import { areaDaRua } from './rua/ruaViva'

/*
 * A ARRUMAÇÃO QUE FICA GUARDADA (30/12/2026): a feira e a festa desligadas deixam em `MapData.arrumacoesGuardadas` os objetos como o mestre os
 * arrumou, e ligadas de novo no mesmo lugar põem os mesmos, onde estavam; o que ele apagou não volta. Um registro por evento e lugar. O lugar
 * que não existe mais perde o dele. Pura: quem põe e tira é `bancasDaFeira.ts` e `enfeites/`.
 */

type Evento = ArrumacaoGuardada['evento']
type Guardada<E extends Evento> = Extract<ArrumacaoGuardada, { evento: E }>

/** O que este lugar guarda do evento; `null` = nada. */
export function guardadaDe<E extends Evento>(map: Pick<MapData, 'arrumacoesGuardadas'>, evento: E, sala: string): Guardada<E> | null {
  return map.arrumacoesGuardadas?.find((g): g is Guardada<E> => g.evento === evento && g.sala === sala) ?? null
}

/** A Sala existe no mapa, ou é uma rua pintada. */
export const temOLugar = (map: MapData, id: string): boolean => map.regions.some((r) => r.id === id) || areaDaRua(map, id) !== null

/** O mapa com `entram` guardadas e sem as dos lugares `saem` deste evento. Nada a mudar: o MESMO mapa. */
export function comGuardadas(map: MapData, evento: Evento, entram: readonly ArrumacaoGuardada[], saem: ReadonlySet<string>): MapData {
  const antes = map.arrumacoesGuardadas ?? []
  const novas = new Set(entram.map((g) => g.sala))
  const ficam = antes.filter((g) => (g.evento !== evento || (!saem.has(g.sala) && !novas.has(g.sala))) && temOLugar(map, g.sala))
  if (entram.length === 0 && ficam.length === antes.length) return map
  const { arrumacoesGuardadas: _antes, ...resto } = map
  const todas = [...ficam, ...entram]
  return todas.length === 0 ? resto : { ...resto, arrumacoesGuardadas: todas }
}
