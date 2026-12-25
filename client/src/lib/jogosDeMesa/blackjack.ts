/**
 * Blackjack (21), de 1 a 6 jogadores contra a banca, com fichas só da mesa. A
 * banca é o programa ou uma pessoa, no último lugar (`OPCOES_DO_BLACKJACK`,
 * opção `banca`).
 *
 * As mãos dos jogadores são abertas, como na mesa de verdade. Segredo é a
 * carta virada da banca (`null` na visão até ela virar, também para quem faz a
 * banca) e o monte, de que só sai a quantidade.
 *
 * Os lances de jogar dizem a mão e quantas cartas ela tem: o "pedir" que se
 * atrasou não vale para a carta seguinte.
 */

import { embaralharCartas, sorteioDaSemente, type Carta, type EstadoDoSorteio } from './cartas.ts'
import { conferirLugares, lerOpcoes, lugarValido, type JogoDeMesa, type OpcaoDoJogo, type OpcoesDaPartida, type Resultado, type RespostaDoLance } from './contrato.ts'
import { baralhoFrances } from './frances.ts'
import { ehBlackjack, pontosDaMao, valorNoBlackjack, VINTE_E_UM } from './pontosDoBlackjack.ts'
import { roboDoBlackjack } from './roboDoBlackjack.ts'

export const JOGADORES_MAX = 6
export const FICHAS_DA_PILHA = 500
export const APOSTA_MIN = 10
export const APOSTA_MAX = 100
/** De 10 em 10: metade (seguro, largar), 3 por 2 e 6 por 5 dão sempre ficha inteira. */
export const APOSTA_PASSO = 10
export const RODADAS_DA_PARTIDA = [5, 10, 20] as const
export const BARALHOS_DA_MESA = [1, 2, 4, 6] as const
/** Dividir até ter quatro mãos. */
export const MAOS_MAX = 4
/** O lugar da banca nos eventos, seja ela quem for. */
export const BANCA = -1
const BANCA_PARA_NO = 17
/** Abaixo disso o monte é refeito antes de dar as cartas: uma parte do baralho, ou o bastante para a mesa toda. */
const CORTE_DO_BARALHO = 0.25
const CARTAS_POR_MAO_COM_FOLGA = 5
const EVENTOS_MAX = 24

export const OPCOES_DO_BLACKJACK: readonly OpcaoDoJogo[] = [
  { id: 'banca', nome: 'A banca', dica: 'Quem dá as cartas e paga. O mestre na banca vira as cartas dela com a própria mão.', escolhas: ['O programa', 'O mestre'], padrao: 0 },
  { id: 'rodadas', nome: 'Rodadas', dica: 'No fim delas, ganha quem tiver mais fichas do que começou.', escolhas: ['5', '10', '20'], padrao: 1 },
  { id: 'paga21', nome: 'O blackjack paga', dica: 'Ás e uma carta de 10 nas duas primeiras.', escolhas: ['3 por 2', '6 por 5', '1 por 1'], padrao: 0 },
  { id: 'no17', nome: 'A banca com ás e 6', dica: 'Com 16 ela sempre pede e com 17 para. Aqui, o 17 em que o ás vale 11.', escolhas: ['Para no 17', 'Pede mais uma', 'O mestre decide a mão dele'], padrao: 0 },
  { id: 'dobrar', nome: 'Dobrar', dica: 'Aposta em dobro por uma carta só.', escolhas: ['Com quaisquer duas cartas', 'Só com 9, 10 ou 11'], padrao: 0 },
  { id: 'dobrarDepois', nome: 'Dobrar depois de dividir', dica: 'As mãos que nasceram de um par também podem dobrar.', padrao: 1 },
  { id: 'seguro', nome: 'Seguro', dica: 'Com ás aberto na banca, metade da aposta. Paga 2 por 1 se ela tiver blackjack.', padrao: 1 },
  { id: 'render', nome: 'Largar a mão', dica: 'Nas duas primeiras cartas, dá para sair e perder só metade da aposta.', padrao: 0 },
  { id: 'confere', nome: 'A banca confere antes', dica: 'Com ás ou 10 aberto, ela olha a carta virada antes de vocês jogarem. Tem blackjack, a rodada acaba ali.', padrao: 1 },
  { id: 'baralhos', nome: 'Baralhos', dica: 'Quantos baralhos juntos no monte.', escolhas: ['1', '2', '4', '6'], padrao: 3 },
  { id: 'pilha', nome: 'Outra pilha', dica: 'Quem fica sem fichas recebe outra, e ela conta contra ele no placar.', padrao: 1 },
]

