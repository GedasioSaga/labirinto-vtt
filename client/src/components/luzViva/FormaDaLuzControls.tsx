import { useId, type ReactNode } from 'react'
import { CLARO_DA_LUZ, CONE_DA_LUZ } from '../../lib/luzViva'
import type { Light } from '../../types/map'
import { Toggle } from '../Toggle'

export interface FormaDaLuzControlsProps {
  forma: Light['forma']
  /** `arrastando`: veio de um deslizante (o arrasto inteiro é um Ctrl+Z). */
  onChange: (forma: Light['forma'], arrastando: boolean) => void
}

const PASSO_DO_CLARO = 5
const PASSO_DO_CONE = 5
const ULTIMO_GRAU = 359

/**
 * A FORMA DA LUZ escolhida (22/12/2026, item 11): o raio claro e o cone, cada um com a sua chave. Desligados, a luz é a
 * redonda de sempre e nada entra no mapa. O giro também se faz no mapa, pela bolinha do cone (`drawEditHandles.ts`).
 */
export function FormaDaLuzControls({ forma, onChange }: FormaDaLuzControlsProps) {
  const id = useId()
  const { claro, cone, giro = 0 } = forma ?? {}
  return (
    <>
      <div className="lb-field">
        <Toggle
          label="Raio claro"
          checked={claro !== undefined}
          describedBy={`${id}-claro-dica`}
          onChange={(ligar) => onChange(ligar ? { ...forma, claro: CLARO_DA_LUZ.padrao } : { cone, giro }, false)}
        />
        {claro !== undefined && (
          <Deslizante
            id={`${id}-claro`}
            rotulo="Até onde é clara"
            valor={claro}
            texto={`${claro}% do raio`}
            faixa={{ ...CLARO_DA_LUZ, passo: PASSO_DO_CLARO }}
            onChange={(valor) => onChange({ ...forma, claro: valor }, true)}
          />
        )}
        <p className="lb-field__hint" id={`${id}-claro-dica`}>
          Clara perto da luz e fraca dali até o fim do raio.
        </p>
      </div>
      <div className="lb-field">
        <Toggle
          label="Cone"
          checked={cone !== undefined}
          describedBy={`${id}-cone-dica`}
          onChange={(ligar) => onChange(ligar ? { ...forma, cone: CONE_DA_LUZ.padrao, giro } : { claro }, false)}
        />
        {cone !== undefined && (
          <>
            <Deslizante
              id={`${id}-abertura`}
              rotulo="Abertura"
              valor={cone}
              texto={`${cone}°`}
              faixa={{ ...CONE_DA_LUZ, passo: PASSO_DO_CONE }}
              onChange={(valor) => onChange({ ...forma, cone: valor }, true)}
            />
            <Deslizante id={`${id}-giro`} rotulo="Giro" valor={giro} texto={`${giro}°`} faixa={{ minimo: 0, maximo: ULTIMO_GRAU, passo: 1 }} onChange={(valor) => onChange({ ...forma, giro: valor }, true)}>
              <p className="lb-field__hint lb-field__hint--fixa">No mapa, arraste a bolinha na ponta do cone para girar.</p>
            </Deslizante>
          </>
        )}
        <p className="lb-field__hint" id={`${id}-cone-dica`}>
          Ilumina só para um lado, como farol e lanterna. No escuro, quem está fora do cone não é visto.
        </p>
      </div>
    </>
  )
}

interface DeslizanteProps {
  id: string
  rotulo: string
  valor: number
  /** O valor como o painel o mostra, e como o leitor de tela o diz. */
  texto: string
  faixa: { readonly minimo: number; readonly maximo: number; readonly passo: number }
  onChange: (valor: number) => void
  children?: ReactNode
}

function Deslizante({ id, rotulo, valor, texto, faixa, onChange, children }: DeslizanteProps) {
  return (
    <>
      <div className="lb-section__row">
        <label className="lb-label" htmlFor={id}>
          {rotulo}
        </label>
        <span className="lb-num">{texto}</span>
      </div>
      <input id={id} className="lb-range" type="range" min={faixa.minimo} max={faixa.maximo} step={faixa.passo} value={valor} aria-valuetext={texto} onChange={(event) => onChange(Number(event.target.value))} />
      {children}
    </>
  )
}
