import type { Container, Graphics, Sprite, Texture } from 'pixi.js'
import type { MolduraNaTela } from '../../../types/mapa/visualDasFichas'

/**
 * A MOLDURA DESENHADA DA FICHA (22/12/2026, item 33): o aro por cima da foto e o pedaço do personagem que sai dele. As peças
 * nascem só na ficha que tem moldura. VAZIA até a frente H2 encher: nenhuma ficha ganha peça, e o aro liso continua.
 */
export interface VistaDaMoldura {
  readonly moldura: Sprite
  /** A mesma foto, por cima do aro. */
  readonly saida: Sprite
  /** A máscara de `saida`: só o que passa do aro, para cima. */
  readonly corte: Graphics
  /** O que está desenhado (moldura, raio, foto): igual = nada a refazer. */
  chave: string
}

export interface EntradaDaMoldura {
  /** O invólucro da ficha, que recebe as peças. */
  readonly wrapper: Container
  readonly moldura: MolduraNaTela
  readonly raio: number
  /** `null` = a foto ainda não carregou: sai só o aro. */
  readonly foto: Texture | null
  /** A cor da ficha: a do anel que ela tinha. */
  readonly cor: number
}

/** Cria, refaz ou solta as peças da moldura da ficha; `null` = a ficha não tem moldura. */
export function sincronizarMoldura(atual: VistaDaMoldura | null, entrada: EntradaDaMoldura | null): VistaDaMoldura | null {
  return entrada === null ? soltarMoldura(atual) : atual
}

export function soltarMoldura(_atual: VistaDaMoldura | null): null {
  return null
}
