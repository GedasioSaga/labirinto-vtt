import { useEffect, useId, useRef } from 'react'
import type { Periodo } from '../../types/map'
import { DICA_DA_HORA, IR_ANDANDO, JA_ESTAR_LA, textoDaHora } from './rotulosDaVida'
import './vida.css'

export interface EscolhaDaHoraProps {
  para: Periodo
  quantos: number
  /** `true` = "Já estar lá"; `false` = "Ir andando". */
  onEscolher(jaLa: boolean): void
  onCancelar(): void
}

/**
 * A PERGUNTA DA HORA (rotina de NPC, R2.3): o mestre trocou o período e há fichas com dia que mudam de lugar. "Ir
 * andando" troca a hora e elas saem andando; "Já estar lá" troca e as põe no lugar; Esc cancela (a hora não muda). O
 * foco vai para "Ir andando", a resposta que não move ninguém de supetão.
 */
export function EscolhaDaHora({ para, quantos, onEscolher, onCancelar }: EscolhaDaHoraProps) {
  const textoId = useId()
  const dicaId = useId()
  const primeiro = useRef<HTMLButtonElement>(null)
  useEffect(() => {
    primeiro.current?.focus()
  }, [para])
  return (
    <div
      className="lb-hora-da-vida"
      role="group"
      aria-labelledby={textoId}
      aria-describedby={dicaId}
      onKeyDown={(evento) => {
        if (evento.key !== 'Escape') return
        evento.stopPropagation()
        onCancelar()
      }}
    >
      <p id={textoId} className="lb-field__hint" role="status">
        {textoDaHora(para, quantos)}
      </p>
      <div className="lb-hora-da-vida__botoes">
        <button ref={primeiro} type="button" className="lb-btn lb-btn--primary" onClick={() => onEscolher(false)}>
          {IR_ANDANDO}
        </button>
        <button type="button" className="lb-btn lb-btn--ghost" onClick={() => onEscolher(true)}>
          {JA_ESTAR_LA}
        </button>
      </div>
      <p id={dicaId} className="lb-field__hint">
        {DICA_DA_HORA}
      </p>
    </div>
  )
}
