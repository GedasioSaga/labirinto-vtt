import { embaralharCartas, sorteioDaSemente } from '../lib/jogosDeMesa/cartas'
import { lerOpcoes, type IdDoJogo, type JogoDeMesa, type OpcoesDaPartida, type RespostaDoLance, type Resultado } from '../lib/jogosDeMesa/contrato'
import type {
  JogoDeMesaConviteMessage,
  JogoDeMesaEstadoMessage,
  JogoDeMesaFimMessage,
  JogoDeMesaHostMessage,
  JogoDeMesaMesaMessage,
  MotivoDaRecusaDeMesa,
} from './protocoloDoJogoDeMesa'
import { JOGO_DE_MESA_REF_DO_MESTRE, listasDaOferta, type ConvidavelNaMesa, type RespostaAoConvite } from './protocoloDoJogoDeMesa'
import { criarDespedidas } from './despedidasDosMinijogos'
import { acertarOPrazo, criarRelogioDaMesa, horaDaMesa, pararAMesa, relogioDoMestre, relogioNoFio, TIQUE_DA_MESA_MS, venceu, voltouAMesa, type RelogioDaMesa } from './relogioDaMesa'
import { criarRelogioDosRobos, marcarOsRobos, proximoRobo, type RelogioDosRobos } from './robosDaMesa'

/**
 * JOGOS DE MESA, lado do host (09/12/2026, docs/design/jogos-de-mesa/PLANO.md
 * §4): convites, partidas, lugares e quem assiste. Puro e síncrono como a
 * `hostSession`, que o monta, confere a mesa (jogando, cena sem pausa, mesa no
 * recorte, ficha encostada) e encaminha as mensagens.
 *
 * O estado inteiro do motor nunca sai daqui: cada lugar recebe
 * `visaoDoLugar(estado, lugar)` e quem assiste a visão `null`. O lance chega
 * por índice na lista `lancesValidos` do estado da `versao` que o jogador viu.
 * O mestre ocupa lugar como qualquer um, mas não tem conexão: o que ele vê sai
 * de `doMestre()`, que a ponte lê e avisa ao painel.
 *
 * Decisões (PLANO.md §9): só a memória do host guarda as partidas (P3); uma
 * partida por mesa e um jogador em um convite ou partida por vez (o mestre
 * pode estar em várias); queda espera a volta, expulsão é desistência. O
 * convite volta também para quem desafiou (lugar 0), para ele poder cancelar,
 * e a partida que nasce dele tem o mesmo id. Mensagem de partida alheia, fora
 * da vez ou velha morre calada, como na pesca.
 *
 * CARTAS (24/12/2026). O motor pode marcar `foraDaVez` (gritar e acusar no Uno): os lances vão a todo lugar que tem o
 * que fazer, e o lance de uma `versao` velha ainda vale se quem o mandou não jogou depois dela e ele segue na lista
 * (sem isso, o grito de um matava a jogada do outro no mesmo instante). `segueSemQuemSaiu`: quem desiste sai do lugar
 * e a partida continua. O mestre que ASSISTE pode ligar "Ver as mãos", e a mesa toda recebe o aviso (`mestreVe`).
 *
 * O CONVITE COM TRÊS OU MAIS (24/12/2026): quem recusa ou cai sai só ele. Todos aceitaram, a partida começa; faltando
 * alguém, quem convidou lê quem respondeu e, se der o número do jogo, começa com quem aceitou (o "aceito" dele, do
 * lugar 0). Só fecha quando não há mais como juntar gente. A página que não conhece o jogo não é chamada.
 * O jogo que pula um número (Truco, 2 ou 4) para em três: o convite segue aberto, e quem convidou escolhe com quem joga
 * (`com`) ou chama outra pessoa para o lugar vazio (`chamar`: primeiro a lista de quem está livre, depois um deles).
 *
 * O ROBÔ (24/12/2026): nos jogos que têm um (`robo` no motor), quem convida põe robôs na mesa, e o lugar de quem não
 * veio pode virar robô. Ele é um lugar da partida, sem conexão, e age pelo relógio (`robosDaMesa.ts`): a ponte pergunta
 * em quanto tempo é o próximo (`esperaDosRobos`) e, na hora, manda jogar (`passoDosRobos`).
 * O TEMPO DE PENSAR (27/12/2026, `relogio` no motor, hoje só o pôquer): o mesmo relógio da ponte também vira a carta e
 * age por quem não respondeu (`relogioDaMesa.ts`). Ele e os robôs param com a cena em pausa ou em batalha; a jogada de
 * gente vale. Se só os robôs ainda podem vencer, a partida fecha (`fecharSemPessoas`).
 * O LUGAR DO MESTRE (`opcaoDoMestre`): na banca do Blackjack ele senta no último lugar; sem ele, a opção se desliga.
 */

export type MotorDeJogoDeMesa = JogoDeMesa<unknown, unknown, unknown>
/** id → motor. Ausente = o jogo não é oferecido. Os motores de verdade entram na fatia F8. */
export type CatalogoDeJogosDeMesa = Partial<Record<IdDoJogo, MotorDeJogoDeMesa>>

/** Uma mensagem dos jogos de mesa para uma conexão (cabe em `Outbound` da sessão). */
export interface SaidaDoJogoDeMesa {
  clientId: string
  msg: JogoDeMesaHostMessage
}

/** Quem ocupa um lugar ou pede algo: um jogador (com o nome efetivo na sala) ou o mestre, que joga pela ponte. */
export type PessoaNaMesa = { tipo: 'jogador'; playerId: string; nome: string } | { tipo: 'mestre' }

export interface JogadorNaMesa {
  playerId: string
  nome: string
}

export const NOME_DO_MESTRE_NA_MESA = 'Mestre'

export interface PedidoDeDesafio {
  propId: string
  jogo: IdDoJogo
  quem: PessoaNaMesa
  /** Na ordem dos lugares depois de quem desafia (no dominó a 4, as duplas saem daí). */
  convidados: readonly PessoaNaMesa[]
  /** As regras escolhidas; o que faltar ou não couber fica no padrão do motor. */
  opcoes?: OpcoesDaPartida
  /** Quantos robôs sentam junto. */
  robos?: number
  /** A cena da mesa está em batalha: o jogo com relógio não começa, porque nasceria parado. */
  emBatalha?: boolean
}

export type ResultadoDoDesafio = { ok: true; convite: string } | { ok: false; motivo: MotivoDaRecusaDeMesa }

/** Um convite ainda sem resposta de todos, como o mestre lê. */
export interface ConviteNoMestre {
  convite: string
  propId: string
  jogo: IdDoJogo
  nomes: string[]
  aceitos: boolean[]
  respostas: RespostaAoConvite[]
  /** Os lugares de quem saiu porque caiu (em `respostas`, `recusou`). */
  cairam?: number[]
  /** Já dá para começar com quem aceitou: quem convidou (lugar 0) decide. */
  podeComecar: boolean
  /** Quem convidou lê as respostas e decide; no convite a dois do Truco e do Uno não há o que decidir. */
  decide: boolean
  /** Quantos robôs sentam se a partida começar agora. */
  robos?: number
  /** Os mesmos campos do convite no fio, para quando quem convidou é o mestre. */
  soCom?: number[]
  podeChamar?: true
  livres?: ConvidavelNaMesa[]
  /** O lugar do mestre neste convite; `null` = ele não joga (só vê). */
  lugarDoMestre: number | null
  /** As regras da partida, quando o jogo tem opções. */
  opcoes?: OpcoesDaPartida
}

