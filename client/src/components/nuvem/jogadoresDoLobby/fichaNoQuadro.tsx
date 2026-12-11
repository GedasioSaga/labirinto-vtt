import { useId, useState } from 'react'
import type { ContaDeJogador } from '../../../lib/contasDosJogadores'
import type { Personagem } from '../../../lib/personagem'
import { iniciais } from '../textosDoLobby'

interface FichaNoQuadroProps {
  ficha: Personagem
  contas: readonly ContaDeJogador[]
  /** Acabou de trocar de dono: entra na lista nova com movimento. */
  chegou: boolean
  onTrocarDono: (fichaId: string, contaId: string | null) => Promise<void>
}

/** O cartão: `data-ficha` é por onde o arrasto o acha; a alça é o único ponto que levanta o papel no toque. */
export function FichaNoQuadro({ ficha, contas, chegou, onTrocarDono }: FichaNoQuadroProps) {
  const id = useId()
  const [trocando, setTrocando] = useState(false)
  const atual = ficha.dono !== undefined && contas.some((conta) => conta.id === ficha.dono) ? ficha.dono : ''
  const nota = atual === '' && ficha.nomeDoJogador !== undefined && ficha.nomeDoJogador !== '' ? `Na ficha: ${ficha.nomeDoJogador}, sem conta` : null
  return (
    <li className="jl-ficha" data-ficha={ficha.id} data-trocando={trocando || undefined} data-chegou={chegou || undefined}>
      <span className="jl-ficha__ret" aria-hidden="true">
        {iniciais(ficha.nome)}
      </span>
      <span className="jl-ficha__nome" title={ficha.nome}>
        {ficha.nome}
      </span>
      <span className="jl-alca" aria-hidden="true" title="Arraste até um jogador">
        <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round">
          <path d="M9 6h.01M15 6h.01M9 12h.01M15 12h.01M9 18h.01M15 18h.01" />
        </svg>
      </span>
      <span className="jl-ficha__dono">
        <label className="jl-ficha__rot" htmlFor={`${id}-dono`}>
          Dono<span className="lby-sr"> de {ficha.nome}</span>
        </label>
        <select
          id={`${id}-dono`}
          className="jl-dono"
          value={atual}
          disabled={trocando}
          onChange={(event) => {
            const contaId = event.target.value === '' ? null : event.target.value
            setTrocando(true)
            void onTrocarDono(ficha.id, contaId).finally(() => setTrocando(false))
          }}
        >
          <option value="">Sem dono</option>
          {contas.map((conta) => (
            <option key={conta.id} value={conta.id}>
              {conta.nome}
            </option>
          ))}
        </select>
      </span>
      {nota !== null && <span className="jl-ficha__nota">{nota}</span>}
    </li>
  )
}
