import { useEffect, useRef, type RefObject } from 'react'
import { focoDeixaDesfazerGlobal } from '../../lib/keymap'
import { teclaSemDonoEDaqui } from '../aoLado/teclas'
import { useHistoricoDaTeia } from '../estado/mudarLugares'

/**
 * Ctrl+Z e Ctrl+Y (ou Ctrl+Shift+Z) da Teia inteira, e não só da parede: depois
 * de clicar em "Arrumar" o foco está no botão. Num campo de texto a tecla é
 * dele, e com uma janela por cima (que mora fora da página) não age.
 */
export function useDesfazerDaTeia(raiz: RefObject<HTMLElement | null>, andar: (para: 'antes' | 'depois') => void): { readonly antes: boolean; readonly depois: boolean } {
  const atual = useRef(andar)
  useEffect(() => {
    atual.current = andar
  })
  useEffect(() => {
    const aoTeclar = (evento: KeyboardEvent) => {
      const tecla = evento.key.toLowerCase()
      if (evento.defaultPrevented || !(evento.ctrlKey || evento.metaKey) || evento.altKey || (tecla !== 'z' && tecla !== 'y')) return
      const alvo = evento.target
      if (!(alvo instanceof HTMLElement) || (raiz.current?.contains(alvo) !== true && !teclaSemDonoEDaqui(alvo, raiz.current))) return
      if (!focoDeixaDesfazerGlobal(alvo.tagName, alvo instanceof HTMLInputElement ? alvo.type : undefined, alvo.isContentEditable)) return
      evento.preventDefault()
      atual.current(tecla === 'y' || evento.shiftKey ? 'depois' : 'antes')
    }
    // No documento, e não na janela: a tecla do painel ao lado do mapa para ali, para não chegar ao mapa.
    document.addEventListener('keydown', aoTeclar)
    return () => document.removeEventListener('keydown', aoTeclar)
  }, [raiz])
  const antes = useHistoricoDaTeia((historico) => historico.antes.length > 0)
  const depois = useHistoricoDaTeia((historico) => historico.depois.length > 0)
  return { antes, depois }
}
