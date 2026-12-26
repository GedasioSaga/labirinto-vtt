import { useId, useState, type KeyboardEvent } from 'react'
import { VEHICLE_SEATS_MAX, VEHICLE_SEATS_MIN } from '../../lib/vehicle'
import './veiculo.css'

interface CampoDeLugaresProps {
  lugares: number
  /** Quantos vão por fora: menos lugares que isso faria alguém descer sem o mestre pedir. */
  porFora: number
  onTrocar: (lugares: number) => void
}

/**
 * OS LUGARES DO VEÍCULO: menos, o número que se escreve (1 a 20) e mais. Do 2 ao 20 eram dezoito cliques. Enter ou sair do
 * campo confirma, Esc desfaz a digitação, e fora da faixa vale o limite mais perto, com a frase que diz por quê. Quem usa o
 * remonta a cada ficha (`key`).
 */
export function CampoDeLugares({ lugares, porFora, onTrocar }: CampoDeLugaresProps) {
  const avisoId = useId()
  const [rascunho, setRascunho] = useState<string | null>(null)
  const menor = Math.max(VEHICLE_SEATS_MIN, porFora)

  const confirmar = () => {
    if (rascunho === null) return
    setRascunho(null)
    const digitado = Number.parseInt(rascunho, 10)
    if (!Number.isFinite(digitado)) return
    const novo = Math.min(VEHICLE_SEATS_MAX, Math.max(menor, digitado))
    if (novo !== lugares) onTrocar(novo)
  }

  const onKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key === 'Enter') {
      event.preventDefault()
      confirmar()
    } else if (event.key === 'Escape' && rascunho !== null) {
      event.preventDefault()
      event.stopPropagation()
      setRascunho(null)
    }
  }

  return (
    <>
      <div className="lb-vehicle__seats">
        <button type="button" className="lb-btn" aria-label="Menos um lugar" aria-describedby={avisoId} disabled={lugares <= menor} onClick={() => onTrocar(lugares - 1)}>
          −
        </button>
        <input
          type="text"
          inputMode="numeric"
          className="lb-input lb-lugares__campo"
          aria-label="Lugares do veículo"
          aria-describedby={avisoId}
          maxLength={3}
          value={rascunho ?? String(lugares)}
          onChange={(event) => setRascunho(event.target.value)}
          onFocus={(event) => event.target.select()}
          // O soltar do mouse desfaz a seleção do foco, e digitar 8 no 12 dava 128.
          onClick={(event) => {
            if (rascunho === null) event.currentTarget.select()
          }}
          onBlur={confirmar}
          onKeyDown={onKeyDown}
        />
        <button type="button" className="lb-btn" aria-label="Mais um lugar" aria-describedby={avisoId} disabled={lugares >= VEHICLE_SEATS_MAX} onClick={() => onTrocar(lugares + 1)}>
          +
        </button>
      </div>
      <span className="lb-label" id={avisoId}>
        {porQueParou(lugares, menor)}
      </span>
    </>
  )
}

/** O controle parado diz o motivo; solto, só a faixa. */
function porQueParou(lugares: number, menor: number): string {
  if (lugares >= VEHICLE_SEATS_MAX) return `${VEHICLE_SEATS_MAX} é o máximo.`
  if (lugares <= menor && menor > VEHICLE_SEATS_MIN) return 'Para diminuir, tire alguém da lista abaixo.'
  return `De ${VEHICLE_SEATS_MIN} a ${VEHICLE_SEATS_MAX}.`
}
