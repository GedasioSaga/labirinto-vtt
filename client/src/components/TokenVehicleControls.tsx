import { useId } from 'react'
import type { TokenVehicle } from '../types/map'
import { VEHICLE_SEATS_DEFAULT, type VehicleSeatOption } from '../lib/vehicle'
import { Toggle } from './Toggle'
import { CampoDeLugares } from './veiculo/CampoDeLugares'
import './TokenControls.css'
import './veiculo/veiculo.css'

export interface TokenVehicleControlsProps {
  /** Veículo da ficha selecionada, já lido (`vehicleOf`); `null` = ficha comum. */
  vehicle: TokenVehicle | null
  /** As fichas da cena que podem embarcar (`vehicleSeatOptions`). */
  options: readonly VehicleSeatOption[]
  /** Lugares novos, ou `null` para a ficha deixar de ser veículo. */
  onSeatsChange: (lugares: number | null) => void
  /** Embarcar (`true`) ou descer (`false`) a ficha `tokenId`. */
  onPassengerChange: (tokenId: string, aBordo: boolean) => void
  /** "Trazer": a ficha que está longe vem para cima do veículo e embarca. Ausente = sem o botão. */
  onTrazer?: (tokenId: string) => void
  /** Lugares tomados por quem está no MAPA DE DENTRO (`veiculo/VeiculoDaFicha.tsx`); ausente = o veículo não tem um. */
  dentro?: number
}

/**
 * VEÍCULO COM LUGARES (cesto, bote, vagonete) — o mestre faz da ficha um
 * veículo, diz quantos cabem e marca quem está a bordo. Quem está a bordo anda
 * junto com o veículo e atravessa o pino junto (`lib/vehicle.ts`).
 *
 * Interruptor nativo (`Toggle`) para ligar; ligado, os lugares
 * (`veiculo/CampoDeLugares.tsx`) e uma caixa nativa por ficha da cena. Cheio,
 * quem está fora fica indisponível e o texto diz por quê; a ficha longe do
 * veículo também, com "longe do veículo" na linha dela e o "Trazer" ao lado.
 * Cada clique passa pelo histórico, então Ctrl+Z desfaz.
 *
 * UMA linha, sem título (peça ficha-em-ordem-de-tarefa, no molde das linhas
 * de opcional do Figma UI3): o interruptor já diz o que é o bloco. Desligado,
 * é a linha de 34 px das outras chaves da ficha; ligado, lugares e "A bordo"
 * aparecem embaixo e o interruptor não sai do lugar (TokenControls.css).
 */
export function TokenVehicleControls({ vehicle, options, onSeatsChange, onPassengerChange, onTrazer, dentro }: TokenVehicleControlsProps) {
  const statusId = useId()
  const porFora = options.filter((option) => option.aBordo).length
  const ocupados = porFora + (dentro ?? 0)
  return (
    <section className="lb-section lb-token-linha">
      <Toggle label="Esta ficha é um veículo" checked={vehicle !== null} onChange={(on) => onSeatsChange(on ? VEHICLE_SEATS_DEFAULT : null)} />
      {vehicle !== null && (
        <div className="lb-token-linha__corpo">
          <span className="lb-label">Lugares</span>
          <CampoDeLugares lugares={vehicle.lugares} porFora={porFora} onTrocar={onSeatsChange} />
          <span className="lb-label">{dentro === undefined ? 'A bordo' : 'A bordo, por fora'}</span>
          {options.length === 0 ? (
            <span className="lb-label">Nenhuma outra ficha nesta cena para embarcar.</span>
          ) : (
            <ul className="lb-gather__list" aria-describedby={statusId}>
              {options.map((option) => (
                <li key={option.id} className="lb-vehicle__linha">
                  <label className={option.disponivel ? 'lb-gather__item' : 'lb-gather__item lb-vehicle__item--off'}>
                    <input
                      type="checkbox"
                      className="lb-gather__check"
                      checked={option.aBordo}
                      disabled={!option.disponivel}
                      onChange={(event) => onPassengerChange(option.id, event.target.checked)}
                    />
                    <span className="lb-party__name">{option.nome}</span>
                    {/* Embarcar exige proximidade: o "Trazer" ao lado põe a ficha perto e a embarca. */}
                    {option.longe && <span className="lb-vehicle__far"> — longe do veículo</span>}
                  </label>
                  {option.longe && porFora < vehicle.lugares && onTrazer !== undefined && (
                    <button type="button" className="lb-btn" aria-label={`Trazer ${option.nome} a bordo`} onClick={() => onTrazer(option.id)}>
                      Trazer
                    </button>
                  )}
                </li>
              ))}
            </ul>
          )}
          {(options.length > 0 || dentro !== undefined) && (
            <span className="lb-label" id={statusId}>
              {ocupados >= vehicle.lugares ? 'Cheio: ' : ''}
              {`${ocupados} de ${vehicle.lugares} lugares ocupados${dentro === undefined ? '' : `, ${dentro} por dentro`}.`}
            </span>
          )}
          {/* O mestre precisa saber o que sai para a mesa e o que fica com ele. */}
          <span className="lb-label">Quem joga não vê a lista: vê as fichas andando juntas.</span>
        </div>
      )}
    </section>
  )
}
