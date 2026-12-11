import type { IdDoJogo, Resultado } from '../lib/jogosDeMesa/contrato'
import { isRecord } from '../lib/fio/validar'
import { leitorTolerante } from '../lib/fio/leitorTolerante'

/**
 * JOGOS DE MESA (09/12/2026, docs/design/jogos-de-mesa/PLANO.md §4) — as
 * mensagens de quem toca numa mesa do mapa e desafia um colega ou o mestre
 * para Xadrez, Damas ou Dominó. Prefixo `jogoDeMesa.`: "mesa" sozinho já é a
 * tela da TV no código (`isTable`, `telaDaMesa`).
 *
 *  - jogador → host: `abrir` (tocou na mesa), `desafiar`, `cancelar`,
 *    `responder` (ao convite), `lance`, `desistir`, `assistir` e `sair`;
 *  - host → jogador, sempre a UMA conexão: `mesa` (o que a mesa oferece),
 *    `recusado`, `convite`, `conviteFechado`, `estado` e `fim`.
 *
 * O lance viaja por ÍNDICE: o host manda ao lugar da vez a lista de lances
 * válidos e o jogador devolve só o índice e a `versao` do estado que viu.
 * Assim o parser do host só lê inteiros e o motor nunca recebe objeto vindo
 * do jogador. A `visao` e os lances são JSON do motor de cada jogo: aqui só
 * passam pelo teto de tamanho; quem lê a forma é a janela do jogo.
 *
 * Este módulo não importa `protocol.ts`, que importa daqui.
 */

/** Teto de todo id que viaja (mesa, convite, partida, referência, reqId): o host gera UUID, 36. */
export const JOGO_DE_MESA_ID_MAX = 64
/** Quem desafia chama até 3: o maior jogo, o dominó, é para 4. */
export const JOGO_DE_MESA_CONVIDADOS_MAX = 3
/** Lugares numa partida: o dominó a 4 é o máximo do contrato. */
export const JOGO_DE_MESA_LUGARES_MAX = 4
/** Lances que o host manda de uma vez (o xadrez tem uns 40); o índice do jogador fica abaixo disso. */
export const JOGO_DE_MESA_LANCES_MAX = 512
/** Colegas que a mesa oferece: mais que isso nem cabe na sala (`MAX_PLAYERS` do Rust é 16). */
export const JOGO_DE_MESA_CONVIDAVEIS_MAX = 16
/** Teto do nome que viaja (o nome efetivo na sala, com "(2)" e tudo). */
export const JOGO_DE_MESA_NOME_MAX = 64
/** Teto da visão de um lugar, em valores JSON: a do xadrez tem uns 200 (64 casas e a repetição). */
export const JOGO_DE_MESA_VISAO_NOS_MAX = 4096
/** A referência fixa do mestre na lista de convidados; a dos colegas vem do `jogoDeMesa.mesa`. */
export const JOGO_DE_MESA_REF_DO_MESTRE = 'mestre'
/** Teto de um lance só, em valores JSON: o caminho mais longo das damas cabe com folga. */
const LANCE_NOS_MAX = 64
const JSON_PROFUNDIDADE_MAX = 8
const JSON_TEXTO_MAX = 256
const MOTIVO_MAX = 160

/** Record e não lista: id novo no contrato que não entre aqui não compila. */
const JOGOS_NO_FIO: Record<IdDoJogo, IdDoJogo> = { xadrez: 'xadrez', damas: 'damas', domino: 'domino' }
const IDS_DOS_JOGOS: readonly IdDoJogo[] = Object.values(JOGOS_NO_FIO)

export type MotivoDaRecusaDeMesa = 'longe' | 'indisponivel' | 'ocupado'
const MOTIVOS_DA_RECUSA: readonly MotivoDaRecusaDeMesa[] = ['longe', 'indisponivel', 'ocupado']

export interface JogoDeMesaAbrirMessage {
  type: 'jogoDeMesa.abrir' | 'jogoDeMesa.assistir'
  propId: string
}

