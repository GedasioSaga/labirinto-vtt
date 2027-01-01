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
import { cavernaDoPiso, comACara, comARocha, comEnfeites, comODegrau, comTudoNoLugar, gestoNoMapa, gradeDaCaverna, type CaraNova, type JeitoDeCavar } from '../../regras/caverna/noMapa'
import { levarJunto } from '../../regras/caverna/partes/dentro'
import { andarNaMao, mudarParte, vaoComAParte, type MudaNaParte, type ParteMudada } from '../../regras/caverna/partes/editar'
import { oQueOCadeadoSegura } from '../../regras/caverna/pronta/cadeado'
import { comAPronta, paraAProxima, semAPronta, type ProntaFeita } from '../../regras/caverna/pronta/fazer'
import { comOQueEraMeu, type OQueFica } from '../../regras/caverna/pronta/guardar'
import type { LugarDaPronta } from '../../regras/caverna/pronta/lugar'
import type { Ponto } from '../../regras/cidade/contas'
import type { Agua, MapData } from '../../types/map'
import type { AparenciaDaCaverna, DegrauDaCaverna, EnfeitesDaCaverna, ParteDaCaverna } from '../../types/mapa/caverna'
import { avisarDoSegredo, avisarDosTravados, semOsItens } from './apagar'
import type { ContextoDaStore } from './contexto'
import type { MapStoreState } from './estado'
import { oQueAMesaViu } from './oQueAMesaViu'

/** O que muda na cara da caverna que já existe. */
export interface MudaNaCaverna {
  readonly grao?: number
  readonly aparencia?: Partial<AparenciaDaCaverna>
}

/** Nestas, a água, as luzes e as pontes de dentro da parte vão junto. */
const LEVAM_JUNTO: ReadonlySet<MudaNaParte['como']> = new Set(['mover', 'copiar', 'transformar', 'apagar'])
const NAO_PARA_EM_PE = 'Aí ela não para em pé: as duas pontas precisam de chão firme.'

