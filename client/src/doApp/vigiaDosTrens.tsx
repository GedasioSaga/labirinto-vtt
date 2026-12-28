/** TREM (28/12/2026): conta ao relógio dos trens quais cenas o mestre pausou. Sem desenho, montado sempre na tela do editor. */
import { useEffect } from 'react'
import { useTrensStore } from '../stores/trensStore'

export function VigiaDosTrens({ pausadas }: { pausadas: ReadonlySet<string> }) {
  useEffect(() => useTrensStore.getState().definirPausadas(pausadas), [pausadas])
  return null
}
