import { useEffect, useRef } from 'react'

/** O botão que recusa o convite, com o mesmo nome em todos os minijogos. */
export const AGORA_NAO = 'Agora não'

/** A janela do "Ver como é" (`demonstracao/VerComoE.tsx`) abre por cima do convite, e lá o Esc é dela. */
const JANELA_POR_CIMA = '.vce-janela'

/**
 * Esc no convite de um minijogo = "Agora não". Convite nenhum prende a jogadora: sem isto, a tela por cima do mapa só
 * saía quando o mestre encerrava. Vale só com o convite na tela; no jogo, o Esc continua sendo a pausa.
 */
export function usarAgoraNaoNoEsc(noConvite: boolean, recusar: () => void): void {
  const recusarRef = useRef(recusar)
  recusarRef.current = recusar
  useEffect(() => {
    if (!noConvite) return
    const desceu = (e: KeyboardEvent): void => {
      if (e.code !== 'Escape' || e.repeat || document.querySelector(JANELA_POR_CIMA) !== null) return
      e.preventDefault()
      e.stopPropagation()
      recusarRef.current()
    }
    window.addEventListener('keydown', desceu, true)
    return () => window.removeEventListener('keydown', desceu, true)
  }, [noConvite])
}
