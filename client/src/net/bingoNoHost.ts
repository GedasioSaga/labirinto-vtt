import { sortearInteiro, type Sorteio } from '../lib/jogosDeMesa/sorteio'
import { atrasoDoRobo, cartelasNaRodada, julgarGrito, MESTRE_NO_BINGO, nomesDoSalao, premiosDaRodada, repartir, sortearCartela, type PremiosDaRodada } from '../regras/cassino/bingo/casa'
import { faltam, fechouNa, NUMEROS, RELAMPAGO, type CartelaDoBingo, type PremioDoBingo } from '../regras/cassino/bingo/cartela'
import type { EscolhasDoBingo } from '../regras/cassino/bingo/opcoes'
import { CONFERE_MS, ENTRE_TOQUES_MS, FIM_MS, PRONTOS_MS, RESPIRO_MS, SEM_GRITO_MS, vaoMs } from '../regras/cassino/bingo/ritmo'
import type { NivelDoCassino } from '../regras/cassino/niveis'
import type { ContaDoCassino, ModoDasFichas } from '../types/mapa/cassino'
import { acertarAVenda, chaveDaMesa, fechaEm, vendaSemRelogio, type LugarNaRodada, type RelogioDaVenda } from './esperaDaRodada'
import { NOMES_NA_FOTO, type BingoCartelasMessage, type BingoGritarMessage, type BingoHostMessage, type FaseDoBingo, type FotoDoBingo, type GritoNaTela, type MeuNoBingo, type QuemGanhou } from './protocoloDoBingo'
import type { ContaNaTela } from './protocoloDoCassino'
import { tempoNoFio } from './protocoloDoKeno'

/**
 * O BINGO, lado do mestre: a rodada de cada globo, com as cartelas de todos, os robôs, a bola que sai e quem gritou. Puro e
 * síncrono como o `kenoNoHost`; quem confere o mundo e paga é a sessão (`sessao/bingoNaSessao.ts`).
 *
 * A BOLA NASCE NA HORA DE CANTAR: não existe ordem futura guardada em lugar nenhum. As cartelas também nascem aqui, quando ela
 * pede. O grito vale pelo que saiu, e não pelo que ela marcou.
 *
 * NADA É COBRADO ANTES DO FIM. O custo, a linha e o bingo saem juntos numa gravação só, que a sessão faz quando `passo`
 * devolve `pagar`. O mestre que fechou o programa no meio não cobrou ninguém.
 *
 * QUEM CAIU OU SAIU COM CARTELA CONTINUA NA RODADA: a casa marca e grita por ele, com a demora de um robô.
 *
 * O TEMPO DA RODADA é o relógio da mesa (`relogio`), que para com a pausa da cena; só a venda anda no relógio de todos.
 */

export interface SaidaDoBingo {
  clientId: string
  msg: BingoHostMessage
}

/** O que a peça manda, lido do mapa a cada passo. O dinheiro (preço, nível, sala, de graça) trava quando a venda fecha. */
export interface RegrasDaMesa extends EscolhasDoBingo {
  preco: number
  nivel: NivelDoCassino
}

export type LugarDaMesa = Pick<LugarNaRodada, 'mapId' | 'pinId'>

export interface CartelasDeAlguem extends LugarNaRodada {
  cartelas: number
  preco: number
}

/** A conta de quem jogou, travada na venda: as fichas são deste personagem, mesmo se a ficha dela sair do mapa. */
export type DonaDasFichas = Pick<ContaDoCassino, 'de' | 'nome'>

/** Quem tem conta a acertar no fim. */
export interface ContaDaRodada {
  playerId: string
  tokenId: string
  /** `null` = de graça. */
  conta: DonaDasFichas | null
  meu: MeuNoBingo
}

/** O que só a sessão pode fazer: conferir quem pode pagar, ou gravar as fichas. */
export type ServicoDoBingo = LugarDaMesa & { rodada: string; propId: string | null } & (
  | { tipo: 'vender'; cartelas: readonly CartelasDeAlguem[]; deGraca: boolean }
  | { tipo: 'pagar'; deGraca: boolean; modo: ModoDasFichas; contas: readonly ContaDaRodada[] }
)

/** O que o MESTRE lê da mesa. As horas são do relógio do sistema, para a tela dele não ser avisada a cada instante. */
export interface BingoAoVivo {
  /** Esta pessoa tem cartela. */
  confirmou: boolean
  mesa: FotoDoBingo
  /** Ele está sentado: as cartelas da foto são as dele. */
  sentado: boolean
  proximaEm?: number
  desde?: number
  /** Só com "Eu canto": desde quando ele pode cantar a próxima. */
  cantaDesde?: number
}

