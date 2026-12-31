/**
 * A OBRA NA TELA (P35): o botão "Encher" ou "Outra cidade pronta" até a última casa. O worker faz a conta (`regras/cidade/pronta/`), e
 * cada leva entra no mapa no mesmo passo do desfazer: um Ctrl+Z só traz de volta o que havia. Parar deixa o que já nasceu. Param também,
 * do mesmo jeito, outro gesto na cidade e a parede, o chão ou a água que o mestre muda no meio; o desfazer e a outra cena a largam.
 */
import { create } from 'zustand'
import { mesmosArredores } from '../../regras/cidade/arredores'
import type { VoltaDaConta } from '../../regras/cidade/conta.worker'
import { bairrosEmTexto, casasEmTexto, oQueSaiEmTexto, pontosEmTexto } from '../../regras/cidade/emTexto'
import { LUZES_DE_FABRICA } from '../../regras/cidade/estilo'
import { COR_DA_HORA_DE_FABRICA } from '../../regras/luz/corDaHora'
import { comAAparencia } from '../../regras/cidade/noMapa'
import { escolhasDosMoinhosDaqui } from '../../regras/cidade/gestosDosMoinhos'
import { criarAtendente, type PedidoDaObra } from '../../regras/cidade/pronta/atender'
import { brancaEAzul } from '../../regras/cidade/pronta/brancaEAzul'
import { cenaDaObra } from '../../regras/cidade/pronta/caverna'
import { ESCOLHAS_DA_CIDADE } from '../../regras/cidade/pronta/escolhas'
import { TEMPESTADE_DO_PRONTO, imperioPronto, type ImperioPronto } from '../../regras/cidade/pronta/imperiosProntos'
import { chaoEmVolta } from '../../regras/cidade/emVolta/chaoEmVolta'
import { comATempestade, naAreiaDeFerro } from '../../regras/cidade/emVolta/tempestade'
import { enfeitesDoImperio } from '../../regras/cidade/imperio/escolhas'
import { aguaQueBarraNoPonto } from '../../lib/agua/regra'
import { pisoDe } from '../../lib/pisoDaEntidade'
import { comOTipo, enfeitesDoMar, type DoTipo } from '../../regras/cidade/mar/escolhas'
import { qualLigacao } from '../../regras/cidade/mar/ilhas/ligacao'
import { travessiasDa } from '../../regras/cidade/mar/travessias'
import { aindaEComoNasceu, contarACidade, lugarDaCidade, marcaDaCidade, ruasDaObra, semACidade, temMar, terrenoDaObra, type CidadeQueSai, type LugarDaCidade } from '../../regras/cidade/pronta/lugar'
import { idsDosMarcos } from '../../regras/cidade/pronta/marDaObra'
import { comALeva, type LevaDaObra } from '../../regras/cidade/pronta/obra'
import { casasDaComum } from '../../regras/cidade/pronta/planta'
import { PONTOS_PRESOS, pontosPresos } from '../../regras/lugares/cadeado'
import type { MapData } from '../../types/map'
import type { BotaoDaCidade, CidadeDoMapa, CidadePronta, EscolhasDaCidade } from '../../types/mapa/cidade'
import type { MarDaCidade, TipoComMar, TipoDaCidade } from '../../types/mapa/cidadeDoMar'
import type { TempestadeDeFerro } from '../../types/mapa/ambiente'
import { useAdventureStore } from '../adventureStore'
import { useFerramentaDoBairro } from '../ferramentaDoBairro'
import { mapChangeCause, useMapStore } from '../mapStore'
import { useToastStore } from '../toastStore'
import { pontosComAMaoDele, pontosDaCidadeNova, usePontosDaCidade } from '../pontosDaCidade'
import { mandarAoFio, outraSemente, ouvirOFio } from './fioDaConta'

