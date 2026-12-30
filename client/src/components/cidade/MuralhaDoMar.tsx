import { useObraDaCidade } from '../../stores/cidade/obra'
import { Chave } from './Escolha'

/** A cidade com mar tem uma muralha ou nenhuma: uma chave só, no lugar do grupo de três da murada. */
export function MuralhaDoMar({ ajuda }: { readonly ajuda: string }) {
  const muralhas = useObraDaCidade((s) => s.escolhas.muralhas)
  const mudarEscolhas = useObraDaCidade((s) => s.mudarEscolhas)
  return <Chave nome="Muralha" ajuda={ajuda} valor={muralhas > 0} aoMudar={(ligada) => mudarEscolhas({ muralhas: ligada ? 1 : 0 })} />
}
