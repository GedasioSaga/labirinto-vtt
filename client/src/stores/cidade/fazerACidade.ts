/**
 * FAZER A CIDADE (P30): cada gesto do bairro vai para o worker e volta como UM passo do desfazer. Os gestos entram em
 * fila, na ordem da mão; o arrasto de um controle (`juntar`) só vale pelo último pedido. Se o mapa mudou enquanto a conta
 * corria, ela é refeita sobre o de agora: a resposta velha apagaria a rua que o mestre acabou de puxar. O gesto só vale na
 * cena em que nasceu: aberta outra, ele sai da fila, com um aviso.
 */
import { mesmosArredores } from '../../regras/cidade/arredores'
import { casasEmTexto as casas } from '../../regras/cidade/emTexto'
import { ehChaoDoTerreno } from '../../regras/cidade/emVolta/chaoEmVolta'
import { CLASSES, paletaDaClasse } from '../../regras/cidade/imperio/estilos'
import { cenaDoMapa, cenaEmTexto, comACidade, contaDoGesto, gestoNoMapa, type RespostaDaCidade } from '../../regras/cidade/noMapa'
import type { GestoPedido } from '../../regras/cidade/gestos'
import { fichasNaAgua, pintadoQueFica, pontoDaIlha } from '../../regras/cidade/mar/ilhas/noMapa'
import { depoisDaMudanca } from '../../regras/cidade/pecasDaPraca'
import type { MapData } from '../../types/map'
import type { BotaoDaCidade, EscolhasDaCidade } from '../../types/mapa/cidade'
import type { TipoComMar } from '../../types/mapa/cidadeDoMar'
import type { ImperioPronto } from '../../regras/cidade/pronta/imperiosProntos'
import type { ComoGuardar } from '../mapa/acoesDaCena'
import { useFerramentaDoBairro } from '../ferramentaDoBairro'
import { useMapStore } from '../mapStore'
import { useToastStore } from '../toastStore'
import { gestoDeMentira, terrenoDeMentira } from './bairroDeMentira'
import { mandarAoFio, ouvirOFio } from './fioDaConta'
import { acertarACara, erguer, pararAObra, useObraDaCidade } from './obra'
import { ONDA_DO_GESTO_MS, marcarOnda } from './onda'

interface Pedido {
  readonly gesto: GestoPedido
  readonly como: ComoFazer
  /** A cena em que o gesto nasceu. */
  readonly cena: string
  numero: number
  /** O mapa em que a conta foi pedida. */
  base: MapData
}

/** Depois disto o cartão diz que está fazendo: antes, a palavra só piscaria. */
const DEMOROU_MS = 250
const AVISO_DA_CENA_TROCADA = 'A cena mudou antes de o bairro ficar pronto: o último gesto nela não valeu.'

/** O número do bairro de mentira: gesto nenhum tem este. */
const DE_MENTIRA = -1

let fila: Pedido[] = []
let emCurso: Pedido | null = null
let contador = 0
/** O que espera a fila esvaziar. */
let depois: (() => void)[] = []
let relogio: ReturnType<typeof setTimeout> | null = null
let treino: { readonly pronto: Promise<MapData>; readonly ficou: (resposta: RespostaDaCidade) => void } | null = null

/** O que a conta leu do mapa. A ficha que anda não conta: ela só segura uma casa de nascer em cima dela. */
const mudou = (a: MapData, b: MapData): boolean => a.id !== b.id || a.cidade !== b.cidade || !mesmosArredores(a, b)

ouvirOFio({
  aoVoltar: (volta) => {
    if (!('resposta' in volta)) return
    const { numero, resposta } = volta
    if (numero === DE_MENTIRA) treino?.ficou(resposta)
    else if (emCurso !== null && emCurso.numero === numero) receber(emCurso, resposta)
  },
  aoQuebrar: () => {
    if (emCurso !== null) fila.unshift(emCurso)
    emCurso = null
    andar()
  },
})

