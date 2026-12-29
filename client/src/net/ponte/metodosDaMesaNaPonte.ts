/**
 * Os métodos do mestre na conversa com a mesa: a entrega do NPC, o aviso da ficha que deu,
 * a troca proposta, o dado, o chat do mestre (mandar e apagar), o barulho e o teste
 * secreto. Saiu do `createHostBridge` (Fase 3).
 */
import { tradeSideText } from '../../lib/troca'
import { soNarracao } from '../../regras/narracao'
import type { HostResult, HostSession, HostWorld, PartesDoBroadcast } from '../hostSession'
import type { ImagemDoChatNaPonte } from './imagemDoChatNaPonte'
import { tradeOfferLine } from './textosDaPonte'
import type { HostBridge, HostBridgeDeps } from './tiposDaPonte'

/**
 * O que os métodos da mesa leem da ponte. A sessão (`let` do `createHostBridge`) entra como
 * `lerSessao`.
 */
export interface ContextoDaMesa {
  deps: HostBridgeDeps
  lerSessao: () => HostSession | null
  world: () => HostWorld
  notifyMasterChat: () => void
  persistChat: (write: () => Promise<void> | undefined) => void
  persistChatLine: (result: HostResult) => void
  notifySecretChecksIfChanged: () => void
  dispatch: (result: HostResult) => Promise<void>
  broadcastNow: (partes?: PartesDoBroadcast) => void
  showOpenTrade: (offerId: string, line: string) => void
  /** IMAGEM DO CHAT: a linha apagada levava uma, e os arquivos dela saem do disco. */
  soltarImagem: ImagemDoChatNaPonte['soltarImagem']
}

