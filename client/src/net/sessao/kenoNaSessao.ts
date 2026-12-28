import { carriedItemsOf, mochilaComItemDoAcervo } from '../../lib/items'
import { FORCA_CHEIA, MULTIPLOS_DA_APOSTA, type MinigameCassino } from '../../minigames/cassino/tipos'
import { cassinoComConta, contaComSaldo, contaDaFicha, modoDasFichas, saldoDaConta, type PuxadaNoAr } from '../../regras/cassino/fichas'
import { forcaDaParte, pausaDaFestaMs } from '../../regras/cassino/festa'
import { premioDaCartela, type CartelaDoKeno } from '../../regras/cassino/keno/cartela'
import { DURACAO_DO_SORTEIO_MS } from '../../regras/cassino/keno/ritmo'
import { sortearBolas, VEZES_DA_DOURADA } from '../../regras/cassino/keno/sorteio'
import { tamanhoDaFesta, type TamanhoDaFesta } from '../../regras/cassino/maquinas'
import type { CarriedItem, Token } from '../../types/map'
import type { CassinoDaCena } from '../../types/mapa/cassino'
import { contaNaTela } from '../cassinoNoHost'
import type { CartelaNaMesa, RodadaFechada, SaidaDoKeno } from '../kenoNoHost'
import type { CassinoMotivoDaRecusa } from '../protocoloDoCassino'
import type { KenoPlayerMessage, MinhaNoSorteio } from '../protocoloDoKeno'
import { fichaNoPino, type FichaNoPino } from './fichaNoPino'
import type { ContextoDosMinijogos } from './minijogosNaSessao'
import { toWorld, type HostMapSource, type HostWorld } from './mundoDaSessao'
import type { HostResult } from './resultadoDaSessao'
import { aMaiorFesta, conferirCartelas, type PeloCassino } from './rodadaNaSessao'
import type { AppliedItems } from './tiposDosPedidos'

// O KENO NA SESSÃO: a cartela que chega, e a rodada que fecha. O relógio e a mesa são do `kenoNoHost`; aqui se confere o mundo,
// na hora de confirmar e outra vez no fechamento, e se paga a rodada inteira numa gravação só: todas as contas, os prêmios do
// Acervo e a festa. O mapa que não aceita desfaz tudo: ninguém foi cobrado e bola nenhuma caiu.

/** O que a ponte chama: o relógio das rodadas mora nela, e só corre com uma rodada aberta. */
export interface SessaoDoKeno {
  /** Em quanto tempo há o que fazer no keno. `null` = nada corre. */
  esperaDoKeno(): number | null
  /** Um passo: manda o que mudou nas mesas ou fecha UMA rodada vencida, com o sorteio e as contas. */
  passoDoKeno(source: HostMapSource): HostResult
}

export interface KenoNaSessao {
  handle(clientId: string, msg: KenoPlayerMessage, world: HostWorld): HostResult
  mesasQueMudaram(): SaidaDoKeno[]
  metodos: SessaoDoKeno
}

