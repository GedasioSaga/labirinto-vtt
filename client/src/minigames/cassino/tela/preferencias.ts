/** O que o cassino lembra neste aparelho: o som, a festa e a marca automática do bingo. Sem armazenamento (aba privada), vale o padrão. */
import { useCallback, useState } from 'react'

const CHAVE = { som: 'labirinto.cassino.som', festa: 'labirinto.cassino.festa', marcarSozinho: 'labirinto.cassino.bingo.marcarSozinho' } as const
/** De fábrica no bingo quem marca é o dedo: é essa a graça. */
const PADRAO: Readonly<Record<keyof typeof CHAVE, boolean>> = { som: true, festa: true, marcarSozinho: false }

function ler(qual: keyof typeof CHAVE): boolean {
  try {
    const guardado = window.localStorage.getItem(CHAVE[qual])
    return guardado === null ? PADRAO[qual] : guardado !== 'nao'
  } catch {
    return PADRAO[qual]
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
