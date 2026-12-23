import { isRecord } from '../lib/fio/validar'
import { DIFICULDADES_ALQUIMIA, FALA_MAX_LENGTH, NPC_MAX_LENGTH, RECEITAS_MAX, type DificuldadeAlquimia } from '../minigames/alquimia/tipos'
import { QUALIDADES, type QualidadeDoFrasco } from '../regras/alquimia/preparo'

/**
 * MESA DE ALQUIMIA — as mensagens entre o mestre e os jogadores (docs/design/alquimia/ENCAIXE.md). Aditivo como o resto do
 * protocolo: jogador antigo cai no `default` e ignora; mestre antigo responde `error invalid_message`.
 *
 *  - mestre → jogador: `alquimia.mesa` (a bancada abriu: as receitas e a dificuldade desta mesa), `alquimia.preparo` (o número que
 *    vale uma vez), `alquimia.frasco` (o que saiu, já com a mochila mudada) e `alquimia.recusado`;
 *  - jogador → mestre: `alquimia.pedir`, `alquimia.preparar`, `alquimia.fim` (a nota de cada etapa) e `alquimia.sair`.
 *
 * O preparo roda no aparelho dela e nada se gasta enquanto isso. Quem confere os ingredientes, calcula a qualidade, gasta e
 * entrega é o mestre (`alquimiaNoHost.ts`).
 *
 * Este módulo não importa `protocol.ts`, que importa daqui.
 */

/** Teto dos ids que viajam (o host gera um UUID, 36). */
export const ALQUIMIA_ID_MAX = 64
/** Nenhuma receita tem mais etapas que isto. */
export const ALQUIMIA_ETAPAS_MAX = 8
/** Teto do contador de preparos numa bancada aberta. */
const ALQUIMIA_VEZ_MAX = 100_000
const FRASCOS_MAX = 2

/**
 * Por que o mestre não deixou: `longe` = nenhuma ficha dela encostada; `batalha` = a cena está em combate; `falta` = o ingrediente
 * não está na mochila; `cheia` = a pilha do frasco já está no teto; `cedo` = as notas chegaram antes de dar tempo de jogar;
 * `indisponivel` = o resto (cena em pausa, mesa que o mestre desligou, receita que não é desta mesa).
 */
export type AlquimiaMotivoDaRecusa = 'longe' | 'batalha' | 'falta' | 'cheia' | 'cedo' | 'indisponivel'
const MOTIVOS: readonly AlquimiaMotivoDaRecusa[] = ['longe', 'batalha', 'falta', 'cheia', 'cedo', 'indisponivel']

export interface AlquimiaMesaMessage {
  type: 'alquimia.mesa'
  sessao: string
  pinId: string
  /** A ficha dela que está encostada na mesa: é da mochila dela que se gasta, e é nela que o frasco entra. */
  tokenId: string
  npc: string
  fala: string
  dificuldade: DificuldadeAlquimia
  /** `false`: a poção sai Boa na hora, sem jogo. */
  jogarOPreparo: boolean
  /** Ausente = todas as receitas da tabela. */
  receitas?: string[]
  /** Repetida porque a conexão é nova: a página que fechou esta bancada não a reabre. Ausente = aberta agora. */
  volta?: true
}

export interface AlquimiaPreparoMessage {
  type: 'alquimia.preparo'
  sessao: string
  /** Vale uma vez só, e é também a semente do preparo: a mesma em qualquer aparelho. */
  preparo: string
  receita: string
}

export interface AlquimiaFrascoMessage {
  type: 'alquimia.frasco'
  sessao: string
  preparo: string
  receita: string
  qualidade: QualidadeDoFrasco
  pureza: number
  /** Quantos frascos entraram na mochila (0 = virou borra, e nada foi gasto). */
  frascos: number
}

export interface AlquimiaRecusadoMessage {
  type: 'alquimia.recusado'
  pinId: string
  motivo: AlquimiaMotivoDaRecusa
}

export type AlquimiaHostMessage = AlquimiaMesaMessage | AlquimiaPreparoMessage | AlquimiaFrascoMessage | AlquimiaRecusadoMessage

export interface AlquimiaPedirMessage {
  type: 'alquimia.pedir'
  pinId: string
}

export interface AlquimiaPrepararMessage {
  type: 'alquimia.preparar'
  sessao: string
  receita: string
  /** O número deste clique na bancada aberta (1, 2, 3…): a mensagem repetida leva o mesmo, e não prepara de novo. */
  vez: number
}

