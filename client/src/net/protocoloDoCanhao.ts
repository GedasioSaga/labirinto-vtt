/**
 * CANHÃO QUE ATIRA (ideia 18): o fio do tiro, do mestre à página. Uma mensagem por tiro e por jogadora, já cortada pela
 * luz DELA (`net/canhaoNoHost.ts`): o canhão no escuro não manda a boca, a faixa sai só nos pedaços que ela vê e a queda
 * fora da luz nem viaja. O tremor vai como força e duração, sem ponto. Jogador antigo ignora o tipo.
 */
import { MODELOS_DO_CANHAO, type FormaDoTiro, type Ponto } from '../regras/canhao'
import type { ModeloDoCanhao } from '../types/mapa/objetos'
import { ehNumeroFinito, ehTextoAte, isRecord } from '../lib/fio/validar'

const FORMAS: readonly FormaDoTiro[] = ['reta', 'arco', 'leque', 'rajada', 'jato']
/** Teto do que a página aceita: 9 balas do órgão com folga, e a faixa em até 16 pedaços. */
const QUEDAS_MAX = 12
export const PEDACOS_MAX = 16
const ID_MAX = 64
/** Ninguém voa mais que isto, nem treme mais que isto (px, s). */
const VOO_MAX_S = 5
const TREMOR_MAX_PX = 24
const TREMOR_MAX_S = 3

export interface TiroDeCanhaoNoFio {
  readonly id: string
  readonly modelo: ModeloDoCanhao
  readonly forma: FormaDoTiro
  /** O voo até a queda, em s (a página anima a partir de quando recebeu). */
  readonly voo: number
  /** O raio da área da queda, em casas. */
  readonly area: number
  /** As quedas que caem na luz dela (pode ser nenhuma). */
  readonly quedas: readonly Ponto[]
  /** A boca do canhão, só se ela vê o canhão. */
  readonly origem?: Ponto
  /** Os pedaços do caminho da bala (e do aviso do canhão inimigo) que caem na luz dela. */
  readonly faixa?: ReadonlyArray<readonly [Ponto, Ponto]>
  /** O tremor que ela sente: força em px e duração em s. */
  readonly tremor?: { readonly px: number; readonly s: number }
}

export interface CanhaoHostMessage {
  readonly type: 'canhao.tiro'
  readonly tiro: TiroDeCanhaoNoFio
}

function lerPonto(v: unknown): Ponto | null {
  return isRecord(v) && ehNumeroFinito(v.x) && ehNumeroFinito(v.y) ? { x: v.x, y: v.y } : null
}

/** Leitor tudo ou nada do tiro: forma torta, a página não mostra nada. */
export function parseCanhaoHostMessage(data: unknown): CanhaoHostMessage | null {
  if (!isRecord(data) || data.type !== 'canhao.tiro' || !isRecord(data.tiro)) return null
  const t = data.tiro
  if (!ehTextoAte(t.id, 1, ID_MAX) || typeof t.modelo !== 'string' || !(MODELOS_DO_CANHAO as readonly string[]).includes(t.modelo)) return null
  if (typeof t.forma !== 'string' || !(FORMAS as readonly string[]).includes(t.forma)) return null
  if (!ehNumeroFinito(t.voo) || t.voo < 0 || t.voo > VOO_MAX_S || !ehNumeroFinito(t.area) || t.area < 0) return null
  if (!Array.isArray(t.quedas) || t.quedas.length > QUEDAS_MAX) return null
  const quedas = t.quedas.map(lerPonto)
  if (quedas.some((q) => q === null)) return null
  const tiro: { -readonly [K in keyof TiroDeCanhaoNoFio]: TiroDeCanhaoNoFio[K] } = { id: t.id, modelo: t.modelo as ModeloDoCanhao, forma: t.forma as FormaDoTiro, voo: t.voo, area: t.area, quedas: quedas as Ponto[] }
  if (t.origem !== undefined) {
    const origem = lerPonto(t.origem)
    if (origem === null) return null
    tiro.origem = origem
  }
  if (t.faixa !== undefined) {
    if (!Array.isArray(t.faixa) || t.faixa.length > PEDACOS_MAX) return null
    const faixa: Array<readonly [Ponto, Ponto]> = []
    for (const pedaco of t.faixa) {
      const a = Array.isArray(pedaco) ? lerPonto(pedaco[0]) : null
      const b = Array.isArray(pedaco) ? lerPonto(pedaco[1]) : null
      if (a === null || b === null) return null
      faixa.push([a, b])
    }
    tiro.faixa = faixa
  }
  if (t.tremor !== undefined) {
    if (!isRecord(t.tremor) || !ehNumeroFinito(t.tremor.px) || !ehNumeroFinito(t.tremor.s)) return null
    tiro.tremor = { px: Math.min(Math.max(t.tremor.px, 0), TREMOR_MAX_PX), s: Math.min(Math.max(t.tremor.s, 0), TREMOR_MAX_S) }
  }
  return { type: 'canhao.tiro', tiro }
}
