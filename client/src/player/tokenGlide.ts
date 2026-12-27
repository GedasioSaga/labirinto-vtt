/**
 * Deslize curto da ficha na tela do jogador: quando a ficha de alguém muda de
 * lugar (o mestre arrastou, outro jogador andou), ela vai do ponto antigo ao
 * novo em linha reta em vez de piscar de um ao outro.
 *
 * Lógica pura, sem Pixi: o render (PlayerView) pergunta "onde desenho esta
 * ficha agora?" a cada redraw e a cada quadro do ticker. Os casos em que a
 * ficha NÃO desliza são decididos por quem chama (`animate: false`): troca de
 * cena, ficha que acabou de aparecer, a ficha sob o dedo e movimento reduzido.
 *
 * Movimento solto sai rápido e assenta devagar. Passos emendados (a rotina do
 * NPC manda um passo curto antes do deslize anterior terminar) seguem em
 * velocidade constante: recomeçar o "sai rápido, assenta devagar" a cada passo
 * faria a ficha frear e arrancar.
 */

/** Duração do deslize: dentro da faixa de 150-250 ms pedida pela feature. */
export const TOKEN_GLIDE_MS = 240

/** Deslocamento menor que isto não anima: é o arredondamento do fim do próprio arrasto. */
const MIN_GLIDE_DISTANCE = 1

export interface GlidePoint {
  x: number
  y: number
}

export interface GlideTrack {
  fromX: number
  fromY: number
  toX: number
  toY: number
  /** Instante de início, no mesmo relógio de `now` (performance.now()). */
  start: number
  /** Emendado num deslize em curso: velocidade constante, sem o "assenta devagar". */
  linear?: true
  /**
   * QUEM EMPURRA ACOMPANHA (estátuas no mapa, 01/12): a ficha que empurra ou
   * puxa uma estátua anda na curva da pedra (`puzzles/estatuas/deslizeDaEstatua.ts`),
   * senão ela entraria na estátua no começo do passo. Ausente = sai rápido e assenta devagar.
   */
  curva?: (t: number) => number
}

/** Fichas em deslize agora, por id. Ficha parada não tem entrada. */
export type TokenGlides = Map<string, GlideTrack>

export function createTokenGlides(): TokenGlides {
  return new Map()
}

/** Sai rápido e assenta devagar: começa a andar no mesmo quadro em que o movimento chega. */
export function saiRapidoEAssenta(t: number): number {
  return 1 - (1 - t) * (1 - t)
}

/** Onde o deslize está em `now`; `done` quando já chegou. */
export function glidePosition(track: GlideTrack, now: number): GlidePoint & { done: boolean } {
  const elapsed = now - track.start
  if (elapsed >= TOKEN_GLIDE_MS) return { x: track.toX, y: track.toY, done: true }
  const t = Math.max(0, elapsed) / TOKEN_GLIDE_MS
  const k = track.linear ? t : (track.curva ?? saiRapidoEAssenta)(t)
  return { x: track.fromX + (track.toX - track.fromX) * k, y: track.fromY + (track.toY - track.fromY) * k, done: false }
}

export interface GlideSync {
  /** Onde a ficha está desenhada agora; `null` se ela não estava na tela (acabou de aparecer). */
  shown: GlidePoint | null
  /** Onde o mapa diz que a ficha está. */
  target: GlidePoint
  now: number
  /** `false` = vai direto ao alvo (troca de cena, ficha sob o dedo, movimento reduzido). */
  animate: boolean
  /** A curva de um deslize NOVO (a da pedra, para quem empurra uma estátua); omitida = a de sempre. */
  curva?: (t: number) => number
  /**
   * Quanto um deslize NOVO espera parado no ponto antigo antes de sair, em ms (a ficha que a água da comporta
   * empurra só sai quando a frente da água chega a ela: `player/vista/redesenho.ts`). Omitida ou 0 = sai na hora.
   */
  espera?: number
}

/**
 * Novo alvo de uma ficha, vindo do mapa. Devolve onde desenhá-la agora.
 * Alvo igual ao do deslize em curso não recomeça nada (um movimento chega em
 * até três redraws: otimista, aceito, snapshot); alvo novo no meio do caminho
 * parte de onde a ficha está desenhada, sem voltar, e emenda em velocidade
 * constante.
 */
export function syncGlide(glides: TokenGlides, id: string, sync: GlideSync): GlidePoint {
  const { shown, target, now, animate, curva, espera } = sync
  if (!animate || shown === null) {
    glides.delete(id)
    return { x: target.x, y: target.y }
  }
  const current = glides.get(id)
  if (current !== undefined && current.toX === target.x && current.toY === target.y) {
    const at = glidePosition(current, now)
    if (at.done) glides.delete(id)
    return { x: at.x, y: at.y }
  }
  if (Math.hypot(target.x - shown.x, target.y - shown.y) < MIN_GLIDE_DISTANCE) {
    glides.delete(id)
    return { x: target.x, y: target.y }
  }
  // Emendando: parte de onde o deslize em curso está AGORA, não do último quadro
  // desenhado — senão a ficha perde o trecho entre o quadro e a chegada do passo.
  const emenda = current === undefined ? null : glidePosition(current, now)
  const from = emenda !== null && !emenda.done ? emenda : shown
  // A espera só vale para quem parte parado: o emendado já está andando (`glidePosition` segura antes do `start`).
  const atraso = from !== emenda && espera !== undefined && Number.isFinite(espera) && espera > 0 ? espera : 0
  const track: GlideTrack = { fromX: from.x, fromY: from.y, toX: target.x, toY: target.y, start: now + atraso }
  if (from === emenda) track.linear = true
  else if (curva !== undefined) track.curva = curva
  glides.set(id, track)
  return { x: from.x, y: from.y }
}

/**
 * Um quadro do ticker: a posição de cada ficha em deslize. As que chegaram
 * saem do mapa já neste quadro, na posição final.
 */
export function stepGlides(glides: TokenGlides, now: number): Array<{ id: string } & GlidePoint> {
  const moved: Array<{ id: string } & GlidePoint> = []
  for (const [id, track] of glides) {
    const at = glidePosition(track, now)
    if (at.done) glides.delete(id)
    moved.push({ id, x: at.x, y: at.y })
  }
  return moved
}
