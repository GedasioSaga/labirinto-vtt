import type { ReactNode } from 'react'

interface ReguaProps {
  readonly rotulo: string
  readonly valor: number
  readonly minimo?: number
  readonly maximo?: number
  readonly passo?: number
  /** O que se lê à direita; sem ele, o valor em %. */
  readonly leitura?: ReactNode
  readonly onChange: (valor: number) => void
}

/** Uma régua numa linha: o nome, a barra e o número. */
export function Regua({ rotulo, valor, minimo = 0, maximo = 100, passo = 5, leitura, onChange }: ReguaProps) {
  return (
    <label className="lb-atm__regua">
      <span>{rotulo}</span>
      <input className="lb-range" type="range" min={minimo} max={maximo} step={passo} value={valor} onChange={(e) => onChange(Number(e.target.value))} />
      <output>{leitura ?? `${valor}%`}</output>
    </label>
  )
}