export interface JogoDeMesaDesafiarMessage {
  type: 'jogoDeMesa.desafiar'
  propId: string
  jogo: IdDoJogo
  /** Referências do `jogoDeMesa.mesa` e/ou `JOGO_DE_MESA_REF_DO_MESTRE`, na ordem dos lugares depois de quem desafia. */
  convidados: string[]
  reqId: string
}

export interface JogoDeMesaCancelarMessage {
  type: 'jogoDeMesa.cancelar'
  convite: string
}

export interface JogoDeMesaResponderMessage {
  type: 'jogoDeMesa.responder'
  convite: string
  aceito: boolean
}

export interface JogoDeMesaLanceMessage {
  type: 'jogoDeMesa.lance'
  partida: string
  /** A versão do estado que o jogador viu: velha, o lance morre calado. */
  versao: number
  /** Posição na lista `lances` do último `jogoDeMesa.estado`. */
  indice: number
}

export interface JogoDeMesaPartidaMessage {
  type: 'jogoDeMesa.desistir' | 'jogoDeMesa.sair'
  partida: string
}

export type JogoDeMesaPlayerMessage =
  | JogoDeMesaAbrirMessage
  | JogoDeMesaDesafiarMessage
  | JogoDeMesaCancelarMessage
  | JogoDeMesaResponderMessage
  | JogoDeMesaLanceMessage
  | JogoDeMesaPartidaMessage

export interface JogoNaMesa {
  id: IdDoJogo
  nome: string
  min: number
  max: number
}

export interface ConvidavelNaMesa {
  /** Referência opaca, nunca o playerId. */
  ref: string
  nome: string
}

export interface PartidaNaMesa {
  partida: string
  jogo: IdDoJogo
  nomes: string[]
}

export interface JogoDeMesaMesaMessage {
  type: 'jogoDeMesa.mesa'
  propId: string
  jogos: JogoNaMesa[]
  convidaveis: ConvidavelNaMesa[]
  /** O mestre pode ser chamado. */
  mestre: boolean
  /** Já há partida nesta mesa: a oferta é "Assistir". */
  emAndamento?: PartidaNaMesa
}

export interface JogoDeMesaRecusadoMessage {
  type: 'jogoDeMesa.recusado'
  propId: string
  motivo: MotivoDaRecusaDeMesa
}

export interface JogoDeMesaConviteMessage {
  type: 'jogoDeMesa.convite'
  convite: string
  jogo: IdDoJogo
  /** Nome de quem desafia. */
  de: string
  /** Nomes na ordem dos lugares. */
  nomes: string[]
  /**
   * O lugar desta conexão em `nomes`: 0 é quem desafiou (o convite volta para
   * ele também, para poder cancelar). A partida que nasce do convite tem o
   * mesmo id: o `jogoDeMesa.estado` com `partida` igual fecha o cartão.
   */
  lugar: number
}

export interface JogoDeMesaConviteFechadoMessage {
  type: 'jogoDeMesa.conviteFechado'
  convite: string
  /** Em palavras, pronto para mostrar ("Bia recusou"). */
  motivo: string
}

export interface JogoDeMesaEstadoMessage {
  type: 'jogoDeMesa.estado'
  partida: string
  jogo: IdDoJogo
  versao: number
  /** O lugar desta conexão; `null` = quem assiste. */
  lugar: number | null
  nomes: string[]
  /** Quem de cada lugar está conectado (o mestre sempre); `false` = caiu, e a partida espera a volta. Ausente = todos. */
  conectados?: boolean[]
  /** Lugar da vez; `null` = a partida acabou. */
  vez: number | null
  /** `visaoDoLugar(estado, lugar)` do motor do `jogo`, nunca o estado inteiro. */
  visao: unknown
  /** `lancesValidos` do motor, só para o lugar da vez. */
  lances?: unknown[]
  resultado?: Resultado
}

export type JogoDeMesaFimMessage = { type: 'jogoDeMesa.fim'; partida: string } & ({ resultado: Resultado } | { motivo: string })

