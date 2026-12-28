import { Graphics } from 'pixi.js'
import { versaoDoEstilo } from '../../lib/estiloDoMapa'
import { versaoDaSombraPintada } from '../../lib/sombra'
import { shortestTurn, stepTurns, syncTurn, type TokenTurns } from '../../player/tokenTurn'
import { cantosDoCorpo, objetoNoLugar, temCorpo, type FichaComCorpo } from '../../regras/veiculo/corpo'
import type { MapData, Token } from '../../types/map'
import { drawPropSilhouettes } from '../drawPropSilhouettes'
import { criarLuzesDoCorpo, type LuzesDoCorpo, type RelogioDasLuzes } from './luzesDoCorpo'

/*
 * O CORPO DO VEÍCULO NA TELA (V3, 26/12/2026): o bote e o carro que viraram ficha se desenham com a arte do objeto deles, e não
 * com o disco. Um lugar só, para o mestre (`tokensRenderer.ts`) e para a jogadora (`player/vista/fichas.ts`). O desenho gira até
 * a frente nova no mesmo giro curto do bico das fichas (`player/tokenTurn.ts`); quem chama decide quando ele não anima.
 */

export interface CorpoNaTela {
  desenho: Graphics
  /** O giroflex e o que mais acende, por cima da arte e no mesmo giro dela. */
  luzes: LuzesDoCorpo
  /** Para onde a ficha olha, em radianos: a arte é pintada nela, e `desenho.rotation` é só o resto do giro em curso. */
  frente: number
  token: FichaComCorpo
  grid: number
  pintura: PinturaDoCorpo
}

export interface PinturaDoCorpo {
  escala: number
  resolucao: number
  vistaDosMoveis?: MapData['vistaDosMoveis']
  /** O estilo do mapa e a sombra da pintura: trocou, repinta. Quem chama não o passa. */
  estilo?: string
  /** O relógio das luzes que se mexem; ausente = elas ficam acesas e paradas. */
  movimento?: RelogioDasLuzes
}

const emRadianos = (graus: number | undefined): number => ((graus ?? 0) * Math.PI) / 180

function pintar(vista: CorpoNaTela): void {
  const { escala, resolucao, vistaDosMoveis } = vista.pintura
  drawPropSilhouettes(vista.desenho, [{ ...objetoNoLugar(vista.token, vista.grid), x: 0, y: 0, viraParaTodoLado: true }], escala, resolucao, vistaDosMoveis, vista.grid)
}

/** A arte de agora é a de antes? Cada tela que chega à jogadora traz o objeto numa cópia nova: ele se compara pelo valor. */
function mesmaPintura(antes: CorpoNaTela, token: FichaComCorpo, grid: number, pintura: PinturaDoCorpo): boolean {
  const a = antes.token
  return (
    antes.grid === grid && a.rotation === token.rotation && a.size === token.size &&
    antes.pintura.escala === pintura.escala && antes.pintura.resolucao === pintura.resolucao &&
    antes.pintura.vistaDosMoveis === pintura.vistaDosMoveis && antes.pintura.estilo === pintura.estilo &&
    (a.corpo.objeto === token.corpo.objeto || JSON.stringify(a.corpo.objeto) === JSON.stringify(token.corpo.objeto))
  )
}

/** A arte e as luzes dela no mesmo giro. */
function virar({ desenho, luzes }: CorpoNaTela, giro: number): void {
  desenho.rotation = giro
  luzes.no.rotation = giro
}

export interface GiroDoCorpo {
  giros: TokenTurns
  now: number
  /** `false` = vai direto à frente nova (na mão do mestre, troca de cena, movimento reduzido). */
  animar: boolean
}

/**
 * O corpo da ficha em dia, logo abaixo de `acima` (o anel dela). Nasce na ficha que ganhou corpo e morre na que voltou ao disco.
 * `null` = ficha sem corpo, ou desenhada como pino no mapa de continente (`Token.pino`, na tela da jogadora).
 */
export function sincronizarCorpo(vista: CorpoNaTela | null, token: Token, grid: number, acima: Graphics, daCena: PinturaDoCorpo, { giros, now, animar }: GiroDoCorpo): CorpoNaTela | null {
  if (!temCorpo(token) || token.pino !== undefined) {
    vista?.luzes.no.destroy({ children: true })
    vista?.desenho.removeFromParent()
    vista?.desenho.destroy()
    if (vista !== null) giros.delete(token.id)
    return null
  }
  const pintura: PinturaDoCorpo = { ...daCena, estilo: versaoDoEstilo() + versaoDaSombraPintada() }
  const frente = emRadianos(token.rotation)
  const mostrada = vista === null ? null : vista.frente + vista.desenho.rotation
  let agora = vista
  if (agora === null) {
    const desenho = new Graphics()
    desenho.label = 'corpo-do-veiculo'
    acima.parent?.addChildAt(desenho, acima.parent.getChildIndex(acima))
    agora = { desenho, luzes: criarLuzesDoCorpo(desenho, pintura.movimento), frente, token, grid, pintura }
    pintar(agora)
  } else if (!mesmaPintura(agora, token, grid, pintura)) {
    Object.assign(agora, { token, grid, pintura })
    pintar(agora)
  }
  agora.frente = frente
  agora.luzes.acender(objetoNoLugar(token, grid), pintura.vistaDosMoveis)
  virar(agora, shortestTurn(frente, syncTurn(giros, token.id, { shown: mostrada, target: frente, now, animate: animar })))
  return agora
}

/** O zoom mudou: a arte sai na resolução dele. */
export function reescalarCorpo(vista: CorpoNaTela | null, escala: number): void {
  if (vista === null || vista.pintura.escala === escala) return
  vista.pintura = { ...vista.pintura, escala }
  pintar(vista)
}

/** A arte virada para `angulo` (radianos), no meio do giro. */
export function apontarCorpo(vista: CorpoNaTela, angulo: number): void {
  virar(vista, shortestTurn(vista.frente, angulo))
}

/** Um quadro dos giros em curso. */
export function girarCorpos(giros: TokenTurns, now: number, corpoDe: (tokenId: string) => CorpoNaTela | null | undefined): void {
  if (giros.size === 0) return
  for (const { id, angle } of stepTurns(giros, now)) {
    const vista = corpoDe(id)
    if (vista !== null && vista !== undefined) apontarCorpo(vista, angle)
  }
}

/** O contorno do corpo em volta do meio da ficha: a seleção e a marca de oculto, no lugar do círculo. */
export function contornarCorpo(graphics: Graphics, token: FichaComCorpo, grid: number, traco: { width: number; color: number }): void {
  graphics.poly(cantosDoCorpo({ ...token, x: 0, y: 0 }, grid).flatMap((p) => [p.x, p.y])).stroke(traco)
}