/** Uma partida como a janela do mestre lê: a visão do lugar DELE, ou a de quem assiste. Nunca vai pela rede. */
export interface PartidaNoMestre {
  partida: string
  propId: string
  jogo: IdDoJogo
  nomes: string[]
  conectados: boolean[]
  /** Os lugares dos robôs; ausente = nenhum. */
  robos?: number[]
  versao: number
  vez: number | null
  lugarDoMestre: number | null
  visao: unknown
  /** Só quando o mestre pode jogar: ele joga pelo índice nesta lista. */
  lances?: unknown[]
  resultado?: Resultado
  /** A chave "Ver as mãos"; ausente = não há o que ver (ele joga, ou o jogo não tem mão escondida). */
  verAsMaos?: boolean
  /** Com a chave ligada, a mão de cada lugar. Só existe aqui: nunca vai pela rede. */
  maosAbertas?: string[][]
  /** O jogo segue sem quem saiu: dá para tirar quem caiu. */
  podeTirar?: true
  /** A hora em que o tempo da vez acaba: não muda a cada leitura, e a ponte só avisa a tela quando algo mudou. */
  prazo?: number
  /** Com a mesa parada, quanto falta. */
  restaMs?: number
  /** A cena está em pausa ou em batalha. */
  parada?: true
  /** Venceu, empatou, alguém desistiu ou o mestre encerrou. Fica até a próxima partida na mesma mesa. */
  acabou: boolean
}

/**
 * Por que um convite fechou ou uma partida acabou, para o aviso discreto na tela do mestre ("Bia recusou",
 * "xeque-mate"). O que o próprio mestre fez (recusar, cancelar, encerrar, desistir, o lance dele) não vira aviso.
 */
export type AvisoDeMesaNoMestre = {
  /** Único entre hosts (a Visão de jogador tem o dela): a tela avisa cada um uma vez só. */
  id: string
  jogo: IdDoJogo
  nomes: string[]
  lugarDoMestre: number | null
} & ({ tipo: 'convite'; motivo: string } | { tipo: 'partida'; motivo: string } | { tipo: 'partida'; resultado: Resultado })

export interface JogosDeMesaNoMestre {
  convites: ConviteNoMestre[]
  partidas: PartidaNoMestre[]
  /** Os últimos avisos, do mais velho ao mais novo (no máximo `AVISOS_DO_MESTRE_MAX`). */
  avisos: AvisoDeMesaNoMestre[]
}

/** Quantos avisos `doMestre()` guarda: a tela só precisa ver os novos a cada mudança. */
export const AVISOS_DO_MESTRE_MAX = 8

export interface ContextoDoJogoDeMesa {
  /** A conexão do jogador AGORA; `null` = fora do ar ou esquecido. */
  conexaoDe(playerId: string): string | null
  randomId(): string
  catalogo: CatalogoDeJogosDeMesa
  /** A página dele abre este jogo? A que não conhece derruba o convite calada, e ele ficaria preso ao que não vê. Ausente = abre. */
  conhece?(playerId: string, jogo: IdDoJogo): boolean
  /** A hora, para o robô pensar antes de jogar. Ausente = ele joga assim que a ponte chama. */
  agora?(): number
}

export interface JogoDeMesaNoHost {
  /** A referência opaca do jogador na lista de convidáveis (nunca o playerId). */
  refDe(playerId: string): string
  jogadorDaRef(ref: string): string | null
  /** O que a mesa oferece a quem tocou nela. `colegas`: quem o host deixa chamar (jogando, na mesma cena). */
  mesa(propId: string, quem: PessoaNaMesa, colegas: readonly JogadorNaMesa[], mestreConvidavel: boolean): JogoDeMesaMesaMessage
  desafiar(pedido: PedidoDeDesafio): { outbound: SaidaDoJogoDeMesa[]; resultado: ResultadoDoDesafio }
  /** Só quem desafiou cancela. */
  cancelar(quem: PessoaNaMesa, convite: string): SaidaDoJogoDeMesa[]
  /** `aceito` de quem convidou (lugar 0) = começar com quem já aceitou, se der o número; `com` = só com estes lugares. */
  responder(quem: PessoaNaMesa, convite: string, aceito: boolean, com?: readonly number[]): SaidaDoJogoDeMesa[]
  /** A mesa de um convite aberto, para o host saber de que cena vêm os colegas. */
  mesaDoConvite(convite: string): string | null
  /**
   * Quem convidou põe `pessoa` no lugar de quem recusou; `null` = só quer a lista de quem está livre. `colegas` e
   * `mestreConvidavel` são os de `mesa`.
   */
  chamar(quem: PessoaNaMesa, convite: string, pessoa: PessoaNaMesa | null, colegas: readonly JogadorNaMesa[], mestreConvidavel: boolean): SaidaDoJogoDeMesa[]
  lance(quem: PessoaNaMesa, partida: string, versao: number, indice: number): SaidaDoJogoDeMesa[]
  desistir(quem: PessoaNaMesa, partida: string): SaidaDoJogoDeMesa[]
  /** O host já conferiu cena e recorte. Quem tem lugar na partida recebe a visão do lugar (reabrir a janela); quem joga noutra mesa não assiste. */
  assistir(playerId: string, propId: string): SaidaDoJogoDeMesa[]
  sair(playerId: string, partida: string): SaidaDoJogoDeMesa[]
  /** "Ver as mãos" do mestre que assiste. A mesa inteira recebe o aviso, ao ligar e ao desligar. */
  verAsMaos(partida: string, ligado: boolean): SaidaDoJogoDeMesa[]
  /** O mestre tira quem caiu e não volta, nos jogos que seguem sem quem saiu; quem está na mesa ninguém tira. */
  tirarDaPartida(partida: string, lugar: number): SaidaDoJogoDeMesa[]
  /** "Encerrar" do mestre, de partida ou de convite. `null` = nada a encerrar. */
  encerrar(id: string): SaidaDoJogoDeMesa[] | null
  /** A conexão do jogador é nova (entrou, voltou): o convite e o estado de novo. */
  entrou(playerId: string): SaidaDoJogoDeMesa[]
  /** A conexão caiu: ele sai do convite (o que ele mandou fecha); a partida espera a volta, e os outros veem o lugar dele desligado. */
  caiu(playerId: string): SaidaDoJogoDeMesa[]
  /** Expulso, dispensado ou passado a outro jogador: ele sai do convite, e a partida conta como desistência dele. */
  esquecer(playerId: string): SaidaDoJogoDeMesa[]
  /**
   * "É ela": quem entrou com a conexão nova (`de`) é a mesma pessoa que `para`. O lugar, o convite e o assistir de
   * `de` passam a `para`; onde `para` já tem lugar, o de `de` sai (desistência no jogo, convite fechado).
   */
  juntar(de: string, para: JogadorNaMesa): SaidaDoJogoDeMesa[]
  /** A mesa saiu do mapa (apagada, virou outra mobília, a cena fechou): a partida e os convites dela acabam. */
  mesasQueSairam(continua: (propId: string) => boolean): SaidaDoJogoDeMesa[]
  /** Em quantos ms a mesa anda sozinha; `null` = nada a fazer. `parada`: a cena desta mesa está em pausa ou em batalha? */
  esperaDosRobos(parada?: (propId: string) => boolean): number | null
  /** O que já venceu: os robôs que pensaram e o tempo que acabou, um por partida. */
  passoDosRobos(parada?: (propId: string) => boolean): SaidaDoJogoDeMesa[]
  doMestre(): JogosDeMesaNoMestre
}

/** Quem ocupa um lugar da partida. `saiu` = desistiu num jogo que segue sem ele: o lugar fica vazio, com o nome. */
type LugarNaPartida = PessoaNaMesa | { tipo: 'saiu' | 'robo'; nome: string }

