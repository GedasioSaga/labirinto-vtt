import { alcancaPino } from '../../regras/alcance'
import { congeladaPresaA } from '../../lib/congelar'
import { filterMapForPlayer } from '../../lib/fogFilter'
import { carriedItemsOf } from '../../lib/items'
import { alcancePeloObjeto } from '../../lib/obstaculosDeObjeto'
import { pinoDeMinigameDoMapa } from '../../lib/desafios'
import type { MinigameAlquimia } from '../../minigames/alquimia/tipos'
import type { Token } from '../../types/map'
import type { MesaNaHora } from '../alquimiaNoHost'
import type { AlquimiaMotivoDaRecusa, AlquimiaPlayerMessage } from '../protocoloDaAlquimia'
import type { ContextoDosMinijogos } from './minijogosNaSessao'
import type { HostScene, HostWorld } from './mundoDaSessao'
import type { HostResult } from './resultadoDaSessao'
import { quemPisaNoChao } from '../../regras/ferrovia/naCena'

// A MESA DE ALQUIMIA NA SESSÃO: quem pede, se alcança a mesa e o que sai da mochila. A bancada de cada um, com o preparo e o
// frasco já entregue, é do `alquimiaNoHost`; aqui só se confere o mundo, de novo a cada passo: na hora de abrir, de começar e de
// entregar. A mochila muda numa gravação só (`applyItems`), a mesma do "Acender" e do "Dar a...".

/** A ficha que está na mesa agora, com a mesa como o mestre a deixou. */
interface NaMesa {
  scene: HostScene
  token: Token
  minigame: MinigameAlquimia
}

export function criarAlquimiaNaSessao(ctx: ContextoDosMinijogos): (clientId: string, msg: AlquimiaPlayerMessage, world: HostWorld) => HostResult {
  const { byClient, ownership, pinAudiences, alquimiaNoHost, pecaDoAcervo, emBatalha, autoriaDosItens, loansFor, tokenRadiusIn, statusOf, memoryFor, sceneFor, inPausedScene, backgroundSceneId, reply } = ctx

  /** A ficha DELE encostada na mesa do pino `pinId`; `tokenId` presente = só essa vale. Senão, por que não. */
  function fichaNaMesa(playerId: string, pinId: string, tokenId: string | undefined, world: HostWorld): NaMesa | AlquimiaMotivoDaRecusa {
    const scene = sceneFor(playerId, world)
    if (scene === null || inPausedScene(scene)) return 'indisponivel'
    // Decisão de 23/12/2026: a bancada não abre durante a batalha, e a que estava aberta não entrega.
    if (emBatalha(scene)) return 'batalha'
    const map = scene.map
    const pin = pinoDeMinigameDoMapa(map, pinId)
    if (pin === undefined || pin.kind !== 'minigame' || pin.minigame?.jogo !== 'alquimia') return 'indisponivel'
    const memory = memoryFor(playerId, map, world)
    // "Quem vê" entra no recorte: a mesa que não chega a este jogador não se usa.
    const view = filterMapForPlayer(map, playerId, ownership, tokenRadiusIn(playerId, map), memory.exp, memory.doors, pinAudiences, undefined, loansFor(playerId), memory.seenRooms)
    if (!view.map.pins.some((p) => p.id === pin.id)) return 'indisponivel'
    const owned = quemPisaNoChao(map, ownership[playerId])
    const pelosObjetos = alcancePeloObjeto(view.map)
    const encostadas = view.map.tokens.filter((t) => owned.has(t.id) && (tokenId === undefined || t.id === tokenId) && alcancaPino(t, pin, map.grid, pelosObjetos))
    if (encostadas.length === 0) return 'longe'
    // A ficha que prepara é a do MAPA DO MESTRE, a primeira encostada que não está parada.
    const soltas = encostadas.filter((t) => congeladaPresaA(map, [t.id]) === null)
    const token = soltas.map((t) => map.tokens.find((m) => m.id === t.id)).find((t): t is Token => t !== undefined)
    return token === undefined ? 'indisponivel' : { scene, token, minigame: pin.minigame }
  }

  return (clientId, msg, world) => {
    const playerId = byClient.get(clientId)
    if (playerId === undefined) return reply(clientId, { type: 'error', reason: 'not_joined' })
    if (msg.type === 'alquimia.sair') return { outbound: alquimiaNoHost.sair(playerId, msg) }
    // Fora do jogo (mesa, removido) morre calado: não há tela para o aviso.
    if (statusOf(playerId) !== 'playing') return { outbound: [] }
    if (msg.type === 'alquimia.pedir') {
      const naMesa = fichaNaMesa(playerId, msg.pinId, undefined, world)
      if (typeof naMesa === 'string') return reply(clientId, { type: 'alquimia.recusado', pinId: msg.pinId, motivo: naMesa })
      return { outbound: alquimiaNoHost.pedir(msg.pinId, naMesa.minigame, playerId, naMesa.token.id) }
    }
    const aberta = alquimiaNoHost.abertaDe(playerId, msg.sessao)
    if (aberta === null) return { outbound: [] }
    // A mesma ficha que abriu: a mochila não troca de dono no meio do preparo.
    const naMesa = fichaNaMesa(playerId, aberta.pinId, aberta.tokenId, world)
    if (typeof naMesa === 'string') return { outbound: alquimiaNoHost.recusar(playerId, naMesa) }
    const { scene, token, minigame } = naMesa
    const mesa: MesaNaHora = { minigame, mochila: carriedItemsOf(token), frascoDoMestre: pecaDoAcervo }
    const { outbound, mochila, grupo } = msg.type === 'alquimia.preparar' ? alquimiaNoHost.preparar(playerId, msg, mesa) : alquimiaNoHost.fim(playerId, msg, mesa)
    if (mochila === undefined) return { outbound }
    return {
      outbound,
      applyItems: { ...backgroundSceneId(scene, world), mochilas: [{ tokenId: token.id, mochila }], ...autoriaDosItens(playerId) },
      seNaoGravar: () => alquimiaNoHost.naoGravou(playerId),
      ...(grupo === undefined ? {} : { alquimiaDoGrupo: grupo }),
    }
  }
}
