import { useId } from 'react'
import { bateJunto, MINIMO_QUE_PISCA_FORTE, minimoDoRitmo, TIPOS_DE_RITMO, VELOCIDADES_DO_RITMO } from '../lib/ritmoDaLuz'
import type { RitmoDaLuz, TipoDeRitmoDaLuz } from '../types/map'
import { Toggle } from './Toggle'

interface RitmoDaLuzControlsProps {
  /** Ausente = parada. */
  ritmo: RitmoDaLuz | undefined
  /** `arrastando`: veio do deslizante; quem grava junta o arrasto num passo só do desfazer. */
  onChange: (ritmo: RitmoDaLuz | undefined, arrastando: boolean) => void
  disabled?: boolean
}

const O_QUE_FAZ: Record<TipoDeRitmoDaLuz, string> = {
  crepita: 'Treme sem se repetir, como fogo.',
  pulsa: 'Sobe e desce sem parar.',
  sirene: 'Acende e apaga em partes iguais, como alarme.',
  falha: 'De vez em quando cai e volta, como lâmpada velha. Batendo junto, as falhas caem juntas, como um circuito só; soltas, cada uma cai na sua hora.',
}

/**
 * RITMO DA LUZ (0.6.41, `lib/ritmoDaLuz.ts`): parada, ou um dos quatro jeitos
 * de bater, todos com velocidade, brilho mínimo e "junto". O mapa mostra o
 * resultado na hora, então aqui só vai o que se escolhe. São dois campos lado
 * a lado, e não um: a dica do ritmo só ganha o "?" ao lado do nome quando é a
 * única do campo dela (`lib/dicaDoPainel.ts`).
 */
export function RitmoDaLuzControls({ ritmo, onChange, disabled = false }: RitmoDaLuzControlsProps) {
  const id = useId()
  const rotuloId = `${id}-ritmo`
  const dicaId = `${id}-ritmo-dica`
  const velocidadeId = `${id}-velocidade`
  const minimoId = `${id}-minimo`
  const juntasId = `${id}-juntas`
  // Trocar o jeito guarda a velocidade; o mínimo e o "junto" voltam aos do jeito novo (cada um nasce com os seus).
  const trocarTipo = (tipo: TipoDeRitmoDaLuz) => onChange({ tipo, ...(ritmo?.velocidade === undefined ? {} : { velocidade: ritmo.velocidade }) }, false)
  return (
    <>
      <div className="lb-field">
        <span className="lb-label" id={rotuloId}>
          Ritmo
        </span>
        <div className="lb-seg lb-seg--grid" role="radiogroup" aria-labelledby={rotuloId} aria-describedby={ritmo === undefined ? undefined : dicaId}>
          <button type="button" role="radio" aria-checked={ritmo === undefined} disabled={disabled} className="lb-seg__option" onClick={() => onChange(undefined, false)}>
            Parada
          </button>
          {TIPOS_DE_RITMO.map(({ tipo, nome }) => (
            <button key={tipo} type="button" role="radio" aria-checked={ritmo?.tipo === tipo} disabled={disabled} className="lb-seg__option" onClick={() => trocarTipo(tipo)}>
              {nome}
            </button>
          ))}
        </div>
        {ritmo !== undefined && (
          <p className="lb-field__hint" id={dicaId}>
            {O_QUE_FAZ[ritmo.tipo]}
          </p>
        )}
      </div>
      {ritmo !== undefined && (
        <div className="lb-field">
          <span className="lb-label" id={velocidadeId}>
            Velocidade
          </span>
          <div className="lb-seg" role="radiogroup" aria-labelledby={velocidadeId}>
            {VELOCIDADES_DO_RITMO.map(({ velocidade, nome }) => (
              <button
                key={velocidade}
                type="button"
                role="radio"
                aria-checked={(ritmo.velocidade ?? 'media') === velocidade}
                disabled={disabled}
                className="lb-seg__option"
                onClick={() => onChange({ ...ritmo, velocidade }, false)}
              >
                {nome}
              </button>
            ))}
          </div>
          <div className="lb-section__row">
            <label className="lb-label" htmlFor={minimoId}>
              Brilho mínimo
            </label>
            <span className="lb-num">{minimoDoRitmo(ritmo)}%</span>
          </div>
          <input
            id={minimoId}
            className="lb-range"
            type="range"
            min={0}
            max={90}
            step={5}
            value={minimoDoRitmo(ritmo)}
            disabled={disabled}
            onChange={(event) => onChange({ ...ritmo, minimo: Number(event.target.value) }, true)}
          />
          {ritmo.tipo === 'crepita' && !bateJunto(ritmo) && minimoDoRitmo(ritmo) < MINIMO_QUE_PISCA_FORTE && (
            <p className="lb-field__hint lb-field__hint--fixa">Abaixo de {MINIMO_QUE_PISCA_FORTE}% e solta, a Crepita escurece forte e pode piscar fora de compasso com as luzes perto.</p>
          )}
          <Toggle
            label="Bate junto com as outras"
            checked={bateJunto(ritmo)}
            disabled={disabled}
            describedBy={juntasId}
            onChange={(juntas) => onChange({ ...ritmo, juntas }, false)}
          />
          <p className="lb-field__hint" id={juntasId}>
            Escurece nos mesmos instantes que as outras luzes que batem junto, de qualquer ritmo. Desligado, luzes perto piscam fora de compasso, mais rápido, e podem incomodar os olhos.
          </p>
        </div>
      )}
    </>
  )
}
