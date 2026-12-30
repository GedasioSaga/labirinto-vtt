/** Fatia da store do mapa: o relevo do andar em edição. A conta mora em `regras/relevo/noMapa.ts`; aqui entra o resultado, num passo só do desfazer. */
import { naPonteEscolhida } from '../../regras/relevo/altura'
import { comABase, comACaraDoRelevo, type RelevoNoMapa } from '../../regras/relevo/noMapa'
import type { MapData } from '../../types/map'
import type { CaraDoRelevo, MaterialDoRelevo } from '../../types/mapa/relevo'
import type { ContextoDaStore } from './contexto'
import type { MapStoreState } from './estado'

export function criarFatiaDoRelevo({ get, set, withHistory, passoSeMudou, terrenoBarrado }: ContextoDaStore) {
  return {
    noRelevo: (conta, juntar) => {
      const { map, pisoAtivo } = get()
      if (terrenoBarrado()) return null
      const { map: feito, id, avisos } = conta(map, pisoAtivo)
      if (feito !== map) withHistory(() => feito, juntar)
      return { id, avisos }
    },
    mudarACaraDoRelevo: (muda, juntar) => {
      if (!terrenoBarrado()) passoSeMudou((m) => comACaraDoRelevo(m, get().pisoAtivo, muda), juntar)
    },
    mudarABaseDoRelevo: (base) => {
      if (!terrenoBarrado()) passoSeMudou((m) => comABase(m, get().pisoAtivo, base))
    },
    porNaPonteLive: (tokenId, camada) => {
      const { map } = get()
      const novo = naPonteEscolhida(map, tokenId, camada)
      if (novo !== map) set({ map: novo })
    },
  } satisfies Partial<MapStoreState>
}

export interface AcoesDoRelevo {
  /** Um gesto do relevo, inteiro num passo do desfazer. `null` = o cadeado segurou. `juntar`: mudanças seguidas com a mesma chave são um passo só. */
  noRelevo: (conta: (map: MapData, piso: number) => RelevoNoMapa, juntar?: string) => Omit<RelevoNoMapa, 'map'> | null
  mudarACaraDoRelevo: (muda: Partial<CaraDoRelevo>, juntar?: string) => void
  /** O chão do andar inteiro. `undefined` = o que o mapa já tem. */
  mudarABaseDoRelevo: (base: MaterialDoRelevo | undefined) => void
  /** A ficha solta com o Ctrl fica em cima da ponte, e com Ctrl e Shift, embaixo. SEM histórico, par de `commitDragHistory`. */
  porNaPonteLive: (tokenId: string, camada: 'cima' | 'baixo') => void
}