export function criarFatiaDaCaverna({ get, withHistory, passoSeMudou, terrenoBarrado, aguaBarrada, barradoPelaCamada }: ContextoDaStore) {
  const livre = (m: MapData): MapData => (m.offFloor === 'free' ? m : { ...m, offFloor: 'free' })
  /**
   * O mapa com o gesto. A borda do Chão segura a ficha, e ninguém entraria na caverna do lado de fora dele. Gravado em todo gesto, mesmo
   * sem Chão: o que o mestre puser depois, ou a cena que ele voltar a bloquear, fecharia a caverna do mesmo jeito.
   */
  const comACaverna = (m: MapData, feito: GestoFeito, nascer: CaraNova): { readonly map: MapData; readonly avisos: readonly string[] } => {
    const { map: com, avisos } = gestoNoMapa(m, get().pisoAtivo, feito, nascer)
    return { map: com === m ? com : livre(com), avisos }
  }
  /** A pronta mexe no terreno, na água e nos objetos de uma vez. */
  const prontaBarrada = (): boolean => terrenoBarrado() || aguaBarrada() || barradoPelaCamada(isLayerLocked(get().map.lockedLayers, 'objetos') ? ['objetos'] : [])
  const NADA: GravouNaCaverna = { como: 'nada', avisos: [] }
  /** A água, a luz ou a ponte escolhida, com cada ponto dela por onde `leva` diz. */
  const levarDaCaverna = ({ que, id }: DaCaverna, leva: (p: Ponto) => Ponto): string => {
    const { map, pisoAtivo } = get()
    const barrada = que === 'agua' ? aguaBarrada() : que === 'luz' ? barradoPelaCamada(camadasTravadasDosItens(map, 'objeto', map.props.filter((p) => p.id === id))) : terrenoBarrado()
    if (barrada) return ''
    const vao = { aguas: new Set(que === 'agua' ? [id] : []), luzes: new Set(que === 'luz' ? [id] : []), ligacoes: new Set(que === 'ligacao' ? [id] : []) }
    const { map: novo, avisos } = comTudoNoLugar(levarJunto(map, pisoAtivo, gradeDaCaverna(map, pisoAtivo), vao, { como: 'vai', leva }), pisoAtivo)
    if (que === 'ligacao' && !ligacoesDoPiso(novo, pisoAtivo).some((l) => l.id === id)) return NAO_PARA_EM_PE
    passoSeMudou(() => novo)
    return avisos.join(' ')
  }
  return {
    porNaCaverna: (feito, nascer) => {
      const { map } = get()
      if (feito.caixa === null || terrenoBarrado()) return NADA
      const { map: novo, avisos } = comACaverna(map, feito, nascer)
      withHistory(() => novo)
      return { como: foraDoChaoLivre(map) ? 'gravou' : 'liberou', avisos }
    },
    naParteDaCaverna: (parte, muda, jeito, juntar) => {
      const { map, pisoAtivo } = get()
      if (terrenoBarrado()) return null
      const andar = andarNaMao(map, pisoAtivo, jeito)
      if (andar === null) return null
      if (LEVAM_JUNTO.has(muda.como)) {
        const { aguas, luzes } = vaoComAParte(andar, parte)
        if ((aguas.size > 0 && aguaBarrada()) || (luzes.size > 0 && barradoPelaCamada(camadasTravadasDosItens(map, 'objeto', map.props.filter((p) => luzes.has(p.id)))))) return null
      }
      const feita = mudarParte(andar, parte, muda)
      if (feita.map !== map) passoSeMudou(() => livre(feita.map), juntar === undefined ? undefined : `parte-da-caverna-${feita.parte?.id ?? parte.id}-${juntar}`)
      return feita
    },
    moverDaCaverna: (qual, dx, dy) => levarDaCaverna(qual, ([x, y]) => [x + dx, y + dy]),
    puxarDaCaverna: (qual, muda) => {
      if ('leva' in muda) return levarDaCaverna(qual, muda.leva)
      const { map, pisoAtivo } = get()
      const { que, id } = qual
      if (que === 'ligacao') return get().mudarLigacaoDaCaverna(id, { pontas: [muda.pontos[0], muda.pontos[muda.pontos.length - 1]] })
      if (que !== 'agua' || aguaBarrada()) return ''
      const grade = gradeDaCaverna(map, pisoAtivo)
      const pontos = muda.pontos.map(([x, y]) => ({ x: x * grade, y: y * grade }))
      passoSeMudou((m) => comAguas(m, (m.aguas ?? []).map((a) => (a.id === id ? { ...a, pontos } : a))))
      return ''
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
    porACavernaPronta: (feita, { largura, altura }, piso, fica) => {
      if (prontaBarrada()) return null
      const { map } = get()
      const pronta = comAPronta({ ...paraAProxima(map, piso), width: largura, height: altura }, piso, feita)
      const { map: novo, avisos } = fica === undefined ? pronta : comOQueEraMeu(pronta.map, piso, { ...fica, seguro: oQueOCadeadoSegura(map, piso) })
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
  /** A parte escolhida, mudada num passo só, com o que há dentro dela. `null` = o cadeado de uma camada segurou. */
  naParteDaCaverna: (parte: ParteDaCaverna, muda: MudaNaParte, jeito: JeitoDeCavar, juntar?: string) => ParteMudada | null
  /** Leva a água, a luz ou a ponte escolhida, em quadrados da caverna. Devolve o que dizer ao mestre; vazio = nada. */
  moverDaCaverna: (qual: DaCaverna, dx: number, dy: number) => string
  /** A margem da água ou as pontas da ponte onde as alças deixaram, ou a água esticada e girada, em quadrados da caverna. Devolve o que dizer. */
  puxarDaCaverna: (qual: DaCaverna, muda: { readonly pontos: readonly Ponto[] } | { readonly leva: (p: Ponto) => Ponto }) => string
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
  /** A caverna do botão no lugar da que havia, com o mapa no tamanho dela, num passo só. `fica`: o que passa da que estava aqui para ela. `null` = barrada; senão, quem saiu do lugar. */
  porACavernaPronta: (feita: ProntaFeita, lugar: Pick<LugarDaPronta, 'largura' | 'altura'>, piso: number, fica?: Omit<OQueFica, 'seguro'>) => readonly string[] | null
}
