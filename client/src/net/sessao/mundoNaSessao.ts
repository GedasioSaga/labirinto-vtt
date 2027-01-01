/** O MAPA DO MUNDO na sessão: quem joga agora numa cena de mundo, e a tela da mesa que a mostra. O corte e o envio são da ponte (`net/ponte/mundoNaPonte.ts`). */
import { passengersOf } from '../../lib/vehicle'
import { fichasDentro } from '../../lib/veiculo/mapaDeDentro'
import { comoPassageiro, escondidoDosJogadores, quemViajaNele, veiculoNoMapa } from '../../regras/mundo/veiculoNaViagem'
import type { MapData } from '../../types/map'
import type { MundoDaCena, VeiculoNaTela } from '../../types/mapa/mundo'
import type { PlayerMemory } from '../memoriaNoHost'
import { allScenes, type HostMapSource, type HostScene, type HostWorld, toWorld } from './mundoDaSessao'
import type { VistaNaMesa } from './raiosNaSessao'
import type { PlayerStatus } from './tiposDosPedidos'

/** O `place` da tela da mesa num mapa do mundo. Nas outras cenas ela não leva nenhum, e o mapa do mundo sai da tela dela. */
export const LUGAR_DA_MESA_NO_MUNDO = 'mundo-na-mesa'

export interface QuemVeOMundo { clientId: string; lugar: string; mapId: string; mundo: MundoDaCena; naMesa?: true; veiculo?: VeiculoNaTela }
/** Uma jogadora ligada e os mapas que ela pode consultar sem estar neles. `mapId` é da mesa: não vai a ela. */
export interface QuemConsultaOMundo { clientId: string; mundos: readonly { mapId: string; mundo: MundoDaCena; veiculo?: VeiculoNaTela }[] }
export interface SessaoDoMundo {
  quemVeOMundo: (source: HostMapSource) => QuemVeOMundo[]
  /** Só com a chave ligada e depois de o grupo ter estado no mapa. Quem ainda não tem tela vem com a lista vazia; a tela da mesa não vem. */
  quemConsultaOMundo: (source: HostMapSource) => QuemConsultaOMundo[]
}
export interface ContextoDoMundoNaSessao {
  byClient: Map<string, string>
  tableClients: ReadonlySet<string>
  statusOf: (playerId: string) => PlayerStatus
  sceneFor: (playerId: string, world: HostWorld) => HostScene | null
  existingMemory: (playerId: string, map: MapData) => PlayerMemory | undefined
  /** As fichas de cada jogador. */
  ownership: Readonly<Record<string, readonly string[]>>
  /** O que a tela da mesa mostra; `null` = nenhuma cena. */
  lerVistaDaMesa: () => VistaNaMesa | null
}
export function criarMundoNaSessao({ byClient, tableClients, statusOf, sceneFor, existingMemory, ownership, lerVistaDaMesa }: ContextoDoMundoNaSessao): { metodosDoMundo: SessaoDoMundo } {
  /** A cena em que ela joga agora. Sem tela mandada, ela ainda não sabe que está neste lugar. */
  const comTela = (playerId: string, world: HostWorld): { cena: HostScene; lugar: string; memoria: PlayerMemory } | null => {
    const cena = statusOf(playerId) === 'playing' ? sceneFor(playerId, world) : null, memoria = cena ? existingMemory(playerId, cena.map) : undefined
    return cena && memoria !== undefined && memoria.sentExplored !== null ? { cena, lugar: memoria.place, memoria } : null
  }
  /**
   * O veículo como ela o vê: a ficha oculta não aparece, e quem está a bordo só entra se é ficha de jogador que já está na tela dela.
   * Sem `memoria` (a tela da mesa), ninguém a bordo aparece.
   */
  function veiculoParaEla(world: HostWorld, { mundo, tokens }: MapData, memoria?: PlayerMemory): { veiculo?: VeiculoNaTela } {
    const veiculo = mundo && veiculoNoMapa(mundo), t = mundo?.transporte
    if (!veiculo || !t) return {}
    const cenas = allScenes(world), onde = cenas.find(({ map }) => map.tokens.some((q) => q.id === t.ficha)), ficha = onde?.map.tokens.find((q) => q.id === t.ficha)
    if (escondidoDosJogadores(t, ficha)) return {}
    if (!memoria || !onde || !ficha) return { veiculo }
    const deJogador = new Set(Object.values(ownership).flat()), viajam = new Set(quemViajaNele([...passengersOf(onde.map, ficha.id), ...fichasDentro(cenas, onde.sceneId, ficha).map((f) => f.token)], tokens, deJogador).map((q) => q.id))
    const aBordo = memoria.tokens.filter((q) => viajam.has(q.id) && deJogador.has(q.id)).map(comoPassageiro)
    return { veiculo: aBordo.length ? { ...veiculo, aBordo } : veiculo }
  }
  return {
    metodosDoMundo: {
      quemVeOMundo(source) {
        const world = toWorld(source), saida: QuemVeOMundo[] = []
        for (const [clientId, playerId] of byClient) {
          const aqui = comTela(playerId, world), mundo = aqui?.cena.map.mundo
          if (aqui && mundo) saida.push({ clientId, lugar: aqui.lugar, mapId: aqui.cena.map.id, mundo, ...veiculoParaEla(world, aqui.cena.map, aqui.memoria) })
        }
        const naMesa = lerVistaDaMesa(), doGrupo = naMesa ? allScenes(world).find(({ map }) => map.id === naMesa.mapId)?.map : undefined
        if (doGrupo?.mundo) for (const clientId of tableClients) saida.push({ clientId, lugar: LUGAR_DA_MESA_NO_MUNDO, mapId: doGrupo.id, mundo: doGrupo.mundo, naMesa: true, ...veiculoParaEla(world, doGrupo) })
        return saida
      },
      quemConsultaOMundo(source) {
        const world = toWorld(source), abertos = allScenes(world).flatMap(({ map }) => (map.mundo?.consulta && map.mundo.visitado ? [{ map, mundo: map.mundo }] : []))
        return [...byClient].map(([clientId, playerId]) => {
          const aqui = abertos.length ? comTela(playerId, world) : null
          return { clientId, mundos: aqui ? abertos.flatMap(({ map, mundo }) => (map.id === aqui.cena.map.id ? [] : [{ mapId: map.id, mundo, ...veiculoParaEla(world, map, aqui.memoria) }])) : [] }
        })
      },
    },
  }
}
