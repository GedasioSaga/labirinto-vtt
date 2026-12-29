import { congeladaPresaA } from '../../lib/congelar'
import { filterMapForPlayer } from '../../lib/fogFilter'
import { carriedItemsOf } from '../../lib/items'
import type { ChaoDaChegada } from '../../lib/nevoa/chegadaDela'
import { alcancaAColheita } from '../../regras/colheita/alcance'
import { colher } from '../../regras/colheita/colher'
import { mapaComColhido, PRIMEIRO_DIA } from '../../regras/colheita/registro'
import { fraseDaColheita } from '../../regras/colheita/textos'
import { vistaDaColheita } from '../../regras/colheita/vista'
import type { ItemParaElas } from '../../regras/itemDoAcervoParaElas'
import type { MapData, Prop, Token } from '../../types/map'
import type { ComFichaRecusada } from '../protocolo/fichaRecusada'
import type { ColheitaPlayerMessage, RecusaNaColheita } from '../protocoloDaColheita'
import type { ContextoDosMinijogos } from './minijogosNaSessao'
import type { HostScene, HostWorld } from './mundoDaSessao'
import type { HostResult } from './resultadoDaSessao'
import type { Outbound } from './tiposDosPedidos'
import { normalizeName } from './utilidadesDaSessao'
import { quemPisaNoChao } from '../../regras/ferrovia/naCena'

// O QUE SE COLHE AQUI, NA SESSÃO (ideia 5 do dono, 25/12/2026): quem pede, se a mão alcança, e o que sai. A conta é refeita
// sobre o mapa de AGORA a cada pedido, e os pedidos entram um de cada vez: quando o segundo chega, o primeiro já está
// gravado. A mochila e o registro do objeto vão numa mudança só (`applyItems`, `colhido`).

interface NoObjeto {
  scene: HostScene
  prop: Prop
  /** A ficha dela no mapa do mestre: é quem recebe. */
  token: Token
}

type ContextoDaColheita = Pick<
  ContextoDosMinijogos,
  'players' | 'byClient' | 'ownership' | 'pinAudiences' | 'emBatalha' | 'autoriaDosItens' | 'loansFor' | 'tokenRadiusIn' | 'statusOf' | 'memoryFor' | 'sceneFor' | 'inPausedScene' | 'backgroundSceneId' | 'reply'
> & { chaoDeQuemChega: (playerId: string, to: MapData, ficha: Token) => ChaoDaChegada; diaDoMapa: () => number | undefined; randomId: () => string; itemParaElas: ItemParaElas }