/** Não há lugar ao lado da cidade do mestre: o cartão pergunta antes de trocar. */
export interface PerguntaDaCidade {
  readonly botao: BotaoDaCidade
  /** A semente de quem vai nascer, quando não é a do cartão ("Refazer esta cidade"). */
  readonly semente?: number
  /** O que o mestre mudou está num ponto turístico, e não na cidade. */
  readonly nosPontos?: true
  readonly sai: CidadeQueSai
  readonly umaCapital?: true
  /** A cena e a cidade de que ela fala. */
  readonly cena: string
  readonly cidade: CidadeDoMapa | undefined
}

interface EstadoDaObra {
  escolhas: EscolhasDaCidade
  /** A que o mestre escreveu. `null` = a próxima cidade usa a `sorteada`. */
  semente: number | null
  /** Já sorteada antes do clique: o cartão a mostra, e o tamanho e a planta que ele diz são os dela. */
  sorteada: number
  /** O que ele escolheu nos outros tipos de cidade, para voltar como estava. */
  deOutroTipo: DoTipo
  /** A cidade que está nascendo. */
  obra: { readonly feitas: number; readonly total: number } | null
  pergunta: PerguntaDaCidade | null
  /** A tempestade de ferro com que a próxima cidade nasce. `null` = sem ela. */
  tempestade: TempestadeDeFerro | null
  /** A cor da hora com que nasce a cidade do mapa que não tem nenhuma. No que já tem, a próxima nasce com a dela. */
  corDaMao: number
  mudarEscolhas: (muda: Partial<EscolhasDaCidade>) => void
  mudarTipo: (tipo: TipoDaCidade | 'murada') => void
  /** Põe no cartão as escolhas da cidade branca e azul deste tipo. */
  usarABranca: (tipo: TipoComMar) => void
  /** Põe no cartão as escolhas de um império pronto, e a tempestade que ele traz. */
  usarOImperio: (qual: ImperioPronto) => void
  /** Põe no cartão estas escolhas inteiras: as de uma cidade pronta de um formato, ou as do sorteio. */
  usarEstas: (escolhas: EscolhasDaCidade) => void
  usarSemente: (semente: number | null) => void
  sortearOutra: () => void
  /** Põe no cartão o que repete esta cidade, do mapa ou da receita: a semente e as escolhas dela. */
  usarAsDe: (cidade: Pick<CidadePronta, 'semente' | 'escolhas'>) => void
  largarAPergunta: () => void
}

/** O que ele escolheu no tipo de agora fica guardado para quando voltar a ele. */
const guardarOTipo = ({ escolhas: { tipo, costa, ilhas, noMar, imperio, estilo, moinhos, muralhas, formato }, deOutroTipo: de }: Pick<EstadoDaObra, 'escolhas' | 'deOutroTipo'>): DoTipo => (
  // A capital não veste a branca e azul nem tem moinho: os dois esperam o mestre sair dela.
  { costa: costa ?? de.costa, ilhas: ilhas ?? de.ilhas, noMar: noMar ?? de.noMar, imperio: imperio ?? de.imperio, estilo: tipo === 'imperio' ? de.estilo : estilo, moinhos: tipo === 'imperio' ? de.moinhos : moinhos, muralhas: { ...de.muralhas, [tipo ?? 'murada']: muralhas }, ...(formato === undefined && de.formatos === undefined ? {} : { formatos: { ...de.formatos, [tipo ?? 'murada']: formato } }) }
)

/**
 * As escolhas com a cara da cidade que está no mapa: é a dela que o cartão mostra e muda. Dos moinhos, quantos estão de pé. Sem cidade,
 * ficam as da mão.
 */
