import { useId } from 'react'
import { chaveDoNome, jaVe } from '../../regras/quadro/estado'
import { alternandoNome } from '../../regras/quadro/doMestre'
import type { QuemVeNoQuadro } from '../../types/mapa/quadro'

interface QuemVeProps {
  vistoPor: QuemVeNoQuadro | undefined
  /** As pessoas que dá para escolher; vazia = ninguém na mesa nem no quadro. */
  nomes: readonly string[]
  aoMudar: (vistoPor: QuemVeNoQuadro | undefined) => void
}

/** "QUEM VÊ" de cada coisa do quadro: só o mestre, todos, ou cada pessoa pelo nome. Cada toque é um passo do Ctrl+Z. */
export function QuemVe({ vistoPor, nomes, aoMudar }: QuemVeProps) {
  const rotulo = useId()
  return (
    <div className="gr-campo">
      <span className="gr-campo__rot" id={rotulo}>
        Quem vê
      </span>
      <div className="gr-chips" role="group" aria-labelledby={rotulo}>
        <button type="button" className="gr-chip" aria-pressed={vistoPor === undefined} onClick={() => aoMudar(undefined)}>
          Só você
        </button>
        <button type="button" className="gr-chip" aria-pressed={vistoPor === 'todos'} onClick={() => aoMudar('todos')}>
          Todos
        </button>
        {nomes.map((nome) => (
          <button key={nome} type="button" className="gr-chip" aria-pressed={Array.isArray(vistoPor) && jaVe(vistoPor, chaveDoNome(nome))} onClick={() => aoMudar(alternandoNome(vistoPor, nome))}>
            {nome}
          </button>
        ))}
      </div>
      {nomes.length === 0 && <p className="gr-nota">Abra a mesa para escolher uma pessoa.</p>}
    </div>
  )
}
