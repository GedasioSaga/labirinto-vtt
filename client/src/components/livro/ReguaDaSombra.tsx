import { useId } from 'react'
import type { Faixa } from '../../regras/faixa'

/** De 0,05 em 0,05 casa, e de 5 em 5%: mais fino que isto não se nota no mapa. */
const PASSO = 0.05

export const emPorCento = (n: number): string => `${Math.round(n * 100)}%`

/** O controle deslizante das sombras: o nome, o valor por extenso e a régua. */
export function ReguaDaSombra(props: { titulo: string; mostra: string; faixa: Faixa; valor: number; passo?: number; aoMudar: (valor: number) => void }) {
  const id = useId()
  return (
    <div className="lb-regua-da-chave">
      <div className="lb-section__row">
        <label className="lb-label" htmlFor={id}>
          {props.titulo}
        </label>
        <span className="lb-num">{props.mostra}</span>
      </div>
      <input
        id={id}
        className="lb-range"
        type="range"
        min={props.faixa.minimo}
        max={props.faixa.maximo}
        step={props.passo ?? PASSO}
        value={props.valor}
        aria-valuetext={props.mostra}
        onChange={(event) => props.aoMudar(Number(event.target.value))}
      />
    </div>
  )
}
