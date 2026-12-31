/** AS PARTES DE UM MONUMENTO: o que `obras.ts` devolve e o que cada `obras*.ts` usa para montar o seu. */
import type { TipoDoMonumento } from '../../../types/mapa/imperio'
import type { EscolhasCompletas, NomeDaTinta, TintasDoEstilo } from './estilos'

export type Cor = number[]

export type TopoDoCorpo =
  | 'telha' | 'curva' | 'terraco' | 'plano' | 'cupula' | 'abobada' | 'iwan' | 'coluna' | 'escada' | 'oval' | 'pista' | 'lona' | 'pergola' | 'monte' | 'bandeira' | 'aqueduto'

/** O que muda de um corpo para outro. */
export interface FeitioDoCorpo {
  readonly aguas?: number
  readonly cumeeira?: Cor
  readonly sombra?: number
  readonly gomos?: number
  readonly anel?: Cor
  readonly areia?: Cor
  readonly listra?: Cor
  readonly ameias?: boolean
  readonly sobe?: number
  readonly telhado?: Cor
  readonly coberta?: boolean
  readonly muro?: number
  readonly detalhe?: Cor
  /** Quanto um pedaço da obra caiu, de 0 a 1. */
  readonly cai?: number
}

export interface CorpoDoMonumento extends FeitioDoCorpo {
  /** 0 = retângulo, 1 = oval, 2 = oito lados, 3 = pista. */
  readonly f: number
  readonly x: number
  readonly y: number
  readonly giro: number
  readonly w: number
  readonly d: number
  /** Em alturas de parede: 3 é uma casa, 8 um salão. */
  readonly z0: number
  readonly z1: number
  readonly topo: TopoDoCorpo
  readonly tom: Cor
}

export type TipoDePiso = 'lajota' | 'marmore' | 'mosaico' | 'grama' | 'terra' | 'areia' | 'agua' | 'lago' | 'parterre' | 'canteiro' | 'madeira'
/** `[u, v, raio u, raio v]`: a mancha de um lago. */
export type Bolha = readonly [number, number, number, number]

export interface PisoDoMonumento {
  readonly f: number
  readonly x: number
  readonly y: number
  readonly giro: number
  readonly w: number
  readonly d: number
  readonly piso: TipoDePiso
  /** Onde o desenho do piso continua de um pedaço para o outro. */
  readonly trama?: readonly [number, number]
  /** Que beiras são beira de verdade, em bits: 1 frente, 2 direita, 4 fundo, 8 esquerda. */
  readonly lados: number
  readonly camada: number
  readonly bolhas?: readonly Bolha[]
  readonly tom?: Cor
  readonly detalhe?: Cor
  readonly verde?: Cor
  readonly chao?: Cor
  readonly flor?: Cor
  readonly flor2?: Cor
  readonly agua?: Cor
  readonly pedra?: Cor
  readonly areia?: Cor
}

export type NomeDaPecaDaObra =
  | 'estatua' | 'chafariz' | 'laranjeira' | 'guindaste' | 'caixas' | 'sacos' | 'barril' | 'carroca' | 'troncos0' | 'pedraDaPraia' | 'moita0' | 'copa0' | 'copa1' | 'copa2'
  | 'palmeira0' | 'pinheiro0' | 'pinheiro1' | 'pinheiro2' | 'pinheiro3' | 'muroEmRuina0' | 'muroEmRuina1'

export interface PecaDoMonumento {
  readonly peca: NomeDaPecaDaObra
  readonly x: number
  readonly y: number
  readonly giro: number
  readonly tam: number
}

export interface PartesDoMonumento {
  readonly corpos: readonly CorpoDoMonumento[]
  readonly pisos: readonly PisoDoMonumento[]
  readonly pecas: readonly PecaDoMonumento[]
}

/** Uma tinta do estilo pelo nome, ou uma cor de fora dele. */
export type TomPedido = NomeDaTinta | Cor

export interface PedidoDeCorpo extends FeitioDoCorpo {
  readonly giro?: number
  readonly f?: number
  readonly z0?: number
  readonly tom?: TomPedido
  /** Pode cair quando a cidade está abandonada. */
  readonly fragil?: boolean
}

export interface PedidoDePiso {
  readonly giro?: number
  readonly f?: number
  readonly tom?: TomPedido
  readonly bolhas?: readonly Bolha[]
  readonly inteiro?: boolean
}

/** A obra em montagem. `u, v` saem do meio dela: `u` para a direita da frente, `v` para a rua. */
export interface Canteiro {
  readonly tintas: TintasDoEstilo
  readonly corpos: CorpoDoMonumento[]
  readonly pisos: PisoDoMonumento[]
  readonly pecas: PecaDoMonumento[]
  readonly E: EscolhasCompletas
  readonly tipo: TipoDoMonumento | null
  q(n: number): number
  corpo(topo: TopoDoCorpo, u: number, v: number, w: number, d: number, z: number, resto?: PedidoDeCorpo): void
  entulho(u: number, v: number, w: number, d: number): void
  piso(tipo: TipoDePiso, u: number, v: number, w: number, d: number, resto?: PedidoDePiso): void
  peca(peca: NomeDaPecaDaObra, u: number, v: number, giro?: number, tam?: number): void
  arvore(u: number, v: number, raio?: number, qual?: NomeDaPecaDaObra | null): void
  fila(quantas: number, de: number, ate: number, f: (n: number, i: number) => void): void
  dosLados(f: (lado: number) => void): void
  estandarte(u: number, v: number, z?: number): void
  colunas(u0: number, v0: number, u1: number, v1: number, z?: number, cada?: number, raio?: number): void
}

/** O castelo é da cidade murada, e o desenho dele não muda com o estilo (`formatos/castelo.ts`). */
export type ObrasDoEstilo = Readonly<Record<Exclude<TipoDoMonumento, 'castelo'>, (k: Canteiro) => void>>
