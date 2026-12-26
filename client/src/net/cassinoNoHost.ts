import type { Sorteio } from '../lib/jogosDeMesa/sorteio'
import { mochilaComItemDoAcervo, type BolsaUpdate, type ItemParaDar } from '../lib/items'
import { moedasDe } from '../lib/troca'
import { FORCA_CHEIA, MULTIPLOS_DA_APOSTA, type MinigameCassino } from '../minigames/cassino/tipos'
import {
  comecaCom, comprarFichas, contaComPilhaNova, contaComSaldo, contaDaFicha, cotacaoDe, modoDasFichas, podePegarPilha, saldoDaConta, venderFichas, type MudancaDoCassino,
} from '../regras/cassino/fichas'
import { custoDaAposta, FRENTE_DA_MAQUINA, tamanhoDaFesta, type Giro, type PecaDoCassino, type TamanhoDaFesta } from '../regras/cassino/maquinas'
import { duracaoDoGiro } from '../regras/cassino/ritmo'
import { CENTESIMOS, girar } from '../regras/cassino/rolos'
import { JOGOS_DE_CONVITE } from '../regras/convite/vidaDoConvite'
import type { CarriedItem, Token } from '../types/map'
import type { CassinoDaCena } from '../types/mapa/cassino'
import { criarConviteDoMinijogo } from './conviteDoMinijogo'
import type { CassinoFestaMessage, CassinoGestoMessage, CassinoGirarMessage, CassinoHostMessage, CassinoMaquinaMessage, CassinoMotivoDaRecusa, ContaNaTela, GiroNaTela } from './protocoloDoCassino'

/**
 * O CASSINO, lado do mestre: a máquina ou o balcão aberto de cada jogador, a puxada e a conta. Puro e síncrono como a
 * `hostSession`, que o monta, confere o mundo (visão, distância, pausa, batalha) e entrega aqui o cassino e a ficha de AGORA.
 *
 * CADA GESTO É UMA MUDANÇA SÓ. Na puxada, a aposta, o prêmio das linhas, os giros grátis, o baú, o que a mesa juntou e o item
 * do Acervo saem sorteados e pagos juntos, antes de o primeiro rolo parar: a página só encena. Quem cai no meio não perde nem
 * ganha nada por isso, e volta com o resultado na tela.
 *
 * O gesto leva um número (`vez`). Repetido (dois cliques, a mensagem que voltou da queda), ouve a mesma resposta, sem cobrar
 * outra vez. Uma pessoa tem uma peça aberta por vez, em qualquer aba: a que abriu por último vale.
 */

export interface SaidaDoCassino {
  clientId: string
  msg: CassinoHostMessage
}

export type CassinoStatus = 'convidada' | 'jogando' | 'saiu'

/** O que a sessão confere e passa a cada gesto: a peça, o cassino da cena e a ficha dela como estão agora no mapa do mestre. */
export interface PecaNaHora {
  minigame: MinigameCassino
  cassino: CassinoDaCena | undefined
  token: Token
  mochila: readonly CarriedItem[]
  /** A cena tem um balcão ligado: ficha se compra e se troca só nele. */
  temBalcao: boolean
}

/** Sem nome nem valor: só o objeto, o tamanho, quando e a força. */
export type FestaDoCassino = Omit<CassinoFestaMessage, 'type'>

/** O que o gesto muda no mapa. Tudo ausente = nada muda. */
export interface FeitoDoCassino {
  outbound: SaidaDoCassino[]
  mudanca?: MudancaDoCassino
  bolsa?: BolsaUpdate
  mochila?: CarriedItem[]
  /** Alguém ganhou bem: a festa que quem vê a máquina enxerga. */
  festa?: FestaDoCassino
  /** O mapa do mestre não aceitou a mudança: o gesto volta a não ter acontecido. Devolve o que dizer a ela. */
  seNaoGravar?: () => SaidaDoCassino[]
}

/** O que o MESTRE lê de cada peça aberta. Nunca vai pela rede. */
export interface CassinoAoVivo {
  sessao: string
  pinId: string
  propId: string | null
  playerId: string
  nome: string
  status: CassinoStatus
  giros: number
  /** O tamanho da última festa dela, para o painel. */
  ultima: TamanhoDaFesta | null
}

export interface ContextoDoCassino {
  conexaoDe(playerId: string): string | null
  nomeDe(playerId: string): string
  randomId(): string
  sorteio: Sorteio
  pecaDoAcervo(itemId: string): ItemParaDar | null
}