export interface ContextoDoBingo {
  agora(): number
  randomId(): string
  sorteio: Sorteio
  conexaoDe(playerId: string): string | null
  nomeDe(playerId: string): string
  quemJoga(): readonly LugarNaRodada[]
}

interface NaMesa {
  quem: string
  nome: string
  cartelas: CartelaDoBingo[]
  /** Só volta a poder gritar com esta quantidade de bolas na mesa. */
  caladaAte: number
}

interface Dono extends NaMesa, LugarNaRodada {
  sorte: number
  preco: number
  /** Está com a tela aberta agora: se não, a casa grita por ele. */
  presente: boolean
  conta: DonaDasFichas | null
}

interface Vencedor {
  quem: string
  nome: string
  /** Quantas cartelas dele fecharam: no empate, cada cartela conta. */
  cartelas: number
  bola: number
}

interface Mesa extends LugarDaMesa, RelogioDaVenda {
  propId: string | null
  rodada: string
  regras: RegrasDaMesa
  /** Como as fichas valiam quando a rodada começou. */
  modo: ModoDasFichas
  fase: FaseDoBingo
  donos: Map<string, Dono>
  robos: NaMesa[]
  vale: PremiosDaRodada
  premio: PremioDoBingo
  sairam: number[]
  /** Horas do relógio da mesa. */
  bolaEm: number
  podeCantarEm: number
  fimDaFase: number
  /** Quanto tempo a mesa passou em pausa, e desde quando está. */
  atraso: number
  parouEm: number | null
  gritos: number
  grito: (GritoNaTela & { de: string }) | null
  /** Só quem gritou tarde vê o próprio recado. */
  tardes: Map<string, GritoNaTela>
  vencedores: Record<PremioDoBingo, Vencedor[]>
  /** Os prêmios que já passaram pela conferência: só estes se pagam. */
  conferidos: Set<PremioDoBingo>
  /** Quando cada robô, e a casa por quem caiu, vai gritar. */
  agendados: Map<string, number>
  encerrar: boolean
  encerrada: boolean
  contas: ReadonlyMap<string, ContaNaTela>
  levaram: ReadonlySet<string>
}

export interface BingoNoHost {
  /** As regras de agora da peça. Sem elas não há mesa. */
  regras(lugar: LugarDaMesa, regras: RegrasDaMesa): void
  /** As mesas em que uma rodada corre: a sessão olha a cena de cada uma. */
  correndo(): LugarDaMesa[]
  /** A cena entrou em pausa, ou saiu dela. */
  segurar(lugar: LugarDaMesa, parada: boolean): void
  /** A compra já conferida. De rodada que passou não vale nada: só repete a foto de agora. */
  comprar(quem: string, msg: Pick<BingoCartelasMessage, 'sessao' | 'rodada' | 'quantas' | 'sorte' | 'preco'>): void
  gritar(quem: string, msg: Pick<BingoGritarMessage, 'sessao' | 'rodada' | 'premio'>): void
  sentarOMestre(lugar: LugarDaMesa & { propId: string | null }): void
  levantarOMestre(): void
  cantar(lugar: LugarDaMesa): void
  comecar(lugar: LugarDaMesa): void
  encerrar(lugar: LugarDaMesa): void
  /** O globo em que esta conta tem cartela numa rodada que corre valendo fichas: elas não se gastam em outro lugar. `null` = livre. */
  presaEm(de: string): LugarDaMesa | null
  mesasQueMudaram(): SaidaDoBingo[]
  /** Em quanto tempo há o que fazer. `null` = nada corre. */
  espera(): number | null
  /** Anda o que venceu: a bola, o grito do robô, o fim da conferência. Devolve o que só a sessão pode fazer. */
  passo(): ServicoDoBingo | null
  /** A venda fechou com estes, já conferidos. Ninguém = a rodada não começa. */
  vender(servico: LugarDaMesa, modo: ModoDasFichas, jogam: ReadonlyMap<string, DonaDasFichas | null>): void
  /** A rodada foi paga: as fichas de cada uma, e quem levou o item. */
  pagou(servico: LugarDaMesa, contas: ReadonlyMap<string, ContaNaTela>, levaram: ReadonlySet<string>): void
  /** O mapa não aceitou: a rodada não aconteceu. */
  anular(lugar: LugarDaMesa): void
  aoVivo(lugar: LugarDaMesa & { playerId: string }): BingoAoVivo | null
  /** Onde o mestre está sentado. */
  mestre(): LugarNaRodada | null
}

const OLHA_DE_NOVO_MS = 1_000
const TODAS: readonly number[] = Array.from({ length: NUMEROS }, (_, i) => i + 1)
const semPremios = (): Record<PremioDoBingo, Vencedor[]> => ({ linha: [], bingo: [] })

