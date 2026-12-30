import { congeladaPresaA, estaCongelada } from '../../lib/congelar'
import { travaDaFichaDoJogador } from '../../lib/moveValidation'
import { fichasNaCamadaDoJogador } from '../../lib/nevoa/escondidoDosJogadores'
import type { PousoDela } from '../../lib/nevoa/pousoDela'
import type { ChaoDaChegada } from '../../lib/nevoa/chegadaDela'
import { pisoDe } from '../../lib/pisos'
import { alcancaAColheita } from '../../regras/colheita/alcance'
import { driverOf, vehicleCarrying, vehicleOf } from '../../lib/vehicle'
import { comandosDoVeiculo, deOndePegou, lugarDeVolta } from '../../lib/veiculo/comando'
import { cenasDeDentro, veiculosComPorta } from '../../lib/veiculo/mapaDeDentro'
import { avisoDaCarga, avisoDoPouso, avisoDoQueSobe } from '../../lib/veiculo/avisoDoPouso'
import { casaLivreNoVeiculo } from '../../lib/veiculo/trazerABordo'
import { VOLANTE_LIGADO } from '../../lib/veiculo/volanteLigado'
import { marcaDoCanhao } from '../../regras/canhao'
import { canhoesDeBordo } from '../../regras/veiculo/canhoesDeBordo'
import { temCorpo } from '../../regras/veiculo/corpo'
import { estaCaido } from '../../regras/veiculo/caido'
import { nivelDe, podeVoar, type NivelDoVoo } from '../../regras/veiculo/noAr'
import { porQueNaoPousa } from '../../regras/veiculo/pouso'
import type { MapData, Prop, Token } from '../../types/map'
import type { HostMessage } from '../protocol'
import type { ColegaNoVeiculo, MotivoDoVolante, PedidoDoVolante, VolanteDela, VolantePlayerMessage } from '../protocoloDoVolante'
import type { ApagavelPorChave } from '../registroDeEstado'
import { criarGuindasteNaSessao } from './guindasteNaSessao'
import { allScenes, sceneKey, toWorld, type HostMapSource, type HostScene, type HostWorld } from './mundoDaSessao'
import type { HostResult } from './resultadoDaSessao'
import type { Outbound, PassoDoVolante, PlayerStatus } from './tiposDosPedidos'
import { deJogador } from './veiculosNaSessao'

/**
 * O VOLANTE NA SESSÃO (V2 dos veículos, 26/12/2026): quem dirige, quem pede, quem passa e quem larga. A posse do volante mora no
 * mapa (`veiculo.motorista`, `driverOf`), então "um motorista só" não depende de nada daqui: cada pedido é conferido no mapa
 * de AGORA, e o segundo do mesmo instante já lê o volante tomado. Aqui ficam só os pedidos em aberto e o que cada tela sabe.
 *
 * Quem dirige está sempre POR FORA, a bordo: quem pega o volante de dentro atravessa para cima do veículo. QUEM DEIXA O VOLANTE,
 * de qualquer jeito, VOLTA PARA ONDE ESTAVA ANTES DE PEGAR (`lugarDeVolta`, `lib/veiculo/comando.ts`): de dentro, para o lado do
 * objeto de onde se pilota (decisão do dono, 26/12/2026); de fora, segue a bordo como passageira, no mapa e na ordem da luta
 * (decisão do Claude, 26/12/2026). O lugar de antes mora no veículo (`motoristaVeioDe`): reabrir a mesa não o perde. As mudanças
 * saem como `HostResult.volante`, em ordem, e a ponte aplica todas antes de mandar uma tela.
 *
 * QUEM CAIU ou está no Volto já não segura o volante: ele conta como vago na hora, para quem está a bordo, sem mexer no mapa
 * (o cartão do mestre diz que o jogador saiu). Se ninguém o pegar, quem voltou continua dirigindo; se alguém pegar, a ficha de
 * quem caiu volta para o lugar dela. A ficha de jogador que ficou SEM jogador (o mestre a tirou, ou expulsou quem jogava) larga o
 * volante no mapa também: as duas telas dizem "ninguém".
 *
 * SEGREDO: só recebe quem está a bordo ou dentro. O nome de quem dirige sai do que a tela DELA já mostrou, e some se o mestre
 * esconder a ficha: um NPC secreto no volante é "alguém", como um colega que ela nunca viu. O pedido dela também não diz se
 * quem responde é o mestre.
 *
 * NA BATALHA (decisão do Claude, 26/12/2026) o volante troca de mão como sempre, sem gastar ação, e o veículo anda também fora
 * da vez de quem dirige, igual à ficha a pé (`movimentoNaSessao.ts`). Quem luta e vai para o mapa de dentro sai da ordem até
 * voltar: a linha do volante dela diz isso (`foraDaOrdem`), e o mestre lê o mesmo num aviso (`FaixaDoMestre.tsx`).
 */

/** Pedido sem resposta depois disto cai, e quem pediu lê que ninguém respondeu. */
export const PEDIDO_DO_VOLANTE_MS = 30_000
/** Depois de um "Agora não", ela espera isto para pedir de novo. */
export const CALMA_DO_VOLANTE_MS = 10_000

