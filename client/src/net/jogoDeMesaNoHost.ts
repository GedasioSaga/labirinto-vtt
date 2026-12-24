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
  /** Já dá para começar com quem aceitou: quem convidou (lugar 0) decide. */
  podeComecar: boolean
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
  doMestre(): JogosDeMesaNoMestre
}

/** Quem ocupa um lugar da partida. `saiu` = desistiu num jogo que segue sem ele: o lugar fica vazio, com o nome. */
type LugarNaPartida = PessoaNaMesa | { tipo: 'saiu'; nome: string }

interface Convite {
  id: string
  propId: string
  jogo: IdDoJogo
  motor: MotorDeJogoDeMesa
  lugares: PessoaNaMesa[]
  respostas: RespostaAoConvite[]
  opcoes?: OpcoesDaPartida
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

/** O jogo é para `pessoas`? */
const serveA = (motor: MotorDeJogoDeMesa, pessoas: number): boolean =>
  pessoas >= motor.lugares.min && pessoas <= motor.lugares.max && (motor.lugaresPossiveis?.includes(pessoas) ?? true)

/** Ainda conta com o lugar: aceitou, ou não respondeu. */
const segueNoConvite = (r: RespostaAoConvite | undefined): boolean => r === 'aceitou' || r === 'espera'
const quantosAceitaram = (c: Convite): number => c.respostas.filter((r) => r === 'aceitou').length
/** Com alguém de fora: quem convidou pode começar com quem aceitou. Com todos, a partida começa sozinha. */
const podeComecar = (c: Convite): boolean => serveA(c.motor, quantosAceitaram(c))
/** Com quem sobrou no convite, todos ou só alguns, ainda dá um número que o jogo aceita. */
function aindaDa(c: Convite, respostas: readonly RespostaAoConvite[]): boolean {
  const sobraram = respostas.filter(segueNoConvite).length
  return Array.from({ length: sobraram }, (_, i) => i + 1).some((n) => serveA(c.motor, n))
}
/** Um lugar de quem não vem: outra pessoa pode sentar ali. A dois, o convite recusado fecha. */
const temVaga = (c: Convite): boolean => c.lugares.length > 2 && c.respostas.some((r) => !segueNoConvite(r))
/** Quem aceitou, quando com todos não dá o número do jogo e a dois dá: quem convidou escolhe um. */
function escolheUm(c: Convite): number[] {
  if (podeComecar(c) || !serveA(c.motor, 2)) return []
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
    // Só quem convidou decide com quem começa; a dois não há o que decidir.
    ...(lugar === 0 && c.lugares.length > 2 ? { respostas: [...c.respostas], ...(podeComecar(c) ? { podeComecar: true as const } : {}), ...saidasDoConvite(c) } : {}),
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

  /** Quem de cada lugar está conectado agora: quem caiu aparece desligado, e a partida espera. */
  const conectadosDe = (p: Partida): boolean[] => p.lugares.map((l) => l.tipo !== 'jogador' || ctx.conexaoDe(l.playerId) !== null)

  const estadoPara = (p: Partida, lugar: number | null): JogoDeMesaEstadoMessage => ({
    type: 'jogoDeMesa.estado',
    partida: p.id,
    jogo: p.jogo,
    versao: p.versao,
    lugar,
    nomes: nomesDe(p.lugares),
    conectados: conectadosDe(p),
    ...vistaDe(p, lugar),
    ...(p.mestreVe ? { mestreVe: true as const } : {}),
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

  /** Senta quem aceitou (ou só `com`), na ordem do convite; quem ficou de fora sabe. */
  const comecar = (c: Convite, com?: readonly number[]): SaidaDoJogoDeMesa[] => {
    const senta = (i: number): boolean => c.respostas[i] === 'aceitou' && (com === undefined || i === 0 || com.includes(i))
    const lugares = c.lugares.filter((_, i) => senta(i))
    let estado: unknown
    try {
      estado = c.motor.comecar(lugares.length, sementeDe(ctx.randomId()), c.opcoes)
    } catch {
      return fecharConvite(c, 'O jogo não pôde começar.', false)
    }
    convites.delete(c.id)
    // A partida que acabou nesta mesa sai da lista do mestre: fica só a nova.
    for (const [id, velha] of partidas) if (velha.propId === c.propId) partidas.delete(id)
    // Quem senta para de assistir às outras mesas: cada lance delas tomaria a janela do jogo dele.
    for (const l of lugares) if (l.tipo === 'jogador') for (const outra of partidas.values()) outra.assistindo.delete(l.playerId)
    const p: Partida = { id: c.id, propId: c.propId, jogo: c.jogo, motor: c.motor, estado, versao: 0, antes: [], lugares, assistindo: new Set(), encerradaPeloMestre: false, mestreVe: false }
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

  const desistirDoLugar = (p: Partida, lugar: number): SaidaDoJogoDeMesa[] => {
    p.estado = p.motor.desistir(p.estado, lugar)
    p.versao += 1
    const quem = p.lugares[lugar]
    // O aviso diz quem desistiu: o resultado do motor só diz "desistência".
    if (quem.tipo !== 'mestre') avisarOMestre(p, { tipo: 'partida', motivo: `${nomeDe(quem)} desistiu.` })
    if (p.motor.resultado(p.estado) !== null) return depoisDaMudanca(p, false)
    if (p.motor.segueSemQuemSaiu === true) {
      p.lugares[lugar] = { tipo: 'saiu', nome: nomeDe(quem) }
      p.antes = []
      return [...despedirPessoa(quem, { type: 'jogoDeMesa.fim', partida: p.id, motivo: 'Você saiu da partida' }), ...estadoATodos(p)]
    }
    // Motor que não fecha a partida na desistência: o host fecha, sem vencedor.
    return encerrarPartida(p, `${nomeDe(quem)} desistiu.`, false)
  }

  /** Tira dos convites quem caiu ou foi expulso. */
  const tirarDosConvites = (playerId: string): SaidaDoJogoDeMesa[] => {
    const chave = chaveDoJogador(playerId)
    return [...convites.values()].flatMap((c) => {
      const lugar = lugarPorChave(c.lugares, chave)
      return segueNoConvite(c.respostas[lugar]) ? sairDoConvite(c, lugar, `${nomeDe(c.lugares[lugar])} saiu.`, 'Você saiu do desafio.', false) : []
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
    return depoisDaMudanca(p, p.lugares[lugar].tipo !== 'mestre')
  }

  const partidaNoMestre = (p: Partida): PartidaNoMestre => {
    const lugar = lugarOuNulo(lugarPorChave(p.lugares, 'mestre'))
    return {
      partida: p.id,
      propId: p.propId,
      jogo: p.jogo,
      nomes: nomesDe(p.lugares),
      conectados: conectadosDe(p),
      versao: p.versao,
      lugarDoMestre: lugar,
      acabou: acabou(p),
      // Cópia: o motor pode devolver pedaços do próprio estado, e a tela do mestre não mexe nele.
      ...structuredClone(vistaDe(p, lugar)),
      // Quem joga nunca tem a chave: a tela dele mostra só a própria mão.
      ...(lugar === null && p.motor.maosAbertas !== undefined ? { verAsMaos: p.mestreVe } : {}),
      ...(p.motor.segueSemQuemSaiu === true ? { podeTirar: true as const } : {}),
      ...(lugar === null && p.mestreVe ? { maosAbertas: p.motor.maosAbertas?.(p.estado) } : {}),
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

    desafiar({ propId, jogo, quem, convidados, opcoes }) {
      const recusa = (motivo: MotivoDaRecusaDeMesa) => ({ outbound: [], resultado: { ok: false as const, motivo } })
      const motor = ctx.catalogo[jogo]
      const lugares = [quem, ...convidados]
      if (motor === undefined || !serveA(motor, lugares.length)) return recusa('indisponivel')
      if (new Set(lugares.map(chaveDe)).size !== lugares.length) return recusa('indisponivel')
      if (mesaOcupada(propId) || lugares.some((l) => l.tipo === 'jogador' && jogadorOcupado(l.playerId))) return recusa('ocupado')
      const semOJogo = (l: PessoaNaMesa): boolean => l.tipo === 'jogador' && ctx.conhece?.(l.playerId, jogo) === false
      const respostas = lugares.map((l, i): RespostaAoConvite => (i === 0 ? 'aceitou' : semOJogo(l) ? 'recarregar' : 'espera'))
      const c: Convite = { id: ctx.randomId(), propId, jogo, motor, lugares, respostas }
      if (motor.opcoes !== undefined) c.opcoes = lerOpcoes(motor.opcoes, opcoes)
      lugares.forEach((l, i) => {
        if (respostas[i] === 'recarregar') avisarOMestre(c, { tipo: 'convite', motivo: `${nomeDe(l)} precisa recarregar a página.` })
      })
      if (!aindaDa(c, respostas)) return recusa('recarregar')
      convites.set(c.id, c)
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
        return serveA(c.motor, new Set(quais).size + 1) ? comecar(c, quais) : []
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
      if (p === undefined || acabou(p) || p.motor.segueSemQuemSaiu !== true) return []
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
        if (lugarPorChave(p.lugares, chave) !== -1) return estadoATodos(p)
        return p.assistindo.has(playerId) ? aoJogador(playerId, estadoPara(p, null)) : []
      })
      return [...despedidas.naVolta(playerId), ...dosConvites, ...dasPartidas]
    },

    caiu(playerId) {
      // A partida espera a volta: os outros lugares e quem assiste veem o lugar dele desligado.
      const chave = chaveDoJogador(playerId)
      const dasPartidas = emAndamento().flatMap((p) => (lugarPorChave(p.lugares, chave) === -1 ? [] : estadoATodos(p)))
      return [...tirarDosConvites(playerId), ...dasPartidas]
    },

    esquecer(playerId) {
      const chave = chaveDoJogador(playerId)
      const dasPartidas = emAndamento().flatMap((p) => {
        p.assistindo.delete(playerId)
        const lugar = lugarPorChave(p.lugares, chave)
        return lugar === -1 ? [] : desistirDoLugar(p, lugar)
      })
      return [...tirarDosConvites(playerId), ...dasPartidas]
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

    doMestre() {
      return {
        convites: [...convites.values()].map((c) => ({
          convite: c.id,
          propId: c.propId,
          jogo: c.jogo,
          nomes: nomesDe(c.lugares),
          aceitos: c.respostas.map((r) => r === 'aceitou'),
          respostas: [...c.respostas],
          podeComecar: podeComecar(c),
          ...(c.lugares.length > 2 ? saidasDoConvite(c) : {}),
          lugarDoMestre: lugarOuNulo(lugarPorChave(c.lugares, 'mestre')),
          ...(c.opcoes === undefined ? {} : { opcoes: c.opcoes }),
        })),
        partidas: [...partidas.values()].map(partidaNoMestre),
        avisos: structuredClone(avisos),
      }
    },
  }
}
