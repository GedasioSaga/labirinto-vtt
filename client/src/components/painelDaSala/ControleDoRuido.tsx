import { NOISE_RANGE_OPTIONS } from '../../lib/noise'
import { Botao } from '../grimorio/Botao'
import { NOISE_BUTTON_LABEL, NOISE_HINT, FIREWALL_HINT } from './textos'

export interface NoiseControlProps {
  armed: boolean
  /** Alcance em casas (um de `NOISE_RANGE_OPTIONS`). */
  rangeCells: number
  onToggle(): void
  onRangeChange(cells: number): void
}

/** "Rede local": o que fazer quando o celular não abre o link (no pop Rede, sala fechada, e no Convidar). */
export function FirewallHint() {
  return <p className="gr-nota lb-room__rede">{FIREWALL_HINT}.</p>
}

/** Botão "Ruído" (arma o próximo clique no mapa) e a lista do alcance: a ficha Ruído da página Mesa. */
export function NoiseControl({ armed, rangeCells, onToggle, onRangeChange }: NoiseControlProps) {
  const rangeId = 'lb-room-noise-range'
  return (
    <div className="lb-room__ruido">
      <Botao largo aria-pressed={armed} onClick={onToggle}>
        {NOISE_BUTTON_LABEL}
      </Botao>
      <div className="gr-campo">
        <label className="gr-campo__rot" htmlFor={rangeId}>
          Alcance do ruído
        </label>
        <select id={rangeId} className="gr-entrada" value={String(rangeCells)} onChange={(event) => onRangeChange(Number(event.target.value))}>
          {NOISE_RANGE_OPTIONS.map((option) => (
            <option key={option.cells} value={String(option.cells)}>
              {option.label}
            </option>
          ))}
        </select>
      </div>
      <p className="gr-nota">{NOISE_HINT}</p>
    </div>
  )
}