/** Abre o worker e treina a conta no bairro de mentira, uma vez só. Devolve ele pronto, para quem pinta treinar também; `null` = sem worker. */
export function aquecerAConta(): Promise<MapData> | null {
  if (treino !== null) return treino.pronto
  const terreno = terrenoDeMentira()
  if (!mandarAoFio({ numero: DE_MENTIRA, cena: cenaEmTexto(terreno), gesto: gestoDeMentira })) return null
  let ficou: (resposta: RespostaDaCidade) => void = () => undefined
  const pronto = new Promise<MapData>((entregar) => {
    ficou = (resposta) => entregar(comACidade(terreno, resposta))
  })
  treino = { pronto, ficou }
  return pronto
}

/** O primeiro bairro do mapa nasce com o estilo que está no cartão; o da capital, com o telhado e a gente da classe escolhida. */
function comOEstiloDoCartao(map: MapData, gesto: GestoPedido): GestoPedido {
  const { estilo } = useObraDaCidade.getState().escolhas
  if (gesto.tipo !== 'contornar') return gesto
  const { imperio } = map.cidade ?? {}
  const { classeNova: classe } = useFerramentaDoBairro.getState()
  if (imperio !== undefined) return { ...gesto, classe, paleta: paletaDaClasse(imperio.estilo, classe) }
  return map.cidade === undefined && estilo !== undefined ? { ...gesto, estilo } : gesto
}

/** O arrasto da régua manda vários pedidos: cada um vale para a ilha onde o anterior a deixou. */
function naIlhaDeAgora(gesto: GestoPedido): GestoPedido {
  const { escolhido } = useFerramentaDoBairro.getState()
  return (gesto.tipo === 'moverIlha' || gesto.tipo === 'refazerIlha') && escolhido?.tipo === 'ilha' ? { ...gesto, em: [escolhido.x, escolhido.y] } : gesto
}

function mandar(pedido: Pedido): void {
  const { map } = useMapStore.getState()
  const gesto = gestoNoMapa(map, comOEstiloDoCartao(map, naIlhaDeAgora(pedido.gesto)))
  if (gesto === null) {
    acabar(pedido)
    andar()
    return
  }
  contador += 1
  pedido.numero = contador
  pedido.base = map
  if (!mandarAoFio({ numero: contador, cena: cenaEmTexto(map), gesto })) receber(pedido, contaDoGesto(cenaDoMapa(map), gesto))
}

/** O gesto acabou: valeu, não mudou nada, ou a cena dele não está mais aberta. */
function acabar({ como }: Pedido): void {
  emCurso = null
  como.aoAcabar?.()
}

function avisarDaCenaTrocada(): void {
  useToastStore.getState().push('info', AVISO_DA_CENA_TROCADA, undefined, { chave: 'cidade-outra-cena' })
}

/** Tira da fila o que nasceu em outra cena: feito aqui, o bairro apareceria no mapa errado. */
function soOsDestaCena(): void {
  const { id } = useMapStore.getState().map
  const deOutra = fila.filter((p) => p.cena !== id)
  if (deOutra.length === 0) return
  fila = fila.filter((p) => p.cena === id)
  deOutra.forEach(acabar)
  avisarDaCenaTrocada()
}

function andar(): void {
  if (emCurso !== null) return
  soOsDestaCena()
  emCurso = fila.shift() ?? null
  if (emCurso !== null) {
    relogio ??= setTimeout(() => useFerramentaDoBairro.getState().setFazendo(true), DEMOROU_MS)
    mandar(emCurso)
    return
  }
  if (relogio !== null) clearTimeout(relogio)
  relogio = null
  if (useFerramentaDoBairro.getState().fazendo) useFerramentaDoBairro.getState().setFazendo(false)
  const daVez = depois
  depois = []
  for (const fazer of daVez) fazer()
}

function receber(pedido: Pedido, resposta: RespostaDaCidade): void {
  const { map, porACidade } = useMapStore.getState()
  if (pedido.como.vale?.() === false) {
    acabar(pedido)
    andar()
    return
  }
  if (map.id !== pedido.cena) avisarDaCenaTrocada()
  else if (mudou(map, pedido.base)) {
    mandar(pedido)
    return
  } else {
    const { onda } = pedido.como
    marcarOnda(onda === undefined || resposta.igual ? null : { ...onda, dura: ONDA_DO_GESTO_MS })
    const aplicou = porACidade(resposta, pedido.como)
    // Barrado pelo cadeado, nada mudou: a onda guardada sairia no próximo desenho, que pode ser um Ctrl+Z.
    if (!aplicou) marcarOnda(null)
    if (aplicou || resposta.igual) contar(pedido, resposta, map)
  }
  acabar(pedido)
  andar()
}

