import { type Token, type CarriedItem, type TokenContract, type MapData } from '../../types/map'
import { type AppliedItems, type Doacao, type Outbound, type AlvoDaEntrega, type EntregaDoNpc, type PedidoAoNpc, type PlayerStatus } from './tiposDosPedidos'
import { type HostScene, type HostWorld, allScenes, sceneKey, tableSceneKey } from './mundoDaSessao'
import { nomeOuAlguem, vagaApagada, pilhaCom } from './utilidadesDaSessao'
import { tokenAsSeenByPlayer } from '../../lib/tokenPublicName'
import { type ItemGiveMessage, type ItemGiveRejection, type CoinsGiveMessage, type CoinsGiveRejection, type TradeClosedResult, type TradeAnswerMessage, type TradeCounterMessage, type HostMessage } from '../protocol'
import { TEXTO_DA_FICHA_RECUSADA } from '../protocolo/fichaRecusada'
import { type HostResult, type TradeUpdate } from './resultadoDaSessao'
import { filterMapForPlayer, fichasNaCamadaDoJogador, type PlayerMapView } from '../../lib/fogFilter'
import { carriedItemsOf, tokensTouch, type ItemChange, quantidadeDe, mochilaComItemDoAcervo, cleanItemName } from '../../lib/items'
import { payCoinsChange, moedasLabel, type TradeAsk, tradeSideText, tradeChange, canPay } from '../../lib/troca'
import { type PendingTrade, type PlayerRecord } from './registrosDaSessao'
import { type MochilaPlayerMessage, MOCHILA_MOTIVO_MAX, type MochilaLargarMessage, type MochilaDarMessage } from '../protocoloDaMochila'
import { ACERVO_DA_VAGA } from '../../lib/nuvem/mochilaDoJogador'
import { limiteDeArmas } from '../../lib/batalha/leituraDaFicha'
import { ladoNaBatalha, mesmoLadoNaBatalha, quemLutaPeloDono } from '../../lib/batalha/equipes'
import { equiparNaMochila, guardarNaMochila, ehRecusa, recarregarForaDaBatalha, mochilaComArmaPadrao, type AcervoDaMochila, vagaQueSai, mochilaComOPenteDevolvido } from '../../lib/mochila/armaNaMochila'
import { motivoParaNaoSoltar, centroDaCasaDoMapa } from '../../lib/soltarNaCasa'
import type { ChaoDaChegada } from '../../lib/nevoa/chegadaDela'
import { comAMarcaDaZona } from '../../lib/nevoa/largadoNaZona'
import { dropItemChange } from '../../lib/itemNoMapa'
import { type TrocaPlayerMessage, type TrocaEntregueMessage, type EstadoDaTroca, type TrocaResultadoMessage, TROCA_MOTIVO_MAX } from '../protocoloDaTroca'
import { type HostSessionOptions } from '../contratoDaSessao'
import { type PlayerMemory } from '../memoriaNoHost'
import { type PedidoDevagar } from '../protocoloDoDevagar'
import type { ItemParaElas } from '../../regras/itemDoAcervoParaElas'

// TROCAS NA SESSÃO: dar item e moedas a outra ficha, a troca entre jogadores, a mochila
// (largar, dar, passar) e o pedido de dar ou pagar a um NPC.
// Saiu de hostSession.ts (Fase 3).

export interface ContextoDasTrocas {
  options: HostSessionOptions
  randomId: () => string
  players: Map<string, PlayerRecord>
  byClient: Map<string, string>
  ownership: Record<string, string[]>
  pedidosAoNpc: Map<string, { playerId: string; msg: TrocaPlayerMessage }>
  lastItemGiveAt: Map<string, number>
  pendingTrades: Map<string, PendingTrade>
  lastCoinsGiveAt: Map<string, number>
  /** O chão como a dona da ficha o tem na tela (`lib/nevoa/chegadaDela.ts`): a parede que ela não vê não segura a mão dela. */
  chaoDeQuemChega: (playerId: string, to: MapData, ficha: Token) => ChaoDaChegada
  loansFor: (playerId: string) => Map<string, TokenContract>
  emBatalha: (scene: HostScene) => boolean
  tokenRadiusIn: (playerId: string, map: MapData) => ((tokenId: string) => number)
  statusOf: (playerId: string) => PlayerStatus
  memoryFor: (playerId: string, map: MapData, world: HostWorld) => PlayerMemory
  sceneFor: (playerId: string, world: HostWorld) => HostScene | null
  isOtherPlayersToken: (playerId: string, tokenId: string) => boolean
  backgroundSceneId: (scene: HostScene, world: HostWorld) => { sceneId?: string }
  reply: (clientId: string, msg: HostMessage) => HostResult
  esperaDaJanela: (limits: Map<string, number>, playerId: string) => number
  darDevagar: (clientId: string, pedido: PedidoDevagar, esperarMs: number) => HostResult
  backgroundSceneName: (scene: HostScene, world: HostWorld) => { sceneName?: string }
  fichasDoPersonagem: (playerId: string, world: HostWorld) => { token: Token; scene: HostScene }[]
  autoriaDosItens: (playerId: string) => Pick<AppliedItems, 'autoria'>
  /** O item como as jogadoras podem lê-lo agora (`estadoNaSessao.ts`). */
  itemParaElas: ItemParaElas
}