interface Lugar {
  playerId: string
  sessao: string
  pinId: string
  propId: string | null
  tokenId: string
  /** Qual peça abriu: se o mestre a trocar por outra, é outra sessão. */
  peca: PecaDoCassino
  status: CassinoStatus
  /** O mestre chamou: ela joga sem precisar encostar. */
  chamada: boolean
  vez: number
  resposta: CassinoHostMessage | null
  ultimo: GiroNaTela | null
  /** A conta e as regras da peça como a página dela as tem. */
  naTela: string
  regrasNaTela: string
  giros: number
  ultimaFesta: TamanhoDaFesta | null
}

export interface CassinoNoHost {
  /** "Jogar" no cartão, ou o convite do mestre (`chamada`). Quem já tinha outra peça aberta troca. */
  abrir(playerId: string, pinId: string, propId: string | null, peca: PecaNaHora, chamada: boolean): SaidaDoCassino[]
  abertaDe(playerId: string, sessao: string): { pinId: string; tokenId: string; chamada: boolean } | null
  gesto(playerId: string, msg: CassinoGestoMessage, peca: PecaNaHora): FeitoDoCassino
  sair(playerId: string, sessao: string): void
  recusar(playerId: string, motivo: CassinoMotivoDaRecusa): SaidaDoCassino[]
  /** A conexão é nova: a peça de novo, com a última puxada (já paga). */
  entrou(playerId: string, peca: (pinId: string, tokenId: string) => PecaNaHora | null): SaidaDoCassino[]
  esquecer(playerId: string): void
  /** Vai junto de cada difusão: o prêmio que cresceu com a aposta de outra, e o que o mestre mexeu no painel (fichas, aposta mínima, prêmio, som). */
  contasQueMudaram(peca: (playerId: string, pinId: string, tokenId: string) => PecaNaHora | null): SaidaDoCassino[]
  aoVivo(): CassinoAoVivo[]
  /** Os objetos em que alguém joga agora: ficam acesos no mapa. */
  acesos(): ReadonlySet<string>
}

const { acontece } = criarConviteDoMinijogo<CassinoStatus>(JOGOS_DE_CONVITE.cassino, { convidada: 'convidada', jogando: 'jogando', recusou: 'saiu', saiu: 'saiu' })

const NADA: FeitoDoCassino = { outbound: [] }
/** A partir daqui a sala inteira nota. */
const FESTA_NO_MAPA: readonly TamanhoDaFesta[] = ['bom', 'otimo', 'grande']

function contaNaTela({ cassino, token }: PecaNaHora): ContaNaTela {
  const conta = contaDaFicha(cassino, token)
  return {
    saldo: saldoDaConta(cassino, conta),
    modo: modoDasFichas(cassino),
    cotacao: cotacaoDe(cassino),
    bolsa: moedasDe(token),
    pilha: podePegarPilha(cassino, conta) ? comecaCom(cassino) : 0,
    pote: Math.floor((cassino?.pote ?? 0) / CENTESIMOS),
  }
}

/** A aposta que esta máquina aceita, e não a que a página diz. */
function apostaVale({ minigame }: PecaNaHora, { valor, linhas }: CassinoGirarMessage): boolean {
  if (minigame.peca === 'balcao') return false
  return FRENTE_DA_MAQUINA[minigame.peca].opcoesDeLinhas.includes(linhas) && MULTIPLOS_DA_APOSTA.some((vezes) => vezes * minigame.apostaMinima === valor)
}

