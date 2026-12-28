import type { Sorteio } from '../lib/jogosDeMesa/sorteio'
import { mochilaComItemDoAcervo, type BolsaUpdate, type ItemParaDar } from '../lib/items'
import { moedasDe } from '../lib/troca'
import { FORCA_CHEIA, MULTIPLOS_DA_APOSTA, type MinigameCassino } from '../minigames/cassino/tipos'
import {
  comecaCom, comprarFichas, contaComPilhaNova, contaComSaldo, contaDaFicha, cotacaoDe, modoDasFichas, podePegarPilha, saldoDaConta, venderFichas, type MudancaDoCassino,
} from '../regras/cassino/fichas'
import { forcaDaParte, pausaDaFestaMs, type PartesDaFesta } from '../regras/cassino/festa'
import { custoDaAposta, ehMaquina, FRENTE_DA_MAQUINA, tamanhoDaFesta, type PecaDoCassino, type TamanhoDaFesta } from '../regras/cassino/maquinas'
import { duracaoDoGiro } from '../regras/cassino/ritmo'
import { CENTESIMOS, girar } from '../regras/cassino/rolos'
import { VEZES_DA_DOURADA } from '../regras/cassino/keno/sorteio'
import { JOGOS_DE_CONVITE } from '../regras/convite/vidaDoConvite'
import type { CarriedItem, Token } from '../types/map'
import type { CassinoDaCena } from '../types/mapa/cassino'
import { criarConviteDoMinijogo } from './conviteDoMinijogo'
import type { BingoAoVivo } from './bingoNoHost'
import type { LugarNaRodada } from './esperaDaRodada'
import type { KenoAoVivo } from './kenoNoHost'
import type { PachinkoAoVivo } from './pachinkoNoHost'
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
 *
 * A PEÇA ABERTA SÓ VIVE NA MEMÓRIA. O mestre que fechou o programa e reabriu a mesa não a tem: o primeiro sinal da página
 * reabre a mesma peça (`reabrir`), e nenhum gesto da sessão de antes é aplicado, porque ele pode já estar no que foi salvo.
 */

export interface SaidaDoCassino {
  clientId: string
  msg: CassinoHostMessage
}

export type CassinoStatus = 'convidada' | 'jogando' | 'saiu'

/** O que a sessão confere e passa a cada gesto: a peça, o cassino da cena e a ficha dela como estão agora no mapa do mestre. */
export interface PecaNaHora {
  /** A cena da peça (`MapData.id`). */
  mapId: string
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
  /** A cena em que ela joga: a cópia de uma cena repete os ids do pino e do objeto, e ninguém está na cópia. */
  mapId: string
  pinId: string
  propId: string | null
  playerId: string
  nome: string
  status: CassinoStatus
  giros: number
  /** O tamanho da última festa dela, para o painel. */
  ultima: TamanhoDaFesta | null
  /** Quanto a última puxada demora na tela dela: o painel espera isto antes de contar o que saiu. */
  ultimaMs: number
  /** Só no painel de keno: a cartela confirmada e as bolas que caem (`kenoNoHost.ts`). */
  keno?: KenoAoVivo
  /** Só no globo de bingo: a mesa como o mestre a vê (`bingoNoHost.ts`). */
  bingo?: BingoAoVivo
  /** Só na máquina de pachinko: o placar dela na última gravação (`pachinkoNoHost.ts`). */
  pachinko?: PachinkoAoVivo
}

/** O que a rodada do keno ou do bingo deu a quem estava nela. */
export interface RodadaPaga {
  /** As fichas dela depois da rodada, que o `keno.sorteio` ou a `bingo.mesa` leva. */
  conta: ContaNaTela
  tamanho: TamanhoDaFesta
  ms: number
}

export interface ContextoDoCassino {
  conexaoDe(playerId: string): string | null
  nomeDe(playerId: string): string
  randomId(): string
  sorteio: Sorteio
  pecaDoAcervo(itemId: string): ItemParaDar | null
}

/** De quem é, em que peça, e com que ficha ela joga. */
export interface PecaAberta {
  playerId: string
  pinId: string
  tokenId: string
  /** O mestre chamou: ela joga sem precisar encostar. */
  chamada: boolean
}

interface Lugar extends PecaAberta {
  sessao: string
  /** A mesa foi reaberta com ela aqui: a sessão que a página dela tinha. */
  de: string | null
  mapId: string
  propId: string | null
  /** Qual peça abriu: se o mestre a trocar por outra, é outra sessão. */
  peca: PecaDoCassino
  status: CassinoStatus
  vez: number
  resposta: CassinoHostMessage | null
  ultimo: GiroNaTela | null
  /** A conta e as regras da peça como a página dela as tem. */
  naTela: string
  poteNaTela: number
  regrasNaTela: string
  giros: number
  ultimaFesta: TamanhoDaFesta | null
  ultimaMs: number
}