export type JogoDeMesaHostMessage =
  | JogoDeMesaMesaMessage
  | JogoDeMesaRecusadoMessage
  | JogoDeMesaConviteMessage
  | JogoDeMesaConviteFechadoMessage
  | JogoDeMesaEstadoMessage
  | JogoDeMesaFimMessage

function textoEntre(value: unknown, min: number, max: number): value is string {
  return typeof value === 'string' && value.length >= min && value.length <= max
}

function inteiroEntre(value: unknown, min: number, max: number): value is number {
  return Number.isSafeInteger(value) && (value as number) >= min && (value as number) <= max
}

function umDaLista<T>(lista: readonly T[], value: unknown): T | undefined {
  return lista.find((item) => item === value)
}

/** Lista com teto: `null` para o que não é lista, passa do teto ou tem um item torto. */
function listaDe<T>(value: unknown, max: number, ler: (item: unknown) => T | null, min = 0): T[] | null {
  if (!Array.isArray(value) || value.length < min || value.length > max) return null
  const itens: unknown[] = value
  const lidos: T[] = []
  for (const item of itens) {
    const lido = ler(item)
    if (lido === null) return null
    lidos.push(lido)
  }
  return lidos
}

const idValido = (value: unknown): value is string => textoEntre(value, 1, JOGO_DE_MESA_ID_MAX)
const lerId = (value: unknown): string | null => (idValido(value) ? value : null)
const lerNome = (value: unknown): string | null => (textoEntre(value, 1, JOGO_DE_MESA_NOME_MAX) ? value : null)
const lerNomes = (value: unknown): string[] | null => listaDe(value, JOGO_DE_MESA_LUGARES_MAX, lerNome, 1)

/** JSON puro (null, booleano, número finito, texto curto, lista, objeto) com no máximo `orcamento` valores. */
function ehJsonLimitado(value: unknown, orcamento: number): boolean {
  let restantes = orcamento
  const visitar = (item: unknown, profundidade: number): boolean => {
    restantes -= 1
    if (restantes < 0 || profundidade > JSON_PROFUNDIDADE_MAX) return false
    if (item === null || typeof item === 'boolean') return true
    if (typeof item === 'number') return Number.isFinite(item)
    if (typeof item === 'string') return item.length <= JSON_TEXTO_MAX
    if (Array.isArray(item)) return item.every((filho: unknown) => visitar(filho, profundidade + 1))
    return isRecord(item) && Object.values(item).every((filho) => visitar(filho, profundidade + 1))
  }
  return visitar(value, 0)
}

function lerDesafio(value: Record<string, unknown>): JogoDeMesaDesafiarMessage | null {
  const { propId, reqId } = value
  const jogo = umDaLista(IDS_DOS_JOGOS, value.jogo)
  const convidados = listaDe(value.convidados, JOGO_DE_MESA_CONVIDADOS_MAX, lerId, 1)
  if (!idValido(propId) || !idValido(reqId) || jogo === undefined || convidados === null) return null
  // A mesma pessoa em dois lugares não é partida.
  if (new Set(convidados).size !== convidados.length) return null
  return { type: 'jogoDeMesa.desafiar', propId, jogo, convidados, reqId }
}

function lerLance(value: Record<string, unknown>): JogoDeMesaLanceMessage | null {
  const { partida, versao, indice } = value
  if (!idValido(partida) || !inteiroEntre(versao, 0, Number.MAX_SAFE_INTEGER)) return null
  if (!inteiroEntre(indice, 0, JOGO_DE_MESA_LANCES_MAX - 1)) return null
  return { type: 'jogoDeMesa.lance', partida, versao, indice }
}

