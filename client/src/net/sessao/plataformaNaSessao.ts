import { filterMapForPlayer } from '../../lib/fogFilter'
import { congeladaPresaA } from '../../lib/congelar'
import { travaDaFichaDoJogador } from '../../lib/moveValidation'
import { pisoDe } from '../../lib/pisos'
import { estaCongelada } from '../../regras/congelado'
import { quemPisaNoChao } from '../../regras/ferrovia/naCena'
import { planejarIda } from '../../regras/plataforma'
import { alcancaAPlataforma, andaresQueElaPede, comViagem } from '../../regras/usoDaPlataforma'
import type { PecaDeUsoPlayerMessage } from '../protocoloDasPecasDeUso'
import type { HostWorld } from './mundoDaSessao'
import type { ContextoDasPecasDeUso } from './pecasDeUsoNaSessao'
import type { HostResult } from './resultadoDaSessao'

// O ELEVADOR NA MÃO DELA (31/12/2026): encostada, ela o chama; em cima ou ao lado dele, escolhe o andar. A conta é refeita sobre o mapa de
// AGORA, e o que não vale morre em silêncio, como o pedido da escada: a recusa contaria onde ele está ou quem vai nele. Quem está em cima
// vai junto, também de outro andar. DECISÃO DO CLAUDE, 31/12/2026: como a escada, vale na batalha e não gasta passo.

const NADA: HostResult = { outbound: [] }

type PedidoDoElevador = Extract<PecaDeUsoPlayerMessage, { type: 'plataforma.ir' }>

export function criarPlataformaNaSessao(ctx: ContextoDasPecasDeUso): (playerId: string, pedido: PedidoDoElevador, world: HostWorld) => HostResult {
  const { now, ownership, pinAudiences, chaoDeQuemChega, loansFor, tokenRadiusIn, memoryFor, sceneFor, inPausedScene, backgroundSceneId } = ctx

  return (playerId, { x, y, piso }, world) => {
    const scene = sceneFor(playerId, world)
    if (scene === null || inPausedScene(scene)) return NADA
    const { map } = scene
    const memory = memoryFor(playerId, map, world)
    const { map: recorte } = filterMapForPlayer(map, playerId, ownership, tokenRadiusIn(playerId, map), memory.exp, memory.doors, pinAudiences, undefined, loansFor(playerId), memory.seenRooms)
    const vista = recorte.plataformasVistas?.find((p) => p.chama !== undefined && p.x === x && p.y === y)
    if (vista === undefined) return NADA
    const naTela = new Set(recorte.tokens.map(({ id }) => id))
    const minhas = quemPisaNoChao(map, ownership[playerId])
    // A parede que a zona oculta esconde não conta: o silêncio ao lado do elevador diria que há parede ali.
    const ficha = map.tokens.find(
      (t) => naTela.has(t.id) && minhas.has(t.id) && travaDaFichaDoJogador(t) === null && congeladaPresaA(map, [t.id]) === null && alcancaAPlataforma(vista, t, chaoDeQuemChega(playerId, map, t).mapa),
    )
    if (ficha === undefined || !andaresQueElaPede(vista, pisoDe(ficha)).includes(piso)) return NADA
    const elevador = map.plataformas?.find((p) => p.x === x && p.y === y && p.jogadorChama === true && p.secret !== true && p.paradas.includes(pisoDe(ficha)))
    const plano = elevador === undefined ? null : planejarIda(elevador, piso, map.tokens, now())
    if (elevador === undefined || plano === null) return NADA
    // CONGELAR FICHA: a congelada em cima dele, ou presa a quem está, subiria junto.
    if (map.tokens.some((t) => estaCongelada(t) && plano.vaoJunto.includes(t.id)) || congeladaPresaA(map, plano.vaoJunto) !== null) return NADA
    return { outbound: [], applyNaPeca: { ...backgroundSceneId(scene, world), mudar: (m) => comViagem(m, elevador.id, plano) } }
  }
}
