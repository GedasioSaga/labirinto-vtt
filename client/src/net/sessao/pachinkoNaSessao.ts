import { carriedItemsOf, mochilaComItemDoAcervo } from '../../lib/items'
import { pinoDeMinigameDoMapa } from '../../lib/desafios'
import { cassinoComConta, contaComPachinko, contaDaFicha, quintosDaConta } from '../../regras/cassino/fichas'
import type { MinigameCassino } from '../../minigames/cassino/tipos'
import type { Token } from '../../types/map'
import type { CassinoDaCena } from '../../types/mapa/cassino'
import { contaNaTela, type CassinoAoVivo, type SaidaDoCassino } from '../cassinoNoHost'
import type { GravacaoDoPachinko, SaidaDoPachinko } from '../pachinkoNoHost'
import type { CassinoMotivoDaRecusa } from '../protocoloDoCassino'
import type { PachinkoAndarMessage, PachinkoPlayerMessage } from '../protocoloDoPachinko'
import { fichaNoPino } from './fichaNoPino'
import type { ContextoDosMinijogos } from './minijogosNaSessao'
import { allScenes, toWorld, type HostMapSource, type HostScene, type HostWorld } from './mundoDaSessao'
import type { HostResult } from './resultadoDaSessao'
import type { PeloCassino } from './rodadaNaSessao'
import type { AppliedItems } from './tiposDosPedidos'

// O PACHINKO NA SESSÃO: quem pode lançar a bola e o que muda no mapa. As bolas, os números e a conta de cada máquina são do
// `pachinkoNoHost`. Cada bola não pode custar o recorte inteiro da tela dela (`fichaNoPino`): ele se refaz ao começar e a cada dez
// trechos, e entre uma vez e outra se olha só a cena, a pausa, a batalha e o que está na última tela dela. Quem grava é o relógio da
// ponte: ficha, festa guardada e prêmio do Acervo numa gravação só.

/** O que a ponte chama: o relógio só corre com conta por gravar. */
export interface SessaoDoPachinko {
  /** Em quanto tempo há o que fazer no pachinko. `null` = nada corre. */
  esperaDoPachinko(): number | null
  /** Um passo: grava a conta de UMA máquina, e manda o que mudou. */
  passoDoPachinko(source: HostMapSource): HostResult
}

export interface PachinkoNaSessao {
  handle(clientId: string, msg: PachinkoPlayerMessage, world: HostWorld): HostResult
  /** A foto nova de cada máquina, depois de ler o mapa, e o aviso a quem está numa que o mestre apagou. */
  mesasQueMudaram(world: HostWorld): (SaidaDoPachinko | SaidaDoCassino)[]
  aoVivo(mesas: readonly CassinoAoVivo[]): CassinoAoVivo[]
  metodos: SessaoDoPachinko
}

