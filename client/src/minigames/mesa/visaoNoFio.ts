import { APOSTA_MAX, BANCA, JOGADORES_MAX, MAOS_MAX, type EventoBlackjack, type JogadorBlackjack, type LanceBlackjack, type MaoBlackjack, type VisaoBlackjack } from '../../lib/jogosDeMesa/blackjack'
import { METAS, type ContaDaMao, type EventoBuraco, type FimDaMaoDeBuraco, type LanceBuraco, type VisaoBuraco } from '../../lib/jogosDeMesa/buraco'
import { casaParaIndice } from '../../lib/jogosDeMesa/coordenadas'
import { ehCartaFrancesa } from '../../lib/jogosDeMesa/frances'
import type { IdDoJogo, LanceDamas, LanceDomino, LanceXadrez, PecaDamas, PecaDomino, PecaXadrez, Resultado } from '../../lib/jogosDeMesa/index'
import { CARTAS_POR_MAO, TENTOS_DA_PARTIDA, type EventoTruco, type JogadaVista, type LanceTruco, type VazaFeita, type VisaoTruco } from '../../lib/jogosDeMesa/truco'
import { CORES_DO_UNO, ehCartaDoUno, type EventoUno, type FimDaRodada, type LanceUno, type VisaoUno } from '../../lib/jogosDeMesa/uno'
import { CARTAS_NA_MESA, LUGARES_DO_POQUER, type EventoPoquer, type HistoricoPoquer, type LancePoquer, type NestaMao, type PotePago, type SituacaoPoquer } from '../../regras/cassino/poquer/estado'
import { NOMES_DAS_MAOS } from '../../regras/cassino/poquer/maos'
import type { Pote } from '../../regras/cassino/poquer/potes'
import type { JogadorVisto, VisaoPoquer } from '../../regras/cassino/poquer/visao'
import type { VisaoDoDomino } from './MesaDeDomino'
import type { VisaoDasDamas } from './TabuleiroDamas'
import type { VisaoDoXadrez } from './TabuleiroXadrez'

/**
 * A visão e os lances chegam pela rede como JSON (`jogoDeMesa.estado`, com
 * `visao: unknown` e `lances: unknown[]`). Estas guardas conferem, por jogo,
 * exatamente o que cada tabuleiro lê, antes de virar props tipadas. Qualquer
 * coisa fora do formato volta `null` e a janela mostra "Partida indisponível"
 * em vez de quebrar. O host é o mesmo app (mesma versão), então `null` aqui
 * quer dizer bug ou lixo, não versão velha.
 */

export type TabuleiroNoFio =
  | { jogo: 'xadrez'; visao: VisaoDoXadrez; lances: readonly LanceXadrez[] }
  | { jogo: 'damas'; visao: VisaoDasDamas; lances: readonly LanceDamas[] }
  | { jogo: 'domino'; visao: VisaoDoDomino; lances: readonly LanceDomino[] }
  | { jogo: 'uno'; visao: VisaoUno; lances: readonly LanceUno[] }
  | { jogo: 'truco'; visao: VisaoTruco; lances: readonly LanceTruco[] }
  | { jogo: 'blackjack'; visao: VisaoBlackjack; lances: readonly LanceBlackjack[] }
  | { jogo: 'buraco'; visao: VisaoBuraco; lances: readonly LanceBuraco[] }
  | { jogo: 'poquer'; visao: VisaoPoquer; lances: readonly LancePoquer[] }

const CASAS = 64
const MAIOR_PONTO = 6
const PECAS_NO_DOMINO = 28
const LUGARES_DO_DOMINO = 4
const LUGARES_MAX = 9
const CARTAS_DO_UNO = 108
const LUGARES_NO_TRUCO = 4
const CAMINHO_MAX = 16

type Registro = Record<string, unknown>
type Guarda<T> = (valor: unknown) => valor is T

function ehRegistro(valor: unknown): valor is Registro {
  return typeof valor === 'object' && valor !== null && !Array.isArray(valor)
}

function ehInteiro(valor: unknown, min: number, max: number): valor is number {
  return typeof valor === 'number' && Number.isInteger(valor) && valor >= min && valor <= max
}

const ehBooleano = (valor: unknown): valor is boolean => typeof valor === 'boolean'
const ehTexto = (valor: unknown): valor is string => typeof valor === 'string'
const ehCasa = (valor: unknown): valor is string => casaParaIndice(valor) >= 0

function ehLista<T>(valor: unknown, item: Guarda<T>, min = 0, max = Number.POSITIVE_INFINITY): valor is T[] {
  return Array.isArray(valor) && valor.length >= min && valor.length <= max && valor.every(item)
}

function ouNulo<T>(item: Guarda<T>): Guarda<T | null> {
  return (valor: unknown): valor is T | null => valor === null || item(valor)
}