export interface CassinoNoHost {
  /** "Jogar" no cartão, ou o convite do mestre (`chamada`). Quem já tinha outra peça aberta troca. */
  abrir(playerId: string, pinId: string, propId: string | null, peca: PecaNaHora, chamada: boolean): SaidaDoCassino[]
  /** A sessão que a página diz é de uma mesa de antes. A peça volta com as fichas de agora, e a contagem dos gestos segue da dela. */
  reabrir(playerId: string, pagina: Pick<CassinoGestoMessage, 'sessao' | 'vez' | 'pinId'>, propId: string | null, peca: PecaNaHora): SaidaDoCassino[]
  /** A peça que ela tem aberta. `convidada` = ainda não respondeu ao convite do mestre. */
  abertaDe(playerId: string, sessao: string): { pinId: string; tokenId: string; chamada: boolean; convidada: boolean } | null
  gesto(playerId: string, msg: CassinoGestoMessage, peca: PecaNaHora): FeitoDoCassino
  sair(playerId: string, sessao: string): void
  recusar(playerId: string, motivo: CassinoMotivoDaRecusa): SaidaDoCassino[]
  /** A conexão é nova: a peça de novo, com a última puxada (já paga). */
  entrou(playerId: string, peca: (aberta: PecaAberta) => PecaNaHora | null): SaidaDoCassino[]
  esquecer(playerId: string): void
  /** Vai junto de cada difusão: o prêmio que cresceu com a aposta de outra, e o que o mestre mexeu no painel (fichas, aposta mínima, prêmio, som). */
  contasQueMudaram(peca: (aberta: PecaAberta) => PecaNaHora | null): SaidaDoCassino[]
  /** Quem está num painel de keno, num globo de bingo ou num pachinko: o jogo é do `<peça>NoHost`, e o lugar de cada um é daqui. */
  naRodada(qual: 'keno' | 'bingo' | 'pachinko'): LugarNaRodada[]
  /** Ela aceitou o convite, ou confirmou uma cartela: quem o mestre chamou passa a jogar. */
  aprontar(playerId: string): void
  /** A rodada foi paga: a página dela recebe as fichas novas pela rodada, e não antes. Devolve como desfazer. */
  assentar(playerId: string, paga: RodadaPaga): () => void
  /** A festa que quem vê a peça no mapa enxerga; vazia quando o prêmio é pequeno ou o mestre a desligou. */
  festaDaPeca(propId: string | null, minigame: MinigameCassino, tamanho: TamanhoDaFesta, emMs: number): Pick<FeitoDoCassino, 'festa'>
  aoVivo(): CassinoAoVivo[]
  /** Os objetos em que alguém joga agora, nesta cena: ficam acesos no mapa. Sem cena, os de todas. */
  acesos(mapId?: string): ReadonlySet<string>
}

const { acontece } = criarConviteDoMinijogo<CassinoStatus>(JOGOS_DE_CONVITE.cassino, { convidada: 'convidada', jogando: 'jogando', recusou: 'saiu', saiu: 'saiu' })

const NADA: FeitoDoCassino = { outbound: [] }
/** A partir daqui a sala inteira nota. */
const FESTA_NO_MAPA: readonly TamanhoDaFesta[] = ['bom', 'otimo', 'grande']

export function contaNaTela({ cassino, token }: Pick<PecaNaHora, 'cassino' | 'token'>): ContaNaTela {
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
  if (!ehMaquina(minigame.peca)) return false
  return FRENTE_DA_MAQUINA[minigame.peca].opcoesDeLinhas.includes(linhas) && MULTIPLOS_DA_APOSTA.some((vezes) => vezes * minigame.apostaMinima === valor)
}

/** As partes que o mestre mexeu; todas no cheio = nem vai o campo. */
const comPartes = ({ partes }: MinigameCassino): { partes?: PartesDaFesta } => (partes === undefined ? {} : { partes })

