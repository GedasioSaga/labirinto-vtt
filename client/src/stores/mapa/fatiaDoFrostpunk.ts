/** Fatia da store do mapa: o bairro do gerador pronto, inteiro num passo só do desfazer. A conta mora em `regras/frostpunk/bairro.ts`. */
import { isLayerLocked } from '../../lib/layers'
import type { HoraDaCena } from '../../regras/cenaPronta/apoio'
import { comOBairro } from '../../regras/frostpunk/bairro'
import type { LayerId } from '../../types/map'
import { criarContaAdiantada } from './contaAdiantada'
import type { ContextoDaStore } from './contexto'
import type { MapStoreState } from './estado'

/** Além do terreno, a cena põe parede, porta, sala e objeto: o cadeado de qualquer um deles a segura. */
const TAMBEM_MEXE_EM: readonly LayerId[] = ['paredes', 'portas', 'salas', 'objetos']

export function criarFatiaDoFrostpunk({ get, withHistory, terrenoBarrado, barradoPelaCamada, acabarAsLevas }: ContextoDaStore) {
  const adiantado = criarContaAdiantada<ReturnType<typeof comOBairro>>()
  const contar = (hora: HoraDaCena): ReturnType<typeof comOBairro> => comOBairro(get().map, get().pisoAtivo, hora, () => crypto.randomUUID())
  return {
    adiantarBairroDoGerador: (hora) => {
      acabarAsLevas()
      adiantado.adiantar(get().map, [get().pisoAtivo, hora], () => contar(hora))
    },
    porBairroDoGerador: (hora, emPedacos) => {
      if (terrenoBarrado() || barradoPelaCamada(TAMBEM_MEXE_EM.filter((camada) => isLayerLocked(get().map.lockedLayers, camada)))) return null
      acabarAsLevas()
      const feita = adiantado.usar(get().map, [get().pisoAtivo, hora], () => contar(hora))
      withHistory(() => feita.map, undefined, 'cadaUmNoSeu', emPedacos)
      return feita.avisos
    },
  } satisfies Partial<MapStoreState>
}

export interface AcoesDoFrostpunk {
  /** Faz já a conta do bairro, para `porBairroDoGerador` só gravar (`contaAdiantada.ts`). */
  adiantarBairroDoGerador: (hora: HoraDaCena) => void
  /** Põe o "Bairro do gerador" por cima da cena (`emPedacos` = uma leva por quadro, `passoEmLevas.ts`). Devolve o que a cena já tinha e ficou; `null` = um cadeado segurou. */
  porBairroDoGerador: (hora: HoraDaCena, emPedacos?: boolean) => readonly string[] | null
}