function umDe<T>(lista: readonly T[]): Guarda<T> {
  return (valor: unknown): valor is T => lista.some((item) => item === valor)
}

const ehLugar = (valor: unknown): valor is number => ehInteiro(valor, 0, LUGARES_MAX - 1)

function ehResultado(valor: unknown): valor is Resultado {
  return (
    ehRegistro(valor) &&
    ehLista(valor.vencedores, ehLugar, 0, LUGARES_MAX) &&
    ehBooleano(valor.empate) &&
    ehTexto(valor.motivo) &&
    // No Blackjack o ponto é o saldo, e quem perde termina abaixo de zero.
    (valor.pontos === undefined || ehLista(valor.pontos, (p): p is number => ehInteiro(p, Number.MIN_SAFE_INTEGER, Number.MAX_SAFE_INTEGER), 0, LUGARES_MAX))
  )
}

const ehFim = ouNulo(ehResultado)
const ehVez2 = umDe([0, 1] as const)

// ------------------------------------------------------------------ xadrez

const ehPecaXadrez = umDe<PecaXadrez>(['P', 'N', 'B', 'R', 'Q', 'K', 'p', 'n', 'b', 'r', 'q', 'k'])
const ehPromocao = umDe(['dama', 'torre', 'bispo', 'cavalo'] as const)

function ehLanceXadrez(valor: unknown): valor is LanceXadrez {
  return ehRegistro(valor) && ehCasa(valor.de) && ehCasa(valor.para) && (valor.promove === undefined || ehPromocao(valor.promove))
}

function ehLanceFeitoXadrez(valor: unknown): valor is NonNullable<VisaoDoXadrez['ultimo']> {
  return (
    ehLanceXadrez(valor) &&
    ehRegistro(valor) &&
    ehPecaXadrez(valor.peca) &&
    ouNulo(ehPecaXadrez)(valor.capturada) &&
    ouNulo(umDe(['roque', 'enPassant'] as const))(valor.especial) &&
    ehBooleano(valor.xeque)
  )
}

function ehVisaoDoXadrez(valor: unknown): valor is VisaoDoXadrez {
  return (
    ehRegistro(valor) &&
    ehLista(valor.casas, ouNulo(ehPecaXadrez), CASAS, CASAS) &&
    ehVez2(valor.vez) &&
    ouNulo(ehCasa)(valor.enPassant) &&
    ehInteiro(valor.numeroLance, 1, Number.MAX_SAFE_INTEGER) &&
    ouNulo(ehLanceFeitoXadrez)(valor.ultimo) &&
    ehFim(valor.fim) &&
    ehBooleano(valor.emXeque) &&
    ouNulo(ehCasa)(valor.reiEmXeque)
  )
}

// ------------------------------------------------------------------ damas

const ehPecaDamas = umDe<PecaDamas>(['c', 'C', 'e', 'E'])

function ehLanceDamas(valor: unknown): valor is LanceDamas {
  return ehRegistro(valor) && ehLista(valor.caminho, ehCasa, 2, CAMINHO_MAX) && (valor.capturadas === undefined || ehLista(valor.capturadas, ehCasa, 0, CAMINHO_MAX))
}

function ehLanceFeitoDamas(valor: unknown): valor is NonNullable<VisaoDasDamas['ultimo']> {
  return (
    ehRegistro(valor) &&
    ehVez2(valor.lugar) &&
    ehLista(valor.caminho, ehCasa, 2, CAMINHO_MAX) &&
    ehLista(valor.capturadas, ehCasa, 0, CAMINHO_MAX) &&
    ehBooleano(valor.promoveu)
  )
}

function ehVisaoDasDamas(valor: unknown): valor is VisaoDasDamas {
  return (
    ehRegistro(valor) &&
    ehLista(valor.casas, ouNulo(ehPecaDamas), CASAS, CASAS) &&
    ehVez2(valor.vez) &&
    ehInteiro(valor.lancesFeitos, 0, Number.MAX_SAFE_INTEGER) &&
    ouNulo(ehLanceFeitoDamas)(valor.ultimo) &&
    ehFim(valor.fim) &&
    ehBooleano(valor.capturaObrigatoria) &&
    ehInteiro(valor.maiorCaptura, 0, CASAS)
  )
}

// ------------------------------------------------------------------ dominó

const ehPonto = (valor: unknown): valor is number => ehInteiro(valor, 0, MAIOR_PONTO)
const ehLado = umDe(['esquerda', 'direita'] as const)

function ehPecaDomino(valor: unknown): valor is PecaDomino {
  return Array.isArray(valor) && valor.length === 2 && ehPonto(valor[0]) && ehPonto(valor[1])
}

function ehLanceDomino(valor: unknown): valor is LanceDomino {
  if (!ehRegistro(valor)) return false
  if (valor.tipo === 'comprar' || valor.tipo === 'passar') return true
  return valor.tipo === 'jogar' && ehPecaDomino(valor.peca) && ehLado(valor.lado)
}