export type FimDaMaoBlackjack = 'parou' | 'estourou' | 'vinteUm' | 'rendeu'
export type DesfechoBlackjack = 'blackjack' | 'venceu' | 'empatou' | 'perdeu'

export interface MaoBlackjack {
  cartas: Carta[]
  aposta: number
  /** Como a mão parou de jogar; `null` = ainda joga. */
  fim: FimDaMaoBlackjack | null
  dobrou: boolean
  /** Nasceu de um par: 21 com duas cartas aqui não é blackjack. */
  dividida: boolean
  /** Só depois de a banca jogar. `ganhou` é o líquido: positivo, zero ou negativo. */
  resultado: { tipo: DesfechoBlackjack; ganhou: number } | null
}

export interface JogadorBlackjack {
  fichas: number
  /** Quantas pilhas de 500 já recebeu: a primeira conta. */
  pilhas: number
  /** A aposta desta rodada; `null` = ainda não apostou. */
  aposta: number | null
  /** A da rodada passada, para repetir. */
  ultimaAposta: number
  maos: MaoBlackjack[]
  /** Quanto pôs no seguro; `null` = não respondeu (ou não se perguntou). */
  seguro: number | null
  saiu: boolean
}

export type FaseBlackjack = 'apostas' | 'seguro' | 'jogando' | 'banca'

export type LanceBlackjack =
  | { tipo: 'apostar'; valor: number; rodada: number }
  | { tipo: 'seguro'; faz: boolean }
  | { tipo: 'pedir' | 'parar' | 'dobrar' | 'dividir' | 'render'; mao: number; cartas: number }
  | { tipo: 'virar' }
  | { tipo: 'comprar'; cartas: number }
  | { tipo: 'pagar'; cartas: number }

/** O que aconteceu, numerado: a tela conta e anima cada um uma vez só. */
export interface EventoBlackjack {
  n: number
  tipo:
    | 'embaralhou'
    | 'apostou'
    | 'deu'
    | 'segurou'
    | 'pediu'
    | 'parou'
    | 'dobrou'
    | 'dividiu'
    | 'rendeu'
    | 'estourou'
    | 'vinteUm'
    | 'virou'
    | 'bancaPediu'
    | 'pagou'
    | 'pilha'
    | 'saiu'
  /** Quem fez; `BANCA` para o que é dela. */
  lugar: number
  mao?: number
  carta?: Carta
  /** Fichas da aposta, ou os pontos da banca ao pagar. */
  valor?: number
}

export interface EstadoBlackjack {
  lugares: number
  opcoes: OpcoesDaPartida
  /** O lugar da pessoa que faz a banca; `null` = o programa. */
  lugarDaBanca: number | null
  monte: Carta[]
  descarte: Carta[]
  sorteio: EstadoDoSorteio
  /** Um por lugar; o de quem faz a banca fica parado. */
  jogadores: JogadorBlackjack[]
  banca: Carta[]
  /** A segunda carta da banca já está aberta. */
  virou: boolean
  fase: FaseBlackjack
  vez: { lugar: number; mao: number } | null
  rodada: number
  /** O que a banca ganhou (ou perdeu) até aqui. */
  saldoDaBanca: number
  eventos: EventoBlackjack[]
  contagem: number
  lancesFeitos: number
  fim: Resultado | null
}

export interface VisaoBlackjack {
  lugar: number | null
  lugares: number
  opcoes: OpcoesDaPartida
  lugarDaBanca: number | null
  jogadores: JogadorBlackjack[]
  /** `null` = a carta virada, que ninguém vê. */
  banca: (Carta | null)[]
  fase: FaseBlackjack
  vez: { lugar: number; mao: number } | null
  rodada: number
  rodadas: number
  saldoDaBanca: number
  noMonte: number
  eventos: EventoBlackjack[]
  lancesFeitos: number
  fim: Resultado | null
}

