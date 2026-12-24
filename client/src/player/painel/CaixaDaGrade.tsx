import { useId } from 'react'
import './caixaDaGrade.css'

interface CaixaDaGradeProps {
  /** A escolha do jogador. Fica guardada mesmo com a grade do mestre desligada. */
  ligada: boolean
  doMestre: boolean
  onMudar: (ligada: boolean) => void
}

/** A caixa "Grade" da Visão. A grade só aparece quando o mestre a mostra no mapa: sem isso a caixa fica parada e diz quem decide. */
export function CaixaDaGrade({ ligada, doMestre, onMudar }: CaixaDaGradeProps) {
  const motivoId = useId()
  return (
    <>
      <label className="pp-check">
        <input
          type="checkbox"
          checked={ligada}
          disabled={!doMestre}
          aria-describedby={doMestre ? undefined : motivoId}
          onChange={(e) => onMudar(e.target.checked)}
        />
        <span>Grade</span>
      </label>
      {!doMestre && (
        <p id={motivoId} className="pp-check__motivo">
          O mestre desligou a grade neste mapa.
        </p>
      )}
    </>
  )
}