const quantasAbertas = (map: MapData): number => map.cidade?.abertas?.length ?? 0

const SEM_CAMPO = 'O campo só nasce em cima de grama. Pinte o chão em volta com Campo.'
const SEM_CHAO_EM_VOLTA = 'Não há chão em volta para mudar. Pinte-o com Campo e escolha o terreno de novo.'
const temOTerreno = ({ floor }: MapData): boolean => floor.some((p) => p.material !== undefined && ehChaoDoTerreno(p.material))

/** Bairro apertado não tem onde pôr pátio: sem dizer isso, a chave parecia quebrada. */
function contarPatios(ligou: boolean, patios: number, antes: number): string {
  if (!ligou && antes === 0) return 'Pátio desligado. Este bairro não tinha nenhum.'
  if (!ligou) return antes === 1 ? '1 pátio virou pomar.' : `${antes} pátios viraram pomar.`
  if (patios === 0) return 'Pátio ligado, mas não sobra espaço neste bairro. Deixe as casas mais espaçadas para ele aparecer.'
  return patios === 1 ? '1 pátio apareceu.' : `${patios} pátios apareceram.`
}

/** Sem lugar para ela, quem fala é o aviso. */
function contarAPraca(ligou: boolean, { sairam, avisos }: RespostaDaCidade): string {
  if (!ligou) return 'A praça saiu, e as ruas voltaram a se cruzar ali.'
  if (avisos.length > 0 && sairam === 0) return ''
  return sairam === 0 ? 'A praça apareceu.' : `A praça apareceu: ${casas(sairam)} ${sairam === 1 ? 'abriu' : 'abriram'} espaço.`
}

/** O que a rua fez com as casas. */
function contarNaRua({ nasceram, sairam }: Pick<RespostaDaCidade, 'nasceram' | 'sairam'>): string {
  if (sairam === 0) return nasceram === 0 ? 'Feito. Nenhuma casa mudou.' : `${casas(nasceram)} ${nasceram === 1 ? 'nasceu' : 'nasceram'}.`
  const abriram = `${casas(sairam)} ${sairam === 1 ? 'abriu' : 'abriram'} espaço`
  return nasceram === 0 ? `${abriram}. O resto ficou no lugar.` : `${abriram} e ${nasceram.toLocaleString('pt-BR')} ${nasceram === 1 ? 'nasceu' : 'nasceram'} na beira. O resto ficou no lugar.`
}

/** "7 torres e 2 portões": o mesmo no recado e no cartão. */
export const torresEPortoes = ({ torres, portoes }: { readonly torres: number; readonly portoes: number }): string =>
  `${torres === 1 ? '1 torre' : `${torres} torres`} e ${portoes === 0 ? 'nenhum portão' : portoes === 1 ? '1 portão' : `${portoes} portões`}`

function contarNaMuralha({ sairam, muralha }: RespostaDaCidade, comeco: string): string {
  const casasQueSairam = sairam === 0 ? '' : ` ${casas(sairam)} ${sairam === 1 ? 'abriu' : 'abriram'} espaço.`
  return muralha === undefined ? '' : `${comeco} ${torresEPortoes(muralha)}.${casasQueSairam}`
}

/** A borracha leva casas e muralhas na mesma passada. */
function contarApagadas(nCasas: number, nMuralhas: number, sairam: number): string {
  if (nMuralhas === 0) return sairam === 1 ? 'Casa apagada. O lote fica vazio até você encher os vazios do bairro.' : `${casas(sairam)} apagadas. Os lotes ficam vazios até você encher os vazios do bairro.`
  const muros = nMuralhas === 1 ? 'Muralha apagada, com os portões dela' : `${nMuralhas} muralhas apagadas, com os portões delas`
  return nCasas === 0 ? `${muros}.` : `${muros}, e mais ${casas(nCasas)}.`
}

