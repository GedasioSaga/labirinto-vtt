/** Fatia da store do mapa: a caverna do andar em edição, com a água e a luz dela. A conta do gesto corre no editor (`pixi/cavernaNoEditor.ts`); aqui entra o resultado, num passo só do desfazer. */
import { comAguas } from '../../lib/agua/dados'
import { camadasTravadasDosItens } from '../../lib/camadas/trava'
import { isLayerLocked } from '../../lib/layers'
import { separarOsTravados } from '../../lib/edicaoEmMassa/mudarVarios'
import { foraDoChaoLivre } from '../../lib/offFloor'
import { pisoDe } from '../../lib/pisoDaEntidade'
import type { GestoFeito } from '../../regras/caverna/gestos'
import { ligacoesDoPiso, mudarLigacao, porLigacao, tirarLigacoes, type LigacaoNaMao, type MudaNaLigacao } from '../../regras/caverna/ligacoes'
import { comALuz, type DaCaverna, type MudaNaLuz } from '../../regras/caverna/luzDaCaverna'
import { cavernaDoPiso, comACara, comARocha, comEnfeites, comODegrau, comTudoNoLugar, gestoNoMapa, type CaraNova } from '../../regras/caverna/noMapa'
import { comAPronta, semAPronta, type ProntaFeita } from '../../regras/caverna/pronta/fazer'
import type { LugarDaPronta } from '../../regras/caverna/pronta/lugar'
import type { Ponto } from '../../regras/cidade/contas'
import type { Agua, MapData } from '../../types/map'
import type { AparenciaDaCaverna, DegrauDaCaverna, EnfeitesDaCaverna } from '../../types/mapa/caverna'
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
  const comACaverna = (m: MapData, feito: GestoFeito, nascer: CaraNova): { readonly map: MapData; readonly avisos: readonly string[] } => {
    const { map: com, avisos } = gestoNoMapa(m, get().pisoAtivo, feito, nascer)
    return { map: com === m || com.offFloor === 'free' ? com : { ...com, offFloor: 'free' }, avisos }
  }
  /** A pronta mexe no terreno, na água e nos objetos de uma vez. */
  const prontaBarrada = (): boolean => terrenoBarrado() || aguaBarrada() || barradoPelaCamada(isLayerLocked(get().map.lockedLayers, 'objetos') ? ['objetos'] : [])
  const NADA: GravouNaCaverna = { como: 'nada', avisos: [] }
  return {
    porNaCaverna: (feito, nascer) => {
      const { map } = get()
      if (feito.caixa === null || terrenoBarrado()) return NADA
      const { map: novo, avisos } = comACaverna(map, feito, nascer)
      withHistory(() => novo)
      return { como: foraDoChaoLivre(map) ? 'gravou' : 'liberou', avisos }
    },
    porAguaNaCaverna: (feito, aguas, nascer) => {
      const { map } = get()
      if ((feito.caixa === null && aguas === null) || terrenoBarrado() || (aguas !== null && aguaBarrada())) return NADA
      const { map: cavado, avisos } = feito.caixa === null ? { map, avisos: [] } : comACaverna(map, feito, nascer)
      withHistory(() => (aguas === null ? cavado : comAguas(cavado, [...aguas])))
      return { como: feito.caixa === null || foraDoChaoLivre(map) ? 'gravou' : 'liberou', avisos }
    },
    porLigacaoNaCaverna: (mao, a, b) => {
      const { map, pisoAtivo } = get()
      if (terrenoBarrado()) return { motivo: '' }
      const posta = porLigacao(map, pisoAtivo, mao, a, b)
      if ('motivo' in posta) return posta
      withHistory(() => posta.map)
      return { id: posta.id }
    },
    mudarLigacaoDaCaverna: (id, muda, juntar) => {
      const { map, pisoAtivo } = get()
      if (terrenoBarrado()) return ''
      const mudada = mudarLigacao(map, pisoAtivo, id, muda)
      if ('motivo' in mudada) return mudada.motivo
      if (mudada.map === map) return ''
      const { map: novo, avisos } = comTudoNoLugar(mudada.map, pisoAtivo)
      passoSeMudou(() => novo, juntar === undefined ? undefined : `ligacao-da-caverna-${id}-${juntar}`)
      return avisos.join(' ')
    },
    mudarODegrauDaCaverna: (degrau) => {
      const { map, pisoAtivo } = get()
      if (terrenoBarrado()) return ''
      const { map: novo, avisos } = comODegrau(map, pisoAtivo, degrau)
      passoSeMudou(() => novo)
      return avisos.join(' ')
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
      const { map, pisoAtivo } = get()
      if (que === 'ligacao') {
        if (!ligacoesDoPiso(map, pisoAtivo).some((l) => l.id === id) || terrenoBarrado()) return false
        withHistory((m) => comTudoNoLugar(tirarLigacoes(m, pisoAtivo, new Set([id])), pisoAtivo).map, juntar)
        return true
      }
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
    porEnfeitesNaCaverna: (enfeites) => {
      if (!terrenoBarrado()) passoSeMudou((m) => comEnfeites(m, get().pisoAtivo, enfeites))
    },
    mudarARochaDaCaverna: (casca, irregular, juntar) => {
      const { map, pisoAtivo } = get()
      if (cavernaDoPiso(map, pisoAtivo) === undefined || terrenoBarrado()) return false
      const { map: novo } = comARocha(map, pisoAtivo, casca, irregular)
      passoSeMudou(() => novo, juntar === undefined ? undefined : `rocha-da-caverna-${juntar}`)
      return novo !== map
    },
    apagarACaverna: () => {
      const { map, pisoAtivo } = get()
      const caverna = cavernaDoPiso(map, pisoAtivo)
      if (caverna === undefined || (caverna.pronta === undefined ? terrenoBarrado() : prontaBarrada())) return false
      withHistory((m) => comTudoNoLugar(semAPronta(m, pisoAtivo), pisoAtivo).map)
      return true
    },
    cavernaProntaBarrada: prontaBarrada,
    porACavernaPronta: (feita, { largura, altura }, piso) => {
      if (prontaBarrada()) return null
      const { map: novo, avisos } = comAPronta({ ...semAPronta(get().map, piso), width: largura, height: altura }, piso, feita)
      withHistory(() => novo, undefined, piso)
      return avisos
    },
  } satisfies Partial<MapStoreState>
}

