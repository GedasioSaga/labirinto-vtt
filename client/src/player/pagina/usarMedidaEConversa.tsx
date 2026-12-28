// Sessão do jogador (`main.tsx`), 7º bloco de hooks: a régua compartilhada, o chat, os obstáculos da câmera,
// os menus que valem nesta cena e a reconexão na tela.

import type { SessionProps } from './tipos'
import type { usarEstadoEFerramentas } from './usarEstadoEFerramentas'
import type { usarMenusNotasECaminho } from './usarMenusNotasECaminho'
import { useCallback, useRef, useState } from 'react'
import type { RegionPoint } from '../../types/map'
import type { MedidaCompartilhada } from '../../lib/batalha/ferramentasDoJogador'
import { gravarCompartilharComMestre } from '../compartilharComMestre'
import type { ChatChannel } from '../../lib/chat'
import { coverBounds } from '../playerCamera'
import type { CanalDaConversa, PedidoDeChat } from '../seloDoChat'
import { auraQueOJogadorLiga } from '../../lib/auras'
import { alturaDaFicha } from '../../regras/movimento/altura'
import { jeitoQueAJogadoraTroca } from '../../regras/movimento/jeito'
import { ReconnectingOverlay } from '../ReconnectingOverlay'

type EntradaDeUsarMedidaEConversa = Pick<SessionProps, 'connection'> & Pick<ReturnType<typeof usarEstadoEFerramentas>, 'setMeasuredRoute' | 'medidaAtual' | 'compartilhar' | 'setCompartilhar' | 'state'> & Pick<ReturnType<typeof usarMenusNotasECaminho>, 'pointMenu' | 'menuDaFicha'>

/**
 * Os últimos hooks do `Session` antes das telas, na mesma ordem de antes.
 */
export function usarMedidaEConversa(ctx: EntradaDeUsarMedidaEConversa) {
  const { connection, setMeasuredRoute, medidaAtual, compartilhar, setCompartilhar, pointMenu, state, menuDaFicha } = ctx
  const askCluePeers = useCallback(() => connection.askCluePeers(), [connection])
  const closeWaitEnded = useCallback(() => connection.dismissWaitEnded(), [connection])
  // Caminho da régua: medida nova (ou nenhuma) — a lista de colegas e o "mostrado a…" eram da anterior.
  const settleMeasure = useCallback(
    (points: RegionPoint[] | null) => {
      setMeasuredRoute(points)
      connection.resetRouteShare()
    },
    [connection],
  )
  // COMPARTILHAR COM O MESTRE (B6): a medida ao vivo vai ao host (que a repassa só ao mestre) com o interruptor ligado.
  const medidaMudou = useCallback(
    (medida: MedidaCompartilhada | null) => {
      medidaAtual.current = medida
      if (compartilhar) connection.compartilharMedida(medida)
    },
    [connection, compartilhar],
  )
  const trocarCompartilhar = useCallback(
    (ligado: boolean) => {
      setCompartilhar(ligado)
      gravarCompartilharComMestre(ligado)
      // Desligou: a marca some do mestre na hora. Religou: a medida que está na tela vai já.
      connection.compartilharMedida(ligado ? medidaAtual.current : null)
    },
    [connection],
  )
  const askRoutePeers = useCallback(() => connection.askRoutePeers(), [connection])
  const dismissSharedRoute = useCallback(() => connection.dismissSharedRoute(), [connection])
  // CHAT: a aba "Chat" do Painel.
  const sendChat = useCallback(
    (channel: ChatChannel, text: string, mentions: readonly string[]) => connection.sendChat(channel, text, mentions),
    [connection],
  )
  const readChat = useCallback((channel: ChatChannel) => connection.markChatRead(channel), [connection])
  // O chat pedido de fora do painel (o selo da partida) e o canal que está à vista.
  const [pedidoDeChat, setPedidoDeChat] = useState<PedidoDeChat>({ vez: 0, canal: null })
  const abrirChat = useCallback((canal: CanalDaConversa | null) => setPedidoDeChat(({ vez }) => ({ vez: vez + 1, canal })), [])
  const [chatNaTela, setChatNaTela] = useState<CanalDaConversa | null>(null)
  /** Painel e barra do jogador: a câmera lê, na hora, o que eles cobrem do mapa. */
  const panelRef = useRef<HTMLElement | null>(null)
  const barRef = useRef<HTMLDivElement | null>(null)
  const mapObstacles = useCallback(() => coverBounds(panelRef.current, barRef.current), [])
  // Trocou a cena ou saiu do jogo desde o toque longo: o ponto do menu é de
  // outro mapa, e o menu fecha em vez de pedir no lugar errado.
  const openPointMenu = pointMenu !== null && pointMenu.sceneEpoch === state.sceneEpoch ? pointMenu : null
  // AURA DA FICHA: o menu só vale na cena em que abriu, e enquanto a ficha é dele e tem aura (o mestre pode tirar com o menu aberto).
  const menuDaFichaAberto = menuDaFicha !== null && menuDaFicha.sceneEpoch === state.sceneEpoch && (state.ownTokens ?? []).includes(menuDaFicha.tokenId) ? menuDaFicha : null
  const fichaDoMenu = menuDaFichaAberto === null ? undefined : state.map?.tokens.find((t) => t.id === menuDaFichaAberto.tokenId)
  const auraDoMenu = auraQueOJogadorLiga(fichaDoMenu)
  // JEITO DE ANDAR (22/12/2026, item 22): os que o mestre deixou, enquanto ele deixa.
  const trocaDeJeito = jeitoQueAJogadoraTroca(fichaDoMenu)
  const jeitoDoMenu = trocaDeJeito === null || fichaDoMenu === undefined ? null : { ...trocaDeJeito, altura: alturaDaFicha(fichaDoMenu) }

  // Queda com volta automática na tela de espera: ela fica (esmaecida), o véu por cima. Na mesa, quem o põe é `telasPorCima.tsx`.
  const reconnecting = state.reconnecting && <ReconnectingOverlay info={state.reconnecting} onRetry={() => connection.retryNow()} />
  const closeArrival = useCallback(() => connection.dismissArrival(), [connection])
  return {
    settleMeasure, medidaMudou, mapObstacles, panelRef, barRef, trocarCompartilhar, sendChat, readChat, pedidoDeChat, abrirChat, chatNaTela, setChatNaTela, askCluePeers, closeArrival,
    dismissSharedRoute, askRoutePeers, openPointMenu, menuDaFichaAberto, auraDoMenu, jeitoDoMenu, closeWaitEnded, reconnecting,
  }
}
