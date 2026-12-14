import { useId } from 'react'
import { CORES_DO_AMBIENTE } from '../lib/corDoAmbiente'
import { CampoDeCorComPipeta } from './CampoDeCorComPipeta'

interface EscolhaDeCorDoAmbienteProps {
  rotulo: string
  /** A cor escolhida; `null` = a de sempre. */
  cor: string | null
  /** O nome da opção sem cor ("Normal", "Do perigo"). */
  semCor: string
  /** A amostra da opção sem cor. */
  corDeSempre: string
  /** A cor própria é arrastada no seletor: quem grava no mapa junta o arrasto num passo só do desfazer. */
  onChange: (cor: string | null) => void
  disabled?: boolean
  dica?: string
}

/** A amostra redonda da cor, com contorno: a branca não some no painel claro. */
function Amostra({ cor }: { cor: string }) {
  return (
    <svg width="14" height="14" viewBox="0 0 14 14" aria-hidden="true" focusable="false">
      <circle cx="7" cy="7" r="5.5" fill={cor} stroke="currentColor" strokeWidth="1" strokeOpacity="0.45" />
    </svg>
  )
}

/**
 * A cor da névoa, da fumaça e da zona de perigo (0.6.41): a de sempre, as seis
 * prontas (`lib/corDoAmbiente.ts`) e a cor própria, com a pipeta do mapa.
 */
export function EscolhaDeCorDoAmbiente({ rotulo, cor, semCor, corDeSempre, onChange, disabled = false, dica }: EscolhaDeCorDoAmbienteProps) {
  const rotuloId = useId()
  const propriaId = useId()
  const dicaId = useId()
  const pronta = CORES_DO_AMBIENTE.some((c) => c.cor === cor)
  const propria = cor !== null && !pronta
  const opcoes: ReadonlyArray<{ nome: string; cor: string | null; amostra: string }> = [
    { nome: semCor, cor: null, amostra: corDeSempre },
    ...CORES_DO_AMBIENTE.map((c) => ({ nome: c.nome, cor: c.cor, amostra: c.cor })),
  ]
  return (
    <div className="lb-field">
      <span className="lb-label" id={rotuloId}>
        {rotulo}
      </span>
      <div className="lb-seg lb-seg--grid" role="radiogroup" aria-labelledby={rotuloId} aria-describedby={dica === undefined ? undefined : dicaId}>
        {opcoes.map((opcao) => (
          <button key={opcao.nome} type="button" role="radio" aria-checked={cor === opcao.cor} disabled={disabled} className="lb-seg__option" onClick={() => onChange(opcao.cor)}>
            <Amostra cor={opcao.amostra} />
            {opcao.nome}
          </button>
        ))}
      </div>
      <div className="lb-section__row">
        <label className="lb-label" htmlFor={propriaId}>
          Outra cor{propria ? ' (em uso)' : ''}
        </label>
        <CampoDeCorComPipeta id={propriaId} value={cor ?? corDeSempre} disabled={disabled} onChange={onChange} />
      </div>
      {dica !== undefined && (
        <p className="lb-field__hint" id={dicaId}>
          {dica}
        </p>
      )}
    </div>
  )
}
