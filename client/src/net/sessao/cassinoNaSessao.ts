import { carriedItemsOf } from '../../lib/items'
import { pinoDeMinigameDoMapa } from '../../lib/desafios'
import type { MapData } from '../../types/map'
import type { FestaDoCassino, PecaNaHora, SaidaDoCassino } from '../cassinoNoHost'
import type { CassinoMotivoDaRecusa, CassinoPlayerMessage } from '../protocoloDoCassino'
import { fichaNoPino, type FichaNoPino, type PorQueNaoAlcanca } from './fichaNoPino'
import type { ContextoDosMinijogos } from './minijogosNaSessao'
import type { HostScene, HostWorld } from './mundoDaSessao'
import type { HostResult } from './resultadoDaSessao'
import { inAnyRing } from './utilidadesDaSessao'

// O CASSINO NA SESSÃO: quem pede, se alcança a peça e o que muda no mapa. A peça aberta de cada um, a puxada e a conta são do
// `cassinoNoHost`; aqui só se confere o mundo, de novo a cada gesto. Ficha, bolsa, mochila e o prêmio que cresce mudam numa
// gravação só (`applyItems`), a mesma do "Pegar" e do "Dar a...".

/** O resultado do convite do mestre: quantas foram chamadas, ou por que nenhuma. */
export type CassinoConviteResultado = { ok: true; chamadas: number } | { ok: false; motivo: 'pino' | 'ninguem' }

/** A festa no mapa do mestre; `sceneId` só na cena de fundo. */
export type FestaNoMapaDoCassino = FestaDoCassino & { sceneId?: string }

export interface CassinoNaSessao {
  handle(clientId: string, msg: CassinoPlayerMessage, world: HostWorld): HostResult
  /** "Chamar" do painel do mestre: a peça abre como convite na tela de cada uma que está na cena dela. */
  /** Chama todos os que estão jogando na cena da peça; cada um escolhe se entra. */
  convidar(pinId: string, world: HostWorld): HostResult & { convite: CassinoConviteResultado }
  entrou(playerId: string, world: HostWorld): SaidaDoCassino[]
  contasQueMudaram(world: HostWorld): SaidaDoCassino[]
  /** Uma máquina acendeu ou apagou desde a última vez? Então todas as telas saem de novo. */
  verQuemEstaAceso(): Pick<HostResult, 'acesasMudaram'>
}

const temBalcao = (map: MapData): boolean => (map.desafios ?? []).some(({ minigame, lugar }) => minigame.jogo === 'cassino' && minigame.peca === 'balcao' && lugar.tipo !== 'nenhum')

/** O objeto em que a peça está, para acender e festejar no mapa. `null` = posta num ponto solto. */
function objetoDaPeca(map: MapData, pinId: string): string | null {
  const lugar = map.desafios?.find(({ id }) => id === pinId)?.lugar
  return lugar?.tipo === 'objeto' ? lugar.propId : null
}

const pecaNaHora = ({ scene, token, minigame }: FichaNoPino<'cassino'>): PecaNaHora => ({
  minigame, cassino: scene.map.cassino, token, mochila: carriedItemsOf(token), temBalcao: temBalcao(scene.map),
})

