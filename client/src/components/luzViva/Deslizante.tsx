import type { ReactNode } from 'react'

interface DeslizanteProps {
  id: string
  rotulo: string
  valor: number
  /** O valor como o painel o mostra, e como o leitor de tela o diz. */
  texto: string
  faixa: { readonly minimo: number; readonly maximo: number; readonly passo: number }
  disabled?: boolean
  onChange: (valor: number) => void
  children?: ReactNode
}

/** Um deslizante dos painéis da luz: o nome e o valor em cima, a barra embaixo. Quem chama dá o `.lb-field` em volta. */
export function Deslizante({ id, rotulo, valor, texto, faixa, disabled = false, onChange, children }: DeslizanteProps) {
  return (
    <>
      <div className="lb-section__row">
        <label className="lb-label" htmlFor={id}>
          {rotulo}
        </label>
        <span className="lb-num">{texto}</span>
      </div>
      <input id={id} className="lb-range" type="range" min={faixa.minimo} max={faixa.maximo} step={faixa.passo} value={valor} disabled={disabled} aria-valuetext={texto} onChange={(event) => onChange(Number(event.target.value))} />
      {children}
    </>
  )
}