function ehLanceFeitoDomino(valor: unknown): valor is NonNullable<VisaoDoDomino['ultimo']> {
  return (
    ehRegistro(valor) &&
    ehLugar(valor.lugar) &&
    umDe(['jogar', 'comprar', 'passar'] as const)(valor.tipo) &&
    (valor.peca === undefined || ehPecaDomino(valor.peca)) &&
    (valor.lado === undefined || ehLado(valor.lado))
  )
}

function ehPontas(valor: unknown): valor is VisaoDoDomino['pontas'] {
  return valor === null || (ehRegistro(valor) && ehPonto(valor.esquerda) && ehPonto(valor.direita))
}

function ehVisaoDoDomino(valor: unknown): valor is VisaoDoDomino {
  if (!ehRegistro(valor) || !ehInteiro(valor.lugares, 2, LUGARES_DO_DOMINO)) return false
  const lugares = valor.lugares
  const mesa = valor.mesa
  if (!ehLista(mesa, ehPecaDomino, 0, PECAS_NO_DOMINO)) return false
  // O centro aponta para uma peça da mesa (a primeira jogada); com a mesa vazia, tanto faz.
  const centroValido = mesa.length === 0 ? ehInteiro(valor.centro, 0, PECAS_NO_DOMINO) : ehInteiro(valor.centro, 0, mesa.length - 1)
  return (
    centroValido &&
    ehBooleano(valor.duplas) &&
    ouNulo((m: unknown): m is PecaDomino[] => ehLista(m, ehPecaDomino, 0, PECAS_NO_DOMINO))(valor.minhaMao) &&
    ehLista(valor.quantidadeNaMao, (q): q is number => ehInteiro(q, 0, PECAS_NO_DOMINO), lugares, lugares) &&
    ehInteiro(valor.monte, 0, PECAS_NO_DOMINO) &&
    ehPontas(valor.pontas) &&
    ouNulo((v: unknown): v is number => ehInteiro(v, 0, lugares - 1))(valor.vez) &&
    ouNulo(ehPecaDomino)(valor.abertura) &&
    ehInteiro(valor.lancesFeitos, 0, Number.MAX_SAFE_INTEGER) &&
    ouNulo(ehLanceFeitoDomino)(valor.ultimo) &&
    ehFim(valor.fim)
  )
}

// ------------------------------------------------------------------ uno

const ehCorDoUno = umDe(CORES_DO_UNO)
const ehQuantia = (valor: unknown): valor is number => ehInteiro(valor, 0, Number.MAX_SAFE_INTEGER)
const ehContaDeCartas = (valor: unknown): valor is number => ehInteiro(valor, 0, CARTAS_DO_UNO)
const ehMao = (valor: unknown): valor is string[] => ehLista(valor, ehCartaDoUno, 0, CARTAS_DO_UNO)

function ehLanceUno(valor: unknown): valor is LanceUno {
  if (!ehRegistro(valor)) return false
  switch (valor.tipo) {
    case 'comprar':
    case 'passar':
    case 'gritar':
    case 'continuar':
      return true
    case 'cor':
      return ehCorDoUno(valor.cor)
    case 'acusar':
      return ehLugar(valor.lugar)
    case 'jogar':
      return ehCartaDoUno(valor.carta) && (valor.cor === undefined || ehCorDoUno(valor.cor)) && (valor.com === undefined || ehLugar(valor.com))
    default:
      return false
  }
}

const ehTipoDeEvento = umDe<EventoUno['tipo']>(['rodada', 'abriu', 'jogou', 'cor', 'comprou', 'passou', 'perdeu', 'inverteu', 'gritou', 'acusou', 'trocou', 'girou', 'saiu'])

function ehEventoUno(valor: unknown): valor is EventoUno {
  return (
    ehRegistro(valor) &&
    ehQuantia(valor.n) &&
    ehTipoDeEvento(valor.tipo) &&
    ehLugar(valor.lugar) &&
    (valor.carta === undefined || ehCartaDoUno(valor.carta)) &&
    (valor.cor === undefined || ehCorDoUno(valor.cor)) &&
    (valor.quantas === undefined || ehContaDeCartas(valor.quantas)) &&
    (valor.com === undefined || ehLugar(valor.com))
  )
}

