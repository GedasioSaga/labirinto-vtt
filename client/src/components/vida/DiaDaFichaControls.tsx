import { useId } from 'react'
import type { Token } from '../../types/map'
import { JEITOS_DA_FICHA } from '../../types/mapa/diaDaFicha'
import { linhaDoPeriodo } from '../../regras/vida/jeitos'
import { useMapStore } from '../../stores/mapStore'
import {
  DICA_COM_VIDA,
  DICA_DO_JEITO,
  DICA_SEM_VIDA,
  NOME_DA_HORA,
  NOME_DO_JEITO,
  PASSAR_PARA_O_DIA,
  ROTULO_DO_JEITO,
  textoDaLinha,
  TIRAR_DO_DIA,
} from './rotulosDaVida'
import './vida.css'
import { JeitoNaFicha } from './JeitoNaFicha'

export interface DiaDaFichaControlsProps {
  token: Token
}

const HORAS = ['dia', 'tarde', 'noite'] as const

/**
 * O DIA DELE, na ficha do NPC (rotina de NPC, R2): "Passar para o dia dele" tira a ficha da rotina e da ronda de hoje
 * e a põe no relógio da vida; o jeito (R2.2) dá o dia de fábrica, com o lugar de cada coisa pelo palpite; "Tirar do
 * dia dele" devolve. Cada clique é um passo do Ctrl+Z (`stores/mapa/fatiaDaVida.ts`).
 */
export function DiaDaFichaControls({ token }: DiaDaFichaControlsProps) {
  const dicaId = useId()
  const jeitoId = useId()
  const vida = token.vida
  const dia = vida?.dia
  if (vida === undefined) {
    return (
      <div className="lb-dia-da-ficha">
        <p id={dicaId} className="lb-field__hint">
          {DICA_SEM_VIDA}
        </p>
        <button type="button" className="lb-btn lb-btn--primary lb-btn--block" aria-describedby={dicaId} onClick={() => useMapStore.getState().passarParaODiaDele(token.id)}>
          {PASSAR_PARA_O_DIA}
        </button>
      </div>
    )
  }
  return (
    <div className="lb-dia-da-ficha">
      <div className="lb-field">
        <span id={jeitoId} className="lb-label">
          {ROTULO_DO_JEITO}
        </span>
        <div className="lb-seg lb-seg--grid" role="radiogroup" aria-labelledby={jeitoId} aria-describedby={dicaId}>
          {JEITOS_DA_FICHA.map((jeito) => (
            <button key={jeito} type="button" role="radio" aria-checked={vida.jeito === jeito} className="lb-seg__option" onClick={() => useMapStore.getState().darJeito(token.id, jeito)}>
              {NOME_DO_JEITO[jeito]}
            </button>
          ))}
        </div>
        <p id={dicaId} className="lb-field__hint">
          {vida.jeito === undefined ? DICA_DO_JEITO : DICA_COM_VIDA}
        </p>
      </div>
      {dia !== undefined && (
        <dl className="lb-dia-da-ficha__horas" aria-label="O dia dele">
          {HORAS.map((hora) => (
            <div key={hora} className="lb-dia-da-ficha__hora">
              <dt className="lb-label">{NOME_DA_HORA[hora]}</dt>
              <dd className="lb-field__hint">{textoDaLinha(linhaDoPeriodo(dia, hora))}</dd>
            </div>
          ))}
        </dl>
      )}
      {/* R2.4: a cor do jeito, o lápis da ronda, a atenção, Meus jeitos e os ajustes. */}
      <JeitoNaFicha token={token} vida={vida} />
      <button type="button" className="lb-btn lb-btn--ghost lb-btn--block" onClick={() => useMapStore.getState().tirarDoDiaDele(token.id)}>
        {TIRAR_DO_DIA}
      </button>
    </div>
  )
}
