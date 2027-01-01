/** O que os arquivos do pintor combinam entre si: o estilo, o visual de cada tema e o que se desenha um a um. */
import type { TemaDoReino, TipoDeLugar } from '../../types/mapa/mundo'
import type { Jeito } from '../../regras/mundo/rotulos'
import type { Cor } from './cores'

export type NomeDaRocha = 'rocha' | 'fria' | 'gelo' | 'areia' | 'cinza' | 'verde'
export interface Rocha { sombra: Cor; meio: Cor; luz: Cor; neve: Cor; neveSombra: Cor; linha: Cor; nevaEm: number }
export type FormaDeSerra = 'pico' | 'colina' | 'vulcao'
export type Planta =
  | 'copa' | 'pinheiro' | 'palmeira' | 'acacia' | 'seca' | 'cacto' | 'junco' | 'capim' | 'duna' | 'pedra' | 'flutuante'
  | 'nuvem' | 'escura' | 'raio' | 'onda' | 'chama' | 'cristal' | 'gelinho'
/** De que jeito são as casas e torres: o de cada tema, ou o comum. */
export type JeitoDasCasas = TemaDoReino | 'comum'

/** Um desenho pronto, guardado para carimbar de novo. `pe`: onde fica o chão dele. */
export interface Carimbo { tela: OffscreenCanvas; w: number; h: number; pe: number }

/** Tinta e contorno de cada tipo de nome. */
export type Escrito = 'reino' | 'mar' | 'serra' | 'regiao' | 'rio' | 'lugar'
export interface EstiloDoPintor {
  nome: string
  dica: string
  /** De onde vem a cor da terra. */
  base: 'clima' | 'papel' | 'tema' | 'altitude' | 'reino'
  relevo: 'desenhado' | 'sombra' | 'suave' | 'pena'
  matas?: true | 'mancha'
  marcos: 'desenho' | 'simbolo' | 'ponto'
  /** Altura do paredão da costa, em `u`. */
  penhasco?: number
  moldura: 'ouro' | 'queimada' | 'fina' | 'atlas'
  rosa: 'ouro' | 'tinta' | null
  caixa: 'ouro' | 'papel' | 'azul' | 'atlas'
  bonito?: boolean
  natural?: boolean
  icones?: boolean
  brilhoDeReino?: boolean
  linhasDaCosta?: boolean
  grade?: boolean
  cotas?: boolean
  faixaDeReino?: boolean
  /** Cor do chão e da mata por bioma, na ordem dos biomas. */
  chao?: readonly string[]
  mata?: readonly string[]
  degraus?: readonly (readonly [number, string])[]
  mar: { fundo: string; meio: string; raso: string; beira: string; onda: string }
  rio: string
  rioBorda: string | null
  estrada: string
  estradaBorda: string | null
  fronteira: string | null
  rota: string
  costa?: string
  letra: Jeito['letra']
  maiusculas: Jeito['maiusculas']
  tamanho: Jeito['tamanho']
  tinta: Record<Escrito, readonly [string, string]>
  /** O nome da capital vai numa placa de papel. */
  placa?: boolean
  texto: string
  papel: string
}
export interface VisualDoTema {
  chao: readonly [string, string]
  rocha: NomeDaRocha
  planta: Planta
  cor: string
  mata: number
  extra: Planta
  corExtra: string
  pico: number
  borda: string
  casa: JeitoDasCasas
  clara?: boolean
  brasa?: boolean
  raio?: boolean
}

interface Posto { x: number; y: number; v: number; tam: number }
export type Enfeite =
  | (Posto & { t: 'planta'; forma: Planta; cor: string; tom: number })
  | (Posto & { t: 'serra' | 'cone'; forma: FormaDeSerra; cor: NomeDaRocha; lava?: boolean })
  | (Posto & { t: 'lugar'; forma: TipoDeLugar; cor: JeitoDasCasas; nivel: number })
  | (Posto & { t: 'navio' | 'monstro' })