function comACaraDaqui(escolhas: EscolhasDaCidade, cidade: CidadeDoMapa | undefined, corDaMao: number): EscolhasDaCidade {
  // O cartão de um mapa antigo mostra a tinta suave dele: a cidade nova de outro mapa não a herda.
  if (cidade === undefined) return escolhas.corDaHora === corDaMao ? escolhas : { ...escolhas, corDaHora: corDaMao }
  const moinhos = cidade.moinhos !== undefined ? escolhasDosMoinhosDaqui(cidade) : escolhas.moinhos === undefined ? undefined : { ...escolhas.moinhos, quantos: 0 }
  // O verde, a riqueza e as bandeiras mudam na hora: o cartão mostra os da capital que está aqui, se é de uma que ele fala.
  const imperio = escolhas.imperio === undefined || cidade.imperio === undefined ? escolhas.imperio : { ...escolhas.imperio, ...enfeitesDoImperio(cidade.imperio) }
  const daCapital = escolhas.tipo === 'imperio' ? { estilo: undefined, moinhos: undefined } : { estilo: cidade.estilo, moinhos }
  const novas = { ...escolhas, ...daCapital, luzes: cidade.luzes, ruasAcesas: cidade.ruasAcesas, corDaHora: cidade.corDaHora, imperio, terreno: cidade.terreno }
  const cara = (e: EscolhasDaCidade): string => JSON.stringify([e.estilo, e.moinhos, e.luzes, e.ruasAcesas, e.corDaHora, e.imperio, e.terreno])
  return cara(novas) === cara(escolhas) ? escolhas : novas
}

/** O tipo e as escolhas do mar da cidade do botão que está no mapa. A ligação é a das travessias de pé. `null` = não há, ou ela foi feita à mão. */
function doTipoDaqui({ cidade, floor }: MapData): DoTipo | null {
  const nasceu = cidade?.pronta?.escolhas
  if (nasceu === undefined) return null
  const { tipo, costa, ilhas, noMar, imperio, muralhas, formato } = nasceu
  const ligacao = qualLigacao(floor.map(({ obra }) => ({ tipos: travessiasDa(obra).map(([qual]) => qual) })))
  return { tipo, costa, ilhas: ilhas === undefined || ligacao === null ? ilhas : { ...ilhas, ligacao }, noMar, imperio, muralhas: { [tipo ?? 'murada']: muralhas }, formatos: { [tipo ?? 'murada']: formato } }
}

const soOTipo = ({ tipo, costa, ilhas, noMar, imperio, formato }: Pick<EscolhasDaCidade, 'tipo' | 'costa' | 'ilhas' | 'noMar' | 'imperio' | 'formato'>): string => JSON.stringify([tipo, costa, ilhas, noMar, imperio, formato])

/** As escolhas da próxima cidade: preferência da mão, fora do mapa e do desfazer. */
export const useObraDaCidade = create<EstadoDaObra>()((set) => ({
  // A cidade nova nasce acesa; a que já está no mapa segue como foi gravada.
  escolhas: { ...ESCOLHAS_DA_CIDADE, luzes: LUZES_DE_FABRICA, corDaHora: COR_DA_HORA_DE_FABRICA },
  semente: null,
  sorteada: outraSemente(),
  deOutroTipo: {},
  obra: null,
  pergunta: null,
  tempestade: null,
  corDaMao: COR_DA_HORA_DE_FABRICA,
  mudarEscolhas: (muda) => set((s) => ({ escolhas: { ...s.escolhas, ...muda }, pergunta: null })),
  mudarTipo: (tipo) => set((s) => {
    const deOutroTipo = guardarOTipo(s)
    return { escolhas: comOTipo(s.escolhas, tipo, deOutroTipo), deOutroTipo, pergunta: null }
  }),
  usarABranca: (tipo) => set((s) => ({ escolhas: brancaEAzul(s.escolhas, tipo), deOutroTipo: guardarOTipo(s), pergunta: null })),
  usarOImperio: (qual) => set((s) => ({ escolhas: imperioPronto(s.escolhas, qual), tempestade: TEMPESTADE_DO_PRONTO[qual], deOutroTipo: guardarOTipo(s), pergunta: null })),
  usarEstas: (escolhas) => set((s) => ({ escolhas, deOutroTipo: guardarOTipo(s), pergunta: null })),
  usarSemente: (semente) => set({ semente }),
  sortearOutra: () => set({ semente: null, sorteada: outraSemente(), pergunta: null }),
  usarAsDe: ({ semente, escolhas }) => set((s) => ({ semente, escolhas, deOutroTipo: guardarOTipo(s), pergunta: null, ...(escolhas.corDaHora === undefined ? {} : { corDaMao: escolhas.corDaHora }) })),
  largarAPergunta: () => {
    set({ pergunta: null })
    acertarACara()
  },
}))

