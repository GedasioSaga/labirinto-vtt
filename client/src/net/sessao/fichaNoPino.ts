import { alcancaPino } from '../../regras/alcance'
import { congeladaPresaA } from '../../lib/congelar'
import { filterMapForPlayer } from '../../lib/fogFilter'
import { alcancePeloObjeto } from '../../lib/obstaculosDeObjeto'
import { pinoDeMinigameDoMapa } from '../../lib/desafios'
import type { MinigamesPorJogo } from '../../minigames/registro'
import type { JogoDoMinigame } from '../../minigames/tipos'
import type { Token } from '../../types/map'
import type { ContextoDosMinijogos } from './minijogosNaSessao'
import type { HostScene, HostWorld } from './mundoDaSessao'
import { quemPisaNoChao } from '../../regras/ferrovia/naCena'

// A FICHA ENCOSTADA NO PINO DO MINIGAME: a conferência que o cassino faz a cada gesto. Cena sem pausa e sem batalha, pino
// daquele jogo que chega ao recorte DELA, e uma ficha dela encostada que não esteja parada.

/** `sumiu` = para ela não há peça ali. O pino que não existe e o que o mestre escondeu se leem iguais: a diferença contaria que ele segue lá. */
export type PorQueNaoAlcanca = 'longe' | 'batalha' | 'pausa' | 'sumiu' | 'indisponivel'

export interface FichaNoPino<J extends JogoDoMinigame> {
  scene: HostScene
  token: Token
  minigame: MinigamesPorJogo[J]
}

export interface OndeEstaAFicha {
  playerId: string
  pinId: string
  /** Presente = só esta ficha vale. */
  tokenId?: string
  /** O mestre chamou: qualquer ficha dela na cena serve, de qualquer distância. */
  deLonge?: boolean
}

type ContextoDaFichaNoPino = Pick<ContextoDosMinijogos, 'ownership' | 'pinAudiences' | 'emBatalha' | 'loansFor' | 'tokenRadiusIn' | 'memoryFor' | 'sceneFor' | 'inPausedScene'>

const ehDoJogo = <J extends JogoDoMinigame>(minigame: { jogo: JogoDoMinigame }, jogo: J): minigame is MinigamesPorJogo[J] => minigame.jogo === jogo

export function fichaNoPino<J extends JogoDoMinigame>(ctx: ContextoDaFichaNoPino, jogo: J, { playerId, pinId, tokenId, deLonge = false }: OndeEstaAFicha, world: HostWorld): FichaNoPino<J> | PorQueNaoAlcanca {
  const { ownership, pinAudiences, emBatalha, loansFor, tokenRadiusIn, memoryFor, sceneFor, inPausedScene } = ctx
  const scene = sceneFor(playerId, world)
  if (scene === null) return 'indisponivel'
  if (inPausedScene(scene)) return 'pausa'
  if (emBatalha(scene)) return 'batalha'
  const map = scene.map
  const pin = pinoDeMinigameDoMapa(map, pinId)
  if (pin === undefined || pin.kind !== 'minigame' || pin.minigame === undefined || !ehDoJogo(pin.minigame, jogo)) return 'sumiu'
  const memory = memoryFor(playerId, map, world)
  // "Quem vê" entra no recorte: o pino que não chega a esta jogadora não se usa.
  const view = filterMapForPlayer(map, playerId, ownership, tokenRadiusIn(playerId, map), memory.exp, memory.doors, pinAudiences, undefined, loansFor(playerId), memory.seenRooms)
  if (!deLonge && !view.map.pins.some((p) => p.id === pin.id)) return 'sumiu'
  const owned = new Set(ownership[playerId] ?? [])
  const pelosObjetos = alcancePeloObjeto(view.map)
  const minhas = view.map.tokens.filter((t) => owned.has(t.id) && (tokenId === undefined || t.id === tokenId))
  const noChao = quemPisaNoChao(map, ownership[playerId])
  const encostadas = deLonge ? minhas : minhas.filter((t) => noChao.has(t.id) && alcancaPino(t, pin, map.grid, pelosObjetos))
  if (encostadas.length === 0) return 'longe'
  // A ficha que vale é a do MAPA DO MESTRE, a primeira encostada que não está parada.
  const token = encostadas
    .filter((t) => congeladaPresaA(map, [t.id]) === null)
    .map((t) => map.tokens.find((m) => m.id === t.id))
    .find((t): t is Token => t !== undefined)
  return token === undefined ? 'indisponivel' : { scene, token, minigame: pin.minigame }
}
