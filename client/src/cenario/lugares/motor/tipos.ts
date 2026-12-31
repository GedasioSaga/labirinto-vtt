// O QUE AS ANIMAÇÕES DE LUGAR E O MOTOR TROCAM ENTRE SI. Cada quadro é uma lista de passos de pintura; ninguém aqui toca na tela.
import type { InfoDoLugar, Letreiro } from '../dados'
import type { Tons } from './planos'

/** [x, y, largura, altura] em pontos do palco. */
export type Ret = [number, number, number, number]
export type Mistura = 'cheia' | 'normal' | 'soma' | 'multiplica'
/** O valor de um campo do desenho. Vazio = o desenho fica com o que já tinha. */
export type Valor = number | readonly number[] | null | undefined

export interface Passo {
  /** O nome do desenho (`estilos/indice.ts`, `pintura/`). */
  p: string
  /** Pinta nesta textura, e não na tela. */
  para?: string | null
  limpa?: boolean
  mistura?: Mistura
  area?: readonly number[] | null
  u?: Record<string, Valor>
  t?: Record<string, string>
  /** Peças soltas, 24 números cada (`peca`). */
  s?: readonly number[]
}

/** Um bloco da ruína. */
export interface Bloco {
  x: number
  y: number
  w: number
  h: number
  l: number
  a: number
  b: number
  c: number
}

/** O que não muda durante a animação: o palco, onde a imagem e o nome terminam e as escolhas do mestre. */
export interface Cena {
  W: number
  H: number
  /** Quanto vale um ponto do desenho neste palco. */
  pt: number
  I: Ret
  /** O lugar do nome; `null` = sem nome. */
  L: Ret | null
  deLado: boolean
  /** Não há imagem: o nome vira o assunto. */
  sem: boolean
  proporcao: number
  tons: Tons
  linha: string
  forca: number
  particulas: number
  camera: string
  cor: number[]
  letra: Letreiro
  // O que cada animação guarda para si ao assar os materiais dela.
  folha?: Ret
  grade?: number[]
  blocos?: Bloco[]
  chave?: Bloco
}
/** A cena num instante: `u` de 0 a 1, `s` em segundos. */
export interface Quadro extends Cena {
  u: number
  s: number
}

export interface Alvo {
  w: number
  h: number
  mip?: boolean
  repete?: boolean
}
/** Pinta um material uma vez, antes de tocar. */
export type Assar = (id: string, p: string, w: number, h: number, u?: Record<string, Valor>, mais?: Partial<Alvo>) => void

export interface Estilo {
  info: InfoDoLugar
  programas: Record<string, string>
  assar?(k: Cena, assar: Assar): void
  quadro(k: Quadro): Passo[]
  /** O que soa e em que instante (0 a 1). */
  sons: readonly (readonly [string, number])[]
}

/** O que o som precisa saber de uma animação: o escritor do som não recebe o desenho. */
export type Partitura = Pick<Estilo, 'info' | 'sons'>

export interface JeitoDaPeca {
  giro?: number
  uv?: readonly number[]
  cor?: readonly number[]
  mais?: readonly number[]
  ancora?: readonly number[]
}
export interface JeitoDoLetreiro {
  onde?: readonly number[] | null
  brilho?: number
  clara?: number
  para?: string | null
}

export interface LetraDaCena extends Omit<Letreiro, 'nome'> {
  w: number
  h: number
  alcance: number
  nome: string
  linha: string
}
export interface Encenacao {
  k: Cena
  alvos: Record<string, Alvo>
  assados: Passo[]
  comuns: Record<string, Valor>
  duracaoS: number
  letra: LetraDaCena | null
  quadro(tS: number): { u: number; comuns: Record<string, Valor>; passos: Passo[] }
}
