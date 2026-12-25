import { useEffect, type RefObject } from 'react'

/** O Godot só ouve o teclado com o foco no canvas dele: com o foco parado no quadro, a tecla não chega a ninguém. */
const TELA_DO_MOTOR = 'canvas'

/**
 * Entrega o teclado ao jogo do Godot (a Bolha e o Fogo), que roda num quadro da mesma origem. Sem isto, o Esc no meio da
 * partida não pausava até a jogadora clicar no jogo.
 */
export function focarOJogo(quadro: HTMLIFrameElement | null): void {
  if (quadro === null) return
  quadro.focus()
  quadro.contentDocument?.querySelector<HTMLElement>(TELA_DO_MOTOR)?.focus()
}

/**
 * Fora da partida o teclado é desta página. O motor pega o foco sozinho quando acaba de ligar, mesmo com o quadro `inert`,
 * e o Esc do convite ia para ele: cada vez que o quadro fica com o foco, ele volta para cá.
 */
export function usarTecladoForaDoJogo(quadro: RefObject<HTMLIFrameElement | null>, foraDaPartida: boolean): void {
  useEffect(() => {
    if (!foraDaPartida) return
    let espera = 0
    const devolver = (): void => {
      const alvo = quadro.current
      if (alvo === null || document.activeElement !== alvo) return
      alvo.blur()
      window.focus()
    }
    // O `blur` da janela é o aviso de que o quadro ficou com o foco; o elemento ativo só muda logo depois dele.
    const perdeu = (): void => {
      window.clearTimeout(espera)
      espera = window.setTimeout(devolver, 0)
    }
    devolver()
    window.addEventListener('blur', perdeu)
    return () => {
      window.clearTimeout(espera)
      window.removeEventListener('blur', perdeu)
    }
  }, [quadro, foraDaPartida])
}
