import { useEffect, type RefObject } from 'react'
import { usePreludio } from './estado/preludio'

/** O botão de voltar do mouse (o do lado, perto do polegar) é o `button` 3 nos eventos do navegador. */
const BOTAO_VOLTAR_DO_MOUSE = 3

export function emCampoDeTexto(alvo: EventTarget | null): boolean {
  return alvo instanceof HTMLElement && (alvo.isContentEditable || alvo.closest('input, textarea, select') !== null)
}

/** Uma caixa aberta por cima (a busca, uma pergunta): voltar não passa por trás dela. */
function caixaAberta(raiz: ParentNode): boolean {
  return raiz.querySelector('[role="dialog"], [role="alertdialog"], dialog[open]') !== null
}

/**
 * Voltar um passo em qualquer tela do Prelúdio (pedido de 17/11): Alt+← e o
 * botão de voltar do mouse, como no navegador. `painel` = o Prelúdio ao lado do
 * mapa: só vale o que acontece dentro dele, o resto é do mapa.
 */
export function useVoltarUmPasso(buscando: boolean, painel?: RefObject<HTMLElement | null>): void {
  const voltarUmPasso = usePreludio((estado) => estado.voltarUmPasso)
  useEffect(() => {
    const raiz = (): ParentNode => painel?.current ?? document
    const aqui = (alvo: EventTarget | null) => painel === undefined || (alvo instanceof Node && painel.current?.contains(alvo) === true)
    const aoTeclar = (evento: KeyboardEvent) => {
      if (evento.key !== 'ArrowLeft' || !evento.altKey || evento.ctrlKey || evento.metaKey || evento.shiftKey) return
      if (!aqui(evento.target) || emCampoDeTexto(evento.target) || buscando || caixaAberta(raiz())) return
      // Na captura, antes do quadro: para o tldraw, Alt+← é o ← que empurra a forma escolhida 1 px. E o WebView voltaria a página dele.
      evento.preventDefault()
      evento.stopPropagation()
      if (!evento.repeat) voltarUmPasso()
    }
    const aoSoltarBotao = (evento: MouseEvent) => {
      if (evento.button !== BOTAO_VOLTAR_DO_MOUSE || !aqui(evento.target)) return
      evento.preventDefault()
      if (buscando || caixaAberta(raiz())) return
      // O mouse não digita: o texto do campo vai para a loja antes de a página sair, como num clique em outro lugar.
      const ativo = document.activeElement
      if (ativo instanceof HTMLElement && emCampoDeTexto(ativo)) ativo.blur()
      voltarUmPasso()
    }
    window.addEventListener('keydown', aoTeclar, { capture: true })
    window.addEventListener('mouseup', aoSoltarBotao)
    return () => {
      window.removeEventListener('keydown', aoTeclar, { capture: true })
      window.removeEventListener('mouseup', aoSoltarBotao)
    }
  }, [buscando, voltarUmPasso, painel])
}