/** Puzzle nenhum tranca o canhão de bordo: ele não é uma peça do mapa. */
const NADA_TRANCADO: ReadonlySet<string> = new Set()

/** O pedido na Caixa do mestre: ela quer o lugar do NPC. */
export interface PedidoAoMestre {
  id: string
  playerName: string
  npc: string
  veiculo: string
}

/**
 * `pedir`: ela quer o lugar de quem dirige, e `para` responde (`null` = o mestre). `oferecer`: quem dirige oferece a quem estiver
 * no mapa de dentro, sem saber quem é nem se há alguém; `recusaram` só tira o cartão da tela de quem disse não.
 */
type DestinoDoPedido = { tipo: 'pedir'; para: string | null } | { tipo: 'oferecer'; recusaram: Set<string> }

type Pedido = DestinoDoPedido & {
  id: string
  veiculoId: string
  /** Quem pediu (ou ofereceu). */
  playerId: string
  /** A ficha que dirigia quando o pedido saiu: trocou de mão, o pedido perde o sentido. */
  dirigia: string
  em: number
}

/** A ficha dela no veículo, agora. */
interface NoVeiculo {
  playerId: string
  lugar: 'fora' | 'dentro'
  veiculo: Token
  /** A cena em que o veículo está. */
  fora: HostScene
  token: Token
  /** A cena em que a ficha dela está. */
  aqui: HostScene
  /** `dentro`: o objeto de onde se pilota em que ela encosta. */
  comando: Prop | null
}

/** O que a sessão oferece à ponte sobre o volante. */
export interface SessaoDoVolante {
  /** O estado novo de cada tela que mudou, sem difundir o mapa: quem dirigia caiu. Com `volante`, a ficha dele ficou sem jogador e larga o volante no mapa. */
  atualizarVolante(source: HostMapSource): HostResult
  /** Os pedidos que esperam o mestre. */
  pedidosDoVolante(source: HostMapSource): PedidoAoMestre[]
  /** "Deixar" ou "Recusar" na Caixa. Pedido que já caiu: nada. */
  responderPedidoDoVolante(id: string, aceita: boolean, source: HostMapSource): HostResult
  /** Quando o próximo pedido vence, no relógio da sessão; `null` = nenhum em aberto. */
  vencimentoDoVolante(): number | null
  vencerPedidosDoVolante(source: HostMapSource): HostResult
}

export interface ContextoDoVolante {
  players: Map<string, { name: string; clientId: string | null }>
  byClient: Map<string, string>
  ownership: Record<string, string[]>
  awayPlayers: ReadonlySet<string>
  statusOf: (playerId: string) => PlayerStatus
  sceneFor: (playerId: string, world: HostWorld) => HostScene | null
  inPausedScene: (scene: HostScene) => boolean
  /** O chão como a dona da ficha o tem na tela (`lib/nevoa/chegadaDela.ts`): a parede que ela não vê não segura a mão dela. */
  chaoDeQuemChega: (playerId: string, to: MapData, ficha: Token) => ChaoDaChegada
  /** O mesmo, só com as fichas da tela dela: a casa em que ela assenta. */
  seenOnArrival: (playerId: string, to: MapData, lead: Token, at: { x: number; y: number; piso?: number }, going: ReadonlySet<string>) => ChaoDaChegada
  backgroundSceneId: (scene: HostScene, world: HostWorld) => { sceneId?: string }
  /** O chão em que ela pousa é o da tela dela (`chegadasNaSessao.ts`). */
  pousoDe: (playerId: string, map: MapData, veiculo: Token) => PousoDela
  /** O último recorte de cada jogadora: é dele que saem os nomes que ela conhece. */
  telaDoJogador: ReadonlyMap<string, MapData>
  currentScene: Map<string, string>
  tellScene: (playerId: string, scene: HostScene) => void
  /** A ficha lutava em `scene` e saiu de lá: de volta à cena, volta à ordem dos turnos. */
  saiuDaOrdem: (scene: HostScene, tokenId: string) => boolean
  /** O recorte da cena de antes não vale na nova: ela vai inteira. */
  esquecerTela: (playerId: string) => void
  now: () => number
  randomId: () => string
  reply: (clientId: string, msg: HostMessage) => HostResult
}

