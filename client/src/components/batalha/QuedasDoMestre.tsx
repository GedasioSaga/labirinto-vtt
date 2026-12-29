import { useMemo } from 'react'
import { useBatalhaStore } from '../../stores/batalhaStore'
import { useMesa, type Mesa } from './daBatalhaDoMestre/mesa'
import { quedasDaCena } from './dadosDaQueda'
import { consultaDoMestre } from './miraDoMestre'
import { pedidosDaVez, type PedidosDaVez } from './pedidosDaVez'
import { PerguntaDaQueda } from './PerguntaDaQueda'

const MESTRE = { tipo: 'mestre' } as const

/** A peça "De pé": o NPC que caiu a 0 pergunta ao mestre no meio do mapa, com a mesma caixa do jogador (`doApp/telaDoEditor.tsx`). */
export function QuedaDoMestreNoCentro({ sceneKey }: { sceneKey: string }) {
  const mesa = useMesa(sceneKey)
  const pedidos = useMemo(() => pedidosDaVez(useBatalhaStore, sceneKey, MESTRE), [sceneKey])
  return <PerguntaDaQueda itens={quedasDaCena(mesa, 'npc')} onResponder={pedidos.queda} lugar="centro" consulta={consultaDoMestre} />
}

/** Na aba Batalha: os jogadores que caíram e ainda não responderam. Eles respondem na tela deles; o mestre pode responder por quem saiu. */
export function QuedasDosJogadores({ mesa, pedidos }: { mesa: Mesa; pedidos: PedidosDaVez }) {
  const itens = quedasDaCena(mesa, 'jogador')
  if (itens.length === 0) return null
  return (
    <section className="bt-secao" aria-label="Jogadores que caíram">
      <h3 className="bt-secao__titulo">Esperando quem caiu responder</h3>
      <PerguntaDaQueda itens={itens} onResponder={pedidos.queda} />
    </section>
  )
}
