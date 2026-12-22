import { formatDiceExpression, type DiceRequest } from '../../lib/dice'
import type { ItemDaBarra } from '../../lib/barraDoMestre/arrasto'
import { IconeDado } from './icones'
import { levarNoArrasto } from './levar'
import { porNaCasa } from './porNaCasa'

/**
 * "LEVAR À BARRA" ao lado do Rolar (22/12/2026, item 45): arrastar põe a rolagem na casa escolhida; o clique, na primeira
 * vazia. `pedido` `null` = a conta escrita não se lê, e não há o que levar.
 */
export function PuxadorDaRolagem({ pedido, escondida }: { pedido: DiceRequest | null; escondida: boolean }) {
  const formula = pedido === null ? '' : formatDiceExpression(pedido)
  const item: ItemDaBarra = { nome: formula, acao: { tipo: 'rolagem', formula, ...(escondida ? { escondida: true as const } : {}) } }
  return (
    <button
      type="button"
      className="gr-bt gr-bt--p bm-puxador"
      disabled={pedido === null}
      draggable={pedido !== null}
      title="Arraste até uma casa da barra de atalhos, ou clique para pôr na primeira vazia"
      onDragStart={(evento) => levarNoArrasto(evento, item)}
      onClick={() => porNaCasa(item, { tipo: 'livre' })}
    >
      <IconeDado />
      Levar à barra
    </button>
  )
}