export function criarVolanteNaSessao(ctx: ContextoDoVolante) {
  const pedidos = new Map<string, Pedido>()
  /** O que cada tela já sabe, sem os segundos que faltam: só muda = só manda. */
  const sabe = new Map<string, string>()
  const calma = new Map<string, number>()
  /** Por veículo: a ficha que dirigia com um jogador nela. Sem esta memória, reabrir a mesa antes de os jogadores chegarem soltaria todo volante. */
  const comJogador = new Map<string, string>()
  /** Por jogadora: o nome de cada ficha que a tela dela já mostrou. Só a expulsão apaga. */
  const nomes = new Map<string, Map<string, string>>()
  const lida = new Map<string, MapData>()

  const donoDe = (tokenId: string): string | null => Object.entries(ctx.ownership).find(([, ids]) => ids.includes(tokenId))?.[0] ?? null
  const presente = (playerId: string): boolean => ctx.players.get(playerId)?.clientId != null && ctx.statusOf(playerId) === 'playing' && !ctx.awayPlayers.has(playerId)

  /** Vale durante UMA volta de `mudancas` (com 20 a bordo, cada um seria achado várias vezes): entre voltas o mundo muda. */
  let daVolta: { achados: Map<string, NoVeiculo | null>; comPorta: { fora: HostScene; veiculo: Token; dentro: ReadonlySet<string> }[] | null } | null = null

  function comPortaE(world: HostWorld): { fora: HostScene; veiculo: Token; dentro: ReadonlySet<string> }[] {
    if (daVolta?.comPorta != null) return daVolta.comPorta
    const cenas = allScenes(world)
    const lista = veiculosComPorta(cenas).map(({ cena: fora, token: veiculo }) => ({ fora, veiculo, dentro: cenasDeDentro(cenas, fora.sceneId, veiculo) }))
    if (daVolta !== null) daVolta.comPorta = lista
    return lista
  }

  function noVeiculo(playerId: string, world: HostWorld): NoVeiculo | null {
    const guardado = daVolta?.achados.get(playerId)
    if (guardado !== undefined) return guardado
    const achado = acharNoVeiculo(playerId, world)
    daVolta?.achados.set(playerId, achado)
    return achado
  }

  /** Onde ela está: por fora vence (o bote no convés, com ela nele, é o bote). `null` = na rua. */
  function acharNoVeiculo(playerId: string, world: HostWorld): NoVeiculo | null {
    const aqui = ctx.statusOf(playerId) === 'playing' ? ctx.sceneFor(playerId, world) : null
    if (aqui === null) return null
    const minhas = new Set(ctx.ownership[playerId] ?? [])
    const fichas = aqui.map.tokens.filter((t) => minhas.has(t.id))
    if (fichas.length === 0) return null
    if (aqui.map.tokens.some((t) => t.veiculo !== undefined)) {
      const aBordo = fichas.flatMap((token) => {
        const veiculo = vehicleCarrying(aqui.map, token.id)
        return veiculo === null ? [] : [{ playerId, lugar: 'fora' as const, veiculo, fora: aqui, token, aqui, comando: null }]
      })
      const primeira = aBordo.find((n) => driverOf(aqui.map, n.veiculo.id) === n.token.id) ?? aBordo[0]
      if (primeira !== undefined) return primeira
    }
    for (const { fora, veiculo, dentro } of comPortaE(world)) {
      if (aqui.sceneId === null || !dentro.has(aqui.sceneId)) continue
      const aPe = fichas.filter((t) => vehicleOf(t) === null)
      const comandos = aqui.map.props.filter((p) => p.comando === true)
      const alcance = aPe.map((token) => ({ token, comando: comandos.find((prop) => alcancaAColheita(prop, token, ctx.chaoDeQuemChega(playerId, aqui.map, token).mapa)) ?? null }))
      const melhor = alcance.find((a) => a.comando !== null) ?? alcance[0]
      if (melhor !== undefined) return { playerId, lugar: 'dentro', veiculo, fora, aqui, ...melhor }
    }
    return null
  }

  type NoLeme = { tipo: 'vago' } | { tipo: 'jogador'; token: Token; playerId: string } | { tipo: 'npc'; token: Token }
  function quemDirige(veiculo: Token, fora: HostScene, world: HostWorld): NoLeme {
    const id = driverOf(fora.map, veiculo.id)
    const token = id === null ? undefined : fora.map.tokens.find((t) => t.id === id)
    if (token === undefined) return { tipo: 'vago' }
    const dono = donoDe(token.id)
    if (dono !== null) comJogador.set(veiculo.id, token.id)
    if (dono !== null) return presente(dono) ? { tipo: 'jogador', token, playerId: dono } : { tipo: 'vago' }
    // Ficha de jogador sem ninguém jogando com ela não dirige: não haveria quem responder.
    return deJogador([fora], world, ctx.ownership)(token) ? { tipo: 'vago' } : { tipo: 'npc', token }
  }

  /** O nome que ela já viu, se a ficha não está escondida agora. */
  function nomePara(playerId: string, token: Token, map: MapData): { nome?: string } {
    if (token.hidden === true || token.secret === true || fichasNaCamadaDoJogador(map, [token]).length === 0) return {}
    const nome = nomes.get(playerId)?.get(token.id)
    return nome === undefined ? {} : { nome }
  }

  function lerNomes(playerId: string): void {
    const tela = ctx.telaDoJogador.get(playerId)
    if (tela === undefined || lida.get(playerId) === tela) return
    lida.set(playerId, tela)
    const dela = nomes.get(playerId) ?? new Map<string, string>()
    for (const { id, name } of tela.tokens) if (name.trim() !== '') dela.set(id, name)
    nomes.set(playerId, dela)
  }

  /** O veículo tem mapa de dentro. É o que a porta por cima dele já mostra na rua: não diz se há gente lá. */
  const temDentro = ({ veiculo, fora }: NoVeiculo, world: HostWorld): boolean => comPortaE(world).some((v) => v.veiculo.id === veiculo.id && v.fora.sceneId === fora.sceneId)

  /** O pedido espera a resposta dela. */
  function chegouA(pedido: Pedido, playerId: string, dela: NoVeiculo | null): boolean {
    if (pedido.tipo === 'pedir') return pedido.para === playerId
    return dela !== null && dela.lugar === 'dentro' && dela.veiculo.id === pedido.veiculoId && pedido.playerId !== playerId && !pedido.recusaram.has(playerId)
  }

  /**
   * A quem ela passa na hora: os colegas presentes, por fora como ela, que ela já viu. NPC e desconhecido não entram. Quem está
   * lá dentro também não: quem pilota não vê o que acontece no mapa de dentro (decisão do dono, 26/12/2026).
   */
  function colegas(dela: NoVeiculo, world: HostWorld): (ColegaNoVeiculo & { playerId: string })[] {
    const lista: (ColegaNoVeiculo & { playerId: string })[] = []
    for (const playerId of ctx.byClient.values()) {
      if (playerId === dela.playerId || !presente(playerId)) continue
      const colega = noVeiculo(playerId, world)
      if (colega === null || colega.lugar !== 'fora' || colega.veiculo.id !== dela.veiculo.id || colega.fora !== dela.fora) continue
      const { nome } = nomePara(dela.playerId, colega.token, colega.aqui.map)
      if (nome !== undefined) lista.push({ id: colega.token.id, nome, playerId })
    }
    return lista
  }

  /** Ela saiu da ordem de uma luta deste veículo: a de fora, por estar lá dentro, ou a de dentro, por estar no volante. */
  function foraDaOrdem({ token, veiculo, fora, aqui }: NoVeiculo, world: HostWorld): boolean {
    const dentro = comPortaE(world).find((v) => v.veiculo.id === veiculo.id && v.fora.sceneId === fora.sceneId)?.dentro
    return allScenes(world).some((cena) => cena.sceneId !== aqui.sceneId && (cena.sceneId === fora.sceneId || (cena.sceneId !== null && dentro?.has(cena.sceneId) === true)) && ctx.saiuDaOrdem(cena, token.id))
  }

  const faltaS = (pedido: Pedido): number => Math.max(0, Math.ceil((pedido.em + PEDIDO_DO_VOLANTE_MS - ctx.now()) / 1000))

  /** Ela pode subir, descer e pousar o que voa: o mestre deixou, e nada segura o veículo. */
  const podeMudarAltura = ({ veiculo, fora }: NoVeiculo): boolean =>
    podeVoar(veiculo) && !estaCaido(veiculo) && veiculo.veiculo?.voo?.soOMestre !== true && veiculo.locked !== true && !estaCongelada(veiculo) && congeladaPresaA(fora.map, [veiculo.id]) === null

  /**
   * QUEM DIRIGE MUDA A ALTURA (29/12/2026). Subir e baixar valem sempre; pousar, só onde ele cabe. O "não" é um só, qualquer que seja o motivo: dizer
   * qual contaria o que há embaixo. O pouso segue o que a tela dela mostra (`pousoDe`), com as fichas da última; o que o mestre vê a mais ali vai
   * só no aviso dele (`embaixo`).
   */
  function mudarAltura(dela: NoVeiculo, nivel: NivelDoVoo, nao: (motivo: MotivoDoVolante) => HostResult, world: HostWorld): HostResult {
    const { veiculo, fora, playerId } = dela
    if (!podeMudarAltura(dela) || !temCorpo(veiculo)) return nao('indisponivel')
    if (nivelDe(veiculo) === nivel) return { outbound: [] }
    if (nivel === 'pousado') {
      const tela = ctx.telaDoJogador.get(playerId)
      const aVista = new Set(tela?.id === fora.map.id ? tela.tokens.map((t) => t.id) : [])
      const { mapa, ...embaixo } = ctx.pousoDe(playerId, fora.map, veiculo)
      if (porQueNaoPousa(mapa, veiculo, { ocupantes: fora.map.tokens.filter((t) => aVista.has(t.id)), ...embaixo }) !== null) return nao('semPouso')
    }
    const aviso = nivel === 'pousado' ? avisoDoPouso(fora.map, veiculo) : null
    return { outbound: [], volante: [{ tipo: 'altura', change: { op: 'altura', vehicleId: veiculo.id, nivel, ...(aviso === null ? {} : { embaixo: aviso }), ...ctx.backgroundSceneId(fora, world) } }] }
  }

  const guindaste = criarGuindasteNaSessao(ctx)

  /** Quem dirige ergue o objeto que a tela ofereceu, ou solta a carga (`guindasteNaSessao.ts`). */
  function usarGuindaste({ playerId, veiculo, fora }: NoVeiculo, nao: (motivo: MotivoDoVolante) => HostResult, world: HostWorld): HostResult {
    const feito = guindaste.usar(playerId, fora.map, veiculo)
    if ('nao' in feito) return nao(feito.nao)
    const sobe = fora.map.props.find((p) => p.id === feito.propId)
    const aviso = sobe === undefined ? avisoDaCarga(fora.map, veiculo) : avisoDoQueSobe(fora.map, sobe)
    return { outbound: [], volante: [{ tipo: 'guindaste', change: { op: 'guindaste', vehicleId: veiculo.id, propId: feito.propId, ...(aviso === null ? {} : { embaixo: aviso }), ...ctx.backgroundSceneId(fora, world) } }] }
  }

  /** A bordo, os canhões que o mestre deixou para todos. Com um só para ele, desligado ou do inimigo, ela não lê nada. */
  const atiraDaqui = ({ lugar, veiculo, fora }: NoVeiculo): boolean => lugar === 'fora' && canhoesDeBordo(veiculo, fora.map.grid).some((canhao) => marcaDoCanhao(canhao, NADA_TRANCADO) === 'todos')

  /** O que a tela dela mostra, e a chave que diz se mudou. */
  function volanteDela(dela: NoVeiculo, world: HostWorld): { volante: VolanteDela; chave: string } {
    const { playerId, veiculo, fora, lugar } = dela
    const leme = quemDirige(veiculo, fora, world)
    const comandos = comandosDoVeiculo(allScenes(world), fora.sceneId, veiculo)
    const meu = leme.tipo === 'jogador' && leme.playerId === playerId
    const pedi = [...pedidos.values()].find((p) => p.playerId === playerId)
    const recebido = [...pedidos.values()].find((p) => chegouA(p, playerId, dela))
    const quemPediu = recebido === undefined ? null : noVeiculo(recebido.playerId, world)
    const recebi: PedidoDoVolante | undefined =
      recebido === undefined || quemPediu === null ? undefined : { id: recebido.id, tipo: recebido.tipo, faltaS: faltaS(recebido), ...nomePara(playerId, quemPediu.token, quemPediu.aqui.map) }
    const noGancho = meu ? guindaste.oferta(playerId, fora.map, veiculo) : null
    const base: VolanteDela = {
      lugar,
      leme: meu ? 'eu' : leme.tipo === 'vago' ? 'vago' : 'alguem',
      ...(meu || leme.tipo === 'vago' ? {} : nomePara(playerId, leme.token, fora.map)),
      ...(comandos.some(({ prop }) => prop.mobilia === 'timao') ? { timao: true } : {}),
      ...(dela.comando === null ? {} : { alcanca: true }),
      ...(lugar === 'dentro' && dela.comando === null && comandos.length > 0 ? { pilotaDaqui: true } : {}),
      ...(meu ? { passar: colegas(dela, world).map(({ playerId: _dele, ...colega }) => colega) } : {}),
      ...(meu && temDentro(dela, world) ? { oferecer: true } : {}),
      ...(meu && veiculo.veiculo?.motoristaVeioDe !== undefined && temDentro(dela, world) ? { volta: true } : {}),
      ...(foraDaOrdem(dela, world) ? { foraDaOrdem: true } : {}),
      ...(podeVoar(veiculo) ? { altura: { agora: nivelDe(veiculo), ...(meu && podeMudarAltura(dela) ? { pode: true } : {}), ...(estaCaido(veiculo) ? { caido: true } : {}) } } : {}),
      ...(atiraDaqui(dela) ? { canhoes: true } : {}),
      ...(noGancho === null ? {} : { guindaste: noGancho }),
    }
    return {
      volante: { ...base, ...(pedi === undefined ? {} : { pedi: { faltaS: faltaS(pedi) } }), ...(recebi === undefined ? {} : { recebi }) },
      chave: JSON.stringify([base, pedi?.id, recebi?.id, recebi?.nome]),
    }
  }

  /** O pedido ainda faz sentido: quem pediu segue no veículo, e quem dirigia segue dirigindo (e, na oferta, quem ofereceu). */
  function aindaVale(pedido: Pedido, world: HostWorld): boolean {
    const de = presente(pedido.playerId) ? noVeiculo(pedido.playerId, world) : null
    if (de === null || de.veiculo.id !== pedido.veiculoId) return false
    const leme = quemDirige(de.veiculo, de.fora, world)
    if (leme.tipo === 'vago' || leme.token.id !== pedido.dirigia) return false
    if (pedido.tipo === 'oferecer') return leme.tipo === 'jogador' && leme.playerId === pedido.playerId
    return pedido.para === null ? leme.tipo === 'npc' : leme.tipo === 'jogador' && leme.playerId === pedido.para
  }

  /** O volante solta quem dirigia o que foi destruído, e a tela dela diz por quê: a ficha pode até já estar no chão, ao lado dos destroços. */
  function avisosDeQueCaiu(world: HostWorld): Outbound[] {
    return [...comJogador].flatMap(([veiculoId, tokenId]): Outbound[] => {
      if (!allScenes(world).some((c) => c.map.tokens.some((t) => t.id === veiculoId && estaCaido(t)))) return []
      comJogador.delete(veiculoId)
      const dono = donoDe(tokenId)
      return dono === null || !presente(dono) ? [] : avisar(dono, 'caiu')
    })
  }

  /** O estado novo de cada tela que mudou. Aqui caem também os pedidos que perderam o sentido. */
  function mudancas(world: HostWorld): Outbound[] {
    daVolta = { achados: new Map(), comPorta: null }
    try {
      return mudancasDaVolta(world)
    } finally {
      daVolta = null
    }
  }

  function mudancasDaVolta(world: HostWorld): Outbound[] {
    if (!VOLANTE_LIGADO) return []
    // Sem veículo nenhum na aventura (a mesa comum), nada a contar e nada a mandar.
    if (sabe.size === 0 && !allScenes(world).some((c) => c.map.tokens.some((t) => t.veiculo !== undefined))) return []
    for (const pedido of [...pedidos.values()]) if (!aindaVale(pedido, world)) pedidos.delete(pedido.id)
    const outbound: Outbound[] = []
    for (const [clientId, playerId] of ctx.byClient) {
      lerNomes(playerId)
      const dela = noVeiculo(playerId, world)
      if (dela === null) {
        if (sabe.delete(playerId)) outbound.push({ clientId, msg: { type: 'volante.estado', volante: null } })
        continue
      }
      const { volante, chave } = volanteDela(dela, world)
      if (sabe.get(playerId) === chave) continue
      sabe.set(playerId, chave)
      outbound.push({ clientId, msg: { type: 'volante.estado', volante } })
    }
    // Por último: o estado novo apaga na página o recado de antes dele.
    return [...outbound, ...avisosDeQueCaiu(world)]
  }

  /** Por que a ficha dela não mexe no volante agora. */
  function trava(dela: NoVeiculo): MotivoDoVolante | null {
    if (ctx.inPausedScene(dela.aqui) || ctx.inPausedScene(dela.fora)) return 'pausa'
    if (ctx.awayPlayers.has(dela.playerId)) return 'travada'
    const daFicha = travaDaFichaDoJogador(dela.token)
    if (daFicha !== null) return daFicha === 'locked' ? 'travada' : 'congelada'
    return congeladaPresaA(dela.aqui.map, [dela.token.id]) === null ? null : 'congelada'
  }

  /** `playerId` `null` = a ficha não tem jogador agora (NPC, ou o jogador foi expulso). */
  function travessia(tokenId: string, playerId: string | null, de: HostScene, para: HostScene, onde: { x: number; y: number }, piso: number): PassoDoVolante {
    return {
      tipo: 'travessia',
      transfer: {
        tokenId,
        playerId: playerId ?? '',
        playerName: (playerId === null ? undefined : ctx.players.get(playerId)?.name) ?? '',
        // Só há travessia com mapa de dentro, e mapa solto (sem id de cena) não tem um.
        fromSceneId: de.sceneId ?? '',
        toSceneId: para.sceneId ?? '',
        toSceneName: para.name,
        x: onde.x,
        y: onde.y,
        ...(piso === 0 ? {} : { piso }),
      },
    }
  }

  /** A tela dela troca de cena: o "Você chegou" sai daqui, sem o texto de chegada (ela só foi até o leme). */
  function chegou(playerId: string, para: HostScene): Outbound[] {
    ctx.currentScene.set(playerId, sceneKey(para))
    ctx.tellScene(playerId, para)
    ctx.esquecerTela(playerId)
    const clientId = ctx.players.get(playerId)?.clientId ?? null
    return clientId === null ? [] : [{ clientId, msg: { type: 'scene.changed' } }]
  }

  interface Mudanca {
    volante: PassoDoVolante[]
    outbound: Outbound[]
  }

  const noLeme = (veiculo: Token, fora: HostScene, tokenId: string | null, world: HostWorld, veioDe?: string): PassoDoVolante => ({
    tipo: 'leme',
    change: { op: 'leme', vehicleId: veiculo.id, tokenId, ...(veioDe === undefined ? {} : { veioDe }), ...ctx.backgroundSceneId(fora, world) },
  })

  /** Quem dirige agora (jogadora, NPC, ou a ficha de quem caiu) volta para onde estava antes de pegar. Veio de fora: nada, segue a bordo. */
  function voltarAoLugar(veiculo: Token, fora: HostScene, world: HostWorld): Mudanca {
    const id = driverOf(fora.map, veiculo.id)
    const ficha = fora.map.tokens.find((t) => t.id === id)
    if (ficha === undefined) return { volante: [], outbound: [] }
    const dono = donoDe(ficha.id)
    const volta = lugarDeVolta(allScenes(world), fora.sceneId, veiculo, ficha, (map, onde) => (dono === null ? null : ctx.seenOnArrival(dono, map, ficha, onde, new Set([ficha.id]))))
    if (volta === null) return { volante: [], outbound: [] }
    // A tela só troca de cena com ela olhando esta ficha: quem joga com duas e está noutra cena fica onde está.
    const olhando = dono !== null && ctx.statusOf(dono) === 'playing' && ctx.sceneFor(dono, world) === fora
    return { volante: [travessia(ficha.id, dono, fora, volta.cena, volta, volta.piso)], outbound: olhando ? chegou(dono, volta.cena) : [] }
  }

  /** Ela passa a dirigir, e quem dirigia volta para o lugar dela. De dentro, a ficha vai antes para cima do veículo. */
  function assumir({ playerId, veiculo, fora, token, aqui, lugar }: NoVeiculo, world: HostWorld): HostResult {
    const volta = voltarAoLugar(veiculo, fora, world)
    if (lugar === 'fora') return { outbound: volta.outbound, volante: [noLeme(veiculo, fora, token.id, world), ...volta.volante] }
    const leme = noLeme(veiculo, fora, token.id, world, deOndePegou(allScenes(world), fora.sceneId, veiculo, aqui, token))
    const ida = travessia(token.id, playerId, aqui, fora, casaLivreNoVeiculo(fora.map, veiculo), pisoDe(veiculo))
    return { outbound: [...chegou(playerId, fora), ...volta.outbound], volante: [ida, leme, ...volta.volante] }
  }

  /** O volante fica vago no mapa: quem veio de dentro volta para lá (e a marca sai com ela); quem veio de fora só o larga. */
  function largar(veiculo: Token, fora: HostScene, world: HostWorld): Mudanca {
    const volta = voltarAoLugar(veiculo, fora, world)
    return volta.volante.length > 0 ? volta : { volante: [noLeme(veiculo, fora, null, world)], outbound: [] }
  }

  const comEstado = (outbound: Outbound[], world: HostWorld): HostResult => ({ outbound: [...outbound, ...mudancas(world)] })

  function pedir(clientId: string, dela: NoVeiculo, destino: DestinoDoPedido, dirigia: string, world: HostWorld): HostResult {
    const { playerId, veiculo } = dela
    if ([...pedidos.values()].some((p) => p.playerId === playerId)) return { outbound: [] }
    const ate = calma.get(playerId)
    if (ate !== undefined && ctx.now() < ate) return ctx.reply(clientId, { type: 'volante.nao', motivo: 'calma' })
    const id = `volante_${ctx.randomId()}`
    pedidos.set(id, { ...destino, id, veiculoId: veiculo.id, playerId, dirigia, em: ctx.now() })
    return comEstado([], world)
  }

  const avisar = (playerId: string, motivo: MotivoDoVolante): Outbound[] => {
    const clientId = ctx.players.get(playerId)?.clientId ?? null
    return clientId === null ? [] : [{ clientId, msg: { type: 'volante.nao', motivo } }]
  }

  function responder(pedido: Pedido & { tipo: 'pedir' }, aceita: boolean, world: HostWorld): HostResult {
    pedidos.delete(pedido.id)
    if (!aceita) {
      calma.set(pedido.playerId, ctx.now() + CALMA_DO_VOLANTE_MS)
      return comEstado(avisar(pedido.playerId, 'agoraNao'), world)
    }
    const novo = noVeiculo(pedido.playerId, world)
    if (!aindaVale(pedido, world) || novo === null) return comEstado([], world)
    const preso = trava(novo)
    if (preso !== null) return comEstado(avisar(pedido.playerId, preso), world)
    return assumir(novo, world)
  }

  /** Quem está lá dentro responde à oferta. O "não" fica com ela: contado a quem pilota, diria que há gente no mapa de dentro. */
  function responderOferta(pedido: Pedido & { tipo: 'oferecer' }, quem: string, aceita: boolean, world: HostWorld): HostResult {
    if (!aceita) {
      pedido.recusaram.add(quem)
      return comEstado([], world)
    }
    const novo = noVeiculo(quem, world)
    if (!aindaVale(pedido, world) || novo === null) return comEstado([], world)
    const preso = trava(novo)
    if (preso !== null) return comEstado(avisar(quem, preso), world)
    pedidos.delete(pedido.id)
    return assumir(novo, world)
  }

  function handleVolante(clientId: string, msg: VolantePlayerMessage, world: HostWorld): HostResult {
    const playerId = ctx.byClient.get(clientId)
    if (playerId === undefined) return ctx.reply(clientId, { type: 'error', reason: 'not_joined' })
    // Fora do jogo (mesa, removido), ou com o volante desligado, morre calado: não há tela para o aviso.
    if (!VOLANTE_LIGADO || ctx.statusOf(playerId) !== 'playing') return { outbound: [] }
    const nao = (motivo: MotivoDoVolante): HostResult => ctx.reply(clientId, { type: 'volante.nao', motivo })
    if (msg.type === 'volante.responder') {
      const pedido = pedidos.get(msg.pedidoId)
      // O de outra pessoa lê igual ao que já acabou.
      if (pedido === undefined || !chegouA(pedido, playerId, noVeiculo(playerId, world))) return nao('indisponivel')
      return pedido.tipo === 'pedir' ? responder(pedido, msg.aceita, world) : responderOferta(pedido, playerId, msg.aceita, world)
    }
    const dela = noVeiculo(playerId, world)
    if (dela === null) return nao('indisponivel')
    if (estaCaido(dela.veiculo)) return nao('caiu')
    const preso = trava(dela)
    if (preso !== null) return nao(preso)
    const leme = quemDirige(dela.veiculo, dela.fora, world)
    const meu = leme.tipo === 'jogador' && leme.playerId === playerId
    if (msg.type === 'volante.largar') return meu ? largar(dela.veiculo, dela.fora, world) : { outbound: [] }
    if (msg.type === 'volante.altura') return meu ? mudarAltura(dela, msg.nivel, nao, world) : nao('indisponivel')
    if (msg.type === 'volante.guindaste') return meu ? usarGuindaste(dela, nao, world) : nao('indisponivel')
    if (msg.type === 'volante.passar') {
      if (!meu) return nao('indisponivel')
      if (msg.para === undefined) return temDentro(dela, world) ? pedir(clientId, dela, { tipo: 'oferecer', recusaram: new Set() }, dela.token.id, world) : nao('indisponivel')
      const colega = colegas(dela, world).find((c) => c.id === msg.para)
      const alvo = colega === undefined ? null : noVeiculo(colega.playerId, world)
      if (colega === undefined || alvo === null) return nao('indisponivel')
      return assumir(alvo, world)
    }
    if (meu) return { outbound: [] }
    if (dela.lugar === 'dentro' && dela.comando === null) return nao('longe')
    // Vago entre o toque e aqui: quem pediu assume, como quem tocou em "Dirigir".
    if (leme.tipo === 'vago') return assumir(dela, world)
    if (msg.type === 'volante.dirigir') return nao('ocupado')
    return pedir(clientId, dela, { tipo: 'pedir', para: leme.tipo === 'npc' ? null : leme.playerId }, leme.token.id, world)
  }

  /** A ficha que dirigia perdeu o jogador, e não é de NPC: o volante fica vago no mapa. */
  function soltarSemJogador(world: HostWorld): Mudanca[] {
    return [...comJogador].flatMap(([veiculoId, tokenId]): Mudanca[] => {
      if (donoDe(tokenId) !== null) return []
      comJogador.delete(veiculoId)
      const fora = allScenes(world).find((c) => driverOf(c.map, veiculoId) === tokenId)
      const veiculo = fora?.map.tokens.find((t) => t.id === veiculoId)
      return fora === undefined || veiculo === undefined || quemDirige(veiculo, fora, world).tipo !== 'vago' ? [] : [largar(veiculo, fora, world)]
    })
  }

  const metodosDoVolante: SessaoDoVolante = {
    atualizarVolante(source) {
      const world = toWorld(source)
      const soltos = soltarSemJogador(world)
      return { outbound: [...soltos.flatMap((s) => s.outbound), ...mudancas(world)], ...(soltos.length === 0 ? {} : { volante: soltos.flatMap((s) => s.volante) }) }
    },

    pedidosDoVolante(source) {
      if (pedidos.size === 0) return []
      const world = toWorld(source)
      return [...pedidos.values()].flatMap((pedido): PedidoAoMestre[] => {
        const dela = pedido.tipo === 'pedir' && pedido.para === null ? noVeiculo(pedido.playerId, world) : null
        const npc = dela?.fora.map.tokens.find((t) => t.id === pedido.dirigia)
        return dela === null || npc === undefined ? [] : [{ id: pedido.id, playerName: ctx.players.get(pedido.playerId)?.name ?? '', npc: npc.name.trim(), veiculo: dela.veiculo.name.trim() }]
      })
    },

    responderPedidoDoVolante(id, aceita, source) {
      const pedido = pedidos.get(id)
      return pedido === undefined || pedido.tipo !== 'pedir' || pedido.para !== null ? { outbound: [] } : responder(pedido, aceita, toWorld(source))
    },

    vencimentoDoVolante: () => (pedidos.size === 0 ? null : Math.min(...[...pedidos.values()].map((p) => p.em)) + PEDIDO_DO_VOLANTE_MS),

    vencerPedidosDoVolante(source) {
      const vencidos = [...pedidos.values()].filter((p) => ctx.now() >= p.em + PEDIDO_DO_VOLANTE_MS)
      const avisos = vencidos.flatMap((pedido): Outbound[] => {
        pedidos.delete(pedido.id)
        return avisar(pedido.playerId, 'semResposta')
      })
      return comEstado(avisos, toWorld(source))
    },
  }

  /** Depois de cada difusão, o volante de quem mudou, atrás do mapa. */
  function comOVolante<R extends HostResult>(result: R, source: HostMapSource): R {
    const novas = mudancas(toWorld(source))
    return novas.length === 0 ? result : { ...result, outbound: [...result.outbound, ...novas] }
  }

  /** A queda, o kick e o "esquecer": os pedidos dela caem, e a tela que voltar começa do zero (`registroDeEstado.ts`, vida `conexao`). */
  const volantePorJogador: ApagavelPorChave = {
    delete(playerId) {
      for (const pedido of [...pedidos.values()]) if (pedido.playerId === playerId || (pedido.tipo === 'pedir' && pedido.para === playerId)) pedidos.delete(pedido.id)
      calma.delete(playerId)
      return sabe.delete(playerId)
    },
  }
  /** O que ela já viu dura enquanto ela é da mesa (vida `jogador`). */
  const memoriaDoVolante: ApagavelPorChave = {
    delete(playerId) {
      lida.delete(playerId)
      return nomes.delete(playerId)
    },
  }
  function esvaziarVolante(): void {
    for (const mapa of [pedidos, sabe, calma, comJogador, nomes, lida]) mapa.clear()
  }

  return { metodosDoVolante, handleVolante, comOVolante, volantePorJogador, memoriaDoVolante, esvaziarVolante, pedidosAbertosDoVolante: pedidos }
}
