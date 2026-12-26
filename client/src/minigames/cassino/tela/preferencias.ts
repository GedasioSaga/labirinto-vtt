/** O que o cassino lembra neste aparelho: o som e a festa, ligados ou não. Sem armazenamento (aba privada), vale o padrão. */
import { useCallback, useState } from 'react'

const CHAVE = { som: 'labirinto.cassino.som', festa: 'labirinto.cassino.festa' } as const

function ler(qual: keyof typeof CHAVE): boolean {
  try {
    return window.localStorage.getItem(CHAVE[qual]) !== 'nao'
  } catch {
    return true
  }
}

export function usePreferencia(qual: keyof typeof CHAVE): [boolean, (ligado: boolean) => void] {
  const [ligado, setLigado] = useState(() => ler(qual))
  const mudar = useCallback(
    (novo: boolean) => {
      setLigado(novo)
      try {
        window.localStorage.setItem(CHAVE[qual], novo ? 'sim' : 'nao')
      } catch {
        // Sem espaço ou sem permissão: vale só nesta vez.
      }
    },
    [qual],
  )
  return [ligado, mudar]
}
