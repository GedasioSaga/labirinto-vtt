import { useEffect, useRef } from 'react'
import type { Mao } from './mao'

/** O quadro mais longo que a mão conta de uma vez (aba escondida, engasgo): o mesmo teto do relógio das telas. */
const QUADRO_MAX_MS = 100

/**
 * Liga a mão da demonstração à tela do tipo: a cada quadro ela olha a partida de agora (`ler`) e o gesto passa pelas mesmas
 * funções do mouse e do teclado (`fazer`). Desligada, nem o relógio existe.
 */
export function useMaoDaDemonstracao<P, G>(ligada: boolean, criar: () => Mao<P, G>, ler: () => P, fazer: (gesto: G) => void): void {
  const agora = useRef({ ler, fazer })
  useEffect(() => {
    agora.current = { ler, fazer }
  })
  useEffect(() => {
    if (!ligada) return
    const mao = criar()
    let id = 0
    let antes: number | null = null
    const quadro = (t: number) => {
      const dt = antes === null ? 0 : Math.min(QUADRO_MAX_MS, t - antes)
      antes = t
      if (dt > 0) {
        const gesto = mao(agora.current.ler(), dt)
        if (gesto !== null) agora.current.fazer(gesto)
      }
      id = window.requestAnimationFrame(quadro)
    }
    id = window.requestAnimationFrame(quadro)
    return () => window.cancelAnimationFrame(id)
  }, [ligada, criar])
}
