import type { ReactNode } from 'react'

export const quadrados = (v: number): string => `${v.toLocaleString('pt-BR')} ${v === 1 ? 'quadrado' : 'quadrados'}`

/** Uma medida da mão, em quadrados: vale na hora, sem passar pelo mapa nem pelo desfazer. */
export function ReguaDeMedida({ id, rotulo, faixa, valor, aoMudar, children }: {
  readonly id: string
  readonly rotulo: string
  readonly faixa: { readonly min: number; readonly max: number; readonly passo: number }
  readonly valor: number
  readonly aoMudar: (valor: number) => void
  readonly children?: ReactNode
}) {
  return (
    <div className="lb-field">
      <label className="lb-label lb-cidade-titulo" htmlFor={id}>
        {rotulo}
        <output>{quadrados(valor)}</output>
      </label>
      <input id={id} className="lb-range" type="range" min={faixa.min} max={faixa.max} step={faixa.passo} value={valor} aria-valuetext={quadrados(valor)} onChange={(evento) => aoMudar(evento.target.valueAsNumber)} />
      {children}
    </div>
  )
}