const ligada = (e: EstadoBlackjack, opcao: string): boolean => e.opcoes[opcao] === 1
const rodadasDe = (e: EstadoBlackjack): number => RODADAS_DA_PARTIDA[e.opcoes.rodadas ?? 1] ?? 10
/** O que ele ganhou de verdade: as pilhas que recebeu não contam. */
export const saldoDe = (j: JogadorBlackjack): number => j.fichas - j.pilhas * FICHAS_DA_PILHA
const ehJogador = (e: EstadoBlackjack, lugar: number): boolean => lugar !== e.lugarDaBanca && e.jogadores[lugar]?.saiu === false
const naMesa = (e: EstadoBlackjack): number[] => e.jogadores.flatMap((_, i) => (ehJogador(e, i) ? [i] : []))
/** Está na rodada: sem ficha para a menor aposta e sem outra pilha, assiste. */
const podeApostar = (j: JogadorBlackjack): boolean => j.fichas >= APOSTA_MIN
const mestreDecide = (e: EstadoBlackjack): boolean => e.opcoes.no17 === 2 && e.lugarDaBanca !== null

const copia = (e: EstadoBlackjack): EstadoBlackjack => ({
  ...e,
  monte: [...e.monte],
  descarte: [...e.descarte],
  jogadores: e.jogadores.map((j) => ({ ...j, maos: j.maos.map((m) => ({ ...m, cartas: [...m.cartas] })) })),
  banca: [...e.banca],
  eventos: [...e.eventos],
})

function anotar(e: EstadoBlackjack, evento: Omit<EventoBlackjack, 'n'>): void {
  e.contagem += 1
  e.eventos = [...e.eventos, { n: e.contagem, ...evento }].slice(-EVENTOS_MAX)
}

function embaralhar(e: EstadoBlackjack): void {
  const feito = embaralharCartas([...e.monte, ...e.descarte], e.sorteio)
  e.monte = feito.cartas
  e.descarte = []
  e.sorteio = feito.sorteio
  anotar(e, { tipo: 'embaralhou', lugar: BANCA })
}

/** A próxima carta do monte; ele acabou, volta o descarte. `null` = todas as cartas estão na mesa. */
function tirar(e: EstadoBlackjack): Carta | null {
  if (e.monte.length === 0 && e.descarte.length > 0) embaralhar(e)
  return e.monte.pop() ?? null
}

const temCarta = (e: EstadoBlackjack): boolean => e.monte.length + e.descarte.length > 0

/** Põe a carta na mão e a encerra se deu 21 ou estourou. Sem carta para dar, a mão para. */
function porNaMao(e: EstadoBlackjack, lugar: number, mao: number): Carta | null {
  const m = e.jogadores[lugar]?.maos[mao]
  if (m === undefined) return null
  const carta = tirar(e)
  if (carta === null) {
    m.fim = 'parou'
    return null
  }
  m.cartas.push(carta)
  const { total } = pontosDaMao(m.cartas)
  if (total > VINTE_E_UM) m.fim = 'estourou'
  else if (total === VINTE_E_UM) m.fim = 'vinteUm'
  return carta
}

/** Conta o que a carta fez com a mão, depois do evento de quem a pediu. */
function anotarOFim(e: EstadoBlackjack, lugar: number, mao: number): void {
  const fim = e.jogadores[lugar]?.maos[mao]?.fim
  if (fim === 'estourou' || fim === 'vinteUm') anotar(e, { tipo: fim, lugar, mao })
}

function recolher(e: EstadoBlackjack): void {
  e.descarte.push(...e.banca, ...e.jogadores.flatMap((j) => j.maos.flatMap((m) => m.cartas)))
  e.banca = []
  e.virou = false
  for (const j of e.jogadores) j.maos = []
}

