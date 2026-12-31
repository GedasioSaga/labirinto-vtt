import { carriedItemsOf, type ItemChange } from '../../lib/items'
import { esperaPreco, mercadoriaParaEntregar, precoDoAcervoDeAgora, precoEmBerries } from '../../lib/loja'
import { PRIMEIRO_DIA } from '../../regras/colheita/registro'
import { comOCaixa } from '../../regras/loja/caixaDoBalcao'
import { pinoComPrecosDeHoje } from '../../regras/loja/precosDeHoje'
import type { AcervoDaMochila } from '../../lib/mochila/armaNaMochila'
import { pinMasterLabel } from '../../lib/pins'
import { comQuemOuviu } from '../../regras/populacao/loja/boato'
import { abertaAgora, lojaDoPino, ofertasDoLojista, quantoPaga, venderAoLojista } from '../../regras/populacao/loja/balcao'
import type { LojaComDono } from '../../regras/moradia/quemMoraOnde'
import type { ItemParaElas } from '../../regras/itemDoAcervoParaElas'
import type { MapData, Periodo, Pin, Token } from '../../types/map'
import type { HostMessage } from '../protocol'
import type { BalcaoConversaMessage, BalcaoFalarMessage, BalcaoVenderMessage, RecusaDoBalcao } from '../protocoloDoBalcao'
import type { HostScene, HostWorld } from './mundoDaSessao'
import type { HostResult } from './resultadoDaSessao'
import { entregaDaVenda } from './vendaDaBanca'

/**
 * O LOJISTA ATENDE (População, fatia 2). A loja da aba População que tem mercadorias vende sozinha, na hora dela, a quem encosta no balcão:
 * a compra é a do `pin.buy`, sem esperar o mestre. Falar com ele conta o boato e diz o que ele compra; vender tira um da mochila e põe o
 * dinheiro na bolsa. Tudo que muda sai numa gravação só (`applyItems`), e o mesmo pedido chegando de novo recebe a mesma resposta sem mexer
 * em nada. Quem atende, a fila, a equipe, quem já ouviu e o boato de quem não perguntou nunca saem daqui.
 */

/** O pino que a jogadora vê agora, com a ficha dela encostada nele (`null` = longe). */
export interface PinoAoAlcance {
  pin: Pin
  noRecorte: Pin
  token: Token | null
}

export interface ContextoDoBalcao {
  now: () => number
  randomId: () => string
  byClient: Map<string, string>
  nomeDoJogador: (playerId: string) => string
  jogando: (playerId: string) => boolean
  sceneFor: (playerId: string, world: HostWorld) => HostScene | null
  inPausedScene: (scene: HostScene | null) => boolean
  backgroundSceneId: (scene: HostScene, world: HostWorld) => { sceneId?: string }
  reply: (clientId: string, msg: HostMessage) => HostResult
  pinoAoAlcance: (playerId: string, map: MapData, pinId: string, world: HostWorld) => PinoAoAlcance | null
  /** A hora que abre e fecha a loja desta cena (`horaDaCena`): a mesma de quem atende nela. */
  periodoAqui: (map: MapData) => Periodo
  diaDoMapa: () => number | undefined
  acervo: () => Pick<AcervoDaMochila, 'paraDar'>
  /** O item como as jogadoras podem lê-lo agora (`estadoNaSessao.ts`). */
  itemParaElas: ItemParaElas
}

/** Entre um pedido e outro ao lojista: segura o robô, não o dedo. */
export const BALCAO_MIN_INTERVAL_MS = 250
/** Quantos pedidos atendidos se lembram por jogadora, para o repetido não valer de novo. */
const PEDIDOS_LEMBRADOS = 12

interface Atendido {
  pedido: string
  resposta: HostMessage
}

/** O que o lojista compra e repõe só olha a prateleira: o preço de algo debaixo do balcão contaria que ele existe. */
const prateleira = (pin: Pin): NonNullable<Pin['loja']> => (pin.loja ?? []).filter((item) => item.escondida !== true && item.faixa === undefined && !esperaPreco(pin, item))

