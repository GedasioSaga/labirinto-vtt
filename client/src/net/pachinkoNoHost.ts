import { sortearInteiro, type Sorteio } from '../lib/jogosDeMesa/sorteio'
import { MULTIPLOS_DA_APOSTA, type MinigameCassino } from '../minigames/cassino/tipos'
import { contaDaFicha, modoDasFichas, quintosDaConta } from '../regras/cassino/fichas'
import type { TamanhoDaFesta } from '../regras/cassino/maquinas'
import type { NivelDoCassino } from '../regras/cassino/niveis'
import { sortearGiro } from '../regras/cassino/pachinko/casa'
import { andarTrecho, conferencia, festaDeVolta, maquinaVazia, soAFesta, vazia, type EstadoDaMaquina, type EventoDaMaquina, type FestaNaMesa } from '../regras/cassino/pachinko/maquina'
import { escolhasDoPachinko, type EscolhasDoPachinko } from '../regras/cassino/pachinko/opcoes'
import type { Token } from '../types/map'
import type { CassinoDaCena, ContaDoCassino, FestaGuardada, ModoDasFichas } from '../types/mapa/cassino'
import type { LugarNaRodada } from './esperaDaRodada'
import type { CassinoMotivoDaRecusa, ContaNaTela } from './protocoloDoCassino'
import { estadoNoFio, type PachinkoAndarMessage, type PachinkoHostMessage, type PachinkoTrechoMessage, type PedidoDeTrecho } from './protocoloDoPachinko'

/**
 * O PACHINKO, lado do mestre: uma máquina por pessoa, com as bolas, os três números e a festa. Puro e síncrono como o
 * `cassinoNoHost`, que diz quem está em cada peça; quem confere o mundo e grava é a sessão (`sessao/pachinkoNaSessao.ts`).
 *
 * A MÁQUINA SÓ ANDA QUANDO A PÁGINA PEDE, um trecho de cada vez. Ela diz a força; a semente se sorteia depois. Quem cai deixa a
 * máquina parada como estava, e volta pela foto. Quem sai de vez não leva a bola ruim de volta: a máquina sem dona acaba sozinha as
 * bolas e os giros que faltam, aqui, e aí grava.
 *
 * A FESTA NÃO ANDA SEM ELA: quem não pode lançar (a pausa, a distância, nenhuma ficha para a próxima bola) vê cair o que já saiu, e
 * o portão aberto espera. Com só a festa na mesa as fichas dela ficam livres: é a hora de ir ao balcão.
 *
 * O DINHEIRO: `mapa` é quanto o mapa tem desta conta, como lido ou gravado por último. Grava-se a DIFERENÇA, por cima do que o
 * mapa disser na hora: o que o mestre mexer nas fichas dela no meio do jogo vale. A bola que ainda cai não conta na gravação; se o
 * programa do mestre fechar, ela não foi cobrada nem paga.
 */

export interface SaidaDoPachinko {
  clientId: string
  msg: PachinkoHostMessage
}

/** O que o mapa diz agora da peça e da ficha dela. */
export interface PecaDoPachinko {
  minigame: MinigameCassino
  cassino: CassinoDaCena | undefined
  token: Token
}

/** O que o MESTRE lê de cada máquina, do jeito que estava na última gravação. Nunca vai pela rede. */
export interface PachinkoAoVivo {
  bolas: number
  noMeio: number
  naFesta: boolean
}

/** O que falta pôr no mapa, numa gravação só. */
export interface GravacaoDoPachinko {
  id: number
  playerId: string
  tokenId: string
  mapId: string
  pinId: string
  propId: string | null
  conta: Pick<ContaDoCassino, 'de' | 'nome'>
  modo: ModoDasFichas
  /** Quanto somar ao que o mapa tem, em quintos de ficha. */
  soma: number
  festa: FestaGuardada | null
  /** A festa grande começou: o prêmio do Acervo sai agora. */
  item: boolean
  /** A maior festa que começou desde a última gravação. */
  tamanho: TamanhoDaFesta
}

export interface ContextoDoPachinko {
  agora(): number
  sorteio: Sorteio
  conexaoDe(playerId: string): string | null
  quemJoga(): readonly LugarNaRodada[]
}