/** Do jogador, no host. Qualquer campo torto recusa a mensagem inteira. */
export function parseJogoDeMesaPlayerMessage(value: unknown): JogoDeMesaPlayerMessage | null {
  if (!isRecord(value)) return null
  switch (value.type) {
    case 'jogoDeMesa.abrir':
    case 'jogoDeMesa.assistir':
      return idValido(value.propId) ? { type: value.type, propId: value.propId } : null
    case 'jogoDeMesa.desafiar':
      return lerDesafio(value)
    case 'jogoDeMesa.cancelar':
      return idValido(value.convite) ? { type: 'jogoDeMesa.cancelar', convite: value.convite } : null
    case 'jogoDeMesa.responder':
      if (!idValido(value.convite) || typeof value.aceito !== 'boolean') return null
      return { type: 'jogoDeMesa.responder', convite: value.convite, aceito: value.aceito }
    case 'jogoDeMesa.lance':
      return lerLance(value)
    case 'jogoDeMesa.desistir':
    case 'jogoDeMesa.sair':
      return idValido(value.partida) ? { type: value.type, partida: value.partida } : null
    default:
      return null
  }
}

function lerJogoNaMesa(value: unknown): JogoNaMesa | null {
  if (!isRecord(value)) return null
  const id = umDaLista(IDS_DOS_JOGOS, value.id)
  const { nome, min, max } = value
  if (id === undefined || !textoEntre(nome, 1, JOGO_DE_MESA_NOME_MAX)) return null
  if (!inteiroEntre(min, 1, JOGO_DE_MESA_LUGARES_MAX) || !inteiroEntre(max, min, JOGO_DE_MESA_LUGARES_MAX)) return null
  return { id, nome, min, max }
}

function lerConvidavel(value: unknown): ConvidavelNaMesa | null {
  if (!isRecord(value) || !idValido(value.ref) || !textoEntre(value.nome, 1, JOGO_DE_MESA_NOME_MAX)) return null
  return { ref: value.ref, nome: value.nome }
}

function lerPartidaNaMesa(value: unknown): PartidaNaMesa | null {
  if (!isRecord(value)) return null
  const jogo = umDaLista(IDS_DOS_JOGOS, value.jogo)
  const nomes = lerNomes(value.nomes)
  if (!idValido(value.partida) || jogo === undefined || nomes === null) return null
  return { partida: value.partida, jogo, nomes }
}

function lerMesa(value: Record<string, unknown>): JogoDeMesaMesaMessage | null {
  const jogos = listaDe(value.jogos, IDS_DOS_JOGOS.length, lerJogoNaMesa)
  const convidaveis = listaDe(value.convidaveis, JOGO_DE_MESA_CONVIDAVEIS_MAX, lerConvidavel)
  const { propId, mestre } = value
  if (!idValido(propId) || jogos === null || convidaveis === null || typeof mestre !== 'boolean') return null
  const mesa: JogoDeMesaMesaMessage = { type: 'jogoDeMesa.mesa', propId, jogos, convidaveis, mestre }
  // Fase 2 da arrumação: a partida em andamento torta sai sozinha com aviso e a mesa chega sem ela.
  const emAndamento = leitorTolerante('jogador:jogoDeMesa.mesa')('emAndamento', value.emAndamento, lerPartidaNaMesa)
  return emAndamento === undefined ? mesa : { ...mesa, emAndamento }
}

function lerResultado(value: unknown): Resultado | null {
  if (!isRecord(value) || typeof value.empate !== 'boolean' || !textoEntre(value.motivo, 0, MOTIVO_MAX)) return null
  const lerLugar = (item: unknown): number | null => (inteiroEntre(item, 0, JOGO_DE_MESA_LUGARES_MAX - 1) ? item : null)
  const vencedores = listaDe(value.vencedores, JOGO_DE_MESA_LUGARES_MAX, lerLugar)
  if (vencedores === null) return null
  const resultado: Resultado = { vencedores, empate: value.empate, motivo: value.motivo }
  // Fase 2 da arrumação: os pontos tortos saem sozinhos com aviso e o resultado chega sem eles.
  const lerPonto = (item: unknown): number | null => (typeof item === 'number' && Number.isFinite(item) ? item : null)
  const pontos = leitorTolerante('jogador:jogoDeMesa.resultado')('pontos', value.pontos, (item) => listaDe(item, JOGO_DE_MESA_LUGARES_MAX, lerPonto))
  return pontos === undefined ? resultado : { ...resultado, pontos }
}

/** Lugar desta conexão ou da vez: `null`, ou um dos lugares da partida. */
function lugarOuNulo(value: unknown, total: number): value is number | null {
  return value === null || inteiroEntre(value, 0, total - 1)
}

