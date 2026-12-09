import { casaParaIndice } from '../../lib/jogosDeMesa/coordenadas'
import type { IdDoJogo, LanceDamas, LanceDomino, LanceXadrez, PecaDamas, PecaDomino, PecaXadrez, Resultado } from '../../lib/jogosDeMesa/index'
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

const CASAS = 64
const MAIOR_PONTO = 6
const PECAS_NO_DOMINO = 28
const LUGARES_MAX = 4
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
    (valor.pontos === undefined || ehLista(valor.pontos, (p): p is number => ehInteiro(p, 0, Number.MAX_SAFE_INTEGER), 0, LUGARES_MAX))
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
  if (!ehRegistro(valor) || !ehInteiro(valor.lugares, 2, LUGARES_MAX)) return false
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

/** Visão e lances do fio → props tipadas do tabuleiro do `jogo`; `null` se algo não confere. */
export function propsDoTabuleiro(jogo: IdDoJogo, visao: unknown, lances: readonly unknown[] | undefined): TabuleiroNoFio | null {
  const lista = lances ?? []
  if (jogo === 'xadrez') return ehVisaoDoXadrez(visao) && ehLista(lista, ehLanceXadrez) ? { jogo, visao, lances: lista } : null
  if (jogo === 'damas') return ehVisaoDasDamas(visao) && ehLista(lista, ehLanceDamas) ? { jogo, visao, lances: lista } : null
  return ehVisaoDoDomino(visao) && ehLista(lista, ehLanceDomino) ? { jogo, visao, lances: lista } : null
}
