import type { LojaItem } from '../../types/map'
import { precoEmMoedas, textoDoEstoque, textoDoPrecoDaBanca } from '../../lib/loja'
import { compraNoticeText, LONGE_DA_BANCA } from '../compraNotice'
import type { CompraNotice } from '../playerConnection'

interface PlayerLojaProps {
  mercadorias: readonly LojaItem[]
  onBuy?: (itemId: string) => void
  compra?: CompraNotice
  /** A loja tem hora e agora não há quem atenda: a lista se lê, e nada se pede. */
  fechada?: boolean
  /** Nenhuma ficha dela encostada: a lista se lê, e nada se pede. */
  longe?: boolean
  /** O balcão com lojista vem logo abaixo e já escreve por que não dá para pedir. */
  comLojista?: boolean
  /** A bolsa da ficha dela; ausente = não se sabe qual. */
  moedas?: number
}

/**
 * LOJA COM PREÇOS: a banca no cartão. Uma linha por mercadoria — nome, preço,
 * estoque ("Acabou" quando não há) e "Quero". O "Quero" diz no nome acessível
 * QUAL mercadoria ("Quero Xarope de tosse"): uma lista de botões iguais não
 * diria nada a quem navega por leitor de tela. Com um pedido esperando o
 * mestre, nenhum "Quero" liga: um pedido por vez, como o host exige. A do
 * preço a conferir também não: o host não a vende (`itemAVenda`). Longe, os
 * "Quero" nascem apagados com o motivo; o "Faltam moedas" sai quando a bolsa
 * já paga a mercadoria.
 */
export function PlayerLoja({ mercadorias, onBuy, compra, fechada = false, longe = false, comLojista = false, moedas }: PlayerLojaProps) {
  const esperando = compra?.phase === 'sent'
  const faltavaPara = compra?.phase === 'no_coins' ? mercadorias.find((mercadoria) => mercadoria.id === compra.itemId) : undefined
  const precoQueFaltava = faltavaPara === undefined ? null : precoEmMoedas(faltavaPara)
  const jaPaga = precoQueFaltava !== null && moedas !== undefined && moedas >= precoQueFaltava
  return (
    <section className="pp-loja" aria-labelledby="pp-loja-titulo">
      <h3 id="pp-loja-titulo" className="pp-loja__titulo">
        Mercadorias
      </h3>
      <ul className="pp-loja__lista" aria-label="Mercadorias">
        {mercadorias.map((mercadoria) => {
          const estoque = textoDoEstoque(mercadoria)
          const preco = precoEmMoedas(mercadoria)
          return (
            <li key={mercadoria.id} className="pp-loja__item">
              <span className="pp-loja__nome">{mercadoria.nome}</span>
              <span className="pp-loja__preco">{textoDoPrecoDaBanca(preco)}</span>
              {estoque !== null && (
                <span className={mercadoria.estoque === 0 ? 'pp-loja__estoque pp-loja__estoque--acabou' : 'pp-loja__estoque'}>{estoque}</span>
              )}
              {onBuy !== undefined && (
                <button
                  type="button"
                  className="pp-loja__quero"
                  aria-label={`Quero ${mercadoria.nome}`}
                  disabled={fechada || longe || esperando || mercadoria.estoque === 0 || preco === null}
                  onClick={() => onBuy(mercadoria.id)}
                >
                  Quero
                </button>
              )}
            </li>
          )
        })}
      </ul>
      {longe && !comLojista && onBuy !== undefined && compra?.phase !== 'far' && <p className="pp-loja__status">{LONGE_DA_BANCA}</p>}
      {compra !== undefined && !jaPaga && (
        <p className={compra.phase === 'sold' ? 'pp-loja__status pp-loja__status--ok' : 'pp-loja__status'} role="status">
          {compraNoticeText(compra)}
        </p>
      )}
    </section>
  )
}
