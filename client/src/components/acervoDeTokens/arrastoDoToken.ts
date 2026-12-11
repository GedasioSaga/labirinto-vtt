/**
 * O arrasto de ponteiro de uma peça da estante (Fase 3: saiu do TokenLibraryPanel.tsx): o aperto no nome vira
 * arrasto depois do limiar, o fantasma segue o ponteiro, a pasta sob ele acende, e soltar põe no mapa ou guarda
 * na pasta. Tudo por estilo direto e refs: a lista não re-renderiza a cada quadro.
 */
import type { PointerEvent as ReactPointerEvent, RefObject } from 'react'
import type { ItemDoAcervoNaTela } from '../../lib/tokenLibrary'
import type { TokenLibraryPanelProps } from './tipos'
import { ATRIBUTO_DE_PASTA, LIMIAR_DO_ARRASTO_PX } from './constantes'
import { pastaSobOPonteiro, posicionarFantasma, type ApertoNoItem } from './ajudantes'

/** O que o gesto precisa do painel: as refs que ele lê e escreve, o fantasma liga-desliga e o que fazer ao soltar. */
export interface ContextoDoArrasto {
  raizRef: RefObject<HTMLElement | null>
  apertoRef: RefObject<ApertoNoItem | null>
  ultimoPontoRef: RefObject<{ x: number; y: number }>
  fantasmaRef: RefObject<HTMLDivElement | null>
  /** Pasta realçada sob o ponteiro durante o arrasto; `null` = nenhuma. */
  alvoRef: RefObject<HTMLElement | null>
  /** O gesto que acabou foi arrasto: o `click` que o navegador ainda manda não põe a peça de novo no centro. */
  engolirCliqueRef: RefObject<boolean>
  /** Desliga os ouvintes de janela do gesto em curso; `null` sem gesto. */
  soltarOuvintesRef: RefObject<(() => void) | null>
  setArrastado: (item: ItemDoAcervoNaTela | null) => void
  onDropOnMap: TokenLibraryPanelProps['onDropOnMap']
  onMover: TokenLibraryPanelProps['onMover']
}

function realcarPasta(alvoRef: RefObject<HTMLElement | null>, alvo: HTMLElement | null): void {
  if (alvo === alvoRef.current) return
  alvoRef.current?.removeAttribute('data-alvo')
  alvo?.setAttribute('data-alvo', 'dentro')
  alvoRef.current = alvo
}

export function comecarAperto(contexto: ContextoDoArrasto, event: ReactPointerEvent<HTMLButtonElement>, item: ItemDoAcervoNaTela): void {
  const { raizRef, apertoRef, ultimoPontoRef, fantasmaRef, alvoRef, engolirCliqueRef, soltarOuvintesRef, setArrastado, onDropOnMap, onMover } = contexto
  if (event.button !== 0 || !event.isPrimary) return
  soltarOuvintesRef.current?.()
  engolirCliqueRef.current = false
  apertoRef.current = {
    item,
    pointerId: event.pointerId,
    inicio: { x: event.clientX, y: event.clientY },
    arrastando: false,
    cancelado: false,
  }

  const mover = (e: PointerEvent) => {
    const aperto = apertoRef.current
    if (aperto === null || e.pointerId !== aperto.pointerId || aperto.cancelado) return
    ultimoPontoRef.current = { x: e.clientX, y: e.clientY }
    if (!aperto.arrastando) {
      if (Math.hypot(e.clientX - aperto.inicio.x, e.clientY - aperto.inicio.y) < LIMIAR_DO_ARRASTO_PX) return
      aperto.arrastando = true
      setArrastado(aperto.item)
    }
    if (fantasmaRef.current !== null) posicionarFantasma(fantasmaRef.current, ultimoPontoRef.current)
    realcarPasta(alvoRef, pastaSobOPonteiro(raizRef.current, e.clientX, e.clientY))
  }

  const encerrar = (e: PointerEvent, soltou: boolean) => {
    const aperto = apertoRef.current
    if (aperto === null || e.pointerId !== aperto.pointerId) return
    soltarOuvintesRef.current?.()
    apertoRef.current = null
    if (!aperto.arrastando) return
    const pasta = alvoRef.current
    realcarPasta(alvoRef, null)
    setArrastado(null)
    // O `click` (quando há) chega logo depois deste `pointerup`, na mesma
    // volta do laço de eventos; o `setTimeout` libera o próximo clique de
    // verdade — inclusive o Enter do teclado, que não passa por aqui.
    engolirCliqueRef.current = true
    setTimeout(() => {
      engolirCliqueRef.current = false
    }, 0)
    if (!soltou || aperto.cancelado) return
    if (pasta === null) {
      onDropOnMap(aperto.item, e.clientX, e.clientY)
      return
    }
    // Soltar na pasta onde o token já está é desistir, não gravar de novo.
    const destino = pasta.getAttribute(ATRIBUTO_DE_PASTA) || null
    if (destino !== aperto.item.pasta) onMover(aperto.item, destino)
  }
  const aoSoltar = (e: PointerEvent) => encerrar(e, true)
  const aoCancelar = (e: PointerEvent) => encerrar(e, false)

  // Esc desiste do arrasto. Na CAPTURA e parando ali: o mesmo Esc, chegando
  // ao mapa, largaria a seleção e o rascunho — e a pessoa só quis soltar a
  // peça que tinha na mão.
  const aoTeclar = (e: KeyboardEvent) => {
    const aperto = apertoRef.current
    if (e.key !== 'Escape' || aperto === null || !aperto.arrastando || aperto.cancelado) return
    e.preventDefault()
    e.stopImmediatePropagation()
    aperto.cancelado = true
    realcarPasta(alvoRef, null)
    setArrastado(null)
  }

  window.addEventListener('pointermove', mover)
  window.addEventListener('pointerup', aoSoltar)
  window.addEventListener('pointercancel', aoCancelar)
  window.addEventListener('keydown', aoTeclar, true)
  soltarOuvintesRef.current = () => {
    window.removeEventListener('pointermove', mover)
    window.removeEventListener('pointerup', aoSoltar)
    window.removeEventListener('pointercancel', aoCancelar)
    window.removeEventListener('keydown', aoTeclar, true)
    soltarOuvintesRef.current = null
  }
}
