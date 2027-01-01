/**
 * O MAPA DO MUNDO NA TELA DA JOGADORA (31/12/2026): a folha já cortada no que o grupo conhece (`regras/mundo/folha.ts`), fechada em
 * texto. Nela não há semente, receita, contagem nem tamanho do que falta descobrir. Quem abre é o trabalhador da página dela.
 * Página antiga ignora o tipo.
 *
 * CONSULTAR DE OUTRA CENA (01/01/2027): `mundo.consulta` leva a mesma folha a quem joga em outra cena, com a chave do mestre ligada. `lugar` é um número
 * desta conexão ('m1', 'm2'), nunca o id da cena; `folha` nula é o mapa que saiu da mão dela.
 */
import { ehTextoAte } from '../lib/fio/validar'
import { ALT, LARG } from '../regras/mundo/base'
import { MODOS } from '../regras/mundo/caminhos'
import { FOLHA_NO_FIO_MAX } from '../regras/mundo/folhaNoFio'
import { lerVeiculoNoMapa } from '../regras/mundo/veiculoNaViagem'
import type { ModoDeViagem, PontoDoMundo, VeiculoNaTela } from '../types/mapa/mundo'
import { REQ_ID_MAX_LENGTH } from './protocolo/limitesDoProtocolo'

/** O caminho que o grupo acabou de andar, para ela ver a bandeira indo e o papel se abrindo. */
export interface AndouNoFio { readonly pts: number[]; readonly modo: ModoDeViagem; readonly dura: number; readonly raio: number }
export interface MundoHostMessage {
  readonly type: 'mundo.folha'
  /** O `place` da tela dela: nunca o id nem o nome da cena. */
  readonly lugar: string
  readonly folha: string
  readonly grupo: PontoDoMundo | null
  /** O veículo que leva o grupo, só como desenho: nem nome, nem ficha, nem velocidade. Ausente = a bandeira. */
  readonly veiculo?: VeiculoNaTela
  readonly andou?: AndouNoFio
}
export interface MundoConsultaHostMessage extends Omit<MundoHostMessage, 'type' | 'folha'> {
  readonly type: 'mundo.consulta'
  /** O título escrito na folha; vazio quando o mestre o desligou. */
  readonly nome: string
  readonly folha: string | null
}

const PONTOS_MAX = 8000, DURA_MAX_MS = 20_000, FOLGA = 200, NOME_MAX = 80
/** Como se chama o mapa de outra cena no fio. */
const DE_LONGE = /^m[1-9][0-9]{0,3}$/
const numero = (v: unknown, minimo: number, maximo: number): v is number => typeof v === 'number' && Number.isFinite(v) && v >= minimo && v <= maximo
const ehModo = (v: unknown): v is ModoDeViagem => typeof v === 'string' && Object.hasOwn(MODOS, v)
const objeto = (v: unknown): Record<string, unknown> | null => (typeof v === 'object' && v !== null ? { ...v } : null)

function lerAndou(v: unknown): AndouNoFio | null {
  const { pts, modo, dura, raio } = objeto(v) ?? {}
  if (!Array.isArray(pts) || pts.length < 4 || pts.length % 2 !== 0 || pts.length > PONTOS_MAX || !ehModo(modo) || !numero(dura, 0, DURA_MAX_MS) || !numero(raio, 0, LARG)) return null
  const lidos = pts.filter((n: unknown): n is number => numero(n, -FOLGA, LARG + FOLGA))
  return lidos.length === pts.length ? { pts: lidos, modo, dura, raio } : null
}

const A_BORDO_MAX = 60, COR = /^#[0-9a-f]{6}$/i
function lerVeiculo(v: unknown): VeiculoNaTela | null {
  const o = objeto(v), desenho = o && lerVeiculoNoMapa(o)
  if (!o || !desenho) return null
  const aBordo = Array.isArray(o.aBordo) ? o.aBordo.slice(0, A_BORDO_MAX).flatMap((q: unknown) => { const { inicial, cor } = objeto(q) ?? {}; return ehTextoAte(inicial, 1, 3) && typeof cor === 'string' && COR.test(cor) ? [{ inicial, cor }] : [] }) : []
  return aBordo.length ? { ...desenho, aBordo } : desenho
}

/** O que as duas mensagens têm em comum: onde o grupo está, o que o leva e o passo que ele deu. */
function lerGrupo(data: Record<string, unknown>): Pick<MundoHostMessage, 'grupo' | 'andou' | 'veiculo'> {
  const g = objeto(data.grupo), grupo = g && numero(g.x, -FOLGA, LARG + FOLGA) && numero(g.y, -FOLGA, ALT + FOLGA) ? { x: g.x, y: g.y } : null
  // Um caminho torto não derruba a folha: ela só não vê a bandeira andando.
  const andou = data.andou === undefined ? null : lerAndou(data.andou)
  const veiculo = lerVeiculo(data.veiculo)
  return { grupo, ...(veiculo && { veiculo }), ...(andou && { andou }) }
}
export function parseMundoFolha(data: Record<string, unknown>): MundoHostMessage | null {
  const { lugar, folha } = data
  if (data.type !== 'mundo.folha' || !ehTextoAte(lugar, 1, REQ_ID_MAX_LENGTH) || !ehTextoAte(folha, 1, FOLHA_NO_FIO_MAX)) return null
  return { type: 'mundo.folha', lugar, folha, ...lerGrupo(data) }
}
export function parseMundoConsulta(data: Record<string, unknown>): MundoConsultaHostMessage | null {
  const { lugar, folha, nome } = data
  if (data.type !== 'mundo.consulta' || typeof lugar !== 'string' || !DE_LONGE.test(lugar) || !ehTextoAte(nome, 0, NOME_MAX) || (folha !== null && !ehTextoAte(folha, 1, FOLHA_NO_FIO_MAX))) return null
  return { type: 'mundo.consulta', lugar, nome, folha, ...lerGrupo(data) }
}
