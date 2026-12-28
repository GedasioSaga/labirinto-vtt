/**
 * TREM (28/12/2026): conta ao relógio dos trens que o editor está na tela e quais cenas o mestre pausou. Sem desenho, montado sempre na
 * tela do editor. No menu nenhum trem anda: as jogadoras seguiriam vendo, e o passo dado depois de gravar sujaria o mapa.
 */
import { useEffect } from 'react'
import { useTrensStore } from '../stores/trensStore'

export function VigiaDosTrens({ pausadas }: { pausadas: ReadonlySet<string> }) {
  useEffect(() => useTrensStore.getState().definirPausadas(pausadas), [pausadas])
  useEffect(() => {
    const { definirNoEditor } = useTrensStore.getState()
    definirNoEditor(true)
    return () => definirNoEditor(false)
  }, [])
  return null
}