export function criarPachinkoNaSessao(ctx: ContextoDosMinijogos, { daMesaDeAntes, festaParaQuemVe }: PeloCassino): PachinkoNaSessao {
  const { byClient, statusOf, sceneFor, telaDoJogador, cassinoNoHost, bingoNoHost, pachinkoNoHost, autoriaDosItens, backgroundSceneId, reply, randomId } = ctx

  const pecaDaCena = (scene: HostScene | null | undefined, pinId: string): MinigameCassino | null => {
    const minigame = scene == null ? undefined : pinoDeMinigameDoMapa(scene.map, pinId)?.minigame
    return minigame?.jogo === 'cassino' && minigame.peca === 'pachinko' ? minigame : null
  }

  /** As fichas, os números da ficha do mestre e a aposta mínima podem ter mudado desde a última bola, e a máquina pode não estar mais lá. */
  const lerOMapa = (world: HostWorld): void => {
    for (const lugar of cassinoNoHost.naRodada('pachinko')) {
      const scene = allScenes(world).find(({ map }) => map.id === lugar.mapId)
      if (scene === undefined) continue
      const minigame = pecaDaCena(scene, lugar.pinId)
      const token = scene.map.tokens.find(({ id }) => id === lugar.tokenId)
      if (minigame === null) pachinkoNoHost.semPeca(lugar)
      else if (token !== undefined) pachinkoNoHost.acertar(lugar, { minigame, cassino: scene.map.cassino, token })
    }
  }

  const apagada = (playerId: string, world: HostWorld): boolean => {
    const lugar = cassinoNoHost.naRodada('pachinko').find((um) => um.playerId === playerId)
    const scene = allScenes(world).find(({ map }) => map.id === lugar?.mapId)
    return lugar !== undefined && scene !== undefined && pecaDaCena(scene, lugar.pinId) === null
  }

  /** As sessões que já sabem que a máquina delas saiu do mapa. */
  let jaSabem: ReadonlySet<string> = new Set()
  /** A máquina parada não pede nada, e sem este aviso a tela dela seguia com a manopla acesa. Uma vez por sessão; quem caiu ouve quando voltar. */
  const avisarQueSumiu = (world: HostWorld): SaidaDoCassino[] => {
    const semPeca = cassinoNoHost.naRodada('pachinko').filter(({ playerId, conectada }) => conectada && apagada(playerId, world))
    const novas = semPeca.filter(({ sessao }) => !jaSabem.has(sessao))
    jaSabem = new Set(semPeca.map(({ sessao }) => sessao))
    return novas.flatMap(({ playerId }) => cassinoNoHost.recusar(playerId, 'sumiu'))
  }

  const mesasQueMudaram: PachinkoNaSessao['mesasQueMudaram'] = (world) => {
    lerOMapa(world)
    return [...pachinkoNoHost.fotosQueMudaram(), ...avisarQueSumiu(world)]
  }

  /** As fichas deste personagem já correm noutro lugar: no bingo, ou na máquina de quem joga com ele em outra tela. */
  const presaEmOutra = (scene: HostScene, token: Token, playerId: string): boolean => {
    const { de } = contaDaFicha(scene.map.cassino, token)
    const aqui = pachinkoNoHost.presaEm(de)
    return bingoNoHost.presaEm(de) !== null || (aqui !== null && aqui.playerId !== playerId)
  }

  /** Por que ela não pode lançar agora; `null` = pode. A bola que já saiu cai de qualquer jeito. */
  const porQueNaoLanca = (playerId: string, aberta: { pinId: string; tokenId: string; chamada: boolean }, world: HostWorld): CassinoMotivoDaRecusa | null => {
    const { pinId, tokenId, chamada } = aberta
    if (pachinkoNoHost.faltaConferir(playerId)) {
      const achada = fichaNoPino(ctx, 'cassino', { playerId, pinId, tokenId, deLonge: chamada }, world)
      if (typeof achada === 'string') return achada
      if (achada.minigame.peca !== 'pachinko') return 'sumiu'
      if (presaEmOutra(achada.scene, achada.token, playerId)) return 'rodada'
      pachinkoNoHost.conferida(playerId)
      return null
    }
    const scene = sceneFor(playerId, world)
    const token = scene?.map.tokens.find(({ id }) => id === tokenId)
    if (scene === null || token === undefined || pecaDaCena(scene, pinId) === null || (!chamada && telaDoJogador.get(playerId)?.pins.some(({ id }) => id === pinId) !== true)) return 'sumiu'
    if (ctx.inPausedScene(scene)) return 'pausa'
    if (ctx.emBatalha(scene)) return 'batalha'
    return presaEmOutra(scene, token, playerId) ? 'rodada' : null
  }

  const andar = (clientId: string, playerId: string, msg: PachinkoAndarMessage, aberta: { pinId: string; tokenId: string; chamada: boolean; convidada: boolean }, world: HostWorld): HostResult => {
    const recusar = (motivo: CassinoMotivoDaRecusa): HostResult => reply(clientId, { type: 'cassino.recusado', pinId: msg.pinId, motivo })
    // Só o aceite do convite (`cassino.voltar`) põe a máquina para andar: a festa guardada não corre atrás da pergunta.
    if (aberta.convidada) return recusar('indisponivel')
    // Sem bola pedida, só a festa quer saber se ela pode lançar: ela não gasta o portão de quem não pode.
    const motivo = msg.forca === null && !pachinkoNoHost.naFesta(playerId) ? null : porQueNaoLanca(playerId, aberta, world)
    // A foto vai antes do trecho: ele só faz sentido por cima da mesa certa.
    const fotos = mesasQueMudaram(world)
    // Apagada, a foto já é a da mesa parada: com bola ou sem bola, nada mais anda aqui.
    if (apagada(playerId, world)) return { outbound: fotos.some(({ msg: { type } }) => type === 'cassino.recusado') ? fotos : [...fotos, ...recusar('sumiu').outbound] }
    const trecho = pachinkoNoHost.andar(playerId, msg, motivo)
    if (typeof trecho === 'string') return { outbound: [...fotos, ...recusar(trecho).outbound] }
    return { outbound: [...fotos, ...trecho, ...pachinkoNoHost.fotosQueMudaram()] }
  }

  const gravar = (gravacao: GravacaoDoPachinko, world: HostWorld): HostResult => {
    const { mapId, pinId, propId, playerId, tokenId, modo, soma, festa: guardada, item, tamanho } = gravacao
    const scene = allScenes(world).find(({ map }) => map.id === mapId)
    if (scene === undefined) {
      pachinkoNoHost.perdeu(gravacao)
      return { outbound: [] }
    }
    const minigame = pecaDaCena(scene, pinId)
    const token = scene.map.tokens.find(({ id }) => id === tokenId)
    const antes = scene.map.cassino
    // O livro é o do modo em que a bola saiu, mesmo que o mestre já tenha trocado.
    const livro: CassinoDaCena = { ...antes, modo: modo === 'moedas' ? 'moedas' : undefined }
    const conta = livro.contas?.find(({ de }) => de === gravacao.conta.de) ?? gravacao.conta
    const quintos = Math.max(0, quintosDaConta(livro, conta) + soma)
    const nova = contaComPachinko(livro, conta, quintos, guardada)
    const doAcervo = !item || minigame?.premioItemId === undefined ? null : ctx.premioDoCassino(minigame.premioItemId)
    const recebeu = doAcervo === null || token === undefined ? null : mochilaComItemDoAcervo(carriedItemsOf(token), doAcervo, 1, randomId())
    const naTela = token === undefined ? null : contaNaTela({ cassino: cassinoComConta(antes, nova), token })

    const { outbound, desfazer } = pachinkoNoHost.gravou(gravacao, quintos, naTela, recebeu !== null)
    const aindaAqui = cassinoNoHost.naRodada('pachinko').some((lugar) => lugar.playerId === playerId && lugar.pinId === pinId && lugar.mapId === mapId)
    const desassentar = naTela === null || !aindaAqui ? () => undefined : cassinoNoHost.assentar(playerId, { conta: naTela, tamanho, ms: 0 })
    const { festa } = minigame === null ? { festa: undefined } : cassinoNoHost.festaDaPeca(propId, minigame, tamanho, 0)
    const applyItems: AppliedItems = {
      ...backgroundSceneId(scene, world),
      mochilas: recebeu === null ? [] : [{ tokenId, mochila: recebeu.mochila }],
      cassino: { contas: [nova] },
      ...autoriaDosItens(playerId),
    }
    return {
      outbound: [...outbound, ...(festa === undefined ? [] : festaParaQuemVe(festa, new Set([playerId]), scene, world))],
      applyItems,
      ...(festa === undefined ? {} : { festaDoCassino: { ...festa, ...backgroundSceneId(scene, world) } }),
      seNaoGravar: () => {
        desassentar()
        desfazer()
        return []
      },
    }
  }

  return {
    handle(clientId, msg, world) {
      const playerId = byClient.get(clientId)
      if (playerId === undefined) return reply(clientId, { type: 'error', reason: 'not_joined' })
      if (statusOf(playerId) !== 'playing') return reply(clientId, { type: 'cassino.recusado', pinId: msg.pinId, motivo: 'indisponivel' })
      const aberta = cassinoNoHost.abertaDe(playerId, msg.sessao)
      if (aberta === null) {
        // O mestre reabriu a mesa: a máquina volta com as fichas e a festa que o mapa guardou, sem as bolas que caíam.
        const reaberta = daMesaDeAntes(clientId, playerId, { ...msg, vez: 0 }, world)
        return { ...reaberta, outbound: [...reaberta.outbound, ...mesasQueMudaram(world)] }
      }
      if (msg.type === 'pachinko.andar') return andar(clientId, playerId, msg, aberta, world)
      pachinkoNoHost.ver(playerId, msg.sessao)
      return { outbound: mesasQueMudaram(world) }
    },

    mesasQueMudaram,

    aoVivo: (mesas) =>
      mesas.map((mesa) => {
        const pachinko = pachinkoNoHost.aoVivo(mesa)
        return pachinko === null ? mesa : { ...mesa, pachinko }
      }),

    metodos: {
      esperaDoPachinko: () => pachinkoNoHost.espera(),
      passoDoPachinko(source) {
        const world = toWorld(source)
        lerOMapa(world)
        const gravacao = pachinkoNoHost.porGravar()
        return gravacao === null ? { outbound: pachinkoNoHost.fotosQueMudaram() } : gravar(gravacao, world)
      },
    },
  }
}
