import type { Stair, StairSegment } from '../types/map'
import type { Point } from '../pixi/world'
import { stairSpiralCircle } from './stairs'

/**
 * ESCADA DE BUEIRO (mecânica 3a, 14/12/2026): a geometria da boca redonda. O
 * feitio `'bueiro'` só vale na escada reta. A que trocou de forma depois (L, U,
 * espiral) guarda o feitio e se desenha na forma nova; voltar à reta traz o
 * bueiro de volta. Feitio que esta versão não conhece: a escada de sempre.
 *
 * Ligar e desligar o feitio (`mudarFeitioDaEscada`) mora com as outras trocas
 * da escada, em `lib/fabricaDoMapa/escadas.ts`; o desenho, em `pixi/escadaDeBueiro.ts`.
 */
export function ehEscadaDeBueiro(stair: Pick<Stair, 'feitio' | 'shape'>): boolean {
  return stair.feitio === 'bueiro' && stair.shape === 'straight'
}

/** A boca redonda do bueiro, em px de mundo: o meio, o raio e o eixo do lance (unitário, da boca da escada para a ponta). */
export interface BocaDoBueiro {
  centro: Point
  raio: number
  eixo: Point
}

/** O meio e o eixo (unitário, de x1,y1 para x2,y2) do lance; `null` = lance de comprimento zero (ou NaN), sem eixo. */
function meioEEixo(lance: StairSegment): { meio: Point; eixo: Point } | null {
  const dx = lance.x2 - lance.x1
  const dy = lance.y2 - lance.y1
  const comprimento = Math.hypot(dx, dy)
  if (!(comprimento > 0)) return null
  return { meio: { x: (lance.x1 + lance.x2) / 2, y: (lance.y1 + lance.y2) / 2 }, eixo: { x: dx / comprimento, y: dy / comprimento } }
}

/**
 * O lance com `comprimento` de ponta a ponta, o mesmo meio e o mesmo eixo. É a
 * conta de ligar o bueiro (o lance vira a Largura, `lanceNaLarguraDaBoca`) e a
 * de desligar (o lance volta ao comprimento de antes, `mudarFeitioDaEscada`).
 * `null` = lance de comprimento zero (sem eixo).
 */
export function lanceComComprimento(lance: StairSegment, comprimento: number): StairSegment | null {
  const medida = meioEEixo(lance)
  if (medida === null) return null
  const { meio, eixo } = medida
  const meia = comprimento / 2
  return { x1: meio.x - eixo.x * meia, y1: meio.y - eixo.y * meia, x2: meio.x + eixo.x * meia, y2: meio.y + eixo.y * meia }
}

function larguraDaBoca(stepWidth: number): boolean {
  return stepWidth > 0 && Number.isFinite(stepWidth)
}

/**
 * A boca do bueiro é a LARGURA da ficha (volta 1 do conselho, 14/12/2026): o
 * meio é o meio do primeiro lance, o diâmetro é `stepWidth` e o eixo é o do
 * lance (o lado da escada de madeira). Ligar o bueiro e mudar a Largura
 * encolhem ou esticam o lance para o tamanho da boca (`lanceNaLarguraDaBoca`),
 * então a névoa, que amostra o lance, fica dentro do círculo. O clique, a
 * borracha, a área e o alcance leem o círculo (`circuloDaEscada`). Lance de
 * comprimento zero ou largura inválida: `null` (nada a desenhar).
 */
export function bocaDoBueiro(stair: Pick<Stair, 'segments' | 'stepWidth'>): BocaDoBueiro | null {
  const lance = stair.segments[0]
  if (lance === undefined || !larguraDaBoca(stair.stepWidth)) return null
  const medida = meioEEixo(lance)
  if (medida === null) return null
  return { centro: medida.meio, raio: stair.stepWidth / 2, eixo: medida.eixo }
}

/**
 * A escada que se desenha como um círculo: a espiral (`stairSpiralCircle`) e o
 * bueiro (`bocaDoBueiro`). É o que o clique, a borracha, a área, o alcance, o
 * realce, a caixa das guias e a caixa de giro leem no lugar da faixa do lance.
 * `null` = a escada de lance.
 */
export function circuloDaEscada(stair: Stair): { center: Point; radius: number } | null {
  if (!ehEscadaDeBueiro(stair)) return stairSpiralCircle(stair)
  const boca = bocaDoBueiro(stair)
  return boca === null ? null : { center: boca.centro, radius: boca.raio }
}

/**
 * O bueiro com o lance do tamanho da boca: o mesmo meio e o mesmo eixo, de
 * ponta a ponta a Largura. A escada que não é bueiro, ou que já cabe, volta a
 * MESMA referência. Quem chama reassenta o pino da escada (`seatStairPins`),
 * porque a ponta de começo, a boca do pino, anda.
 */
export function lanceNaLarguraDaBoca(stair: Stair): Stair {
  if (!ehEscadaDeBueiro(stair)) return stair
  const [agora] = stair.segments
  if (agora === undefined || !larguraDaBoca(stair.stepWidth)) return stair
  const lance = lanceComComprimento(agora, stair.stepWidth)
  if (lance === null) return stair
  const igual = stair.segments.length === 1 && agora.x1 === lance.x1 && agora.y1 === lance.y1 && agora.x2 === lance.x2 && agora.y2 === lance.y2
  return igual ? stair : { ...stair, segments: [lance] }
}

/** Quanto chão fica entre a borda da ficha que chega pelo bueiro e a pedra, em casas. */
export const FOLGA_DA_CHEGADA_NO_BUEIRO_EM_CASAS = 0.5

/**
 * A CHEGADA LONGE DA PEDRA (fila do conselho, 15/12/2026): quem chega pelo
 * bueiro fica com a borda da ficha a meia casa da pedra, para o nome (embaixo
 * da ficha) não cair em cima dela. O `ponto` mais perto que isso anda para
 * fora, na linha do meio da boca até ele; já longe, ou no meio exato (sem lado
 * para onde ir), o MESMO ponto. Quem chama confere se a ficha cabe lá
 * (`arrivalSpot`, `lib/pinTravel.ts`).
 */
export function chegadaLongeDaPedra(boca: BocaDoBueiro, ponto: Point, raioDaFicha: number, grade: number): Point {
  const dx = ponto.x - boca.centro.x
  const dy = ponto.y - boca.centro.y
  const distancia = Math.hypot(dx, dy)
  const minima = boca.raio + raioDaFicha + grade * FOLGA_DA_CHEGADA_NO_BUEIRO_EM_CASAS
  if (!(distancia > 0) || distancia >= minima) return ponto
  return { x: boca.centro.x + (dx / distancia) * minima, y: boca.centro.y + (dy / distancia) * minima }
}
