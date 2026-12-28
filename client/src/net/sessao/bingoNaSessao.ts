import { carriedItemsOf, mochilaComItemDoAcervo } from '../../lib/items'
import { pinoDeMinigameDoMapa } from '../../lib/desafios'
import type { MinigameCassino } from '../../minigames/cassino/tipos'
import type { PremioDoBingo } from '../../regras/cassino/bingo/cartela'
import { MESTRE_NO_BINGO } from '../../regras/cassino/bingo/casa'
import { festaDoBingo, quantoGanhou } from '../../regras/cassino/bingo/festa'
import { escolhasDoBingo } from '../../regras/cassino/bingo/opcoes'
import { cassinoComConta, contaComSaldo, contaDaFicha, modoDasFichas, saldoDaConta } from '../../regras/cassino/fichas'
import type { TamanhoDaFesta } from '../../regras/cassino/maquinas'
import type { CarriedItem, MapData, Token } from '../../types/map'
import type { CassinoDaCena } from '../../types/mapa/cassino'
import type { BingoAoVivo, CartelasDeAlguem, LugarDaMesa, RegrasDaMesa, SaidaDoBingo, ServicoDoBingo } from '../bingoNoHost'
import { contaNaTela, type CassinoAoVivo } from '../cassinoNoHost'
import type { BingoPlayerMessage } from '../protocoloDoBingo'
import type { CassinoMotivoDaRecusa, ContaNaTela } from '../protocoloDoCassino'
import { fichaNoPino, type FichaNoPino } from './fichaNoPino'
import type { ContextoDosMinijogos } from './minijogosNaSessao'
import { allScenes, toWorld, type HostMapSource, type HostScene, type HostWorld } from './mundoDaSessao'
import type { HostResult } from './resultadoDaSessao'
import { aMaiorFesta, conferirCartelas, type PeloCassino } from './rodadaNaSessao'
import type { AppliedItems } from './tiposDosPedidos'

// O BINGO NA SESSÃO: as cartelas que chegam, o grito, os botões do mestre e o dinheiro. A rodada é do `bingoNoHost`; aqui se lê
// o mapa a cada passo (as regras da peça, a pausa, a batalha), se confere quem pode pagar quando a venda fecha, e no fim se
// grava a rodada inteira de uma vez: o que cada uma pagou, a linha, o bingo e o prêmio do Acervo. O mapa que não aceita desfaz
// tudo. Quem paga é sempre o relógio: grito e botão só mudam a rodada.

/** O que o mestre faz no globo. A rodada diz de qual delas é a cartela e o grito dele. */
export type ComandoNoBingo =
  | { tipo: 'jogar' }
  | { tipo: 'sair' }
  | { tipo: 'cantar' }
  | { tipo: 'comecar' }
  | { tipo: 'encerrar' }
  | { tipo: 'cartelas'; rodada: string; quantas: number; sorte: number; preco: number }
  | { tipo: 'gritar'; rodada: string; premio: PremioDoBingo }

export interface SessaoDoBingo {
  /** Em quanto tempo há o que fazer no bingo. `null` = nada corre. */
  esperaDoBingo(): number | null
  /** Um passo: canta UMA bola, fecha a venda ou paga a rodada, e manda o que mudou. */
  passoDoBingo(source: HostMapSource): HostResult
  /** Os botões do mestre no globo `pinId`. Quem não pode agora não faz nada: a foto da mesa diz o que há. */
  comandoNoBingo(pinId: string, comando: ComandoNoBingo, source: HostMapSource): HostResult
}

export interface BingoNaSessao {
  handle(clientId: string, msg: BingoPlayerMessage, world: HostWorld): HostResult
  /** A foto nova de cada mesa, depois de ler o mapa. */
  mesasQueMudaram(world: HostWorld): SaidaDoBingo[]
  /** O assento do mestre e a rodada que corre sem ninguém sentado: linhas a mais no painel dele. */
  aoVivo(deQuemJoga: readonly CassinoAoVivo[]): CassinoAoVivo[]
  metodos: SessaoDoBingo
}

const regrasDaPeca = ({ bingo, apostaMinima, nivel }: MinigameCassino): RegrasDaMesa => ({ ...escolhasDoBingo(bingo), preco: apostaMinima, nivel })

const bingoDoMapa = (map: MapData, pinId: string): MinigameCassino | null => {
  const minigame = pinoDeMinigameDoMapa(map, pinId)?.minigame
  return minigame?.jogo === 'cassino' && minigame.peca === 'bingo' ? minigame : null
}

