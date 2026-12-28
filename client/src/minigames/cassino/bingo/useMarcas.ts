import { useCallback, useMemo, useState } from 'react'
import type { BingoDoJogador, BolasDaCasa } from '../../../player/estadoDoBingo'

const NENHUMA: ReadonlySet<number> = new Set()

interface Marcas {
  chave: string
  numeros: ReadonlySet<number>
  /** A última lista da casa já somada: o que ela tirar depois não volta. */
  daCasa: BolasDaCasa | undefined
}

/**
 * AS MARCAS DELA, que só existem nesta tela: o dedo marca e desmarca. Cartela nova começa limpa; o que saiu com ela fora entra
 * por cima do que ela já tinha marcado. "Marcar sozinho" soma as bolas que chegaram à frente, e ao desligar elas ficam.
 */
export function useMarcas({ mesa, jaMarcadas }: BingoDoJogador, naFrente: readonly number[], sozinho: boolean): { marcados: ReadonlySet<number>; marcar: (numero: number) => void; guardar: () => void } {
  const chave = mesa?.minhas === undefined ? '' : `${mesa.rodada} ${mesa.sorte ?? 0}`
  const daCasa = chave !== '' && jaMarcadas?.rodada === mesa?.rodada ? jaMarcadas : undefined
  const [marcas, setMarcas] = useState<Marcas>({ chave: '', numeros: NENHUMA, daCasa: undefined })
  let agora = marcas
  if (marcas.chave !== chave || marcas.daCasa !== daCasa) {
    const dela = marcas.chave === chave ? marcas.numeros : NENHUMA
    agora = { chave, numeros: daCasa === undefined ? dela : new Set([...dela, ...daCasa.numeros]), daCasa }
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