function darAsCartas(e: EstadoBlackjack): void {
  recolher(e)
  // As cartas da rodada passada saem do relato: com o monte refeito, uma delas pode ser a virada de agora.
  e.eventos = e.eventos.filter((ev) => ev.carta === undefined)
  const apostaram = naMesa(e).filter((i) => (e.jogadores[i]?.aposta ?? 0) > 0)
  const baralho = 52 * (BARALHOS_DA_MESA[e.opcoes.baralhos ?? 3] ?? 6)
  if (e.monte.length < Math.max(baralho * CORTE_DO_BARALHO, (apostaram.length + 1) * CARTAS_POR_MAO_COM_FOLGA)) embaralhar(e)
  // O seguro velho sai de todos, também de quem só assiste: ele não paga nem cobra de novo.
  for (const j of e.jogadores) j.seguro = null
  for (const i of apostaram) {
    const j = e.jogadores[i]
    if (j === undefined) continue
    j.maos = [{ cartas: [], aposta: j.aposta ?? 0, fim: null, dobrou: false, dividida: false, resultado: null }]
  }
  // Uma para cada um e uma para a banca, duas vezes: a segunda dela fica virada.
  for (let volta = 0; volta < 2; volta += 1) {
    for (const i of apostaram) porNaMao(e, i, 0)
    const carta = tirar(e)
    if (carta !== null) e.banca.push(carta)
  }
  anotar(e, { tipo: 'deu', lugar: BANCA })
  for (const i of apostaram) anotarOFim(e, i, 0)
  const aberta = e.banca[0]
  if (aberta !== undefined && valorNoBlackjack(aberta) === 11 && ligada(e, 'seguro')) {
    e.fase = 'seguro'
    // Quem não tem ficha para o seguro não é perguntado.
    for (const i of apostaram) {
      const j = e.jogadores[i]
      if (j !== undefined && j.fichas < (j.aposta ?? 0) / 2) j.seguro = 0
    }
    if (faltaSeguro(e) !== null) return
  }
  depoisDoSeguro(e)
}

/** O primeiro que ainda não respondeu ao seguro. */
const faltaSeguro = (e: EstadoBlackjack): number | null => naMesa(e).find((i) => (e.jogadores[i]?.maos.length ?? 0) > 0 && e.jogadores[i]?.seguro === null) ?? null

function depoisDoSeguro(e: EstadoBlackjack): void {
  const aberta = e.banca[0]
  const podeTer = aberta !== undefined && valorNoBlackjack(aberta) >= 10
  if (ligada(e, 'confere') && podeTer && ehBlackjack(e.banca)) {
    virar(e)
    pagar(e)
    return
  }
  e.fase = 'jogando'
  avancar(e)
}

/** A vez vai para a próxima mão que ainda joga; acabaram, é a banca. */
function avancar(e: EstadoBlackjack): void {
  for (const lugar of naMesa(e)) {
    const mao = e.jogadores[lugar]?.maos.findIndex((m) => m.fim === null) ?? -1
    if (mao >= 0) {
      e.vez = { lugar, mao }
      return
    }
  }
  e.vez = null
  e.fase = 'banca'
  if (e.lugarDaBanca === null) bancaJoga(e)
}

function virar(e: EstadoBlackjack): void {
  e.virou = true
  const carta = e.banca[1]
  anotar(e, { tipo: 'virou', lugar: BANCA, ...(carta === undefined ? {} : { carta }), valor: pontosDaMao(e.banca).total })
}

/** Alguém ainda depende dos pontos da banca? Só estouro, blackjack e mão largada não dependem. */
const bancaPrecisaJogar = (e: EstadoBlackjack): boolean =>
  e.jogadores.some((j) => j.maos.some((m) => m.fim === 'parou' || (m.fim === 'vinteUm' && (m.dividida || !ehBlackjack(m.cartas)))))

/** A regra manda a banca pedir? */
function bancaTemDePedir(e: EstadoBlackjack): boolean {
  if (!bancaPrecisaJogar(e) || !temCarta(e)) return false
  const { total, mole } = pontosDaMao(e.banca)
  return total < BANCA_PARA_NO || (total === BANCA_PARA_NO && mole && e.opcoes.no17 === 1)
}

function bancaCompra(e: EstadoBlackjack): void {
  const carta = tirar(e)
  if (carta === null) return
  e.banca.push(carta)
  anotar(e, { tipo: 'bancaPediu', lugar: BANCA, carta, valor: pontosDaMao(e.banca).total })
}

function bancaJoga(e: EstadoBlackjack): void {
  if (!e.virou) virar(e)
  while (bancaTemDePedir(e)) bancaCompra(e)
  pagar(e)
}

