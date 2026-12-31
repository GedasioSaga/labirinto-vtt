import { congeladaPresaA } from '../../lib/congelar'
import { filterMapForPlayer } from '../../lib/fogFilter'
import type { PlayerHazard } from '../../lib/hazards'
import type { ChaoDaChegada } from '../../lib/nevoa/chegadaDela'
import { alcancaAColheita } from '../../regras/colheita/alcance'
import { quemPisaNoChao } from '../../regras/ferrovia/naCena'
import type { MapData, Prop, Token } from '../../types/map'
import type { PecaDeUsoPlayerMessage } from '../protocoloDasPecasDeUso'
import { criarDetectorNaSessao } from './detectorNaSessao'
import { criarExtintorNaSessao } from './extintorNaSessao'
import { criarPlataformaNaSessao } from './plataformaNaSessao'
import type { ContextoDosMinijogos } from './minijogosNaSessao'
import type { HostScene, HostWorld } from './mundoDaSessao'
import type { HostSessionOptions } from './opcoesDaSessao'
import { criarQuadroNaSessao, type QuadrosDaConexao } from './quadroNaSessao'
import type { HostResult } from './resultadoDaSessao'
import type { Outbound } from './tiposDosPedidos'

// AS PEÇAS QUE SE USAM NA SESSÃO (29/12/2026): o quadro de investigação, o extintor e o pórtico que só apita com metal. Aqui moram o
// "ela alcança?" e o "está na tela dela?", iguais para os três; o resto é de cada um. O elevador (`plataformaNaSessao.ts`) não é peça:
// confere sozinho. A conta é a da grade (`passagemNaSessao.ts`):
// refeita sobre o mapa de AGORA, e a peça que ela não vê responde como a que não existe.

export type ContextoDasPecasDeUso = Pick<
  ContextoDosMinijogos,
  'players' | 'byClient' | 'ownership' | 'pinAudiences' | 'loansFor' | 'tokenRadiusIn' | 'statusOf' | 'memoryFor' | 'sceneFor' | 'inPausedScene' | 'backgroundSceneId' | 'reply'
> & {
  options: Pick<HostSessionOptions, 'getPreludio' | 'acervoDaMochila'>
  now: () => number
  randomId: () => string
  chaoDeQuemChega: (playerId: string, to: MapData, ficha: Token) => ChaoDaChegada
  /** O último recorte que saiu para cada jogadora. */
  telaDoJogador: ReadonlyMap<string, MapData>
  /** Por conexão: o que ela já viu nos quadros. A queda da conexão o apaga. */
  quadrosPorConexao: Map<string, QuadrosDaConexao>
}

/** A peça que ela vê, e as fichas dela que a alcançam. */
export interface PecaAoAlcance {
  readonly scene: HostScene
  readonly prop: Prop
  readonly fichas: readonly Token[]
  readonly recorte: MapData
  /** As salas em perigo que ela vê. */
  readonly perigos: readonly PlayerHazard[]
}
export type PorQueNaoAlcanca = 'indisponivel' | 'pausa' | 'longe'

/** O que os três usam da sessão. */
export interface MaoDaJogadora {
  alcancar: (playerId: string, propId: string, world: HostWorld, usa: (peca: Prop) => boolean, vale: { naPausa: boolean }) => PecaAoAlcance | PorQueNaoAlcanca
  /** Uma ficha dela encosta na peça agora? Para quem já está olhando, sem refazer o recorte. */
  encosta: (playerId: string, map: MapData, prop: Prop) => boolean
  /** A peça como saiu na última tela dela desta cena. */
  naTela: (playerId: string, map: MapData, propId: string) => Prop | undefined
}

export function criarPecasDeUsoNaSessao(ctx: ContextoDasPecasDeUso): {
  handlePecaDeUso: (clientId: string, msg: PecaDeUsoPlayerMessage, world: HostWorld) => HostResult
  syncPecasDeUso: (world: HostWorld) => Outbound[]
} {
  const { byClient, ownership, pinAudiences, chaoDeQuemChega, loansFor, tokenRadiusIn, statusOf, memoryFor, sceneFor, inPausedScene, reply, telaDoJogador } = ctx

  const fichasEncostadas = (playerId: string, map: MapData, prop: Prop, vistas: { has: (id: string) => boolean }): Token[] => {
    const minhas = quemPisaNoChao(map, ownership[playerId])
    // Como na grade: a parede que a zona oculta esconde não conta, senão "longe" ao lado da peça diria que há parede ali.
    return map.tokens.filter((t) => vistas.has(t.id) && minhas.has(t.id) && alcancaAColheita(prop, t, chaoDeQuemChega(playerId, map, t).mapa))
  }

  const mao: MaoDaJogadora = {
    alcancar(playerId, propId, world, usa, { naPausa }) {
      const scene = sceneFor(playerId, world)
      if (scene === null) return 'indisponivel'
      if (!naPausa && inPausedScene(scene)) return 'pausa'
      const { map } = scene
      const prop = map.props.find((p) => p.id === propId)
      if (prop === undefined) return 'indisponivel'
      const memory = memoryFor(playerId, map, world)
      const { map: recorte, hazards } = filterMapForPlayer(map, playerId, ownership, tokenRadiusIn(playerId, map), memory.exp, memory.doors, pinAudiences, undefined, loansFor(playerId), memory.seenRooms)
      if (!recorte.props.some((p) => p.id === propId && usa(p))) return 'indisponivel'
      const fichas = fichasEncostadas(playerId, map, prop, new Set(recorte.tokens.map(({ id }) => id)))
      return fichas.length === 0 ? 'longe' : { scene, prop, fichas, recorte, perigos: hazards }
    },
    encosta(playerId, map, prop) {
      const tela = telaDoJogador.get(playerId)
      return tela !== undefined && tela.id === map.id && fichasEncostadas(playerId, map, prop, new Set(tela.tokens.map(({ id }) => id))).length > 0
    },
    naTela(playerId, map, propId) {
      const tela = telaDoJogador.get(playerId)
      return tela === undefined || tela.id !== map.id ? undefined : tela.props.find(({ id }) => id === propId)
    },
  }

  const { handleQuadro, syncQuadros } = criarQuadroNaSessao(ctx, mao)
  const handleExtintor = criarExtintorNaSessao(ctx, mao)
  const handlePlataforma = criarPlataformaNaSessao(ctx)
  const syncDetectores = criarDetectorNaSessao(ctx)

  return {
    handlePecaDeUso(clientId, msg, world) {
      const playerId = byClient.get(clientId)
      if (playerId === undefined) return reply(clientId, { type: 'error', reason: 'not_joined' })
      if (statusOf(playerId) !== 'playing') return { outbound: [] }
      if (msg.type === 'plataforma.ir') return handlePlataforma(playerId, msg, world)
      return msg.type === 'extintor.usar' ? handleExtintor(clientId, playerId, msg.propId, world) : handleQuadro(clientId, playerId, msg, world)
    },
    syncPecasDeUso: (world) => [...syncQuadros(world), ...syncDetectores(world)],
  }
}

/** As fichas que se mexem agora: a congelada pelo mestre não usa nada. */
export const fichasLivres = (map: MapData, fichas: readonly Token[]): readonly Token[] => fichas.filter((t) => congeladaPresaA(map, [t.id]) === null)
