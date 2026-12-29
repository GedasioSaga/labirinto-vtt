/** Fatia da store do mapa: a caverna do andar em edição. A conta do gesto corre no editor (`pixi/cavernaNoEditor.ts`); aqui entra o resultado, num passo só do desfazer. */
import { setSceneOffFloor } from '../../lib/mapFactory'
import { cenaTemChao, foraDoChaoLivre } from '../../lib/offFloor'
import { encherOResto, type GestoFeito } from '../../regras/caverna/gestos'
import { cavernaDoPiso, cenaDaCaverna, comACara, comOGesto, semACaverna, type CaraNova } from '../../regras/caverna/noMapa'
import type { AparenciaDaCaverna } from '../../types/mapa/caverna'
import type { ContextoDaStore } from './contexto'
import type { MapStoreState } from './estado'

/** O que muda na cara da caverna que já existe. */
export interface MudaNaCaverna {
  readonly grao?: number
  readonly aparencia?: Partial<AparenciaDaCaverna>
}

export function criarFatiaDaCaverna({ get, withHistory, passoSeMudou, terrenoBarrado }: ContextoDaStore) {
  return {
    porNaCaverna: (feito, nascer) => {
      const { map, pisoAtivo } = get()
      if (feito.caixa === null || terrenoBarrado()) return 'nada'
      // Num mapa com Chão, a borda dele segura a ficha: a caverna cavada do lado de fora nasceria sem ninguém poder entrar.
      const libera = cavernaDoPiso(map, pisoAtivo) === undefined && cenaTemChao(map) && !foraDoChaoLivre(map)
      withHistory((m) => {
        const com = comOGesto(m, pisoAtivo, feito, nascer)
        return libera ? setSceneOffFloor(com, 'free') : com
      })
      return libera ? 'liberou' : 'gravou'
    },
    mudarACaverna: (muda, juntar) => {
      if (!terrenoBarrado()) passoSeMudou((m) => comACara(m, get().pisoAtivo, muda), juntar)
    },
    encherORestoDaCaverna: () => {
      const { map, pisoAtivo } = get()
      const caverna = cavernaDoPiso(map, pisoAtivo)
      if (caverna === undefined || terrenoBarrado()) return false
      const feito = encherOResto(cenaDaCaverna(map, pisoAtivo, { casca: 0, irregular: 0 }))
      if (feito.caixa === null) return false
      withHistory((m) => comOGesto(m, pisoAtivo, feito, caverna))
      return true
    },
    apagarACaverna: () => {
      const { map, pisoAtivo } = get()
      if (cavernaDoPiso(map, pisoAtivo) === undefined || terrenoBarrado()) return false
      withHistory((m) => semACaverna(m, pisoAtivo))
      return true
    },
  } satisfies Partial<MapStoreState>
}

/** `liberou`: gravou, e o Fora do Chão passou a livre no mesmo passo. */
export type ComoGravouACaverna = 'nada' | 'gravou' | 'liberou'

export interface AcoesDaCaverna {
  porNaCaverna: (feito: GestoFeito, nascer: CaraNova) => ComoGravouACaverna
  /** `juntar`: mudanças seguidas com a mesma chave são um passo só do desfazer. */
  mudarACaverna: (muda: MudaNaCaverna, juntar?: string) => void
  /** `false` = não havia onde pôr rocha. */
  encherORestoDaCaverna: () => boolean
  apagarACaverna: () => boolean
}
