/** A PÁGINA FICHA COM UM PINO ABERTO: Mais escolhas no pino novo; a ficha de sempre, com o convite para virar um dos novos, no pino de antes. */
import { createContext, useContext, type ReactNode } from 'react'
import { usePinoNovoAberto } from './CartaoDoPino'
import { FichaDoPinoNovo, VirarUmDosNovos, type AcoesDaFicha } from './FichaDoPinoNovo'

/** O "Experimentar" mora no App, que é quem fala com a sala e com a Visão de jogador. Sem ele, o botão não aparece. */
export const AcoesDosPinos = createContext<AcoesDaFicha>({ salaAberta: false })

export function FichaDoPinoAberto({ pinId, deAntes }: { pinId: string; deAntes: ReactNode }) {
  const novo = usePinoNovoAberto()
  const acoes = useContext(AcoesDosPinos)
  if (novo !== null) return <FichaDoPinoNovo key={novo.id} pin={novo} recursos={deAntes} {...acoes} />
  return (
    <>
      <VirarUmDosNovos pinId={pinId} />
      {deAntes}
    </>
  )
}
