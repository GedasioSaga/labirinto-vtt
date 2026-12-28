import { useEffect, useRef } from 'react'
import { criarSomDaViagem, type SomDaViagem } from '../../lib/sons/viagem/somDaViagem'
import { familiaDoFundo } from '../../regras/fundoDaCena'
import type { ViagemDaCena } from '../../regras/veiculo/viagem'

/** O SOM DA VIAGEM na tela da jogadora: sem desenho. Segue o que o mestre mandou (`fundo.viagem`) e o fundo da cena. */
export function SomDaViagemDela({ viagem, paisagem }: { viagem: ViagemDaCena | undefined; paisagem: string | undefined }) {
  const som = useRef<SomDaViagem | null>(null)
  useEffect(() => {
    const novo = criarSomDaViagem()
    som.current = novo
    return () => {
      som.current = null
      novo.destruir()
    }
  }, [])
  useEffect(() => som.current?.atualizar(viagem ?? null, familiaDoFundo(paisagem)), [viagem, paisagem])
  return null
}
