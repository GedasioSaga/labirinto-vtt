/**
 * AS PEÇAS QUE ABREM E FECHAM (ideia 8, 26/12/2026): de cada tipo, qual versão é a aberta e qual é a fechada, e o que dela barra o
 * passo. As medidas são em casas da planta do tipo, a partir do centro, com o y para o sul; a peça esticada estica tudo junto.
 * Peça nova entra com uma linha aqui, com as duas versões desenhadas.
 */
import type { TipoMobilia } from '../../types/map'
import { GRADES_QUE_ABREM } from './chave'

export interface RetanguloDaPlanta {
  readonly x0: number
  readonly y0: number
  readonly x1: number
  readonly y1: number
}

/** As duas versões (`lib/mobilia/versoes.ts`) de um feitio: a que deixa passar e a que barra. */
export interface ParDeVersoes {
  readonly aberta: string
  readonly fechada: string
}

/** Como a tela fala da peça que não se diz "aberta" nem "fechada": a cancela se ergue, a ponte se baixa, o portão é "aberto". */
interface PalavrasDaPeca {
  readonly aberta: string
  readonly fechada: string
  readonly abrir: string
  readonly fechar: string
  readonly abriu: string
  readonly fechou: string
  /** O que ela faz sozinha, na frase da lista "Ao acionar": "Quando o peso sai: ergue." */
  readonly abre: string
  readonly fecha: string
}

export interface PecaQueAbre extends ParDeVersoes {
  /** Os feitios da mesma peça, com o nome na tela; o 1º é o par de cima. Ausente = um só. */
  readonly modelos?: readonly (ParDeVersoes & { readonly nome: string })[]
  /** Ausente = Aberta, Fechada, abrir, fechar. */
  readonly palavras?: PalavrasDaPeca
  /** O desenho corre pelo lado maior da pegada: a peça em pé é a deitada com um quarto de volta. */
  readonly peloLadoMaior?: true
  /** Leve: mexer nela não levanta poeira nem se ouve de longe (`regras/ecoDoMecanismo.ts`). */
  readonly leve?: true
  /** Não fecha com gente em cima: espera esvaziar (`trocar.ts`), a menos que o mestre mande. */
  readonly naoFechaComGente?: true
  /** Outras versões que contam como fechadas, com alguém ou algo dentro. Aberta, a peça fica vazia, e ao fechar volta sempre à `fechada`. */
  readonly outrasFechadas?: readonly string[]
  /** Versões arrombadas: contam como abertas e não fecham. */
  readonly quebradas?: readonly string[]
  /** A planta do tipo, em casas. */
  readonly largura: number
  readonly altura: number
  /** O que barra sempre. */
  readonly fixas: readonly RetanguloDaPlanta[]
  /** O que barra só fechado: é daqui que sai quem está embaixo. */
  readonly folha: RetanguloDaPlanta
  /** O lado por onde se passa: é por ele que se empurra. */
  readonly eixo: 'x' | 'y'
  /** Como a tela a chama: "a grade", "a jaula". */
  readonly nome: string
  /** O tempo de abrir de fábrica, em segundos. */
  readonly segundos: number
  /** Prende numa casa só, com barras em cima: elas se desenham por cima da ficha de dentro (`quemEstaDentro.ts`). */
  readonly barrasPorCima?: true
  /** Quanto a porta aberta passa da pegada, em lados da peça: a sombra dela no chão vai até lá. */
  readonly portaPassa?: number
  /** De pedra cheia, sem fresta: o que barra também tapa a visão, como a parede (`lib/obstaculosDeObjeto.ts`). Ausente = de barras, vê-se através. */
  readonly macica?: true
}

/**
 * MEIA LARGURA DO VÃO, na peça de uma e na de duas casas de passagem. É maior que a da porta desenhada, porque quem anda sozinho guarda
 * distância da parede: o clique da jogadora, 0,2 casa, em pontos a 0,25 casa do meio de cada casa (`lib/knownPath.ts`); o NPC, 0,4
 * casa, pelo meio das casas (`lib/caminhamento/malha.ts`). Com menos de 0,45 e de 0,9, a passagem aberta daria "sem caminho".
 */
const VAO_DE_UMA_CASA = 0.46
const VAO_DE_DUAS_CASAS = 0.92
/** Entre os dois maciços do portão de engrenagem passam três fichas lado a lado (`MEIA_FOLHA`, em `frostpunk/portao.ts`). */
const VAO_DA_ENGRENAGEM = 1.5
const VAO_DO_PORTAO_DO_MAR = 2