/** O cartão volta a mostrar a cara da cidade do mapa. No meio de uma obra, não: ela ainda não tem os moinhos dela. */
export function acertarACara(): void {
  if (obra !== null) return
  const { escolhas, tempestade, corDaMao } = useObraDaCidade.getState()
  const { map } = useMapStore.getState()
  const novas = comACaraDaqui(escolhas, map.cidade, corDaMao)
  if (novas !== escolhas) useObraDaCidade.setState({ escolhas: novas })
  // Na areia de ferro, a da mão é a que está caindo no mapa: a próxima cidade nasce com ela, ligada ou não.
  const daqui = naAreiaDeFerro(map) ? map.ambiente?.tempestadeDeFerro ?? null : tempestade
  if (daqui !== tempestade) useObraDaCidade.setState({ tempestade: daqui })
}

/** O cartão mostra a cidade do mapa inteira, com o tipo e as escolhas do mar: ela mudou sem ele (outra cena, o desfazer, o fim da obra). */
function acertarOCartao(): void {
  if (obra !== null) return
  const daqui = doTipoDaqui(useMapStore.getState().map)
  const cartao = useObraDaCidade.getState()
  if (daqui !== null && soOTipo({ ...daqui, formato: daqui.formatos?.[daqui.tipo ?? 'murada'] }) !== soOTipo(cartao.escolhas)) useObraDaCidade.setState({ escolhas: comOTipo(cartao.escolhas, daqui.tipo ?? 'murada', daqui), deOutroTipo: guardarOTipo(cartao) })
  acertarACara()
}

/** A pergunta ainda vale? Trocada a cena, ou mexida a cidade de que ela falava, não: a resposta mudaria outra coisa. */
export const perguntaDeAgora = (pergunta: PerguntaDaCidade | null, { id, cidade }: Pick<MapData, 'id' | 'cidade'>): PerguntaDaCidade | null =>
  pergunta !== null && pergunta.cena === id && pergunta.cidade === cidade ? pergunta : null

/** Quantas casas o botão pede. A pronta com mar tem o tamanho da costa ou das ilhas dela. */
export const casasDoBotao = (escolhas: EscolhasDaCidade, botao: BotaoDaCidade): number =>
  botao === 'encher' ? escolhas.casas : escolhas.tipo === undefined && escolhas.formato === undefined ? escolhas.tamanhoDaPronta : casasDaComum(escolhas)

/** A semente que a próxima cidade vai usar. */
export const sementeDaProxima = ({ semente, sorteada }: Pick<EstadoDaObra, 'semente' | 'sorteada'>): number => semente ?? sorteada

