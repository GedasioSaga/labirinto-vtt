import { useId } from 'react'
import { OUVIR_PORTAS_CASAS, type PercebemDoMundo } from '../../regras/mundoQueMuda'
import { Toggle } from '../Toggle'
import { FichaDaPagina } from './FichaDaPagina'

/**
 * O MUNDO QUE MUDA, "O que os jogadores percebem" (cartão do protótipo, `docs/design/imersao/mundo/paineis.js`), em
 * Livro › Aventura, logo depois do Estado do mundo: vale no prédio todo, seja qual for a alavanca. "Avisar quando a luz
 * muda" e "Ouvem portas até" (0 = não ouvem) mudam o recado de cada jogadora (`recadosDaFicha`). Grava na aventura.
 */
export interface PercebemDoMundoFichaProps {
  percebem: PercebemDoMundo
  onChange: (percebem: PercebemDoMundo) => void
}

function textoDasCasas(casas: number): string {
  if (casas === 0) return 'não ouvem'
  return casas === 1 ? '1 casa' : `${casas} casas`
}

export function PercebemDoMundoFicha({ percebem, onChange }: PercebemDoMundoFichaProps) {
  const ids = useId()
  const casas = textoDasCasas(percebem.ouvirCasas)
  return (
    <FichaDaPagina id="percebem-do-mundo" titulo="O que os jogadores percebem" icone="som" padrao={false}>
      <p className="lb-field__hint">No prédio todo, seja qual for a alavanca.</p>
      <Toggle label="Avisar quando a luz muda" checked={percebem.luz} onChange={(luz) => onChange({ ...percebem, luz })} />
      <div className="lb-field">
        <div className="lb-section__row">
          <label className="lb-label" htmlFor={`${ids}-ouvir`}>
            Ouvem portas até
          </label>
          <span className="lb-num">{casas}</span>
        </div>
        <input
          id={`${ids}-ouvir`}
          className="lb-range"
          type="range"
          min={OUVIR_PORTAS_CASAS.minimo}
          max={OUVIR_PORTAS_CASAS.maximo}
          step={1}
          value={percebem.ouvirCasas}
          aria-valuetext={casas}
          onChange={(event) => onChange({ ...percebem, ouvirCasas: Number(event.target.value) })}
        />
      </div>
      <p className="lb-field__hint">Passagem secreta nunca avisa ninguém.</p>
    </FichaDaPagina>
  )
}