/** Só o vento muda as pás, e isso se vê no mapa. */
function contarOsMoinhos({ sairam, nasceram, cidade }: RespostaDaCidade): string {
  if (sairam + nasceram === 0) return ''
  const n = cidade?.moinhos?.lugares.length ?? 0
  return `${n === 0 ? 'Nenhum moinho' : n === 1 ? '1 moinho' : `${n} moinhos`} de pé. ${contarNaRua({ sairam, nasceram })}`
}

const abriram = (sairam: number): string => (sairam === 0 ? '' : ` ${casas(sairam)} ${sairam === 1 ? 'abriu' : 'abriram'} espaço.`)

function textoDoGesto(gesto: GestoPedido, resposta: RespostaDaCidade, abertasQueSairam: number): string {
  const { nasceram, sairam, patios, patiosDeAntes = 0, semCampo, igual } = resposta
  if (igual) return ''
  if (resposta.ilha !== undefined) return resposta.ilha.nota
  switch (gesto.tipo) {
    case 'contornar': return `${casas(nasceram)} ${nasceram === 1 ? 'nasceu' : 'nasceram'}.${semCampo === true ? ` ${SEM_CAMPO}` : ''}`
    case 'encher': return `${casas(nasceram)} ${nasceram === 1 ? 'nasceu' : 'nasceram'}.`
    case 'classe': return `Bairro de ${(CLASSES.find((c) => c.id === gesto.classe)?.nome ?? '').toLowerCase()}, com ${casas(nasceram)}.`
    case 'sortear': return 'Sorteio novo: as casas abertas e os lotes vazios ficaram.'
    case 'apagarCasas': return contarApagadas(gesto.casas.length, gesto.muralhas?.length ?? 0, sairam)
    case 'apagarBairro': return abertasQueSairam === 0 ? 'Bairro apagado.' : `Bairro apagado, com ${abertasQueSairam === 1 ? 'uma casa aberta' : `${abertasQueSairam} casas abertas`}. Ctrl+Z traz tudo de volta.`
    case 'puxarRua':
    case 'ruasMudaram':
    case 'mudarRua': return resposta.nasceram + resposta.sairam === 0 && gesto.tipo === 'mudarRua' && gesto.travessia !== undefined ? 'Travessia trocada. Nenhuma casa mudou.' : contarNaRua(resposta)
    // O aviso do gesto já diz como ficou.
    case 'mudarLigacao': return ''
    case 'apagarRua': return 'Rua apagada.'
    case 'puxarMuralha':
    case 'muralhaEmVolta': return contarNaMuralha(resposta, 'Muralha com')
    case 'mudarMuralha': return contarNaMuralha(resposta, 'A muralha ficou com')
    case 'apagarMuralha': return contarApagadas(0, 1, sairam)
    case 'escolhas': return semCampo === true ? SEM_CAMPO : gesto.muda.praca !== undefined ? contarAPraca(gesto.muda.praca, resposta) : gesto.muda.patio === undefined ? '' : contarPatios(gesto.muda.patio, patios, patiosDeAntes)
    case 'limparAPraca': return 'O meio da praça ficou livre.'
    // A peça se vê no mapa.
    case 'mexerNaPraca': return ''
    case 'mudarEstilo': return 'As casas mudaram de cara. Nenhuma saiu do lugar.'
    case 'mudarMoinhos': return contarOsMoinhos(resposta)
    case 'porMoinho': return `Moinho no lugar.${abriram(sairam)}`
    case 'copiarMoinho': return `Outro moinho igual, ao lado.${abriram(sairam)}`
    case 'tirarMoinho': return `Moinho apagado.${nasceram === 0 ? '' : ` ${casas(nasceram)} ${nasceram === 1 ? 'nasceu' : 'nasceram'} no lugar.`}`
    // Girar e parar se veem no mapa; o que ele fez com as casas, não.
    case 'mudarMoinho': return nasceram + sairam === 0 ? '' : contarNaRua(resposta)
    case 'mudarImperio': return 'A capital mudou de cara. Nenhuma casa saiu do lugar.'
    case 'mudarMonumento': return `Monumento mudado.${sairam === 0 ? '' : ` ${casas(sairam)} ${sairam === 1 ? 'abriu' : 'abriram'} espaço.`}`
    case 'porMonumento': return `Monumento no lugar.${sairam === 0 ? '' : ` ${casas(sairam)} ${sairam === 1 ? 'abriu' : 'abriram'} espaço.`}`
    case 'apagarMonumento': return 'Monumento apagado. O que era seu lá dentro ficou no chão.'
    case 'mudarTerreno': return 'O terreno em volta mudou. Nenhuma casa saiu do lugar.'
    case 'porFarol': return `Farol no lugar. A luz dele se vê de longe à tarde e à noite.${sairam === 0 ? '' : ` ${casas(sairam)} ${sairam === 1 ? 'abriu' : 'abriram'} espaço.`}`
    // Quem fala é a nota da terra que mudou.
    case 'puxarABeira':
    case 'moverIlha':
    case 'refazerIlha':
    case 'apagarIlha':
    case 'paleta':
    case 'arredoresMudaram': return ''
  }
}