export function criarBingoNoHost(ctx: ContextoDoBingo): BingoNoHost {
  const mesas = new Map<string, Mesa>()
  const regrasDe = new Map<string, RegrasDaMesa>()
  let assento: LugarNaRodada | null = null
  /** O que cada sessão já recebeu, e por qual conexão: conexão nova recebe tudo outra vez. */
  const enviado = new Map<string, { conexao: string; estado: string; conta: string | null }>()

  const zerada = (): Omit<Mesa, 'mapId' | 'pinId' | 'propId' | 'regras'> => ({
    ...vendaSemRelogio(), rodada: ctx.randomId(), modo: 'mentira', fase: 'aberta', donos: new Map(), robos: [], vale: { linha: 0, bingo: 0 }, premio: 'linha', sairam: [], bolaEm: 0, podeCantarEm: 0, fimDaFase: 0,
    atraso: 0, parouEm: null, gritos: 0, grito: null, tardes: new Map(), vencedores: semPremios(), conferidos: new Set(), agendados: new Map(), encerrar: false, encerrada: false, contas: new Map(), levaram: new Set(),
  })
  const outraRodada = (mesa: Mesa): void => void Object.assign(mesa, zerada())

  const relogio = (mesa: Mesa): number => (mesa.parouEm ?? ctx.agora()) - mesa.atraso
  const corre = ({ fase }: Mesa): boolean => fase === 'cantando' || fase === 'conferindo'
  /** O mestre joga no lugar de um robô: a cartela dele não soma ao prêmio. */
  const deGente = (mesa: Mesa): Dono[] => [...mesa.donos.values()].filter(({ quem }) => quem !== MESTRE_NO_BINGO)
  const quantasCartelas = (donos: readonly Dono[]): number => donos.reduce((soma, { cartelas }) => soma + cartelas.length, 0)
  const valeAgora = (mesa: Mesa): PremiosDaRodada => {
    const { deGraca, sala, preco, nivel } = mesa.regras
    return deGraca ? { linha: 0, bingo: 0 } : premiosDaRodada(cartelasNaRodada(sala, quantasCartelas(deGente(mesa))), preco, nivel)
  }

  /** O mestre só canta com alguém olhando: com a sala vazia, a máquina termina a rodada e solta as fichas presas. */
  const cantaOMestre = (mesa: Mesa): boolean => mesa.regras.mestreCanta && ([...mesa.donos.values()].some(({ presente }) => presente) || estaNaMesa(mesa))
  const estaNaMesa = (mesa: LugarDaMesa): boolean => assento !== null && chaveDaMesa(assento) === chaveDaMesa(mesa)

  /** Quando a fase de agora vence, no relógio da mesa. `null` = espera alguém. */
  const venceEm = (mesa: Mesa): number | null => {
    if (mesa.fase === 'aberta') return fechaEm(mesa, PRONTOS_MS)
    if (mesa.fase !== 'cantando') return mesa.fimDaFase
    if (mesa.sairam.length === NUMEROS) return mesa.bolaEm + SEM_GRITO_MS
    if (cantaOMestre(mesa)) return null
    return Math.max(mesa.podeCantarEm, mesa.sairam.length === 0 ? 0 : mesa.bolaEm + vaoMs(mesa.premio, mesa.sairam.length, mesa.regras.ritmo))
  }
  const cantaDesde = (mesa: Mesa): number => Math.max(mesa.podeCantarEm, mesa.bolaEm + ENTRE_TOQUES_MS)

  /** Em que bola a melhor cartela dele fechou, e quantas fecharam com ela. */
  const fechamento = ({ sairam, premio }: Mesa, { cartelas }: NaMesa): { bola: number; quantas: number } | null => {
    const fechos = cartelas.flatMap((cartela) => fechouNa(cartela, sairam, premio) ?? [])
    if (fechos.length === 0) return null
    const naUltima = fechos.filter((bola) => bola === sairam.length).length
    return naUltima > 0 ? { bola: sairam.length, quantas: naUltima } : { bola: Math.min(...fechos), quantas: fechos.length }
  }

  /** O robô que fechou grita depois de ler a bola; a casa faz o mesmo por quem não está com a tela aberta. */
  const agendar = (mesa: Mesa): void => {
    for (const { quem, presente } of mesa.donos.values()) if (presente) mesa.agendados.delete(quem)
    for (const alguem of [...mesa.robos, ...[...mesa.donos.values()].filter(({ presente }) => !presente)]) {
      if (mesa.agendados.has(alguem.quem) || mesa.vencedores[mesa.premio].some(({ quem }) => quem === alguem.quem)) continue
      const fechou = fechamento(mesa, alguem)
      // Com alguém já sendo conferido, só quem fechou com a mesma bola ainda reparte.
      if (fechou === null || (mesa.fase === 'conferindo' && fechou.bola !== mesa.sairam.length)) continue
      const demora = atrasoDoRobo(vaoMs(mesa.premio, mesa.sairam.length, mesa.regras.ritmo), ctx.sorteio())
      mesa.agendados.set(alguem.quem, Math.max(relogio(mesa), mesa.bolaEm + demora))
    }
  }

  /** As mesas de agora: quem sentou, quem saiu, quem caiu e o relógio que isso muda. Chamar de novo dá no mesmo. */
  const acertar = (): Map<Mesa, LugarNaRodada[]> => {
    const porMesa = new Map<Mesa, LugarNaRodada[]>()
    for (const lugar of [...ctx.quemJoga(), ...(assento === null ? [] : [assento])]) {
      const chave = chaveDaMesa(lugar)
      const regras = regrasDe.get(chave)
      if (regras === undefined) continue
      let mesa = mesas.get(chave)
      if (mesa === undefined) {
        mesa = { mapId: lugar.mapId, pinId: lugar.pinId, propId: lugar.propId, regras, ...zerada() }
        mesas.set(chave, mesa)
      }
      porMesa.set(mesa, [...(porMesa.get(mesa) ?? []), lugar])
    }
    const sessoes = new Set([...porMesa.values()].flat().map(({ sessao }) => sessao))
    for (const sessao of enviado.keys()) if (!sessoes.has(sessao)) enviado.delete(sessao)
    for (const [chave, mesa] of mesas) {
      const lugares = porMesa.get(mesa) ?? []
      const regras = regrasDe.get(chave) ?? mesa.regras
      if (lugares.length === 0 && !corre(mesa)) {
        mesas.delete(chave)
        regrasDe.delete(chave)
        continue
      }
      if (mesa.fase === 'aberta') {
        mesa.regras = regras
        for (const [quem, dono] of mesa.donos) {
          const lugar = lugares.find((um) => um.playerId === quem && um.sessao === dono.sessao)
          if (lugar === undefined) mesa.donos.delete(quem)
          else mesa.donos.set(quem, { ...dono, ...lugar, presente: lugar.conectada })
        }
        acertarAVenda(mesa, ctx.agora(), lugares, (quem) => mesa.donos.has(quem))
        continue
      }
      // O dinheiro é o da venda; o jeito de cantar é o de agora.
      const { mestreCanta, ritmo, mostraFaltas, castigo } = regras
      mesa.regras = { ...mesa.regras, mestreCanta, ritmo, mostraFaltas, castigo }
      for (const dono of mesa.donos.values()) {
        const lugar = lugares.find(({ playerId, tokenId }) => playerId === dono.quem && tokenId === dono.tokenId)
        dono.presente = lugar !== undefined && lugar.jogando && lugar.conectada
        if (lugar !== undefined) dono.sessao = lugar.sessao
      }
      if (corre(mesa)) agendar(mesa)
    }
    return porMesa
  }

  const mesaEm = (lugar: LugarDaMesa): Mesa | undefined => mesas.get(chaveDaMesa(lugar))

  const mesaDe = (quem: string, { sessao, rodada }: { sessao: string; rodada: string }): { mesa: Mesa; lugar: LugarNaRodada } | null => {
    for (const [mesa, lugares] of acertar()) {
      const lugar = lugares.find((um) => um.playerId === quem && um.sessao === sessao)
      if (lugar === undefined) continue
      if (mesa.rodada === rodada) return { mesa, lugar }
    }
    // O pedido é de uma rodada que já passou: a página ouve a foto de agora outra vez.
    const antes = enviado.get(sessao)
    if (antes !== undefined) enviado.set(sessao, { ...antes, estado: '' })
    return null
  }

  const anunciar = (mesa: Mesa, { quem, nome }: NaMesa, premio: PremioDoBingo, deu: GritoNaTela['deu']): void => {
    mesa.gritos += 1
    const grito = { n: mesa.gritos, quem: nome, premio, deu }
    if (deu === 'tarde') {
      mesa.tardes.set(quem, grito)
      return
    }
    mesa.tardes.delete(quem)
    mesa.grito = { ...grito, de: quem }
  }

  const gritou = (mesa: Mesa, alguem: NaMesa): void => {
    const bolas = mesa.sairam.length
    const fechou = fechamento(mesa, alguem)
    const deu = julgarGrito(fechou?.bola ?? null, bolas, mesa.fase === 'conferindo')
    anunciar(mesa, alguem, mesa.premio, deu)
    if (deu === 'toa') alguem.caladaAte = bolas + mesa.regras.castigo
    if (deu !== 'certo' || fechou === null) return
    mesa.vencedores[mesa.premio].push({ quem: alguem.quem, nome: alguem.nome, cartelas: fechou.quantas, bola: bolas })
    if (mesa.fase === 'conferindo') return
    mesa.fase = 'conferindo'
    mesa.fimDaFase = relogio(mesa) + CONFERE_MS
    // Quem ia gritar por ter fechado antes perdeu a vez.
    mesa.agendados.clear()
    agendar(mesa)
  }

  const cantar = (mesa: Mesa): void => {
    const saiu = new Set(mesa.sairam)
    const noGlobo = TODAS.filter((numero) => !saiu.has(numero))
    mesa.sairam = [...mesa.sairam, noGlobo[sortearInteiro(ctx.sorteio, noGlobo.length)]]
    mesa.bolaEm = relogio(mesa)
    agendar(mesa)
  }

  /** Chegou a vez de quem estava agendado: o robô, ou a casa por quem caiu. */
  const gritarPor = (mesa: Mesa, quem: string): void => {
    const alguem = mesa.donos.get(quem) ?? mesa.robos.find((robo) => robo.quem === quem)
    mesa.agendados.delete(quem)
    if (alguem !== undefined) gritou(mesa, alguem)
  }

  /**
   * A rodada fecha agora. O grito em conferência já foi julgado certo, e a sala já leu o nome: esse prêmio é pago, e quem ia
   * repartir grita antes de fechar.
   */
  const fechar = (mesa: Mesa): void => {
    if (mesa.fase === 'conferindo') {
      for (const quem of [...mesa.agendados.keys()]) gritarPor(mesa, quem)
      mesa.conferidos.add(mesa.premio)
    }
    mesa.encerrar = true
  }
  /** Fechou antes da hora, e as cartelas voltam. Com o bingo conferido a rodada acabou como sempre. */
  const cortada = (mesa: Mesa): boolean => mesa.encerrar && !mesa.conferidos.has('bingo')

  /** O que ele ganhou num prêmio já conferido. `null` = não foi dele. */
  const ganhouEm = (mesa: Mesa, quem: string, premio: PremioDoBingo): { fichas: number; relampago: number } | null => {
    const todos = mesa.vencedores[premio]
    const dele = todos.find((um) => um.quem === quem)
    if (dele === undefined || !mesa.conferidos.has(premio)) return null
    const relampago = premio === 'bingo' && dele.bola <= RELAMPAGO.ate && !mesa.regras.deGraca ? RELAMPAGO.paga * mesa.regras.preco * dele.cartelas : 0
    return { fichas: repartir(mesa.vale[premio], dele.cartelas, todos.reduce((soma, { cartelas }) => soma + cartelas, 0)), relampago }
  }

  const contaDe = (mesa: Mesa, { quem, cartelas }: Dono): MeuNoBingo => {
    const [linha, bingo] = [ganhouEm(mesa, quem, 'linha'), ganhouEm(mesa, quem, 'bingo')]
    return {
      custo: mesa.regras.deGraca || cortada(mesa) || mesa.encerrada ? 0 : cartelas.length * mesa.regras.preco,
      ...(linha === null ? {} : { linha: linha.fichas }),
      ...(bingo === null ? {} : { bingo: bingo.fichas }),
      ...(bingo === null || bingo.relampago === 0 ? {} : { relampago: bingo.relampago }),
      ...(mesa.levaram.has(quem) ? { levouOPremio: true as const } : {}),
    }
  }

  /** Quem está mais perto, gente primeiro. A lista é curta de propósito: inteira, contaria o tamanho da sala. */
  const quemEstaPerto = (mesa: Mesa, quem: string): FotoDoBingo['faltas'] => {
    const saiu = new Set(mesa.sairam)
    const quantas = (alguem: NaMesa) => ({ nome: alguem.nome, n: Math.min(...alguem.cartelas.map((cartela) => faltam(cartela, saiu, mesa.premio))) })
    const [gente, robos] = [[...mesa.donos.values()].filter((dono) => dono.quem !== quem), mesa.robos].map((todos) => todos.map(quantas).sort((a, b) => a.n - b.n))
    return [...gente, ...robos].slice(0, Math.max(3, Math.min(gente.length, NOMES_NA_FOTO))).sort((a, b) => a.n - b.n)
  }

  /** O último grito que chega a esta pessoa: o da sala, ou o dela que veio tarde. */
  const oQueOuviu = ({ grito, tardes }: Mesa, quem: string): GritoNaTela | null => {
    const tarde = tardes.get(quem)
    if (tarde !== undefined && tarde.n > (grito?.n ?? 0)) return { ...tarde, seu: true }
    return grito === null ? null : { n: grito.n, quem: grito.quem, premio: grito.premio, deu: grito.deu, ...(grito.de === quem ? { seu: true as const } : {}) }
  }

  /** A rodada como esta pessoa a pode ver. */
  const fotoDe = (mesa: Mesa, lugares: readonly LugarNaRodada[], { playerId, jogando }: Pick<LugarNaRodada, 'playerId' | 'jogando'>): FotoDoBingo => {
    const { regras, fase, sairam, vencedores } = mesa
    const dono = mesa.donos.get(playerId)
    const publica: FotoDoBingo = {
      rodada: mesa.rodada, fase, preco: regras.preco, vale: fase === 'aberta' ? valeAgora(mesa) : mesa.vale, premio: mesa.premio, sairam: [], ganhou: {}, prontos: mesa.donos.size,
      naMesa: new Set([...mesa.donos.keys(), ...lugares.flatMap((lugar) => (lugar.jogando && lugar.conectada ? [lugar.playerId] : []))]).size,
      ...(regras.deGraca ? { deGraca: true as const } : {}),
      ...(regras.ritmo === 'normal' ? {} : { ritmo: regras.ritmo }),
      ...(mesa.parouEm !== null || (fase === 'aberta' && mesa.parada) ? { parada: true as const } : {}),
      ...(mesa.encerrada ? { encerrada: true as const } : {}),
    }
    // A convidada sabe que há uma rodada; o resto só depois de entrar.
    if (!jogando) return publica
    const calada = dono === undefined || sairam.length === NUMEROS ? 0 : dono.caladaAte - sairam.length
    const quemGanhou = (premio: PremioDoBingo): QuemGanhou | null => {
      const nomes = [...new Set(vencedores[premio].map(({ nome }) => nome))].slice(0, NOMES_NA_FOTO)
      if (nomes.length === 0) return null
      return { nomes, bola: vencedores[premio][0].bola, ...(vencedores[premio].some(({ quem }) => quem === playerId) ? { seu: true as const } : {}) }
    }
    const [linha, bingo, ouviu] = [quemGanhou('linha'), quemGanhou('bingo'), oQueOuviu(mesa, playerId)]
    return {
      ...publica, sairam, ganhou: { ...(linha === null ? {} : { linha }), ...(bingo === null ? {} : { bingo }) },
      ...(dono === undefined ? {} : { minhas: dono.cartelas, sorte: dono.sorte }),
      ...(dono === undefined || fase === 'aberta' ? {} : { meu: contaDe(mesa, dono) }),
      ...(calada > 0 ? { calada } : {}),
      ...(ouviu === null ? {} : { grito: ouviu }),
      ...(regras.mostraFaltas && corre(mesa) ? { faltas: quemEstaPerto(mesa, playerId) } : {}),
      ...(fase === 'cantando' && sairam.length < NUMEROS && cantaOMestre(mesa) ? { mestreCanta: true as const } : {}),
    }
  }

  /** O que falta mandar a este lugar. Não anota nada: quem manda (`mesasQueMudaram`) anota. */
  const porMandar = (mesa: Mesa, lugares: readonly LugarNaRodada[], lugar: LugarNaRodada, conexao: string) => {
    const guardado = enviado.get(lugar.sessao)
    const antes = guardado?.conexao === conexao ? guardado : null
    const foto = fotoDe(mesa, lugares, lugar)
    const vence = venceEm(mesa)
    const conta = mesa.contas.get(lugar.playerId)
    const estado = JSON.stringify([foto, vence, foto.sairam.length === 0 ? null : mesa.bolaEm])
    if (antes?.estado === estado) return null
    const msg: BingoHostMessage = {
      type: 'bingo.mesa', sessao: lugar.sessao, mesa: foto,
      ...(vence === null || mesa.parouEm !== null ? {} : { faltaMs: tempoNoFio(vence - relogio(mesa)) }),
      ...(foto.sairam.length === 0 ? {} : { desdeMs: tempoNoFio(relogio(mesa) - mesa.bolaEm) }),
      // A conta vai uma vez: depois dela vale a da peça, que pode já ter mudado. Conexão nova já recebeu a peça com a de agora.
      ...(conta === undefined || antes === null || antes.conta === mesa.rodada ? {} : { conta }),
    }
    return { sessao: lugar.sessao, msg, conexao, estado, conta: conta === undefined ? (antes?.conta ?? null) : mesa.rodada }
  }

  const porMandarATodos = () =>
    [...acertar()].flatMap(([mesa, lugares]) =>
      lugares.flatMap((lugar) => {
        const conexao = ctx.conexaoDe(lugar.playerId)
        const falta = conexao === null ? null : porMandar(mesa, lugares, lugar, conexao)
        return falta === null ? [] : [falta]
      }),
    )

  const servicoDe = (mesa: Mesa) => ({ mapId: mesa.mapId, pinId: mesa.pinId, propId: mesa.propId, rodada: mesa.rodada, deGraca: mesa.regras.deGraca })
  const pagar = (mesa: Mesa): ServicoDoBingo => ({
    ...servicoDe(mesa), tipo: 'pagar', modo: mesa.modo,
    contas: deGente(mesa).map((dono) => ({ playerId: dono.quem, tokenId: dono.tokenId, conta: dono.conta, meu: contaDe(mesa, dono) })),
  })

  /** O primeiro que grita entre os agendados. */
  const proximoGrito = (mesa: Mesa): { quem: string; em: number } | null =>
    [...mesa.agendados].reduce<{ quem: string; em: number } | null>((menor, [quem, em]) => (menor === null || em < menor.em ? { quem, em } : menor), null)

  /** Faz UMA coisa que já venceu nesta mesa. `null` = nada venceu; `'andou'` = pode haver mais. */
  const andar = (mesa: Mesa): ServicoDoBingo | 'andou' | null => {
    if (mesa.encerrar) return pagar(mesa)
    if (mesa.parouEm !== null) return null
    const hora = relogio(mesa)
    const grito = corre(mesa) ? proximoGrito(mesa) : null
    if (grito !== null && grito.em <= hora) {
      gritarPor(mesa, grito.quem)
      return 'andou'
    }
    const vence = venceEm(mesa)
    if (vence === null || vence > hora) return null
    if (mesa.fase === 'aberta') {
      return { ...servicoDe(mesa), tipo: 'vender', cartelas: deGente(mesa).map((dono) => ({ ...dono, cartelas: dono.cartelas.length })) }
    }
    if (mesa.fase === 'fim') {
      outraRodada(mesa)
      return 'andou'
    }
    if (mesa.fase === 'cantando') {
      if (mesa.sairam.length === NUMEROS) return pagar(mesa)
      cantar(mesa)
      return 'andou'
    }
    mesa.conferidos.add(mesa.premio)
    if (mesa.premio === 'bingo') return pagar(mesa)
    // A linha está paga: o mesmo globo segue para a cartela cheia.
    Object.assign(mesa, { fase: 'cantando', premio: 'bingo', podeCantarEm: hora + RESPIRO_MS })
    mesa.agendados.clear()
    mesa.tardes.clear()
    return 'andou'
  }

  return {
    regras: (lugar, regras) => void regrasDe.set(chaveDaMesa(lugar), regras),
    correndo: () => [...mesas.values()].filter(corre).map(({ mapId, pinId }) => ({ mapId, pinId })),

    segurar(lugar, parada) {
      const mesa = mesaEm(lugar)
      if (mesa === undefined || !corre(mesa) || parada === (mesa.parouEm !== null)) return
      if (mesa.parouEm !== null) mesa.atraso += ctx.agora() - mesa.parouEm
      mesa.parouEm = parada ? ctx.agora() : null
    },

    comprar(quem, { sessao, rodada, quantas, sorte, preco }) {
      const achada = mesaDe(quem, { sessao, rodada })
      if (achada === null || achada.mesa.fase !== 'aberta') return
      const { mesa, lugar } = achada
      const antes = mesa.donos.get(quem)
      if (quantas === 0) mesa.donos.delete(quem)
      if (quantas === 0 || (antes !== undefined && antes.sorte === sorte && antes.cartelas.length === quantas && antes.preco === preco)) return
      const ficam = antes?.sorte === sorte ? antes.cartelas.slice(0, quantas) : []
      const novas = Array.from({ length: quantas - ficam.length }, () => sortearCartela(ctx.sorteio))
      mesa.donos.set(quem, { ...lugar, quem, nome: quem === MESTRE_NO_BINGO ? 'O mestre' : ctx.nomeDe(quem), cartelas: [...ficam, ...novas], sorte, preco, caladaAte: 0, presente: true, conta: null })
      // Quem acabou de mexer ganha o tempo inteiro de olhar.
      mesa.prontosDesde = null
    },

    gritar(quem, { sessao, rodada, premio }) {
      const mesa = mesaDe(quem, { sessao, rodada })?.mesa
      const dono = mesa?.donos.get(quem)
      if (mesa === undefined || dono === undefined || !corre(mesa) || mesa.parouEm !== null || mesa.sairam.length === 0) return
      if (mesa.vencedores[mesa.premio].some((um) => um.quem === quem)) return
      if (premio !== mesa.premio) return anunciar(mesa, dono, premio, 'tarde')
      if (dono.caladaAte > mesa.sairam.length && mesa.sairam.length < NUMEROS) return
      gritou(mesa, dono)
    },

    sentarOMestre({ mapId, pinId, propId }) {
      assento = { playerId: MESTRE_NO_BINGO, sessao: `${MESTRE_NO_BINGO} ${chaveDaMesa({ mapId, pinId })}`, tokenId: '', mapId, pinId, propId, chamada: true, jogando: true, conectada: true }
    },
    levantarOMestre: () => void (assento = null),
    mestre: () => assento,

    cantar(lugar) {
      acertar()
      const mesa = mesaEm(lugar)
      if (mesa?.fase !== 'cantando' || !mesa.regras.mestreCanta || mesa.parouEm !== null || mesa.sairam.length === NUMEROS) return
      if (relogio(mesa) >= cantaDesde(mesa)) cantar(mesa)
    },

    comecar(lugar) {
      acertar()
      const mesa = mesaEm(lugar)
      if (mesa?.fase !== 'aberta' || mesa.donos.size === 0) return
      Object.assign(mesa, { limite: ctx.agora(), parada: false, naoAntesDe: 0 })
    },

    encerrar(lugar) {
      const mesa = mesaEm(lugar)
      if (mesa !== undefined && corre(mesa)) fechar(mesa)
      else if (mesa?.fase === 'aberta') outraRodada(mesa)
    },

    presaEm: (de) => [...mesas.values()].find((mesa) => corre(mesa) && [...mesa.donos.values()].some(({ conta }) => conta?.de === de)) ?? null,

    mesasQueMudaram() {
      return porMandarATodos().map(({ sessao, msg, ...recebeu }) => {
        enviado.set(sessao, recebeu)
        return { clientId: recebeu.conexao, msg }
      })
    },

    espera() {
      if (porMandarATodos().length > 0) return 0
      const esperas = [...mesas.values()].flatMap((mesa) => {
        if (mesa.encerrar) return [0]
        // Em pausa ninguém avisa a hora de voltar: olha de novo.
        if (mesa.parouEm !== null) return [OLHA_DE_NOVO_MS]
        const proxima = Math.min(venceEm(mesa) ?? Infinity, corre(mesa) ? (proximoGrito(mesa)?.em ?? Infinity) : Infinity)
        return proxima === Infinity ? [] : [Math.max(0, proxima - relogio(mesa))]
      })
      return esperas.length === 0 ? null : Math.min(...esperas)
    },

    passo() {
      acertar()
      for (const mesa of mesas.values()) {
        // Uma coisa por passo: a página recebe cada momento, e o relógio que atrasou não canta duas bolas juntas.
        const feito = andar(mesa)
        if (feito === 'andou') return null
        if (feito !== null) return feito
      }
      return null
    },

    vender(servico, modo, jogam) {
      const mesa = mesaEm(servico)
      if (mesa?.fase !== 'aberta') return
      for (const [quem, dono] of mesa.donos) {
        const conta = jogam.get(quem)
        if (quem !== MESTRE_NO_BINGO && conta === undefined) mesa.donos.delete(quem)
        else dono.conta = conta ?? null
      }
      if (mesa.donos.size === 0) return outraRodada(mesa)
      const nomes = nomesDoSalao(Math.max(0, mesa.regras.sala - quantasCartelas([...mesa.donos.values()])), new Set([...mesa.donos.values()].map(({ nome }) => nome)), ctx.sorteio)
      mesa.robos = nomes.map((nome) => ({ quem: `@${nome}`, nome, cartelas: [sortearCartela(ctx.sorteio)], caladaAte: 0 }))
      mesa.vale = valeAgora(mesa)
      Object.assign(mesa, { modo, fase: 'cantando', podeCantarEm: relogio(mesa) + RESPIRO_MS })
    },

    pagou(servico, contas, levaram) {
      const mesa = mesaEm(servico)
      if (mesa === undefined || !corre(mesa)) return
      // A pausa não segura o resultado.
      const hora = relogio(mesa)
      Object.assign(mesa, { contas, levaram, encerrada: cortada(mesa), encerrar: false, fase: 'fim', atraso: ctx.agora() - hora, parouEm: null, fimDaFase: hora + FIM_MS })
    },

    anular(lugar) {
      const mesa = mesaEm(lugar)
      if (mesa !== undefined) outraRodada(mesa)
    },

    aoVivo(lugar) {
      const mesa = mesaEm(lugar)
      if (mesa === undefined) return null
      const lugares = [...ctx.quemJoga(), ...(assento === null ? [] : [assento])].filter((um) => chaveDaMesa(um) === chaveDaMesa(mesa))
      const vence = venceEm(mesa)
      const naHora = (hora: number): number => hora + mesa.atraso
      return {
        confirmou: mesa.fase !== 'fim' && mesa.donos.has(lugar.playerId),
        sentado: estaNaMesa(mesa),
        mesa: fotoDe(mesa, lugares, { playerId: MESTRE_NO_BINGO, jogando: true }),
        ...(vence === null || mesa.parouEm !== null ? {} : { proximaEm: naHora(vence) }),
        ...(mesa.sairam.length === 0 || mesa.parouEm !== null ? {} : { desde: naHora(mesa.bolaEm) }),
        ...(mesa.fase === 'cantando' && mesa.regras.mestreCanta && mesa.parouEm === null && mesa.sairam.length < NUMEROS ? { cantaDesde: naHora(cantaDesde(mesa)) } : {}),
      }
    },
  }
}