/** A jaula e a gaiola, de uma casa: três lados de barras rentes à beira, e a porta no sul. */
const BEIRA_DA_JAULA = 0.5
const LADOS_DA_JAULA: readonly RetanguloDaPlanta[] = [
  { x0: -BEIRA_DA_JAULA, y0: -BEIRA_DA_JAULA, x1: BEIRA_DA_JAULA, y1: -VAO_DE_UMA_CASA },
  { x0: -BEIRA_DA_JAULA, y0: -VAO_DE_UMA_CASA, x1: -VAO_DE_UMA_CASA, y1: BEIRA_DA_JAULA },
  { x0: VAO_DE_UMA_CASA, y0: -VAO_DE_UMA_CASA, x1: BEIRA_DA_JAULA, y1: BEIRA_DA_JAULA },
]
const PORTA_DA_JAULA: RetanguloDaPlanta = { x0: -VAO_DE_UMA_CASA, y0: VAO_DE_UMA_CASA, x1: VAO_DE_UMA_CASA, y1: BEIRA_DA_JAULA }

/** A beira de fora da cela. O meio da porta dela cai entre duas casas: a frente inteira é o vão, para a ficha no centro de cada uma passar. */
const BEIRA_DA_CELA = 0.98
/** A porta de correr da cela moderna: uma casa inteira, na metade direita da frente. */
const PORTA_DE_CORRER = { x0: 0.04, x1: 0.96 } as const
/** O portão de jaula fecha o lado norte da casa dele, rente à parede: mais para dentro, o NPC que só passa ao longo dele empacaria. */
const NORTE_DO_PORTAO_DE_JAULA = { y0: -0.5, y1: -0.42 } as const
/** O portão de rocha: a rocha maciça é a metade esquerda, e a laje fecha a direita, onde o vão é de uma casa. */
const LAJE_DO_PORTAO = { x0: 0.04, x1: 0.96 } as const
/** A grade de corredor: as travessas na linha da peça, e os batentes chumbados nas duas pontas. */
const MEIA_GRADE = 0.1
const MEIO_BATENTE = 0.125
/** A cancela, na régua do desenho dela (`cancelaListrada.ts`): o braço começa depois do poste, que fica a meia casa da ponta. */
const DEPOIS_DO_POSTE = -0.85
/** A ponte levadiça: a pegada toda, um fio para dentro, para não encostar no Chão da margem. */
const MEIA_PONTE = { x: 1.48, y: 0.98 } as const

