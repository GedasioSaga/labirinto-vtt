import { useState, type CSSProperties, type JSX, type KeyboardEvent } from 'react'
import { CENTRO, LADO, LETRAS, lugaresPremiados, type CartelaDoBingo, type PremioDoBingo } from '../../../regras/cassino/bingo/cartela'

/**
 * AS CARTELAS DELA, de papel: o dedo carimba o número, tenha ele saído ou não, em todas as cartelas de uma vez. A casa não
 * avisa quem esqueceu de marcar; quem confere o grito é o mestre, pelo que saiu do globo.
 */

interface CartelasProps {
  cartelas: readonly CartelaDoBingo[]
  marcados: ReadonlySet<number>
  /** O prêmio que ela acabou de levar: acende só a cartela que o fechou. */
  premiada?: { premio: PremioDoBingo; sairam: ReadonlySet<number> }
  aoTocar: (numero: number) => void
}

/** Cada carimbo sai um pouco torto, sempre do mesmo jeito para o mesmo número. */
const torto = (numero: number): number => ((numero * 37) % 31) - 15
/** A cartela guarda por coluna; o papel se lê por fileira. */
const POR_FILEIRA = Array.from({ length: LADO * LADO }, (_, i) => (i % LADO) * LADO + Math.floor(i / LADO))
const PASSO: Readonly<Record<string, number>> = { ArrowRight: 1, ArrowLeft: -1, ArrowDown: LADO, ArrowUp: -LADO }

function Cartela({ cartela, qual, quantas, marcados, premiada, aoTocar }: Omit<CartelasProps, 'cartelas'> & { cartela: CartelaDoBingo; qual: number; quantas: number }): JSX.Element {
  // Uma parada do Tab por cartela; dentro dela andam as setas.
  const [foco, setFoco] = useState(0)
  const acesos = premiada === undefined ? null : lugaresPremiados(cartela, premiada.sairam, premiada.premio)
  const andar = (e: KeyboardEvent<HTMLDivElement>): void => {
    const passo = PASSO[e.key]
    if (passo === undefined) return
    e.preventDefault()
    e.stopPropagation()
    let para = foco + passo
    if (POR_FILEIRA[para] === CENTRO) para += passo
    // Para os lados, a seta não pula de fileira.
    if (para < 0 || para >= POR_FILEIRA.length || (Math.abs(passo) === 1 && Math.floor(para / LADO) !== Math.floor(foco / LADO))) return
    setFoco(para)
    e.currentTarget.querySelector<HTMLElement>(`[data-casa="${para}"]`)?.focus()
  }
  return (
    <div className="bg-cartela" role="group" aria-label={quantas === 1 ? 'Sua cartela' : `Cartela ${qual + 1} de ${quantas}`} onKeyDown={andar}>
      {LETRAS.map((letra) => <b key={letra} data-letra={letra} aria-hidden="true">{letra}</b>)}
      {POR_FILEIRA.map((lugar, casa) => {
        const numero = cartela[lugar]
        const acende = acesos?.includes(lugar) || undefined
        if (numero === 0) return <span key={lugar} className="bg-livre" data-acende={acende} aria-label="Centro livre"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2.6l2.9 6.2 6.7.8-5 4.6 1.4 6.7-6-3.4-6 3.4 1.4-6.7-5-4.6 6.7-.8Z" /></svg></span>
        return (
          <button
            key={lugar} type="button" data-n={numero} data-casa={casa} data-acende={acende} aria-pressed={marcados.has(numero)} tabIndex={casa === foco ? 0 : -1}
            style={{ '--torto': `${torto(numero)}deg` } as CSSProperties} onFocus={() => setFoco(casa)} onClick={() => aoTocar(numero)}
          >
            {numero}
          </button>
        )
      })}
    </div>
  )
}

export function CartelasDoBingo({ cartelas, ...resto }: CartelasProps): JSX.Element {
  return (
    <div className="bg-cartelas" data-quantas={cartelas.length}>
      {cartelas.map((cartela, i) => <Cartela key={`${i} ${cartela[0]} ${cartela[1]}`} cartela={cartela} qual={i} quantas={cartelas.length} {...resto} />)}
    </div>
  )
}
