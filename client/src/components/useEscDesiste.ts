import { useEffect, useRef } from 'react'

/**
 * "ESC CANCELA" vale onde quer que o foco esteja: depois do clique em "Pôr no
 * mapa" ele fica no botão, e quem está em volta (a faixa da sessão, o painel ao
 * lado do mapa) ficava com a tecla. Por isso escuta na descida (`capture`), antes
 * de todos, e a tecla acaba aqui: um Esc desfaz uma coisa só.
 */
export function useEscDesiste(ativo: boolean, desistir: () => void): void {
  const atual = useRef(desistir)
  useEffect(() => {
    atual.current = desistir
  })
  useEffect(() => {
    if (!ativo) return
    const aoTeclar = (evento: KeyboardEvent) => {
      if (evento.key !== 'Escape' || evento.isComposing) return
      evento.preventDefault()
      evento.stopPropagation()
      atual.current()
    }
    window.addEventListener('keydown', aoTeclar, true)
    return () => window.removeEventListener('keydown', aoTeclar, true)
  }, [ativo])
}
