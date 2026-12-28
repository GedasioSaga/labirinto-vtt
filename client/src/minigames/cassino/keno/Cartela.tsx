import { useRef, useState, type JSX, type KeyboardEvent } from 'react'
import { MARCA_MAX, NUMEROS } from '../../../regras/cassino/keno/cartela'

/**
 * A CARTELA: o quadro do painel, com os 80 números. O dela fica vermelho; o que caiu acende em amarelo, como no mapa; o dela que
 * caiu acende com o aro. Uma parada só no Tab: as setas andam de número em número.
 */

const COLUNAS = 10
const PASSO: Readonly<Record<string, number>> = { ArrowRight: 1, ArrowLeft: -1, ArrowDown: COLUNAS, ArrowUp: -COLUNAS }
const TODOS = Array.from({ length: NUMEROS }, (_, i) => i + 1)

interface CartelaProps {
  marcados: readonly number[]
  /** Os que já caíram, na ordem. */
  sairam: readonly number[]
  /** Não dá para mexer agora: a cartela está na mesa, ou as bolas estão caindo. */
  travada: boolean
  aoTocar: (numero: number) => void
}

export function Cartela({ marcados, sairam, travada, aoTocar }: CartelaProps): JSX.Element {
  const quadro = useRef<HTMLDivElement>(null)
  /** O número que o Tab encontra: o último em que ela esteve. */
  const [aqui, setAqui] = useState(1)
  const andar = (e: KeyboardEvent<HTMLDivElement>): void => {
    const passo = PASSO[e.key]
    if (passo === undefined) return
    e.preventDefault()
    e.stopPropagation()
    const para = aqui + passo
    if (para >= 1 && para <= NUMEROS) quadro.current?.querySelector<HTMLButtonElement>(`[data-n="${para}"]`)?.focus()
  }
  return (
    <div className="kn-quadro" ref={quadro} role="group" aria-label={`Cartela: marque de 1 a ${MARCA_MAX} números`} data-travada={travada || undefined} onKeyDown={andar}>
      {TODOS.map((numero) => {
        const [meu, saiu] = [marcados.includes(numero), sairam.includes(numero)]
        return (
          <button
            key={numero} type="button" data-n={numero} data-saiu={saiu || undefined} aria-pressed={meu} aria-disabled={travada || undefined} tabIndex={numero === aqui ? 0 : -1}
            aria-label={saiu ? `${numero}, caiu` : String(numero)} onFocus={() => setAqui(numero)} onClick={() => aoTocar(numero)}
          >
            {numero}
          </button>
        )
      })}
    </div>
  )
}