/** `liberou`: gravou, e o Fora do Chão passou a livre no mesmo passo. */
export type ComoGravouACaverna = 'nada' | 'gravou' | 'liberou'

export interface GravouNaCaverna {
  readonly como: ComoGravouACaverna
  /** O que saiu do lugar junto: a ponte que perdeu o chão, a ficha que ficaria no ar. */
  readonly avisos: readonly string[]
}

export interface AcoesDaCaverna {
  porNaCaverna: (feito: GestoFeito, nascer: CaraNova) => GravouNaCaverna
  /** O pincel de Água: o que cavou e a lista de águas que ficou, num passo só. `null` = nenhuma água mudou. */
  porAguaNaCaverna: (feito: GestoFeito, aguas: readonly Agua[] | null, nascer: CaraNova) => GravouNaCaverna
  /** A ponte, a escada ou a rampa de um ponto a outro, em quadrados da caverna; ou por que não dá. */
  porLigacaoNaCaverna: (mao: LigacaoNaMao, a: Ponto, b: Ponto) => { readonly id: string } | { readonly motivo: string }
  /** O que dizer ao mestre: por que não mudou, ou quem saiu do lugar. Vazio = nada. */
  mudarLigacaoDaCaverna: (id: string, muda: MudaNaLigacao, juntar?: string) => string
  /** Quanto vale cada nível do andar. */
  mudarODegrauDaCaverna: (degrau: DegrauDaCaverna) => string
  mudarALuzDaCaverna: (id: string, muda: MudaNaLuz, juntar?: string) => void
  /** O Apagar da Caverna, com a chave do gesto: tudo o que ele levou volta num Ctrl+Z. Sem chave, é um passo só dela. `false` = não saiu. */
  apagarDaCaverna: (qual: DaCaverna, juntar?: string) => boolean
  /** `juntar`: mudanças seguidas com a mesma chave são um passo só do desfazer. */
  mudarACaverna: (muda: MudaNaCaverna, juntar?: string) => void
  /** O que o pincel tirou e pôs de planta e pedra, num passo só. `undefined` = tudo de volta ao sorteio. */
  porEnfeitesNaCaverna: (enfeites: EnfeitesDaCaverna | undefined) => void
  /** A rocha do andar no mapa todo (`null`) ou só até esta largura, em quadrados, com a beira tremendo assim. `false` = nada mudou. */
  mudarARochaDaCaverna: (casca: number | null, irregular: number, juntar?: string) => boolean
  /** A pronta leva junto a água, as luzes e os objetos que nasceram com ela. */
  apagarACaverna: () => boolean
  /** Uma das camadas que a caverna pronta usa está com o cadeado? Avisa qual. */
  cavernaProntaBarrada: () => boolean
  /** A caverna do botão no lugar da que havia, com o mapa no tamanho dela, num passo só. `null` = barrada; senão, quem saiu do lugar. */
  porACavernaPronta: (feita: ProntaFeita, lugar: Pick<LugarDaPronta, 'largura' | 'altura'>, piso: number) => readonly string[] | null
}
