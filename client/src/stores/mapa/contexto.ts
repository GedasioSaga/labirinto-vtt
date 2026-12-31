import type { CamadaId, MapData } from '../../types/map'
import type { CorteNaParede } from '../../lib/abrirVao'
import type { ItemGroups } from '../../lib/itemGroups'
import type { ResultadoNaCamada } from '../../lib/camadasDoPincel'
import type { FicouDeFora } from './copias'
import type { MapStoreState } from './estado'

/**
 * O que toda fatia de ações (`fatia*.ts`) recebe da store do mapa
 * (`useMapStore`, `stores/mapStore.ts`): o `set` que acerta as paredes presas
 * aos desenhos, o `get`, o passo do desfazer e os avisos de recusa. Cada
 * campo é a mesma função que a store criou; a fatia não guarda estado próprio.
 */
export interface ContextoDaStore {
  set: (parcial: Partial<MapStoreState> | ((state: MapStoreState) => Partial<MapStoreState>)) => void
  get: () => MapStoreState
  /** Empurra o mapa atual no `past` e aplica `updater` (ver `withHistory` na store). */
  withHistory: (updater: (map: MapData) => MapData, typingKey?: string, pisoDoQueNasce?: number | 'cadaUmNoSeu', emPedacos?: boolean) => void
  /** Põe a próxima leva do passo que entra em pedaços (`passoEmLevas.ts`). `false` = não falta nenhuma. */
  proximaLeva: () => boolean
  /** Põe de uma vez as levas que faltam. */
  acabarAsLevas: () => void
  /** O passo só entra no desfazer quando o mapa mudou de verdade. */
  passoSeMudou: (updater: (map: MapData) => MapData, typingKey?: string) => void
  aplicarCorteNaParede: (corte: CorteNaParede) => void
  barradoPelaCamada: (travadas: readonly CamadaId[]) => boolean
  avisarOQueFicouDeFora: (lote: FicouDeFora) => void
  gravarGrupos: (mapId: string, grupos: ItemGroups) => void
  terrenoBarrado: () => boolean
  aguaBarrada: () => boolean
  aplicarNaCamada: (resultado: ResultadoNaCamada) => void
  /** Encerra a edição contínua de texto: a próxima letra abre um passo novo no desfazer. */
  encerrarDigitacao: () => void
}
