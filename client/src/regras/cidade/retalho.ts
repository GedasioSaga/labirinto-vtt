/**
 * O RETALHO DE CHÃO: a praça, a plantação e o caminho de terra que o mestre desenhou com a forma que quis, cortados em quadrados de 4 x 4
 * casas. Cada retalho vai no quintal da cidade como as outras peças dele: a jogadora recebe só os que já viu, e nunca o contorno inteiro.
 * O corte cai sempre na mesma grade e os pontos ficam em vigésimos de casa: dois vizinhos encostam sem fresta. Puro.
 */
import { caixaDosPontos, type Ponto } from './contas'

export const CHAOS_DO_RETALHO = ['praca', 'trigo', 'verdura', 'arada', 'pasto', 'terra'] as const // as const: a lista é o tipo, e a ordem é a dos bytes (chão novo entra no fim)
export type ChaoDoRetalho = (typeof CHAOS_DO_RETALHO)[number]

export interface RetalhoDoChao {
  readonly tipo: 'retalho'
  readonly qual: ChaoDoRetalho
  readonly x: number
  readonly y: number
  /** Para onde vão as leiras da plantação, em radianos. */
  readonly giro: number
  readonly p: readonly Ponto[]
  /** O lado do ponto `k` ao seguinte é um corte, e não a beira: ali a pedra não escurece. */
  readonly cortes: readonly boolean[]
}

const LADO = 4
/** Com o lado em 4, um corte cabe num byte com sinal para cada eixo. */
const VEZES = 20
const MEIO_DO_BYTE = 128
const MAIS_PONTOS = 120
const MENOR_AREA = 0.01

const naGrade = (v: number): number => Math.round(v * VEZES) / VEZES

interface Lado {
  readonly p: Ponto
  readonly corte: boolean
}
/** Fica com o que está em `dentro`; `cruza` = onde o lado passa pela linha do corte. */
function cortar(lados: readonly Lado[], dentro: (p: Ponto) => boolean, cruza: (a: Ponto, b: Ponto) => Ponto): Lado[] {
  const ficam: Lado[] = []
  for (let k = 0; k < lados.length; k += 1) {
    const { p: a, corte } = lados[k]
    const { p: b } = lados[(k + 1) % lados.length]
    if (dentro(a)) {
      ficam.push({ p: a, corte })
      if (!dentro(b)) ficam.push({ p: cruza(a, b), corte: true })
    } else if (dentro(b)) ficam.push({ p: cruza(a, b), corte })
  }
  return ficam
}
const noX = (x: number) => (a: Ponto, b: Ponto): Ponto => [x, a[1] + ((b[1] - a[1]) * (x - a[0])) / (b[0] - a[0])]
const noY = (y: number) => (a: Ponto, b: Ponto): Ponto => [a[0] + ((b[0] - a[0]) * (y - a[1])) / (b[1] - a[1]), y]

const area = (lados: readonly Lado[]): number => Math.abs(lados.reduce((soma, { p: [x, y] }, k) => {
  const [u, v] = lados[(k + 1) % lados.length].p
  return soma + x * v - u * y
}, 0)) / 2

function retalhosDaFaixa(lados: readonly Lado[], [x0, y0, x1, y1]: readonly [number, number, number, number], lado: number, sai: (lados: readonly Lado[]) => void): void {
  for (let x = Math.floor(x0 / lado) * lado; x < x1; x += lado) {
    const coluna = cortar(cortar(lados, ([v]) => v >= x, noX(x)), ([v]) => v <= x + lado, noX(x + lado))
    if (coluna.length < 3) continue
    for (let y = Math.floor(y0 / lado) * lado; y < y1; y += lado) {
      const celula = cortar(cortar(coluna, ([, v]) => v >= y, noY(y)), ([, v]) => v <= y + lado, noY(y + lado))
      if (celula.length < 3 || area(celula) < MENOR_AREA) continue
      // Rabisco com pontos demais num quadrado só: ele se corta de novo, em quatro.
      if (celula.length > MAIS_PONTOS && lado > 1) retalhosDaFaixa(celula, [x, y, x + lado, y + lado], lado / 2, sai)
      else sai(celula.slice(0, MAIS_PONTOS))
    }
  }
}

/** O contorno em retalhos. `cortes` = os lados dele que já emendam noutro; ausente = nenhum. */
export function emRetalhos(contorno: readonly Ponto[], qual: ChaoDoRetalho, giro = 0, cortes: readonly boolean[] = []): RetalhoDoChao[] {
  const lados = contorno.map(([x, y], k): Lado => ({ p: [naGrade(x), naGrade(y)], corte: cortes[k] ?? false }))
  const retalhos: RetalhoDoChao[] = []
  retalhosDaFaixa(lados, caixaDosPontos(lados.map(({ p }) => p)), LADO, (celula) => {
    const p = celula.map(({ p: [x, y] }): Ponto => [naGrade(x), naGrade(y)])
    const [x0, y0, x1, y1] = caixaDosPontos(p)
    retalhos.push({ tipo: 'retalho', qual, x: naGrade((x0 + x1) / 2), y: naGrade((y0 + y1) / 2), giro, p, cortes: celula.map(({ corte }) => corte) })
  })
  return retalhos
}

/** Depois do lugar e do giro: o chão, quantos pontos, cada ponto a partir do lugar, e um bit por lado. */
export function bytesDoRetalho({ qual, x, y, p, cortes }: RetalhoDoChao): number[] {
  const doLugar = (v: number): number => Math.min(255, Math.max(0, Math.round(v * VEZES) + MEIO_DO_BYTE))
  const bits = Array.from({ length: Math.ceil(p.length / 8) }, (_, n) => Array.from({ length: 8 }, (_v, k) => (cortes[n * 8 + k] === true ? 2 ** k : 0)).reduce((soma, v) => soma + v, 0))
  return [CHAOS_DO_RETALHO.indexOf(qual), p.length, ...p.flatMap(([u, v]) => [doLugar(u - x), doLugar(v - y)]), ...bits]
}

/** `null` = não se entende. */
export function lerRetalho(b: (i: number) => number, sobram: number, x: number, y: number, giro: number): { readonly retalho: RetalhoDoChao; readonly bytes: number } | null {
  const [qual, n] = [CHAOS_DO_RETALHO[b(0)], b(1)]
  const bytes = 2 + n * 2 + Math.ceil(n / 8)
  if (sobram < 2 || qual === undefined || n < 3 || sobram < bytes) return null
  const p = Array.from({ length: n }, (_, k): Ponto => [naGrade(x + (b(2 + k * 2) - MEIO_DO_BYTE) / VEZES), naGrade(y + (b(3 + k * 2) - MEIO_DO_BYTE) / VEZES)])
  const cortes = Array.from({ length: n }, (_, k) => (b(2 + n * 2 + Math.floor(k / 8)) & (2 ** (k % 8))) !== 0)
  return { retalho: { tipo: 'retalho', qual, x, y, giro, p, cortes }, bytes }
}
