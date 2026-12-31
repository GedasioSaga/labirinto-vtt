/** Fatia da store do mapa: a cena pronta da base de transmissão, inteira num passo só do desfazer. A conta mora em `regras/transmissao/cenaPronta.ts`. */
import { isLayerLocked } from '../../lib/layers'
import type { HoraDaCena } from '../../regras/cenaPronta/apoio'
import { comABaseDeTransmissao } from '../../regras/transmissao/cenaPronta'
import type { LayerId } from '../../types/map'
import type { ContextoDaStore } from './contexto'
import type { MapStoreState } from './estado'

/** Além do terreno e da água, a cena põe parede, sala e objeto: o cadeado de qualquer um deles a segura. */
const TAMBEM_MEXE_EM: readonly LayerId[] = ['paredes', 'portas', 'salas', 'objetos']

export function criarFatiaDaTransmissao({ get, withHistory, terrenoBarrado, aguaBarrada, barradoPelaCamada }: ContextoDaStore) {
  return {
    porBaseDeTransmissao: (hora) => {
      if (terrenoBarrado() || aguaBarrada() || barradoPelaCamada(TAMBEM_MEXE_EM.filter((camada) => isLayerLocked(get().map.lockedLayers, camada)))) return null
      const { map, pisoAtivo } = get()
      const feita = comABaseDeTransmissao(map, pisoAtivo, hora, () => crypto.randomUUID())
      withHistory(() => feita.map)
      return feita.avisos
    },
  } satisfies Partial<MapStoreState>
}

export interface AcoesDaTransmissao {
  /** Põe a "Base de transmissão" por cima da cena. Devolve o que a cena já tinha e ficou; `null` = um cadeado segurou. */
  porBaseDeTransmissao: (hora: HoraDaCena) => readonly string[] | null
}
