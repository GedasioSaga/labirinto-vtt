import type { VideoDoYoutube } from '../../lib/sons/biblioteca'
import type { MapData } from '../../types/map'
import type { PlayerMemory } from '../memoriaNoHost'
import type { HostMessage } from '../protocol'
import { criarSomPelaPortaNoHost, sonsPelaPortaParaJogadora } from '../somPelaPortaNoHost'
import { type HostMapSource, type HostScene, type HostWorld, toWorld } from './mundoDaSessao'
import type { HostResult } from './resultadoDaSessao'
import type { Outbound, PlayerStatus } from './tiposDosPedidos'
import { semQuemVaiNoTunel } from '../../regras/ferrovia/naCena'

/**
 * SOM PELA PORTA (ideia 7): a cada jogadora em jogo, a lista do que as fichas dela ouvem do som das salas da cena DELA
 * (`net/somPelaPortaNoHost.ts`, pela regra de `regras/somPelaPorta.ts`). Sai só para quem a lista mudou. As salas
 * secretas que ela conhece vêm da memória dela (`PlayerMemory.secretRooms`). Não muda o mapa nem a memória.
 */
export interface ContextoDoSomPelaPortaNaSessao {
  byClient: Map<string, string>
  statusOf: (playerId: string) => PlayerStatus
  sceneFor: (playerId: string, world: HostWorld) => HostScene | null
  existingMemory: (playerId: string, map: MapData) => PlayerMemory | undefined
  ownership: Record<string, string[]>
  /** "Revelar para…": por zona, a quem o mestre a abriu. Ausente = a zona ativa cala a sala para todos. */
  secretReveals: ReadonlyMap<string, ReadonlySet<string>>
}

export interface ResultadoDoSomPelaPorta extends HostResult {
  /** Só do mestre, para o "Quem ouve agora": por ficha de jogador, o id da sala cujo vídeo do YouTube toca para o dono. */
  videoPorFicha: Record<string, string>
}

export function criarSomPelaPortaNaSessao(ctx: ContextoDoSomPelaPortaNaSessao) {
  const noHost = criarSomPelaPortaNoHost()
  const metodosDoSomPelaPorta = {
    /** As listas que mudaram desde a última vez; chame depois de qualquer mudança no mapa ou nas fichas. */
    somPelaPorta(source: HostMapSource, videoFalhou: (playerId: string, video: VideoDoYoutube) => boolean = () => false): ResultadoDoSomPelaPorta {
      const world = toWorld(source)
      const outbound: Outbound[] = []
      const presentes = new Set<string>()
      const videoPorFicha: Record<string, string> = {}
      for (const [clientId, playerId] of ctx.byClient) {
        presentes.add(clientId)
        const scene = ctx.statusOf(playerId) === 'playing' ? ctx.sceneFor(playerId, world) : null
        const minhas = new Set(ctx.ownership[playerId] ?? [])
        const fichas = scene === null ? [] : semQuemVaiNoTunel(scene.map).tokens.filter((t) => minhas.has(t.id))
        const conhecidas = scene === null ? new Set<string>() : (ctx.existingMemory(playerId, scene.map)?.secretRooms ?? new Set<string>())
        const lista = scene === null ? [] : sonsPelaPortaParaJogadora(scene.map, fichas, conhecidas, (salaId) => noHost.apelido(salaId), (zoneId) => ctx.secretReveals.get(zoneId)?.has(playerId) === true, noHost.escolhaDoVideo(clientId, scene.map, fichas, (video) => videoFalhou(playerId, video)))
        const daVez = noHost.videoAtual(clientId)
        if (daVez !== null) for (const ficha of fichas) videoPorFicha[ficha.id] = daVez
        if (!noHost.mudou(clientId, lista)) continue
        const msg: HostMessage = { type: 'somPelaPorta', lista }
        outbound.push({ clientId, msg })
      }
      noHost.manterSo(presentes)
      return { outbound, videoPorFicha }
    },
  }
  return { metodosDoSomPelaPorta }
}
