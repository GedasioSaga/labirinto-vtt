import { useCallback, useMemo, useState } from 'react'
import type { BingoDoJogador } from '../../../player/estadoDoBingo'

const NENHUMA: ReadonlySet<number> = new Set()

/**
 * AS MARCAS DELA, que só existem nesta tela: o dedo marca e desmarca. Cartela nova começa limpa; a página que abriu no meio da
 * rodada já nasce com o que saiu antes. "Marcar sozinho" soma as bolas que chegaram à frente, e ao desligar elas ficam.
 */
export function useMarcas({ mesa, jaMarcadas }: BingoDoJogador, naFrente: readonly number[], sozinho: boolean): { marcados: ReadonlySet<number>; marcar: (numero: number) => void; guardar: () => void } {
  const chave = mesa?.minhas === undefined ? '' : `${mesa.rodada} ${mesa.sorte ?? 0}`
  const [marcas, setMarcas] = useState<{ chave: string; numeros: ReadonlySet<number> }>({ chave: '', numeros: NENHUMA })
  let agora = marcas
  if (marcas.chave !== chave) {
    agora = { chave, numeros: chave !== '' && jaMarcadas?.rodada === mesa?.rodada ? new Set(mesa?.sairam.slice(0, jaMarcadas?.bolas)) : NENHUMA }
    setMarcas(agora)
  }
  const { numeros } = agora
  const marcados = useMemo(() => (sozinho && chave !== '' ? new Set([...numeros, ...naFrente]) : numeros), [chave, naFrente, numeros, sozinho])
  const marcar = useCallback((numero: number) => {
    setMarcas((antes) => {
      const novos = new Set(antes.numeros)
      if (!novos.delete(numero)) novos.add(numero)
      return { ...antes, numeros: novos }
    })
  }, [])
  /** O que estava marcado sozinho passa a ser marca do dedo. */
  const guardar = useCallback(() => setMarcas((antes) => ({ ...antes, numeros: marcados })), [marcados])
  return { marcados, marcar, guardar }
}