export function criarMetodosDaMesaNaPonte(ctx: ContextoDaMesa): Pick<HostBridge, 'alvosDaEntregaDoNpc' | 'entregarDoNpc' | 'avisarEntregaDaFicha' | 'proposeTrade' | 'rollDice' | 'masterChatSend' | 'masterSussurro' | 'masterSussurroDelete' | 'puxarTela' | 'masterChatDelete' | 'noise' | 'secretCheck' | 'closeSecretCheck'> {
  const {
    deps,
    lerSessao,
    world,
    notifyMasterChat,
    persistChat,
    persistChatLine,
    notifySecretChecksIfChanged,
    dispatch,
    broadcastNow,
    showOpenTrade,
    soltarImagem,
  } = ctx
  return {
    alvosDaEntregaDoNpc(npcTokenId) {
      const session = lerSessao()
      return session === null ? [] : session.alvosDaEntregaDoNpc(npcTokenId, world())
    },

    entregarDoNpc(entrega) {
      const session = lerSessao()
      if (session === null) return 'Abra a sala: a entrega vai a uma ficha de jogador.'
      if (deps.applyItems === undefined) return 'Esta mesa não grava itens.'
      const result = session.entregarDoNpc(entrega, world())
      if (result.recusa !== undefined) return result.recusa
      if (result.applyItems === undefined) return 'Não deu para entregar.'
      if (deps.applyItems(result.applyItems) === false) return 'O Lobby não aceitou a ficha de quem ia receber. Nada mudou.'
      // O recorte novo (com o item e a imagem dele) sai antes do aviso: o aviso nunca chega antes do item.
      broadcastNow()
      void dispatch(result)
      return null
    },

    avisarEntregaDaFicha(aviso) {
      const session = lerSessao()
      if (session === null) return
      const result = session.avisarEntregaDaFicha(aviso, world())
      if ((result.avisosDaEntrega ?? []).length === 0) return
      // A ficha já gravou (o funil da aventura): o recorte com o item sai antes do aviso, como no "Entregar item".
      broadcastNow()
      void dispatch(result)
    },

    proposeTrade(playerId, tokenId, proposta) {
      const session = lerSessao()
      // Sem quem grave a mochila, "Aceitar" não teria como entregar: a oferta nem sai.
      if (session === null || deps.applyItems === undefined) return 'unavailable'
      const result = session.proposeTrade(playerId, tokenId, proposta, world())
      if (result.offerId === null) return result.refusal ?? 'unavailable'
      void dispatch(result)
      const offer = result.outbound[0]?.msg
      const name = session.listPlayers().find((p) => p.playerId === playerId)?.name ?? ''
      if (offer?.type === 'trade.offer') {
        const oferta = tradeSideText(offer.dou.itens, offer.dou.moedas)
        const pedido = tradeSideText(
          offer.peco.itens.map((item) => item.nome),
          offer.peco.moedas,
        )
        showOpenTrade(result.offerId, tradeOfferLine(name, offer.de, oferta, pedido))
      }
      return 'sent'
    },

    rollDice(request, hidden) {
      const session = lerSessao()
      if (session === null) return null
      const result = session.masterRoll(request, hidden)
      void dispatch(result)
      // A tela do mestre mostra pelo mesmo caminho da rolagem de um jogador.
      if (result.diceRoll !== undefined) deps.onDiceRoll?.(result.diceRoll)
      return result.diceRoll ?? null
    },

    masterChatSend(text, opcoes) {
      const session = lerSessao()
      if (session === null) return false
      // A tela diz só a chave da cena: quem está nela a sessão acha no mundo de agora, que é a ponte que tem.
      const result = session.masterChatSend(
        text,
        opcoes === undefined ? undefined : { ...(opcoes.npc === undefined ? {} : { npc: opcoes.npc }), ...(opcoes.cena === undefined ? {} : { cena: { key: opcoes.cena, mundo: world() } }), ...soNarracao(opcoes) },
      )
      if (!result.sent) return false
      void dispatch(result)
      persistChatLine(result)
      notifyMasterChat()
      return true
    },

    masterSussurro(playerId, text, narracao) {
      const session = lerSessao()
      if (session === null) return false
      const result = session.masterSussurro(playerId, text, undefined, narracao)
      if (!result.sent) return false
      void dispatch(result)
      // Só a tela do mestre relê: o sussurro nunca vai ao disco.
      notifyMasterChat()
      return true
    },

    masterSussurroDelete(id) {
      const session = lerSessao()
      if (session === null) return false
      const result = session.masterSussurroDelete(id)
      if (!result.deleted) return false
      void dispatch(result)
      soltarImagem(result.imagem, true)
      notifyMasterChat()
      return true
    },

    puxarTela(x, y, casas) {
      const session = lerSessao()
      if (session === null) return null
      const { puxados, emOutraCena, ...result } = session.puxarTela({ x, y, ...(casas === undefined ? {} : { casas }) }, world())
      void dispatch(result)
      return { puxados: puxados.length, emOutraCena }
    },

    masterChatDelete(sceneKey, id) {
      const session = lerSessao()
      if (session === null) return false
      const result = session.masterChatDelete(sceneKey, id)
      if (!result.deleted) return false
      void dispatch(result)
      // Some para todos E sai do disco: o arquivo do canal é reescrito sem a linha.
      persistChat(() => deps.deleteChat?.(sceneKey, id))
      soltarImagem(result.imagem, false)
      notifyMasterChat()
      return true
    },

    noise(x, y, rangeCells, opcoes) {
      const session = lerSessao()
      if (session === null) return null
      const { aoOuvir, ...doRuido } = opcoes ?? {}
      const result = session.noise(x, y, rangeCells, world(), doRuido)
      void dispatch(result)
      aoOuvir?.(result.ruidoOuvidoPor)
      return result.outbound.length
    },

    secretCheck(label, playerIds) {
      const session = lerSessao()
      if (session === null) return null
      const result = session.secretCheck(label, playerIds)
      void dispatch(result)
      notifySecretChecksIfChanged()
      const id = result.secretCheckId
      // Pedidos, não envios: quem caiu entra na conta e recebe ao voltar.
      return id === undefined ? 0 : (session.secretChecks().find((check) => check.id === id)?.asked.length ?? 0)
    },

    closeSecretCheck(checkId) {
      const session = lerSessao()
      if (session === null) return
      void dispatch(session.closeSecretCheck(checkId))
      notifySecretChecksIfChanged()
    },
  }
}
