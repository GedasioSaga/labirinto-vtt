/** Fatia da store do mapa: o relevo do andar em edição. A conta mora em `regras/relevo/noMapa.ts`; aqui entra o resultado, num passo só do desfazer. */
import { isLayerLocked } from '../../lib/layers'
import { naPonteEscolhida } from '../../regras/relevo/altura'
import { alturasDoAndar, comABase, comACaraDoRelevo, type RelevoNoMapa } from '../../regras/relevo/noMapa'
import type { MapData } from '../../types/map'
import type { CaraDoRelevo, MaterialDoRelevo } from '../../types/mapa/relevo'
import { usePlantasDoRelevo } from '../plantasDoRelevo'
import type { ContextoDaStore } from './contexto'
import type { MapStoreState } from './estado'

/** O primeiro relevo de um andar nasce com as árvores, o mato e as pedras da última escolha do mestre. */
const comAUltimaEscolha = (antes: MapData, feito: MapData, piso: number): MapData =>
  alturasDoAndar(antes, piso) === undefined ? comACaraDoRelevo(feito, piso, usePlantasDoRelevo.getState().escolhidas) : feito

export function criarFatiaDoRelevo({ get, set, withHistory, passoSeMudou, terrenoBarrado, aguaBarrada, barradoPelaCamada }: ContextoDaStore) {
  /** O gesto mexeu também no que mora em outra camada: a água e o piso, em Chão; os móveis da cena pronta, em Objetos. O cadeado delas segura o gesto inteiro. */
  const outraCamadaBarrada = (antes: MapData, feito: MapData): boolean =>
    ((feito.aguas !== antes.aguas || feito.floor.some((peca, k) => peca !== antes.floor[k])) && aguaBarrada()) ||
    (feito.props !== antes.props && barradoPelaCamada(isLayerLocked(antes.lockedLayers, 'objetos') ? ['objetos'] : []))
  return {
    noRelevo: (conta, juntar) => {
      const { map, pisoAtivo } = get()
      if (terrenoBarrado()) return null
      const { map: feito, id, avisos } = conta(map, pisoAtivo)
      if (outraCamadaBarrada(map, feito)) return null
      if (feito !== map) withHistory(() => comAUltimaEscolha(map, feito, pisoAtivo), juntar)
      return { id, avisos }
    },
    mudarACaraDoRelevo: (muda, juntar) => {
      if (!terrenoBarrado()) passoSeMudou((m) => comACaraDoRelevo(m, get().pisoAtivo, muda), juntar)
    },
    mudarABaseDoRelevo: (base) => {
      if (!terrenoBarrado()) passoSeMudou((m) => comAUltimaEscolha(m, comABase(m, get().pisoAtivo, base), get().pisoAtivo))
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