function desfecho(e: EstadoBlackjack, m: MaoBlackjack): { tipo: DesfechoBlackjack; ganhou: number } {
  const dela = pontosDaMao(e.banca).total
  const dele = pontosDaMao(m.cartas).total
  const bancaTem = ehBlackjack(e.banca)
  if (m.fim === 'rendeu') return { tipo: 'perdeu', ganhou: -m.aposta / 2 }
  if (m.fim === 'estourou') return { tipo: 'perdeu', ganhou: -m.aposta }
  if (!m.dividida && ehBlackjack(m.cartas)) {
    const paga = [3 / 2, 6 / 5, 1][e.opcoes.paga21 ?? 0] ?? 3 / 2
    return bancaTem ? { tipo: 'empatou', ganhou: 0 } : { tipo: 'blackjack', ganhou: Math.round(m.aposta * paga) }
  }
  if (bancaTem) return { tipo: 'perdeu', ganhou: -m.aposta }
  if (dela > VINTE_E_UM || dele > dela) return { tipo: 'venceu', ganhou: m.aposta }
  return dele === dela ? { tipo: 'empatou', ganhou: 0 } : { tipo: 'perdeu', ganhou: -m.aposta }
}

function pagar(e: EstadoBlackjack): void {
  for (const i of naMesa(e)) {
    const j = e.jogadores[i]
    if (j === undefined) continue
    for (const m of j.maos) {
      m.resultado = desfecho(e, m)
      j.fichas += m.aposta + m.resultado.ganhou
      e.saldoDaBanca -= m.resultado.ganhou
    }
    const seguro = j.seguro ?? 0
    if (seguro > 0) {
      const ganhou = ehBlackjack(e.banca) ? seguro * 2 : -seguro
      j.fichas += seguro + ganhou
      e.saldoDaBanca -= ganhou
    }
  }
  anotar(e, { tipo: 'pagou', lugar: BANCA, valor: pontosDaMao(e.banca).total })
  proximaRodada(e)
}

function proximaRodada(e: EstadoBlackjack): void {
  e.vez = null
  e.fase = 'apostas'
  if (e.rodada >= rodadasDe(e)) {
    e.fim = placarFinal(e, `no fim de ${rodadasDe(e)} rodadas`)
    return
  }
  e.rodada += 1
  for (const i of naMesa(e)) {
    const j = e.jogadores[i]
    if (j === undefined) continue
    if (!podeApostar(j) && ligada(e, 'pilha')) {
      j.pilhas += 1
      j.fichas += FICHAS_DA_PILHA
      anotar(e, { tipo: 'pilha', lugar: i, valor: FICHAS_DA_PILHA })
    }
    // Sem ficha e sem outra pilha: fica olhando, e a mesa não espera por ele.
    j.aposta = podeApostar(j) ? null : 0
  }
  if (!naMesa(e).some((i) => e.jogadores[i]?.aposta === null)) e.fim = placarFinal(e, 'as fichas acabaram')
}

/** Ganha quem tem mais fichas do que começou, e das que ganharam, a maior pilha. Ninguém: a banca. */
function placarFinal(e: EstadoBlackjack, motivo: string): Resultado {
  const pontos = e.jogadores.map((j, i) => (i === e.lugarDaBanca ? e.saldoDaBanca : saldoDe(j)))
  const ficaram = naMesa(e)
  const maior = Math.max(...ficaram.map((i) => pontos[i] ?? 0))
  if (ficaram.length > 0 && maior > 0) return { vencedores: ficaram.filter((i) => pontos[i] === maior), empate: false, motivo, pontos }
  if (ficaram.length > 0 && maior === 0) return { vencedores: [], empate: true, motivo, pontos }
  return { vencedores: e.lugarDaBanca === null ? [] : [e.lugarDaBanca], empate: false, motivo, pontos }
}

function comecar(lugares: number, semente: number, pedido?: OpcoesDaPartida): EstadoBlackjack {
  const opcoes = lerOpcoes(OPCOES_DO_BLACKJACK, pedido)
  conferirLugares('Blackjack', lugares, 1, JOGADORES_MAX + 1)
  if (!cabem(lugares, opcoes)) throw new RangeError(`O Blackjack é para até ${JOGADORES_MAX} jogadores e a banca (pedido: ${lugares}).`)
  const feito = embaralharCartas(baralhoFrances({ copias: BARALHOS_DA_MESA[opcoes.baralhos ?? 3] ?? 6 }), sorteioDaSemente(semente))
  return {
    lugares,
    opcoes,
    lugarDaBanca: opcoes.banca === 1 ? lugares - 1 : null,
    monte: feito.cartas,
    descarte: [],
    sorteio: feito.sorteio,
    jogadores: Array.from({ length: lugares }, () => ({ fichas: FICHAS_DA_PILHA, pilhas: 1, aposta: null, ultimaAposta: APOSTA_PASSO * 2, maos: [], seguro: null, saiu: false })),
    banca: [],
    virou: false,
    fase: 'apostas',
    vez: null,
    rodada: 1,
    saldoDaBanca: 0,
    eventos: [],
    contagem: 0,
    lancesFeitos: 0,
    fim: null,
  }
}

