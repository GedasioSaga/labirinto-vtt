import { useEffect, useState } from 'react'

export const RECADO_NA_TELA_MS = 4500

/** O recado some sozinho; cada `n` novo aparece de novo, mesmo com o mesmo texto. */
export function useRecado<A extends { readonly n: number }>(aviso: A | undefined): A | null {
  const [visto, setVisto] = useState(0)
  useEffect(() => {
    if (aviso === undefined) return undefined
    const relogio = window.setTimeout(() => setVisto(aviso.n), RECADO_NA_TELA_MS)
    return () => window.clearTimeout(relogio)
  }, [aviso])
  return aviso === undefined || aviso.n <= visto ? null : aviso
}
