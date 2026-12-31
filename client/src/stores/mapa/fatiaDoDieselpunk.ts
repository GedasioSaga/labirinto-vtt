/** Fatia da store do mapa: a quadra dieselpunk pronta, inteira num passo só do desfazer. A conta mora em `regras/dieselpunk/quadra.ts`. */
import { isLayerLocked } from '../../lib/layers'
import type { HoraDaCena } from '../../regras/cenaPronta/apoio'
import { comAQuadra } from '../../regras/dieselpunk/quadra'
import type { LayerId } from '../../types/map'
import type { ContextoDaStore } from './contexto'
import type { MapStoreState } from './estado'

/** Além do terreno, a cena põe parede, porta, sala, escada e objeto: o cadeado de qualquer um deles a segura. */
const TAMBEM_MEXE_EM: readonly LayerId[] = ['paredes', 'portas', 'salas', 'escadas', 'objetos']

export function criarFatiaDoDieselpunk({ get, withHistory, terrenoBarrado, barradoPelaCamada }: ContextoDaStore) {
  return {
    porQuadraDieselpunk: (hora) => {
      if (terrenoBarrado() || barradoPelaCamada(TAMBEM_MEXE_EM.filter((camada) => isLayerLocked(get().map.lockedLayers, camada)))) return null
      const { map, pisoAtivo } = get()
      const feita = comAQuadra(map, pisoAtivo, hora, () => crypto.randomUUID())
      withHistory(() => feita.map, undefined, 'cadaUmNoSeu')
      return feita.avisos
    },
  } satisfies Partial<MapStoreState>
}

export interface AcoesDoDieselpunk {
  /** Põe a "Quadra dieselpunk" por cima da cena. Devolve o que a cena já tinha e ficou; `null` = um cadeado segurou. */
  porQuadraDieselpunk: (hora: HoraDaCena) => readonly string[] | null
}
