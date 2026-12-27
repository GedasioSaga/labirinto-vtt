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
  /** O resultado do último sorteio ainda está na cartela. */
  comResultado: boolean
}

export function RodadaDoKeno({ mesa, sorteio, correndo, pousadas, tenso, acertos, comResultado }: RodadaProps): JSX.Element {
  const minha = sorteio?.minha
  if (correndo) {
    return (
      <div className="kn-rodada">
        <strong>{tenso ? 'Falta a última' : `Bola ${pousadas} de ${BOLAS}`}</strong>
        <span>{minha === undefined ? 'Você está assistindo' : `Acertou ${acertos} de ${minha.numeros.length}`}</span>
        <div className="kn-barra" aria-hidden="true"><i style={{ transform: `scaleX(${pousadas / BOLAS})` }} /></div>
      </div>
    )
  }
  if (mesa === undefined) {
    return (
      <div className="kn-rodada">
        <strong>{minha !== undefined && comResultado ? `Acertou ${acertos} de ${minha.numeros.length}` : 'Um instante'}</strong>
        <span>{sorteio === undefined ? '' : 'Os outros ainda estão vendo'}</span>
        <div className="kn-barra" aria-hidden="true" />
      </div>
    )
  }
  const { fechaEm, prontos } = mesa
  const naMesa = `${mesa.naMesa} na mesa`
  return (
    <div className="kn-rodada">
      {fechaEm !== undefined ? <Contagem key={fechaEm} fechaEm={fechaEm} /> : <strong>{minha !== undefined && comResultado ? `Acertou ${acertos} de ${minha.numeros.length}` : 'Rodada aberta'}</strong>}
      <span>{prontos === 0 ? naMesa : `${naMesa}, ${prontos} ${prontos === 1 ? 'pronto' : 'prontos'}`}</span>
      <div className="kn-barra" aria-hidden="true">{fechaEm !== undefined && <Escoa key={fechaEm} fechaEm={fechaEm} />}</div>
    </div>
  )
}