interface Convite {
  id: string
  propId: string
  jogo: IdDoJogo
  motor: MotorDeJogoDeMesa
  lugares: PessoaNaMesa[]
  respostas: RespostaAoConvite[]
  /** playerIds de quem saiu do convite porque caiu, e não porque recusou. */
  cairam: Set<string>
  opcoes?: OpcoesDaPartida
  /** Os robôs que quem convidou pôs na mesa. */
  robos: number
  /** Quem estava livre quando quem convidou pediu a lista. */
  livres?: ConvidavelNaMesa[]
}

interface Partida {
  id: string
  propId: string
  jogo: IdDoJogo
  motor: MotorDeJogoDeMesa
  estado: unknown
  versao: number
  /** Só com `foraDaVez`: os últimos estados e quem jogou em cada um, para o lance que saiu junto com o de outro. */
  antes: { versao: number; estado: unknown; quem: number; lance: string; solto: boolean }[]
  lugares: LugarNaPartida[]
  /** playerIds de quem assiste (sem lugar). */
  assistindo: Set<string>
  encerradaPeloMestre: boolean
  mestreVe: boolean
  relogio: RelogioDosRobos
  prazo: RelogioDaMesa
}

/** O Encerrar do mestre mora na ficha da mesa: sem a mesa, o host encerra sozinho. */
const MOTIVO_DA_MESA_QUE_SAIU = 'A mesa saiu do mapa.'

const FNV_INICIO = 0x811c9dc5
const FNV_PRIMO = 0x01000193

/** Os 21 bits altos da semente: com os 32 de baixo, o maior inteiro que um número guarda inteiro. */
const BITS_ALTOS = 21
const DOIS_A_32 = 4294967296

/** FNV-1a de 32 bits. */
function hashDe(texto: string): number {
  let hash = FNV_INICIO
  for (let i = 0; i < texto.length; i += 1) hash = Math.imul(hash ^ texto.charCodeAt(i), FNV_PRIMO) >>> 0
  return hash
}

/**
 * A semente do sorteio, em 53 bits. Sai de um id sorteado só para ela, que nunca viaja: o da partida vai a todos, e
 * quem o tivesse refaria o embaralhar e saberia as mãos dos outros.
 */
function sementeDe(segredo: string): number {
  return (hashDe(`alta:${segredo}`) >>> (32 - BITS_ALTOS)) * DOIS_A_32 + hashDe(segredo)
}

/** Quantos estados a partida lembra para o lance que saiu junto com o de outro. */
const ANTES_MAX = 8

const chaveDe = (p: LugarNaPartida): string => (p.tipo === 'jogador' ? `jogador:${p.playerId}` : p.tipo)
const chaveDoJogador = (playerId: string): string => `jogador:${playerId}`
const nomeDe = (p: LugarNaPartida): string => (p.tipo === 'mestre' ? NOME_DO_MESTRE_NA_MESA : p.nome)
const nomesDe = (lugares: readonly LugarNaPartida[]): string[] => lugares.map(nomeDe)
const lugarPorChave = (lugares: readonly LugarNaPartida[], chave: string): number => lugares.findIndex((l) => chaveDe(l) === chave)
const lugarOuNulo = (lugar: number): number | null => (lugar === -1 ? null : lugar)
const ehPessoa = (p: LugarNaPartida): boolean => p.tipo === 'jogador' || p.tipo === 'mestre'
const acabou = (p: Partida): boolean => p.encerradaPeloMestre || p.motor.resultado(p.estado) !== null
/** O que o lugar pode fazer neste estado: fora da vez, só nos jogos que têm lance fora da vez. */
const lancesDe = (motor: MotorDeJogoDeMesa, estado: unknown, lugar: number): unknown[] =>
  motor.foraDaVez === true || motor.vez(estado) === lugar ? motor.lancesValidos(estado, lugar) : []

/**
 * O lance que o índice aponta na lista que o jogador viu. Versão velha só vale nos jogos com lance fora da vez, se ele
 * não gastou a vez nem fez o mesmo lance depois dela (o clique duplo morre) e se o mesmo lance segue na lista de agora.
 * O "Uno!" não gasta a vez: a carta que ele manda junto, vista na mesma tela, vale também.
 */
function lanceEscolhido(p: Partida, lugar: number, versao: number, indice: number): unknown {
  const agora = lancesDe(p.motor, p.estado, lugar)
  if (versao === p.versao) return agora[indice]
  const visto = p.antes.find((a) => a.versao === versao)
  const lance = visto === undefined ? undefined : lancesDe(p.motor, visto.estado, lugar)[indice]
  if (lance === undefined) return undefined
  const texto = JSON.stringify(lance)
  if (p.antes.some((a) => a.versao >= versao && a.quem === lugar && (!a.solto || a.lance === texto))) return undefined
  return agora.find((l) => JSON.stringify(l) === texto)
}

/** O jogo é para `lugares`, com estas regras? */
const serveA = (motor: MotorDeJogoDeMesa, lugares: number, opcoes: OpcoesDaPartida): boolean =>
  lugares >= motor.lugares.min && lugares <= motor.lugares.max && (motor.lugaresPossiveis?.includes(lugares) ?? true) && (motor.cabem?.(lugares, opcoes) ?? true)

/** As regras com quem está na mesa: o lugar que é só do mestre se desliga quando ele não joga. */
function regrasCom(motor: MotorDeJogoDeMesa, opcoes: OpcoesDaPartida | undefined, pessoas: readonly LugarNaPartida[]): OpcoesDaPartida {
  const lidas = opcoes ?? {}
  const { opcaoDoMestre } = motor
  return opcaoDoMestre === undefined || pessoas.some((p) => p.tipo === 'mestre') ? lidas : { ...lidas, [opcaoDoMestre]: 0 }
}

/**
 * Quantos robôs sentam com estas pessoas: os que quem convidou pôs e, se faltar para o número do jogo, um no lugar de
 * cada um que não veio. `null` = nem com robô dá. Uma pessoa só não ganha robô sem pedir: o convidado recusou, e fim.
 */
function robosCom(c: Convite, pessoas: readonly PessoaNaMesa[]): number | null {
  const regras = regrasCom(c.motor, c.opcoes, pessoas)
  const ate = c.motor.robo === undefined || pessoas.length < 2 ? c.robos : c.motor.lugares.max - pessoas.length
  for (let robos = c.robos; robos <= ate; robos += 1) if (serveA(c.motor, pessoas.length + robos, regras)) return robos
  return null
}

/** Ainda conta com o lugar: aceitou, ou não respondeu. */
const segueNoConvite = (r: RespostaAoConvite | undefined): boolean => r === 'aceitou' || r === 'espera'
const quemAceitou = (c: Convite): PessoaNaMesa[] => c.lugares.filter((_, i) => c.respostas[i] === 'aceitou')
/** Com alguém de fora: quem convidou pode começar com quem aceitou. Com todos, a partida começa sozinha. */
const podeComecar = (c: Convite): boolean => robosCom(c, quemAceitou(c)) !== null
/** Quem convidou tem o que decidir: há mais de um convidado, ou o jogo começa até sem ele. */
const temOQueDecidir = (c: Convite): boolean => c.lugares.length > 2 || c.motor.lugares.min < 2 || c.robos > 0
/** Com quem sobrou no convite, todos ou só alguns, ainda dá um número que o jogo aceita. */
function aindaDa(c: Convite, respostas: readonly RespostaAoConvite[]): boolean {
  const sobraram = c.lugares.filter((_, i) => segueNoConvite(respostas[i]))
  return sobraram.some((_, i) => robosCom(c, sobraram.slice(0, i + 1)) !== null)
}
/** Um lugar de quem não vem: outra pessoa pode sentar ali. A dois, o convite recusado fecha. */
const temVaga = (c: Convite): boolean => temOQueDecidir(c) && c.respostas.some((r) => !segueNoConvite(r))
/** Quem aceitou, quando com todos não dá o número do jogo e a dois dá: quem convidou escolhe um. */
function escolheUm(c: Convite): number[] {
  if (podeComecar(c) || !serveA(c.motor, 2, c.opcoes ?? {})) return []
  return c.respostas.flatMap((r, i) => (i !== 0 && r === 'aceitou' ? [i] : []))
}
/** O que só quem convidou lê: com quem dá para começar e se há lugar para chamar outra pessoa. */
function saidasDoConvite(c: Convite): Pick<JogoDeMesaConviteMessage, 'soCom' | 'podeChamar' | 'livres'> {
  const soCom = escolheUm(c)
  return {
    ...(soCom.length > 0 ? { soCom } : {}),
    ...(temVaga(c) ? { podeChamar: true as const, ...(c.livres === undefined ? {} : { livres: c.livres }) } : {}),
  }
}