interface Obra {
  readonly numero: number
  readonly cena: string
  readonly grade: number
  readonly deAntes: CidadeQueSai
  /** Os pontos turísticos que saíram com a cidade de antes. */
  readonly pontosQueSairam: number
  readonly total: number
  readonly pronta: Omit<CidadePronta, 'marca' | 'ruas' | 'objetos'>
  /** O mar que nasce com ela. Ausente = murada. */
  readonly mar?: MarDaCidade
  /** Os faróis e as ruínas que vieram com o mar, na primeira leva. */
  objetos: readonly string[]
  /** A que o botão pronto traz; só fica se a areia de ferro ficar. */
  readonly tempestade: TempestadeDeFerro | null
  /** As ruas que o mapa já tinha. */
  readonly ruasDeAntes: ReadonlySet<string>
  /** Só a cidade que nasceu sozinha no mapa dá lugar a outra sem pergunta. */
  readonly sozinha: boolean
  readonly pedido: PedidoDaObra
  /** A pilha do desfazer no passo desta obra. */
  passo: readonly MapData[]
  /** Quem faz a conta sem worker. */
  naPagina: ((pedido: PedidoDaObra) => LevaDaObra | null) | null
  comecou: boolean
  acabando: boolean
  pararDeOuvir: () => void
}

const AVISO_DO_TERREO = 'A cidade fica no térreo. Volte para o térreo e faça ela lá.'
const AVISO_SEM_LUGAR = {
  imagem: 'A imagem de fundo ocupa o maior mapa que existe, e a cidade não cabe ao lado dela.',
  coisas: 'A cidade com mar nasce ao lado do que já está no mapa, e no maior mapa que existe não cabem os dois. Diminua a cidade ou faça ela num mapa vazio.',
} as const // as const: uma frase para cada motivo

let obra: Obra | null = null
let contador = 0
let aplicando = false

/** O mapa que mudou agora mudou pela obra, e não pela mão do mestre. */
export const aplicandoAObra = (): boolean => aplicando

function mudarOMapa(mudar: (map: MapData) => MapData, noPasso?: readonly MapData[]): boolean {
  aplicando = true
  try {
    return useMapStore.getState().mudarNaObra(mudar, noPasso)
  } finally {
    aplicando = false
  }
}

/** O recado do cartão; com outra ferramenta na mão, ele sai no aviso. */
function dizer(texto: string): void {
  useFerramentaDoBairro.getState().dizer(texto)
  if (useMapStore.getState().activeTool !== 'bairro') useToastStore.getState().push('info', texto, undefined, { chave: 'cidade-gesto' })
}

function mandar(esta: Obra, pedido: PedidoDaObra): void {
  if (esta.naPagina === null && mandarAoFio(pedido)) return
  esta.naPagina ??= criarAtendente(() => performance.now())
  const atender = esta.naPagina
  setTimeout(() => {
    const leva = atender(pedido)
    if (leva !== null) voltou({ numero: pedido.numero, leva })
  }, 0)
}

function largar(): void {
  obra?.pararDeOuvir()
  obra = null
  useObraDaCidade.setState({ obra: null })
  acertarOCartao()
}

