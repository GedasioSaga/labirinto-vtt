import { pisoDoJogador } from '../../lib/fogFilter'
import { escondidoDela } from '../../lib/nevoa/escondidoDela'
import type { MapData } from '../../types/map'
import { tiroParaJogadora, type TiroDoMestre } from '../canhaoNoHost'
import type { PlayerMemory } from '../memoriaNoHost'
import type { HostMessage } from '../protocol'
import { type HostMapSource, type HostScene, type HostWorld, toWorld } from './mundoDaSessao'
import type { HostResult } from './resultadoDaSessao'
import type { Outbound, PlayerStatus } from './tiposDosPedidos'
import { inAnyRing } from './utilidadesDaSessao'

/**
 * CANHÃO QUE ATIRA (ideia 18): o tiro do mestre a cada jogadora em jogo na cena do tiro, cortado pela luz que o recorte
 * DELA levou da última vez (`PlayerMemory.vision` menos os tetos) e por a peça estar ou não no mapa dela
 * (`escondidoDela`). O corte é puro (`net/canhaoNoHost.ts`); aqui só se escolhe quem recebe. Não muda o mapa nem a
 * memória: o tiro é um instante.
 */
export interface ContextoDoCanhao {
  byClient: Map<string, string>
  statusOf: (playerId: string) => PlayerStatus
  sceneFor: (playerId: string, world: HostWorld) => HostScene | null
  existingMemory: (playerId: string, map: MapData) => PlayerMemory | undefined
  ownership: Record<string, string[]>
  /** "Revelar para…": por zona ou peça, a quem o mestre a abriu. Ausente = escondida de todos. */
  secretReveals?: ReadonlyMap<string, ReadonlySet<string>>
}

export function criarCanhaoNaSessao(ctx: ContextoDoCanhao) {
  const metodosDoCanhao = {
    tiroDeCanhao(tiro: TiroDoMestre, source: HostMapSource): HostResult {
      const world = toWorld(source)
      const outbound: Outbound[] = []
      for (const [clientId, playerId] of ctx.byClient) {
        if (ctx.statusOf(playerId) !== 'playing') continue
        const scene = ctx.sceneFor(playerId, world)
        if (scene === null || scene.map.id !== tiro.mapId) continue
        const memoria = ctx.existingMemory(playerId, scene.map)
        if (memoria === undefined) continue
        const naLuz = (p: { x: number; y: number }) => inAnyRing(memoria.vision, p) && !inAnyRing(memoria.covered, p)
        const minhas = new Set(ctx.ownership[playerId] ?? [])
        const fichas = scene.map.tokens.filter((t) => minhas.has(t.id))
        const peca = scene.map.props.find((p) => p.id === tiro.peca)
        const temOCanhao =
          peca !== undefined &&
          !escondidoDela(scene.map, pisoDoJogador(scene.map, playerId, ctx.ownership), {
            salasDescobertas: memoria.secretRooms,
            reveladoAEla: (id) => ctx.secretReveals?.get(id)?.has(playerId) === true,
          }).objeto(peca)
        const corte = tiroParaJogadora(tiro, naLuz, fichas, scene.map.grid, temOCanhao)
        if (corte === null) continue
        const msg: HostMessage = { type: 'canhao.tiro', tiro: corte }
        outbound.push({ clientId, msg })
      }
      return { outbound }
    },
  }
  return { metodosDoCanhao }
}
