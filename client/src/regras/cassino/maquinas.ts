/**
 * AS TRÊS MÁQUINAS DO CASSINO, no que o jogador pode saber: os símbolos, as linhas, quanto cada combinação paga e como se
 * aposta. É a tabela da frente da máquina, e a página dele importa só isto. O peso de cada símbolo nos rolos, o nível e a
 * vantagem da casa são do mestre e moram em `rolos.ts`, que a página nunca importa.
 */

export const MAQUINAS_DO_CASSINO = ['antigo', 'moderno', 'pirata'] as const
export type MaquinaDoCassino = (typeof MAQUINAS_DO_CASSINO)[number]

/**
 * O que um objeto do cassino faz: uma das máquinas, o painel de keno (`keno/cartela.ts`), o globo de bingo
 * (`bingo/cartela.ts`), o pachinko (`pachinko/maquina.ts`), ou o balcão, onde se compra e se troca ficha.
 */
export const PECAS_DO_CASSINO = [...MAQUINAS_DO_CASSINO, 'keno', 'bingo', 'pachinko', 'balcao'] as const
export type PecaDoCassino = (typeof PECAS_DO_CASSINO)[number]

/** É uma máquina de rolos, e não o keno, o bingo, o pachinko nem o balcão. */
export const ehMaquina = (peca: PecaDoCassino): peca is MaquinaDoCassino => MAQUINAS_DO_CASSINO.some((maquina) => maquina === peca)

export type SimboloDoCassino =
  | 'cereja' | 'limao' | 'sino' | 'ferradura' | 'bar' | 'sete' | 'diamante' | 'estrela'
  | 'moeda' | 'garrafa' | 'ancora' | 'papagaio' | 'bussola' | 'caveira' | 'mapa' | 'bau'

export const NOME_DO_SIMBOLO: Readonly<Record<SimboloDoCassino, string>> = {
  cereja: 'Cereja', limao: 'Limão', sino: 'Sino', ferradura: 'Ferradura', bar: 'BAR', sete: 'Sete', diamante: 'Diamante', estrela: 'Estrela',
  moeda: 'Moeda', garrafa: 'Garrafa', ancora: 'Âncora', papagaio: 'Papagaio', bussola: 'Bússola', caveira: 'Caveira', mapa: 'Mapa', bau: 'Baú',
}

/** Quantos símbolos de cada rolo aparecem no vidro. */
export const ALTURA_DA_JANELA = 3
const MEIO = 1

export interface FrenteDaMaquina {
  nome: string
  rolos: number
  /** A altura (0 em cima, 2 embaixo) de cada linha em cada rolo. A primeira é sempre a do meio, a do prêmio grande. */
  linhas: readonly (readonly number[])[]
  /** Quantas linhas ela pode ligar. Uma opção só: a máquina decide. */
  opcoesDeLinhas: readonly number[]
  /** A aposta é por linha ligada (moderno) ou pelo giro inteiro. */
  porLinha: boolean
  /** Quantas vezes a aposta paga cada quantidade de símbolos iguais, contados da esquerda. */
  paga: Readonly<Partial<Record<SimboloDoCassino, Readonly<Record<number, number>>>>>
  /** O símbolo que, em todos os rolos da linha do meio, dá o prêmio grande. */
  grande: SimboloDoCassino
  /** Vale por qualquer outro, menos pelo do prêmio grande. */
  curinga?: SimboloDoCassino
}

/** O prêmio grande paga isto vezes a aposta, e leva junto o que as apostas da mesa juntaram. */
export const GRANDE_VEZES = 400

/** Do pirata: 3 rolos com o mapa dão giros grátis que pagam em dobro; 3 com o baú abrem o tesouro. */
export const GIROS_GRATIS = 5
export const GRATIS_PAGA = 2
export const ROLOS_PARA_ABRIR = 3
/** O que o baú pode ter, em vezes a aposta, do mais comum ao mais raro. */
export const TESOUROS = [10, 20, 40, 100] as const

