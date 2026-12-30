// As mercadorias pintadas uma vez por tamanho e copiadas onde aparecem.
import { pintarItem } from '../arte/itens.js'
import { noCanvas } from '../arte/pena.js'

/** A foto sobra um pouco para fora da caixa de 100: folha comprida e luz de lampião não cabem nela. */
export const FOLGA = 12
const CAIXA = 100 + 2 * FOLGA
const TETO = 260
const guardadas = new Map()
let nitidez = 1

export function mudarNitidez(k) { nitidez = k; guardadas.clear() }

function folha(item, px) {
  const chave = `${item}|${px}`
  let c = guardadas.get(chave)
  if (c) return c
  c = document.createElement('canvas')
  c.width = c.height = px
  const ctx = c.getContext('2d')
  const e = px / CAIXA
  ctx.setTransform(e, 0, 0, e, FOLGA * e, FOLGA * e)
  noCanvas(ctx, pintarItem(item), true)
  if (guardadas.size > TETO) guardadas.clear()
  guardadas.set(chave, c)
  return c
}

/** A foto de uma mercadoria com `lado` pontos. `copias`: mais uma atrás, quando há mais de uma. */
export function foto(item, lado, { copias = 1, dentro = 1 } = {}) {
  const px = Math.max(16, Math.round(lado * nitidez * dentro))
  const c = document.createElement('canvas')
  c.width = c.height = px
  c.className = 'foto'
  c.lado = lado
  c.style.width = c.style.height = `${lado}px`
  c.setAttribute('aria-hidden', 'true')
  const ctx = c.getContext('2d')
  const original = folha(item, px)
  if (copias > 1) { ctx.globalAlpha = 0.75; ctx.drawImage(original, px * 0.09, -px * 0.02, px * 0.94, px * 0.94); ctx.globalAlpha = 1 }
  ctx.drawImage(original, 0, 0)
  return c
}