/** Com o mestre na banca, sobram os outros lugares para jogar. */
function cabem(lugares: number, opcoes: OpcoesDaPartida): boolean {
  const jogadores = lugares - (opcoes.banca === 1 ? 1 : 0)
  return jogadores >= 1 && jogadores <= JOGADORES_MAX
}

function lancesDaMao(e: EstadoBlackjack, lugar: number, mao: number): LanceBlackjack[] {
  const j = e.jogadores[lugar]
  const m = j?.maos[mao]
  if (j === undefined || m === undefined || m.fim !== null) return []
  const lance = (tipo: 'pedir' | 'parar' | 'dobrar' | 'dividir' | 'render'): LanceBlackjack => ({ tipo, mao, cartas: m.cartas.length })
  const lances = temCarta(e) ? [lance('pedir'), lance('parar')] : [lance('parar')]
  const [primeira, segunda] = m.cartas
  if (m.cartas.length !== 2 || primeira === undefined || segunda === undefined) return lances
  const temFicha = j.fichas >= m.aposta
  const { total } = pontosDaMao(m.cartas)
  const totalServe = e.opcoes.dobrar !== 1 || (total >= 9 && total <= 11)
  if (temFicha && temCarta(e) && totalServe && (!m.dividida || ligada(e, 'dobrarDepois'))) lances.push(lance('dobrar'))
  const mesmoValor = valorNoBlackjack(primeira) === valorNoBlackjack(segunda)
  if (temFicha && mesmoValor && j.maos.length < MAOS_MAX && e.monte.length + e.descarte.length >= 2) lances.push(lance('dividir'))
  if (ligada(e, 'render') && !m.dividida) lances.push(lance('render'))
  return lances
}

/** Nada mais a comprar: a regra manda parar, ou o mestre que decide já não tem o que decidir. */
function bancaAcabou(e: EstadoBlackjack): boolean {
  if (!mestreDecide(e)) return !bancaTemDePedir(e)
  return !bancaPrecisaJogar(e) || !temCarta(e) || pontosDaMao(e.banca).total >= VINTE_E_UM
}

/** Depois de cada carta, a mesa paga sozinha quando não há o que decidir. */
function lancesDaBanca(e: EstadoBlackjack): LanceBlackjack[] {
  if (!e.virou) return [{ tipo: 'virar' }]
  const cartas = e.banca.length
  return mestreDecide(e) ? [{ tipo: 'comprar', cartas }, { tipo: 'pagar', cartas }] : [{ tipo: 'comprar', cartas }]
}

function lancesValidos(e: EstadoBlackjack, lugar: number): LanceBlackjack[] {
  if (e.fim !== null || !lugarValido(lugar, e.lugares)) return []
  if (lugar === e.lugarDaBanca) return e.fase === 'banca' ? lancesDaBanca(e) : []
  const j = e.jogadores[lugar]
  if (j === undefined || j.saiu) return []
  if (e.fase === 'apostas') {
    if (j.aposta !== null) return []
    const maior = Math.min(APOSTA_MAX, j.fichas)
    return Array.from({ length: Math.floor(maior / APOSTA_PASSO) }, (_, i) => ({ tipo: 'apostar', valor: (i + 1) * APOSTA_PASSO, rodada: e.rodada }))
  }
  if (e.fase === 'seguro')
    return j.maos.length > 0 && j.seguro === null
      ? [
          { tipo: 'seguro', faz: true },
          { tipo: 'seguro', faz: false },
        ]
      : []
  return e.fase === 'jogando' && e.vez?.lugar === lugar ? lancesDaMao(e, lugar, e.vez.mao) : []
}

