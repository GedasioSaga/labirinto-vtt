/**
 * A ALTURA NA TELA DE QUEM VOA (29/12/2026): as três paradas do dirigível, do balão e do planador, empilhadas como elas são no ar. Quem dirige
 * e pode mudar toca na parada; quem só vai a bordo lê onde está. O mestre confere o pouso e responde pelo recado do volante.
 */
import { POR_QUE_NAO_SOBE } from '../../regras/veiculo/caido'
import { NOMES_DOS_NIVEIS, ROTULO_DO_NIVEL, type NivelDoVoo } from '../../regras/veiculo/noAr'
import './altura.css'

/** De cima para baixo, como no céu. */
const DE_CIMA = [...NOMES_DOS_NIVEIS].reverse()

interface Props {
  readonly agora: NivelDoVoo
  /** `null` = ela não muda: só lê. */
  readonly mudar: ((nivel: NivelDoVoo) => void) | null
  readonly esperando: boolean
  /** Ele está destruído: ninguém muda a altura, e a tela diz por quê. */
  readonly caido: boolean
}

export function AlturaDoVeiculo({ agora, mudar, esperando, caido }: Props) {
  if (mudar === null)
    return (
      <span className="lb-volante-dela__espera" role="status">
        Altura: {ROTULO_DO_NIVEL[agora].toLowerCase()}
        {caido && `. ${POR_QUE_NAO_SOBE}`}
      </span>
    )
  return (
    <div className="lb-altura-dela" role="group" aria-label="Altura do veículo">
      {DE_CIMA.map((nivel) => (
        <button
          key={nivel}
          type="button"
          aria-pressed={nivel === agora}
          aria-disabled={esperando}
          onClick={() => {
            if (nivel !== agora && !esperando) mudar(nivel)
          }}
        >
          {nivel === 'pousado' && agora !== 'pousado' ? 'Pousar' : ROTULO_DO_NIVEL[nivel]}
        </button>
      ))}
    </div>
  )
}