function lerEstado(value: Record<string, unknown>): JogoDeMesaEstadoMessage | null {
  const { partida, versao, lugar, vez, visao } = value
  const jogo = umDaLista(IDS_DOS_JOGOS, value.jogo)
  const nomes = lerNomes(value.nomes)
  if (!idValido(partida) || jogo === undefined || nomes === null || !inteiroEntre(versao, 0, Number.MAX_SAFE_INTEGER)) return null
  if (!lugarOuNulo(lugar, nomes.length) || !lugarOuNulo(vez, nomes.length)) return null
  if (!ehJsonLimitado(visao, JOGO_DE_MESA_VISAO_NOS_MAX)) return null
  const estado: JogoDeMesaEstadoMessage = { type: 'jogoDeMesa.estado', partida, jogo, versao, lugar, nomes, vez, visao }
  // Fase 2 da arrumação: cada opcional torto sai sozinho com aviso e o estado chega sem ele.
  const opcional = leitorTolerante('jogador:jogoDeMesa.estado')
  const conectados = opcional('conectados', value.conectados, (item) => {
    const lidos = listaDe(item, JOGO_DE_MESA_LUGARES_MAX, (cada) => (typeof cada === 'boolean' ? cada : null))
    return lidos !== null && lidos.length === nomes.length ? lidos : null
  })
  if (conectados !== undefined) estado.conectados = conectados
  const lances = opcional('lances', value.lances, (item) => listaDe(item, JOGO_DE_MESA_LANCES_MAX, (cada) => (cada !== null && ehJsonLimitado(cada, LANCE_NOS_MAX) ? cada : null)))
  if (lances !== undefined) estado.lances = lances
  const resultado = opcional('resultado', value.resultado, lerResultado)
  if (resultado !== undefined) estado.resultado = resultado
  return estado
}

function lerFim(value: Record<string, unknown>): JogoDeMesaFimMessage | null {
  const { partida } = value
  if (!idValido(partida)) return null
  if (value.resultado === undefined) {
    return textoEntre(value.motivo, 1, MOTIVO_MAX) ? { type: 'jogoDeMesa.fim', partida, motivo: value.motivo } : null
  }
  const resultado = lerResultado(value.resultado)
  return resultado === null ? null : { type: 'jogoDeMesa.fim', partida, resultado }
}

/** Do host, no jogador. O host é de confiança, mas a mensagem torta cai inteira em vez de virar meia janela. */
export function parseJogoDeMesaHostMessage(value: unknown): JogoDeMesaHostMessage | null {
  if (!isRecord(value)) return null
  switch (value.type) {
    case 'jogoDeMesa.mesa':
      return lerMesa(value)
    case 'jogoDeMesa.recusado': {
      const motivo = umDaLista(MOTIVOS_DA_RECUSA, value.motivo)
      return idValido(value.propId) && motivo !== undefined ? { type: 'jogoDeMesa.recusado', propId: value.propId, motivo } : null
    }
    case 'jogoDeMesa.convite': {
      const jogo = umDaLista(IDS_DOS_JOGOS, value.jogo)
      const nomes = lerNomes(value.nomes)
      if (!idValido(value.convite) || jogo === undefined || !textoEntre(value.de, 1, JOGO_DE_MESA_NOME_MAX) || nomes === null) return null
      if (!inteiroEntre(value.lugar, 0, nomes.length - 1)) return null
      return { type: 'jogoDeMesa.convite', convite: value.convite, jogo, de: value.de, nomes, lugar: value.lugar }
    }
    case 'jogoDeMesa.conviteFechado':
      if (!idValido(value.convite) || !textoEntre(value.motivo, 1, MOTIVO_MAX)) return null
      return { type: 'jogoDeMesa.conviteFechado', convite: value.convite, motivo: value.motivo }
    case 'jogoDeMesa.estado':
      return lerEstado(value)
    case 'jogoDeMesa.fim':
      return lerFim(value)
    default:
      return null
  }
}
