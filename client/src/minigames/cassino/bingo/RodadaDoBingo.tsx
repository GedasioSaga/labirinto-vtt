import type { JSX } from 'react'
import type { MesaDoBingo } from '../../../player/estadoDoBingo'
import { NUMEROS, RELAMPAGO, type PremioDoBingo } from '../../../regras/cassino/bingo/cartela'
import { Contagem, Escoa } from '../tela/partesDaRodada'
import { fichas, lista } from './textos'

/** A RODADA em cima das cartelas: o que acontece agora, os dois prêmios e de quem foram. */

const NOME: Readonly<Record<PremioDoBingo, string>> = { linha: 'Linha', bingo: 'Bingo cheio' }

interface QuemLe {
  naFrente: number
  /** Quem lê é o mestre, que joga também. */
  souOMestre: boolean
}

function Agora({ mesa, naFrente, souOMestre }: QuemLe & { mesa: MesaDoBingo }): JSX.Element {
  const { fase, parada, premio, proximaEm, mestreCanta } = mesa
  if (fase === 'fim') return proximaEm === undefined ? <strong>Fim da rodada</strong> : <Contagem key={proximaEm} fechaEm={proximaEm} diz="Outra em" />
  // Na venda, só para quando todos os que têm cartela caíram (`net/esperaDaRodada.ts`); a pausa da cena para o globo, e não a venda.
  if (parada === true) return <strong>{fase === 'aberta' ? 'Esperando quem tem cartela voltar' : 'O globo está parado'}</strong>
  if (fase === 'aberta') return proximaEm === undefined ? <strong>Venda aberta</strong> : <Contagem key={proximaEm} fechaEm={proximaEm} />
  if (fase === 'conferindo') return <strong>Conferindo a cartela</strong>
  if (naFrente === NUMEROS) return <strong>Acabaram as bolas</strong>
  // O prêmio em jogo já está aceso na lista e no botão do grito: aqui vai por quem a sala espera.
  if (mestreCanta === true) return <strong>{souOMestre ? 'Você canta a próxima' : 'O mestre canta a próxima'}</strong>
  return <strong>{premio === 'linha' ? 'Valendo a linha' : 'Valendo o bingo cheio'}</strong>
}

export function RodadaDoBingo({ mesa, naFrente, souOMestre }: QuemLe & { mesa: MesaDoBingo | undefined }): JSX.Element {
  if (mesa === undefined) {
    return (
      <div className="cas-rodada">
        <strong>Um instante</strong>
        <span />
        <div className="cas-barra" aria-hidden="true" />
      </div>
    )
  }
  const { fase, naMesa, prontos, proximaEm } = mesa
  const correndo = fase === 'cantando' || fase === 'conferindo'
  return (
    <div className="cas-rodada">
      <Agora mesa={mesa} naFrente={naFrente} souOMestre={souOMestre} />
      <span>{correndo ? `Bola ${naFrente} de ${NUMEROS}` : fase === 'fim' ? `${naMesa} na mesa` : `${naMesa} na mesa${prontos === 0 ? '' : `, ${prontos} com cartela`}`}</span>
      <div className="cas-barra" aria-hidden="true">
        {correndo ? <i style={{ transform: `scaleX(${naFrente / NUMEROS})` }} /> : fase === 'aberta' && proximaEm !== undefined && <Escoa key={proximaEm} fechaEm={proximaEm} />}
      </div>
    </div>
  )
}

/** Os dois prêmios da rodada, quem já levou, e quem está perto (só se o mestre ligou). */
export function PremiosDoBingo({ mesa, item }: { mesa: MesaDoBingo; item: string | undefined }): JSX.Element {
  const { vale, ganhou, premio, fase, deGraca, preco, faltas } = mesa
  const linha = (qual: PremioDoBingo): JSX.Element => {
    const quem = ganhou[qual]
    return (
      <li key={qual} data-agora={(premio === qual && fase !== 'fim' && quem === undefined) || undefined} data-foi={quem !== undefined || undefined}>
        <span>{NOME[qual]}</span>
        <strong>{deGraca === true ? 'De graça' : fichas(vale[qual])}</strong>
        <em>{quem === undefined ? '' : lista(quem.nomes)}</em>
      </li>
    )
  }
  return (
    <div className="bg-premios">
      <ul>{linha('linha')}{linha('bingo')}</ul>
      {deGraca !== true && fase !== 'fim' && ganhou.bingo === undefined && <p>Bingo até a bola {RELAMPAGO.ate} paga mais {fichas(RELAMPAGO.paga * preco)}{item === undefined ? '' : ` e ${item}`}, por cartela.</p>}
      {faltas !== undefined && <p>Faltam: {faltas.map(({ nome, n }) => `${nome} ${n}`).join(', ')}.</p>}
    </div>
  )
}
