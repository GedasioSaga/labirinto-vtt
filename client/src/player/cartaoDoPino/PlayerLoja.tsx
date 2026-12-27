import type { LojaItem } from '../../types/map'
import { precoEmMoedas, textoDoEstoque, textoDoPrecoDaBanca } from '../../lib/loja'
import { compraNoticeText } from '../compraNotice'
import type { CompraNotice } from '../playerConnection'

interface PlayerLojaProps {
  mercadorias: readonly LojaItem[]
  onBuy?: (itemId: string) => void
  compra?: CompraNotice
  /** A loja tem hora e agora não há quem atenda: a lista se lê, e nada se pede. */
  fechada?: boolean
}

/**
 * LOJA COM PREÇOS: a banca no cartão. Uma linha por mercadoria — nome, preço,
 * estoque ("Acabou" quando não há) e "Quero". O "Quero" diz no nome acessível
 * QUAL mercadoria ("Quero Xarope de tosse"): uma lista de botões iguais não
 * diria nada a quem navega por leitor de tela. Com um pedido esperando o
 * mestre, nenhum "Quero" liga: um pedido por vez, como o host exige. A do
 * preço a conferir também não: o host não a vende (`itemAVenda`).
 */
export function PlayerLoja({ mercadorias, onBuy, compra, fechada = false }: PlayerLojaProps) {
  const esperando = compra?.phase === 'sent'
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
                  disabled={fechada || esperando || mercadoria.estoque === 0 || preco === null}
                  onClick={() => onBuy(mercadoria.id)}
                >
                  Quero
                </button>
              )}
            </li>
          )
        })}
      </ul>
      {compra !== undefined && (
        <p className={compra.phase === 'sold' ? 'pp-loja__status pp-loja__status--ok' : 'pp-loja__status'} role="status">
          {compraNoticeText(compra)}
        </p>
      )}
    </section>
  )
}
