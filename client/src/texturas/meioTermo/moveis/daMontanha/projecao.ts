/**
 * A 3/4 DA MONTANHA (16/11/2026), tirada de `montanha.ts` na Fase 3 da arrumação (11/12/2026) sem mudar nada: o
 * relevo projetado coluna por coluna, da frente para trás (`projetar`), e o y visto de cada ponto.
 */
import { passoSuave } from '../../../ruido'
import { caixaDe, distanciaDoNivel, LINHAS_POR_PASSO, type Terreno } from './campoDeAltura'

// ---------- a 3/4: o relevo projetado ----------

/**
 * A PROJEÇÃO da 3/4 (a tela é y - z), na mesma coluna de 1 px do terreno e em linhas de 1 px: para cada pixel, o y
 * do ponto do relevo que ele mostra (NaN = chão), a distância até a silhueta e o fio entre uma crista da frente e o
 * que fica atrás dela.
 */
export interface Projecao {
  readonly y0: number
  readonly nl: number
  readonly visto: Float32Array
  readonly silhueta: Float32Array
  readonly fio: Float32Array
  readonly caixa: readonly [number, number, number, number]
}

/** O salto de profundidade (px do relevo) entre dois pixels vizinhos que já é uma crista na frente de outra. */
const SALTO_DA_CRISTA = 7
/** Colunas entre duas pausas da projeção. */
const COLUNAS_POR_PASSO = 48

export function* projetar(t: Terreno): Generator<void, Projecao, void> {
  const { nx, ny, x0, h } = t
  const subida = Math.ceil(t.maisAlto) + 2
  const y0 = t.y0 - subida
  const nl = ny + subida
  const visto = new Float32Array(nx * nl).fill(Number.NaN)
  // m = y' + o maior (h - y) da linha y' para a frente: m >= 0 é relevo na tela, e a curva m = 0 é a silhueta.
  const m = new Float32Array(nx * nl)
  const maiorDaFrente = new Float32Array(ny)
  for (let i = 0; i < nx; i += 1) {
    let maior = -Infinity
    for (let j = ny - 1; j >= 0; j -= 1) {
      const g = h[j * nx + i] - (t.y0 + j)
      if (g > maior) maior = g
      maiorDaFrente[j] = maior
    }
    // Da frente para trás, como um pintor de relevo: cada ponto cobre as linhas da tela entre a altura dele e o topo
    // do que já foi coberto (e nunca abaixo do próprio pé).
    let topo = Infinity
    let anterior = Number.NaN
    for (let j = ny - 1; j >= 0; j -= 1) {
      const z = h[j * nx + i]
      const y = t.y0 + j
      if (z < 0) {
        anterior = Number.NaN
        continue
      }
      const p = y - z
      const ate = Math.min(topo, y + 0.5)
      for (let k = Math.ceil(p - y0); y0 + k < ate; k += 1) {
        const yl = y0 + k
        // Entre este ponto e o da frente (projeção `anterior`), o y do relevo anda em linha reta.
        const frac = anterior > p ? Math.min(1, (yl - p) / (anterior - p)) : 0
        visto[k * nx + i] = y + frac
      }
      if (p < topo) topo = p
      anterior = p
    }
    for (let k = 0; k < nl; k += 1) {
      const yl = y0 + k
      const f = yl - t.y0
      let v: number
      if (f <= 0) v = maiorDaFrente[0]
      else if (f >= ny - 1) v = h[(ny - 1) * nx + i] - (t.y0 + ny - 1)
      else {
        const j = Math.floor(f)
        const a = f - j
        const aqui = (h[j * nx + i] - (t.y0 + j)) * (1 - a) + (h[(j + 1) * nx + i] - (t.y0 + j + 1)) * a
        v = Math.max(aqui, maiorDaFrente[j + 1])
      }
      m[k * nx + i] = yl + v
    }
    if (i % COLUNAS_POR_PASSO === 0) yield
  }
  const silhueta = yield* distanciaDoNivel(m, nx, nl)
  const fio = new Float32Array(nx * nl)
  for (let k = 1; k < nl; k += 1) {
    for (let i = 1; i < nx - 1; i += 1) {
      const o = k * nx + i
      const v = visto[o]
      if (Number.isNaN(v)) continue
      // A crista da frente: o pixel de cima (ou do lado) mostra um ponto bem mais ao fundo.
      const cima = visto[o - nx]
      const esquerda = visto[o - 1]
      const direita = visto[o + 1]
      let salto = 0
      if (!Number.isNaN(cima)) salto = Math.max(salto, v - cima)
      if (!Number.isNaN(esquerda)) salto = Math.max(salto, v - esquerda)
      if (!Number.isNaN(direita)) salto = Math.max(salto, v - direita)
      fio[o] = passoSuave(SALTO_DA_CRISTA * 0.6, SALTO_DA_CRISTA * 1.6, salto)
    }
    if (k % (LINHAS_POR_PASSO * 4) === 0) yield
  }
  return { y0, nl, visto, silhueta, fio, caixa: caixaDe(silhueta, nx, nl, x0, y0, 3, 1) }
}

/** O y do relevo que o pixel (x, y') da 3/4 mostra: interpolado entre linhas vizinhas do mesmo pedaço; no chão, o próprio y'. */
export function yVisto(t: Terreno, p: Projecao, x: number, y: number): number {
  const fx = x - t.x0
  const fy = y - p.y0
  if (fx < 0 || fy < 0 || fx >= t.nx - 1 || fy >= p.nl - 1) return y
  const i = Math.round(fx)
  const k = Math.floor(fy)
  const a = p.visto[k * t.nx + i]
  const b = p.visto[(k + 1) * t.nx + i]
  if (Number.isNaN(a)) return Number.isNaN(b) ? y : b
  if (Number.isNaN(b) || Math.abs(b - a) > SALTO_DA_CRISTA) return fy - k < 0.5 || Number.isNaN(b) ? a : b
  return a + (b - a) * (fy - k)
}
