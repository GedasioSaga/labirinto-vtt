/**
 * O ECO DO MECANISMO no fio (27/12/2026): o lugar onde algo pesado se moveu, só a quem o tem na luz. Leva o vão de cada
 * coisa que ela viu se mexer e a força do efeito; nunca o nome, o tipo, nem o que mais a alavanca moveu. Quem só ouviu
 * recebe o `noise` de sempre, com `oQue`. Página antiga ignora o tipo.
 */
import { ehTextoAte } from '../lib/fio/validar'
import { COISAS_NO_ECO, type VaoDoEco } from '../regras/ecoDoMecanismo'
import { REQ_ID_MAX_LENGTH } from './protocolo/limitesDoProtocolo'

/** Até onde um ponto do mapa pode estar, em px de mundo: acima disso a mensagem está torta. */
const PONTO_MAX = 1_000_000

export interface EcoLugarHostMessage {
  readonly type: 'eco.lugar'
  readonly id: string
  /** De 1 a `COISAS_NO_ECO`, a mais perto dela primeiro. */
  readonly vaos: readonly VaoDoEco[]
  /** De 0 a 1; ausentes = 1. */
  readonly poeira?: number
  readonly tremor?: number
  readonly som?: number
}

function ehPonto(valor: unknown): valor is number {
  return typeof valor === 'number' && Number.isFinite(valor) && Math.abs(valor) <= PONTO_MAX
}

/** A força que vale no fio; `undefined` = torta. */
export function ehForcaDoEco(valor: unknown): valor is number {
  return typeof valor === 'number' && valor >= 0 && valor <= 1
}

function lerVao(valor: unknown): VaoDoEco | null {
  if (!Array.isArray(valor) || valor.length !== 4) return null
  const [x1, y1, x2, y2]: readonly unknown[] = valor
  return ehPonto(x1) && ehPonto(y1) && ehPonto(x2) && ehPonto(y2) ? [x1, y1, x2, y2] : null
}

/** Tudo ou nada: um vão ou uma força tortos derrubam a mensagem. */
export function parseEcoLugar({ id, vaos: brutos, poeira, tremor, som }: Record<string, unknown>): EcoLugarHostMessage | null {
  if (!ehTextoAte(id, 1, REQ_ID_MAX_LENGTH) || !Array.isArray(brutos) || brutos.length === 0 || brutos.length > COISAS_NO_ECO) return null
  const vaos: VaoDoEco[] = []
  for (const bruto of brutos) {
    const vao = lerVao(bruto)
    if (vao === null) return null
    vaos.push(vao)
  }
  const forcas: { poeira?: number; tremor?: number; som?: number } = {}
  for (const [nome, valor] of [['poeira', poeira], ['tremor', tremor], ['som', som]] as const) {
    if (valor === undefined) continue
    if (!ehForcaDoEco(valor)) return null
    forcas[nome] = valor
  }
  return { type: 'eco.lugar', id, vaos, ...forcas }
}