export interface PachinkoNoHost {
  /** O que o mapa diz agora para quem está neste lugar. Sem máquina ainda, põe uma, com a festa que tenha ficado guardada. */
  acertar(lugar: LugarNaRodada, peca: PecaDoPachinko): void
  /**
   * O próximo trecho dela. `porQueNao` = por que ela não pode lançar agora: o que já saiu acaba de cair, e a festa espera. Uma
   * recusa = nada andou. Vazio = cedo demais: ela pede de novo.
   */
  andar(playerId: string, msg: Pick<PachinkoAndarMessage, 'sessao'> & PedidoDeTrecho, porQueNao?: CassinoMotivoDaRecusa | null): SaidaDoPachinko[] | CassinoMotivoDaRecusa
  /** A festa está na mesa dela. */
  naFesta(playerId: string): boolean
  /** O mestre apagou a máquina com ela aqui: o que corria acaba na hora, pela mesma conta de quem sai, e a mesa dela fica vazia ou só com a festa. */
  semPeca(lugar: LugarNaRodada): void
  /** A mesa da página não bate: a foto vai outra vez. */
  ver(playerId: string, sessao: string): void
  /** Passou de `CONFERE_A_CADA` trechos sem olhar o mundo inteiro. */
  faltaConferir(playerId: string): boolean
  conferida(playerId: string): void
  /** A foto para quem ainda não tem a mesa de agora. */
  fotosQueMudaram(): SaidaDoPachinko[]
  /** Em quanto tempo há o que fazer. `null` = nada corre. */
  espera(): number | null
  /** Uma gravação que venceu; continua por fazer até `gravou` ou `perdeu`. */
  porGravar(): GravacaoDoPachinko | null
  /** O mapa vai ficar com estes quintos na conta. `desfazer` = ele não aceitou: tudo como estava, e tenta de novo mais tarde. */
  gravou(gravacao: GravacaoDoPachinko, quintos: number, conta: ContaNaTela | null, levouOPremio: boolean): { outbound: SaidaDoPachinko[]; desfazer: () => void }
  /** A cena não existe mais: não há onde gravar. */
  perdeu(gravacao: GravacaoDoPachinko): void
  /** A máquina em que as fichas desta conta estão. `null` = livres. */
  presaEm(conta: string): Pick<LugarNaRodada, 'mapId' | 'pinId' | 'playerId'> | null
  aoVivo(lugar: Pick<LugarNaRodada, 'playerId' | 'sessao'>): PachinkoAoVivo | null
}

interface Maquina {
  id: number
  lugar: LugarNaRodada
  conta: Pick<ContaDoCassino, 'de' | 'nome'>
  modo: ModoDasFichas
  nivel: NivelDoCassino
  apostaMinima: number
  escolhas: EscolhasDoPachinko
  estado: EstadoDaMaquina
  /** Os três números do giro de agora. Fora do estado: a foto leva só os que já pararam. */
  sorteado: readonly [number, number, number]
  ultimo: PachinkoTrechoMessage | null
  /** Quando acaba, no relógio do mestre, o tempo dos trechos que já saíram. */
  ate: number
  mapa: number
  festaNoMapa: string
  /** Desde quando há o que gravar. */
  sujaDesde: number | null
  /** Gravar já nesta hora, sem esperar a vez. */
  gravaEm: number | null
  item: boolean
  tamanho: TamanhoDaFesta
  bolas: number
  noMeio: number
  /** O trecho em que se olhou o mundo inteiro pela última vez. */
  conferidaEm: number | null
  placar: PachinkoAoVivo
  /** O que a página tem: por qual conexão, em que sessão, com que regras. Vazio = manda a foto. */
  naTela: string
}

/** Quantos trechos a página pode ter à frente do relógio. */
const FOLGA_DE_TRECHOS = 3
const CONFERE_A_CADA = 10
const GRAVA_A_CADA_MS = 6_000
/** A página mostra o trecho até um segundo depois de recebê-lo: o mapa, a mochila e o painel não contam a festa antes dela. */
const APARECE_EM_MS = 1_500
/** Ninguém fica aqui para sempre: os giros guardados e a festa curta de uma máquina sem dona cabem com folga. */
const TRECHOS_SEM_DONA = 2_000