/** A terra encolheu ou saiu debaixo de alguém: o mestre precisa saber para levá-lo dali. */
function contarFichasNaAgua(antes: MapData, { ilha }: RespostaDaCidade): string {
  const n = ilha === undefined || ilha.anda !== undefined ? 0 : fichasNaAgua(antes, useMapStore.getState().map)
  return n === 0 ? '' : n === 1 ? ' 1 ficha ficou na água.' : ` ${n} fichas ficaram na água.`
}

function contar({ gesto }: Pedido, resposta: RespostaDaCidade, antes: MapData): void {
  const { escolher, dizer, escolhido } = useFerramentaDoBairro.getState()
  const { map } = useMapStore.getState()
  if (!resposta.igual) {
    if (gesto.tipo === 'moverIlha' || gesto.tipo === 'refazerIlha' || gesto.tipo === 'apagarIlha') {
      const em = resposta.ilha?.em === undefined ? null : pontoDaIlha(map, resposta.ilha.em)
      const bairro = escolhido?.tipo === 'ilha' ? escolhido.bairro : undefined
      escolher(em === null ? null : { tipo: 'ilha', x: em[0], y: em[1], ...(bairro === undefined ? {} : { bairro }) })
    }
    if (gesto.tipo === 'contornar' && resposta.bairro !== undefined) escolher({ tipo: 'bairro', id: resposta.bairro })
    const posto = gesto.tipo === 'porMonumento' ? map.cidade?.monumentos?.at(-1) : undefined
    if (posto !== undefined) escolher({ tipo: 'monumento', id: posto.id })
    const moinho = gesto.tipo === 'porMoinho' || gesto.tipo === 'copiarMoinho' ? map.cidade?.moinhos?.lugares.at(-1) : undefined
    if (moinho !== undefined) escolher({ tipo: 'moinho', id: moinho[0] })
    if (gesto.tipo === 'mexerNaPraca') {
      const agora = depoisDaMudanca(gesto.qual, gesto.faz)
      escolher(agora === null ? null : { tipo: 'peca', bairro: gesto.bairro, qual: agora })
    }
    if (gesto.tipo === 'puxarRua') escolher({ tipo: 'rua', id: gesto.id })
    if ((gesto.tipo === 'puxarMuralha' || gesto.tipo === 'muralhaEmVolta') && resposta.muralha !== undefined) escolher({ tipo: 'muralha', id: resposta.muralha.id })
    if (gesto.tipo === 'apagarCasas' || gesto.tipo === 'apagarBairro' || gesto.tipo === 'apagarRua' || gesto.tipo === 'apagarMuralha' || gesto.tipo === 'apagarMonumento' || gesto.tipo === 'tirarMoinho') escolher(null)
  }
  // O cartão mostra quantos moinhos ficaram de pé, e não quantos foram pedidos. Com outro pedido na fila, é ele que vale.
  if (gesto.tipo === 'mudarMoinhos' && !fila.some((p) => p.gesto.tipo === 'mudarMoinhos' || p.gesto.tipo === 'mudarEstilo')) acertarACara()
  if (gesto.tipo === 'copiarMoinho' || gesto.tipo === 'tirarMoinho') acertarACara()
  const faltaChao = gesto.tipo === 'mudarTerreno' && gesto.terreno !== null && !resposta.igual && !temOTerreno(map)
  const texto = faltaChao ? SEM_CHAO_EM_VOLTA : `${textoDoGesto(gesto, resposta, quantasAbertas(antes) - quantasAbertas(map))}${gesto.tipo === 'moverIlha' && !resposta.igual ? pintadoQueFica(antes, gesto.em) : ''}${contarFichasNaAgua(antes, resposta)}`
  // O campo que abriu espaço para o lago novo não apaga o recado do gesto de antes.
  if (gesto.tipo !== 'arredoresMudaram') dizer(texto)
  // Com a Selecionar, com o pincel da Água ou com o Construtor, o cartão da cidade não tem a linha do recado: o que o gesto fez sai no aviso. A rua que andou se vê no mapa.
  const { activeTool } = useMapStore.getState()
  const semLinhaDoRecado = activeTool === 'select' || activeTool === 'construtor' || (gesto.tipo === 'puxarABeira' && activeTool === 'agua')
  if (texto !== '' && gesto.tipo !== 'ruasMudaram' && semLinhaDoRecado) {
    useToastStore.getState().push('info', texto.includes('Ctrl+Z') ? texto : `${texto} Ctrl+Z desfaz.`, undefined, { chave: 'cidade-gesto' })
  }
  for (const aviso of resposta.avisos) useToastStore.getState().push('info', aviso, undefined, { chave: `cidade-${gesto.tipo}` })
}

