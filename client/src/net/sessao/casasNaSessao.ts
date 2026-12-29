import { filterMapForPlayer } from '../../lib/fogFilter'
import { pisoDe } from '../../lib/pisoDaEntidade'
import { distanciaDaLinha } from '../../regras/cidade/contas'
import { N, casaNoPonto } from '../../regras/cidade/modelos'
import { casasDoMapa } from '../../regras/cidade/paredes'
import type { CasaBaterMessage } from '../protocolo/mensagensDoJogador'
import type { ContextoDosMinijogos } from './minijogosNaSessao'
import type { HostWorld } from './mundoDaSessao'
import type { BatidaNaCasa, HostResult } from './resultadoDaSessao'

// A PORTA DAS CASAS DA CIDADE (P31): a jogadora tocou numa casa e leu "Trancada"; aqui a batida vira aviso ao mestre. Ela
// NUNCA recebe resposta: a casa que o mestre já abriu, a leve e a que nem existe calam igual.

/** Até onde a mão alcança a porta, em quadrados do mapa. */
const ALCANCE = 1.5

type ContextoDasCasas = Pick<ContextoDosMinijogos, 'players' | 'byClient' | 'ownership' | 'pinAudiences' | 'loansFor' | 'tokenRadiusIn' | 'statusOf' | 'memoryFor' | 'sceneFor' | 'inPausedScene' | 'backgroundSceneId'> & {
  /** O intervalo da porta: `0` = já pode de novo, e a hora fica anotada. */
  readonly esperaDaJanela: (limites: Map<string, number>, playerId: string) => number
  /** A última batida de cada jogadora. */
  readonly ultimaBatida: Map<string, number>
}

export function criarCasasNaSessao(ctx: ContextoDasCasas): (clientId: string, msg: CasaBaterMessage, world: HostWorld) => HostResult {
  const { players, byClient, ownership, pinAudiences, loansFor, tokenRadiusIn, statusOf, memoryFor, sceneFor, inPausedScene, backgroundSceneId, esperaDaJanela, ultimaBatida } = ctx

  function batida(clientId: string, lugar: string, world: HostWorld): BatidaNaCasa | null {
    const playerId = byClient.get(clientId)
    const quem = playerId === undefined ? undefined : players.get(playerId)
    if (playerId === undefined || quem === undefined || statusOf(playerId) !== 'playing') return null
    const scene = sceneFor(playerId, world)
    if (scene === null || inPausedScene(scene) || esperaDaJanela(ultimaBatida, playerId) > 0) return null
    const { map } = scene
    const casa = casasDoMapa(map)?.casas.find((c) => c.lugar === lugar && c.muro !== true)
    if (casa === undefined || map.cidade === undefined) return null
    const contorno = [...casa.cantos, casa.cantos[0]]
    const minhas = new Set(ownership[playerId] ?? [])
    const perto = map.tokens.find((t) => minhas.has(t.id) && pisoDe(t) === 0 && distanciaDaLinha(contorno, t.x, t.y) <= ALCANCE * map.grid)
    if (perto === undefined) return null
    // Só a casa que está na tela dela.
    const memory = memoryFor(playerId, map, world)
    const view = filterMapForPlayer(map, playerId, ownership, tokenRadiusIn(playerId, map), memory.exp, memory.doors, pinAudiences, undefined, loansFor(playerId), memory.seenRooms)
    if (casasDoMapa(view.map)?.casas.some((c) => c.lugar === lugar) !== true) return null
    const { grade, casas } = map.cidade
    const [x, y] = [(casa.cantos[0][0] + casa.cantos[2][0]) / 2, (casa.cantos[0][1] + casa.cantos[2][1]) / 2]
    const telhado = casaNoPonto(casas, x / grade, y / grade)
    if (telhado === null) return null
    const deFundo = backgroundSceneId(scene, world).sceneId !== undefined
    return { playerId, quem: perto.name.trim() || quem.name, mapaId: map.id, casa: telhado[N], ...(deFundo ? { cena: scene.name } : {}) }
  }

  return (clientId, msg, world) => {
    const batidaNaCasa = batida(clientId, msg.casa, world)
    return batidaNaCasa === null ? { outbound: [] } : { outbound: [], batidaNaCasa }
  }
}
