import { useEffect, useRef } from 'react'
import { precoEmBerries } from '../../lib/loja'
import { TEXTO_DA_FICHA_RECUSADA, type FichaRecusada } from '../../net/protocolo/fichaRecusada'
import type { RecusaDoBalcao } from '../../net/protocoloDoBalcao'
import type { CarriedItem } from '../../types/map'
import type { ConversaNoBalcao } from '../conexao/balcao'
import './playerBalcao.css'

export interface PlayerBalcaoProps {
  aberta: boolean
  /** Nenhuma ficha dela no balcão. */
  longe: boolean
  /** O que está nas mochilas dela: a oferta do lojista só diz a vaga, e o nome é o que ela já lê aqui. */
  mochila: readonly CarriedItem[]
  /** A bolsa da ficha que está no balcão; ausente = não se sabe qual. */
  moedas?: number
  /** O que o lojista respondeu, se ela já falou com ele. */
  conversa?: ConversaNoBalcao
  onFalar: () => void
  onVender: (vagaId: string) => void
  /** O cartão fechou: a conversa acaba. */
  onSair: () => void
}

const RECUSA: Readonly<Record<RecusaDoBalcao | FichaRecusada, string>> = {
  unavailable: 'Ninguém atende aqui agora.',
  far: 'Chegue mais perto do balcão para falar.',
  closed: 'A loja acabou de fechar.',
  too_soon: 'Espere um instante e tente de novo.',
  mudou: 'O lojista não quis esse item. Confira a mochila.',
  bolsa: 'Sua bolsa não aguenta mais moedas.',
  ficha_recusada: TEXTO_DA_FICHA_RECUSADA,
}

/**
 * O BALCÃO no cartão da loja (População, fatia 2): falar com o lojista, ler o boato que ele conta e vender a ele da mochila. Nada do que ele
 * sabe está aqui antes de falar. Longe ou fechada, o botão fica apagado com o motivo escrito.
 */
export function PlayerBalcao({ aberta, longe, mochila, moedas, conversa, onFalar, onVender, onSair }: PlayerBalcaoProps) {
  const sair = useRef(onSair)
  useEffect(() => {
    sair.current = onSair
  })
  useEffect(() => () => sair.current(), [])
  const esperando = conversa?.esperando === true
  const motivo = !aberta ? 'Fechada agora. Volte quando alguém estiver no balcão.' : longe ? 'Chegue mais perto do balcão.' : null
  const falou = conversa?.ofertas !== undefined
  const aVender = (conversa?.ofertas ?? []).flatMap((o) => {
    const vaga = mochila.find((item) => item.id === o.vagaId)
    return vaga === undefined ? [] : [{ ...o, nome: vaga.nome, quantidade: vaga.quantidade ?? 1 }]
  })
  return (
    <section className="pp-balcao" aria-label="Balcão">
      {falou && conversa?.boato !== undefined && (
        <blockquote className="pp-balcao__fala">
          <p>{conversa.boato}</p>
        </blockquote>
      )}
      {falou && conversa?.boato === undefined && <p className="pp-balcao__nota">O lojista cumprimenta e espera o seu pedido.</p>}
      {!falou && (
        <button type="button" className="pp-balcao__falar" disabled={motivo !== null || esperando} onClick={onFalar}>
          Falar com o lojista
        </button>
      )}
      {motivo !== null && <p className="pp-balcao__nota">{motivo}</p>}
      {falou && motivo === null && (
        <>
          <h3 className="pp-loja__titulo">Vender da mochila</h3>
          {aVender.length === 0 ? (
            <p className="pp-balcao__nota">Nada na sua mochila interessa a ele.</p>
          ) : (
            <ul className="pp-loja__lista" aria-label="Vender da mochila">
              {aVender.map((o) => (
                <li key={o.vagaId} className="pp-loja__item">
                  <span className="pp-loja__nome">
                    {o.nome}
                    {o.quantidade > 1 && <span className="pp-balcao__quantos"> ×{o.quantidade}</span>}
                  </span>
                  <span className="pp-loja__preco">{precoEmBerries(o.paga)}</span>
                  <button type="button" className="pp-loja__quero pp-balcao__vender" aria-label={`Vender 1 ${o.nome} por ${precoEmBerries(o.paga)}`} disabled={esperando} onClick={() => onVender(o.vagaId)}>
                    Vender
                  </button>
                </li>
              ))}
            </ul>
          )}
          {aVender.length > 0 && aVender.length < mochila.length && <p className="pp-balcao__nota">O resto da sua mochila ele não compra: não tem preço ou está em uso.</p>}
        </>
      )}
      <p className="pp-balcao__status" role="status">
        {conversa?.recusa !== undefined ? RECUSA[conversa.recusa] : conversa?.vendeu !== undefined ? `Vendeu ${conversa.vendeu.nome} por ${precoEmBerries(conversa.vendeu.recebeu)}.` : ''}
        {moedas !== undefined && falou && <span className="pp-balcao__bolsa"> Sua bolsa: {precoEmBerries(moedas)}</span>}
      </p>
    </section>
  )
}
