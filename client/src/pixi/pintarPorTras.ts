import type { BLEND_MODES, Container, Renderer } from 'pixi.js'

/**
 * PINTAR POR TRÁS (26/12/2026): um desenho que entra depois do mapa e só aparece onde o mapa ainda não pintou nada, como se
 * estivesse atrás dele. É a mistura `destination-over` do Canvas2D, que o Pixi 8 não tem pronta.
 *
 * Quem usa: o fundo da cena na tela da jogadora (`fundoDaCena.ts`, "Fundo no lugar do escuro"). Com o canvas transparente, o
 * que escurece o mapa (penumbra, luz, lembrado) não encosta no fundo, e o que a névoa apaga (`erase`) vira fundo.
 */
const POR_TRAS = 'por-tras'

/** Ensina a mistura a este renderer. O mapa de misturas nasce de novo com o contexto, então quem liga a tela transparente chama. */
export function ensinarPorTras(renderer: Renderer): void {
  if (!('gl' in renderer)) return
  const { gl, state } = renderer
  // `blendModesMap` é `protected` nos tipos do Pixi 8, e é só nele que a conta da mistura mora (como em `multiplySemTamparOFundo.ts`).
  const mapa = (state as unknown as { blendModesMap?: Record<string, number[] | undefined> }).blendModesMap
  if (mapa !== undefined) mapa[POR_TRAS] = [gl.ONE_MINUS_DST_ALPHA, gl.ONE]
}

/** Liga ou desliga a mistura num desenho e nos filhos dele. */
export function definirPorTras(no: Container, ligado: boolean): void {
  // O nome não está na lista de tipos do Pixi: o renderer o acha no mapa que `ensinarPorTras` preencheu.
  no.blendMode = ligado ? (POR_TRAS as BLEND_MODES) : 'inherit'
}
