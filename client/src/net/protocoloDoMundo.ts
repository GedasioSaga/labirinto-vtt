/**
 * O MAPA DO MUNDO NA TELA DA JOGADORA (31/12/2026): a folha já cortada no que o grupo conhece (`regras/mundo/folha.ts`), fechada em
 * texto. Nela não há semente, receita, contagem nem tamanho do que falta descobrir. Quem abre é o trabalhador da página dela.
 * Página antiga ignora o tipo.
 */
import { ehTextoAte } from '../lib/fio/validar'
import { ALT, LARG } from '../regras/mundo/base'
import { MODOS } from '../regras/mundo/caminhos'
import { FOLHA_NO_FIO_MAX } from '../regras/mundo/folhaNoFio'
import type { ModoDeViagem, PontoDoMundo } from '../types/mapa/mundo'
import { REQ_ID_MAX_LENGTH } from './protocolo/limitesDoProtocolo'

/** O caminho que o grupo acabou de andar, para ela ver a bandeira indo e o papel se abrindo. */
export interface AndouNoFio { readonly pts: number[]; readonly modo: ModoDeViagem; readonly dura: number; readonly raio: number }
export interface MundoHostMessage {
  readonly type: 'mundo.folha'
  /** O `place` da tela dela: nunca o id nem o nome da cena. */
  readonly lugar: string
  readonly folha: string
  readonly grupo: PontoDoMundo | null
  readonly andou?: AndouNoFio
}

const PONTOS_MAX = 8000, DURA_MAX_MS = 20_000, FOLGA = 200
const numero = (v: unknown, minimo: number, maximo: number): v is number => typeof v === 'number' && Number.isFinite(v) && v >= minimo && v <= maximo
const ehModo = (v: unknown): v is ModoDeViagem => typeof v === 'string' && Object.hasOwn(MODOS, v)
const objeto = (v: unknown): Record<string, unknown> | null => (typeof v === 'object' && v !== null ? { ...v } : null)

function lerAndou(v: unknown): AndouNoFio | null {
  const { pts, modo, dura, raio } = objeto(v) ?? {}
  if (!Array.isArray(pts) || pts.length < 4 || pts.length % 2 !== 0 || pts.length > PONTOS_MAX || !ehModo(modo) || !numero(dura, 0, DURA_MAX_MS) || !numero(raio, 0, LARG)) return null
  const lidos = pts.filter((n: unknown): n is number => numero(n, -FOLGA, LARG + FOLGA))
  return lidos.length === pts.length ? { pts: lidos, modo, dura, raio } : null
}

export function parseMundoFolha(data: Record<string, unknown>): MundoHostMessage | null {
  const { lugar, folha } = data
  if (data.type !== 'mundo.folha' || !ehTextoAte(lugar, 1, REQ_ID_MAX_LENGTH) || !ehTextoAte(folha, 1, FOLHA_NO_FIO_MAX)) return null
  const g = objeto(data.grupo), grupo = g && numero(g.x, -FOLGA, LARG + FOLGA) && numero(g.y, -FOLGA, ALT + FOLGA) ? { x: g.x, y: g.y } : null
  // Um caminho torto não derruba a folha: ela só não vê a bandeira andando.
  const andou = data.andou === undefined ? null : lerAndou(data.andou)
  return { type: 'mundo.folha', lugar, folha, grupo, ...(andou && { andou }) }
}
