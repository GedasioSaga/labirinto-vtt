import { useId, useState, type JSX } from 'react'
import type { ContaNaTela } from '../../../net/protocoloDoCassino'
import { CorpoDoBalcao } from './corpos'

/** O BALCÃO DE FICHAS: a pilha de mentira, ou a troca com as moedas da bolsa, ida e volta. Quem faz a conta é o mestre. */

interface BalcaoProps {
  conta: ContaNaTela
  esperando: boolean
  aoPegarPilha(): void
  aoTrocar(oQue: 'comprar' | 'vender', moedas: number): void
}

const numero = (n: number): string => n.toLocaleString('pt-BR')
const plural = (n: number, um: string, varios: string): string => `${numero(n)} ${n === 1 ? um : varios}`
const RAPIDOS = [1, 5, 10] as const

function Troca({ oQue, conta, esperando, aoTrocar }: { oQue: 'comprar' | 'vender' } & Pick<BalcaoProps, 'conta' | 'esperando' | 'aoTrocar'>): JSX.Element {
  const id = useId()
  const teto = oQue === 'comprar' ? conta.bolsa : Math.floor(conta.saldo / conta.cotacao)
  const [querem, setQuerem] = useState(1)
  const moedas = Math.max(0, Math.min(querem, teto))
  const troca = `${plural(moedas, 'moeda', 'moedas')}`
  const emFichas = plural(moedas * conta.cotacao, 'ficha', 'fichas')
  return (
    <form
      className="cas-troca"
      onSubmit={(e) => {
        e.preventDefault()
        if (moedas > 0 && !esperando) aoTrocar(oQue, moedas)
      }}
    >
      <label htmlFor={id}>{oQue === 'comprar' ? 'Moedas para trocar por fichas' : 'Moedas para levar de volta'}</label>
      <div className="cas-troca__linha">
        <input id={id} type="number" inputMode="numeric" min={teto === 0 ? 0 : 1} max={teto} value={moedas} disabled={teto === 0} onChange={(e) => setQuerem(Math.max(1, Math.trunc(Number(e.target.value)) || 1))} />
        {RAPIDOS.map((n) => <button key={n} type="button" className="cas-pequeno" disabled={n > teto} onClick={() => setQuerem(n)}>{n}</button>)}
        <button type="button" className="cas-pequeno" disabled={teto === 0} onClick={() => setQuerem(teto)}>Todas</button>
      </div>
      <button type="submit" className="cas-acao forte" disabled={moedas === 0 || esperando}>
        {moedas === 0 ? (oQue === 'comprar' ? 'A bolsa está vazia' : `Faltam fichas: 1 moeda são ${numero(conta.cotacao)}`) : oQue === 'comprar' ? `Comprar ${emFichas} por ${troca}` : `Trocar ${emFichas} por ${troca}`}
      </button>
    </form>
  )
}

export function Balcao({ conta, esperando, aoPegarPilha, aoTrocar }: BalcaoProps): JSX.Element {
  return (
    <section className="cas-balcao" aria-label="Balcão de fichas">
      <CorpoDoBalcao saldo={conta.saldo} />
      <p className="cas-balcao__saldo"><strong>{numero(conta.saldo)}</strong> {conta.saldo === 1 ? 'ficha' : 'fichas'}</p>
      {conta.modo === 'moedas' ? (
        <>
          <p>1 moeda vale {plural(conta.cotacao, 'ficha', 'fichas')}. Na bolsa: {plural(conta.bolsa, 'moeda', 'moedas')}.</p>
          <div className="cas-balcao__trocas">
            <Troca oQue="comprar" conta={conta} esperando={esperando} aoTrocar={aoTrocar} />
            <Troca oQue="vender" conta={conta} esperando={esperando} aoTrocar={aoTrocar} />
          </div>
        </>
      ) : (
        <>
          <p>As fichas aqui são de mentira: não viram moeda.</p>
          <button type="button" className="cas-acao forte" disabled={conta.pilha === 0 || esperando} onClick={aoPegarPilha}>
            {conta.pilha === 0 ? 'Outra pilha só quando estas acabarem' : `Pegar outra pilha, de ${numero(conta.pilha)} fichas`}
          </button>
        </>
      )}
    </section>
  )
}
