import { segmentsIntersect } from '../../lib/collision'
import { estaCongelada } from '../../lib/congelar'
import { filterMapForPlayer } from '../../lib/fogFilter'
import { trechoSegura } from '../../lib/linhaDeVisao'
import { visionSegments } from '../../lib/visibility'
import type { MapData, TokenContract } from '../../types/map'
import type { PlayerMemory } from '../memoriaNoHost'
import type { AcoesDaFurtividade, FurtividadePlayerMessage, RecusaDaPedra } from '../protocoloDaFurtividade'
import type { HostMessage } from '../protocol'
import type { HostScene, HostWorld } from './mundoDaSessao'
import type { PlayerRecord } from './registrosDaSessao'
import type { HostResult } from './resultadoDaSessao'
import type { PlayerStatus } from './tiposDosPedidos'
import { inAnyRing } from './utilidadesDaSessao'

// A PEDRA E A LANTERNA NA SESSÃO (23/12/2026): a jogadora joga a pedra ou acende a lanterna da PRÓPRIA ficha, e o
// mestre confere tudo. Quem guarda a espera, faz o barulho e acende é `options.furtividade` (`stores/vidaStore.ts`).

/** O menor intervalo entre dois liga e desliga da lanterna (ms): dedo nervoso, ou laço, não vira enxurrada de telas. */
const LANTERNA_MIN_INTERVAL_MS = 150
/** Folga na conta da distância: o clique na beira do círculo tracejado vale. */
const FOLGA_EM_CASAS = 0.01

export interface ContextoDaFurtividadeNaSessao {
  now: () => number
  acoes: () => AcoesDaFurtividade | undefined
  players: Map<string, PlayerRecord>
  byClient: Map<string, string>
  ownership: Record<string, string[]>
  pinAudiences: Map<string, Set<string>>
  secretReveals: Map<string, Set<string>>
  loansFor: (playerId: string) => Map<string, TokenContract>
  statusOf: (playerId: string) => PlayerStatus
  tokenRadiusIn: (playerId: string, map: MapData) => (tokenId: string) => number
  memoryFor: (playerId: string, map: MapData, world: HostWorld) => PlayerMemory
  sceneFor: (playerId: string, world: HostWorld) => HostScene | null
  inPausedScene: (scene: HostScene | null) => boolean
  reply: (clientId: string, msg: HostMessage) => HostResult
  handleResync: (clientId: string, world: HostWorld) => HostResult
}

export function criarFurtividadeNaSessao(ctx: ContextoDaFurtividadeNaSessao) {
  const { now, acoes, players, byClient, ownership, pinAudiences, secretReveals, loansFor, statusOf, tokenRadiusIn, memoryFor, sceneFor, inPausedScene, reply, handleResync } = ctx
  const ultimaLanterna = new Map<string, number>()

  function handleFurtividade(clientId: string, msg: FurtividadePlayerMessage, world: HostWorld): HostResult {
    const playerId = byClient.get(clientId)
    if (playerId === undefined) return reply(clientId, { type: 'error', reason: 'not_joined' })
    if (players.get(playerId) === undefined || statusOf(playerId) !== 'playing') return { outbound: [] }
    const scene = sceneFor(playerId, world)
    const feitos = acoes()
    // A tela que ela recebeu diz o que está liberado: sem `pd` ou `la`, a opção está desligada nesta cena.
    const tela = (ownership[playerId] ?? []).includes(msg.tokenId) ? scene?.furtiva?.get(msg.tokenId) : undefined
    const ela = scene?.map.tokens.find((t) => t.id === msg.tokenId)
    const podeAgir = scene !== null && feitos !== undefined && tela !== undefined && ela !== undefined && !inPausedScene(scene) && !estaCongelada(ela)
    if (msg.type === 'furtiva.lanterna') {
      const at = now()
      const antes = ultimaLanterna.get(playerId)
      if (!podeAgir || tela.la === undefined || (antes !== undefined && at - antes < LANTERNA_MIN_INTERVAL_MS)) return { outbound: [] }
      ultimaLanterna.set(playerId, at)
      feitos.acenderLanterna(msg.tokenId, msg.acesa)
      return { outbound: [] }
    }

    const recusar = (porque: RecusaDaPedra, faltaMs = 0): HostResult =>
      reply(clientId, { type: 'furtiva.pedraNao', porque, ...(faltaMs > 0 ? { faltaS: Math.ceil(faltaMs / 1000) } : {}) })
    if (!podeAgir || tela.pd === undefined) return recusar('indisponivel')
    const map = scene.map
    const alvo = { x: msg.x, y: msg.y }
    const [distancia] = tela.pd
    if (!(map.grid > 0) || !(Math.hypot(alvo.x - ela.x, alvo.y - ela.y) / map.grid <= distancia + FOLGA_EM_CASAS)) return recusar('longe')
    // SEGREDO: a parede no meio e o "não vê" saem do recorte DELA (a sala secreta chega como parede comum), nunca do mapa.
    const memory = memoryFor(playerId, map, world)
    const view = filterMapForPlayer(map, playerId, ownership, tokenRadiusIn(playerId, map), memory.exp, memory.doors, pinAudiences, undefined, loansFor(playerId), undefined, secretReveals)
    if (visionSegments(view.map).some((s) => (s.topo === undefined || trechoSegura(s, 0, 'olho', ela)) && segmentsIntersect(ela, alvo, { x: s.x1, y: s.y1 }, { x: s.x2, y: s.y2 }))) return recusar('parede')
    if (!inAnyRing(view.vision, alvo) || inAnyRing(memory.covered, alvo)) return recusar('naoVe')
    const jogada = feitos.jogarPedra(msg.tokenId, alvo, { jogadoresQueOuviram: [playerId], ...(scene.sceneId === null ? {} : { sceneId: scene.sceneId }) })
    if (!jogada.ok) return jogada.porque === 'espera' || jogada.porque === 'longe' ? recusar(jogada.porque, jogada.faltaMs) : recusar('indisponivel')
    return reply(clientId, { type: 'furtiva.pedraFoi', de: [ela.x, ela.y], para: [alvo.x, alvo.y], esperaS: jogada.esperaS })
  }

  /**
   * Quem volta recebe a primeira tela no `join`, ANTES de avisar que lê a vida: sem guarda e parada, nada mais a refaria
   * e o anel não apareceria. Com a furtividade dela na cena, o aviso traz a tela de novo.
   */
  function telaAoAvisar(clientId: string, world: HostWorld): HostResult {
    const playerId = byClient.get(clientId)
    const furtiva = playerId === undefined ? undefined : sceneFor(playerId, world)?.furtiva
    const temADela = playerId !== undefined && furtiva !== undefined && (ownership[playerId] ?? []).some((id) => furtiva.has(id))
    return temADela ? handleResync(clientId, world) : { outbound: [] }
  }

  return { handleFurtividade, telaAoAvisar }
}
