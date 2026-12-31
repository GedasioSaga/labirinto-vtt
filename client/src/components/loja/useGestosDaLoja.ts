import { useRef } from 'react'
import { useMapStore } from '../../stores/mapStore'
import type { ChaveDaRegra, LojaDoMestre, RegraEscolhida } from '../../types/mapa/loja'

export interface GestosDaLoja {
  /** `passo`: o nome do controle, quando ele muda o valor várias vezes no mesmo gesto. */
  mudar: (troca: (loja: LojaDoMestre) => LojaDoMestre, passo?: string) => void
  mudarRegra: (chave: ChaveDaRegra, nova: RegraEscolhida, passo?: string) => void
  /** Desfaz (ou refaz) um gesto daqui. `false` = não há mais nenhum. */
  andar: (refazer: boolean) => boolean
}

/**
 * Os gestos desta tela, e o Ctrl+Z dela: não passa do que foi feito aqui, porque o resto do mapa está atrás da janela. Conta os gestos, e não
 * o tamanho do histórico, que para de crescer no teto.
 */
export function useGestosDaLoja(pinId: string): GestosDaLoja {
  const gestos = useRef({ feitos: 0, desfeitos: 0 })
  const contando = (gesto: () => void): void => {
    const { past, map } = useMapStore.getState()
    gesto()
    const depois = useMapStore.getState()
    if (depois.map === map) return
    // O gesto que continua o de antes (a faixa arrastada) é o mesmo passo do desfazer.
    const { feitos } = gestos.current
    gestos.current = { feitos: depois.past === past ? Math.max(1, feitos) : feitos + 1, desfeitos: 0 }
  }
  return {
    mudar: (troca, passo) => contando(() => useMapStore.getState().mudarALoja(pinId, troca, passo)),
    mudarRegra: (chave, nova, passo) => contando(() => useMapStore.getState().mudarRegraDaLoja(pinId, chave, nova, passo)),
    andar(refazer) {
      const { feitos, desfeitos } = gestos.current
      if ((refazer ? desfeitos : feitos) === 0) return false
      const { undo, redo, past } = useMapStore.getState()
      if (refazer) redo()
      else undo()
      if (useMapStore.getState().past === past) return false
      const passo = refazer ? 1 : -1
      gestos.current = { feitos: feitos + passo, desfeitos: desfeitos - passo }
      return true
    },
  }
}