/** Os lugares de quem caiu e não voltou ao convite. */
function quemCaiu(c: Convite): { cairam?: number[] } {
  const cairam = c.lugares.flatMap((l, i) => (l.tipo === 'jogador' && c.cairam.has(l.playerId) && !segueNoConvite(c.respostas[i]) ? [i] : []))
  return cairam.length === 0 ? {} : { cairam }
}

/** Quantos robôs sentam se a partida começar agora: os pedidos e os do lugar de quem não vem. */
function robosDoConvite(c: Convite): { robos?: number } {
  const vem = c.lugares.filter((_, i) => segueNoConvite(c.respostas[i]))
  const robos = robosCom(c, vem) ?? c.robos
  return robos === 0 ? {} : { robos }
}

/** Os do jogo, já embaralhados, sem repetir o de uma pessoa; faltando, "Robô 1", "Robô 2"... */
function nomesDosRobos(quantos: number, doJogo: readonly string[], pessoas: readonly PessoaNaMesa[]): string[] {
  const usados = new Set(pessoas.map((p) => nomeDe(p).toLowerCase()))
  const livres = doJogo.filter((nome) => !usados.has(nome.toLowerCase()))
  return Array.from({ length: quantos }, (_, i) => livres[i] ?? (quantos === 1 ? 'Robô' : `Robô ${i + 1}`))
}

/** Quem senta em cada lugar: as pessoas na ordem do convite, os robôs e, no jogo que lhe guarda o último, o mestre. */
function sentar(motor: MotorDeJogoDeMesa, pessoas: readonly PessoaNaMesa[], robos: number, regras: OpcoesDaPartida, doJogo: readonly string[]): LugarNaPartida[] {
  const onde = motor.ondeSentam?.(pessoas.length, pessoas.length + robos, regras)
  if (onde !== undefined) {
    const nomes = nomesDosRobos(robos, doJogo, pessoas)
    return Array.from({ length: pessoas.length + robos }, (_, l) => pessoas[onde.indexOf(l)] ?? { tipo: 'robo' as const, nome: nomes.shift() ?? 'Robô' })
  }
  const noFim = motor.opcaoDoMestre !== undefined && regras[motor.opcaoDoMestre] === 1
  const antes = noFim ? pessoas.filter((p) => p.tipo !== 'mestre') : pessoas
  return [...antes, ...nomesDosRobos(robos, doJogo, pessoas).map((nome) => ({ tipo: 'robo' as const, nome })), ...(noFim ? pessoas.filter((p) => p.tipo === 'mestre') : [])]
}

