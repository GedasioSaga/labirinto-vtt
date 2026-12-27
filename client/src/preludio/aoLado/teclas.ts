import { useEffect, type RefObject } from 'react'
import { usePainelAoLado } from './estado'

/**
 * AS TECLAS DO PAINEL AO LADO DO MAPA. Os atalhos do editor ouvem na janela
 * inteira: sem isto, o Delete no Fluxo apagava também a peça escolhida no mapa,
 * e cada letra trocava de ferramenta. A tecla que nasce no painel para no
 * documento; a que nasce no mapa nunca passa por aqui.
 */
const PAINEL = '[data-preludio-ao-lado]'

/** Pelo caminho do evento, e não pelo alvo: a tecla pode ter tirado da tela o próprio elemento que a recebeu (apagar uma caixa). */
function nasceuNo(painel: HTMLElement | null, evento: Event): boolean {
  return painel !== null && evento.composedPath().includes(painel)
}

/** Salvar e abrir o mapa valem de qualquer lugar da tela. */
function ehDoPrograma(evento: KeyboardEvent): boolean {
  if (!(evento.ctrlKey || evento.metaKey) || evento.altKey || evento.shiftKey) return false
  const tecla = evento.key.toLowerCase()
  return tecla === 's' || tecla === 'o'
}

/**
 * A tecla sem dono (nenhum controle em foco) é desta página do Prelúdio? Na
 * tela cheia e na janela, sim: o alvo é o `body`. Ao lado do mapa o `body` é do
 * mapa, e a página só recebe a tecla com o foco no próprio painel.
 */
export function teclaSemDonoEDaqui(alvo: Element, raiz: Element | null): boolean {
  if (raiz === null) return false
  const painel = raiz.closest(PAINEL)
  return painel === null ? alvo === document.body : alvo === painel
}

/** `ehDaqui` = o atalho do próprio painel, que também vale com o foco dentro dele. */
export function useTeclasDoPainel(painel: RefObject<HTMLElement | null>, ehDaqui: (evento: KeyboardEvent) => boolean): void {
  useEffect(() => {
    // O que estava em foco saiu da tela (apagou a caixa, fechou a pergunta): o foco cairia no mapa, e o Ctrl+Z seguinte desfaria nele.
    // Na descida do evento (`capture`): o Fluxo segura a própria tecla, e na volta ela não chegaria aqui.
    const segurarOFoco = (evento: Event) => {
      if (!nasceuNo(painel.current, evento)) return
      requestAnimationFrame(() => {
        if (document.activeElement === document.body && usePainelAoLado.getState().aberto) painel.current?.focus({ preventScroll: true })
      })
    }
    const aoTeclar = (evento: KeyboardEvent) => {
      if (nasceuNo(painel.current, evento) && !ehDoPrograma(evento) && !ehDaqui(evento)) evento.stopPropagation()
    }
    let espaco = false
    const aoSegurarEspaco = (evento: KeyboardEvent) => {
      if (evento.key === ' ') espaco = evento.type === 'keydown'
    }
    // O mapa é um `<canvas>`, que não recebe foco: sem soltar o do painel, clicar no mapa não devolvia as teclas a ele.
    const aoPressionar = (evento: PointerEvent) => {
      if (!(evento.target instanceof HTMLCanvasElement) || nasceuNo(painel.current, evento)) return
      const ativo = document.activeElement
      if (!(ativo instanceof HTMLElement) || painel.current?.contains(ativo) !== true) return
      // Espaço já apertado (arrastar a vista): ele foi ao painel, e sem isto o arrasto movia a ficha embaixo do ponteiro.
      const passar = (para: HTMLElement, tipo: 'keydown' | 'keyup') => para.dispatchEvent(new KeyboardEvent(tipo, { key: ' ', code: 'Space', bubbles: true, cancelable: true }))
      const segurando = espaco
      if (segurando) passar(ativo, 'keyup')
      ativo.blur()
      if (segurando) passar(document.body, 'keydown')
    }
    document.addEventListener('keydown', aoSegurarEspaco, true)
    document.addEventListener('keyup', aoSegurarEspaco, true)
    document.addEventListener('keydown', aoTeclar)
    document.addEventListener('keydown', segurarOFoco, true)
    document.addEventListener('click', segurarOFoco, true)
    document.addEventListener('pointerdown', aoPressionar, true)
    return () => {
      document.removeEventListener('keydown', aoSegurarEspaco, true)
      document.removeEventListener('keyup', aoSegurarEspaco, true)
      document.removeEventListener('keydown', aoTeclar)
      document.removeEventListener('keydown', segurarOFoco, true)
      document.removeEventListener('click', segurarOFoco, true)
      document.removeEventListener('pointerdown', aoPressionar, true)
    }
  }, [painel, ehDaqui])
}