/** Os campos novos só quando dizem algo, e sempre nesta ordem: compara-se o texto com o do mapa, e a festa antiga não pode virar gravação à toa. */
const paraGuardar = ({ tipo, aberturas, entraram, valor, de, ganhou, trinca }: Omit<FestaNaMesa, 'passo'>): FestaGuardada => ({
  tipo, aberturas, entraram, valor,
  ...(de === aberturas ? {} : { de }),
  ...(ganhou === 0 ? {} : { ganhou }),
  ...(tipo === 'grande' || trinca === undefined ? {} : { trinca }),
})
const festaGuardada = ({ festa }: EstadoDaMaquina): FestaGuardada | null => (festa === null ? null : paraGuardar(festa))
/** As fichas sem a bola que ainda cai: ela não foi cobrada nem paga. */
const comABolaNoAr = ({ quintos, bolas, valor }: EstadoDaMaquina): number => quintos + bolas.length * valor
const parada = ({ bolas, reservas, giro }: EstadoDaMaquina): boolean => bolas.length === 0 && reservas === 0 && giro === null
/** Algo cai, gira ou espera girar. A festa sozinha não corre: ela espera a próxima bola. */
const correndo = (estado: EstadoDaMaquina): boolean => !parada(estado) && !soAFesta(estado)
const porGravarEm = (maquina: Maquina): boolean => maquina.item || comABolaNoAr(maquina.estado) !== maquina.mapa || JSON.stringify(festaGuardada(maquina.estado)) !== maquina.festaNoMapa
const presa = (maquina: Maquina): boolean => correndo(maquina.estado) || porGravarEm(maquina)

const gravacaoDe = ({ id, lugar: { playerId, tokenId, mapId, pinId, propId }, conta, modo, estado, mapa, item, tamanho }: Maquina): GravacaoDoPachinko => ({
  id, playerId, tokenId, mapId, pinId, propId, conta, modo, soma: comABolaNoAr(estado) - mapa, festa: festaGuardada(estado), item, tamanho,
})

/** Duas festas numa conta só viram uma: a da máquina sem dona e a que saiu de um giro que ainda esperava. */
function juntarFestas(uma: FestaGuardada | null, outra: FestaGuardada | null): FestaGuardada | null {
  if (uma === null || outra === null) return uma ?? outra
  const [a, b] = [festaDeVolta(uma), festaDeVolta(outra)]
  return paraGuardar({ ...a, tipo: a.tipo === 'grande' ? a.tipo : b.tipo, aberturas: a.aberturas + b.aberturas, de: a.de + b.de, ganhou: a.ganhou + b.ganhou })
}