export const FRENTE_DA_MAQUINA: Readonly<Record<MaquinaDoCassino, FrenteDaMaquina>> = {
  antigo: {
    nome: 'Caça-níquel antigo',
    rolos: 3,
    linhas: [[MEIO, MEIO, MEIO]],
    opcoesDeLinhas: [1],
    porLinha: false,
    paga: {
      cereja: { 1: 1, 2: 2, 3: 8 },
      limao: { 3: 12 },
      sino: { 3: 25 },
      ferradura: { 3: 50 },
      bar: { 3: 120 },
      sete: { 3: GRANDE_VEZES },
    },
    grande: 'sete',
  },
  moderno: {
    nome: 'Caça-níquel moderno',
    rolos: 5,
    linhas: [
      [1, 1, 1, 1, 1], [0, 0, 0, 0, 0], [2, 2, 2, 2, 2], [0, 1, 2, 1, 0], [2, 1, 0, 1, 2],
      [0, 0, 1, 2, 2], [2, 2, 1, 0, 0], [1, 0, 0, 0, 1], [1, 2, 2, 2, 1],
    ],
    opcoesDeLinhas: [1, 3, 5, 9],
    porLinha: true,
    paga: {
      cereja: { 2: 2, 3: 5, 4: 20, 5: 60 },
      limao: { 3: 6, 4: 30, 5: 80 },
      sino: { 3: 10, 4: 40, 5: 120 },
      bar: { 3: 20, 4: 80, 5: 200 },
      diamante: { 3: 40, 4: 150, 5: 400 },
      sete: { 3: 5, 4: 25, 5: GRANDE_VEZES },
    },
    grande: 'sete',
    curinga: 'estrela',
  },
  pirata: {
    nome: 'Tesouro do Pirata',
    rolos: 5,
    linhas: [[1, 1, 1, 1, 1], [0, 0, 0, 0, 0], [2, 2, 2, 2, 2], [0, 1, 2, 1, 0], [2, 1, 0, 1, 2]],
    opcoesDeLinhas: [5],
    porLinha: false,
    paga: {
      moeda: { 3: 1, 4: 4, 5: 12 },
      garrafa: { 3: 2, 4: 6, 5: 20 },
      ancora: { 3: 2, 4: 10, 5: 40 },
      papagaio: { 3: 4, 4: 16, 5: 60 },
      bussola: { 3: 6, 4: 30, 5: 120 },
      caveira: { 3: 2, 4: 12, 5: 150 },
    },
    grande: 'caveira',
  },
}

/** Um rolo de cima para baixo, no vidro. */
export type RoloNoVidro = readonly SimboloDoCassino[]

export interface GanhoNaLinha {
  linha: number
  simbolo: SimboloDoCassino
  quantos: number
  /** Em fichas. */
  valor: number
  grande?: true
}

/** Um giro dos rolos, já parado. */
export interface Rodada {
  janela: readonly RoloNoVidro[]
  ganhos: readonly GanhoNaLinha[]
  /** Em fichas: a soma das linhas, já dobrada no giro grátis. */
  premio: number
  gratis?: true
}

/** Uma puxada inteira, decidida pelo mestre antes de o primeiro rolo parar. */
export interface Giro {
  /** A puxada e, no pirata, os giros grátis que ela deu. */
  rodadas: readonly Rodada[]
  /** O baú que se abriu: quantas vezes a aposta, e as fichas. */
  tesouro?: { vezes: number; valor: number }
  /** O prêmio grande saiu: quantas fichas vieram do que a mesa juntou. */
  grande?: { doPote: number }
  /** Tudo o que esta puxada pagou, em fichas. */
  premio: number
}

export interface Aposta {
  /** Fichas por linha (moderno) ou pelo giro. */
  valor: number
  linhas: number
}

export function custoDaAposta(maquina: MaquinaDoCassino, { valor, linhas }: Aposta): number {
  return FRENTE_DA_MAQUINA[maquina].porLinha ? valor * linhas : valor
}

/** O que uma linha paga, da esquerda para a direita, em vezes a aposta. `null` = nada. */
export function pagaNaLinha(maquina: MaquinaDoCassino, simbolos: readonly SimboloDoCassino[]): { simbolo: SimboloDoCassino; quantos: number; vezes: number } | null {
  const { paga, curinga, grande } = FRENTE_DA_MAQUINA[maquina]
  const primeiro = simbolos.find((simbolo) => simbolo !== curinga)
  // Só curingas: valem pelo que paga mais, fora o do prêmio grande.
  const alvo = primeiro ?? 'diamante'
  let quantos = 0
  while (quantos < simbolos.length && (simbolos[quantos] === alvo || (simbolos[quantos] === curinga && alvo !== grande))) quantos++
  const vezes = paga[alvo]?.[quantos] ?? 0
  // Curingas na frente podem valer mais sozinhos do que com o símbolo seguinte.
  const curingas = curinga === undefined ? 0 : contaDaEsquerda(simbolos, curinga)
  const soCuringas = curingas === 0 ? 0 : (paga.diamante?.[curingas] ?? 0)
  if (soCuringas > vezes) return { simbolo: 'diamante', quantos: curingas, vezes: soCuringas }
  return vezes === 0 ? null : { simbolo: alvo, quantos, vezes }
}

function contaDaEsquerda(simbolos: readonly SimboloDoCassino[], qual: SimboloDoCassino): number {
  let quantos = 0
  while (simbolos[quantos] === qual) quantos++
  return quantos
}

export type TamanhoDaFesta = 'nada' | 'devolveu' | 'pequeno' | 'bom' | 'otimo' | 'grande'

/** A festa tem o tamanho do prêmio. Receber de volta o que apostou, ou menos, não é ganhar: não há festa. */
export function tamanhoDaFesta(premio: number, custo: number, grande: boolean): TamanhoDaFesta {
  if (grande) return 'grande'
  if (premio <= 0) return 'nada'
  if (premio <= custo) return 'devolveu'
  if (premio < custo * 10) return 'pequeno'
  return premio < custo * 40 ? 'bom' : 'otimo'
}