export function criarCassinoNaSessao(ctx: ContextoDosMinijogos): CassinoNaSessao {
  const { byClient, players, cassinoNoHost, autoriaDosItens, statusOf, sceneFor, memoryFor, inPausedScene, backgroundSceneId, reply, telaDoJogador, avancarViewEpoch } = ctx
  let acesasAntes = ''

  const verQuemEstaAceso = (): Pick<HostResult, 'acesasMudaram'> => {
    const agora = [...cassinoNoHost.acesos()].sort().join()
    if (agora === acesasAntes) return {}
    acesasAntes = agora
    avancarViewEpoch()
    return { acesasMudaram: true }
  }

  /** Quem tem o objeto na tela e à vista AGORA. Quem joga festeja na própria máquina. */
  const festaParaQuemVe = (festa: FestaDoCassino, deQuem: string, scene: HostScene, world: HostWorld): SaidaDoCassino[] =>
    [...players].flatMap(([playerId, { clientId }]) => {
      if (playerId === deQuem || clientId === null || statusOf(playerId) !== 'playing' || sceneFor(playerId, world)?.map.id !== scene.map.id) return []
      const objeto = telaDoJogador.get(playerId)?.props.find(({ id }) => id === festa.propId)
      if (objeto === undefined || !inAnyRing(memoryFor(playerId, scene.map, world).vision, objeto)) return []
      return [{ clientId, msg: { type: 'cassino.festa' as const, ...festa } }]
    })

  /** Sem conferir a distância: para mostrar a conta e a volta de uma queda. Gastar sempre passa pela conferência inteira. */
  const pecaDe = (world: HostWorld) => (playerId: string, pinId: string, tokenId: string): PecaNaHora | null => {
    const scene: HostScene | null = sceneFor(playerId, world)
    const minigame = scene === null ? undefined : pinoDeMinigameDoMapa(scene.map, pinId)?.minigame
    const token = scene?.map.tokens.find(({ id }) => id === tokenId)
    return scene === null || token === undefined || minigame?.jogo !== 'cassino' ? null : pecaNaHora({ scene, token, minigame })
  }

  /** O "não dá" com o motivo que ela pode entender: a cena em pausa, ou a peça que o mestre tirou. */
  const porQueNao = (motivo: PorQueNaoAlcanca, playerId: string, pinId: string, world: HostWorld): CassinoMotivoDaRecusa => {
    const scene = sceneFor(playerId, world)
    if (motivo !== 'indisponivel' || scene === null) return motivo
    if (inPausedScene(scene)) return 'pausa'
    return pinoDeMinigameDoMapa(scene.map, pinId) === undefined ? 'sumiu' : motivo
  }

  return {
    handle(clientId, msg, world) {
      const playerId = byClient.get(clientId)
      if (playerId === undefined) return reply(clientId, { type: 'error', reason: 'not_joined' })
      if (msg.type === 'cassino.sair') {
        cassinoNoHost.sair(playerId, msg.sessao)
        return { outbound: [], ...verQuemEstaAceso() }
      }
      // Fora do jogo (mesa, removida) morre calado: não há tela para o aviso.
      if (statusOf(playerId) !== 'playing') return { outbound: [] }
      if (msg.type === 'cassino.pedir') {
        const achada = fichaNoPino(ctx, 'cassino', { playerId, pinId: msg.pinId }, world)
        if (typeof achada === 'string') return reply(clientId, { type: 'cassino.recusado', pinId: msg.pinId, motivo: porQueNao(achada, playerId, msg.pinId, world) })
        return { outbound: cassinoNoHost.abrir(playerId, msg.pinId, objetoDaPeca(achada.scene.map, msg.pinId), pecaNaHora(achada), false), ...verQuemEstaAceso() }
      }
      const aberta = cassinoNoHost.abertaDe(playerId, msg.sessao)
      if (aberta === null) return { outbound: [] }
      // A mesma ficha que abriu: a conta e a bolsa não trocam de dona no meio.
      const achada = fichaNoPino(ctx, 'cassino', { playerId, pinId: aberta.pinId, tokenId: aberta.tokenId, deLonge: aberta.chamada }, world)
      if (typeof achada === 'string') return { outbound: cassinoNoHost.recusar(playerId, porQueNao(achada, playerId, aberta.pinId, world)) }
      const { outbound, mudanca, bolsa, mochila, festa, seNaoGravar } = cassinoNoHost.gesto(playerId, msg, pecaNaHora(achada))
      if (mudanca === undefined) return { outbound }
      return {
        outbound: festa === undefined ? outbound : [...outbound, ...festaParaQuemVe(festa, playerId, achada.scene, world)],
        applyItems: {
          ...backgroundSceneId(achada.scene, world),
          mochilas: mochila === undefined ? [] : [{ tokenId: achada.token.id, mochila }],
          ...(bolsa === undefined ? {} : { bolsas: [bolsa] }),
          cassino: mudanca,
          ...autoriaDosItens(playerId),
        },
        ...(seNaoGravar === undefined ? {} : { seNaoGravar }),
        ...(festa === undefined ? {} : { festaDoCassino: { ...festa, ...backgroundSceneId(achada.scene, world) } }),
        ...verQuemEstaAceso(),
      }
    },

    convidar(pinId, world) {
      const outbound: SaidaDoCassino[] = []
      let peca = false
      for (const [playerId, { clientId }] of players) {
        if (statusOf(playerId) !== 'playing' || clientId == null) continue
        const achada = fichaNoPino(ctx, 'cassino', { playerId, pinId, deLonge: true }, world)
        if (typeof achada === 'string') continue
        peca = true
        // Quem já está nesta peça não é chamada de novo: a tela dela não pisca nem perde a puxada.
        if (cassinoNoHost.aoVivo().some((mesa) => mesa.playerId === playerId && mesa.pinId === pinId && mesa.status === 'jogando')) continue
        outbound.push(...cassinoNoHost.abrir(playerId, pinId, objetoDaPeca(achada.scene.map, pinId), pecaNaHora(achada), true))
      }
      return { outbound, ...verQuemEstaAceso(), convite: outbound.length > 0 ? { ok: true, chamadas: outbound.length } : { ok: false, motivo: peca ? 'ninguem' : 'pino' } }
    },

    entrou: (playerId, world) => cassinoNoHost.entrou(playerId, (pinId, tokenId) => pecaDe(world)(playerId, pinId, tokenId)),
    contasQueMudaram: (world) => cassinoNoHost.contasQueMudaram(pecaDe(world)),
    verQuemEstaAceso,
  }
}
