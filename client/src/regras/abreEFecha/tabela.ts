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
  /** Outras versões que contam como fechadas: a peça volta a elas ao fechar, se estava assim antes de abrir. */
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
}

/** Na jaula, a grade fica rente à beira: com 0,2 casa de folga, o clique para andar ainda acha o meio dela. */
const DENTRO_DA_JAULA = 0.46
const BEIRA_DA_JAULA = 0.5

/** Meia largura do vão do portão: duas casas de passagem, com a ficha no centro de cada uma. */
const VAO_DO_PORTAO = 0.78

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
    fixas: [
      { x0: -BEIRA_DA_JAULA, y0: -BEIRA_DA_JAULA, x1: BEIRA_DA_JAULA, y1: -DENTRO_DA_JAULA },
      { x0: -BEIRA_DA_JAULA, y0: -DENTRO_DA_JAULA, x1: -DENTRO_DA_JAULA, y1: BEIRA_DA_JAULA },
      { x0: DENTRO_DA_JAULA, y0: -DENTRO_DA_JAULA, x1: BEIRA_DA_JAULA, y1: BEIRA_DA_JAULA },
    ],
    folha: { x0: -DENTRO_DA_JAULA, y0: DENTRO_DA_JAULA, x1: DENTRO_DA_JAULA, y1: BEIRA_DA_JAULA },
    eixo: 'y',
    nome: 'a jaula',
    segundos: 1.1,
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
