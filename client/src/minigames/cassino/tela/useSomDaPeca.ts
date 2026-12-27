import { useCallback, useEffect, useRef } from 'react'
import { estaCalado, usePreferenciaDoCanal, useSomStore } from '../../../stores/somStore'
import { ganhoDaMesa } from '../../danca/tela/audioDaDanca'
import { abrirSom, type SomDaMaquina } from './audio'

/** O som da peça aberta, no volume dos efeitos. Nasce no primeiro gesto e fecha com a tela. `null` = calado. */
export function useSomDaPeca(forca: number, ligado: boolean): () => SomDaMaquina | null {
  const { volume, mudo } = usePreferenciaDoCanal('efeitos')
  const somAtivo = ligado && forca > 0 && !estaCalado({ volume, mudo })
  const ganho = somAtivo ? ganhoDaMesa({ volume, mudo }) * (forca / 100) : 0
  const somRef = useRef<SomDaMaquina | null>(null)
  const ganhoRef = useRef(ganho)
  const som = useCallback((): SomDaMaquina | null => {
    if (ganhoRef.current === 0) return null
    somRef.current ??= abrirSom(ganhoRef.current)
    somRef.current?.retomar()
    return somRef.current
  }, [])
  useEffect(() => {
    ganhoRef.current = ganho
    somRef.current?.definirGanho(ganho)
  }, [ganho])
  useEffect(
    () => () => {
      somRef.current?.fechar()
      somRef.current = null
    },
    [],
  )
  useEffect(() => {
    if (somAtivo) useSomStore.getState().fazerSoar(['efeitos'])
  }, [somAtivo])
  return som
}
