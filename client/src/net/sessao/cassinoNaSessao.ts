import { carriedItemsOf } from '../../lib/items'
import { pinoDeMinigameDoMapa } from '../../lib/desafios'
import { contaDaFicha } from '../../regras/cassino/fichas'
import type { MapData } from '../../types/map'
import type { SaidaDoBingo } from '../bingoNoHost'
import { contaNaTela, type CassinoAoVivo, type FestaDoCassino, type PecaAberta, type PecaNaHora, type SaidaDoCassino } from '../cassinoNoHost'
import type { SaidaDoKeno } from '../kenoNoHost'
import type { CassinoMotivoDaRecusa, CassinoPlayerMessage, CassinoVoltarMessage } from '../protocoloDoCassino'
import type { BingoPlayerMessage } from '../protocoloDoBingo'
import type { KenoPlayerMessage } from '../protocoloDoKeno'
import type { SaidaDoPachinko } from '../pachinkoNoHost'
import type { PachinkoPlayerMessage } from '../protocoloDoPachinko'
import { criarBingoNaSessao } from './bingoNaSessao'
import { fichaNoPino, type FichaNoPino } from './fichaNoPino'
import { criarKenoNaSessao } from './kenoNaSessao'
import type { ContextoDosMinijogos } from './minijogosNaSessao'
import type { HostScene, HostWorld } from './mundoDaSessao'
import { criarPachinkoNaSessao } from './pachinkoNaSessao'
import type { HostResult } from './resultadoDaSessao'
import type { SessaoDasRodadas } from './rodadaNaSessao'
import { inAnyRing } from './utilidadesDaSessao'

// O CASSINO NA SESSÃO: quem pede, se alcança a peça e o que muda no mapa. A peça aberta de cada um, a puxada e a conta são do
// `cassinoNoHost`; aqui só se confere o mundo, de novo a cada gesto. Ficha, bolsa, mochila e o prêmio que cresce mudam numa
// gravação só (`applyItems`), a mesma do "Pegar" e do "Dar a...".

/** O resultado do convite do mestre: quantas foram chamadas, ou por que nenhuma. */
export type CassinoConviteResultado = { ok: true; chamadas: number } | { ok: false; motivo: 'pino' | 'ninguem' }

/** A festa no mapa do mestre; `sceneId` só na cena de fundo. */
export type FestaNoMapaDoCassino = FestaDoCassino & { sceneId?: string }

/** O que sai para ela sem ela pedir: a peça, a conta, a rodada do keno e do bingo e a mesa do pachinko. */
type SaidaDaPeca = SaidaDoCassino | SaidaDoKeno | SaidaDoBingo | SaidaDoPachinko

export interface CassinoNaSessao {
  handle(clientId: string, msg: CassinoPlayerMessage, world: HostWorld): HostResult
  /** A cartela do painel de keno (`kenoNaSessao.ts`). */
  handleKeno(clientId: string, msg: KenoPlayerMessage, world: HostWorld): HostResult
  /** As cartelas e o grito do globo de bingo (`bingoNaSessao.ts`). */
  handleBingo(clientId: string, msg: BingoPlayerMessage, world: HostWorld): HostResult
  /** A bola e a foto da máquina de pachinko (`pachinkoNaSessao.ts`). */
  handlePachinko(clientId: string, msg: PachinkoPlayerMessage, world: HostWorld): HostResult
  /** O relógio das rodadas e do pachinko, que mora na ponte, e os botões do mestre no bingo. */
  metodosDasRodadas: SessaoDasRodadas
  /** Quem está em cada peça, com a cartela e as bolas do keno, a mesa do bingo e o placar do pachinko: só do mestre. */
  aoVivo(): CassinoAoVivo[]
  /** "Chamar" do painel do mestre: a peça abre como convite na tela de cada uma que está na cena dela. */
  /** Chama todos os que estão jogando na cena da peça; cada um escolhe se entra. */
  convidar(pinId: string, world: HostWorld): HostResult & { convite: CassinoConviteResultado }
  entrou(playerId: string, world: HostWorld): SaidaDaPeca[]
  contasQueMudaram(world: HostWorld): SaidaDaPeca[]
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
  mapId: scene.map.id, minigame, cassino: scene.map.cassino, token, mochila: carriedItemsOf(token), temBalcao: temBalcao(scene.map),
})