export function criarTrocasNaSessao(ctx: ContextoDasTrocas) {
  const {
    options, randomId, players, byClient, ownership, pedidosAoNpc, lastItemGiveAt, pendingTrades, lastCoinsGiveAt,
    chaoDeQuemChega, loansFor, emBatalha, tokenRadiusIn, statusOf, memoryFor, sceneFor, isOtherPlayersToken, backgroundSceneId, reply,
    esperaDaJanela, darDevagar, backgroundSceneName, fichasDoPersonagem, autoriaDosItens, itemParaElas,
  } = ctx

  /**
   * DAR ITEM (decisão 8): o aviso dos dois lados e a linha do mestre, todos
   * pelo nome das FICHAS, porque o item sai de uma ficha e entra em outra
   * ("Ryoko deu Faca a Lírio"). Quem deu lê a ficha que recebeu como ELE a vê
   * (o do recorte, `targetSeenName`); quem recebeu, a ficha que deu como a
   * mesa a lê (o "Nome para os jogadores"); o mestre, os nomes de verdade.
   * Sem nome, "Alguém". Colega fora do ar ou fora do jogo não recebe aviso: o
   * item chega do mesmo jeito.
   */
  const doacaoPara = (playerId: string, giverToken: Token, target: Token, targetSeenName: string, verbo: Doacao['verbo'], oQue: string, scene: HostScene, world: HostWorld): Doacao => {
    const giver = players.get(playerId)
    const ownerId = Object.entries(ownership).find(([owner, ids]) => owner !== playerId && ids.includes(target.id))?.[0]
    const owner = ownerId === undefined ? undefined : players.get(ownerId)
    const avisos: Outbound[] = []
    if (giver !== undefined && giver.clientId !== null) {
      avisos.push({ clientId: giver.clientId, msg: { type: 'item.given', papel: 'deu', verbo, oQue, quem: nomeOuAlguem(targetSeenName) } })
    }
    if (ownerId !== undefined && owner !== undefined && owner.clientId !== null && statusOf(ownerId) === 'playing') {
      const giverSeenName = tokenAsSeenByPlayer(giverToken, false).name
      avisos.push({ clientId: owner.clientId, msg: { type: 'item.given', papel: 'recebeu', verbo, oQue, quem: nomeOuAlguem(giverSeenName) } })
    }
    return { de: nomeOuAlguem(giverToken.name), para: nomeOuAlguem(target.name), verbo, oQue, ...backgroundSceneName(scene, world), avisos }
  }

  /**
   * VULTO SEM DONO (0.6.39): a ficha é de um colega que ele RECONHECE na tela. Em vulto ou com outro nome ela chega
   * como ficha comum, e a resposta tem de ser a de um NPC: outra diria que há um jogador ali.
   */
  const ehColegaNaTela = (playerId: string, tokenId: string, view: PlayerMapView): boolean =>
    isOtherPlayersToken(playerId, tokenId) && view.fichasSemDono?.has(tokenId) !== true

  /**
   * "Dar a…": o item sai da mochila de uma ficha DELE e entra na de um COLEGA
   * (ficha de outro jogador) que ele vê agora e que está encostada. Ficha do
   * mestre (NPC), a própria, a que ele não vê, a do colega em vulto ou com
   * outro nome e item que ele não tem respondem o mesmo `unavailable`.
   */
  function handleItemGive(clientId: string, msg: ItemGiveMessage, world: HostWorld): HostResult {
    const playerId = byClient.get(clientId)
    if (playerId === undefined) return reply(clientId, { type: 'error', reason: 'not_joined' })
    if (statusOf(playerId) !== 'playing') return { outbound: [] }
    const scene = sceneFor(playerId, world)
    if (scene === null) return { outbound: [] }
    const espera = esperaDaJanela(lastItemGiveAt, playerId)
    if (espera > 0) return darDevagar(clientId, msg, espera)

    const reject = (reason: ItemGiveRejection): HostResult => reply(clientId, { type: 'item.give.rejected', reason })
    const map = scene.map
    const owned = new Set(ownership[playerId] ?? [])
    const memory = memoryFor(playerId, map, world)
    const view = filterMapForPlayer(map, playerId, ownership, tokenRadiusIn(playerId, map), memory.exp, memory.doors, undefined, undefined, loansFor(playerId))
    const masterToken = (id: string): Token | undefined => map.tokens.find((t) => t.id === id)
    const giverSeen = view.map.tokens.find((t) => owned.has(t.id) && carriedItemsOf(masterToken(t.id) ?? t).some((item) => item.id === msg.itemId))
    const targetSeen = view.map.tokens.find((t) => t.id === msg.toTokenId && !owned.has(t.id))
    const targetIsPlayer = ehColegaNaTela(playerId, msg.toTokenId, view)
    const giver = giverSeen === undefined ? undefined : masterToken(giverSeen.id)
    const target = targetSeen === undefined ? undefined : masterToken(targetSeen.id)
    const item = giver === undefined ? undefined : carriedItemsOf(giver).find((i) => i.id === msg.itemId)
    if (giverSeen === undefined || targetSeen === undefined || !targetIsPlayer || giver === undefined || target === undefined || item === undefined) {
      return reject('unavailable')
    }
    if (!tokensTouch(giverSeen, targetSeen, map.grid)) return reject('far')
    // ACERVO DE ITENS: a pilha vai inteira, e o aviso diz quantos.
    const oQue = item.quantidade !== undefined && item.quantidade > 1 ? `${item.nome} ×${item.quantidade}` : item.nome
    return {
      outbound: [],
      applyItems: {
        ...backgroundSceneId(scene, world),
        mochilas: [
          { tokenId: giver.id, mochila: carriedItemsOf(giver).filter((i) => i.id !== item.id) },
          // ITEM QUE ILUMINA (decisão do usuário, 18/11/2026; contrato de `CarriedItem.acesa`): dar não leva o aceso.
          { tokenId: target.id, mochila: [...carriedItemsOf(target), vagaApagada(item)] },
        ],
        ...autoriaDosItens(playerId),
      },
      seNaoGravar: () => [{ clientId, msg: { type: 'item.give.rejected', reason: 'unavailable', fichaRecusada: true } }],
      doacao: doacaoPara(playerId, giver, target, targetSeen.name, 'deu', oQue, scene, world),
    }
  }

  /**
   * MOEDAS E TROCA — "Pagar a…": no molde do "Dar a…". O alvo é ficha de um
   * COLEGA que ele vê agora; paga a primeira ficha DELE encostada nela que
   * tem o bastante, com a bolsa do mapa do mestre (a do recorte não conta).
   * NPC, a própria e a que ele não vê respondem o mesmo `unavailable`.
   */
  function handleCoinsGive(clientId: string, msg: CoinsGiveMessage, world: HostWorld): HostResult {
    const playerId = byClient.get(clientId)
    if (playerId === undefined) return reply(clientId, { type: 'error', reason: 'not_joined' })
    if (statusOf(playerId) !== 'playing') return { outbound: [] }
    const scene = sceneFor(playerId, world)
    if (scene === null) return { outbound: [] }
    const espera = esperaDaJanela(lastCoinsGiveAt, playerId)
    if (espera > 0) return darDevagar(clientId, msg, espera)

    const reject = (reason: CoinsGiveRejection): HostResult => reply(clientId, { type: 'coins.give.rejected', reason })
    const map = scene.map
    const owned = new Set(ownership[playerId] ?? [])
    const memory = memoryFor(playerId, map, world)
    const view = filterMapForPlayer(map, playerId, ownership, tokenRadiusIn(playerId, map), memory.exp, memory.doors, undefined, undefined, loansFor(playerId))
    const masterToken = (id: string): Token | undefined => map.tokens.find((t) => t.id === id)
    const targetSeen = view.map.tokens.find((t) => t.id === msg.toTokenId && !owned.has(t.id))
    const target = targetSeen === undefined ? undefined : masterToken(targetSeen.id)
    if (targetSeen === undefined || target === undefined || !ehColegaNaTela(playerId, msg.toTokenId, view)) return reject('unavailable')
    const touching = view.map.tokens.filter((t) => owned.has(t.id) && tokensTouch(t, targetSeen, map.grid))
    if (touching.length === 0) return reject('far')
    for (const seen of touching) {
      const giver = masterToken(seen.id)
      if (giver === undefined) continue
      const change = payCoinsChange(giver, target, msg.moedas)
      if (change !== null) {
        return {
          outbound: [],
          applyItems: { ...backgroundSceneId(scene, world), ...change, ...autoriaDosItens(playerId) },
          seNaoGravar: () => [{ clientId, msg: { type: 'coins.give.rejected', reason: 'unavailable', fichaRecusada: true } }],
          // O "Pagar a…" acompanha o "Dar item" (decisão 8): aviso aos três.
          doacao: doacaoPara(playerId, giver, target, targetSeen.name, 'pagou', moedasLabel(msg.moedas), scene, world),
        }
      }
    }
    return reject('short')
  }

  /** Esquece as ofertas abertas do jogador (queda, kick, "Dispensar"). */
  function forgetTradesOf(playerId: string): void {
    for (const [offerId, trade] of [...pendingTrades]) if (trade.playerId === playerId) pendingTrades.delete(offerId)
  }

  /** A ficha da oferta no mundo de AGORA, só se continua sendo do jogador. */
  function tradeTokenNow(trade: PendingTrade, world: HostWorld): { token: Token; scene: HostScene } | null {
    if (!(ownership[trade.playerId] ?? []).includes(trade.tokenId)) return null
    const scene = allScenes(world).find((s) => sceneKey(s) === trade.mapId)
    const token = scene?.map.tokens.find((t) => t.id === trade.tokenId)
    return scene === undefined || token === undefined ? null : { token, scene }
  }

  /**
   * A ficha `tokenId` está escondida do jogador (escondida pelo mestre ou numa
   * camada oculta): a mesma regra que a tira do recorte dele (`sceneOfOwnToken`).
   * Oferta ou troca por ela contaria que existe e o que carrega.
   */
  function hiddenFromPlayer(scene: HostScene, tokenId: string): boolean {
    return !fichasNaCamadaDoJogador(scene.map).some((t) => t.id === tokenId && t.hidden !== true)
  }

  /** O nome do que se pede, lido na mochila da ficha (o jogador lê o que já tem). */
  function askText(token: Token | undefined, ask: TradeAsk): string {
    const mochila = token === undefined ? [] : carriedItemsOf(token)
    const nomes = ask.itemIds.map((id) => mochila.find((item) => item.id === id)?.nome ?? id)
    return tradeSideText(nomes, ask.moedas)
  }

  /** A linha da Caixa do mestre sobre a oferta. */
  function tradeUpdateOf(trade: PendingTrade, kind: TradeUpdate['kind'], pedido: string): TradeUpdate {
    return {
      offerId: trade.offerId,
      playerName: players.get(trade.playerId)?.name ?? '',
      de: trade.terms.de,
      kind,
      oferta: tradeSideText(trade.terms.dou.itens, trade.terms.dou.moedas),
      pedido,
    }
  }

  /**
   * Fecha a oferta trocando o que `ask` diz pelo que o mestre dá. Revalida no
   * mundo de agora: a ficha ainda é dele, está na cena e tem o que paga.
   * Não deu: `trade.closed unavailable`. `clientId` é a conexão de agora.
   */
  function closeTradeWith(trade: PendingTrade, ask: TradeAsk, clientId: string, world: HostWorld): HostResult & { failed: boolean } {
    pendingTrades.delete(trade.offerId)
    const found = tradeTokenNow(trade, world)
    // Escondida depois da oferta: nada troca de mão, e o "done" não conta que ela ainda existe.
    const change = found === null || hiddenFromPlayer(found.scene, trade.tokenId) ? null : tradeChange(found.token, trade.terms.dou, ask, randomId)
    const closed = (result: TradeClosedResult): Outbound[] => [{ clientId, msg: { type: 'trade.closed', offerId: trade.offerId, result } }]
    if (found === null || change === null) return { outbound: closed('unavailable'), failed: true }
    return {
      outbound: closed('done'),
      applyItems: { ...backgroundSceneId(found.scene, world), ...change, ...autoriaDosItens(trade.playerId) },
      // A oferta fechou para os dois: reabri-la sozinha voltaria à mesma recusa em círculo.
      seNaoGravar: () => [{ clientId, msg: { type: 'trade.closed', offerId: trade.offerId, result: 'unavailable', fichaRecusada: true } }],
      naoGravou: { tradeUpdate: tradeUpdateOf(trade, 'recusada', askText(found.token, ask)) },
      failed: false,
    }
  }

  /** A oferta aberta `offerId`, só se é DESTE jogador. */
  const ownTrade = (playerId: string, offerId: string): PendingTrade | undefined => {
    const trade = pendingTrades.get(offerId)
    return trade?.playerId === playerId ? trade : undefined
  }

  /**
   * A resposta do jogador à oferta. Oferta de outro, já fechada ou com
   * contraproposta esperando o mestre morre em silêncio.
   */
  function handleTradeAnswer(clientId: string, msg: TradeAnswerMessage, world: HostWorld): HostResult {
    const playerId = byClient.get(clientId)
    if (playerId === undefined) return reply(clientId, { type: 'error', reason: 'not_joined' })
    const trade = ownTrade(playerId, msg.offerId)
    if (trade === undefined || trade.counter !== undefined) return { outbound: [] }
    if (msg.answer === 'refuse') {
      pendingTrades.delete(trade.offerId)
      return {
        outbound: [{ clientId, msg: { type: 'trade.closed', offerId: trade.offerId, result: 'refused' } }],
        tradeUpdate: tradeUpdateOf(trade, 'refused', askText(tradeTokenNow(trade, world)?.token, trade.terms.peco)),
      }
    }
    const pedido = askText(tradeTokenNow(trade, world)?.token, trade.terms.peco)
    const { failed, ...result } = closeTradeWith(trade, trade.terms.peco, clientId, world)
    return { ...result, tradeUpdate: tradeUpdateOf(trade, failed ? 'failed' : 'accepted', pedido) }
  }

  /**
   * A contraproposta: o que ele dá no lugar do pedido, conferido na ficha da
   * oferta (itens da mochila dela, moedas da bolsa dela). Vazia morre em
   * silêncio (o cliente nem a manda); boa, espera o mestre. A ficha da oferta
   * não paga, ou saiu da cena dele: a troca fecha `unavailable` e o mestre lê
   * que não deu — calar deixaria o cartão dele em "enviada" para sempre.
   */
  function handleTradeCounter(clientId: string, msg: TradeCounterMessage, world: HostWorld): HostResult {
    const playerId = byClient.get(clientId)
    if (playerId === undefined) return reply(clientId, { type: 'error', reason: 'not_joined' })
    const trade = ownTrade(playerId, msg.offerId)
    if (trade === undefined || trade.counter !== undefined) return { outbound: [] }
    const counter: TradeAsk = { itemIds: [...new Set(msg.itemIds)], moedas: msg.moedas }
    if (counter.itemIds.length === 0 && counter.moedas === 0) return { outbound: [] }
    const found = tradeTokenNow(trade, world)
    if (found === null || hiddenFromPlayer(found.scene, trade.tokenId) || !canPay(found.token, counter)) {
      pendingTrades.delete(trade.offerId)
      return {
        outbound: [{ clientId, msg: { type: 'trade.closed', offerId: trade.offerId, result: 'unavailable' } }],
        tradeUpdate: tradeUpdateOf(trade, 'failed', askText(found?.token, counter)),
      }
    }
    trade.counter = counter
    return { outbound: [], tradeUpdate: tradeUpdateOf(trade, 'countered', askText(found.token, counter)) }
  }


  /**
   * A MOCHILA DO JOGADOR NA LAN (itens refeitos, E5b; o contrato com a tela é `protocoloDaMochila.ts`):
   * equipar, guardar, recarregar fora da batalha, dar e largar com quantidade, na ficha DELE de verdade
   * (`fichasDoPersonagem`: sem empréstimo nem NPC do mestre). As regras são as da mochila do mestre
   * (`lib/mochila/armaNaMochila.ts`) com o Acervo do app (`options.acervoDaMochila`; sem ele, o que a
   * vaga traz). Valeu: grava pelo caminho dos itens (o do "Dar a…", que leva à ficha) e responde
   * `mochila.resultado` só a quem pediu; a mochila nova chega no recorte seguinte.
   */
  function handleMochila(clientId: string, msg: MochilaPlayerMessage, world: HostWorld): HostResult {
    const playerId = byClient.get(clientId)
    if (playerId === undefined) return reply(clientId, { type: 'error', reason: 'not_joined' })
    const recusa = (motivo: string): HostResult => ({ outbound: [], respostaDaMochila: { clientId, msg: { type: 'mochila.resultado', reqId: msg.reqId, ok: false, motivo: motivo.slice(0, MOCHILA_MOTIVO_MAX) } } })
    if (statusOf(playerId) !== 'playing') return recusa('Você ainda não está na mesa')
    const ficha = fichasDoPersonagem(playerId, world).find(({ token }) => token.id === msg.tokenId)
    if (ficha === undefined) return recusa('Esta ficha não é sua')
    const { scene, token } = ficha
    const acervo = options.acervoDaMochila?.() ?? ACERVO_DA_VAGA
    const mochila = carriedItemsOf(token)
    const ok: HostResult = { outbound: [], respostaDaMochila: { clientId, msg: { type: 'mochila.resultado', reqId: msg.reqId, ok: true } } }
    const feito = (change: ItemChange): HostResult => ({ ...ok, applyItems: { ...backgroundSceneId(scene, world), ...change, ...autoriaDosItens(playerId) }, naoGravou: recusa(TEXTO_DA_FICHA_RECUSADA) })
    switch (msg.type) {
      case 'mochila.equipar': {
        const personagem = token.characterId === null ? undefined : world.rpg?.personagens.find((candidato) => candidato.id === token.characterId)
        const limite = personagem === undefined ? null : limiteDeArmas(personagem)
        const nova = msg.equipado ? equiparNaMochila(mochila, msg.vagaId, limite, personagem?.nome ?? token.name, acervo) : guardarNaMochila(mochila, msg.vagaId)
        if (ehRecusa(nova)) return recusa(nova.recusa)
        // Já estava como ele pediu: nada a gravar.
        if (nova.length === mochila.length && nova.every((vaga, i) => vaga === mochila[i])) return ok
        return feito({ mochilas: [{ tokenId: token.id, mochila: nova }] })
      }
      case 'mochila.recarregar': {
        // Na batalha a recarga gasta a ação da vez (decisão 3): é da batalha, não daqui.
        if (emBatalha(scene)) return recusa('Na batalha, recarregue pela sua vez.')
        const feita = recarregarForaDaBatalha(mochila, msg.armaVagaId, msg.balaVagaId, acervo, randomId())
        return ehRecusa(feita) ? recusa(feita.recusa) : feito({ mochilas: [{ tokenId: token.id, mochila: feita.mochila }] })
      }
      case 'mochila.dar':
        return darDaMochila(playerId, msg, ficha, acervo, recusa, feito, world)
      case 'mochila.largar':
        return largarDaMochila(msg, ficha, acervo, recusa, feito)
      case 'mochila.soltar': {
        // Inventário no painel (04/12/2026): o item arrastado cai na casa onde o jogador soltou, até 1 casa da ficha;
        // a mesma régua que acendeu as casas na tela, conferida de novo aqui no mapa do mestre, sem as paredes que a tela dela não mostra.
        const chao = chaoDeQuemChega(playerId, scene.map, token)
        const motivo = motivoParaNaoSoltar(chao.mapa, token, { col: msg.col, row: msg.row })
        if (motivo !== null) return recusa(motivo)
        const casa = centroDaCasaDoMapa({ col: msg.col, row: msg.row }, scene.map.grid)
        // DECISÃO DO CLAUDE (28/12/2026): dentro da sala secreta fechada, o item cai aos pés dela. Dizer "tem uma parede" conta a sala, e
        // lá dentro o item sumiria da tela de quem o soltou.
        return largarDaMochila(msg, ficha, acervo, recusa, feito, chao.naSecreta(casa) ? undefined : casa)
      }
      case 'mochila.padrao': {
        // Bugs de 28/11/2026: o dono marca a "Arma padrão" pela tela dele, pela mesma regra do mestre (só arma equipada).
        const nova = mochilaComArmaPadrao(mochila, msg.vagaId, msg.marcar, acervo)
        if (ehRecusa(nova)) return recusa(nova.recusa)
        if (nova.every((vaga, i) => vaga.armaPadrao === mochila[i]?.armaPadrao)) return ok
        return feito({ mochilas: [{ tokenId: token.id, mochila: nova }] })
      }
    }
  }

  /**
   * "Largar no chão" COM QUANTIDADE (E5b): `quantidade` da vaga cai ao lado da ficha, no piso dela, pela
   * regra do largar de sempre (`dropItemChange`: imagem no chão ou estrela, todos os dados). A arma vai
   * vazia e guardada (A8): as balas do pente voltam antes para a mochila; o aceso fica.
   */
  function largarDaMochila(
    msg: Pick<MochilaLargarMessage, 'vagaId' | 'quantidade'>,
    ficha: { token: Token; scene: HostScene },
    acervo: AcervoDaMochila,
    recusa: (motivo: string) => HostResult,
    feito: (change: ItemChange) => HostResult,
    /** Onde cai (o meio da casa do `mochila.soltar`); ausente = onde a ficha está, o largar de sempre. */
    onde?: { x: number; y: number },
  ): HostResult {
    const { scene, token } = ficha
    const mochila = carriedItemsOf(token)
    const vaga = mochila.find((item) => item.id === msg.vagaId)
    if (vaga === undefined) return recusa('O item já não está na mochila.')
    const tem = quantidadeDe(vaga)
    if (msg.quantidade > tem) return recusa(`Você só tem ${tem} ${vaga.nome}.`)
    const resta = tem - msg.quantidade
    const queCai = pilhaCom(vagaQueSai(vagaApagada(vaga)), msg.quantidade)
    // O largar de sempre sobre uma mochila só com o que cai: a mochila de verdade é a de baixo.
    const noChao = dropItemChange(scene.map, { ...token, ...onde, mochila: [queCai] }, vaga.id, randomId())
    if (noChao?.addProp === undefined) return recusa(`Não deu para largar ${vaga.nome}.`)
    const fica = resta > 0 ? mochila.map((item) => (item === vaga ? pilhaCom(item, resta) : item)) : semAVaga(mochila, vaga.id, acervo)
    return feito({ ...noChao, addProp: comAMarcaDaZona(scene.map, noChao.addProp), mochilas: [{ tokenId: token.id, mochila: fica }] })
  }

  /** A mochila sem a vaga que saiu inteira; a arma devolve antes as balas do pente à mochila (A8). */
  function semAVaga(mochila: readonly CarriedItem[], vagaId: string, acervo: AcervoDaMochila): CarriedItem[] {
    return mochilaComOPenteDevolvido(mochila, vagaId, acervo, randomId()).mochila.filter((item) => item.id !== vagaId)
  }

  /**
   * "Dar a…" COM QUANTIDADE (E5b): `quantidade` da vaga a um COLEGA (ficha de outro jogador) que ele vê
   * agora e que está encostado, como o `item.give`. A pilha do mesmo item do Acervo soma na dele
   * (`mochilaComItemDoAcervo`, a regra do "Dar a…" do mestre); o que não coube fica com quem deu. A
   * vaga que sai inteira devolve antes as balas do pente à mochila de quem deu (A8) e vai guardada.
   */
  function darDaMochila(
    playerId: string,
    msg: MochilaDarMessage,
    ficha: { token: Token; scene: HostScene },
    acervo: AcervoDaMochila,
    recusa: (motivo: string) => HostResult,
    feito: (change: ItemChange) => HostResult,
    world: HostWorld,
  ): HostResult {
    const { scene, token } = ficha
    const map = scene.map
    const owned = new Set(ownership[playerId] ?? [])
    const memory = memoryFor(playerId, map, world)
    const view = filterMapForPlayer(map, playerId, ownership, tokenRadiusIn(playerId, map), memory.exp, memory.doors, undefined, undefined, loansFor(playerId))
    const giverSeen = view.map.tokens.find((t) => t.id === token.id)
    const targetSeen = view.map.tokens.find((t) => t.id === msg.paraTokenId && !owned.has(t.id))
    const target = map.tokens.find((t) => t.id === msg.paraTokenId)
    if (giverSeen === undefined || targetSeen === undefined || target === undefined || !ehColegaNaTela(playerId, msg.paraTokenId, view)) {
      return recusa('Só dá para dar a um colega que você vê nesta cena.')
    }
    if (!tokensTouch(giverSeen, targetSeen, map.grid)) return recusa(`Chegue perto de ${nomeOuAlguem(targetSeen.name)} para dar.`)
    const passado = passarDaMochila(token, target, targetSeen.name, msg.vagaId, msg.quantidade, acervo)
    if (typeof passado === 'string') return recusa(passado)
    // O aviso do "Dar a…" da vaga inteira (`handleItemGive`), menos o de quem deu: ele já lê a resposta na mochila.
    const doacao = doacaoPara(playerId, token, target, targetSeen.name, 'deu', passado.oQue, scene, world)
    const quemDeu = players.get(playerId)?.clientId
    return { ...feito(passado.change), doacao: { ...doacao, avisos: doacao.avisos.filter(({ clientId }) => clientId !== quemDeu) } }
  }

  /** A recusa da batalha (decisão 9), pelo nome que a tela mostra: o da ficha de personagem contaria quem é a ficha disfarçada. */
  const recusaDoOutroLado = (targetSeenName: string): string => `Na batalha, item só vai para aliado: ${nomeOuAlguem(targetSeenName)} está do outro lado`

  /**
   * VULTO SEM DONO (0.6.39): a batalha recusaria `para` se ele fosse um NPC? Sem equipes, o colega é aliado e o NPC,
   * não: aceitar o pedido a um "Mercador" que luta diria que ele é de um jogador. É a conta de `motivoDoDarNaLuta`.
   */
  function doOutroLadoSeFosseNpc(de: Token, para: Token, scene: HostScene, world: HostWorld): boolean {
    const turnos = options.ponteDaBatalha?.cena(tableSceneKey(scene))?.turnos
    if (turnos === undefined || de.characterId === null || para.characterId === null) return false
    const temCarta = (personagemId: string): boolean => turnos.cartas.some((carta) => carta.personagemId === personagemId && carta.bando === undefined)
    if (!temCarta(de.characterId) || !temCarta(para.characterId)) return false
    const personagens = (world.rpg?.personagens ?? []).map((personagem): typeof personagem => (personagem.id === para.characterId ? { ...personagem, tipo: 'npc' } : personagem))
    const lados = { equipes: world.rpg?.equipes, personagens, invocados: quemLutaPeloDono(turnos) }
    return ladoNaBatalha(de.characterId, lados) !== null && !mesmoLadoNaBatalha(de.characterId, para.characterId, lados)
  }

  /**
   * O dar de uma ficha a outra, já encostadas (o colega do `mochila.dar`, o NPC do `troca.dar`): a regra da
   * batalha, a vaga, quantos cabem. A pilha do mesmo item do Acervo soma na de quem recebe; o que não coube fica
   * com quem deu. Devolve a mudança e o que foi ("Faca ×2"), ou a frase da recusa.
   */
  function passarDaMochila(token: Token, target: Token, targetSeenName: string, vagaId: string, quantidade: number, acervo: AcervoDaMochila): { change: ItemChange; oQue: string; imagem?: string } | string {
    // Decisão 9: na batalha, item só vai para aliado (quem está do outro lado NAQUELA luta recusa, como no "Dar a…" do mestre).
    if (token.characterId !== null && target.characterId !== null) {
      const naLuta = options.motivoDoDarNaLuta?.(token.characterId, target.characterId) ?? null
      if (naLuta !== null) return recusaDoOutroLado(targetSeenName)
    }
    const mochila = carriedItemsOf(token)
    const vaga = mochila.find((item) => item.id === vagaId)
    if (vaga === undefined) return 'O item já não está na mochila.'
    const tem = quantidadeDe(vaga)
    if (quantidade > tem) return `Você só tem ${tem} ${vaga.nome}.`
    // Só os dados da coisa vão: o aceso, o equipado e o pente são de quem tinha (`vagaQueSai`, como no `passarAoAliado`).
    const recebeu = mochilaComItemDoAcervo(carriedItemsOf(target), vagaQueSai(vagaApagada(vaga)), quantidade, randomId())
    if (recebeu === null || recebeu.entraram < 1) return `A mochila de ${nomeOuAlguem(targetSeenName)} não cabe mais ${vaga.nome}.`
    const resta = tem - recebeu.entraram
    const doador = resta > 0 ? mochila.map((item) => (item === vaga ? pilhaCom(item, resta) : item)) : semAVaga(mochila, vaga.id, acervo)
    const change: ItemChange = {
      mochilas: [
        { tokenId: token.id, mochila: doador },
        { tokenId: target.id, mochila: recebeu.mochila },
      ],
    }
    const oQue = recebeu.entraram > 1 ? `${vaga.nome} ×${recebeu.entraram}` : vaga.nome
    return vaga.imagem === undefined || vaga.imagem === null ? { change, oQue } : { change, oQue, imagem: vaga.imagem }
  }

  /**
   * TROCA COM NPC (N1, pedido do dono de 02/12; `protocoloDaTroca.ts`): confere o pedido contra o mundo de AGORA,
   * no pedido e de novo no "Aceitar" do mestre. O alvo é um NPC (ficha que não é de jogador nenhum, ou a do colega que
   * a tela dele mostra como uma) que ele VÊ e que está ENCOSTADO numa ficha dele; o item é da ficha dele de verdade (`fichasDoPersonagem`), e as moedas saem
   * da primeira ficha dele encostada que tem o bastante (a régua do `coins.give`). Devolve a mudança ou a frase.
   */
  function conferirTrocaComNpc(
    playerId: string,
    msg: TrocaPlayerMessage,
    world: HostWorld,
  ): { scene: HostScene; change: ItemChange; deNome: string; paraNome: string; quem: string; oQue: string; imagem?: string } | string {
    const naoEhNpc = 'Só dá para pedir isso a um NPC que você vê nesta cena.'
    const owned = new Set(ownership[playerId] ?? [])
    const ehNpc = (tokenId: string, view: PlayerMapView) => !owned.has(tokenId) && !ehColegaNaTela(playerId, tokenId, view)
    if (msg.type === 'troca.dar') {
      const ficha = fichasDoPersonagem(playerId, world).find(({ token }) => token.id === msg.tokenId)
      if (ficha === undefined) return 'Esta ficha não é sua'
      const { scene, token } = ficha
      const map = scene.map
      const memory = memoryFor(playerId, map, world)
      const view = filterMapForPlayer(map, playerId, ownership, tokenRadiusIn(playerId, map), memory.exp, memory.doors, undefined, undefined, loansFor(playerId))
      const giverSeen = view.map.tokens.find((t) => t.id === token.id)
      const targetSeen = view.map.tokens.find((t) => t.id === msg.paraTokenId)
      const target = map.tokens.find((t) => t.id === msg.paraTokenId)
      if (giverSeen === undefined || targetSeen === undefined || target === undefined || !ehNpc(target.id, view)) return naoEhNpc
      if (!tokensTouch(giverSeen, targetSeen, map.grid)) return `Chegue perto de ${nomeOuAlguem(targetSeen.name)} para dar.`
      if (isOtherPlayersToken(playerId, target.id) && doOutroLadoSeFosseNpc(token, target, scene, world)) return recusaDoOutroLado(targetSeen.name)
      const passado = passarDaMochila(token, target, targetSeen.name, msg.vagaId, msg.quantidade, options.acervoDaMochila?.() ?? ACERVO_DA_VAGA)
      if (typeof passado === 'string') return passado
      return { scene, ...passado, deNome: nomeOuAlguem(token.name), paraNome: nomeOuAlguem(target.name), quem: nomeOuAlguem(targetSeen.name) }
    }
    const scene = sceneFor(playerId, world)
    if (scene === null) return naoEhNpc
    const map = scene.map
    const memory = memoryFor(playerId, map, world)
    const view = filterMapForPlayer(map, playerId, ownership, tokenRadiusIn(playerId, map), memory.exp, memory.doors, undefined, undefined, loansFor(playerId))
    const targetSeen = view.map.tokens.find((t) => t.id === msg.paraTokenId)
    const target = map.tokens.find((t) => t.id === msg.paraTokenId)
    if (targetSeen === undefined || target === undefined || !ehNpc(target.id, view)) return naoEhNpc
    const touching = view.map.tokens.filter((t) => owned.has(t.id) && tokensTouch(t, targetSeen, map.grid))
    if (touching.length === 0) return `Chegue perto de ${nomeOuAlguem(targetSeen.name)} para pagar.`
    for (const seen of touching) {
      const giver = map.tokens.find((t) => t.id === seen.id)
      const change = giver === undefined ? null : payCoinsChange(giver, target, msg.moedas)
      if (giver !== undefined && change !== null) {
        return { scene, change, deNome: nomeOuAlguem(giver.name), paraNome: nomeOuAlguem(target.name), quem: nomeOuAlguem(targetSeen.name), oQue: moedasLabel(msg.moedas) }
      }
    }
    return 'A sua ficha ao lado dele não tem tantas moedas.'
  }

  /** N2: os jogadores donos da ficha `tokenId` (o "Atribuir" pode dar a mesma ficha a mais de um). */
  const donosDaFicha = (tokenId: string): string[] => Object.entries(ownership).flatMap(([playerId, ids]) => (ids.includes(tokenId) ? [playerId] : []))

  /** N2: o NPC (ficha de jogador nenhum) e a cena dele, em qualquer cena servida. */
  const npcNaCena = (npcTokenId: string, world: HostWorld): { scene: HostScene; npc: Token } | null => {
    if (donosDaFicha(npcTokenId).length > 0) return null
    for (const scene of allScenes(world)) {
      const npc = scene.map.tokens.find((t) => t.id === npcTokenId)
      if (npc !== undefined) return { scene, npc }
    }
    return null
  }

  /** N2: as fichas de jogador ENCOSTADAS no NPC, na cena dele (a régua do dar entre colegas, `tokensTouch`). */
  const alvosDaEntrega = (scene: HostScene, npc: Token): AlvoDaEntrega[] =>
    scene.map.tokens.flatMap((t) => {
      const donos = donosDaFicha(t.id)
      if (t.id === npc.id || donos.length === 0 || !tokensTouch(t, npc, scene.map.grid)) return []
      const jogador = donos.flatMap((playerId) => players.get(playerId)?.name ?? []).join(', ')
      return [{ tokenId: t.id, nome: nomeOuAlguem(t.name), jogador: jogador === '' ? 'Jogador' : jogador }]
    })

  /**
   * N2: "Hector 2 te entregou …" a cada dono da ficha `tokenId` que está jogando. `de` = quem entregou, pelo nome
   * que a mesa mostra ("Nome para os jogadores"; sem nome, "Alguém"); `null` = ninguém no mapa, "Alguém".
   */
  const avisosDaEntrega = (tokenId: string, de: Token | null, verbo: TrocaEntregueMessage['verbo'], oQue: string, imagem: string | undefined): { clientId: string; msg: TrocaEntregueMessage }[] => {
    const quem = de === null ? 'Alguém' : nomeOuAlguem(tokenAsSeenByPlayer(de, false).name)
    return donosDaFicha(tokenId).flatMap((playerId) => {
      const clientId = players.get(playerId)?.clientId ?? null
      if (clientId === null || statusOf(playerId) !== 'playing') return []
      return [{ clientId, msg: { type: 'troca.entregue' as const, quem, verbo, oQue, ...(imagem !== undefined ? { imagem } : {}) } }]
    })
  }

  /**
   * N2: a mudança do que o NPC entrega à ficha `para`. Da mochila, pelo `passarDaMochila` (o mesmo dar entre
   * fichas, com a regra da batalha); do Acervo, nasce na mochila dele (a mesma regra da batalha, nada sai do NPC);
   * moedas, pela régua do "Pagar a…". Devolve a mudança e o que foi, ou a frase da recusa (que o mestre lê).
   */
  function mudancaDaEntrega(npc: Token, para: Token, origem: EntregaDoNpc['origem']): { change: ItemChange; verbo: TrocaEntregueMessage['verbo']; oQue: string; imagem?: string } | string {
    if (origem.de === 'mochila') {
      const passado = passarDaMochila(npc, para, para.name, origem.vagaId, origem.quantidade, options.acervoDaMochila?.() ?? ACERVO_DA_VAGA)
      return typeof passado === 'string' ? passado : { ...passado, verbo: 'entregou' }
    }
    if (origem.de === 'moedas') {
      const change = payCoinsChange(npc, para, origem.moedas)
      return change === null ? `${nomeOuAlguem(npc.name)} não tem ${moedasLabel(origem.moedas)} para entregar.` : { change, verbo: 'pagou', oQue: moedasLabel(origem.moedas) }
    }
    if (npc.characterId !== null && para.characterId !== null) {
      const naLuta = options.motivoDoDarNaLuta?.(npc.characterId, para.characterId) ?? null
      if (naLuta !== null) return naLuta
    }
    // O "te entregou" chega na mesma hora que o item: o de um verbete oculto já vai como "Item desconhecido".
    const item = itemParaElas(origem.item)
    const nome = cleanItemName(item.nome)
    const recebeu = mochilaComItemDoAcervo(carriedItemsOf(para), item, origem.quantidade, randomId())
    if (recebeu === null) return 'O item precisa de um nome.'
    // A recusa é do mestre: diz o nome de verdade.
    if (recebeu.entraram < 1) return `A mochila de ${nomeOuAlguem(para.name)} não cabe mais ${cleanItemName(origem.item.nome)}.`
    const imagem = recebeu.mochila.find((vaga) => vaga.id === recebeu.vagaId)?.imagem
    const oQue = recebeu.entraram > 1 ? `${nome} ×${recebeu.entraram}` : nome
    const change: ItemChange = { mochilas: [{ tokenId: para.id, mochila: recebeu.mochila }] }
    return typeof imagem === 'string' ? { change, verbo: 'entregou', oQue, imagem } : { change, verbo: 'entregou', oQue }
  }

  /** Quantos pedidos ao NPC um jogador pode ter esperando o mestre ao mesmo tempo. */
  const PEDIDOS_AO_NPC_MAX = 3

  /** A resposta do pedido ao NPC, só a quem pediu. */
  const respostaDaTroca = (clientId: string, reqId: string, estado: EstadoDaTroca, extra: Pick<TrocaResultadoMessage, 'oQue' | 'quem' | 'motivo'>): HostResult => ({
    outbound: [],
    respostaDaTroca: { clientId, msg: { type: 'troca.resultado', reqId, estado, ...extra, ...(extra.motivo !== undefined ? { motivo: extra.motivo.slice(0, TROCA_MOTIVO_MAX) } : {}) } },
  })

  /** `troca.dar` e `troca.pagar`: confere, guarda o pedido e responde `aguarda`; a linha vai à caixa do mestre. */
  function handleTroca(clientId: string, msg: TrocaPlayerMessage, world: HostWorld): HostResult {
    const playerId = byClient.get(clientId)
    if (playerId === undefined) return reply(clientId, { type: 'error', reason: 'not_joined' })
    if (statusOf(playerId) !== 'playing') return respostaDaTroca(clientId, msg.reqId, 'invalido', { motivo: 'Você ainda não está na mesa' })
    const meus = [...pedidosAoNpc.values()].filter((pedido) => pedido.playerId === playerId).length
    if (meus >= PEDIDOS_AO_NPC_MAX) return respostaDaTroca(clientId, msg.reqId, 'invalido', { motivo: 'Seus pedidos ainda esperam o mestre.' })
    const conferido = conferirTrocaComNpc(playerId, msg, world)
    if (typeof conferido === 'string') return respostaDaTroca(clientId, msg.reqId, 'invalido', { motivo: conferido })
    const requestId = randomId()
    pedidosAoNpc.set(requestId, { playerId, msg })
    const pedido: PedidoAoNpc = {
      requestId,
      playerName: players.get(playerId)?.name ?? 'Jogador',
      deNome: conferido.deNome,
      paraNome: conferido.paraNome,
      verbo: msg.type === 'troca.dar' ? 'dar' : 'pagar',
      oQue: conferido.oQue,
      ...(conferido.imagem !== undefined ? { imagem: conferido.imagem } : {}),
      ...backgroundSceneName(conferido.scene, world),
    }
    return { ...respostaDaTroca(clientId, msg.reqId, 'aguarda', { oQue: conferido.oQue, quem: conferido.quem }), pedidoAoNpc: pedido }
  }

  return {
    forgetTradesOf, handleItemGive, handleCoinsGive, handleTradeAnswer, handleTradeCounter, handleMochila,
    handleTroca, conferirTrocaComNpc, respostaDaTroca, npcNaCena, alvosDaEntrega, mudancaDaEntrega, avisosDaEntrega,
    hiddenFromPlayer, askText, tradeTokenNow, closeTradeWith, tradeUpdateOf,
  }
}