function ehVisaoDoUno(valor: unknown): valor is VisaoUno {
  if (!ehRegistro(valor) || !ehInteiro(valor.lugares, 2, LUGARES_MAX)) return false
  const lugares = valor.lugares
  const umPorLugar = <T>(lista: unknown, item: Guarda<T>): lista is T[] => ehLista(lista, item, lugares, lugares)
  const ehFimDaRodada = (r: unknown): r is FimDaRodada =>
    ehRegistro(r) && ouNulo(ehLugar)(r.vencedor) && ehBooleano(r.trancou) && ehQuantia(r.ganhou) && umPorLugar(r.naMao, ehQuantia)
  return (
    ouNulo(ehLugar)(valor.lugar) &&
    ouNulo(ehMao)(valor.minhaMao) &&
    umPorLugar(valor.quantidadeNaMao, ehContaDeCartas) &&
    ehContaDeCartas(valor.monte) &&
    ehContaDeCartas(valor.descarte) &&
    ehMao(valor.pilha) &&
    ouNulo(ehCorDoUno)(valor.cor) &&
    umDe([1, -1] as const)(valor.sentido) &&
    ouNulo(ehLugar)(valor.vez) &&
    ehContaDeCartas(valor.aPagar) &&
    ouNulo(ehCartaDoUno)(valor.comprada) &&
    ehLista(valor.devendo, ehLugar, 0, lugares) &&
    umPorLugar(valor.gritou, ehBooleano) &&
    umPorLugar(valor.sairam, ehBooleano) &&
    ehQuantia(valor.rodada) &&
    umPorLugar(valor.placar, ehQuantia) &&
    ehRegistro(valor.opcoes) &&
    Object.values(valor.opcoes).every(ehQuantia) &&
    ouNulo(ehFimDaRodada)(valor.fimDaRodada) &&
    ehLista(valor.eventos, ehEventoUno) &&
    ehQuantia(valor.lancesFeitos) &&
    ehFim(valor.fim)
  )
}

/** As mãos que a ponte dá ao mestre que assiste; fora do formato, nenhuma. */
export function maosDoUno(maos: unknown, lugares: number): string[][] | undefined {
  return ehLista(maos, ehMao, lugares, lugares) ? maos : undefined
}

// ------------------------------------------------------------------ truco

const ehVale = (valor: unknown): valor is number => ehInteiro(valor, 0, TENTOS_DA_PARTIDA)
const ehPosicao = (valor: unknown): valor is number => ehInteiro(valor, 0, CARTAS_POR_MAO - 1)
const ehDupla = umDe([0, 1] as const)
const ehMaoDeTruco = (valor: unknown): valor is string[] => ehLista(valor, ehCartaFrancesa, 0, CARTAS_POR_MAO)

function ehLanceTruco(valor: unknown): valor is LanceTruco {
  if (!ehRegistro(valor)) return false
  if (valor.tipo === 'continuar') return true
  if (valor.tipo === 'jogar') return ehPosicao(valor.posicao) && (valor.coberta === undefined || valor.coberta === true)
  return umDe(['pedir', 'aceitar', 'aumentar', 'correr'] as const)(valor.tipo) && ehVale(valor.vale)
}

const ehTipoNoTruco = umDe<EventoTruco['tipo']>(['mao', 'onze', 'ferro', 'jogou', 'cobriu', 'vaza', 'pediu', 'aceitou', 'aumentou', 'correu', 'fimDaMao'])

function ehEventoTruco(valor: unknown): valor is EventoTruco {
  return (
    ehRegistro(valor) &&
    ehQuantia(valor.n) &&
    ehTipoNoTruco(valor.tipo) &&
    ehLugar(valor.lugar) &&
    (valor.carta === undefined || ehCartaFrancesa(valor.carta)) &&
    (valor.vale === undefined || ehVale(valor.vale)) &&
    (valor.empatou === undefined || valor.empatou === true)
  )
}

const ehJogadaVista = (valor: unknown): valor is JogadaVista => ehRegistro(valor) && ehLugar(valor.lugar) && ouNulo(ehCartaFrancesa)(valor.carta)
const ehVazaFeita = (valor: unknown): valor is VazaFeita<JogadaVista> => ehRegistro(valor) && ehLista(valor.cartas, ehJogadaVista, 1, LUGARES_NO_TRUCO) && ouNulo(ehLugar)(valor.quem)
const ehPedido = (valor: unknown): valor is NonNullable<VisaoTruco['pedido']> => ehRegistro(valor) && ehLugar(valor.lugar) && ehVale(valor.para)
const ehFimDaMao = (valor: unknown): valor is NonNullable<VisaoTruco['fimDaMao']> =>
  ehRegistro(valor) && ouNulo(ehDupla)(valor.venceu) && ehVale(valor.ganhou) && umDe(['vazas', 'correu'] as const)(valor.motivo)

