import { useEffect, useRef, type RefObject } from 'react'
import { focoDeixaDesfazerGlobal } from '../../lib/keymap'
import { teclaSemDonoEDaqui } from '../aoLado/teclas'

/**
 * Ctrl+Z e Ctrl+Y (ou Ctrl+Shift+Z) da página inteira, e não só da folha:
 * depois de clicar em "Arrumar" o foco está no botão, e depois de apagar uma
 * caixa solta ele não está em nada. Num campo de texto a tecla é dele, e com uma
 * janela por cima (que mora fora da página) não age.
 */
export function useDesfazerPeloTeclado(raiz: RefObject<HTMLElement | null>, andar: (para: 'antes' | 'depois') => void): void {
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
}