function voltou(volta: VoltaDaConta): void {
  if (!('leva' in volta) || obra === null || volta.numero !== obra.numero) return
  const esta = obra
  const { leva } = volta
  esta.comecou = true
  if (leva.mar !== undefined) esta.objetos = idsDosMarcos(leva.mar.marcos)
  // A conta da próxima corre enquanto esta entra no mapa.
  if (!leva.fim && !esta.acabando) mandar(esta, { numero: esta.numero, obra: 'seguir' })
  const mudou = mudarOMapa((map) => {
    const comEla = comAHora(comALeva(map, leva, esta.grade, esta.mar), esta.pronta.escolhas)
    if (!leva.fim || comEla.cidade === undefined) return comEla
    const { objetos, tempestade } = esta
    // Repetir a cidade pede os moinhos que couberam. A que ele parou no meio não chegou a eles: fica o pedido.
    const escolhas = esta.acabando ? esta.pronta.escolhas : comAAparencia(esta.pronta.escolhas, comEla.cidade)
    // Ao lado de outra cidade do botão, as ruas daquela continuam sendo do botão: sem elas, a pergunta de troca as contava como do mestre.
    const ruas = [...new Set([...(comEla.cidade.pronta?.ruas ?? []), ...ruasDaObra(comEla, esta.ruasDeAntes)])]
    const comOCeu = tempestade === null ? comEla : comATempestade(comEla, tempestade)
    return { ...comOCeu, cidade: { ...comEla.cidade, pronta: { ...esta.pronta, escolhas, ...(leva.manchas === undefined ? {} : { manchas: leva.manchas }), ...(objetos.length === 0 ? {} : { objetos }), ruas, marca: esta.sozinha ? marcaDaCidade(comEla, objetos) : '' } } }
  }, esta.passo)
  if (!mudou) {
    largar()
    return
  }
  const { map, past } = useMapStore.getState()
  // Se esta leva abriu um passo novo, as próximas continuam nele.
  esta.passo = past
  const agora = contarACidade(map)
  const nova = { casas: agora.casas - esta.deAntes.casas, bairros: agora.bairros - esta.deAntes.bairros }
  if (!leva.fim) {
    // O pedido é "umas tantas casas": a semente que dá um pouco mais enche a barra, e não passa dela.
    useObraDaCidade.setState({ obra: { feitas: Math.min(nova.casas, esta.total), total: esta.total } })
    return
  }
  const parou = esta.acabando
  largar()
  pontosDaCidadeNova(esta.passo)
  for (const [i, aviso] of (leva.avisos ?? []).entries()) useToastStore.getState().push('info', aviso, undefined, { chave: `cidade-pronta-${i}` })
  dizer(nova.casas === 0 ? 'Não há chão livre para a cidade aqui. Ctrl+Z desfaz.' : `${parou ? 'Parou com' : 'Nasceram'} ${casasEmTexto(nova.casas)} em ${bairrosEmTexto(nova.bairros)}.${asQueFicaramNoMar(map)} Ctrl+Z traz de volta o que havia.${osPontosQueSairam(esta.pontosQueSairam)}`)
}

/** Com a chave ligada, o aviso dos novos já diz o que aconteceu com eles. */
function osPontosQueSairam(quantos: number): string {
  if (quantos === 0 || usePontosDaCidade.getState().ligado) return ''
  return ` ${quantos === 1 ? 'Saiu' : 'Saíram'} ${pontosEmTexto(quantos)} de antes, porque a chave Pontos turísticos está desligada.`
}

/** As luzes e a cor da hora são da cidade toda, e nenhuma conta de casa as lê: elas não passam pelo worker. */
function comAHora(map: MapData, { luzes, ruasAcesas, corDaHora }: Pick<EscolhasDaCidade, 'luzes' | 'ruasAcesas' | 'corDaHora'>): MapData {
  if (map.cidade === undefined || (map.cidade.luzes === luzes && map.cidade.ruasAcesas === ruasAcesas && map.cidade.corDaHora === corDaHora)) return map
  const { luzes: _luzes, ruasAcesas: _ruas, corDaHora: _cor, ...cidade } = map.cidade
  return { ...map, cidade: { ...cidade, ...(luzes === undefined ? {} : { luzes }), ...(ruasAcesas === undefined ? {} : { ruasAcesas }), ...(corDaHora === undefined ? {} : { corDaHora }) } }
}

/** As fichas que o mar pegou embaixo: elas não são empurradas, e saem andando. */
function asQueFicaramNoMar(map: MapData): string {
  const noTerreo = map.tokens.filter((t) => pisoDe(t) === 0 && t.aBordo === undefined)
  if (map.cidade?.mar === undefined || noTerreo.length === 0) return ''
  const aguaEm = aguaQueBarraNoPonto(map, 0)
  const quantas = noTerreo.filter((t) => aguaEm(t) !== null).length
  return quantas === 0 ? '' : quantas === 1 ? ' 1 ficha ficou no mar: ela sai andando, ou você a arrasta.' : ` ${quantas} fichas ficaram no mar: elas saem andando, ou você as arrasta.`
}