/** Campo a campo: o que veio da rede pode trazer a mais ou noutra ordem. */
function mesmoLance(a: LanceBlackjack, b: LanceBlackjack): boolean {
  if (a.tipo === 'apostar') return b.tipo === 'apostar' && a.valor === b.valor && a.rodada === b.rodada
  if (a.tipo === 'seguro') return b.tipo === 'seguro' && a.faz === b.faz
  if (a.tipo === 'virar') return b.tipo === 'virar'
  if (a.tipo === 'comprar' || a.tipo === 'pagar') return b.tipo === a.tipo && a.cartas === b.cartas
  return b.tipo === a.tipo && a.mao === b.mao && a.cartas === b.cartas
}

function dividir(e: EstadoBlackjack, lugar: number, mao: number): void {
  const j = e.jogadores[lugar]
  const m = j?.maos[mao]
  const segunda = m?.cartas.pop()
  if (j === undefined || m === undefined || segunda === undefined) return
  j.fichas -= m.aposta
  m.dividida = true
  j.maos.splice(mao + 1, 0, { cartas: [segunda], aposta: m.aposta, fim: null, dobrou: false, dividida: true, resultado: null })
  anotar(e, { tipo: 'dividiu', lugar, mao, valor: m.aposta })
  const ases = valorNoBlackjack(segunda) === 11
  for (const qual of [mao, mao + 1]) {
    porNaMao(e, lugar, qual)
    const nova = j.maos[qual]
    // Ás dividido recebe uma carta só.
    if (ases && nova !== undefined && nova.fim === null) nova.fim = 'parou'
    anotarOFim(e, lugar, qual)
  }
}

function jogarAMao(e: EstadoBlackjack, lugar: number, lance: Extract<LanceBlackjack, { mao: number }>): void {
  const j = e.jogadores[lugar]
  const m = j?.maos[lance.mao]
  if (j === undefined || m === undefined) return
  const { mao } = lance
  if (lance.tipo === 'parar' || lance.tipo === 'render') {
    m.fim = lance.tipo === 'parar' ? 'parou' : 'rendeu'
    anotar(e, { tipo: m.fim, lugar, mao })
  } else if (lance.tipo === 'dividir') dividir(e, lugar, mao)
  else {
    if (lance.tipo === 'dobrar') {
      j.fichas -= m.aposta
      m.aposta *= 2
      m.dobrou = true
    }
    const carta = porNaMao(e, lugar, mao)
    if (lance.tipo === 'dobrar' && m.fim === null) m.fim = 'parou'
    anotar(e, { tipo: lance.tipo === 'dobrar' ? 'dobrou' : 'pediu', lugar, mao, ...(carta === null ? {} : { carta }), valor: m.aposta })
    anotarOFim(e, lugar, mao)
  }
  avancar(e)
}

/** Todos apostaram: saem as cartas. */
function darSeTodosApostaram(e: EstadoBlackjack): void {
  const faltam = naMesa(e).some((i) => e.jogadores[i]?.aposta === null)
  if (!faltam && naMesa(e).some((i) => (e.jogadores[i]?.aposta ?? 0) > 0)) darAsCartas(e)
}

function jogar(estado: EstadoBlackjack, lugar: number, lance: LanceBlackjack): RespostaDoLance<EstadoBlackjack> {
  if (estado.fim !== null) return { ok: false, motivo: 'A partida acabou.' }
  if (typeof lance !== 'object' || lance === null) return { ok: false, motivo: 'Lance inválido.' }
  const valido = lancesValidos(estado, lugar).find((l) => mesmoLance(l, lance))
  if (valido === undefined) return { ok: false, motivo: 'Esse lance não vale agora.' }
  const e = copia(estado)
  e.lancesFeitos += 1
  const j = e.jogadores[lugar]
  if (valido.tipo === 'virar') {
    virar(e)
    if (bancaAcabou(e)) pagar(e)
  } else if (valido.tipo === 'comprar') {
    bancaCompra(e)
    if (bancaAcabou(e)) pagar(e)
  } else if (valido.tipo === 'pagar') pagar(e)
  else if (j === undefined) return { ok: false, motivo: 'Esse lugar não joga.' }
  else if (valido.tipo === 'apostar') {
    j.aposta = valido.valor
    j.ultimaAposta = valido.valor
    j.fichas -= valido.valor
    anotar(e, { tipo: 'apostou', lugar, valor: valido.valor })
    darSeTodosApostaram(e)
  } else if (valido.tipo === 'seguro') {
    j.seguro = valido.faz ? (j.aposta ?? 0) / 2 : 0
    j.fichas -= j.seguro
    if (valido.faz) anotar(e, { tipo: 'segurou', lugar, valor: j.seguro })
    if (faltaSeguro(e) === null) depoisDoSeguro(e)
  } else jogarAMao(e, lugar, valido)
  return { ok: true, estado: e }
}

