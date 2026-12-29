import { createPortal } from 'react-dom'
import { NOME_DA_FECHADURA, type Fechadura } from '../../lib/fechaduras/tipos'
import type { OQueFalta } from '../../regras/conviteDaFechadura'
import './conviteDaFechadura.css'

interface ConviteDaFechaduraProps {
  fechadura: Fechadura
  falta: OQueFalta | null
  onTentar: () => void
  onFechar: () => void
}

/** O convite de quem encostou na porta trancada. Fora da coluna das ações do lugar, que o prenderia: ele é um aviso do pé da tela. */
export function ConviteDaFechadura({ fechadura, falta, onTentar, onFechar }: ConviteDaFechaduraProps) {
  const texto = `Porta trancada: ${NOME_DA_FECHADURA[fechadura.tipo]}.`
  return createPortal(
    <div className="pp-notice pp-notice--door pp-notice--convite" role="group" aria-label="Convite para abrir a porta">
      <span className="pp-notice__text" role="status" aria-live="polite">
        {falta === null ? texto : `${texto} ${falta.texto}`}
      </span>
      {falta?.impede !== true && (
        <button type="button" className="pp-notice__action pp-notice__action--primary" onClick={onTentar}>
          Tentar abrir
        </button>
      )}
      <button type="button" className="pp-notice__close" aria-label="Fechar aviso" onClick={onFechar}>
        ×
      </button>
    </div>,
    document.body,
  )
}