ouvirOFio({
  aoVoltar: voltou,
  aoQuebrar: () => {
    if (obra === null) return
    // O worker que nem abriu não fez nada: a página faz desde o começo. O que quebrou no meio levou a conta, e fica o que nasceu.
    if (!obra.comecou) mandar(obra, obra.pedido)
    else largar()
  },
})

/** Acaba onde está: o que nasceu fica, com o campo em volta dele. */
export function pararAObra(): void {
  if (obra === null || obra.acabando) return
  obra.acabando = true
  mandar(obra, { numero: obra.numero, obra: 'fechar' })
}

/** O mestre mudou o mapa no meio? A porta que abre e a ficha que anda não contam. */
function mesmoTerreno(a: MapData, b: MapData): boolean {
  const paredes = (map: MapData): string => map.walls.map((w) => `${w.id}|${w.x1}|${w.y1}|${w.x2}|${w.y2}`).join()
  return a.cidade === b.cidade && a.cavernas === b.cavernas && (mesmosArredores(a, b) || (mesmosArredores(a, { ...b, walls: a.walls }) && paredes(a) === paredes(b)))
}

// Outra cena, ou o desfazer: a cidade de agora pode ter outra cara. O gesto do cartão não passa aqui, senão a resposta de um apagaria o seguinte.
useMapStore.subscribe((s, antes) => {
  if (s.map !== antes.map && (s.map.id !== antes.map.id || mapChangeCause(s, antes) === 'history')) acertarOCartao()
})

// O cartão pode abrir depois do mapa: a cidade que já estava nele vale desde o começo.
acertarOCartao()

function ouvirOMestre(): () => void {
  return useMapStore.subscribe((s, antes) => {
    // A ficha que ele solta guarda o passo dela sem trocar o mapa: ela já estava no lugar.
    if (aplicando || obra === null || (s.map === antes.map && s.past === antes.past)) return
    if (s.map.id !== obra.cena || mapChangeCause(s, antes) === 'history') {
      largar()
      return
    }
    // O passo que ele fez agora é o último da pilha: as próximas casas entram nele.
    obra.passo = s.past
    if (!mesmoTerreno(antes.map, s.map)) pararAObra()
  })
}

/** O cartão guarda o tamanho e o vento mesmo com nenhum moinho; a cidade que nasce sem eles não leva o campo. */
function semMoinhosAZero(escolhas: EscolhasDaCidade): EscolhasDaCidade {
  if (escolhas.moinhos === undefined || escolhas.moinhos.quantos > 0) return escolhas
  const { moinhos: _nenhum, ...resto } = escolhas
  return resto
}

/**
 * Ergue a cidade do botão, com as escolhas do cartão. `trocar` = o mestre já disse que a daqui pode sair. `daMesma` = a semente da cidade
 * que se refaz; ausente = a do cartão. Peça por `erguerACidade` (`fazerACidade.ts`), que espera os gestos.
 */
