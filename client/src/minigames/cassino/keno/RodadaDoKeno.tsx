import { useEffect, useState, type CSSProperties, type JSX } from 'react'
import type { MesaDoKeno, SorteioDoKeno } from '../../../player/estadoDoKeno'
import { BOLAS } from '../../../regras/cassino/keno/cartela'
import { ABERTA_MS } from '../../../regras/cassino/keno/ritmo'
import type { SorteioNaTela } from './useSorteioNaTela'

/** A RODADA em uma linha: quanto falta para fechar e quantos já confirmaram; e, com as bolas caindo, quantas foram e quantas são dela. */

const OLHA_MS = 200

function Contagem({ fechaEm }: { fechaEm: number }): JSX.Element {
  const [falta, setFalta] = useState(() => fechaEm - performance.now())
  useEffect(() => {
    const relogio = setInterval(() => setFalta(fechaEm - performance.now()), OLHA_MS)
    return () => clearInterval(relogio)
  }, [fechaEm])
  const segundos = Math.max(0, Math.ceil(falta / 1000))
  return <strong>{segundos === 0 ? 'Fechando' : `Fecha em ${segundos} s`}</strong>
}

/** A barra que escoa sozinha até a hora de fechar. */
function Escoa({ fechaEm }: { fechaEm: number }): JSX.Element {
  const [falta] = useState(() => Math.max(0, fechaEm - performance.now()))
  return <i className="kn-escoa" style={{ '--de': Math.min(1, falta / ABERTA_MS), animationDuration: `${Math.round(falta)}ms` } as CSSProperties} />
}

interface RodadaProps extends Pick<SorteioNaTela, 'correndo' | 'pousadas' | 'tenso'> {
  mesa: MesaDoKeno | undefined
  sorteio: SorteioDoKeno | undefined
  acertos: number
}

export function RodadaDoKeno({ mesa, sorteio, correndo, pousadas, tenso, acertos }: RodadaProps): JSX.Element {
  if (correndo) {
    const minha = sorteio?.minha
    return (
      <div className="kn-rodada">
        <strong>{tenso ? 'Falta a última' : `Bola ${pousadas} de ${BOLAS}`}</strong>
        <span>{minha === undefined ? 'Você está assistindo' : `Acertou ${acertos} de ${minha.numeros.length}`}</span>
        <div className="kn-barra" aria-hidden="true"><i style={{ transform: `scaleX(${pousadas / BOLAS})` }} /></div>
      </div>
    )
  }
  const naMesa = mesa === undefined ? '' : `${mesa.naMesa} na mesa`
  return (
    <div className="kn-rodada">
      {mesa?.fechaEm === undefined ? <strong>{mesa === undefined ? 'Um instante' : 'Rodada aberta'}</strong> : <Contagem key={mesa.fechaEm} fechaEm={mesa.fechaEm} />}
      <span>{mesa === undefined || mesa.prontos === 0 ? naMesa : `${naMesa}, ${mesa.prontos} ${mesa.prontos === 1 ? 'pronto' : 'prontos'}`}</span>
      <div className="kn-barra" aria-hidden="true">{mesa?.fechaEm !== undefined && <Escoa key={mesa.fechaEm} fechaEm={mesa.fechaEm} />}</div>
    </div>
  )
}
