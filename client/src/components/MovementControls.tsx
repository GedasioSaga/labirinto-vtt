import { useId } from 'react'
import type { MovementRules } from '../types/map'
import { MAX_STEP_CELLS_LIMIT, readMovementRules } from '../lib/movementRules'
import { CUSTO_PADRAO, FAIXA_DO_CUSTO } from '../regras/movimento/leitura'
import type { CustoDoTerreno } from '../types/mapa/movimento'
import { CampoDeCasas } from './movimento/CampoDeCasas'
import './movimento/movimento.css'
import { Toggle } from './Toggle'

export interface MovementControlsProps {
  /** Regras da cena aberta; `undefined` = movimento livre. */
  movement: MovementRules | undefined
  /** Recebe as regras já limpas (`undefined` quando nada limita). */
  onMovementChange: (next: MovementRules | undefined) => void
}

/** O que pesa em toda cena, na ordem em que o mestre pergunta. */
const CUSTOS: ReadonlyArray<readonly [keyof CustoDoTerreno, string]> = [
  ['agua', 'Andar na água'],
  ['foraDaAgua', 'Nadar fora da água'],
  ['escalar', 'Escalar'],
]

/**
 * "Movimento dos jogadores" da janela Configurações do mapa. Vale só para a
 * cena aberta e só para as fichas dos jogadores: o mestre anda sem limite.
 * Toda mudança passa por `readMovementRules`, então o que chega à store é o
 * mesmo que o arquivo e o host aceitam (zero, negativo ou vazio = livre).
 * A caravana (mapa-mundi) saiu daqui: é a chave "Grupo anda junto" do "Tipo
 * de mapa" Continente, no "Configurar cena" (`SceneMapTypeControls`).
 */
export function MovementControls({ movement, onMovementChange }: MovementControlsProps) {
  const stepId = useId()
  const stepHintId = useId()
  const occupyHintId = useId()
  const terrenoHintId = useId()
  const terreno = movement?.terreno

  function change(patch: MovementRules) {
    onMovementChange(readMovementRules({ ...movement, ...patch }))
  }

  function changeStep(text: string) {
    const value = Number(text)
    // Vazio, zero ou inválido: tira o passo máximo (livre), mantém a ocupação.
    change({ maxStepCells: text.trim() === '' || !Number.isFinite(value) || value < 1 ? undefined : value })
  }

  return (
    <section className="lb-section">
      <h2 className="lb-eyebrow">Movimento dos jogadores</h2>

      <div className="lb-field">
        <label className="lb-label" htmlFor={stepId}>
          Passo máximo (casas)
        </label>
        <input
          id={stepId}
          className="lb-input"
          type="number"
          inputMode="numeric"
          min={1}
          max={MAX_STEP_CELLS_LIMIT}
          step={1}
          placeholder="Livre"
          aria-describedby={stepHintId}
          value={movement?.maxStepCells ?? ''}
          onChange={(event) => changeStep(event.target.value)}
        />
        <p id={stepHintId} className="lb-field__hint">
          Vazio é livre. A ficha do jogador para no último quadrado do alcance; o mestre anda sem limite.
        </p>
      </div>

      <div className="lb-field">
        <Toggle
          label="Fichas ocupam espaço"
          checked={movement?.tokensOccupy === true}
          describedBy={occupyHintId}
          onChange={(checked) => change({ tokensOccupy: checked })}
        />
        <p id={occupyHintId} className="lb-field__hint">
          Soltar a ficha sobre outra que o jogador vê volta com &quot;Lugar ocupado&quot;.
        </p>
      </div>

      <div className="lb-field">
        <Toggle label="Terreno custa mais" checked={terreno !== undefined} describedBy={terrenoHintId} onChange={(checked) => change({ terreno: checked ? {} : undefined })} />
        <p id={terrenoHintId} className="lb-field__hint">
          Água, barranco e área com &quot;Terreno difícil&quot; gastam mais do passo. O arrasto mostra as casas e o custo. Quem voa não paga.
        </p>
        {terreno !== undefined && (
          <div className="lb-movimento__custos" role="group" aria-label="Quanto custa cada casa">
            {CUSTOS.map(([chave, rotulo]) => (
              <CampoDeCasas
                key={chave}
                rotulo={rotulo}
                valor={terreno[chave] ?? CUSTO_PADRAO[chave]}
                minimo={FAIXA_DO_CUSTO.minimo}
                maximo={FAIXA_DO_CUSTO.maximo}
                passo={0.5}
                onChange={(valor) => change({ terreno: { ...terreno, [chave]: valor } })}
              />
            ))}
          </div>
        )}
      </div>
    </section>
  )
}
