import { useEffect, useState, type CSSProperties, type JSX } from 'react'
import { ABERTA_MS } from '../../../regras/cassino/rodada'

/** O que toda rodada de muita gente mostra enquanto está aberta, no keno e no bingo: quanto falta para fechar, em número e em barra. */

const OLHA_MS = 200

export function Contagem({ fechaEm, diz = 'Fecha em' }: { fechaEm: number; diz?: string }): JSX.Element {
  const [falta, setFalta] = useState(() => fechaEm - performance.now())
  useEffect(() => {
    const relogio = setInterval(() => setFalta(fechaEm - performance.now()), OLHA_MS)
    return () => clearInterval(relogio)
  }, [fechaEm])
  const segundos = Math.max(0, Math.ceil(falta / 1000))
  return <strong>{segundos === 0 ? 'Fechando' : `${diz} ${segundos} s`}</strong>
}

/** A barra que escoa sozinha até a hora de fechar. */
export function Escoa({ fechaEm }: { fechaEm: number }): JSX.Element {
  const [falta] = useState(() => Math.max(0, fechaEm - performance.now()))
  return <i className="cas-escoa" style={{ '--de': Math.min(1, falta / ABERTA_MS), animationDuration: `${Math.round(falta)}ms` } as CSSProperties} />
}