export function criarBalcaoNaSessao(ctx: ContextoDoBalcao) {
  const ultimoPedido = new Map<string, number>()
  const atendidos = new Map<string, Atendido[]>()

  const jaAtendido = (playerId: string, pedido: string | undefined): HostMessage | null =>
    pedido === undefined ? null : (atendidos.get(playerId)?.find((a) => a.pedido === pedido)?.resposta ?? null)
  const lembrar = (playerId: string, pedido: string | undefined, resposta: HostMessage): void => {
    if (pedido === undefined) return
    atendidos.set(playerId, [...(atendidos.get(playerId) ?? []), { pedido, resposta }].slice(-PEDIDOS_LEMBRADOS))
  }
  const esquecer = (playerId: string, pedido: string | undefined): void => {
    atendidos.set(playerId, (atendidos.get(playerId) ?? []).filter((a) => a.pedido !== pedido))
  }

  /** A loja que vende sozinha por este pino; `null` = a compra pergunta ao mestre, como sempre. */
  const vendeSozinha = (map: MapData, pinId: string): LojaComDono | null => {
    const loja = lojaDoPino(map, pinId)
    return loja === null || loja.loja.pergunta === true ? null : loja
  }

  /** Há quem atenda, é hora dela e a cidade não a mandou fechar (`HostScene.lojasFechadas`). */
  const atendeAgora = (scene: HostScene, loja: LojaComDono): boolean => scene.lojasFechadas !== true && abertaAgora(loja, ctx.periodoAqui(scene.map))

  /** A loja tem hora: fechada (ou sem ninguém no balcão), nem a compra que pergunta ao mestre vale. */
  const fechada = (scene: HostScene, pinId: string): boolean => {
    const loja = lojaDoPino(scene.map, pinId)
    return loja !== null && !atendeAgora(scene, loja)
  }

  /** O caixa da loja acompanha o balcão antigo; `null` = ele não alcança o que ela vende. */
  const noCaixaDaLoja = (map: MapData, pin: Pin, entrou: number, change: ItemChange): ItemChange | null => comOCaixa(map, pin, ctx.diaDoMapa() ?? PRIMEIRO_DIA, entrou, change)

  /** O "Quero" já conferido (`buyCheck`), com o lojista vendendo na hora. */
  function venderNaHora(clientId: string, playerId: string, scene: HostScene, world: HostWorld, onde: { pin: Pin; token: Token; itemId: string; pedido?: string }): HostResult {
    const { pin, token, pedido } = onde
    const item = mercadoriaParaEntregar(pinoComPrecosDeHoje(pin), onde.itemId)
    const entrega = item === null ? 'unavailable' : entregaDaVenda(pin.id, item, token, ctx.randomId(), ctx.itemParaElas)
    if (item === null || typeof entrega === 'string') return ctx.reply(clientId, { type: 'pin.buy.rejected', reason: typeof entrega === 'string' ? entrega : 'unavailable' })
    const resposta: HostMessage = { type: 'pin.buy.answer', answer: 'sold', nome: entrega.nome }
    lembrar(playerId, pedido, resposta)
    return {
      outbound: [{ clientId, msg: resposta }, ...ofertasDeNovo(scene.map, pin, token, entrega.change).map((msg) => ({ clientId, msg }))],
      applyItems: { ...ctx.backgroundSceneId(scene, world), ...(noCaixaDaLoja(scene.map, pin, entrega.pagou, entrega.change) ?? entrega.change) },
      seNaoGravar: () => {
        esquecer(playerId, pedido)
        return [{ clientId, msg: { type: 'pin.buy.rejected', reason: 'unavailable', fichaRecusada: true } }]
      },
      avisoDaLoja: `${ctx.nomeDoJogador(playerId)} comprou ${item.nome} em ${pinMasterLabel(pin)}`,
    }
  }

  /** Tudo que se confere antes de o lojista atender; ou a resposta que já encerra o pedido. */
  function noBalcao(clientId: string, pinId: string, world: HostWorld): { playerId: string; scene: HostScene; loja: LojaComDono; pin: Pin; token: Token } | HostResult {
    const recusar = (recusa: RecusaDoBalcao): HostResult => ctx.reply(clientId, { type: 'balcao.conversa', pinId, recusa })
    const playerId = ctx.byClient.get(clientId)
    if (playerId === undefined) return ctx.reply(clientId, { type: 'error', reason: 'not_joined' })
    if (!ctx.jogando(playerId)) return recusar('unavailable')
    const agora = ctx.now()
    const ultimo = ultimoPedido.get(playerId)
    if (ultimo !== undefined && agora - ultimo < BALCAO_MIN_INTERVAL_MS) return recusar('too_soon')
    ultimoPedido.set(playerId, agora)
    const scene = ctx.sceneFor(playerId, world)
    if (scene === null || ctx.inPausedScene(scene)) return recusar('unavailable')
    const achado = ctx.pinoAoAlcance(playerId, scene.map, pinId, world)
    const loja = achado === null ? null : lojaDoPino(scene.map, pinId)
    if (achado === null || loja === null) return recusar('unavailable')
    if (achado.token === null) return recusar('far')
    if (!atendeAgora(scene, loja)) return recusar('closed')
    return { playerId, scene, loja, pin: achado.pin, token: achado.token }
  }

  /** O que o lojista responde: o boato dele (se tem) e o que ele compra desta mochila. */
  const conversa = (loja: LojaComDono, pin: Pin, token: Pick<Token, 'mochila'>): Extract<BalcaoConversaMessage, { ofertas: unknown }> => ({
    type: 'balcao.conversa',
    pinId: pin.id,
    ofertas: ofertasDoLojista(token.mochila ?? [], prateleira(pin), quantoPaga(loja.loja), ctx.acervo(), precoDoAcervoDeAgora),
    ...(loja.loja.boato === undefined ? {} : { boato: loja.loja.boato.texto.trim() }),
  })

  /**
   * O que ela comprou já pode ser vendido: o lojista diz de novo o que compra, da mochila de depois da compra (a tela só guarda a lista da
   * última conversa). O boato vai junto só se ela já o ouviu; comprar não é falar. A loja que não compra não diz nada. Vale também para a
   * compra que o mestre aprovou (`respostasDoMestreNaSessao.ts`).
   */
  function ofertasDeNovo(map: MapData, pin: Pin, token: Token, { mochilas }: Pick<ItemChange, 'mochilas'>): HostMessage[] {
    const loja = lojaDoPino(map, pin.id)
    const mochila = mochilas.find((m) => m.tokenId === token.id)?.mochila
    if (loja === null || mochila === undefined || quantoPaga(loja.loja) <= 0) return []
    const { boato, ...ofertas } = conversa(loja, pin, { mochila })
    const jaOuviu = comQuemOuviu(loja.loja, token.name) === loja.loja
    return [{ ...ofertas, ...(boato === undefined || !jaOuviu ? {} : { boato }) }]
  }

  function handleBalcaoFalar(clientId: string, msg: BalcaoFalarMessage, world: HostWorld): HostResult {
    const aqui = noBalcao(clientId, msg.pinId, world)
    if ('outbound' in aqui) return aqui
    const { loja, pin, token, scene } = aqui
    const outbound = [{ clientId, msg: conversa(loja, pin, { mochila: carriedItemsOf(token) }) }]
    // Só a 1ª vez de cada ficha marca quem ouviu e avisa o mestre.
    if (loja.loja.boato === undefined || comQuemOuviu(loja.loja, token.name) === loja.loja) return { outbound }
    return {
      outbound,
      applyItems: { ...ctx.backgroundSceneId(scene, world), mochilas: [], boatoOuvido: { lojaId: loja.loja.id, quem: token.name } },
      seNaoGravar: () => outbound,
      avisoDaLoja: `${token.name} ouviu o boato em ${pinMasterLabel(pin)}`,
    }
  }

  function handleBalcaoVender(clientId: string, msg: BalcaoVenderMessage, world: HostWorld): HostResult {
    const repetido = jaAtendido(ctx.byClient.get(clientId) ?? '', msg.pedido)
    if (repetido !== null) return ctx.reply(clientId, repetido)
    const aqui = noBalcao(clientId, msg.pinId, world)
    if ('outbound' in aqui) return aqui
    const { playerId, loja, pin, token, scene } = aqui
    const venda = venderAoLojista({ mochila: carriedItemsOf(token), moedas: token.moedas }, msg.vagaId, prateleira(pin), quantoPaga(loja.loja), ctx.acervo(), precoDoAcervoDeAgora, ctx.randomId())
    if (typeof venda === 'string') return ctx.reply(clientId, { type: 'balcao.conversa', pinId: pin.id, recusa: venda })
    const change = noCaixaDaLoja(scene.map, pin, -venda.recebeu, {
      mochilas: [{ tokenId: token.id, mochila: venda.mochila }],
      bolsas: [{ tokenId: token.id, moedas: venda.moedas }],
      ...(venda.reposta === null ? {} : { reposta: { pinId: pin.id, itemId: venda.reposta } }),
    })
    if (change === null) return ctx.reply(clientId, { type: 'balcao.conversa', pinId: pin.id, recusa: 'mudou' })
    const resposta: HostMessage = { ...conversa(loja, pin, { mochila: venda.mochila }), vendeu: { vagaId: msg.vagaId, recebeu: venda.recebeu } }
    lembrar(playerId, msg.pedido, resposta)
    return {
      outbound: [{ clientId, msg: resposta }],
      applyItems: { ...ctx.backgroundSceneId(scene, world), ...change },
      seNaoGravar: () => {
        esquecer(playerId, msg.pedido)
        return [{ clientId, msg: { type: 'balcao.conversa', pinId: pin.id, recusa: 'mudou', fichaRecusada: true } }]
      },
      avisoDaLoja: `${ctx.nomeDoJogador(playerId)} vendeu ${venda.nome} em ${pinMasterLabel(pin)} por ${precoEmBerries(venda.recebeu)}`,
    }
  }

  return { handleBalcaoFalar, handleBalcaoVender, ofertasDeNovo, noCaixaDaLoja, venderNaHora, vendeSozinha, fechada, jaAtendido, memoriaDoBalcao: { ultimoPedido, atendidos } }
}
