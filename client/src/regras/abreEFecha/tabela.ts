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

export interface PecaQueAbre {
  /** As versões (`lib/mobilia/versoes.ts`) de cada estado. */
  readonly aberta: string
  readonly fechada: string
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
}

/** Na jaula, a grade fica rente à beira: com 0,2 casa de folga, o clique para andar ainda acha o meio dela. */
const DENTRO_DA_JAULA = 0.46
const BEIRA_DA_JAULA = 0.5

/** A jaula e a gaiola, de uma casa: três lados de barras e a porta no sul. */
const LADOS_DA_JAULA: readonly RetanguloDaPlanta[] = [
  { x0: -BEIRA_DA_JAULA, y0: -BEIRA_DA_JAULA, x1: BEIRA_DA_JAULA, y1: -DENTRO_DA_JAULA },
  { x0: -BEIRA_DA_JAULA, y0: -DENTRO_DA_JAULA, x1: -DENTRO_DA_JAULA, y1: BEIRA_DA_JAULA },
  { x0: DENTRO_DA_JAULA, y0: -DENTRO_DA_JAULA, x1: BEIRA_DA_JAULA, y1: BEIRA_DA_JAULA },
]
const PORTA_DA_JAULA: RetanguloDaPlanta = { x0: -DENTRO_DA_JAULA, y0: DENTRO_DA_JAULA, x1: DENTRO_DA_JAULA, y1: BEIRA_DA_JAULA }

/** Meia largura do vão do portão: duas casas de passagem, com a ficha no centro de cada uma. */
const VAO_DO_PORTAO = 0.78
/**
 * Meia largura do vão da cela. A porta desenhada é mais estreita (0,36 casa de cada lado do meio), mas o meio dela cai entre duas
 * casas: com o vão do desenho, a ficha no centro da casa não passaria por porta nenhuma.
 */
const VAO_DA_CELA = 0.75
/** A parede da cela, rente à beira das duas casas: do lado de dentro ainda cabe o clique para andar. */
const DENTRO_DA_CELA = 0.88
const BEIRA_DA_CELA = 0.94
/** O portão de jaula fecha o lado norte da casa dele: a faixa da folha e a meia largura do vão, entre os postes. */
const NORTE_DO_PORTAO_DE_JAULA = { y0: -0.47, y1: -0.38 } as const
const VAO_DO_PORTAO_DE_JAULA = 0.38
/** A grade de corredor: as travessas na linha da peça, e os batentes chumbados nas duas pontas. */
const VAO_DA_GRADE = 0.9
const MEIA_GRADE = 0.1
const MEIO_BATENTE = 0.125

const PECAS: Partial<Record<TipoMobilia, PecaQueAbre>> = {
  portaoComGradeLevadica: {
    aberta: 'aberta',
    fechada: 'fechada',
    largura: 4,
    altura: 2,
    fixas: [
      { x0: -1.96, y0: -0.94, x1: -VAO_DO_PORTAO, y1: 0.94 },
      { x0: VAO_DO_PORTAO, y0: -0.94, x1: 1.96, y1: 0.94 },
    ],
    folha: { x0: -VAO_DO_PORTAO, y0: -0.62, x1: VAO_DO_PORTAO, y1: 0.3 },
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
      { x0: -BEIRA_DA_CELA, y0: -BEIRA_DA_CELA, x1: BEIRA_DA_CELA, y1: -DENTRO_DA_CELA },
      { x0: -BEIRA_DA_CELA, y0: -DENTRO_DA_CELA, x1: -DENTRO_DA_CELA, y1: BEIRA_DA_CELA },
      { x0: DENTRO_DA_CELA, y0: -DENTRO_DA_CELA, x1: BEIRA_DA_CELA, y1: BEIRA_DA_CELA },
      { x0: -DENTRO_DA_CELA, y0: DENTRO_DA_CELA, x1: -VAO_DA_CELA, y1: BEIRA_DA_CELA },
      { x0: VAO_DA_CELA, y0: DENTRO_DA_CELA, x1: DENTRO_DA_CELA, y1: BEIRA_DA_CELA },
    ],
    folha: { x0: -VAO_DA_CELA, y0: DENTRO_DA_CELA, x1: VAO_DA_CELA, y1: BEIRA_DA_CELA },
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
      { x0: -0.5, ...NORTE_DO_PORTAO_DE_JAULA, x1: -VAO_DO_PORTAO_DE_JAULA },
      { x0: VAO_DO_PORTAO_DE_JAULA, ...NORTE_DO_PORTAO_DE_JAULA, x1: 0.5 },
    ],
    folha: { x0: -VAO_DO_PORTAO_DE_JAULA, ...NORTE_DO_PORTAO_DE_JAULA, x1: VAO_DO_PORTAO_DE_JAULA },
    eixo: 'y',
    nome: 'a grade',
    segundos: 1.1,
  },
  gradeDeCorredor: {
    aberta: 'aberta',
    fechada: 'inteira',
    quebradas: ['arrombada'],
    largura: 2,
    altura: 0.25,
    fixas: [
      { x0: -1, y0: -MEIO_BATENTE, x1: -VAO_DA_GRADE, y1: MEIO_BATENTE },
      { x0: VAO_DA_GRADE, y0: -MEIO_BATENTE, x1: 1, y1: MEIO_BATENTE },
    ],
    folha: { x0: -VAO_DA_GRADE, y0: -MEIA_GRADE, x1: VAO_DA_GRADE, y1: MEIA_GRADE },
    eixo: 'y',
    nome: 'a grade',
    segundos: 1.8,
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
