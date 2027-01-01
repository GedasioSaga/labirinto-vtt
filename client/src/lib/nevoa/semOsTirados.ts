/**
 * A CIDADE COMO A MESA A VÊ: sem as plantas que o mestre tirou, e sem dizer que tirou. Roda antes de todo recorte, e nada depois dela sabe
 * que existe marca: a planta some para a jogadora quando ela vê o lugar, como some a casa apagada. Dentro da zona oculta a planta tirada
 * continua lá, porque uma clareira com a forma da zona contaria que ali há alguma coisa.
 */
import { quintalQueSeVe } from '../../regras/cidade/doLugar/queSeVe'
import type { MapData } from '../../types/map'
import type { CidadeDoMapa } from '../../types/mapa/cidade'
import { mapaDoPiso } from '../pisos'
import { faseDasZonasOcultas } from './faseDasZonasOcultas'

const NENHUMA_ABERTA = (): boolean => false

interface DaMesa {
  readonly zonas: MapData['concealZones']
  readonly cidade: CidadeDoMapa
}
/** A ficha anda e o mapa é outro, mas a cidade não: as contas do recorte se guardam por ela, e ela precisa ser a mesma. */
const cidades = new WeakMap<CidadeDoMapa, DaMesa>()
const mapas = new WeakMap<MapData, MapData>()

function cidadeDaMesa(map: MapData, cidade: CidadeDoMapa): CidadeDoMapa {
  const pronta = cidades.get(cidade)
  if (pronta !== undefined && pronta.zonas === map.concealZones) return pronta.cidade
  const { zones, inConcealZone } = faseDasZonasOcultas({ map: mapaDoPiso(map, 0), revealedToPlayer: NENHUMA_ABERTA })
  const { tirado: _tirado, ...resto } = cidade
  const nova: CidadeDoMapa = { ...resto, quintal: quintalQueSeVe(cidade, zones.length === 0 ? undefined : (x, y) => inConcealZone({ x: x * cidade.grade, y: y * cidade.grade })) }
  cidades.set(cidade, { zonas: map.concealZones, cidade: nova })
  return nova
}

/** Nada tirado: o próprio mapa. */
export function mesaSemOsTirados(map: MapData): MapData {
  const { cidade } = map
  if (cidade?.tirado === undefined) return map
  let pronto = mapas.get(map)
  if (pronto === undefined) {
    pronto = { ...map, cidade: cidadeDaMesa(map, cidade) }
    mapas.set(map, pronto)
  }
  return pronto
}