export function criarCassinoNaSessao(ctx: ContextoDosMinijogos): CassinoNaSessao {
  const { byClient, players, cassinoNoHost, kenoNoHost, bingoNoHost, pachinkoNoHost, autoriaDosItens, ownership, statusOf, sceneFor, memoryFor, backgroundSceneId, reply, telaDoJogador, avancarViewEpoch } = ctx
  let acesasAntes = ''

  const verQuemEstaAceso = (): Pick<HostResult, 'acesasMudaram'> => {
    const agora = [...cassinoNoHost.acesos()].sort().join()
    if (agora === acesasAntes) return {}
    acesasAntes = agora
    avancarViewEpoch()
    return { acesasMudaram: true }
  }

  /** Quem tem o objeto na tela e à vista AGORA. Quem joga festeja na própria máquina. */
  const festaParaQuemVe = (festa: FestaDoCassino, quemJoga: ReadonlySet<string>, scene: HostScene, world: HostWorld): SaidaDoCassino[] =>
    [...players].flatMap(([playerId, { clientId }]) => {
      if (quemJoga.has(playerId) || clientId === null || statusOf(playerId) !== 'playing' || sceneFor(playerId, world)?.map.id !== scene.map.id) return []
      const objeto = telaDoJogador.get(playerId)?.props.find(({ id }) => id === festa.propId)
      if (objeto === undefined || !inAnyRing(memoryFor(playerId, scene.map, world).vision, objeto)) return []
      return [{ clientId, msg: { type: 'cassino.festa' as const, ...festa } }]
    })

  /**
   * Sem conferir a distância: para mostrar a conta e a volta de uma queda. Gastar sempre passa pela conferência inteira. A peça
   * tem de estar na última tela dela: escondida, o que o mestre prepara ali não sai. Quem ele chamou joga até sem vê-la no mapa.
   */
  const pecaDe = (world: HostWorld) => ({ playerId, pinId, tokenId, chamada }: PecaAberta): PecaNaHora | null => {
    if (!chamada && telaDoJogador.get(playerId)?.pins.some(({ id }) => id === pinId) !== true) return null
    const scene: HostScene | null = sceneFor(playerId, world)
    const minigame = scene === null ? undefined : pinoDeMinigameDoMapa(scene.map, pinId)?.minigame
    const token = scene?.map.tokens.find(({ id }) => id === tokenId)
    return scene === null || token === undefined || minigame?.jogo !== 'cassino' ? null : pecaNaHora({ scene, token, minigame })
  }

  /**
   * O mestre fechou o programa e reabriu a mesa com ela aqui: a mesma peça e a mesma ficha, com o que o mapa diz agora. De longe,
   * na pausa ou na batalha a peça volta igual (a distância só impede de gastar) e o motivo vai atrás. A peça que não pode voltar
   * responde com as fichas que ela tem: a tela dela pode ser de antes do último Salvar.
   */
  const daMesaDeAntes = (clientId: string, playerId: string, msg: Pick<CassinoVoltarMessage, 'sessao' | 'vez' | 'pinId' | 'tokenId'>, world: HostWorld): HostResult => {
    const { pinId, tokenId } = msg
    const achada = fichaNoPino(ctx, 'cassino', { playerId, pinId, tokenId }, world)
    const motivo = typeof achada === 'string' ? achada : null
    const recusa = motivo === null ? null : { type: 'cassino.recusado' as const, pinId, motivo, reaberta: true as const }
    const ehDela = (ownership[playerId] ?? []).includes(tokenId)
    const peca = typeof achada !== 'string' ? pecaNaHora(achada) : ehDela ? pecaDe(world)({ playerId, pinId, tokenId, chamada: false }) : null
    const map = sceneFor(playerId, world)?.map
    if (peca !== null && map !== undefined) {
      const outbound = cassinoNoHost.reabrir(playerId, msg, objetoDaPeca(map, pinId), peca)
      return { outbound: recusa === null ? outbound : [...outbound, { clientId, msg: recusa }], ...verQuemEstaAceso() }
    }
    const token = ehDela ? map?.tokens.find(({ id }) => id === tokenId) : undefined
    const conta = token === undefined || map?.cassino === undefined ? {} : { conta: contaNaTela({ cassino: map.cassino, token }) }
    return recusa === null ? { outbound: [] } : reply(clientId, { ...recusa, ...conta })
  }

  const keno = criarKenoNaSessao(ctx, { daMesaDeAntes, festaParaQuemVe, verQuemEstaAceso })
  const bingo = criarBingoNaSessao(ctx, { daMesaDeAntes, festaParaQuemVe, verQuemEstaAceso })
  const pachinko = criarPachinkoNaSessao(ctx, { daMesaDeAntes, festaParaQuemVe, verQuemEstaAceso })
  /** Sentar, levantar, trocar de peça e voltar mexem na mesa do keno, na do bingo e na do pachinko: quem está nela ouve atrás da resposta. */
  const mesasQueMudaram = (world: HostWorld) => [...keno.mesasQueMudaram(), ...bingo.mesasQueMudaram(world), ...pachinko.mesasQueMudaram(world)]
  const comAsMesas = (result: HostResult, world: HostWorld): HostResult =>
    // Com ficha a gravar o recado das mesas espera: o mapa ainda pode recusar, e o que sai junto se perderia.
    result.applyItems === undefined ? { ...result, outbound: [...result.outbound, ...mesasQueMudaram(world)] } : result

  /** Onde as fichas deste personagem estão presas. O bingo só cobra no fim da rodada, e o pachinko grava depois da bola: até lá ele não gasta em mais nada. */
  const presaEm = ({ scene, token }: FichaNoPino<'cassino'>) => {
    const { de } = contaDaFicha(scene.map.cassino, token)
    return bingoNoHost.presaEm(de) ?? pachinkoNoHost.presaEm(de)
  }
  const presaEmOutra = (achada: FichaNoPino<'cassino'>, pinId: string): boolean => {
    const presa = presaEm(achada)
    return presa !== null && (presa.pinId !== pinId || presa.mapId !== achada.scene.map.id)
  }

  const aoPedido: CassinoNaSessao['handle'] = (clientId, msg, world) => {
    const playerId = byClient.get(clientId)
    if (playerId === undefined) return reply(clientId, { type: 'error', reason: 'not_joined' })
    if (msg.type === 'cassino.sair') {
      cassinoNoHost.sair(playerId, msg.sessao)
      return { outbound: [], ...verQuemEstaAceso() }
    }
    const recusar = (motivo: CassinoMotivoDaRecusa): HostResult => reply(clientId, { type: 'cassino.recusado', pinId: msg.pinId, motivo })
    if (statusOf(playerId) !== 'playing') return recusar('indisponivel')
    if (msg.type === 'cassino.pedir') {
      const achada = fichaNoPino(ctx, 'cassino', { playerId, pinId: msg.pinId }, world)
      if (typeof achada === 'string') return recusar(achada)
      if (presaEmOutra(achada, msg.pinId)) return recusar('rodada')
      return { outbound: cassinoNoHost.abrir(playerId, msg.pinId, objetoDaPeca(achada.scene.map, msg.pinId), pecaNaHora(achada), false), ...verQuemEstaAceso() }
    }
    const aberta = cassinoNoHost.abertaDe(playerId, msg.sessao)
    if (aberta === null) return daMesaDeAntes(clientId, playerId, msg, world)
    // Ela aceitou o convite, ou foi só a rede que caiu (a peça já saiu para ela em `entrou`): nos dois casos está na peça.
    if (msg.type === 'cassino.voltar') {
      cassinoNoHost.aprontar(playerId)
      return { outbound: [], ...verQuemEstaAceso() }
    }
    // A mesma ficha que abriu: a conta e a bolsa não trocam de dona no meio.
    const achada = fichaNoPino(ctx, 'cassino', { playerId, pinId: aberta.pinId, tokenId: aberta.tokenId, deLonge: aberta.chamada }, world)
    if (typeof achada === 'string') return { outbound: cassinoNoHost.recusar(playerId, achada) }
    if (presaEm(achada) !== null) return { outbound: cassinoNoHost.recusar(playerId, 'rodada') }
    const { outbound, mudanca, bolsa, mochila, festa, seNaoGravar } = cassinoNoHost.gesto(playerId, msg, pecaNaHora(achada))
    if (mudanca === undefined) return { outbound }
    return {
      outbound: festa === undefined ? outbound : [...outbound, ...festaParaQuemVe(festa, new Set([playerId]), achada.scene, world)],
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
  }

  return {
    handle: (clientId, msg, world) => comAsMesas(aoPedido(clientId, msg, world), world),
    handleKeno: keno.handle,
    handleBingo: bingo.handle,
    handlePachinko: pachinko.handle,
    metodosDasRodadas: { ...keno.metodos, ...bingo.metodos, ...pachinko.metodos },
    aoVivo: () =>
      pachinko.aoVivo(bingo.aoVivo(
        cassinoNoHost.aoVivo().map((mesa) => {
          const naRodada = kenoNoHost.aoVivo(mesa)
          return naRodada === null ? mesa : { ...mesa, keno: naRodada }
        }),
      )),

    convidar(pinId, world) {
      const outbound: SaidaDoCassino[] = []
      let peca = false
      for (const [playerId, { clientId }] of players) {
        if (statusOf(playerId) !== 'playing' || clientId == null) continue
        const achada = fichaNoPino(ctx, 'cassino', { playerId, pinId, deLonge: true }, world)
        if (typeof achada === 'string' || presaEmOutra(achada, pinId)) continue
        peca = true
        // Quem já está nesta peça não é chamada de novo: a tela dela não pisca nem perde a puxada.
        if (cassinoNoHost.aoVivo().some((mesa) => mesa.playerId === playerId && mesa.mapId === achada.scene.map.id && mesa.pinId === pinId && mesa.status === 'jogando')) continue
        outbound.push(...cassinoNoHost.abrir(playerId, pinId, objetoDaPeca(achada.scene.map, pinId), pecaNaHora(achada), true))
      }
      return { outbound: [...outbound, ...mesasQueMudaram(world)], ...verQuemEstaAceso(), convite: outbound.length > 0 ? { ok: true, chamadas: outbound.length } : { ok: false, motivo: peca ? 'ninguem' : 'pino' } }
    },

    entrou: (playerId, world) => [...cassinoNoHost.entrou(playerId, pecaDe(world)), ...mesasQueMudaram(world)],
    contasQueMudaram: (world) => [...cassinoNoHost.contasQueMudaram(pecaDe(world)), ...mesasQueMudaram(world)],
    verQuemEstaAceso,
  }
}
