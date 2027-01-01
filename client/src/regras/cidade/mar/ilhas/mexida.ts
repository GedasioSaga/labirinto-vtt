/** O QUE UM GESTO NUMA ILHA MUDA FORA DA CENA (P58): a água do mapa, as pedras do penhasco e tudo o que vai junto. */
import type { FloorPiece } from '../../../../types/map'
import type { TerraDoMar } from '../../../../types/mapa/cidadeDoMar'
import type { Ponto } from '../../contas'
import type { MarcoDaPlanta } from '../../pronta/plano'
import type { AneisTrocados } from './trocarTerra'

/** A ilha gira em volta de (x, y) e depois anda. */
export interface PassoDaIlha {
  readonly x: number
  readonly y: number
  readonly dx: number
  readonly dy: number
  /** Em radianos. */
  readonly giro: number
}

export interface IlhaMexida extends AneisTrocados {
  readonly terras: readonly TerraDoMar[]
  /** As margens de antes que saíram ou andaram: a pedra do penhasco que está nelas faz o mesmo. */
  readonly eram: readonly (readonly Ponto[])[]
  readonly pedras: readonly FloorPiece[]
  /** Presente = a ilha andou inteira, com tudo o que há nela. */
  readonly anda?: PassoDaIlha
  /** A ilha inteira saiu do mapa. */
  readonly sumiu?: true
  /** As ruas que andaram com ela. */
  readonly ruas: readonly string[]
  /** As que a ligam a outra terra, no traçado novo. */
  readonly ligam: readonly (readonly [id: string, pontos: readonly Ponto[]])[]
  /** Os faróis e as ruínas que a cidade tinha posto nela e que saem, e os que entram. */
  readonly saem: readonly MarcoDaPlanta[]
  readonly marcos: readonly MarcoDaPlanta[]
  /** Um ponto de terra dela agora, para o cartão a achar de novo. Ausente = ela saiu do mapa. */
  readonly em?: Ponto
  /** O que dizer ao mestre. */
  readonly nota: string
}

/** Leva um ponto como a ilha foi. */
export function levarPonto({ x: cx, y: cy, dx, dy, giro }: PassoDaIlha): (p: Ponto) => Ponto {
  const [c, s] = giro === 0 ? [1, 0] : [Math.cos(giro), Math.sin(giro)]
  return ([x, y]) => (giro === 0 ? [x + dx, y + dy] : [cx + dx + (x - cx) * c - (y - cy) * s, cy + dy + (x - cx) * s + (y - cy) * c])
}
/** De onde veio um ponto da ilha que foi assim. */
export const trazerPonto = ({ x, y, dx, dy, giro }: PassoDaIlha): ((p: Ponto) => Ponto) => levarPonto({ x: x + dx, y: y + dy, dx: -dx, dy: -dy, giro: -giro })