function ehVisaoDoTruco(valor: unknown): valor is VisaoTruco {
  if (!ehRegistro(valor) || !umDe([2, LUGARES_NO_TRUCO])(valor.lugares)) return false
  return (
    ouNulo(ehLugar)(valor.lugar) &&
    ehRegistro(valor.opcoes) &&
    Object.values(valor.opcoes).every(ehQuantia) &&
    ouNulo((m: unknown): m is (string | null)[] => ehLista(m, ouNulo(ehCartaFrancesa), 0, CARTAS_POR_MAO))(valor.minhaMao) &&
    ouNulo(ehMaoDeTruco)(valor.maoDoParceiro) &&
    ehLista(valor.quantidadeNaMao, (q): q is number => ehInteiro(q, 0, CARTAS_POR_MAO), valor.lugares, valor.lugares) &&
    ouNulo(ehCartaFrancesa)(valor.vira) &&
    ehLugar(valor.quemDeu) &&
    ouNulo(ehLugar)(valor.vez) &&
    ehLista(valor.vaza, ehJogadaVista, 0, LUGARES_NO_TRUCO) &&
    ehLista(valor.vazas, ehVazaFeita, 0, CARTAS_POR_MAO) &&
    ehVale(valor.vale) &&
    ouNulo(ehPedido)(valor.pedido) &&
    ouNulo(ehDupla)(valor.quemPede) &&
    ouNulo(ehDupla)(valor.decide) &&
    ehBooleano(valor.ferro) &&
    ehQuantia(valor.mao) &&
    ehLista(valor.placar, ehVale, 2, 2) &&
    ouNulo(ehFimDaMao)(valor.fimDaMao) &&
    ehLista(valor.eventos, ehEventoTruco) &&
    ehQuantia(valor.lancesFeitos) &&
    ehFim(valor.fim)
  )
}

/** As mãos que a ponte dá ao mestre que assiste ao Truco; fora do formato, nenhuma. */
export function maosDoTruco(maos: unknown, lugares: number): string[][] | undefined {
  return ehLista(maos, ehMaoDeTruco, lugares, lugares) ? maos : undefined
}

// ------------------------------------------------------------------ blackjack

/** Cabe toda mão possível: a mais longa sem estourar tem 21 ases, e ninguém tem tantos. */
const CARTAS_NA_MAO_DE_21 = 22
const FICHAS_DEMAIS = 1_000_000

const ehFichas = (valor: unknown): valor is number => ehInteiro(valor, 0, FICHAS_DEMAIS)
const ehSaldo = (valor: unknown): valor is number => ehInteiro(valor, -FICHAS_DEMAIS, FICHAS_DEMAIS)
const ehCartas = (valor: unknown): valor is string[] => ehLista(valor, ehCartaFrancesa, 0, CARTAS_NA_MAO_DE_21)

function ehLanceBlackjack(valor: unknown): valor is LanceBlackjack {
  if (!ehRegistro(valor)) return false
  switch (valor.tipo) {
    case 'apostar':
      return ehInteiro(valor.valor, 1, APOSTA_MAX) && ehQuantia(valor.rodada)
    case 'seguro':
      return ehBooleano(valor.faz)
    case 'virar':
      return true
    case 'comprar':
    case 'pagar':
      return ehQuantia(valor.cartas)
    default:
      return umDe(['pedir', 'parar', 'dobrar', 'dividir', 'render'] as const)(valor.tipo) && ehInteiro(valor.mao, 0, MAOS_MAX - 1) && ehQuantia(valor.cartas)
  }
}

const ehResultadoDaMao = (valor: unknown): valor is NonNullable<MaoBlackjack['resultado']> =>
  ehRegistro(valor) && umDe(['blackjack', 'venceu', 'empatou', 'perdeu'] as const)(valor.tipo) && ehSaldo(valor.ganhou)

const ehMaoBlackjack = (valor: unknown): valor is MaoBlackjack =>
  ehRegistro(valor) &&
  ehCartas(valor.cartas) &&
  ehFichas(valor.aposta) &&
  ouNulo(umDe(['parou', 'estourou', 'vinteUm', 'rendeu'] as const))(valor.fim) &&
  ehBooleano(valor.dobrou) &&
  ehBooleano(valor.dividida) &&
  ouNulo(ehResultadoDaMao)(valor.resultado)

const ehJogadorBlackjack = (valor: unknown): valor is JogadorBlackjack =>
  ehRegistro(valor) &&
  ehFichas(valor.fichas) &&
  ehQuantia(valor.pilhas) &&
  ouNulo(ehFichas)(valor.aposta) &&
  ehFichas(valor.ultimaAposta) &&
  ehLista(valor.maos, ehMaoBlackjack, 0, MAOS_MAX) &&
  ouNulo(ehFichas)(valor.seguro) &&
  ehBooleano(valor.saiu)

const ehTipoNoBlackjack = umDe<EventoBlackjack['tipo']>(['embaralhou', 'apostou', 'deu', 'segurou', 'pediu', 'parou', 'dobrou', 'dividiu', 'rendeu', 'estourou', 'vinteUm', 'virou', 'bancaPediu', 'pagou', 'pilha', 'saiu'])

