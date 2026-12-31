/** Fatia da store do mapa: o bairro do gerador pronto, inteiro num passo só do desfazer. A conta mora em `regras/frostpunk/bairro.ts`. */
import { isLayerLocked } from '../../lib/layers'
import type { HoraDaCena } from '../../regras/cenaPronta/apoio'
import { comOBairro } from '../../regras/frostpunk/bairro'
import type { LayerId } from '../../types/map'
import type { ContextoDaStore } from './contexto'
import type { MapStoreState } from './estado'

/** Além do terreno, a cena põe parede, porta, sala e objeto: o cadeado de qualquer um deles a segura. */
const TAMBEM_MEXE_EM: readonly LayerId[] = ['paredes', 'portas', 'salas', 'objetos']

export function criarFatiaDoFrostpunk({ get, withHistory, terrenoBarrado, barradoPelaCamada }: ContextoDaStore) {
  return {
    porBairroDoGerador: (hora) => {
      if (terrenoBarrado() || barradoPelaCamada(TAMBEM_MEXE_EM.filter((camada) => isLayerLocked(get().map.lockedLayers, camada)))) return null
      const { map, pisoAtivo } = get()
      const feita = comOBairro(map, pisoAtivo, hora, () => crypto.randomUUID())
      withHistory(() => feita.map, undefined, 'cadaUmNoSeu')
      return feita.avisos
    },
  } satisfies Partial<MapStoreState>
}

export interface AcoesDoFrostpunk {
  /** Põe o "Bairro do gerador" por cima da cena. Devolve o que a cena já tinha e ficou; `null` = um cadeado segurou. */
  porBairroDoGerador: (hora: HoraDaCena) => readonly string[] | null
}
