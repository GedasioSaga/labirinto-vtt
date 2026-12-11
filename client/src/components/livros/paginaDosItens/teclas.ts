import { useMundoDoLivroStore } from '../../../stores/mundoDoLivroStore'

/* Quando as teclas da biblioteca valem. Saiu do `PaginaItens.tsx` (Fase 3 da arrumação). */

/** Tecla vinda de um campo de texto (a busca, uma janela): os atalhos de letra não valem ali. */
export function deCampo(alvo: EventTarget | null): boolean {
  return alvo instanceof HTMLElement && (alvo.isContentEditable || alvo.closest('input, textarea, select') !== null)
}

/** Uma janela por cima (a do editor, a do Acervo) ou a ficha aberta: a página não responde às teclas. */
export function comJanelaPorCima(): boolean {
  return useMundoDoLivroStore.getState().fichaAberta !== null || document.querySelector('.mu-modal-fundo, dialog[open]') !== null
}