export function erguer(botao: BotaoDaCidade, trocar: boolean, daMesma?: number): void {
  if (obra !== null) return
  const { map, pisoAtivo } = useMapStore.getState()
  // Lida antes de o terreno entrar no mapa: ali o cartão volta a mostrar a que está nele.
  const { tempestade } = useObraDaCidade.getState()
  const escolhas = semMoinhosAZero(useObraDaCidade.getState().escolhas)
  if (pisoAtivo !== 0) {
    dizer(AVISO_DO_TERREO)
    acertarACara()
    return
  }
  const daVez = daMesma ?? sementeDaProxima(useObraDaCidade.getState())
  // Refazer é no lugar da que está aqui: mexida por ele, ela só sai com a resposta dele.
  const mexida = daMesma !== undefined && !trocar && map.cidade !== undefined && !aindaEComoNasceu(map)
  const perguntar = (): Extract<LugarDaCidade, { tipo: 'perguntar' }> => ({ tipo: 'perguntar', sai: contarACidade(map) })
  const livre = mexida ? perguntar() : lugarDaCidade(map, casasDoBotao(escolhas, botao), escolhas, trocar, daVez)
  if (livre.tipo !== 'semLugar' && livre.sai !== 'nada' && pontosPresos(map)) {
    useObraDaCidade.setState({ pergunta: null })
    dizer(PONTOS_PRESOS)
    acertarACara()
    return
  }
  // A cidade do botão sai sozinha; o ponto turístico em que ele mexeu, só com a resposta dele.
  const nosPontos = !trocar && livre.tipo === 'nasce' && livre.sai !== 'nada' && pontosComAMaoDele(map).length > 0
  const lugar: LugarDaCidade = nosPontos ? perguntar() : livre
  useObraDaCidade.setState({ pergunta: lugar.tipo === 'perguntar' ? { botao, ...(daMesma === undefined ? {} : { semente: daMesma }), ...(nosPontos ? { nosPontos } : {}), sai: lugar.sai, ...(lugar.umaCapital === undefined ? {} : { umaCapital: lugar.umaCapital }), cena: map.id, cidade: map.cidade } : null })
  if (lugar.tipo === 'perguntar') return
  if (lugar.tipo === 'semLugar') {
    dizer(AVISO_SEM_LUGAR[lugar.porCausaDe])
    acertarACara()
    return
  }
  const comeco = terrenoDaObra(map, lugar, crypto.randomUUID(), chaoEmVolta(escolhas))
  if (!mudarOMapa(() => comeco.map)) return
  const { map: terreno, past } = useMapStore.getState()
  // A que foi usada sai do cartão: o próximo clique dá outra cidade.
  if (daMesma === undefined) useObraDaCidade.setState({ sorteada: outraSemente() })
  const mar: MarDaCidade | undefined = !temMar(escolhas) ? undefined : { agua: crypto.randomUUID(), ...enfeitesDoMar(escolhas) }
  contador += 1
  const pedido: PedidoDaObra = { numero: contador, obra: 'comecar', cena: JSON.stringify(cenaDaObra(terreno)), casas: lugar.casas, escolhas, semente: daVez, origem: lugar.origem, lados: lugar.lados }
  obra = {
    numero: contador, cena: terreno.id, grade: terreno.cidade?.grade ?? terreno.grid, deAntes: contarACidade(terreno), pontosQueSairam: contarACidade(map).pontos - contarACidade(terreno).pontos, total: lugar.casas, sozinha: terreno.cidade === undefined,
    ruasDeAntes: new Set(terreno.floor.flatMap((p) => (p.rua === true ? [p.id] : []))),
    pronta: { semente: daVez, escolhas, botao, casas: lugar.casas, origem: lugar.origem, lados: lugar.lados, grama: comeco.grama }, ...(mar === undefined ? {} : { mar }), objetos: [], tempestade, pedido, passo: past, naPagina: null, comecou: false, acabando: false, pararDeOuvir: ouvirOMestre(),
  }
  useFerramentaDoBairro.getState().escolher(null)
  useObraDaCidade.setState({ obra: { feitas: 0, total: lugar.casas } })
  useAdventureStore.setState({ cameraRequest: { camera: null } })
  mandar(obra, pedido)
}

/** Tira a cidade do mapa, com as ruas todas. O chão, o tamanho dele e tudo o que não é dela ficam. */
export function comecarVazio(): void {
  const { map } = useMapStore.getState()
  useObraDaCidade.setState({ pergunta: null })
  if (map.cidade === undefined) {
    dizer('Não há cidade neste mapa.')
    return
  }
  if (pontosPresos(map)) {
    dizer(PONTOS_PRESOS)
    return
  }
  const sai = contarACidade(map)
  if (mudarOMapa((m) => semACidade(m, 'tudo'))) dizer(`Saíram ${oQueSaiEmTexto(sai)}. Ctrl+Z traz tudo de volta.`)
}