const ehEventoBlackjack = (valor: unknown): valor is EventoBlackjack =>
  ehRegistro(valor) &&
  ehQuantia(valor.n) &&
  ehTipoNoBlackjack(valor.tipo) &&
  (valor.lugar === BANCA || ehLugar(valor.lugar)) &&
  (valor.mao === undefined || ehInteiro(valor.mao, 0, MAOS_MAX - 1)) &&
  (valor.carta === undefined || ehCartaFrancesa(valor.carta)) &&
  (valor.valor === undefined || ehFichas(valor.valor))

const ehVezNoBlackjack = (valor: unknown): valor is NonNullable<VisaoBlackjack['vez']> => ehRegistro(valor) && ehLugar(valor.lugar) && ehInteiro(valor.mao, 0, MAOS_MAX - 1)

function ehVisaoDoBlackjack(valor: unknown): valor is VisaoBlackjack {
  if (!ehRegistro(valor) || !ehInteiro(valor.lugares, 1, JOGADORES_MAX + 1)) return false
  return (
    ouNulo(ehLugar)(valor.lugar) &&
    ehRegistro(valor.opcoes) &&
    Object.values(valor.opcoes).every(ehQuantia) &&
    ouNulo(ehLugar)(valor.lugarDaBanca) &&
    ehLista(valor.jogadores, ehJogadorBlackjack, valor.lugares, valor.lugares) &&
    ehLista(valor.banca, ouNulo(ehCartaFrancesa), 0, CARTAS_NA_MAO_DE_21) &&
    umDe(['apostas', 'seguro', 'jogando', 'banca'] as const)(valor.fase) &&
    ouNulo(ehVezNoBlackjack)(valor.vez) &&
    ehQuantia(valor.rodada) &&
    ehQuantia(valor.rodadas) &&
    ehSaldo(valor.saldoDaBanca) &&
    ehQuantia(valor.noMonte) &&
    ehLista(valor.eventos, ehEventoBlackjack) &&
    ehQuantia(valor.lancesFeitos) &&
    ehFim(valor.fim)
  )
}

// ------------------------------------------------------------------ buraco

const CARTAS_DO_BURACO = 108
const CARTAS_NUM_JOGO = 14
/** Muito além da maior mão possível: 8 canastras de ás a ás não chegam lá. */
const PONTOS_DEMAIS = METAS[METAS.length - 1] * 10

const ehPontos = (valor: unknown): valor is number => ehInteiro(valor, -PONTOS_DEMAIS, PONTOS_DEMAIS)
const ehCartasDoBuraco = (valor: unknown): valor is string[] => ehLista(valor, ehCartaFrancesa, 0, CARTAS_DO_BURACO)
const ehJogoNaMesa = (valor: unknown): valor is string[] => ehLista(valor, ehCartaFrancesa, 3, CARTAS_NUM_JOGO)

function ehPar<T>(item: Guarda<T>): Guarda<[T, T]> {
  return (valor: unknown): valor is [T, T] => ehLista(valor, item, 2, 2)
}

function ehLanceBuraco(valor: unknown): valor is LanceBuraco {
  if (!ehRegistro(valor)) return false
  switch (valor.tipo) {
    case 'comprar':
    case 'continuar':
      return true
    case 'lixo':
      return (valor.jogo === undefined || ehQuantia(valor.jogo)) && (valor.com === undefined || ehLista(valor.com, ehCartaFrancesa, 2, 2))
    case 'baixar':
      return ehLista(valor.cartas, ehCartaFrancesa, 3, 3)
    case 'completar':
      return ehQuantia(valor.jogo) && ehCartaFrancesa(valor.carta)
    default:
      return valor.tipo === 'descartar' && ehCartaFrancesa(valor.carta)
  }
}

const ehEventoBuraco = (valor: unknown): valor is EventoBuraco =>
  ehRegistro(valor) &&
  ehQuantia(valor.n) &&
  umDe(['mao', 'comprou', 'lixo', 'baixou', 'completou', 'descartou', 'morto', 'mortoNoMonte', 'bateu', 'semCartas'] as const)(valor.tipo) &&
  ehLugar(valor.lugar) &&
  (valor.cartas === undefined || ehCartasDoBuraco(valor.cartas)) &&
  (valor.jogo === undefined || ehQuantia(valor.jogo)) &&
  (valor.quantas === undefined || ehQuantia(valor.quantas)) &&
  (valor.canastra === undefined || umDe(['limpa', 'suja'] as const)(valor.canastra))

const ehContaDaMao = (valor: unknown): valor is ContaDaMao =>
  ehRegistro(valor) && [valor.cartas, valor.canastras, valor.limpas, valor.sujas, valor.bateu, valor.naMao, valor.morto, valor.total].every(ehPontos)