function vez(e: EstadoBlackjack): number | null {
  if (e.fim !== null) return null
  if (e.fase === 'jogando') return e.vez?.lugar ?? null
  if (e.fase === 'banca') return e.lugarDaBanca
  if (e.fase === 'seguro') return faltaSeguro(e)
  return naMesa(e).find((i) => e.jogadores[i]?.aposta === null) ?? null
}

function desistir(estado: EstadoBlackjack, lugar: number): EstadoBlackjack {
  if (estado.fim !== null || !lugarValido(lugar, estado.lugares) || estado.jogadores[lugar]?.saiu !== false) return estado
  const e = copia(estado)
  e.lancesFeitos += 1
  const j = e.jogadores[lugar]
  if (j === undefined) return estado
  j.saiu = true
  anotar(e, { tipo: 'saiu', lugar })
  if (lugar === e.lugarDaBanca) {
    // Quem fazia a banca foi embora: o programa assume dali.
    e.lugarDaBanca = null
    if (e.fase === 'banca') bancaJoga(e)
    return e
  }
  // O que ele apostou fica com a banca, e as cartas dele vão para o descarte.
  const apostado = j.maos.some((m) => m.resultado === null) ? j.maos.reduce((soma, m) => soma + m.aposta, 0) : (j.aposta ?? 0)
  e.saldoDaBanca += apostado + (e.fase === 'apostas' ? 0 : (j.seguro ?? 0))
  e.descarte.push(...j.maos.flatMap((m) => m.cartas))
  j.maos = []
  if (naMesa(e).length === 0) e.fim = placarFinal(e, 'desistência')
  else if (e.fase === 'apostas' && naMesa(e).every((i) => e.jogadores[i]?.aposta === 0)) e.fim = placarFinal(e, 'as fichas acabaram')
  else if (e.fase === 'apostas') darSeTodosApostaram(e)
  else if (e.fase === 'seguro') {
    if (faltaSeguro(e) === null) depoisDoSeguro(e)
  } else if (e.fase === 'jogando') avancar(e)
  return e
}

function visaoDoLugar(e: EstadoBlackjack, lugar: number | null): VisaoBlackjack {
  return {
    lugar: lugarValido(lugar, e.lugares) ? lugar : null,
    lugares: e.lugares,
    opcoes: e.opcoes,
    lugarDaBanca: e.lugarDaBanca,
    jogadores: e.jogadores.map((j) => ({ ...j, maos: j.maos.map((m) => ({ ...m, cartas: [...m.cartas] })) })),
    banca: e.banca.map((c, i) => (i === 1 && !e.virou ? null : c)),
    fase: e.fase,
    vez: e.vez,
    rodada: e.rodada,
    rodadas: rodadasDe(e),
    saldoDaBanca: e.saldoDaBanca,
    noMonte: e.monte.length,
    eventos: [...e.eventos],
    lancesFeitos: e.lancesFeitos,
    fim: e.fim,
  }
}

/** Toda carta da partida, para conferir a soma. */
export const cartasDoBlackjack = (e: EstadoBlackjack): Carta[] => [...e.monte, ...e.descarte, ...e.banca, ...e.jogadores.flatMap((j) => j.maos.flatMap((m) => m.cartas))]

export const blackjack: JogoDeMesa<EstadoBlackjack, LanceBlackjack, VisaoBlackjack> = {
  id: 'blackjack',
  nome: 'Blackjack',
  lugares: { min: 1, max: JOGADORES_MAX + 1 },
  opcoes: OPCOES_DO_BLACKJACK,
  opcaoDoMestre: 'banca',
  cabem,
  foraDaVez: true,
  segueSemQuemSaiu: true,
  robo: roboDoBlackjack,
  comecar,
  vez,
  lancesValidos,
  jogar,
  visaoDoLugar,
  resultado: (e) => e.fim,
  desistir,
}
