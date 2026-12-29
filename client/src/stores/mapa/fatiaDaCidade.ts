/** Fatia da store do mapa: a cidade de casas leves (P30). A conta corre fora daqui (`stores/cidade/fazerACidade.ts`); aqui só entra o resultado. */
import { camadaTravada } from '../../lib/camadas/trava'
import { comACidade } from '../../regras/cidade/noMapa'
import type { MapStoreState } from './estado'
import type { ContextoDaStore } from './contexto'

export function criarFatiaDaCidade({ set, get, withHistory, barradoPelaCamada, terrenoBarrado }: ContextoDaStore) {
  /** As casas são da camada Telhados, e as ruas delas, da Terreno: o cadeado de qualquer uma segura o bairro. */
  const barrada = (): boolean => {
    const travada = camadaTravada(get().map, 'telhados')
    return barradoPelaCamada(travada === null ? [] : [travada]) || terrenoBarrado()
  }
  return {
    porACidade: (resposta, { juntar, noPasso } = {}) => {
      if (resposta.igual || barrada()) return false
      if (noPasso !== undefined && noPasso === get().past) set((s) => ({ map: comACidade(s.map, resposta), future: [] }))
      else withHistory((m) => comACidade(m, resposta), juntar)
      return true
    },
    nomearBairro: (id, nome, juntar) => {
      const { cidade } = get().map
      const bairro = cidade?.bairros.find((b) => b.id === id)
      if (cidade === undefined || bairro === undefined || (bairro.nome ?? '') === nome) return
      const { nome: _antes, ...resto } = bairro
      const novo = nome === '' ? resto : { ...resto, nome }
      withHistory((m) => ({ ...m, cidade: { ...cidade, bairros: cidade.bairros.map((b) => (b === bairro ? novo : b)) } }), juntar)
    },
  } satisfies Partial<MapStoreState>
}
