/**
 * O RAIO DA ATMOSFERA NA SESSÃO (31/12/2026). ONDE ele cai é segredo do mestre: o lugar só vai a quem está vendo o ponto agora, e nunca quando o
 * que ele acertou o recorte guardou dela. Quem não vê: do raio do relógio, nada (o clarão dela sai do próprio relógio); do raio do mestre, só o
 * clarão e o trovão, com a distância em quatro degraus, como o ouvido diria.
 */
import { pisoDoJogador } from '../../lib/fogFilter'
import { escondidoDela, lugarEscondidoDela } from '../../lib/nevoa/escondidoDela'
import { zonaAbertaA } from '../../lib/nevoa/salaSecreta'
import { pisoDe } from '../../lib/pisos'
import type { MapData, RegionPoint } from '../../types/map'
import type { PlayerMemory } from '../memoriaNoHost'
import type { RaioHostMessage } from '../protocoloDoRaio'
import { allScenes, type HostMapSource, type HostScene, type HostWorld, toWorld } from './mundoDaSessao'
import type { ContextoDoQueElaSabe } from './oQueElaSabe'
import type { HostResult } from './resultadoDaSessao'
import type { Outbound, PlayerStatus } from './tiposDosPedidos'
import { inAnyRing } from './utilidadesDaSessao'

/** Um raio nesta cena: o do relógio (`numero`), avisado um instante antes, ou o que o mestre soltou agora. */
export interface RaioNaCena {
  numero?: number
  ponto: RegionPoint
  piso: number
  forca: number
  atraso: number
  /** O objeto que ele acertou: o que está escondido dela não chama raio na tela dela. */
  alvo?: string
  /** O contorno do telhado que ele acertou: ela não vê dentro, mas vê o telhado se vê a volta da casa. */
  telhado?: readonly RegionPoint[]
  /** Só o clarão, sem trovão. */
  mudo?: true
}

export interface RecadosDoRaio extends HostResult {
  /** Quem recebeu o lugar. */
  viram: string[]
}

export interface SessaoDosRaios {
  cairRaio(mapId: string, raio: RaioNaCena, source: HostMapSource): RecadosDoRaio
}

/** O que a TV mostra agora: a vista do grupo. */
export interface VistaNaMesa {
  mapId: string
  piso: number
  vista: Pick<PlayerMemory, 'vision' | 'covered'>
}

export interface ContextoDosRaios extends ContextoDoQueElaSabe {
  byClient: ReadonlyMap<string, string>
  tableClients: ReadonlySet<string>
  statusOf: (playerId: string) => PlayerStatus
  sceneFor: (playerId: string, world: HostWorld) => HostScene | null
  inPausedScene: (scene: HostScene | null) => boolean
  lerVistaDaMesa: () => VistaNaMesa | null
}

/** Até quantas casas, e o que chega: força e demora do trovão. A última vale daí para longe. */
const DEGRAUS = [
  { casas: 12, forca: 0.9, atraso: 0.4 },
  { casas: 30, forca: 0.7, atraso: 1.2 },
  { casas: 60, forca: 0.55, atraso: 2.2 },
  { casas: Number.POSITIVE_INFINITY, forca: 0.45, atraso: 3.4 },
] as const

/** Quanto a volta do telhado fica para fora da parede, em casas. */
const FORA_DO_TELHADO = 0.4

function deLonge(fichas: readonly RegionPoint[], ponto: RegionPoint, grid: number): Pick<RaioHostMessage, 'forca' | 'atraso'> {
  const casas = Math.min(...fichas.map((t) => Math.hypot(t.x - ponto.x, t.y - ponto.y) / grid), Number.MAX_VALUE)
  const { forca, atraso } = DEGRAUS.find((d) => casas <= d.casas) ?? DEGRAUS[3]
  return { forca, atraso }
}

/** Pontos logo do lado de fora do telhado, um por canto e um por lado. */
function voltaDoTelhado(pontos: readonly RegionPoint[], grid: number): RegionPoint[] {
  if (pontos.length < 3) return []
  const meio = { x: pontos.reduce((s, p) => s + p.x, 0) / pontos.length, y: pontos.reduce((s, p) => s + p.y, 0) / pontos.length }
  return pontos.flatMap((p, i) => {
    const q = pontos[(i + 1) % pontos.length]
    return [p, { x: (p.x + q.x) / 2, y: (p.y + q.y) / 2 }].map((borda) => {
      const longe = Math.hypot(borda.x - meio.x, borda.y - meio.y) || 1
      return { x: borda.x + ((borda.x - meio.x) / longe) * grid * FORA_DO_TELHADO, y: borda.y + ((borda.y - meio.y) / longe) * grid * FORA_DO_TELHADO }
    })
  })
}

