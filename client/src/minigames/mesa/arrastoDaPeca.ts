import { useEffect, useRef, type PointerEvent } from 'react'
import { movimentoReduzido } from '../../lib/primitivosDaTela'
import { animar } from './comum'

/**
 * Arrastar a peça na mesa, o que o tabuleiro e o dominó têm em comum. Só com
 * mouse e caneta: no dedo o gesto brigaria com a rolagem, e ali continua o
 * toque na peça e o toque no lugar.
 */

/** Até aqui é clique; daqui em diante, arrasto. */
export const LIMIAR_DO_ARRASTO_PX = 6
/** A peça solta desliza do ponteiro até o meio da casa. */
export const ASSENTA_MS = 150
/** A que não valeu volta para onde estava. */
export const VOLTA_MS = 180
/** Sem resposta do mestre neste tempo, a peça volta. */
export const ESPERA_DA_RESPOSTA_MS = 2000

export interface Ponto {
  x: number
  y: number
}

type Caixa = Pick<DOMRect, 'left' | 'top' | 'width' | 'height'>

export const pontoDe = (ev: PointerEvent): Ponto => ({ x: ev.clientX, y: ev.clientY })
export const menos = (a: Ponto, b: Ponto): Ponto => ({ x: a.x - b.x, y: a.y - b.y })

/** O aperto que pode virar arrasto: botão principal, e não o dedo. */
export const podeArrastar = (ev: PointerEvent): boolean => ev.button === 0 && ev.pointerType !== 'touch'

export const passouDoLimiar = ({ x, y }: Ponto): boolean => Math.hypot(x, y) >= LIMIAR_DO_ARRASTO_PX

/** A casa sob o ponto da tela, no índice do motor (0 = a1); `null` = fora do tabuleiro. */
export function casaDoPonto(caixa: Caixa, { x, y }: Ponto, invertido: boolean): number | null {
  const coluna = Math.floor(((x - caixa.left) / caixa.width) * 8)
  const linha = Math.floor(((y - caixa.top) / caixa.height) * 8)
  if (!(coluna >= 0 && coluna < 8 && linha >= 0 && linha < 8)) return null
  return invertido ? linha * 8 + (7 - coluna) : (7 - linha) * 8 + coluna
}

/** A distância do ponto à caixa (0 = dentro dela). */
export function distanciaDaCaixa(caixa: Caixa, { x, y }: Ponto): number {
  const dx = Math.max(caixa.left - x, 0, x - (caixa.left + caixa.width))
  const dy = Math.max(caixa.top - y, 0, y - (caixa.top + caixa.height))
  return Math.hypot(dx, dy)
}

/**
 * `el` parte de `desvio` (em px, contado do próprio lugar) e desliza até o
 * lugar. `decorrido` continua a viagem que outro elemento já tinha começado.
 * Com movimento reduzido, já aparece no lugar.
 */
export function assentar(el: HTMLElement | null, desvio: Ponto, ms: number, decorrido = 0): void {
  if (el === null || movimentoReduzido() || decorrido >= ms) return
  const viagem = animar(el, [{ transform: `translate(${desvio.x}px, ${desvio.y}px)` }, { transform: 'translate(0, 0)' }], ms)
  if (viagem === null) return
  viagem.currentTime = decorrido
  // Por cima das vizinhas só enquanto anda.
  el.style.zIndex = '2'
  viagem.onfinish = () => el.style.removeProperty('z-index')
}

/** A peça solta espera a resposta do mestre; se ela não vem, `voltar` a devolve. */
export function useVoltaSemResposta(esperando: boolean, voltar: () => void): void {
  const agora = useRef(voltar)
  useEffect(() => {
    agora.current = voltar
  })
  useEffect(() => {
    if (!esperando) return
    const relogio = window.setTimeout(() => agora.current(), ESPERA_DA_RESPOSTA_MS)
    return () => window.clearTimeout(relogio)
  }, [esperando])
}