export function criarJogoDeMesaNoHost(ctx: ContextoDoJogoDeMesa): JogoDeMesaNoHost {
  const convites = new Map<string, Convite>()
  /** Por id: as em andamento e a última que acabou em cada mesa. */
  const partidas = new Map<string, Partida>()
  const refPorJogador = new Map<string, string>()
  const jogadorPorRef = new Map<string, string>()
  const avisos: AvisoDeMesaNoMestre[] = []
  /** Prefixo aleatório tirado no primeiro aviso, para o id não repetir o de outro host (a Visão de jogador recomeça). */
  let prefixoDosAvisos: string | null = null
  let avisosDados = 0

  type Ocorrido = { tipo: 'convite'; motivo: string } | { tipo: 'partida'; motivo: string } | { tipo: 'partida'; resultado: Resultado }
  const avisarOMestre = (item: Convite | Partida, ocorrido: Ocorrido) => {
    prefixoDosAvisos ??= ctx.randomId()
    avisosDados += 1
    const lugarDoMestre = lugarOuNulo(lugarPorChave(item.lugares, 'mestre'))
    avisos.push({ id: `${prefixoDosAvisos}:${avisosDados}`, jogo: item.jogo, nomes: nomesDe(item.lugares), lugarDoMestre, ...ocorrido })
    if (avisos.length > AVISOS_DO_MESTRE_MAX) avisos.splice(0, avisos.length - AVISOS_DO_MESTRE_MAX)
  }

  const aoJogador = (playerId: string, msg: JogoDeMesaHostMessage): SaidaDoJogoDeMesa[] => {
    const clientId = ctx.conexaoDe(playerId)
    return clientId === null ? [] : [{ clientId, msg }]
  }
  const aPessoa = (p: LugarNaPartida, msg: JogoDeMesaHostMessage): SaidaDoJogoDeMesa[] => (p.tipo === 'jogador' ? aoJogador(p.playerId, msg) : [])

  /** O convite ou a partida que acabou com alguém fora do ar: a página dele volta com a janela ainda aberta. */
  const despedidas = criarDespedidas<JogoDeMesaHostMessage>((playerId) => ctx.conexaoDe(playerId))
  /** A última mensagem do convite ou da partida: sai agora e, de novo, na volta de uma queda. */
  const despedir = (playerId: string, msg: JogoDeMesaHostMessage): SaidaDoJogoDeMesa[] => {
    despedidas.guardar(playerId, msg)
    return aoJogador(playerId, msg)
  }
  const despedirPessoa = (p: LugarNaPartida, msg: JogoDeMesaHostMessage): SaidaDoJogoDeMesa[] => (p.tipo === 'jogador' ? despedir(p.playerId, msg) : [])

  const emAndamento = (): Partida[] => [...partidas.values()].filter((p) => !acabou(p))
  const partidaNaMesa = (propId: string): Partida | undefined => emAndamento().find((p) => p.propId === propId)
  const mesaOcupada = (propId: string): boolean => partidaNaMesa(propId) !== undefined || [...convites.values()].some((c) => c.propId === propId)
  const jogadorOcupado = (playerId: string): boolean => {
    const chave = chaveDoJogador(playerId)
    return sentadoEmPartida(playerId) || [...convites.values()].some((c) => segueNoConvite(c.respostas[lugarPorChave(c.lugares, chave)]))
  }

  const sentadoEmPartida = (playerId: string): boolean => emAndamento().some((p) => lugarPorChave(p.lugares, chaveDoJogador(playerId)) !== -1)

  const conviteMsg = (c: Convite, lugar: number): JogoDeMesaConviteMessage => ({
    type: 'jogoDeMesa.convite',
    convite: c.id,
    jogo: c.jogo,
    de: nomeDe(c.lugares[0]),
    nomes: nomesDe(c.lugares),
    lugar,
    ...(c.opcoes === undefined ? {} : { opcoes: c.opcoes }),
    ...robosDoConvite(c),
    // Só quem convidou decide com quem começa; a dois não há o que decidir.
    ...(lugar === 0 && temOQueDecidir(c) ? { respostas: [...c.respostas], ...quemCaiu(c), ...(podeComecar(c) ? { podeComecar: true as const } : {}), ...saidasDoConvite(c) } : {}),
  })

  /** O que um lugar (ou quem assiste, `null`) vê da partida agora. */
  const vistaDe = (p: Partida, lugar: number | null) => {
    const vez = acabou(p) ? null : p.motor.vez(p.estado)
    const resultado = p.motor.resultado(p.estado)
    const lances = lugar === null || vez === null ? [] : lancesDe(p.motor, p.estado, lugar)
    return {
      vez,
      visao: p.motor.visaoDoLugar(p.estado, lugar),
      ...(lugar !== null && (vez === lugar || lances.length > 0) ? { lances } : {}),
      ...(resultado === null ? {} : { resultado }),
    }
  }

  const robosDe = (p: Partida): { robos?: number[] } => {
    const robos = p.lugares.flatMap((l, i) => (l.tipo === 'robo' ? [i] : []))
    return robos.length === 0 ? {} : { robos }
  }

  /** Quem de cada lugar está conectado agora: quem caiu aparece desligado, e a partida espera. */
  const conectadosDe = (p: Partida): boolean[] => p.lugares.map((l) => l.tipo !== 'jogador' || ctx.conexaoDe(l.playerId) !== null)

  const agora = (): number => ctx.agora?.() ?? 0
  /** Acerta o prazo da espera de agora: chamado antes de qualquer leitura do relógio. */
  const acertarPrazoDe = (p: Partida): RelogioDaMesa => {
    const vez = acabou(p) ? null : p.motor.vez(p.estado)
    const quem = vez === null ? undefined : p.lugares[vez]
    const caiu = quem?.tipo === 'jogador' && ctx.conexaoDe(quem.playerId) === null
    acertarOPrazo(p.prazo, vez === null ? null : (p.motor.relogio?.espera(p.estado) ?? null), vez, { robo: quem?.tipo === 'robo', caiu }, agora())
    return p.prazo
  }

  const estadoPara = (p: Partida, lugar: number | null): JogoDeMesaEstadoMessage => ({
    type: 'jogoDeMesa.estado',
    partida: p.id,
    jogo: p.jogo,
    versao: p.versao,
    lugar,
    nomes: nomesDe(p.lugares),
    conectados: conectadosDe(p),
    ...robosDe(p),
    ...vistaDe(p, lugar),
    ...(p.mestreVe ? { mestreVe: true as const } : {}),
    ...relogioNoFio(acertarPrazoDe(p), agora()),
  })

  const estadoATodos = (p: Partida): SaidaDoJogoDeMesa[] => [
    ...p.lugares.flatMap((l, i) => aPessoa(l, estadoPara(p, i))),
    ...[...p.assistindo].flatMap((playerId) => aoJogador(playerId, estadoPara(p, null))),
  ]

  const fimATodos = (p: Partida, msg: JogoDeMesaFimMessage): SaidaDoJogoDeMesa[] => [
    ...p.lugares.flatMap((l) => despedirPessoa(l, msg)),
    ...[...p.assistindo].flatMap((playerId) => despedir(playerId, msg)),
  ]

  /**
   * Depois de o estado mudar: o estado novo a todos e, se acabou, o fim (a mesa fica livre). `avisar`: o fim vira
   * aviso na tela do mestre (não quando o lance foi dele, nem na desistência, que avisa quem desistiu).
   */
  const depoisDaMudanca = (p: Partida, avisar: boolean): SaidaDoJogoDeMesa[] => {
    const resultado = p.motor.resultado(p.estado)
    const estados = estadoATodos(p)
    if (resultado === null) return estados
    if (avisar) avisarOMestre(p, { tipo: 'partida', resultado })
    return [...estados, ...fimATodos(p, { type: 'jogoDeMesa.fim', partida: p.id, resultado })]
  }

  const fecharConvite = (c: Convite, motivo: string, peloMestre: boolean): SaidaDoJogoDeMesa[] => {
    convites.delete(c.id)
    if (!peloMestre) avisarOMestre(c, { tipo: 'convite', motivo })
    return c.lugares.flatMap((l, i) => (segueNoConvite(c.respostas[i]) ? despedirPessoa(l, { type: 'jogoDeMesa.conviteFechado', convite: c.id, motivo }) : []))
  }

  /** Um lugar sai do convite (recusou, caiu, foi expulso). Sem quem convidou, ou sem gente para o jogo, o convite fecha. */
  const sairDoConvite = (c: Convite, lugar: number, motivo: string, paraEle: string, peloMestre: boolean): SaidaDoJogoDeMesa[] => {
    const respostas = c.respostas.map((r, i) => (i === lugar ? 'recusou' : r))
    if (lugar === 0 || !aindaDa(c, respostas)) return fecharConvite(c, motivo, peloMestre)
    c.respostas = respostas
    if (!peloMestre) avisarOMestre(c, { tipo: 'convite', motivo })
    return [...despedirPessoa(c.lugares[lugar], { type: 'jogoDeMesa.conviteFechado', convite: c.id, motivo: paraEle }), ...aPessoa(c.lugares[0], conviteMsg(c, 0))]
  }

  /** Os nomes dos robôs do jogo noutra ordem a cada partida, com um sorteio só deles: não dizem nada do baralho. */
  const nomesSorteados = (motor: MotorDeJogoDeMesa): string[] => {
    const nomes = motor.robo?.nomes
    return nomes === undefined ? [] : embaralharCartas(nomes, sorteioDaSemente(sementeDe(ctx.randomId()))).cartas
  }

  /** Senta quem aceitou (ou só `com`), na ordem do convite; quem ficou de fora sabe. */
  const comecar = (c: Convite, com?: readonly number[]): SaidaDoJogoDeMesa[] => {
    const senta = (i: number): boolean => c.respostas[i] === 'aceitou' && (com === undefined || i === 0 || com.includes(i))
    const pessoas = c.lugares.filter((_, i) => senta(i))
    const regras = regrasCom(c.motor, c.opcoes, pessoas)
    const lugares = sentar(c.motor, pessoas, robosCom(c, pessoas) ?? 0, regras, nomesSorteados(c.motor))
    let estado: unknown
    try {
      estado = c.motor.comecar(lugares.length, sementeDe(ctx.randomId()), c.opcoes === undefined ? undefined : regras)
    } catch {
      return fecharConvite(c, 'O jogo não pôde começar.', false)
    }
    convites.delete(c.id)
    // A partida que acabou nesta mesa sai da lista do mestre: fica só a nova.
    for (const [id, velha] of partidas) if (velha.propId === c.propId) partidas.delete(id)
    // Quem senta para de assistir às outras mesas: cada lance delas tomaria a janela do jogo dele.
    for (const l of lugares) if (l.tipo === 'jogador') for (const outra of partidas.values()) outra.assistindo.delete(l.playerId)
    const p: Partida = { id: c.id, propId: c.propId, jogo: c.jogo, motor: c.motor, estado, versao: 0, antes: [], lugares, assistindo: new Set(), encerradaPeloMestre: false, mestreVe: false, relogio: criarRelogioDosRobos(sementeDe(ctx.randomId())), prazo: criarRelogioDaMesa() }
    partidas.set(p.id, p)
    const deFora = c.lugares.filter((_, i) => segueNoConvite(c.respostas[i]) && !senta(i))
    const motivo = 'A partida começou sem você.'
    if (deFora.some((l) => l.tipo === 'mestre')) avisarOMestre(c, { tipo: 'convite', motivo })
    return [...deFora.flatMap((l) => despedirPessoa(l, { type: 'jogoDeMesa.conviteFechado', convite: c.id, motivo })), ...estadoATodos(p)]
  }

  /** O host fecha a partida sem vencedor. `avisar`: o mestre não a encerrou com a mão dele (a mesa sumiu). */
  const encerrarPartida = (p: Partida, motivo: string, avisar: boolean): SaidaDoJogoDeMesa[] => {
    p.encerradaPeloMestre = true
    if (avisar) avisarOMestre(p, { tipo: 'partida', motivo })
    return fimATodos(p, { type: 'jogoDeMesa.fim', partida: p.id, motivo })
  }

  /** A dupla não fica com um só: o robô senta no lugar de quem saiu, com a mão dele. A dois, quem sai perde. */
  const roboAssume = (p: Partida): boolean => p.motor.roboNoLugarDeQuemSai === true && p.motor.robo !== undefined && p.lugares.length > 2

  const trocarPorRobo = (p: Partida, lugar: number): SaidaDoJogoDeMesa[] => {
    const quem = p.lugares[lugar]
    p.lugares[lugar] = { tipo: 'robo', nome: `Robô (${nomeDe(quem)})` }
    p.antes = []
    p.versao += 1
    const fica = temGente(p)
    if (quem.tipo !== 'mestre') avisarOMestre(p, { tipo: 'partida', motivo: fica ? `${nomeDe(quem)} saiu, e um robô assumiu o lugar.` : `${nomeDe(quem)} saiu.` })
    const adeus = despedirPessoa(quem, { type: 'jogoDeMesa.fim', partida: p.id, motivo: 'Você saiu da partida' })
    return [...adeus, ...(fica ? estadoATodos(p) : encerrarPartida(p, 'Todos saíram da partida.', false))]
  }

  const desistirDoLugar = (p: Partida, lugar: number): SaidaDoJogoDeMesa[] => {
    if (roboAssume(p)) return trocarPorRobo(p, lugar)
    p.estado = p.motor.desistir(p.estado, lugar)
    p.versao += 1
    const quem = p.lugares[lugar]
    // Quem joga sozinho com robôs e sai fecha a mesa como nos outros jogos, sem vencedor.
    if (p.lugares.some((l, i) => i !== lugar && ehPessoa(l))) fecharSeSoRobos(p)
    // O aviso diz quem desistiu: o resultado do motor só diz "desistência".
    if (quem.tipo !== 'mestre') avisarOMestre(p, { tipo: 'partida', motivo: `${nomeDe(quem)} desistiu.` })
    if (p.motor.resultado(p.estado) !== null) return depoisDaMudanca(p, false)
    if (p.motor.segueSemQuemSaiu === true) {
      p.lugares[lugar] = { tipo: 'saiu', nome: nomeDe(quem) }
      p.antes = []
      const adeus = despedirPessoa(quem, { type: 'jogoDeMesa.fim', partida: p.id, motivo: 'Você saiu da partida' })
      // Só robôs na mesa: ninguém para ver o resto.
      return [...adeus, ...(temGente(p) ? estadoATodos(p) : encerrarPartida(p, 'Todos saíram da partida.', false))]
    }
    // Motor que não fecha a partida na desistência: o host fecha, sem vencedor.
    return encerrarPartida(p, `${nomeDe(quem)} desistiu.`, false)
  }

  const temGente = (p: Partida): boolean => p.lugares.some(ehPessoa)
  /** Quem ainda podia vencer eram só robôs: o motor escolhe o vencedor e a partida acaba. */
  const fecharSeSoRobos = (p: Partida): void => {
    const disputa = p.motor.quemDisputa?.(p.estado)
    if (disputa === undefined || p.motor.fecharSemPessoas === undefined || disputa.naPartida.some((l) => ehPessoa(p.lugares[l]))) return
    p.estado = p.motor.fecharSemPessoas(p.estado)
  }
  /** Acerta o relógio dos robôs da partida e diz quem age primeiro. */
  const roboDaVez = (p: Partida): { lugar: number; quando: number } | null => {
    const robos = p.lugares.flatMap((l, i) => (l.tipo === 'robo' ? [i] : []))
    if (robos.length === 0) return null
    const naMao = p.motor.quemDisputa?.(p.estado).naMao
    const soRobos = naMao !== undefined && !naMao.some((l) => ehPessoa(p.lugares[l]))
    marcarOsRobos(p.relogio, p.motor, p.estado, robos, (lugar) => lancesDe(p.motor, p.estado, lugar), horaDaMesa(p.prazo, agora()), soRobos)
    return proximoRobo(p.relogio)
  }

  /** Tira dos convites quem caiu ou foi expulso; quem convidou lê qual dos dois. */
  const tirarDosConvites = (playerId: string, caiu: boolean): SaidaDoJogoDeMesa[] => {
    const chave = chaveDoJogador(playerId)
    return [...convites.values()].flatMap((c) => {
      const lugar = lugarPorChave(c.lugares, chave)
      if (!segueNoConvite(c.respostas[lugar])) return []
      if (caiu) c.cairam.add(playerId)
      return sairDoConvite(c, lugar, `${nomeDe(c.lugares[lugar])} ${caiu ? 'caiu' : 'saiu'}.`, 'Você saiu do desafio.', false)
    })
  }

  const jogar = (p: Partida, lugar: number, lance: unknown): SaidaDoJogoDeMesa[] => {
    let resposta: RespostaDoLance<unknown>
    try {
      resposta = p.motor.jogar(p.estado, lugar, lance)
    } catch {
      return []
    }
    if (!resposta.ok) return []
    if (p.motor.foraDaVez === true) {
      const feito = { versao: p.versao, estado: p.estado, quem: lugar, lance: JSON.stringify(lance), solto: p.motor.naoGastaAVez?.(lance) === true }
      p.antes = [...p.antes, feito].slice(-ANTES_MAX)
    }
    p.estado = resposta.estado
    p.versao += 1
    fecharSeSoRobos(p)
    return depoisDaMudanca(p, p.lugares[lugar].tipo !== 'mestre')
  }

  /** O tempo acabou: o motor age por quem não respondeu, vira a carta ou dá a mão nova. O clique que vinha atrás morre. */
  const agirPeloTempo = (p: Partida): SaidaDoJogoDeMesa[] => {
    const vez = p.motor.vez(p.estado)
    if (p.prazo.daVez && vez !== null && !conectadosDe(p)[vez]) p.prazo.perderam.add(vez)
    p.estado = p.motor.relogio?.acabou(p.estado) ?? p.estado
    p.antes = []
    p.versao += 1
    fecharSeSoRobos(p)
    return depoisDaMudanca(p, true)
  }

  const partidaNoMestre = (p: Partida): PartidaNoMestre => {
    const lugar = lugarOuNulo(lugarPorChave(p.lugares, 'mestre'))
    return {
      partida: p.id,
      propId: p.propId,
      jogo: p.jogo,
      nomes: nomesDe(p.lugares),
      conectados: conectadosDe(p),
      ...robosDe(p),
      versao: p.versao,
      lugarDoMestre: lugar,
      acabou: acabou(p),
      // Cópia: o motor pode devolver pedaços do próprio estado, e a tela do mestre não mexe nele.
      ...structuredClone(vistaDe(p, lugar)),
      // Quem joga nunca tem a chave: a tela dele mostra só a própria mão.
      ...(lugar === null && p.motor.maosAbertas !== undefined ? { verAsMaos: p.mestreVe } : {}),
      ...(p.motor.segueSemQuemSaiu === true || roboAssume(p) ? { podeTirar: true as const } : {}),
      ...(lugar === null && p.mestreVe ? { maosAbertas: p.motor.maosAbertas?.(p.estado) } : {}),
      ...relogioDoMestre(acertarPrazoDe(p)),
    }
  }

  const refDe = (playerId: string): string => {
    const existente = refPorJogador.get(playerId)
    if (existente !== undefined) return existente
    const ref = ctx.randomId()
    refPorJogador.set(playerId, ref)
    jogadorPorRef.set(ref, playerId)
    return ref
  }

  return {
    refDe,

    jogadorDaRef(ref) {
      return jogadorPorRef.get(ref) ?? null
    },

    mesa(propId, quem, colegas, mestreConvidavel) {
      const jogos = Object.values(ctx.catalogo).flatMap((m) => (m === undefined ? [] : [{ id: m.id, nome: m.nome, min: m.lugares.min, max: m.lugares.max }]))
      const livres = colegas.filter((c) => chaveDoJogador(c.playerId) !== chaveDe(quem) && !jogadorOcupado(c.playerId))
      const msg: JogoDeMesaMesaMessage = {
        type: 'jogoDeMesa.mesa',
        propId,
        ...listasDaOferta(jogos),
        convidaveis: livres.map((c) => ({ ref: refDe(c.playerId), nome: c.nome })),
        mestre: quem.tipo === 'jogador' && mestreConvidavel,
      }
      const partida = partidaNaMesa(propId)
      return partida === undefined ? msg : { ...msg, emAndamento: { partida: partida.id, jogo: partida.jogo, nomes: nomesDe(partida.lugares) } }
    },

    desafiar({ propId, jogo, quem, convidados, opcoes, robos = 0, emBatalha = false }) {
      const recusa = (motivo: MotivoDaRecusaDeMesa) => ({ outbound: [], resultado: { ok: false as const, motivo } })
      const motor = ctx.catalogo[jogo]
      const lugares = [quem, ...convidados]
      if (motor === undefined || (robos > 0 && motor.robo === undefined)) return recusa('indisponivel')
      if (emBatalha && motor.relogio !== undefined) return recusa('batalha')
      const regras = motor.opcoes === undefined ? undefined : lerOpcoes(motor.opcoes, opcoes)
      if (!serveA(motor, lugares.length + robos, regrasCom(motor, regras, lugares))) return recusa('indisponivel')
      if (new Set(lugares.map(chaveDe)).size !== lugares.length) return recusa('indisponivel')
      if (mesaOcupada(propId) || lugares.some((l) => l.tipo === 'jogador' && jogadorOcupado(l.playerId))) return recusa('ocupado')
      const semOJogo = (l: PessoaNaMesa): boolean => l.tipo === 'jogador' && ctx.conhece?.(l.playerId, jogo) === false
      const respostas = lugares.map((l, i): RespostaAoConvite => (i === 0 ? 'aceitou' : semOJogo(l) ? 'recarregar' : 'espera'))
      const c: Convite = { id: ctx.randomId(), propId, jogo, motor, lugares, respostas, cairam: new Set(), robos }
      if (regras !== undefined) c.opcoes = regras
      lugares.forEach((l, i) => {
        if (respostas[i] === 'recarregar') avisarOMestre(c, { tipo: 'convite', motivo: `${nomeDe(l)} precisa recarregar a página.` })
      })
      if (!aindaDa(c, respostas)) return recusa('recarregar')
      convites.set(c.id, c)
      // Sozinho contra a banca, ou só com robôs: não há a quem perguntar.
      if (respostas.every((r) => r === 'aceitou')) return { outbound: comecar(c), resultado: { ok: true, convite: c.id } }
      return { outbound: lugares.flatMap((l, i) => (segueNoConvite(respostas[i]) ? aPessoa(l, conviteMsg(c, i)) : [])), resultado: { ok: true, convite: c.id } }
    },

    cancelar(quem, id) {
      const c = convites.get(id)
      return c === undefined || lugarPorChave(c.lugares, chaveDe(quem)) !== 0 ? [] : fecharConvite(c, `${nomeDe(quem)} cancelou o desafio.`, quem.tipo === 'mestre')
    },

    responder(quem, id, aceito, com) {
      const c = convites.get(id)
      const lugar = c === undefined ? -1 : lugarPorChave(c.lugares, chaveDe(quem))
      if (c === undefined || !segueNoConvite(c.respostas[lugar])) return []
      if (lugar === 0) {
        if (!aceito) return []
        if (com === undefined) return podeComecar(c) ? comecar(c) : []
        const quais = com.filter((l) => l !== 0 && c.respostas[l] === 'aceitou')
        return robosCom(c, c.lugares.filter((_, i) => i === 0 || quais.includes(i))) === null ? [] : comecar(c, quais)
      }
      if (!aceito) return sairDoConvite(c, lugar, `${nomeDe(quem)} recusou.`, 'Você recusou.', quem.tipo === 'mestre')
      c.respostas[lugar] = 'aceitou'
      if (c.respostas.every((r) => r === 'aceitou')) return comecar(c)
      return aPessoa(c.lugares[0], conviteMsg(c, 0))
    },

    mesaDoConvite(id) {
      return convites.get(id)?.propId ?? null
    },

    chamar(quem, id, pessoa, colegas, mestreConvidavel) {
      const c = convites.get(id)
      if (c === undefined || lugarPorChave(c.lugares, chaveDe(quem)) !== 0 || !temVaga(c)) return []
      const livre = (p: PessoaNaMesa): boolean => {
        const nele = lugarPorChave(c.lugares, chaveDe(p))
        return !(nele !== -1 && segueNoConvite(c.respostas[nele])) && (p.tipo === 'mestre' ? mestreConvidavel : !jogadorOcupado(p.playerId) && ctx.conhece?.(p.playerId, c.jogo) !== false)
      }
      if (pessoa === null || !livre(pessoa)) {
        const mestre: ConvidavelNaMesa[] = livre({ tipo: 'mestre' }) ? [{ ref: JOGO_DE_MESA_REF_DO_MESTRE, nome: NOME_DO_MESTRE_NA_MESA }] : []
        c.livres = [...mestre, ...colegas.filter((j) => livre({ tipo: 'jogador', ...j })).map((j) => ({ ref: refDe(j.playerId), nome: j.nome }))]
        return aPessoa(c.lugares[0], conviteMsg(c, 0))
      }
      // Quem recusou e é chamado de novo volta ao lugar dele; os outros sentam no primeiro lugar vazio.
      const dele = lugarPorChave(c.lugares, chaveDe(pessoa))
      const vaga = dele !== -1 ? dele : c.respostas.findIndex((r) => !segueNoConvite(r))
      c.lugares[vaga] = pessoa
      c.respostas[vaga] = 'espera'
      if (pessoa.tipo === 'jogador') c.cairam.delete(pessoa.playerId)
      delete c.livres
      return c.lugares.flatMap((l, i) => (segueNoConvite(c.respostas[i]) ? aPessoa(l, conviteMsg(c, i)) : []))
    },

    lance(quem, id, versao, indice) {
      const p = partidas.get(id)
      if (p === undefined || acabou(p)) return []
      const lugar = lugarPorChave(p.lugares, chaveDe(quem))
      const lance = lugar === -1 ? undefined : lanceEscolhido(p, lugar, versao, indice)
      return lance === undefined ? [] : jogar(p, lugar, lance)
    },

    desistir(quem, id) {
      const p = partidas.get(id)
      const lugar = p === undefined ? -1 : lugarPorChave(p.lugares, chaveDe(quem))
      return p === undefined || acabou(p) || lugar === -1 ? [] : desistirDoLugar(p, lugar)
    },

    assistir(playerId, propId) {
      const p = partidaNaMesa(propId)
      if (p === undefined) return []
      const lugar = lugarOuNulo(lugarPorChave(p.lugares, chaveDoJogador(playerId)))
      if (lugar === null) {
        if (sentadoEmPartida(playerId)) return aoJogador(playerId, { type: 'jogoDeMesa.recusado', propId, motivo: 'jogando' })
        p.assistindo.add(playerId)
      }
      return aoJogador(playerId, estadoPara(p, lugar))
    },

    sair(playerId, id) {
      partidas.get(id)?.assistindo.delete(playerId)
      return []
    },

    verAsMaos(id, ligado) {
      const p = partidas.get(id)
      if (p === undefined || acabou(p) || p.motor.maosAbertas === undefined || p.mestreVe === ligado) return []
      if (ligado && lugarPorChave(p.lugares, 'mestre') !== -1) return []
      p.mestreVe = ligado
      return estadoATodos(p)
    },

    tirarDaPartida(id, lugar) {
      const p = partidas.get(id)
      if (p === undefined || acabou(p) || (p.motor.segueSemQuemSaiu !== true && !roboAssume(p))) return []
      const quem = p.lugares[lugar]
      return quem?.tipo === 'jogador' && ctx.conexaoDe(quem.playerId) === null ? desistirDoLugar(p, lugar) : []
    },

    encerrar(id) {
      const c = convites.get(id)
      if (c !== undefined) return fecharConvite(c, 'O mestre cancelou o desafio.', true)
      const p = partidas.get(id)
      return p === undefined || acabou(p) ? null : encerrarPartida(p, 'A partida foi encerrada pelo mestre.', false)
    },

    entrou(playerId) {
      const chave = chaveDoJogador(playerId)
      const dosConvites = [...convites.values()].flatMap((c) => {
        const lugar = lugarPorChave(c.lugares, chave)
        return segueNoConvite(c.respostas[lugar]) ? aoJogador(playerId, conviteMsg(c, lugar)) : []
      })
      const dasPartidas = emAndamento().flatMap((p) => {
        // De volta ao lugar: todos veem o lugar religado, e ele recebe o estado de novo.
        const lugar = lugarPorChave(p.lugares, chave)
        if (lugar !== -1) {
          voltouAMesa(p.prazo, lugar, p.motor.vez(p.estado) === lugar)
          return estadoATodos(p)
        }
        return p.assistindo.has(playerId) ? aoJogador(playerId, estadoPara(p, null)) : []
      })
      return [...despedidas.naVolta(playerId), ...dosConvites, ...dasPartidas]
    },

    caiu(playerId) {
      // A partida espera a volta: os outros lugares e quem assiste veem o lugar dele desligado.
      const chave = chaveDoJogador(playerId)
      const dasPartidas = emAndamento().flatMap((p) => (lugarPorChave(p.lugares, chave) === -1 ? [] : estadoATodos(p)))
      return [...tirarDosConvites(playerId, true), ...dasPartidas]
    },

    esquecer(playerId) {
      const chave = chaveDoJogador(playerId)
      const dasPartidas = emAndamento().flatMap((p) => {
        p.assistindo.delete(playerId)
        const lugar = lugarPorChave(p.lugares, chave)
        return lugar === -1 ? [] : desistirDoLugar(p, lugar)
      })
      return [...tirarDosConvites(playerId, false), ...dasPartidas]
    },

    juntar(de, para) {
      const chave = chaveDoJogador(de)
      const chavePara = chaveDoJogador(para.playerId)
      const pessoa: PessoaNaMesa = { tipo: 'jogador', playerId: para.playerId, nome: para.nome }
      const dosConvites = [...convites.values()].flatMap((c) => {
        const lugar = lugarPorChave(c.lugares, chave)
        if (!segueNoConvite(c.respostas[lugar])) return []
        if (lugarPorChave(c.lugares, chavePara) !== -1) return sairDoConvite(c, lugar, `${nomeDe(c.lugares[lugar])} saiu.`, 'Você saiu do desafio.', false)
        c.lugares[lugar] = pessoa
        // Os outros lugares veem o nome certo; o dele chega pelo `entrou` da conexão nova.
        return c.lugares.flatMap((l, i) => (i === lugar || !segueNoConvite(c.respostas[i]) ? [] : aPessoa(l, conviteMsg(c, i))))
      })
      const dasPartidas = emAndamento().flatMap((p) => {
        const lugar = lugarPorChave(p.lugares, chave)
        const temLugar = lugarPorChave(p.lugares, chavePara) !== -1
        if (p.assistindo.delete(de) && !temLugar && !sentadoEmPartida(para.playerId)) p.assistindo.add(para.playerId)
        if (lugar === -1) return []
        if (temLugar) return desistirDoLugar(p, lugar)
        // O estado com o nome novo sai a todos pelo `entrou` da conexão nova.
        p.lugares[lugar] = pessoa
        for (const outra of partidas.values()) outra.assistindo.delete(para.playerId)
        return []
      })
      return [...dosConvites, ...dasPartidas]
    },

    mesasQueSairam(continua) {
      const dosConvites = [...convites.values()].flatMap((c) => (continua(c.propId) ? [] : fecharConvite(c, MOTIVO_DA_MESA_QUE_SAIU, false)))
      const dasPartidas = emAndamento().flatMap((p) => (continua(p.propId) ? [] : encerrarPartida(p, MOTIVO_DA_MESA_QUE_SAIU, true)))
      return [...dosConvites, ...dasPartidas]
    },

    esperaDosRobos(parada) {
      const esperas = emAndamento().flatMap((p): number[] => {
        const hora = horaDaMesa(p.prazo, agora())
        const doRobo = roboDaVez(p)
        const ateORobo = doRobo === null ? [] : [doRobo.quando - hora]
        if (p.motor.relogio === undefined) return ateORobo
        const mesaParou = p.prazo.parouEm !== null
        if ((parada?.(p.propId) ?? false) !== mesaParou) return [0]
        const { prazo } = acertarPrazoDe(p)
        return mesaParou ? [TIQUE_DA_MESA_MS] : [TIQUE_DA_MESA_MS, ...ateORobo, ...(prazo === null ? [] : [prazo - hora])]
      })
      // Inteiro para cima: a demora sorteada tem fração, e acordar antes da hora só faria a ponte acordar de novo.
      return esperas.length === 0 ? null : Math.max(0, Math.ceil(Math.min(...esperas)))
    },

    passoDosRobos(parada) {
      return emAndamento().flatMap((p) => {
        if (p.motor.relogio !== undefined) {
          // A mesa inteira lê que parou, ou que voltou.
          if (pararAMesa(p.prazo, parada?.(p.propId) ?? false, agora())) return estadoATodos(p)
          if (p.prazo.parouEm !== null) return []
          if (venceu(acertarPrazoDe(p), agora())) return agirPeloTempo(p)
        }
        const robo = roboDaVez(p)
        if (robo === null || robo.quando > horaDaMesa(p.prazo, agora())) return []
        p.relogio.quando.delete(robo.lugar)
        const lances = lancesDe(p.motor, p.estado, robo.lugar)
        const indice = p.motor.robo?.escolher(p.motor.visaoDoLugar(p.estado, robo.lugar), lances, p.relogio.acaso, nomeDe(p.lugares[robo.lugar])) ?? 0
        // Escolha fora da lista não trava a mesa: vale o primeiro lance.
        return jogar(p, robo.lugar, lances[indice] ?? lances[0])
      })
    },

    doMestre() {
      return {
        convites: [...convites.values()].map((c) => ({
          convite: c.id,
          propId: c.propId,
          jogo: c.jogo,
          nomes: nomesDe(c.lugares),
          aceitos: c.respostas.map((r) => r === 'aceitou'),
          respostas: [...c.respostas],
          ...quemCaiu(c),
          podeComecar: podeComecar(c),
          decide: temOQueDecidir(c),
          ...robosDoConvite(c),
          ...(temOQueDecidir(c) ? saidasDoConvite(c) : {}),
          lugarDoMestre: lugarOuNulo(lugarPorChave(c.lugares, 'mestre')),
          ...(c.opcoes === undefined ? {} : { opcoes: c.opcoes }),
        })),
        partidas: [...partidas.values()].map(partidaNoMestre),
        avisos: structuredClone(avisos),
      }
    },
  }
}
