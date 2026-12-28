import type { JSX } from 'react'
import type { MesaDoKeno, SorteioDoKeno } from '../../../player/estadoDoKeno'
import { BOLAS } from '../../../regras/cassino/keno/cartela'
import { Contagem, Escoa } from '../tela/partesDaRodada'
import type { SorteioNaTela } from './useSorteioNaTela'

/** A RODADA em uma linha: quanto falta para fechar e quantos já confirmaram; e, com as bolas caindo, quantas foram e quantas são dela. */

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
      <div className="cas-rodada">
        <strong>{tenso ? 'Falta a última' : `Bola ${pousadas} de ${BOLAS}`}</strong>
        <span>{minha === undefined ? 'Você está assistindo' : `Acertou ${acertos} de ${minha.numeros.length}`}</span>
        <div className="cas-barra" aria-hidden="true"><i style={{ transform: `scaleX(${pousadas / BOLAS})` }} /></div>
      </div>
    )
  }
  if (mesa === undefined) {
    return (
      <div className="cas-rodada">
        <strong>{minha !== undefined && comResultado ? `Acertou ${acertos} de ${minha.numeros.length}` : 'Um instante'}</strong>
        <span>{sorteio === undefined ? '' : 'Os outros ainda estão vendo'}</span>
        <div className="cas-barra" aria-hidden="true" />
      </div>
    )
  }
  const { fechaEm, prontos } = mesa
  const naMesa = `${mesa.naMesa} na mesa`
  return (
    <div className="cas-rodada">
      {fechaEm !== undefined ? <Contagem key={fechaEm} fechaEm={fechaEm} /> : <strong>{minha !== undefined && comResultado ? `Acertou ${acertos} de ${minha.numeros.length}` : 'Rodada aberta'}</strong>}
      <span>{prontos === 0 ? naMesa : `${naMesa}, ${prontos} ${prontos === 1 ? 'pronto' : 'prontos'}`}</span>
      <div className="cas-barra" aria-hidden="true">{fechaEm !== undefined && <Escoa key={fechaEm} fechaEm={fechaEm} />}</div>
    </div>
  )
}