const PECAS: Partial<Record<TipoMobilia, PecaQueAbre>> = {
  portaoComGradeLevadica: {
    aberta: 'aberta',
    fechada: 'fechada',
    largura: 4,
    altura: 2,
    fixas: [
      { x0: -1.96, y0: -0.94, x1: -VAO_DE_DUAS_CASAS, y1: 0.94 },
      { x0: VAO_DE_DUAS_CASAS, y0: -0.94, x1: 1.96, y1: 0.94 },
    ],
    folha: { x0: -VAO_DE_DUAS_CASAS, y0: -0.62, x1: VAO_DE_DUAS_CASAS, y1: 0.3 },
    eixo: 'y',
    nome: 'a grade',
    segundos: 2.4,
  },
  jaulaDeChao: {
    aberta: 'aberta',
    fechada: 'fechadaVazia',
    outrasFechadas: ['fechada'],
    largura: 1,
    altura: 1,
    fixas: LADOS_DA_JAULA,
    folha: PORTA_DA_JAULA,
    eixo: 'y',
    nome: 'a jaula',
    segundos: 1.1,
    barrasPorCima: true,
    portaPassa: 1,
  },
  gaiolaSuspensa: {
    aberta: 'abertaVazia',
    fechada: 'fechada',
    outrasFechadas: ['comOssos'],
    largura: 1,
    altura: 1,
    fixas: LADOS_DA_JAULA,
    folha: PORTA_DA_JAULA,
    eixo: 'y',
    nome: 'a gaiola',
    segundos: 1.1,
    barrasPorCima: true,
  },
  celaComGrade: {
    aberta: 'aberta',
    fechada: 'fechada',
    quebradas: ['arrombada'],
    largura: 2,
    altura: 2,
    fixas: [
      { x0: -BEIRA_DA_CELA, y0: -BEIRA_DA_CELA, x1: BEIRA_DA_CELA, y1: -VAO_DE_DUAS_CASAS },
      { x0: -BEIRA_DA_CELA, y0: -VAO_DE_DUAS_CASAS, x1: -VAO_DE_DUAS_CASAS, y1: BEIRA_DA_CELA },
      { x0: VAO_DE_DUAS_CASAS, y0: -VAO_DE_DUAS_CASAS, x1: BEIRA_DA_CELA, y1: BEIRA_DA_CELA },
    ],
    folha: { x0: -VAO_DE_DUAS_CASAS, y0: VAO_DE_DUAS_CASAS, x1: VAO_DE_DUAS_CASAS, y1: BEIRA_DA_CELA },
    eixo: 'y',
    nome: 'a cela',
    segundos: 1.4,
  },
  celaModerna: {
    aberta: 'aberta',
    fechada: 'fechada',
    largura: 2,
    altura: 2,
    // A porta de correr é a metade direita da frente: a outra metade é grade parada, e é atrás dela que a porta aberta fica.
    fixas: [
      { x0: -BEIRA_DA_CELA, y0: -BEIRA_DA_CELA, x1: BEIRA_DA_CELA, y1: -VAO_DE_DUAS_CASAS },
      { x0: -BEIRA_DA_CELA, y0: -VAO_DE_DUAS_CASAS, x1: -VAO_DE_DUAS_CASAS, y1: BEIRA_DA_CELA },
      { x0: PORTA_DE_CORRER.x1, y0: -VAO_DE_DUAS_CASAS, x1: BEIRA_DA_CELA, y1: BEIRA_DA_CELA },
      { x0: -VAO_DE_DUAS_CASAS, y0: VAO_DE_DUAS_CASAS, x1: PORTA_DE_CORRER.x0, y1: BEIRA_DA_CELA },
    ],
    folha: { ...PORTA_DE_CORRER, y0: VAO_DE_DUAS_CASAS, y1: BEIRA_DA_CELA },
    eixo: 'y',
    nome: 'a cela',
    segundos: 1.4,
  },
  portaoDeJaula: {
    aberta: 'aberto',
    fechada: 'fechado',
    largura: 1,
    altura: 1,
    fixas: [
      { x0: -0.5, ...NORTE_DO_PORTAO_DE_JAULA, x1: -VAO_DE_UMA_CASA },
      { x0: VAO_DE_UMA_CASA, ...NORTE_DO_PORTAO_DE_JAULA, x1: 0.5 },
    ],
    folha: { x0: -VAO_DE_UMA_CASA, ...NORTE_DO_PORTAO_DE_JAULA, x1: VAO_DE_UMA_CASA },
    eixo: 'y',
    nome: 'a grade',
    segundos: 1.1,
  },
  portaoDeRocha: {
    aberta: 'aberto',
    fechada: 'fechado',
    largura: 2,
    altura: 0.8,
    // Aberta, a laje corre para a frente da rocha: o que ela ocupa ali já barrava. A rocha vai até a beira da pegada, onde a parede acaba:
    // uma fresta de um fio deixaria ver a sala de trás.
    fixas: [
      { x0: -1, y0: -0.36, x1: LAJE_DO_PORTAO.x0, y1: 0.36 },
      { x0: LAJE_DO_PORTAO.x1, y0: -0.36, x1: 1, y1: 0.36 },
    ],
    folha: { ...LAJE_DO_PORTAO, y0: 0.05, y1: 0.32 },
    eixo: 'y',
    macica: true,
    palavras: { aberta: 'Aberto', fechada: 'Fechado', abrir: 'Abrir', fechar: 'Fechar', abriu: 'abriu', fechou: 'fechou', abre: 'abre', fecha: 'fecha' },
    nome: 'o portão',
    segundos: 2.6,
  },
  portaoDaBase: {
    aberta: 'aberto',
    fechada: 'fechado',
    quebradas: ['arrombado'],
    largura: 4,
    altura: 1.4,
    // Aberta, a folha some dentro do muro da esquerda. Os dois pilares vão até a beira da pegada, onde o muro acaba.
    fixas: [
      { x0: -2, y0: -0.6, x1: -VAO_DE_DUAS_CASAS, y1: 0.36 },
      { x0: VAO_DE_DUAS_CASAS, y0: -0.6, x1: 2, y1: 0.36 },
    ],
    folha: { x0: -VAO_DE_DUAS_CASAS, x1: VAO_DE_DUAS_CASAS, y0: 0.41, y1: 0.66 },
    eixo: 'y',
    macica: true,
    palavras: { aberta: 'Aberto', fechada: 'Fechado', abrir: 'Abrir', fechar: 'Fechar', abriu: 'abriu', fechou: 'fechou', abre: 'abre', fecha: 'fecha' },
    nome: 'o portão',
    segundos: 3,
  },
  portaoDeEngrenagem: {
    aberta: 'aberto',
    fechada: 'fechado',
    outrasFechadas: ['congelado'],
    quebradas: ['arrombado'],
    largura: 6,
    altura: 2.4,
    // Os dois maciços vão até a beira da pegada, onde a muralha acaba; aberta, a folha some dentro do da esquerda.
    fixas: [
      { x0: -3, y0: -1.1, x1: -VAO_DA_ENGRENAGEM, y1: 1.1 },
      { x0: VAO_DA_ENGRENAGEM, y0: -1.1, x1: 3, y1: 1.1 },
    ],
    folha: { x0: -VAO_DA_ENGRENAGEM, x1: VAO_DA_ENGRENAGEM, y0: -0.25, y1: 0.25 },
    eixo: 'y',
    macica: true,
    palavras: { aberta: 'Aberto', fechada: 'Fechado', abrir: 'Abrir', fechar: 'Fechar', abriu: 'abriu', fechou: 'fechou', abre: 'abre', fecha: 'fecha' },
    nome: 'o portão',
    segundos: 3.4,
  },
  // O portão do mar da Marinha (31/12/2026): entre os dois pilares passa barco. As duas folhas giram para fora, e a troca é na hora.
  portaoDoMar: {
    aberta: 'aberto',
    fechada: 'fechado',
    quebradas: ['arrombado'],
    largura: 6,
    altura: 2.4,
    fixas: [
      { x0: -3, y0: -1, x1: -VAO_DO_PORTAO_DO_MAR, y1: 1 },
      { x0: VAO_DO_PORTAO_DO_MAR, y0: -1, x1: 3, y1: 1 },
    ],
    folha: { x0: -VAO_DO_PORTAO_DO_MAR, x1: VAO_DO_PORTAO_DO_MAR, y0: -0.4, y1: -0.1 },
    eixo: 'y',
    macica: true,
    palavras: { aberta: 'Aberto', fechada: 'Fechado', abrir: 'Abrir', fechar: 'Fechar', abriu: 'abriu', fechou: 'fechou', abre: 'abre', fecha: 'fecha' },
    nome: 'o portão do mar',
    segundos: 4,
  },
  gradeDeCorredor: {
    aberta: 'aberta',
    fechada: 'inteira',
    quebradas: ['arrombada'],
    largura: 2,
    altura: 0.25,
    fixas: [
      { x0: -1, y0: -MEIO_BATENTE, x1: -VAO_DE_DUAS_CASAS, y1: MEIO_BATENTE },
      { x0: VAO_DE_DUAS_CASAS, y0: -MEIO_BATENTE, x1: 1, y1: MEIO_BATENTE },
    ],
    folha: { x0: -VAO_DE_DUAS_CASAS, y0: -MEIA_GRADE, x1: VAO_DE_DUAS_CASAS, y1: MEIA_GRADE },
    eixo: 'y',
    nome: 'a grade',
    segundos: 1.8,
  },
  cancelaListrada: {
    aberta: 'erguida',
    fechada: 'abaixada',
    modelos: [
      { nome: 'De rua', aberta: 'erguida', fechada: 'abaixada' },
      { nome: 'De trem', aberta: 'deTremErguida', fechada: 'deTrem' },
    ],
    palavras: { aberta: 'Erguida', fechada: 'Abaixada', abrir: 'Erguer', fechar: 'Abaixar', abriu: 'ergueu', fechou: 'abaixou', abre: 'ergue', fecha: 'abaixa' },
    peloLadoMaior: true,
    leve: true,
    largura: 3,
    altura: 0.5,
    fixas: [{ x0: -1.5, y0: -0.15, x1: DEPOIS_DO_POSTE, y1: 0.15 }],
    folha: { x0: DEPOIS_DO_POSTE, y0: -0.1, x1: 1.5, y1: 0.1 },
    eixo: 'y',
    nome: 'a cancela',
    segundos: 1.6,
  },
  // Baixada, é chão; erguida, a pegada dela é o fosso aberto, e barra inteira.
  ponteLevadica: {
    aberta: 'baixada',
    fechada: 'erguida',
    palavras: { aberta: 'Baixada', fechada: 'Erguida', abrir: 'Baixar', fechar: 'Erguer', abriu: 'baixou', fechou: 'ergueu', abre: 'baixa', fecha: 'ergue' },
    peloLadoMaior: true,
    naoFechaComGente: true,
    largura: 3,
    altura: 2,
    fixas: [],
    folha: { x0: -MEIA_PONTE.x, y0: -MEIA_PONTE.y, x1: MEIA_PONTE.x, y1: MEIA_PONTE.y },
    eixo: 'x',
    nome: 'a ponte',
    segundos: 3,
  },
}

/** A linha do tipo, ou `undefined` para o objeto que não abre e, com a chave desligada (`chave.ts`), para todos. */
export function pecaQueAbre(tipo: TipoMobilia | undefined): PecaQueAbre | undefined {
  return tipo === undefined || !GRADES_QUE_ABREM ? undefined : PECAS[tipo]
}

export const TIPOS_QUE_ABREM = Object.keys(PECAS) as readonly TipoMobilia[]

export const SEGUNDOS_DA_PASSAGEM = { minimo: 0.5, maximo: 6 } as const
export const DANO_DA_PASSAGEM = { minimo: 0, maximo: 200, padrao: 5 } as const
export const LETRAS_DA_CHAVE = 60