export function criarPachinkoNoHost(ctx: ContextoDoPachinko): PachinkoNoHost {
  const maquinas = new Map<string, Maquina>()
  /** Quem saiu deixou bola no ar, giro guardado ou conta por gravar. */
  const semDona = new Map<number, Maquina>()
  let ids = 0

  const largar = (maquina: Maquina): void => {
    maquinas.delete(maquina.lugar.playerId)
    if (!parada(maquina.estado) || porGravarEm(maquina)) semDona.set(maquina.id, maquina)
  }

  /** Quem saiu, trocou de peça ou foi expulsa já não tem lugar. Abrir de novo a mesma peça continua na mesma máquina. */
  const lugaresDeAgora = (): void => {
    const lugares = new Map(ctx.quemJoga().map((lugar) => [lugar.playerId, lugar]))
    for (const [playerId, maquina] of maquinas) {
      const lugar = lugares.get(playerId)
      const mesma = lugar !== undefined && lugar.mapId === maquina.lugar.mapId && lugar.pinId === maquina.lugar.pinId && lugar.tokenId === maquina.lugar.tokenId
      if (mesma) maquina.lugar = lugar
      else largar(maquina)
    }
  }

  const daSessao = (playerId: string, sessao: string): Maquina | null => {
    lugaresDeAgora()
    const maquina = maquinas.get(playerId)
    return maquina?.lugar.sessao === sessao ? maquina : null
  }

  const proximoNumero = (maquina: Maquina, numeros: number[]) => (): number => {
    const qual = maquina.estado.giro?.numeros.length ?? 0
    if (qual === 0) maquina.sorteado = sortearGiro(maquina.nivel, ctx.sorteio)
    numeros.push(maquina.sorteado[qual])
    return maquina.sorteado[qual]
  }

  const anotar = (maquina: Maquina, evento: EventoDaMaquina): void => {
    if (evento.tipo === 'soltou') maquina.bolas++
    if (evento.tipo === 'entrou' && evento.boca === 'meio') maquina.noMeio++
    if (evento.tipo !== 'festa') return
    maquina.item ||= evento.festa === 'grande'
    maquina.tamanho = evento.festa === 'grande' ? 'grande' : maquina.tamanho === 'grande' ? 'grande' : 'otimo'
    maquina.gravaEm = ctx.agora() + APARECE_EM_MS
  }

  const umTrecho = (maquina: Maquina, forca: number | null, valor: number, festaEspera: boolean): PachinkoTrechoMessage => {
    const { estado } = maquina
    const numeros: number[] = []
    const trecho = { n: estado.n + 1, semente: sortearInteiro(ctx.sorteio, 2 ** 32), forca, valor, quintos: estado.quintos, ...(festaEspera ? { festaEspera: true as const } : {}) }
    andarTrecho(estado, trecho, proximoNumero(maquina, numeros), (evento) => anotar(maquina, evento))
    return { type: 'pachinko.trecho', sessao: maquina.lugar.sessao, ...trecho, numeros, soma: conferencia(estado) }
  }

  /** Sem dona, a máquina acaba o que falta. A festa fica guardada para quando ela voltar. */
  const acabarSozinha = (maquina: Maquina): void => {
    const { estado } = maquina
    let guardada: FestaGuardada | null = null
    for (let trechos = 0; !parada(estado) && trechos < TRECHOS_SEM_DONA; trechos++) {
      // Com bola no ar o portão ainda pega: só depois da última a festa sai da mesa, e os giros guardados rodam.
      if (estado.bolas.length === 0 && estado.festa !== null) {
        guardada = juntarFestas(guardada, festaGuardada(estado))
        estado.festa = null
      }
      umTrecho(maquina, null, estado.valor, true)
    }
    const festa = juntarFestas(guardada, festaGuardada(estado))
    estado.festa = festa === null ? null : festaDeVolta(festa)
  }

  const venceEm = (maquina: Maquina): number | null => {
    if (!porGravarEm(maquina)) return null
    // A festa acabou de sair: nem a gravação de rotina a conta antes da tela dela.
    if (maquina.tamanho !== 'nada' && maquina.gravaEm !== null) return maquina.gravaEm
    return Math.min(maquina.gravaEm ?? Infinity, (maquina.sujaDesde ?? ctx.agora()) + GRAVA_A_CADA_MS)
  }

  const chaveDaTela = ({ lugar, escolhas }: Maquina, conexao: string): string => JSON.stringify([conexao, lugar.sessao, escolhas])
  const semFoto = () =>
    [...maquinas.values()].flatMap((maquina) => {
      const conexao = ctx.conexaoDe(maquina.lugar.playerId)
      return conexao === null || maquina.naTela === chaveDaTela(maquina, conexao) ? [] : [{ maquina, conexao }]
    })

  return {
    acertar(lugar, { minigame, cassino, token }) {
      lugaresDeAgora()
      const antes = maquinas.get(lugar.playerId)
      const conta = contaDaFicha(cassino, token)
      const escolhas = escolhasDoPachinko(minigame.pachinko)
      const modo = modoDasFichas(cassino)
      const festa = conta.pachinko?.[modo]?.festa ?? null
      const doMapa = { conta: { de: conta.de, nome: conta.nome }, modo, nivel: minigame.nivel, apostaMinima: minigame.apostaMinima }
      const festaNoMapa = JSON.stringify(festa)
      const mesmaConta = antes !== undefined && antes.conta.de === conta.de && antes.modo === modo
      const livre = antes !== undefined && !presa(antes)
      if (antes !== undefined && (!livre || (mesmaConta && !vazia(antes.estado)))) {
        // Correndo ou na festa, valem as regras com que a bola saiu. O que se ouve e se vê muda na hora, e as fichas que o mestre mexeu também.
        const { rastro, faisca, tique, suspense } = escolhas
        antes.escolhas = { ...antes.escolhas, rastro, faisca, tique, suspense }
        const livro: CassinoDaCena = { ...cassino, modo: antes.modo === 'moedas' ? 'moedas' : undefined }
        const agora = quintosDaConta(livro, livro.contas?.find(({ de }) => de === antes.conta.de) ?? antes.conta)
        // Parada, a página não pede trecho: só a foto leva as fichas novas.
        if (agora !== antes.mapa && !correndo(antes.estado)) antes.naTela = ''
        antes.estado.quintos = Math.max(0, antes.estado.quintos + agora - antes.mapa)
        antes.mapa = agora
        if (!livre) return
        Object.assign(antes, doMapa)
        if (antes.festaNoMapa === festaNoMapa) return
        // Outra tela com o mesmo personagem jogou a festa que esperava aqui: vale a do mapa.
        antes.estado.festa = festa === null ? null : festaDeVolta(festa)
        Object.assign(antes, { festaNoMapa, naTela: '' })
        return
      }
      const quintos = quintosDaConta(cassino, conta)
      if (antes !== undefined && mesmaConta && antes.mapa === quintos && antes.festaNoMapa === festaNoMapa && JSON.stringify(antes.escolhas) === JSON.stringify(escolhas)) {
        Object.assign(antes, doMapa)
        return
      }
      // Trocou de ficha ou de modo com giros guardados: eles acabam sozinhos, na conta de antes.
      const ficouPorGirar = antes !== undefined && !parada(antes.estado)
      if (antes !== undefined && ficouPorGirar) largar(antes)
      const { ritmo, peso, quique, folga, meio, lados, portao, aberturas } = escolhas
      const estado = maquinaVazia({ ritmo, peso, quique, folga, meio, lados, portao, aberturas }, festa?.valor ?? antes?.estado.valor ?? minigame.apostaMinima, quintos)
      estado.n = antes?.estado.n ?? 0
      if (festa !== null) estado.festa = festaDeVolta(festa)
      const placar: PachinkoAoVivo = { bolas: antes?.bolas ?? 0, noMeio: antes?.noMeio ?? 0, naFesta: festa !== null }
      maquinas.set(lugar.playerId, {
        ...doMapa, id: antes === undefined || ficouPorGirar ? ++ids : antes.id, lugar, escolhas, estado, sorteado: [1, 2, 3], ultimo: null, ate: 0, mapa: quintos, festaNoMapa, sujaDesde: null, gravaEm: null, item: false,
        tamanho: 'nada', bolas: placar.bolas, noMeio: placar.noMeio, conferidaEm: antes?.conferidaEm ?? null, placar, naTela: '',
      })
    },

    andar(playerId, { sessao, n, forca, valor }, porQueNao = null) {
      const maquina = daSessao(playerId, sessao)
      const conexao = ctx.conexaoDe(playerId)
      if (maquina === null || conexao === null) return []
      const { estado, ultimo } = maquina
      if (n === estado.n && ultimo !== null) return [{ clientId: conexao, msg: { ...ultimo, sessao } }]
      if (n !== estado.n + 1) {
        maquina.naTela = ''
        return []
      }
      if (porQueNao !== null && (forca !== null || soAFesta(estado))) return porQueNao
      const [agora, ritmoMs] = [ctx.agora(), estado.regras.ritmo * 10]
      if (maquina.ate - agora > FOLGA_DE_TRECHOS * ritmoMs) return []
      const livre = vazia(estado)
      if (livre && forca !== null && !MULTIPLOS_DA_APOSTA.some((vezes) => vezes * maquina.apostaMinima === valor)) return 'aposta'
      const preco = livre && forca !== null ? valor : estado.valor
      maquina.ate = Math.max(maquina.ate, agora) + ritmoMs
      maquina.ultimo = umTrecho(maquina, estado.quintos < preco ? null : forca, preco, porQueNao !== null)
      if (porGravarEm(maquina)) {
        maquina.sujaDesde ??= agora
        if (!correndo(estado)) maquina.gravaEm ??= agora + APARECE_EM_MS
      }
      return [{ clientId: conexao, msg: maquina.ultimo }]
    },

    naFesta: (playerId) => maquinas.get(playerId)?.estado.festa != null,

    semPeca(lugar) {
      lugaresDeAgora()
      const maquina = maquinas.get(lugar.playerId)
      if (maquina === undefined || parada(maquina.estado)) return
      acabarSozinha(maquina)
      Object.assign(maquina, { naTela: '', gravaEm: ctx.agora() })
    },

    ver(playerId, sessao) {
      const maquina = daSessao(playerId, sessao)
      if (maquina !== null) maquina.naTela = ''
    },

    faltaConferir(playerId) {
      const maquina = maquinas.get(playerId)
      return maquina === undefined || maquina.conferidaEm === null || maquina.estado.n - maquina.conferidaEm >= CONFERE_A_CADA
    },

    conferida(playerId) {
      const maquina = maquinas.get(playerId)
      if (maquina !== undefined) maquina.conferidaEm = maquina.estado.n
    },

    fotosQueMudaram() {
      lugaresDeAgora()
      return semFoto().map(({ maquina, conexao }) => {
        maquina.naTela = chaveDaTela(maquina, conexao)
        const { rastro, faisca, tique, suspense } = maquina.escolhas
        return { clientId: conexao, msg: { type: 'pachinko.mesa', sessao: maquina.lugar.sessao, estado: estadoNoFio(maquina.estado), efeitos: { rastro, faisca, tique, suspense } } }
      })
    },

    espera() {
      lugaresDeAgora()
      if (semFoto().length > 0) return 0
      const agora = ctx.agora()
      const horas = [...[...semDona.values()].map(({ gravaEm }) => gravaEm ?? agora), ...[...maquinas.values()].flatMap((maquina) => venceEm(maquina) ?? [])]
      return horas.length === 0 ? null : Math.max(0, Math.min(...horas) - agora)
    },

    porGravar() {
      lugaresDeAgora()
      const agora = ctx.agora()
      for (const maquina of semDona.values()) {
        if (maquina.gravaEm !== null && maquina.gravaEm > agora) continue
        acabarSozinha(maquina)
        if (porGravarEm(maquina)) return gravacaoDe(maquina)
        semDona.delete(maquina.id)
      }
      const vencida = [...maquinas.values()].find((maquina) => (venceEm(maquina) ?? Infinity) <= agora)
      return vencida === undefined ? null : gravacaoDe(vencida)
    },

    gravou({ id, playerId }, quintos, conta, levouOPremio) {
      const semNinguem = semDona.get(id)
      const maquina = semNinguem ?? maquinas.get(playerId)
      if (maquina?.id !== id) return { outbound: [], desfazer: () => undefined }
      const { mapa, festaNoMapa, item, tamanho, placar } = maquina
      const quintosAntes = maquina.estado.quintos
      const desfazer = (): void => {
        const depois = ctx.agora() + GRAVA_A_CADA_MS
        // O que ela ganhou ou gastou entre a gravação e a recusa continua valendo.
        maquina.estado.quintos += quintosAntes - quintosDepois
        Object.assign(maquina, { mapa, festaNoMapa, item: item || maquina.item, tamanho, placar, sujaDesde: ctx.agora(), gravaEm: depois })
        if (semNinguem !== undefined) semDona.set(id, maquina)
      }
      maquina.estado.quintos = Math.max(0, maquina.estado.quintos + quintos - comABolaNoAr(maquina.estado))
      Object.assign(maquina, {
        mapa: quintos, festaNoMapa: JSON.stringify(festaGuardada(maquina.estado)), sujaDesde: null, gravaEm: null, item: false, tamanho: 'nada',
        placar: { bolas: maquina.bolas, noMeio: maquina.noMeio, naFesta: maquina.estado.festa !== null },
      })
      const quintosDepois = maquina.estado.quintos
      semDona.delete(id)
      const clientId = ctx.conexaoDe(playerId)
      if (semNinguem !== undefined || clientId === null || conta === null) return { outbound: [], desfazer }
      return { outbound: [{ clientId, msg: { type: 'pachinko.pago', sessao: maquina.lugar.sessao, conta, ...(levouOPremio ? { levouOPremio: true as const } : {}) } }], desfazer }
    },

    perdeu({ id, playerId }) {
      semDona.delete(id)
      if (maquinas.get(playerId)?.id === id) maquinas.delete(playerId)
    },

    presaEm(conta) {
      lugaresDeAgora()
      const achada = [...maquinas.values(), ...semDona.values()].find((maquina) => maquina.conta.de === conta && presa(maquina))
      return achada === undefined ? null : { mapId: achada.lugar.mapId, pinId: achada.lugar.pinId, playerId: achada.lugar.playerId }
    },

    aoVivo({ playerId, sessao }) {
      const maquina = maquinas.get(playerId)
      return maquina?.lugar.sessao === sessao ? maquina.placar : null
    },
  }
}
