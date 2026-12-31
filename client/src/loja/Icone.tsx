import { TRACOS, type NomeDoIcone } from './palco/tracos'

export function Icone({ nome }: { nome: NomeDoIcone }) {
  return (
    <svg className="ic" viewBox="0 0 24 24" aria-hidden="true">
      {TRACOS[nome].map((d) => <path key={d} d={d} />)}
    </svg>
  )
}

/** Um valor em moedas: a moeda desenhada e o número. */
export function Moedas({ valor, grande = false }: { valor: number; grande?: boolean }) {
  return (
    <span className={`moedas${grande ? ' moedas--grande' : ''}`} aria-label={`${valor} ${valor === 1 ? 'moeda' : 'moedas'}`}>
      <i className="moeda" /><span>{valor}</span>
    </span>
  )
}