export interface AlquimiaFimMessage {
  type: 'alquimia.fim'
  sessao: string
  preparo: string
  /** A nota de cada etapa, de 0 a 1, na ordem. */
  notas: number[]
}

export interface AlquimiaSairMessage {
  type: 'alquimia.sair'
  sessao: string
}

export type AlquimiaPlayerMessage = AlquimiaPedirMessage | AlquimiaPrepararMessage | AlquimiaFimMessage | AlquimiaSairMessage

// ─── Leitura ────────────────────────────────────────────────────────────────

const ehId = (valor: unknown): valor is string => typeof valor === 'string' && valor !== '' && valor.length <= ALQUIMIA_ID_MAX
const ehTexto = (valor: unknown, teto: number): valor is string => typeof valor === 'string' && valor.length <= teto
const ehFracao = (valor: unknown): valor is number => typeof valor === 'number' && Number.isFinite(valor) && valor >= 0 && valor <= 1
const ehInteiro = (valor: unknown, de: number, ate: number): valor is number => typeof valor === 'number' && Number.isSafeInteger(valor) && valor >= de && valor <= ate

/** A mensagem do jogador. `null` = torta. */
export function parseAlquimiaPlayerMessage(valor: unknown): AlquimiaPlayerMessage | null {
  if (!isRecord(valor)) return null
  const { type, sessao } = valor
  if (type === 'alquimia.pedir') return ehId(valor.pinId) ? { type, pinId: valor.pinId } : null
  if (!ehId(sessao)) return null
  if (type === 'alquimia.sair') return { type, sessao }
  if (type === 'alquimia.preparar') {
    const { receita, vez } = valor
    return ehId(receita) && ehInteiro(vez, 1, ALQUIMIA_VEZ_MAX) ? { type, sessao, receita, vez } : null
  }
  if (type === 'alquimia.fim') {
    const { preparo, notas } = valor
    if (!ehId(preparo) || !Array.isArray(notas) || notas.length > ALQUIMIA_ETAPAS_MAX || !notas.every(ehFracao)) return null
    return { type, sessao, preparo, notas: [...notas] }
  }
  return null
}

function lerMesa(valor: Record<string, unknown>, sessao: string): AlquimiaMesaMessage | null {
  const { pinId, tokenId, npc, fala, jogarOPreparo, receitas } = valor
  const dificuldade = DIFICULDADES_ALQUIMIA.find((nome) => nome === valor.dificuldade)
  if (!ehId(pinId) || !ehId(tokenId) || !ehTexto(npc, NPC_MAX_LENGTH) || !ehTexto(fala, FALA_MAX_LENGTH) || dificuldade === undefined || typeof jogarOPreparo !== 'boolean') return null
  if (receitas !== undefined && !(Array.isArray(receitas) && receitas.length <= RECEITAS_MAX && receitas.every(ehId))) return null
  return {
    type: 'alquimia.mesa', sessao, pinId, tokenId, npc, fala, dificuldade, jogarOPreparo,
    ...(receitas === undefined ? {} : { receitas: [...receitas] }),
    ...(valor.volta === true ? { volta: true } : {}),
  }
}

/** A mensagem do mestre. `null` = torta. */
export function parseAlquimiaHostMessage(valor: unknown): AlquimiaHostMessage | null {
  if (!isRecord(valor)) return null
  const { type, sessao } = valor
  if (type === 'alquimia.recusado') {
    const motivo = MOTIVOS.find((nome) => nome === valor.motivo)
    return ehId(valor.pinId) && motivo !== undefined ? { type, pinId: valor.pinId, motivo } : null
  }
  if (!ehId(sessao)) return null
  if (type === 'alquimia.mesa') return lerMesa(valor, sessao)
  const { preparo, receita } = valor
  if (!ehId(preparo) || !ehId(receita)) return null
  if (type === 'alquimia.preparo') return { type, sessao, preparo, receita }
  if (type === 'alquimia.frasco') {
    const { pureza, frascos } = valor
    const qualidade = QUALIDADES.find(({ id }) => id === valor.qualidade)?.id
    return qualidade !== undefined && ehFracao(pureza) && ehInteiro(frascos, 0, FRASCOS_MAX) ? { type, sessao, preparo, receita, qualidade, pureza, frascos } : null
  }
  return null
}