export function criarKenoNaSessao(ctx: ContextoDosMinijogos, { daMesaDeAntes, festaParaQuemVe, verQuemEstaAceso }: PeloCassino): KenoNaSessao {
  const { byClient, statusOf, cassinoNoHost, kenoNoHost, bingoNoHost, pachinkoNoHost, autoriaDosItens, backgroundSceneId, reply, randomId } = ctx
  const mesasQueMudaram = () => kenoNoHost.mesasQueMudaram()

  /** A mesma ficha que abriu o painel, encostada agora numa peça que ainda é um keno. */
  const noPainel = (playerId: string, aberta: { pinId: string; tokenId: string; chamada: boolean }, world: HostWorld): FichaNoPino<'cassino'> | CassinoMotivoDaRecusa => {
    const achada = fichaNoPino(ctx, 'cassino', { playerId, pinId: aberta.pinId, tokenId: aberta.tokenId, deLonge: aberta.chamada }, world)
    return typeof achada !== 'string' && achada.minigame.peca !== 'keno' ? 'sumiu' : achada
  }

  const porQueNaoVale = ({ valor }: Pick<CartelaDoKeno, 'valor'>, { apostaMinima }: MinigameCassino, cassino: CassinoDaCena | undefined, token: Token): CassinoMotivoDaRecusa | null => {
    if (!MULTIPLOS_DA_APOSTA.some((vezes) => vezes * apostaMinima === valor)) return 'aposta'
    const conta = contaDaFicha(cassino, token)
    if (bingoNoHost.presaEm(conta.de) !== null || pachinkoNoHost.presaEm(conta.de) !== null) return 'rodada'
    return saldoDaConta(cassino, conta) < valor ? 'fichas' : null
  }

  const fecharRodada = (fechada: RodadaFechada, world: HostWorld): HostResult => {
    const { jogam, recusas } = conferirCartelas<CartelaNaMesa>({ ...fechada, noPainel, porQueNaoVale, custo: ({ valor }) => valor, recusar: cassinoNoHost.recusar }, world)
    const [primeira] = jogam
    if (primeira === undefined) {
      kenoNoHost.anular(fechada)
      return { outbound: [...recusas, ...mesasQueMudaram()] }
    }
    const { scene, minigame } = primeira
    const bolas = sortearBolas(ctx.sorteioDoCassino)
    const dourada = VEZES_DA_DOURADA[minigame.nivel]
    const doAcervo = minigame.premioItemId === undefined ? null : ctx.premioDoCassino(minigame.premioItemId)
    const pausa = forcaDaParte(minigame.festa ?? FORCA_CHEIA, minigame.partes, 'pausa')
    let cassino = scene.map.cassino
    const noAr: PuxadaNoAr[] = []
    const mochilas = new Map<string, CarriedItem[]>()
    const pagas: { playerId: string; token: Token; minha: MinhaNoSorteio; tamanho: TamanhoDaFesta; ms: number }[] = []
    for (const { cartela, token } of jogam) {
      const { playerId, numeros, valor } = cartela
      const { acertos, premio, douradaDela, grande } = premioDaCartela(cartela, bolas, dourada)
      const conta = contaDaFicha(cassino, token)
      cassino = cassinoComConta(cassino, contaComSaldo(cassino, conta, saldoDaConta(cassino, conta) - valor + premio))
      const recebeu = grande && doAcervo !== null ? mochilaComItemDoAcervo(mochilas.get(token.id) ?? carriedItemsOf(token), doAcervo, 1, randomId()) : null
      if (recebeu !== null) mochilas.set(token.id, recebeu.mochila)
      const minha: MinhaNoSorteio = {
        numeros, valor, acertos, premio,
        ...(douradaDela ? { douradaDela: true as const } : {}), ...(grande ? { grande: true as const } : {}), ...(recebeu === null ? {} : { levouOPremio: true as const }),
      }
      const ms = DURACAO_DO_SORTEIO_MS + pausaDaFestaMs(minha, pausa)
      pagas.push({ playerId, token, minha, tamanho: tamanhoDaFesta(premio, valor, grande), ms })
      noAr.push({
        de: conta.de, modo: modoDasFichas(cassino), premio, poteAntes: cassino.pote ?? 0, ms,
        ...(recebeu === null ? {} : { item: { tokenId: token.id, vagaId: recebeu.vagaId, quantos: recebeu.entraram } }),
      })
    }

    // As fichas de cada uma só com a rodada inteira paga: duas telas do mesmo personagem leem o mesmo saldo.
    const de = new Map(pagas.map(({ playerId, token, minha }) => [playerId, { minha, conta: contaNaTela({ cassino, token }) }]))
    kenoNoHost.sortear(fechada, { bolas, dourada, de })
    const desfazer = pagas.map(({ playerId, token, tamanho, ms }) => cassinoNoHost.assentar(playerId, { conta: contaNaTela({ cassino, token }), tamanho, ms }))
    const melhor = aMaiorFesta(pagas)
    const { festa } = cassinoNoHost.festaDaPeca(primeira.cartela.propId, minigame, melhor.tamanho, melhor.ms)
    const naMesa = new Set(cassinoNoHost.naRodada('keno').flatMap((lugar) => (lugar.mapId === fechada.mapId && lugar.pinId === fechada.pinId ? [lugar.playerId] : [])))
    const contas = new Set(noAr.map((puxada) => puxada.de))
    const levaram = pagas.filter(({ minha }) => minha.levouOPremio === true)
    const applyItems: AppliedItems = {
      ...backgroundSceneId(scene, world),
      mochilas: [...mochilas].map(([tokenId, mochila]) => ({ tokenId, mochila })),
      cassino: { contas: (cassino?.contas ?? []).filter((conta) => contas.has(conta.de)), noAr },
      // A mochila é de quem ganhou; com mais de um na mesma rodada, a mudança é do mestre.
      ...(levaram.length === 1 ? autoriaDosItens(levaram[0].playerId) : {}),
    }
    return {
      outbound: [...recusas, ...mesasQueMudaram(), ...(festa === undefined ? [] : festaParaQuemVe(festa, naMesa, scene, world))],
      applyItems,
      ...(festa === undefined ? {} : { festaDoCassino: { ...festa, ...backgroundSceneId(scene, world) } }),
      seNaoGravar: () => {
        for (const volta of desfazer) volta()
        kenoNoHost.anular(fechada)
        return [...pagas.flatMap(({ playerId }) => cassinoNoHost.recusar(playerId, 'indisponivel')), ...mesasQueMudaram()]
      },
    }
  }

  return {
    handle(clientId, msg, world) {
      const playerId = byClient.get(clientId)
      if (playerId === undefined) return reply(clientId, { type: 'error', reason: 'not_joined' })
      if (msg.type === 'keno.tirar') kenoNoHost.tirar(playerId, msg)
      if (msg.type === 'keno.vi') kenoNoHost.vi(playerId, msg)
      if (msg.type !== 'keno.apostar') return { outbound: mesasQueMudaram() }
      const recusar = (motivo: CassinoMotivoDaRecusa): HostResult => reply(clientId, { type: 'cassino.recusado', pinId: msg.pinId, motivo })
      if (statusOf(playerId) !== 'playing') return recusar('indisponivel')
      const aberta = cassinoNoHost.abertaDe(playerId, msg.sessao)
      if (aberta === null) {
        // O mestre reabriu a mesa: o painel volta, e a cartela de antes não vale na rodada nova.
        const reaberta = daMesaDeAntes(clientId, playerId, { ...msg, vez: 0 }, world)
        return { ...reaberta, outbound: [...reaberta.outbound, ...mesasQueMudaram()] }
      }
      const achada = noPainel(playerId, aberta, world)
      const motivo = typeof achada === 'string' ? achada : porQueNaoVale(msg, achada.minigame, achada.scene.map.cassino, achada.token)
      if (motivo !== null) return recusar(motivo)
      cassinoNoHost.aprontar(playerId)
      kenoNoHost.apostar(playerId, msg)
      return { outbound: mesasQueMudaram(), ...verQuemEstaAceso() }
    },

    mesasQueMudaram,

    metodos: {
      esperaDoKeno: () => kenoNoHost.espera(),
      passoDoKeno(source) {
        const fechada = kenoNoHost.fechada()
        return fechada === null ? { outbound: mesasQueMudaram() } : fecharRodada(fechada, toWorld(source))
      },
    },
  }
}
