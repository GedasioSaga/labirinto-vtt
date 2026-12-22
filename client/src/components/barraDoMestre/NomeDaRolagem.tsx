import { useState } from 'react'
import { NOME_DA_CASA_MAX, type CasaDaBarra } from '../../lib/barraDoMestre/tipos'
import { useAdventureStore } from '../../stores/adventureStore'
import { Botao } from '../grimorio/Botao'
import { CampoTexto } from '../grimorio/CampoTexto'

/** "2d6+3" vira "Ataque do goblin": só a rolagem tem nome próprio, o resto mostra o nome do alvo (22/12/2026, item 45). */
export function NomeDaRolagem({ casa, onPronto }: { casa: CasaDaBarra; onPronto: () => void }) {
  const formula = casa.acao.tipo === 'rolagem' ? casa.acao.formula : ''
  const [nome, setNome] = useState(casa.nome === formula ? '' : casa.nome)
  return (
    <form
      className="gr-pop__corpo"
      onSubmit={(evento) => {
        evento.preventDefault()
        // Vazio, a casa volta a mostrar a conta.
        useAdventureStore.getState().porNaBarra({ ...casa, nome: nome.trim() })
        onPronto()
      }}
    >
      <CampoTexto rotulo={`O que ${formula} rola`} valor={nome} onChange={setNome} placeholder="Ataque do goblin" maxLength={NOME_DA_CASA_MAX} />
      <Botao tipo="submit" variante="latao">
        Pronto
      </Botao>
    </form>
  )
}
