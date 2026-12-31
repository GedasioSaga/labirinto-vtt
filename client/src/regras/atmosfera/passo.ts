/**
 * O PASSO QUE CUSTA MAIS na neve ou na lama da atmosfera (31/12/2026): só a céu aberto e só a pé; quem nada, escala ou voa não o sente. Vale o maior
 * entre ele e o terreno, mesmo com o "Terreno custa mais" da cena desligado. Pura.
 */
import type { MapData, RegionPoint } from '../../types/map'
import type { JeitoDeAndar } from '../../types/mapa/movimento'
import type { TerrenoDaCena } from '../movimento/terreno'
import { criarTesteDoCeuAberto } from './altos'

const testes = new WeakMap<MapData, Map<number, (p: RegionPoint) => boolean>>()

function ceuAberto(map: MapData, piso: number): (p: RegionPoint) => boolean {
  const doMapa = testes.get(map) ?? new Map<number, (p: RegionPoint) => boolean>()
  testes.set(map, doMapa)
  const teste = doMapa.get(piso) ?? criarTesteDoCeuAberto(map, piso)
  doMapa.set(piso, teste)
  return teste
}

export function comPassoDaAtmosfera(terreno: TerrenoDaCena, map: MapData, piso: number, jeito: JeitoDeAndar): TerrenoDaCena {
  const passo = map.atmosferaNaTela?.passo
  if (passo === undefined || jeito !== 'andar') return terreno
  return {
    neutro: false,
    fator: (de, ate) => Math.max(terreno.neutro ? 1 : terreno.fator(de, ate), ceuAberto(map, piso)(ate) ? passo : 1),
  }
}
