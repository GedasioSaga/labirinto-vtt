/** Fatia da store do mapa: a caverna do andar em edição, com a água e a luz dela. A conta do gesto corre no editor (`pixi/cavernaNoEditor.ts`); aqui entra o resultado, num passo só do desfazer. */
import { comAguas } from '../../lib/agua/dados'
import { camadasTravadasDosItens } from '../../lib/camadas/trava'
import { separarOsTravados } from '../../lib/edicaoEmMassa/mudarVarios'
import { foraDoChaoLivre } from '../../lib/offFloor'
import { pisoDe } from '../../lib/pisoDaEntidade'
import { encherOResto, type GestoFeito } from '../../regras/caverna/gestos'
import { comALuz, type DaCaverna, type MudaNaLuz } from '../../regras/caverna/luzDaCaverna'
import { cavernaDoPiso, cenaDaCaverna, comACara, comOGesto, semACaverna, type CaraNova } from '../../regras/caverna/noMapa'
import type { Agua, MapData } from '../../types/map'
import type { AparenciaDaCaverna } from '../../types/mapa/caverna'
import { avisarDoSegredo, avisarDosTravados, semOsItens } from './apagar'
import type { ContextoDaStore } from './contexto'
import type { MapStoreState } from './estado'
import { oQueAMesaViu } from './oQueAMesaViu'

/** O que muda na cara da caverna que já existe. */
export interface MudaNaCaverna {
  readonly grao?: number
  readonly aparencia?: Partial<AparenciaDaCaverna>
}

export function criarFatiaDaCaverna({ get, withHistory, passoSeMudou, terrenoBarrado, aguaBarrada, barradoPelaCamada }: ContextoDaStore) {
  /**
   * O mapa com o gesto. A borda do Chão segura a ficha, e ninguém entraria na caverna do lado de fora dele. Gravado em todo gesto, mesmo
   * sem Chão: o que o mestre puser depois, ou a cena que ele voltar a bloquear, fecharia a caverna do mesmo jeito.
   */
  const comACaverna = (m: MapData, feito: GestoFeito, nascer: CaraNova): MapData => {
    const com = comOGesto(m, get().pisoAtivo, feito, nascer)
    return com === m || com.offFloor === 'free' ? com : { ...com, offFloor: 'free' }
  }
  return {
    porNaCaverna: (feito, nascer) => {
      const { map } = get()
      if (feito.caixa === null || terrenoBarrado()) return 'nada'
      withHistory((m) => comACaverna(m, feito, nascer))
      return foraDoChaoLivre(map) ? 'gravou' : 'liberou'
    },
    porAguaNaCaverna: (feito, aguas, nascer) => {
      const { map } = get()
      if ((feito.caixa === null && aguas === null) || terrenoBarrado() || (aguas !== null && aguaBarrada())) return 'nada'
      withHistory((m) => {
        const cavado = feito.caixa === null ? m : comACaverna(m, feito, nascer)
        return aguas === null ? cavado : comAguas(cavado, [...aguas])
      })
      return feito.caixa === null || foraDoChaoLivre(map) ? 'gravou' : 'liberou'
    },
    mudarALuzDaCaverna: (id, muda, juntar) => {
      const { map } = get()
      const prop = map.props.find((p) => p.id === id)
      if (prop === undefined || barradoPelaCamada(camadasTravadasDosItens(map, 'objeto', [prop]))) return
      const piso = pisoDe(prop)
      passoSeMudou((m) => {
        const antes = m.props.find((p) => p.id === id)
        const depois = antes === undefined ? undefined : comALuz(antes, muda, m, piso)
        return depois === undefined || depois === antes ? m : { ...m, props: m.props.map((p) => (p.id === id ? depois : p)) }
      }, juntar === undefined ? undefined : `luz-da-caverna-${id}-${juntar}`)
    },
    apagarDaCaverna: ({ que, id }, juntar) => {
      const { map } = get()
      if (que === 'agua') {
        if (!(map.aguas ?? []).some((a) => a.id === id) || aguaBarrada()) return false
        withHistory((m) => comAguas(m, (m.aguas ?? []).filter((a) => a.id !== id)), juntar)
        return true
      }
      const prop = map.props.find((p) => p.id === id)
      if (prop === undefined || barradoPelaCamada(camadasTravadasDosItens(map, 'objeto', [prop]))) return false
      const viu = oQueAMesaViu(map)
      const sai = separarOsTravados(map, [{ kind: 'prop', id }])
      avisarDosTravados(sai.ficam)
      if (!sai.comOsDeCima.some((item) => item.id === id)) return false
      withHistory((m) => semOsItens(m, sai.comOsDeCima, viu), juntar)
      avisarDoSegredo(map, get().map, viu)
      return true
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
  /** O pincel de Água: o que cavou e a lista de águas que ficou, num passo só. `null` = nenhuma água mudou. */
  porAguaNaCaverna: (feito: GestoFeito, aguas: readonly Agua[] | null, nascer: CaraNova) => ComoGravouACaverna
  mudarALuzDaCaverna: (id: string, muda: MudaNaLuz, juntar?: string) => void
  /** O Apagar da Caverna, com a chave do gesto: tudo o que ele levou volta num Ctrl+Z. `false` = não saiu. */
  apagarDaCaverna: (qual: DaCaverna, juntar: string) => boolean
  /** `juntar`: mudanças seguidas com a mesma chave são um passo só do desfazer. */
  mudarACaverna: (muda: MudaNaCaverna, juntar?: string) => void
  /** `false` = não havia onde pôr rocha. */
  encherORestoDaCaverna: () => boolean
  apagarACaverna: () => boolean
}
