import { useId } from 'react'
import { bateJunto, comOutroJeito, FORCA_DA_ANIMACAO, forcaDaAnimacao, MINIMO_QUE_PISCA_FORTE, minimoDoRitmo, piscaForaDoCompasso, VELOCIDADES_DO_RITMO } from '../lib/ritmoDaLuz'
import type { RitmoDaLuz } from '../types/map'
import { Deslizante } from './luzViva/Deslizante'
import { EscolhaDaAnimacao } from './luzViva/EscolhaDaAnimacao'
import { Toggle } from './Toggle'

interface RitmoDaLuzControlsProps {
  /** Ausente = parada. */
  ritmo: RitmoDaLuz | undefined
  /** A cor da luz (`#rrggbb`), para a amostra da animação. */
  cor: string
  /** `arrastando`: veio do deslizante; quem grava junta o arrasto num passo só do desfazer. */
  onChange: (ritmo: RitmoDaLuz | undefined, arrastando: boolean) => void
  disabled?: boolean
}

const FAIXA_DO_MINIMO = { minimo: 0, maximo: 90, passo: 5 } as const

/**
 * RITMO DA LUZ (0.6.41, `lib/ritmoDaLuz.ts`; as animações novas, 22/12/2026, item 12): parada, ou um dos jeitos de bater,
 * com força, velocidade, brilho mínimo e "junto". A que segue a música não tem velocidade nem "junto": o compasso é o do som.
 */
export function RitmoDaLuzControls({ ritmo, cor, onChange, disabled = false }: RitmoDaLuzControlsProps) {
  const id = useId()
  const velocidadeId = `${id}-velocidade`
  const juntasId = `${id}-juntas`
  const seguindoOSom = ritmo?.tipo === 'musica'
  return (
    <>
      <EscolhaDaAnimacao
        ritmo={ritmo}
        cor={cor}
        disabled={disabled}
        onEscolher={(tipo) => onChange(tipo === undefined ? undefined : comOutroJeito(ritmo, tipo), false)}
      />
      {ritmo !== undefined && (
        <div className="lb-field">
          <Deslizante id={`${id}-forca`} rotulo="Força da animação" valor={forcaDaAnimacao(ritmo)} texto={`${forcaDaAnimacao(ritmo)}%`} faixa={FORCA_DA_ANIMACAO} disabled={disabled} onChange={(forca) => onChange({ ...ritmo, forca }, true)} />
          {seguindoOSom ? (
            <p className="lb-field__hint lb-field__hint--fixa">Segue as músicas e os sons que tocam no programa. Vídeo do YouTube não conta.</p>
          ) : (
            <>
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
            </>
          )}
          <Deslizante id={`${id}-minimo`} rotulo="Brilho mínimo" valor={minimoDoRitmo(ritmo)} texto={`${minimoDoRitmo(ritmo)}%`} faixa={FAIXA_DO_MINIMO} disabled={disabled} onChange={(minimo) => onChange({ ...ritmo, minimo }, true)} />
          {piscaForaDoCompasso(ritmo) && (
            <p className="lb-field__hint lb-field__hint--fixa">
              {seguindoOSom
                ? `Abaixo de ${MINIMO_QUE_PISCA_FORTE}% o escuro entre as batidas fica forte e pode incomodar os olhos.`
                : `Abaixo de ${MINIMO_QUE_PISCA_FORTE}% e solta, ela escurece forte e pode piscar fora de compasso com as luzes perto.`}
            </p>
          )}
          {!seguindoOSom && (
            <>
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
            </>
          )}
        </div>
      )}
    </>
  )
}
