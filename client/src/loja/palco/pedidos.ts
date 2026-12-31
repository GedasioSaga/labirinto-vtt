/** O que a página pede ao pintor de fundo (`pintor.worker.ts`), e o que ele devolve. */
import type { DesenhoDaCoisa } from '../../regras/loja/desenhoDaCategoria'
import type { LugarDaLoja } from '../../types/mapa/loja'
import type { MovelDaVitrine } from '../arte/cenarios'
import type { PecaDoBalcao } from '../arte/balanca'

/** Uma coisa como o palco a mostra. `imagem`: o endereço dela, nunca a imagem dentro. */
export interface CoisaNoPalco {
  nome: string
  desenho: DesenhoDaCoisa
  imagem?: string
}
/** 'sozinho': o programa olha a imagem e escolhe (recorte em pé, foto com moldura). */
export type JeitoDeExpor = 'sozinho' | 'pe' | 'moldura'
/** 'vitrine': com a tábua embaixo; 'livre': bandeja e prato da balança; 'mini': lista e mochila. */
export type ModoDaFoto = 'vitrine' | 'livre' | 'mini'

/** `w`, `h`: em pontos de verdade. `e`: quantos deles valem um da régua do palco. */
interface Tamanho {
  w: number
  h: number
  e: number
}
export type PedidoAoPintor =
  | { faz: 'guardar'; nome: string; blob: Blob }
  | ({ faz: 'parede'; lugar: LugarDaLoja; semente: number; fundo?: string } & Tamanho)
  | ({ faz: 'movel'; lugar: LugarDaLoja; x: number } & MovelDaVitrine & Tamanho)
  | ({ faz: 'balcao'; lugar: LugarDaLoja; semente: number; y: number } & Tamanho)
  | ({ faz: 'miniatura'; lugar: LugarDaLoja } & Tamanho)
  | ({ faz: 'peca'; nome: PecaDoBalcao } & Tamanho)
  | ({ faz: 'foto'; coisa: CoisaNoPalco; jeito: JeitoDeExpor; modo: ModoDaFoto } & Tamanho)
  | { faz: 'som'; nome: NomeDoSom }
export type PedidoNumerado = PedidoAoPintor & { id: number }

export type NomeDoSom = 'moeda' | 'punhado' | 'porta' | 'pousa' | 'pega' | 'apaga' | 'recusa' | 'sineta' | 'carimbo' | 'martelo'

export interface RespostaDoPintor {
  id: number
  pronta?: ImageBitmap
  /** A claridade da imagem, de 0 a 1: a luz do nicho se acerta por ela. */
  luz?: number
  /** O arquivo do som, em WAV. */
  onda?: Blob
}