export interface ComoFazer extends ComoGuardar {
  /** A resposta entrou, ou o gesto não vale mais: quem marcou algo na tela para esperar por ela limpa. */
  readonly aoAcabar?: () => void
  /** De onde o que mudou se abre na tela, em casas da grade da cidade. */
  readonly onda?: { readonly x: number; readonly y: number }
  /** Perguntado quando a resposta chega: `false` = o que a pediu mudou nesse meio tempo, e ela não entra. */
  readonly vale?: () => boolean
}

export function fazerNaCidade(gesto: GestoPedido, como: ComoFazer = {}): void {
  // A cidade que está nascendo para onde está: o gesto vale sobre ela.
  pararAObra()
  const { map } = useMapStore.getState()
  if (como.juntar !== undefined) {
    // O arrasto de uma régua: só o último pedido dela vale. A conta que já corre ficou velha, e a resposta não acha dono.
    fila = fila.filter((p) => p.como.juntar !== como.juntar)
    if (emCurso?.como.juntar === como.juntar) emCurso = null
  }
  fila.push({ gesto, como, cena: map.id, numero: 0, base: map })
  andar()
}

/** Ergue a cidade depois do último gesto pedido: no meio dele, as casas dos dois nasceriam com o mesmo número. */
export function erguerACidade(botao: BotaoDaCidade, trocar = false, daMesma?: number): void {
  depois.push(() => erguer(botao, trocar, daMesma))
  andar()
}

/** O botão da cidade branca e azul deste tipo: as escolhas dela vão para o cartão, e ela nasce com elas. */
export function erguerABranca(tipo: TipoComMar): void {
  depois.push(() => {
    useObraDaCidade.getState().usarABranca(tipo)
    erguer('pronta', false)
  })
  andar()
}

/** O botão de um império pronto: as escolhas dele vão para o cartão, e ele nasce com elas. */
export function erguerOImperio(qual: ImperioPronto): void {
  depois.push(() => {
    useObraDaCidade.getState().usarOImperio(qual)
    erguer('pronta', false)
  })
  andar()
}

/**
 * Um clique num desenho, numa pronta, no Sortear tudo ou na cara de um bairro: as escolhas vão para o cartão, e a cidade do botão que está
 * no mapa se refaz com a mesma semente. Sem ela, só a pronta nasce (`semCidade`); o resto fica escolhido para a próxima.
 */
export function refazerCom(mudar: (escolhas: EscolhasDaCidade) => EscolhasDaCidade, semCidade: 'nasce' | 'espera' = 'espera'): void {
  depois.push(() => {
    const { escolhas, usarEstas } = useObraDaCidade.getState()
    const novas = mudar(escolhas)
    if (novas === escolhas) return
    usarEstas(novas)
    const pronta = useMapStore.getState().map.cidade?.pronta
    if (pronta !== undefined) erguer(pronta.botao, false, pronta.semente)
    else if (semCidade === 'nasce') erguer('pronta', false)
  })
  andar()
}

export { outraSemente } from './fioDaConta'
