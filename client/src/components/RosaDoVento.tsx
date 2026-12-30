import type { ReactNode } from 'react'
import { DIRECOES_DO_VENTO } from '../lib/ventoDaCena'
import type { DirecaoDoVento } from '../types/mapa/ambiente'
import './rosaDoVento.css'

const SETAS: Record<DirecaoDoVento, { seta: string; nome: string }> = {
  NO: { seta: '↖', nome: 'Para cima e à esquerda' },
  N: { seta: '↑', nome: 'Para cima' },
  NE: { seta: '↗', nome: 'Para cima e à direita' },
  O: { seta: '←', nome: 'Para a esquerda' },
  L: { seta: '→', nome: 'Para a direita' },
  SO: { seta: '↙', nome: 'Para baixo e à esquerda' },
  S: { seta: '↓', nome: 'Para baixo' },
  SE: { seta: '↘', nome: 'Para baixo e à direita' },
}

interface RosaDoVentoProps {
  rotulo: string
  /** `null` = o do meio. */
  direcao: DirecaoDoVento | null
  onEscolher: (direcao: DirecaoDoVento) => void
  /** O botão do meio: nenhuma das oito (o vento da cena). Ausente = o meio fica vazio. */
  meio?: { readonly nome: string; readonly onEscolher: () => void }
}

/** As oito direções do vento em volta do meio: a do Ambiente e a da fumaça de cada peça. */
export function RosaDoVento({ rotulo, direcao, onEscolher, meio }: RosaDoVentoProps) {
  const casas: Array<DirecaoDoVento | null> = [...DIRECOES_DO_VENTO.slice(0, 4), null, ...DIRECOES_DO_VENTO.slice(4)]
  const botao = (nome: string, marcado: boolean, escolher: () => void, dentro: ReactNode) => (
    <button key={nome} type="button" role="radio" aria-checked={marcado} aria-label={nome} title={nome} className="lb-seg__option" onClick={escolher}>
      {dentro}
    </button>
  )
  return (
    <div role="radiogroup" aria-label={rotulo} className="rosa-do-vento">
      {casas.map((casa) => {
        if (casa !== null) return botao(SETAS[casa].nome, direcao === casa, () => onEscolher(casa), SETAS[casa].seta)
        if (meio === undefined) return <span key="meio" aria-hidden="true" />
        return botao(meio.nome, direcao === null, meio.onEscolher, <span className="rosa-do-vento__meio" aria-hidden="true" />)
      })}
    </div>
  )
}
