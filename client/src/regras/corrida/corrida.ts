/**
 * A CONTA DA CORRIDA DE ANIMAIS (31/12/2026): onde cada animal está em cada instante. Pura e igual para o mestre e a página da jogadora, que
 * desenham os dois pelos MESMOS nós: um ponto por segundo, dos próximos quatro. O vencedor e a semente ficam com o mestre.
 */
import {
  FAIXA_DE_SEGUNDOS, FAIXA_DE_VOLTAS, PISO_DE_ANIMAIS, TETO_DE_ANIMAIS, type CorridaDeAnimais, type CorridaNaTela, type LargadaDaCorrida,
} from '../../types/mapa/corrida'

/** Da largada até a linha de chegada, em partes da volta: a linha fica um pouco à frente do box, no mesmo trecho reto. */
export const ATE_A_CHEGADA = 0.0755
/** Quantos segundos à frente a página recebe. */
export const SEGUNDOS_A_FRENTE = 4
/** De quanto em quanto tempo a sala manda o trecho seguinte. */
export const PASSO_DA_CORRIDA_MS = 2000
/** O último chega até esta parte do tempo do vencedor depois dele. */
const O_ULTIMO_ATRASA = 0.16
const FORCA_DAS_ONDAS = [0.26, 0.17, 0.1] as const

export const CORRIDA_DE_FABRICA: CorridaDeAnimais = { animais: 6, voltas: 2, segundos: 20, semente: 1 }

function sorteador(semente: number): () => number {
  let a = (Math.imul(semente | 0, 0x9e3779b1) ^ 0x5bd1e995) >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = Math.imul(a ^ (a >>> 15), a | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

const preso = (v: number, piso: number, teto: number): number => Math.min(teto, Math.max(piso, Math.round(v)))

/** A corrida do objeto, com o que faltar no de fábrica e o que passou do limite preso nele. */
export function corridaDoObjeto(corrida: CorridaDeAnimais | undefined): CorridaDeAnimais {
  const c = corrida ?? CORRIDA_DE_FABRICA
  const animais = preso(c.animais, PISO_DE_ANIMAIS, TETO_DE_ANIMAIS)
  const { vencedor } = c
  return {
    animais,
    voltas: preso(c.voltas, FAIXA_DE_VOLTAS.piso, FAIXA_DE_VOLTAS.teto),
    segundos: preso(c.segundos, FAIXA_DE_SEGUNDOS.piso, FAIXA_DE_SEGUNDOS.teto),
    ...(vencedor !== undefined && vencedor >= 0 && vencedor < animais ? { vencedor: Math.floor(vencedor) } : {}),
    semente: Number.isFinite(c.semente) ? Math.floor(c.semente) : 1,
  }
}

/** Quem ganha: o que o mestre escolheu, ou o da semente. */
export function vencedorDaCorrida(corrida: CorridaDeAnimais): number {
  const c = corridaDoObjeto(corrida)
  return c.vencedor ?? Math.floor(sorteador(c.semente)() * c.animais)
}

interface Corredor {
  readonly chegadaMs: number
  /** O peso de cada onda: quem dispara na frente, quem guarda para o fim. */
  readonly ondas: readonly number[]
}

const guardadas = new WeakMap<CorridaDeAnimais, readonly Corredor[]>()
/** Os corredores de uma corrida: a conta corre uma vez por objeto de corrida. */
function corredores(corrida: CorridaDeAnimais): readonly Corredor[] {
  const pronta = guardadas.get(corrida)
  if (pronta !== undefined) return pronta
  const c = corridaDoObjeto(corrida)
  const vencedor = vencedorDaCorrida(c)
  const sorte = sorteador(c.semente + 7919)
  const lista = Array.from({ length: c.animais }, (_, i): Corredor => {
    const atraso = 0.012 + sorte() * (O_ULTIMO_ATRASA - 0.012)
    // Cada onda some no começo e no fim, e a soma dos pesos fica em 0,53: a velocidade nunca cai abaixo de metade, e ninguém anda para trás.
    const ondas = FORCA_DAS_ONDAS.map((forca) => forca * (sorte() * 2 - 1))
    return { chegadaMs: c.segundos * 1000 * (i === vencedor ? 1 : 1 + atraso), ondas }
  })
  guardadas.set(corrida, lista)
  return lista
}

/** Quantas voltas o animal `i` já deu, `ms` depois da largada. Vai de 0 à chegada e para ali. */
export function voltasDoAnimal(corrida: CorridaDeAnimais, i: number, ms: number): number {
  const corredor = corredores(corrida)[i]
  if (corredor === undefined) return 0
  const u = Math.min(1, Math.max(0, ms / corredor.chegadaMs))
  const ondas = corredor.ondas.reduce((soma, peso, k) => soma + (peso * Math.sin((k + 1) * Math.PI * u)) / ((k + 1) * Math.PI), 0)
  return (corridaDoObjeto(corrida).voltas + ATE_A_CHEGADA) * (u + ondas)
}

/** Quando o último cruza a linha. */
export const fimDaCorridaMs = (corrida: CorridaDeAnimais): number => Math.max(...corredores(corrida).map((c) => c.chegadaMs))

/** Os nós que a página recebe: um por segundo, do instante de agora até quatro segundos à frente, e nada além. */
export function corridaNaTela({ n, passo, corrida }: Pick<LargadaDaCorrida, 'n' | 'passo' | 'corrida'>): CorridaNaTela {
  const { animais } = corridaDoObjeto(corrida)
  const andadoMs = passo * PASSO_DA_CORRIDA_MS
  return {
    n,
    andadoMs,
    animais,
    nos: Array.from({ length: animais }, (_, i) => Array.from({ length: SEGUNDOS_A_FRENTE + 1 }, (_nada, k) => Math.round(voltasDoAnimal(corrida, i, andadoMs + k * 1000) * 1e5) / 1e5)),
  }
}

/** As voltas do animal `i` pelos nós, `ms` depois do primeiro deles: a curva passa lisa por eles e para no último. */
export function posicaoPelosNos({ nos }: Pick<CorridaNaTela, 'nos'>, i: number, ms: number): number {
  const dele = nos[i]
  if (dele === undefined || dele.length === 0) return 0
  const onde = Math.min(dele.length - 1, Math.max(0, ms / 1000))
  const k = Math.min(dele.length - 2, Math.floor(onde))
  if (k < 0) return dele[0]
  const [a, b] = [dele[k], dele[k + 1]]
  const [antes, depois] = [k > 0 ? dele[k - 1] : a - (b - a), k + 2 < dele.length ? dele[k + 2] : b + (b - a)]
  // Hermite com a inclinação presa entre 0 e três vezes o passo: liso, e nunca para trás.
  const passo = b - a
  const inclina = (v: number): number => Math.min(3 * passo, Math.max(0, v))
  const [ma, mb, f] = [inclina((b - antes) / 2), inclina((depois - a) / 2), onde - k]
  const [f2, f3] = [f * f, f * f * f]
  return (2 * f3 - 3 * f2 + 1) * a + (f3 - 2 * f2 + f) * ma + (-2 * f3 + 3 * f2) * b + (f3 - f2) * mb
}
