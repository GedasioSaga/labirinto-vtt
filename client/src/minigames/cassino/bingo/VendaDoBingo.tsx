import type { JSX } from 'react'
import { CARTELAS_MAX } from '../../../regras/cassino/bingo/cartela'
import { fichas } from './textos'

/** A VENDA: quantas cartelas ela quer nesta rodada. Tocar já pede; as cartelas chegam do mestre, e até fechar ela troca ou devolve. */

const QUANTAS = Array.from({ length: CARTELAS_MAX }, (_, i) => i + 1)

interface VendaDoBingoProps {
  /** As que ela tem, ou acabou de pedir. */
  tenho: number
  /** O preço de cada uma. `null` = de graça, ou é o mestre. */
  preco: number | null
  travada: boolean
  aoPedir: (quantas: number, trocar: boolean) => void
}

export function VendaDoBingo({ tenho, preco, travada, aoPedir }: VendaDoBingoProps): JSX.Element {
  return (
    <div className="bg-venda">
      <div role="radiogroup" aria-label="Quantas cartelas">
        {QUANTAS.map((n) => (
          <button key={n} type="button" role="radio" aria-checked={n === tenho} disabled={travada} onClick={() => aoPedir(n, false)}>
            <strong>{n}</strong>
            <span>{preco === null ? (n === 1 ? 'cartela' : 'cartelas') : fichas(n * preco)}</span>
          </button>
        ))}
      </div>
      <div>
        <button type="button" className="cas-pequeno" disabled={travada || tenho === 0} onClick={() => aoPedir(tenho, true)}>Trocar as cartelas</button>
        <button type="button" className="cas-pequeno" disabled={travada || tenho === 0} onClick={() => aoPedir(0, false)}>Devolver</button>
      </div>
    </div>
  )
}