const ehFimDaMaoDeBuraco = (valor: unknown): valor is FimDaMaoDeBuraco => ehRegistro(valor) && ouNulo(ehLugar)(valor.bateu) && ehPar(ehContaDaMao)(valor.contas)

function ehVisaoDoBuraco(valor: unknown): valor is VisaoBuraco {
  if (!ehRegistro(valor) || !umDe([2, 4] as const)(valor.lugares)) return false
  return (
    ouNulo(ehLugar)(valor.lugar) &&
    ehRegistro(valor.opcoes) &&
    Object.values(valor.opcoes).every(ehQuantia) &&
    ouNulo(ehCartasDoBuraco)(valor.minhaMao) &&
    ehCartasDoBuraco(valor.novas) &&
    ehLista(valor.quantidadeNaMao, ehQuantia, valor.lugares, valor.lugares) &&
    ehQuantia(valor.monte) &&
    ehQuantia(valor.noLixo) &&
    ehCartasDoBuraco(valor.lixo) &&
    ehInteiro(valor.mortos, 0, 2) &&
    ehPar(ehBooleano)(valor.pegouMorto) &&
    ehPar((jogos: unknown): jogos is string[][] => ehLista(jogos, ehJogoNaMesa))(valor.jogos) &&
    ehLugar(valor.quemDeu) &&
    ouNulo(ehLugar)(valor.vez) &&
    umDe(['comprar', 'jogar'] as const)(valor.fase) &&
    ouNulo(ehCartaFrancesa)(valor.naoDescarta) &&
    ehQuantia(valor.mao) &&
    ehPar(ehPontos)(valor.placar) &&
    ouNulo(ehFimDaMaoDeBuraco)(valor.fimDaMao) &&
    ehLista(valor.eventos, ehEventoBuraco) &&
    ehQuantia(valor.lancesFeitos) &&
    ehFim(valor.fim)
  )
}

/** As mãos que a ponte dá ao mestre que assiste ao Buraco; fora do formato, nenhuma. */
export function maosDoBuraco(maos: unknown, lugares: number): string[][] | undefined {
  return ehLista(maos, ehCartasDoBuraco, lugares, lugares) ? maos : undefined
}

// ------------------------------------------------------------------ pôquer

const CARTAS_NA_MAO_DE_POQUER = 2
const CARTAS_DA_MELHOR_MAO = 5

const ehNomeDaMao = umDe(NOMES_DAS_MAOS)
const ehMaoDePoquer = (valor: unknown): valor is string[] => ehLista(valor, ehCartaFrancesa, 0, CARTAS_NA_MAO_DE_POQUER)
const ehMelhorMao = (valor: unknown): valor is string[] => ehLista(valor, ehCartaFrancesa, 0, CARTAS_DA_MELHOR_MAO)
const ehLugares = (valor: unknown): valor is number[] => ehLista(valor, ehLugar, 0, LUGARES_MAX)

function ehLancePoquer(valor: unknown): valor is LancePoquer {
  if (!ehRegistro(valor) || !ehQuantia(valor.jogada)) return false
  if (valor.tipo === 'pagar') return ehFichas(valor.valor)
  if (valor.tipo === 'aumentar') return ehFichas(valor.para)
  return umDe(['desistir', 'passar', 'proxima', 'mostrar'] as const)(valor.tipo)
}

const ehTipoNoPoquer = umDe<EventoPoquer['tipo']>(['mao', 'cegas', 'cega', 'largou', 'passou', 'pagou', 'apostou', 'aumentou', 'devolveu', 'virou', 'abriu', 'ganhou', 'eliminado', 'tempo', 'saiu'])

const ehEventoPoquer = (valor: unknown): valor is EventoPoquer =>
  ehRegistro(valor) &&
  ehQuantia(valor.n) &&
  ehTipoNoPoquer(valor.tipo) &&
  ehLugar(valor.lugar) &&
  (valor.valor === undefined || ehQuantia(valor.valor)) &&
  (valor.tudo === undefined || valor.tudo === true) &&
  (valor.cartas === undefined || ehMelhorMao(valor.cartas)) &&
  (valor.nome === undefined || ehNomeDaMao(valor.nome))

const ehHistoricoPoquer = (valor: unknown): valor is HistoricoPoquer => ehRegistro(valor) && [valor.maos, valor.entrou, valor.aumentou, valor.largou].every(ehQuantia)
const ehNestaMao = (valor: unknown): valor is NestaMao => ehRegistro(valor) && ehBooleano(valor.entrou) && [valor.aumentos, valor.apostas, valor.pagou].every(ehQuantia)
const ehSituacaoPoquer = umDe<SituacaoPoquer>(['joga', 'largou', 'tudo', 'fora'])