export function criarRaiosNaSessao(ctx: ContextoDosRaios): { metodosDosRaios: SessaoDosRaios } {
  const { byClient, tableClients, statusOf, sceneFor, inPausedScene, existingMemory, ownership, secretReveals, lerVistaDaMesa } = ctx

  const metodosDosRaios: SessaoDosRaios = {
    cairRaio(mapId, raio, source) {
      const mundo = toWorld(source)
      const cena = allScenes(mundo).find(({ map }) => map.id === mapId)
      if (cena === undefined || inPausedScene(cena)) return { outbound: [], viram: [] }
      const { map } = cena
      const { ponto, numero, piso } = raio
      const doRelogio = numero === undefined ? {} : { numero }
      const semTrovao = raio.mudo === true ? { mudo: true as const } : {}
      const comLugar: RaioHostMessage = { type: 'raio', ...doRelogio, ...semTrovao, forca: raio.forca, atraso: raio.atraso, x: ponto.x, y: ponto.y }
      const alvo = raio.alvo === undefined ? undefined : map.props.find(({ id }) => id === raio.alvo)

      const volta = voltaDoTelhado(raio.telhado ?? [], map.grid)
      const naVista = ({ vision, covered }: VistaNaMesa['vista']): boolean =>
        volta.length > 0 ? volta.some((p) => inAnyRing(vision, p) && !inAnyRing(covered, p)) : inAnyRing(vision, ponto) && !inAnyRing(covered, ponto)

      const ve = (vista: VistaNaMesa['vista'] | undefined, pisoDela: number, abriu: Parameters<typeof lugarEscondidoDela>[2]): boolean =>
        vista !== undefined && pisoDela === piso && naVista(vista) &&
        !lugarEscondidoDela(map, piso, abriu)(ponto) && (alvo === undefined || !escondidoDela(map, piso, abriu).objeto(alvo))

      const paraEla = (playerId: string): RaioHostMessage | null => {
        if (sceneFor(playerId, mundo)?.map !== map) return null
        const memoria = existingMemory(playerId, map)
        const minhas = map.tokens.filter((t) => (ownership[playerId] ?? []).includes(t.id))
        const pisoDela = pisoDoJogador(map, playerId, ownership)
        if (ve(memoria, pisoDela, { salasDescobertas: memoria?.secretRooms, reveladoAEla: zonaAbertaA(playerId, secretReveals) })) return comLugar
        if (numero !== undefined) return null
        const longe = deLonge(minhas, ponto, map.grid)
        return { type: 'raio', ...semTrovao, forca: longe.forca * raio.forca, atraso: longe.atraso }
      }

      const mensagens = new Map<string, RaioHostMessage | null>()
      const outbound: Outbound[] = []
      for (const [clientId, playerId] of byClient) {
        if (statusOf(playerId) !== 'playing') continue
        const jaFeita = mensagens.get(playerId)
        const msg = jaFeita === undefined ? paraEla(playerId) : jaFeita
        mensagens.set(playerId, msg)
        if (msg !== null) outbound.push({ clientId, msg })
      }
      const mesa = lerVistaDaMesa()
      if (mesa !== null && mesa.mapId === mapId) {
        const msg: RaioHostMessage | null = ve(mesa.vista, mesa.piso, {}) ? comLugar : numero === undefined ? { type: 'raio', ...semTrovao, forca: DEGRAUS[1].forca * raio.forca, atraso: DEGRAUS[1].atraso } : null
        if (msg !== null) for (const clientId of tableClients) outbound.push({ clientId, msg })
      }
      return { outbound, viram: [...mensagens].flatMap(([playerId, msg]) => (msg?.x === undefined ? [] : [playerId])) }
    },
  }
  return { metodosDosRaios }
}

/** O piso em que o raio cai: o do objeto que ele acertou, senão o térreo. */
export const pisoDoAlvo = (map: MapData, alvo: string | undefined): number => {
  const prop = alvo === undefined ? undefined : map.props.find(({ id }) => id === alvo)
  return prop === undefined ? 0 : pisoDe(prop)
}