export function criarBingoNaSessao(ctx: ContextoDosMinijogos, { daMesaDeAntes, festaParaQuemVe, verQuemEstaAceso }: PeloCassino): BingoNaSessao {
  const { byClient, statusOf, cassinoNoHost, bingoNoHost, pachinkoNoHost, autoriaDosItens, backgroundSceneId, reply, randomId } = ctx

  const cenaDa = ({ mapId, pinId }: LugarDaMesa, world: HostWorld): { scene: HostScene; minigame: MinigameCassino } | null => {
    const scene = allScenes(world).find(({ map }) => map.id === mapId)
    const minigame = scene === undefined ? null : bingoDoMapa(scene.map, pinId)
    return scene === undefined || minigame === null ? null : { scene, minigame }
  }

  /** O que o mapa diz agora: as regras de cada globo, a pausa que segura a bola, e o que acaba com a rodada. */
  const lerOMapa = (world: HostWorld): void => {
    const mestre = bingoNoHost.mestre()
    if (mestre !== null && cenaDa(mestre, world) === null) bingoNoHost.levantarOMestre()
    for (const lugar of [...cassinoNoHost.naRodada('bingo'), ...(mestre === null ? [] : [mestre])]) {
      const achada = cenaDa(lugar, world)
      if (achada !== null) bingoNoHost.regras(lugar, regrasDaPeca(achada.minigame))
    }
    for (const lugar of bingoNoHost.correndo()) {
      const achada = cenaDa(lugar, world)
      if (achada === null || ctx.emBatalha(achada.scene)) bingoNoHost.encerrar(lugar)
      else bingoNoHost.segurar(lugar, ctx.inPausedScene(achada.scene))
    }
  }

  const mesasQueMudaram = (world: HostWorld): SaidaDoBingo[] => {
    lerOMapa(world)
    return bingoNoHost.mesasQueMudaram()
  }

  /** A mesma ficha que abriu o globo, encostada agora numa peça que ainda é um bingo. */
  const noGlobo = (playerId: string, aberta: { pinId: string; tokenId: string; chamada: boolean }, world: HostWorld): FichaNoPino<'cassino'> | CassinoMotivoDaRecusa => {
    const achada = fichaNoPino(ctx, 'cassino', { playerId, pinId: aberta.pinId, tokenId: aberta.tokenId, deLonge: aberta.chamada }, world)
    return typeof achada !== 'string' && achada.minigame.peca !== 'bingo' ? 'sumiu' : achada
  }

  const custo = ({ cartelas, preco }: Pick<CartelasDeAlguem, 'cartelas' | 'preco'>, { bingo }: MinigameCassino): number => (bingo?.deGraca === true ? 0 : cartelas * preco)
  const porQueNaoVale = (pedido: Pick<CartelasDeAlguem, 'cartelas' | 'preco'>, minigame: MinigameCassino, cassino: CassinoDaCena | undefined, token: Token): CassinoMotivoDaRecusa | null => {
    const custou = custo(pedido, minigame)
    if (custou === 0) return null
    if (pedido.preco !== minigame.apostaMinima) return 'aposta'
    const conta = contaDaFicha(cassino, token)
    // O mesmo personagem já está noutra rodada, ou no pachinko: as fichas dele estão presas lá.
    if (bingoNoHost.presaEm(conta.de) !== null || pachinkoNoHost.presaEm(conta.de) !== null) return 'rodada'
    return saldoDaConta(cassino, conta) < custou ? 'fichas' : null
  }

  /** A venda fechou: quem pode pagar joga, e a rodada começa. Nada é cobrado ainda. */
  const vender = (servico: Extract<ServicoDoBingo, { tipo: 'vender' }>, world: HostWorld): HostResult => {
    const { jogam, recusas } = conferirCartelas<CartelasDeAlguem>({ ...servico, noPainel: noGlobo, custo, porQueNaoVale, recusar: cassinoNoHost.recusar }, world)
    const cassino = cenaDa(servico, world)?.scene.map.cassino
    bingoNoHost.vender(servico, modoDasFichas(cassino), new Map(jogam.map(({ cartela, token, minigame }) => [cartela.playerId, custo(cartela, minigame) === 0 ? null : contaDaFicha(cassino, token)])))
    return { outbound: [...recusas, ...bingoNoHost.mesasQueMudaram()] }
  }

  /** Os que estão com o globo aberto festejam na própria tela. */
  const naMesa = ({ mapId, pinId }: LugarDaMesa): Set<string> =>
    new Set(cassinoNoHost.naRodada('bingo').flatMap((lugar) => (lugar.mapId === mapId && lugar.pinId === pinId ? [lugar.playerId] : [])))

  /** O fim da rodada: tudo o que ela custou e pagou, numa gravação só, no livro em que as fichas valiam quando ela começou. */
  const pagar = (servico: Extract<ServicoDoBingo, { tipo: 'pagar' }>, world: HostWorld): HostResult => {
    const { contas: daRodada, modo } = servico
    const achada = cenaDa(servico, world)
    const scene = achada?.scene ?? allScenes(world).find(({ map }) => map.id === servico.mapId)
    if (scene === undefined) {
      bingoNoHost.pagou(servico, new Map(), new Set())
      return { outbound: bingoNoHost.mesasQueMudaram() }
    }
    const antes = scene.map.cassino
    let livro: CassinoDaCena = { ...antes, modo: modo === 'moedas' ? 'moedas' : undefined }
    const doAcervo = achada?.minigame.premioItemId === undefined ? null : ctx.premioDoCassino(achada.minigame.premioItemId)
    const mudaram = new Set<string>()
    const mochilas = new Map<string, CarriedItem[]>()
    const levaram = new Set<string>()
    for (const { playerId, tokenId, conta, meu } of daRodada) {
      const ganhou = quantoGanhou(meu)
      if (conta !== null && ganhou !== meu.custo) {
        const agora = livro.contas?.find(({ de }) => de === conta.de) ?? conta
        livro = cassinoComConta(livro, contaComSaldo(livro, agora, Math.max(0, saldoDaConta(livro, agora) - meu.custo + ganhou)))
        mudaram.add(conta.de)
      }
      const token = scene.map.tokens.find(({ id }) => id === tokenId)
      const recebeu = meu.relampago === undefined || doAcervo === null || token === undefined ? null : mochilaComItemDoAcervo(mochilas.get(tokenId) ?? carriedItemsOf(token), doAcervo, 1, randomId())
      if (recebeu === null) continue
      mochilas.set(tokenId, recebeu.mochila)
      levaram.add(playerId)
    }

    const contasDepois = (livro.contas ?? []).filter(({ de }) => mudaram.has(de))
    const cassino: CassinoDaCena | undefined = livro.contas === undefined ? antes : { ...antes, contas: livro.contas }
    const naTela = new Map<string, ContaNaTela>()
    const pagas: { playerId: string; tamanho: TamanhoDaFesta }[] = []
    const desfazer: (() => void)[] = []
    for (const { playerId, tokenId, meu } of daRodada) {
      const tamanho = festaDoBingo(meu)
      pagas.push({ playerId, tamanho })
      const token = scene.map.tokens.find(({ id }) => id === tokenId)
      if (token === undefined) continue
      const conta = contaNaTela({ cassino, token })
      naTela.set(playerId, conta)
      // De graça a conta não muda: o painel do mestre só soma a rodada.
      desfazer.push(cassinoNoHost.assentar(playerId, { conta, tamanho, ms: 0 }))
    }
    bingoNoHost.pagou(servico, naTela, levaram)

    const { festa } = pagas.length === 0 || achada === null ? { festa: undefined } : cassinoNoHost.festaDaPeca(servico.propId, achada.minigame, aMaiorFesta(pagas).tamanho, 0)
    const [umaSo] = levaram
    const applyItems: AppliedItems = {
      ...backgroundSceneId(scene, world),
      mochilas: [...mochilas].map(([tokenId, mochila]) => ({ tokenId, mochila })),
      cassino: { contas: contasDepois },
      // A mochila é de quem ganhou; com mais de um na mesma rodada, a mudança é do mestre.
      ...(levaram.size === 1 ? autoriaDosItens(umaSo) : {}),
    }
    const nadaMuda = contasDepois.length === 0 && mochilas.size === 0
    return {
      outbound: [...bingoNoHost.mesasQueMudaram(), ...(festa === undefined ? [] : festaParaQuemVe(festa, naMesa(servico), scene, world))],
      ...(festa === undefined ? {} : { festaDoCassino: { ...festa, ...backgroundSceneId(scene, world) } }),
      ...(nadaMuda ? {} : {
        applyItems,
        seNaoGravar: () => {
          for (const volta of desfazer) volta()
          bingoNoHost.anular(servico)
          return [...pagas.flatMap(({ playerId }) => cassinoNoHost.recusar(playerId, 'indisponivel')), ...bingoNoHost.mesasQueMudaram()]
        },
      }),
    }
  }

  /** O globo deste pino. A cópia de uma cena repete os pinos: vale a cena em que alguém joga, e depois a que o mestre tem aberta. */
  const globoDoMestre = (pinId: string, world: HostWorld): (LugarDaMesa & { propId: string | null }) | null => {
    const cenas = allScenes(world).filter(({ map }) => bingoDoMapa(map, pinId) !== null)
    const ocupada = cenas.find(({ map }) => bingoNoHost.aoVivo({ mapId: map.id, pinId, playerId: MESTRE_NO_BINGO }) !== null)
    const map = (ocupada ?? cenas[0])?.map
    if (map === undefined) return null
    const lugar = map.desafios?.find(({ id }) => id === pinId)?.lugar
    return { mapId: map.id, pinId, propId: lugar?.tipo === 'objeto' ? lugar.propId : null }
  }

  const obedecer = (globo: LugarDaMesa & { propId: string | null }, comando: ComandoNoBingo): void => {
    if (comando.tipo === 'jogar') return bingoNoHost.sentarOMestre(globo)
    if (comando.tipo === 'sair') return bingoNoHost.levantarOMestre()
    if (comando.tipo === 'cartelas' || comando.tipo === 'gritar') {
      const sessao = bingoNoHost.mestre()?.sessao
      if (sessao === undefined) return
      return comando.tipo === 'cartelas' ? bingoNoHost.comprar(MESTRE_NO_BINGO, { sessao, ...comando }) : bingoNoHost.gritar(MESTRE_NO_BINGO, { sessao, ...comando })
    }
    bingoNoHost[comando.tipo](globo)
  }

  const linhaDoMestre = (lugar: LugarDaMesa & { propId: string | null }, bingo: BingoAoVivo): CassinoAoVivo => ({
    sessao: `${MESTRE_NO_BINGO} ${lugar.mapId} ${lugar.pinId}`, mapId: lugar.mapId, pinId: lugar.pinId, propId: lugar.propId, playerId: MESTRE_NO_BINGO, nome: 'Você',
    status: bingo.sentado ? 'jogando' : 'saiu', giros: 0, ultima: null, ultimaMs: 0, bingo,
  })

  return {
    handle(clientId, msg, world) {
      const playerId = byClient.get(clientId)
      if (playerId === undefined) return reply(clientId, { type: 'error', reason: 'not_joined' })
      lerOMapa(world)
      if (msg.type === 'bingo.gritar') {
        bingoNoHost.gritar(playerId, msg)
        return { outbound: bingoNoHost.mesasQueMudaram() }
      }
      const recusar = (motivo: CassinoMotivoDaRecusa): HostResult => reply(clientId, { type: 'cassino.recusado', pinId: msg.pinId, motivo })
      if (statusOf(playerId) !== 'playing') return recusar('indisponivel')
      const aberta = cassinoNoHost.abertaDe(playerId, msg.sessao)
      if (aberta === null) {
        // O mestre reabriu a mesa: o globo volta, e as cartelas de antes não valem na rodada nova.
        const reaberta = daMesaDeAntes(clientId, playerId, { ...msg, vez: 0 }, world)
        return { ...reaberta, outbound: [...reaberta.outbound, ...mesasQueMudaram(world)] }
      }
      if (msg.quantas > 0) {
        const achada = noGlobo(playerId, aberta, world)
        const motivo = typeof achada === 'string' ? achada : porQueNaoVale({ cartelas: msg.quantas, preco: msg.preco }, achada.minigame, achada.scene.map.cassino, achada.token)
        if (motivo !== null) return recusar(motivo)
      }
      cassinoNoHost.aprontar(playerId)
      bingoNoHost.comprar(playerId, msg)
      return { outbound: mesasQueMudaram(world), ...verQuemEstaAceso() }
    },

    mesasQueMudaram,

    aoVivo(deQuemJoga) {
      const deQuem = deQuemJoga.map((mesa) => {
        const bingo = bingoNoHost.aoVivo(mesa)
        return bingo === null ? mesa : { ...mesa, bingo }
      })
      const mestre = bingoNoHost.mestre()
      const semNinguem = bingoNoHost.correndo().filter(({ mapId, pinId }) => ![...deQuemJoga, ...(mestre === null ? [] : [mestre])].some((mesa) => mesa.mapId === mapId && mesa.pinId === pinId))
      return [...deQuem, ...[...(mestre === null ? [] : [mestre]), ...semNinguem.map((lugar) => ({ ...lugar, propId: null }))].flatMap((lugar) => {
        const bingo = bingoNoHost.aoVivo({ ...lugar, playerId: MESTRE_NO_BINGO })
        return bingo === null ? [] : [linhaDoMestre(lugar, bingo)]
      })]
    },

    metodos: {
      esperaDoBingo: () => bingoNoHost.espera(),
      passoDoBingo(source) {
        const world = toWorld(source)
        lerOMapa(world)
        const servico = bingoNoHost.passo()
        if (servico === null) return { outbound: bingoNoHost.mesasQueMudaram() }
        return servico.tipo === 'vender' ? vender(servico, world) : pagar(servico, world)
      },
      comandoNoBingo(pinId, comando, source) {
        const world = toWorld(source)
        const globo = globoDoMestre(pinId, world)
        if (globo === null) return { outbound: [] }
        lerOMapa(world)
        obedecer(globo, comando)
        return { outbound: mesasQueMudaram(world) }
      },
    },
  }
}
