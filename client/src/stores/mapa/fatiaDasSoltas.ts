/** Fatia da store do mapa: a planta ou pedra escolhida, uma de cada vez. A conta mora em `regras/soltas/noMapa.ts`; aqui entra o resultado, num passo só do desfazer. */
import type { SoltaMexida } from '../../regras/soltas/noMapa'
import type { MapData } from '../../types/map'
import type { ContextoDaStore } from './contexto'
import type { MapStoreState } from './estado'

export function criarFatiaDasSoltas({ get, withHistory, passoSeMudou, terrenoBarrado }: ContextoDaStore) {
  return {
    naSolta: (conta, juntar) => {
      const { map, pisoAtivo } = get()
      if (terrenoBarrado()) return null
      const feito = conta(map, pisoAtivo)
      if (feito.map === map) return feito
      if (juntar === undefined) withHistory(() => feito.map)
      else passoSeMudou(() => feito.map, juntar)
      return feito
    },
  } satisfies Partial<MapStoreState>
}

export interface AcoesDasSoltas {
  /** O que o mestre fez com a planta ou pedra escolhida. `null` = o cadeado do Terreno segurou. */
  naSolta: (conta: (map: MapData, piso: number) => SoltaMexida, juntar?: string) => SoltaMexida | null
}