export function criarColheitaNaSessao(ctx: ContextoDaColheita): (clientId: string, msg: ColheitaPlayerMessage, world: HostWorld) => HostResult {
  const { players, byClient, ownership, pinAudiences, chaoDeQuemChega, emBatalha, autoriaDosItens, loansFor, tokenRadiusIn, statusOf, memoryFor, sceneFor, inPausedScene, backgroundSceneId, reply, diaDoMapa, randomId, itemParaElas } = ctx
  /** Quem está com a lista de qual objeto na tela: a colheita de uma muda a lista das outras na hora. */
  const naTela = new Map<string, string>()

  /** A ficha DELA que alcança o objeto agora. Senão, por que não. */
  function noObjeto(playerId: string, propId: string, world: HostWorld): NoObjeto | RecusaNaColheita {
    const scene = sceneFor(playerId, world)
    if (scene === null) return 'indisponivel'
    if (inPausedScene(scene)) return 'pausa'
    const { map } = scene
    const prop = map.props.find((p) => p.id === propId)
    if (prop === undefined) return 'indisponivel'
    const memory = memoryFor(playerId, map, world)
    const view = filterMapForPlayer(map, playerId, ownership, tokenRadiusIn(playerId, map), memory.exp, memory.doors, pinAudiences, undefined, loansFor(playerId), memory.seenRooms)
    if (!view.map.props.some((p) => p.id === propId && p.colheNaTela === true)) return 'indisponivel'
    // Decisão do Claude, 26/12/2026: como a mesa de alquimia, no meio da batalha não se colhe.
    if (emBatalha(scene)) return 'batalha'
    const noRecorte = new Set(view.map.tokens.map(({ id }) => id))
    // A parede e o andar saem do mapa do mestre, que o recorte dela não tem as que ela ainda não viu. A da zona oculta e a da sala secreta fechada não contam.
    const minhas = quemPisaNoChao(map, ownership[playerId])
    const encostadas = map.tokens.filter((t) => noRecorte.has(t.id) && minhas.has(t.id) && alcancaAColheita(prop, t, chaoDeQuemChega(playerId, map, t).mapa))
    if (encostadas.length === 0) return 'longe'
    const token = encostadas.find((t) => congeladaPresaA(map, [t.id]) === null)
    return token === undefined ? 'parado' : { scene, prop, token }
  }

  /** O objeto com a lista como as jogadoras podem lê-la. O aviso do mestre lê o do mapa, com os nomes de verdade. */
  const comoElasLeem = (prop: Prop): Prop =>
    prop.colheita === undefined ? prop : { ...prop, colheita: { ...prop.colheita, itens: prop.colheita.itens.map((linha) => ({ ...linha, item: itemParaElas(linha.item) })) } }

  const chaveDe = (playerId: string): string => normalizeName(players.get(playerId)?.name ?? '')

  /** A lista nova para quem mais está com este objeto aberto e ainda encostada nele. */
  function paraAsOutras(playerId: string, propId: string, dia: number, depois: HostWorld): Outbound[] {
    return [...naTela].flatMap(([outra, aberto]) => {
      const clientId = players.get(outra)?.clientId ?? null
      if (outra === playerId || aberto !== propId) return []
      const nela = clientId === null ? 'longe' : noObjeto(outra, propId, depois)
      const vista = typeof nela === 'string' ? null : vistaDaColheita(comoElasLeem(nela.prop), chaveDe(outra), dia)
      if (clientId === null || vista === null) {
        naTela.delete(outra)
        return []
      }
      return [{ clientId, msg: { type: 'colheita.vista', propId, vista } }]
    })
  }

  return (clientId, msg, world) => {
    const playerId = byClient.get(clientId)
    if (playerId === undefined) return reply(clientId, { type: 'error', reason: 'not_joined' })
    // Fora do jogo (mesa, removido) morre calado: não há tela para o aviso.
    if (statusOf(playerId) !== 'playing') return { outbound: [] }
    const { propId } = msg
    const recusa = (motivo: RecusaNaColheita, recusada: ComFichaRecusada = {}): HostResult => {
      naTela.delete(playerId)
      return reply(clientId, { type: 'colheita.recusado', propId, motivo, ...recusada })
    }
    const achado = noObjeto(playerId, propId, world)
    if (typeof achado === 'string') return recusa(achado)
    const { scene, prop, token } = achado
    const dia = diaDoMapa() ?? PRIMEIRO_DIA
    const chave = chaveDe(playerId)
    const vista = vistaDaColheita(comoElasLeem(prop), chave, dia)
    if (vista === null) return recusa('indisponivel')
    naTela.set(playerId, propId)
    const nome = players.get(playerId)?.name ?? ''
    const pronta = msg.type === 'colheita.abrir' ? 'acabou' : colher({ prop: comoElasLeem(prop), de: { chave, nome }, dia, mochila: carriedItemsOf(token), linha: msg.linha, sorteio: Math.random, novoId: () => `item_${randomId()}` })
    // Abriu, ou outra levou antes: a lista como está, que também diz quando volta a dar.
    if (typeof pronta === 'string') return reply(clientId, { type: 'colheita.vista', propId, vista })
    const { mochila, colhido, levou, sobrou } = pronta
    const mapaDepois = colhido === undefined ? scene.map : mapaComColhido(scene.map, colhido)
    const comOMapaNovo = (cena: HostScene): HostScene => (cena === scene ? { ...cena, map: mapaDepois } : cena)
    const depois: HostWorld = { ...world, open: comOMapaNovo(world.open), background: world.background.map(comOMapaNovo) }
    const propDepois = mapaDepois.props.find((p) => p.id === propId) ?? prop
    const minha: Outbound = { clientId, msg: { type: 'colheita.vista', propId, vista: vistaDaColheita(comoElasLeem(propDepois), chave, dia) ?? vista, levou, ...(sobrou ? { sobrou: true } : {}) } }
    return {
      outbound: [minha, ...(colhido === undefined ? [] : paraAsOutras(playerId, propId, dia, depois))],
      applyItems: { ...backgroundSceneId(scene, world), mochilas: [{ tokenId: token.id, mochila }], ...(colhido === undefined ? {} : { colhido }), ...autoriaDosItens(playerId) },
      seNaoGravar: () => recusa('indisponivel', { fichaRecusada: true }).outbound,
      ...(levou.length === 0 ? {} : { colheitaFeita: { chave: `colheita:${propId}:${chave}`, texto: fraseDaColheita(prop, nome, levou) } }),
    }
  }
}