const ehJogadorPoquer = (valor: unknown): valor is JogadorVisto =>
  ehRegistro(valor) &&
  ehFichas(valor.fichas) &&
  ehFichas(valor.naRua) &&
  ehSituacaoPoquer(valor.situacao) &&
  ehBooleano(valor.temCartas) &&
  ouNulo(ehMaoDePoquer)(valor.cartas) &&
  ouNulo(ehNomeDaMao)(valor.nomeDaMao) &&
  ehBooleano(valor.pronto) &&
  ouNulo((c: unknown): c is number => ehInteiro(c, 1, LUGARES_MAX))(valor.colocacao) &&
  ehHistoricoPoquer(valor.historico) &&
  ehNestaMao(valor.nestaMao)

const ehPote = (valor: unknown): valor is Pote => ehRegistro(valor) && ehFichas(valor.valor) && ehLugares(valor.lugares)
const ehPotePago = (valor: unknown): valor is PotePago =>
  ehRegistro(valor) && ehFichas(valor.valor) && ehLugares(valor.lugares) && ehLugares(valor.vencedores) && ouNulo(ehNomeDaMao)(valor.nome) && ouNulo(ehMelhorMao)(valor.cartas)

const ehMinhaForca = (valor: unknown): valor is NonNullable<VisaoPoquer['minhaForca']> => ehRegistro(valor) && ehNomeDaMao(valor.nome) && ehMelhorMao(valor.cartas)

function ehVisaoDoPoquer(valor: unknown): valor is VisaoPoquer {
  if (!ehRegistro(valor) || !ehInteiro(valor.lugares, LUGARES_DO_POQUER.min, LUGARES_DO_POQUER.max)) return false
  return (
    ehRegistro(valor.opcoes) &&
    Object.values(valor.opcoes).every(ehQuantia) &&
    ouNulo(ehLugar)(valor.meuLugar) &&
    ehMaoDePoquer(valor.minhaMao) &&
    ouNulo(ehMinhaForca)(valor.minhaForca) &&
    ehLista(valor.jogadores, ehJogadorPoquer, valor.lugares, valor.lugares) &&
    ehLista(valor.mesa, ehCartaFrancesa, 0, CARTAS_NA_MESA) &&
    umDe(['apostando', 'virando', 'fimDaMao'] as const)(valor.fase) &&
    ehLugar(valor.vezDe) &&
    ehQuantia(valor.jogada) &&
    ehLugar(valor.botao) &&
    ehQuantia(valor.mao) &&
    ehRegistro(valor.cegas) &&
    ehQuantia(valor.cegas.menor) &&
    ehQuantia(valor.cegas.maior) &&
    ehQuantia(valor.sobemEm) &&
    ehQuantia(valor.aposta) &&
    ehQuantia(valor.minimo) &&
    ehFichas(valor.pote) &&
    ehLista(valor.potes, ehPote, 0, LUGARES_MAX) &&
    ehLista(valor.pagos, ehPotePago, 0, LUGARES_MAX) &&
    ehLista(valor.eventos, ehEventoPoquer) &&
    ehFim(valor.fim)
  )
}

/** As mãos que a ponte dá ao mestre que assiste ao Pôquer; fora do formato, nenhuma. */
export function maosDoPoquer(maos: unknown, lugares: number): string[][] | undefined {
  return ehLista(maos, ehMaoDePoquer, lugares, lugares) ? maos : undefined
}

/** Visão e lances do fio → props tipadas do tabuleiro do `jogo`; `null` se algo não confere. */
export function propsDoTabuleiro(jogo: IdDoJogo, visao: unknown, lances: readonly unknown[] | undefined): TabuleiroNoFio | null {
  const lista = lances ?? []
  if (jogo === 'xadrez') return ehVisaoDoXadrez(visao) && ehLista(lista, ehLanceXadrez) ? { jogo, visao, lances: lista } : null
  if (jogo === 'damas') return ehVisaoDasDamas(visao) && ehLista(lista, ehLanceDamas) ? { jogo, visao, lances: lista } : null
  if (jogo === 'truco') return ehVisaoDoTruco(visao) && ehLista(lista, ehLanceTruco) ? { jogo, visao, lances: lista } : null
  if (jogo === 'blackjack') return ehVisaoDoBlackjack(visao) && ehLista(lista, ehLanceBlackjack) ? { jogo, visao, lances: lista } : null
  if (jogo === 'buraco') return ehVisaoDoBuraco(visao) && ehLista(lista, ehLanceBuraco) ? { jogo, visao, lances: lista } : null
  if (jogo === 'poquer') return ehVisaoDoPoquer(visao) && ehLista(lista, ehLancePoquer) ? { jogo, visao, lances: lista } : null
  if (jogo === 'uno') return ehVisaoDoUno(visao) && ehLista(lista, ehLanceUno) ? { jogo, visao, lances: lista } : null
  return ehVisaoDoDomino(visao) && ehLista(lista, ehLanceDomino) ? { jogo, visao, lances: lista } : null
}