export function criarCassinoNoHost(ctx: ContextoDoCassino): CassinoNoHost {
  /** Um por jogador: a peça de agora ou a última. */
  const lugares = new Map<string, Lugar>()

  const para = (playerId: string, msg: CassinoHostMessage): SaidaDoCassino[] => {
    const clientId = ctx.conexaoDe(playerId)
    return clientId === null ? [] : [{ clientId, msg }]
  }
  const lugarDe = (playerId: string, sessao: string): Lugar | null => {
    const lugar = lugares.get(playerId)
    return lugar !== undefined && lugar.sessao === sessao && lugar.status !== 'saiu' ? lugar : null
  }

  const abertura = (lugar: Lugar, peca: PecaNaHora): CassinoMaquinaMessage => {
    const { minigame, temBalcao } = peca
    const premio = minigame.premioItemId === undefined ? null : ctx.pecaDoAcervo(minigame.premioItemId)
    const conta = contaNaTela(peca)
    const regras = {
      peca: minigame.peca, npc: minigame.npc, fala: minigame.fala, apostaMinima: minigame.apostaMinima,
      balcaoAqui: minigame.peca === 'balcao' || !temBalcao,
      ...(premio === null ? {} : { premio: { nome: premio.nome } }),
      som: minigame.som ?? FORCA_CHEIA, festa: minigame.festa ?? FORCA_CHEIA,
    }
    lugar.naTela = JSON.stringify(conta)
    lugar.regrasNaTela = JSON.stringify(regras)
    return {
      type: 'cassino.maquina', sessao: lugar.sessao, pinId: lugar.pinId, tokenId: lugar.tokenId, ...regras, conta, vez: lugar.vez,
      ...(lugar.status === 'convidada' ? { convite: true as const } : {}),
    }
  }

  /** O gesto valeu: a resposta fica guardada para a repetição, com o caminho de volta se o mapa do mestre não aceitar. */
  const responder = (lugar: Lugar, vez: number, resposta: CassinoHostMessage, conta: ContaNaTela, feito: Omit<FeitoDoCassino, 'outbound'>): FeitoDoCassino => {
    const antes = { ...lugar }
    lugar.vez = vez
    lugar.resposta = resposta
    lugar.naTela = JSON.stringify(conta)
    acontece(lugar, 'aprontar')
    return {
      ...feito,
      outbound: para(lugar.playerId, resposta),
      seNaoGravar: () => {
        Object.assign(lugar, antes)
        return para(lugar.playerId, { type: 'cassino.recusado', pinId: lugar.pinId, motivo: 'indisponivel' })
      },
    }
  }

  const puxar = (lugar: Lugar, msg: CassinoGirarMessage, peca: PecaNaHora): FeitoDoCassino | CassinoMotivoDaRecusa => {
    const { minigame, cassino, token, mochila } = peca
    if (minigame.peca === 'balcao' || !apostaVale(peca, msg)) return 'aposta'
    const aposta = { valor: msg.valor, linhas: msg.linhas }
    const conta = contaDaFicha(cassino, token)
    const custo = custoDaAposta(minigame.peca, aposta)
    const saldo = saldoDaConta(cassino, conta)
    if (saldo < custo) return 'fichas'
    const { giro, pote } = girar(minigame.peca, minigame.nivel, aposta, cassino?.pote ?? 0, ctx.sorteio)
    const nova = contaComSaldo(cassino, conta, saldo - custo + giro.premio)
    const premio = giro.grande === undefined || minigame.premioItemId === undefined ? null : ctx.pecaDoAcervo(minigame.premioItemId)
    const recebeu = premio === null ? null : mochilaComItemDoAcervo(mochila, premio, 1, ctx.randomId())
    const naTela = contaNaTela({ ...peca, cassino: { ...cassino, pote, contas: [nova] } })
    const visto: GiroNaTela = { vez: msg.vez, aposta, giro, ...(recebeu === null ? {} : { levouOPremio: true as const }) }
    const tamanho = tamanhoDaFesta(giro.premio, custo, giro.grande !== undefined)
    const feito = responder(lugar, msg.vez, { type: 'cassino.giro', sessao: lugar.sessao, ...visto, conta: naTela }, naTela, {
      mudanca: { conta: nova, pote },
      ...(recebeu === null ? {} : { mochila: recebeu.mochila }),
      ...festaNoMapa(lugar, minigame, giro, tamanho),
    })
    lugar.ultimo = visto
    lugar.giros++
    lugar.ultimaFesta = tamanho
    return feito
  }

  const festaNoMapa = (lugar: Lugar, minigame: MinigameCassino, giro: Giro, tamanho: TamanhoDaFesta): Pick<FeitoDoCassino, 'festa'> => {
    const forca = minigame.festa ?? FORCA_CHEIA
    if (lugar.propId === null || minigame.peca === 'balcao' || forca === 0 || !FESTA_NO_MAPA.includes(tamanho)) return {}
    return { festa: { propId: lugar.propId, tamanho, emMs: duracaoDoGiro(minigame.peca, giro), forca } }
  }

  const noBalcao = (lugar: Lugar, msg: Exclude<CassinoGestoMessage, CassinoGirarMessage>, peca: PecaNaHora): FeitoDoCassino | CassinoMotivoDaRecusa => {
    const { minigame, cassino, token, temBalcao } = peca
    if (minigame.peca !== 'balcao' && temBalcao) return 'indisponivel'
    const conta = contaDaFicha(cassino, token)
    const bolsa = moedasDe(token)
    if (msg.type === 'cassino.pilha') {
      if (!podePegarPilha(cassino, conta)) return 'indisponivel'
      const nova = contaComPilhaNova(cassino, conta)
      const naTela = contaNaTela({ ...peca, cassino: { ...cassino, contas: [nova] } })
      return responder(lugar, msg.vez, { type: 'cassino.conta', sessao: lugar.sessao, vez: msg.vez, conta: naTela }, naTela, { mudanca: { conta: nova } })
    }
    const troca = msg.type === 'cassino.comprar' ? comprarFichas(cassino, conta, bolsa, msg.moedas) : venderFichas(cassino, conta, bolsa, msg.moedas)
    if (troca === null) return msg.type === 'cassino.comprar' ? 'moedas' : 'fichas'
    const naTela = contaNaTela({ ...peca, token: { ...token, moedas: troca.moedas }, cassino: { ...cassino, contas: [troca.conta] } })
    return responder(lugar, msg.vez, { type: 'cassino.conta', sessao: lugar.sessao, vez: msg.vez, conta: naTela }, naTela, { mudanca: { conta: troca.conta }, bolsa: { tokenId: token.id, moedas: troca.moedas } })
  }

  const recusar = (playerId: string, motivo: CassinoMotivoDaRecusa): SaidaDoCassino[] => {
    const lugar = lugares.get(playerId)
    return lugar === undefined ? [] : para(playerId, { type: 'cassino.recusado', pinId: lugar.pinId, motivo })
  }

  const abrir: CassinoNoHost['abrir'] = (playerId, pinId, propId, peca, chamada) => {
    const lugar: Lugar = {
      playerId, sessao: ctx.randomId(), pinId, propId, tokenId: peca.token.id, peca: peca.minigame.peca, status: 'convidada', chamada,
      vez: 0, resposta: null, ultimo: null, naTela: '', regrasNaTela: '', giros: 0, ultimaFesta: null,
    }
    // Quem encostou e tocou já está jogando; quem o mestre chamou ainda vai dizer se entra.
    if (!chamada) acontece(lugar, 'aprontar')
    lugares.set(playerId, lugar)
    return para(playerId, abertura(lugar, peca))
  }

  return {
    abrir,

    abertaDe(playerId, sessao) {
      const lugar = lugarDe(playerId, sessao)
      return lugar === null ? null : { pinId: lugar.pinId, tokenId: lugar.tokenId, chamada: lugar.chamada }
    },

    gesto(playerId, msg, peca) {
      const lugar = lugarDe(playerId, msg.sessao)
      if (lugar === null || msg.vez < lugar.vez) return NADA
      if (msg.vez === lugar.vez) return { outbound: lugar.resposta === null ? [] : para(playerId, lugar.resposta) }
      const feito = msg.type === 'cassino.girar' ? puxar(lugar, msg, peca) : noBalcao(lugar, msg, peca)
      return typeof feito === 'string' ? { outbound: recusar(playerId, feito) } : feito
    },

    sair(playerId, sessao) {
      if (lugarDe(playerId, sessao) !== null) lugares.delete(playerId)
    },

    recusar,

    entrou(playerId, peca) {
      const lugar = lugares.get(playerId)
      if (lugar === undefined || lugar.status === 'saiu') return []
      const agora = peca(lugar.pinId, lugar.tokenId)
      if (agora === null) {
        lugares.delete(playerId)
        return []
      }
      if (agora.minigame.peca !== lugar.peca) return abrir(playerId, lugar.pinId, lugar.propId, agora, lugar.chamada)
      return para(playerId, { ...abertura(lugar, agora), volta: true, ...(lugar.ultimo === null ? {} : { ultimo: lugar.ultimo }) })
    },

    esquecer(playerId) {
      lugares.delete(playerId)
    },

    contasQueMudaram(peca) {
      return [...lugares.values()].flatMap((lugar) => {
        if (lugar.status === 'saiu' || ctx.conexaoDe(lugar.playerId) === null) return []
        const agora = peca(lugar.playerId, lugar.pinId, lugar.tokenId)
        if (agora === null) return []
        if (agora.minigame.peca !== lugar.peca) return abrir(lugar.playerId, lugar.pinId, lugar.propId, agora, lugar.chamada)
        const { naTela, regrasNaTela } = lugar
        const aberta = abertura(lugar, agora)
        if (regrasNaTela !== lugar.regrasNaTela) return para(lugar.playerId, { ...aberta, mudou: true })
        return naTela === lugar.naTela ? [] : para(lugar.playerId, { type: 'cassino.conta', sessao: lugar.sessao, conta: aberta.conta })
      })
    },

    aoVivo() {
      return [...lugares.values()].map(({ sessao, pinId, propId, playerId, status, giros, ultimaFesta }) => ({ sessao, pinId, propId, playerId, nome: ctx.nomeDe(playerId), status, giros, ultima: ultimaFesta }))
    },

    acesos() {
      const acesos = new Set<string>()
      for (const { propId, status, playerId } of lugares.values()) if (propId !== null && status === 'jogando' && ctx.conexaoDe(playerId) !== null) acesos.add(propId)
      return acesos
    },
  }
}