export function criarCassinoNoHost(ctx: ContextoDoCassino): CassinoNoHost {
  /** Um por jogador: a peça de agora ou a última. */
  const lugares = new Map<string, Lugar>()
  /** Quanto falta para o último prêmio grande aparecer na tela de quem o tirou, contado de quando saiu. */
  let grandeEmMs = 0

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
      som: minigame.som ?? FORCA_CHEIA, festa: minigame.festa ?? FORCA_CHEIA, ...comPartes(minigame),
      ...(minigame.peca === 'keno' ? { dourada: VEZES_DA_DOURADA[minigame.nivel] } : {}),
      ...(minigame.peca === 'bingo' && minigame.bingo?.deGraca === true ? { deGraca: true as const } : {}),
    }
    lugar.naTela = JSON.stringify(conta)
    lugar.poteNaTela = conta.pote
    lugar.regrasNaTela = JSON.stringify(regras)
    return {
      type: 'cassino.maquina', sessao: lugar.sessao, pinId: lugar.pinId, tokenId: lugar.tokenId, ...regras, conta, vez: lugar.vez,
      ...(lugar.status === 'convidada' ? { convite: true as const } : {}),
      ...(lugar.de === null ? {} : { de: lugar.de }),
    }
  }

  const contaDe = (lugar: Lugar, peca: PecaNaHora, vez?: number): SaidaDoCassino[] =>
    para(lugar.playerId, { type: 'cassino.conta', sessao: lugar.sessao, conta: contaNaTela(peca), ...(vez === undefined ? {} : { vez }) })

  /** O gesto valeu: a resposta fica guardada para a repetição, com o caminho de volta se o mapa do mestre não aceitar. */
  const responder = (lugar: Lugar, vez: number, resposta: CassinoHostMessage, conta: ContaNaTela, feito: Omit<FeitoDoCassino, 'outbound'>): FeitoDoCassino => {
    const antes = { ...lugar }
    lugar.vez = vez
    lugar.resposta = resposta
    lugar.naTela = JSON.stringify(conta)
    lugar.poteNaTela = conta.pote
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
    if (!ehMaquina(minigame.peca) || !apostaVale(peca, msg)) return 'aposta'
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
    const ms = duracaoDoGiro(minigame.peca, giro) + pausaDaFestaMs(giro, forcaDaParte(minigame.festa ?? FORCA_CHEIA, minigame.partes, 'pausa'))
    const feito = responder(lugar, msg.vez, { type: 'cassino.giro', sessao: lugar.sessao, ...visto, conta: naTela }, naTela, {
      mudanca: { contas: [nova], pote, noAr: [{ de: nova.de, modo: modoDasFichas(cassino), premio: giro.premio, poteAntes: cassino?.pote ?? 0, ms, ...(recebeu === null ? {} : { item: { tokenId: token.id, vagaId: recebeu.vagaId, quantos: recebeu.entraram } }) }] },
      ...(recebeu === null ? {} : { mochila: recebeu.mochila }),
      ...festaDaPeca(lugar.propId, minigame, tamanho, ms),
    })
    lugar.ultimo = visto
    lugar.giros++
    lugar.ultimaFesta = tamanho
    lugar.ultimaMs = ms
    if (giro.grande !== undefined) grandeEmMs = ms
    return feito
  }

  const festaDaPeca: CassinoNoHost['festaDaPeca'] = (propId, minigame, tamanho, emMs) => {
    const parte = (qual: 'mapa' | 'somNoMapa') => forcaDaParte(minigame.festa ?? FORCA_CHEIA, minigame.partes, qual)
    const forca = Math.round(FORCA_CHEIA * parte('mapa'))
    const som = Math.round((minigame.som ?? FORCA_CHEIA) * parte('somNoMapa'))
    if (propId === null || forca + som === 0 || !FESTA_NO_MAPA.includes(tamanho)) return {}
    return { festa: { propId, tamanho, emMs, forca, som } }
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
      return responder(lugar, msg.vez, { type: 'cassino.conta', sessao: lugar.sessao, vez: msg.vez, conta: naTela }, naTela, { mudanca: { contas: [nova] } })
    }
    const troca = msg.type === 'cassino.comprar' ? comprarFichas(cassino, conta, bolsa, msg.moedas) : venderFichas(cassino, conta, bolsa, msg.moedas)
    if (troca === null) return msg.type === 'cassino.comprar' ? 'moedas' : 'fichas'
    const naTela = contaNaTela({ ...peca, token: { ...token, moedas: troca.moedas }, cassino: { ...cassino, contas: [troca.conta] } })
    return responder(lugar, msg.vez, { type: 'cassino.conta', sessao: lugar.sessao, vez: msg.vez, conta: naTela }, naTela, { mudanca: { contas: [troca.conta] }, bolsa: { tokenId: token.id, moedas: troca.moedas } })
  }

  const recusar = (playerId: string, motivo: CassinoMotivoDaRecusa): SaidaDoCassino[] => {
    const lugar = lugares.get(playerId)
    return lugar === undefined ? [] : para(playerId, { type: 'cassino.recusado', pinId: lugar.pinId, motivo })
  }

  const sentar = (playerId: string, pinId: string, propId: string | null, peca: PecaNaHora, chamada: boolean): Lugar => {
    const lugar: Lugar = {
      playerId, sessao: ctx.randomId(), de: null, mapId: peca.mapId, pinId, propId, tokenId: peca.token.id, peca: peca.minigame.peca, status: 'convidada', chamada,
      vez: 0, resposta: null, ultimo: null, naTela: '', poteNaTela: 0, regrasNaTela: '', giros: 0, ultimaFesta: null, ultimaMs: 0,
    }
    // Quem encostou e tocou já está jogando; quem o mestre chamou ainda vai dizer se entra.
    if (!chamada) acontece(lugar, 'aprontar')
    lugares.set(playerId, lugar)
    return lugar
  }
  const abrir: CassinoNoHost['abrir'] = (playerId, pinId, propId, peca, chamada) => para(playerId, abertura(sentar(playerId, pinId, propId, peca, chamada), peca))

  return {
    abrir,

    reabrir(playerId, { sessao, vez, pinId }, propId, peca) {
      const agora = lugares.get(playerId)
      // Já reabriu com a mensagem de antes desta: a página está para receber a sessão nova, e só falta não ficar sem resposta.
      if (agora?.de === sessao && agora.status !== 'saiu') return contaDe(agora, peca)
      const lugar = sentar(playerId, pinId, propId, peca, false)
      lugar.de = sessao
      lugar.vez = vez
      return para(playerId, { ...abertura(lugar, peca), volta: true })
    },

    abertaDe(playerId, sessao) {
      const lugar = lugarDe(playerId, sessao)
      return lugar === null ? null : { pinId: lugar.pinId, tokenId: lugar.tokenId, chamada: lugar.chamada, convidada: lugar.status === 'convidada' }
    },

    gesto(playerId, msg, peca) {
      const lugar = lugarDe(playerId, msg.sessao)
      if (lugar === null) return NADA
      lugar.mapId = peca.mapId
      // Um número que já passou: a mesma resposta de antes, ou a conta de agora com o número em que o mestre está.
      if (msg.vez <= lugar.vez) return { outbound: msg.vez === lugar.vez && lugar.resposta !== null ? para(playerId, lugar.resposta) : contaDe(lugar, peca, lugar.vez) }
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
      const agora = peca(lugar)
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
        const agora = peca(lugar)
        if (agora === null) return []
        if (agora.minigame.peca !== lugar.peca) return abrir(lugar.playerId, lugar.pinId, lugar.propId, agora, lugar.chamada)
        const { naTela, poteNaTela, regrasNaTela } = lugar
        const aberta = abertura(lugar, agora)
        if (regrasNaTela !== lugar.regrasNaTela) return para(lugar.playerId, { ...aberta, mudou: true })
        // O prêmio que ela via na placa caiu porque outra o levou: a placa dela só desce quando os rolos da outra pararem.
        const caiu = aberta.conta.pote < poteNaTela ? { poteEmMs: grandeEmMs } : {}
        return naTela === lugar.naTela ? [] : para(lugar.playerId, { type: 'cassino.conta', sessao: lugar.sessao, conta: aberta.conta, ...caiu })
      })
    },

    naRodada(qual) {
      return [...lugares.values()].flatMap(({ playerId, sessao, tokenId, mapId, pinId, propId, chamada, peca, status }) =>
        peca !== qual || status === 'saiu' ? [] : [{ playerId, sessao, tokenId, mapId, pinId, propId, chamada, jogando: status === 'jogando', conectada: ctx.conexaoDe(playerId) !== null }],
      )
    },

    aprontar(playerId) {
      const lugar = lugares.get(playerId)
      if (lugar !== undefined) acontece(lugar, 'aprontar')
    },

    assentar(playerId, { conta, tamanho, ms }) {
      const lugar = lugares.get(playerId)
      if (lugar === undefined) return () => undefined
      const antes = { ...lugar }
      lugar.naTela = JSON.stringify(conta)
      lugar.poteNaTela = conta.pote
      lugar.giros++
      lugar.ultimaFesta = tamanho
      lugar.ultimaMs = ms
      return () => {
        Object.assign(lugar, antes)
      }
    },

    festaDaPeca,

    aoVivo() {
      return [...lugares.values()].map(({ sessao, mapId, pinId, propId, playerId, status, giros, ultimaFesta, ultimaMs }) => ({ sessao, mapId, pinId, propId, playerId, nome: ctx.nomeDe(playerId), status, giros, ultima: ultimaFesta, ultimaMs }))
    },

    acesos(cena) {
      const acesos = new Set<string>()
      for (const { mapId, propId, status, playerId } of lugares.values()) if (propId !== null && (cena === undefined || cena === mapId) && status === 'jogando' && ctx.conexaoDe(playerId) !== null) acesos.add(propId)
      return acesos
    },
  }
}
