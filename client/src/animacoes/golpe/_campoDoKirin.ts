import { clamp01 } from '../../transicoes/curvas'
import TRACO from './kirin/traco.json'

/**
 * O campo do traço do Kirin: o aperto dos traços e o campo de distância às polilinhas do traco.json. Saiu de kirin.ts
 * em 17/11/2026, quando a bola de raio tomou o lugar do Kirin (etapa A1); quem usa é o Kirin 3D arquivado
 * (_corpoDoKirin3d.ts). Mesmo código e mesmos números de antes.
 */

/** A caixa do desenho (unidades do Kirin): altura 1, centrada. */
export const CAIXA_DO_KIRIN = TRACO.caixa

// Aperto dos traços: onde eles se apertam (presas, boca) a linha afina e o halo baixa, para os vãos continuarem
// abertos e os dentes se lerem, como na referência.

const CELULA_DO_APERTO = 0.01
const MARGEM_DO_APERTO = 0.2
/** A tinta (comprimento de traço) é somada num disco deste raio. */
const RAIO_DO_APERTO = 0.03
/** Tinta no disco, em diâmetros dele: uma linha solta dá ~1 e um cruzamento ~1,5. Daqui para cima os traços estão apertados. */
const APERTO_MIN = 1.3
const APERTO_MAX = 2.4

export interface ApertoDoKirin {
  colunas: number
  linhas: number
  x0: number
  y0: number
  /** 0 = linha solta, 1 = traços colados uns nos outros. */
  valores: Float32Array
}

export function calcularApertoDoKirin(): ApertoDoKirin {
  const x0 = TRACO.caixa.x0 - MARGEM_DO_APERTO
  const y0 = TRACO.caixa.y0 - MARGEM_DO_APERTO
  const colunas = Math.ceil((TRACO.caixa.x1 - TRACO.caixa.x0 + 2 * MARGEM_DO_APERTO) / CELULA_DO_APERTO)
  const linhas = Math.ceil((TRACO.caixa.y1 - TRACO.caixa.y0 + 2 * MARGEM_DO_APERTO) / CELULA_DO_APERTO)
  const tinta = new Float32Array(colunas * linhas)
  const passo = CELULA_DO_APERTO / 4
  for (const t of TRACO.tracos) {
    for (let s = 0; s + 3 < t.pontos.length; s += 2) {
      const ax = t.pontos[s]
      const ay = t.pontos[s + 1]
      const vx = t.pontos[s + 2] - ax
      const vy = t.pontos[s + 3] - ay
      const comprimento = Math.hypot(vx, vy)
      const pedacos = Math.max(1, Math.ceil(comprimento / passo))
      for (let k = 0; k < pedacos; k++) {
        const f = (k + 0.5) / pedacos
        const i = Math.floor((ax + vx * f - x0) / CELULA_DO_APERTO)
        const j = Math.floor((ay + vy * f - y0) / CELULA_DO_APERTO)
        tinta[j * colunas + i] += comprimento / pedacos
      }
    }
  }
  const alcance = Math.ceil(RAIO_DO_APERTO / CELULA_DO_APERTO)
  const valores = new Float32Array(colunas * linhas)
  for (let j = 0; j < linhas; j++) {
    for (let i = 0; i < colunas; i++) {
      let soma = 0
      for (let dj = -alcance; dj <= alcance; dj++) {
        for (let di = -alcance; di <= alcance; di++) {
          const a = i + di
          const b = j + dj
          if (di * di + dj * dj > alcance * alcance || a < 0 || b < 0 || a >= colunas || b >= linhas) continue
          soma += tinta[b * colunas + a]
        }
      }
      valores[j * colunas + i] = clamp01((soma / (2 * RAIO_DO_APERTO) - APERTO_MIN) / (APERTO_MAX - APERTO_MIN))
    }
  }
  return { colunas, linhas, x0, y0, valores }
}

/** O aperto no ponto (x, y) do Kirin, entre as quatro células em volta; fora do mapa, 0. */
export function lerAperto(aperto: ApertoDoKirin, x: number, y: number): number {
  const fx = (x - aperto.x0) / CELULA_DO_APERTO - 0.5
  const fy = (y - aperto.y0) / CELULA_DO_APERTO - 0.5
  const i = Math.floor(fx)
  const j = Math.floor(fy)
  const u = fx - i
  const v = fy - j
  const em = (a: number, b: number) => (a < 0 || b < 0 || a >= aperto.colunas || b >= aperto.linhas ? 0 : aperto.valores[b * aperto.colunas + a])
  return (em(i, j) * (1 - u) + em(i + 1, j) * u) * (1 - v) + (em(i, j + 1) * (1 - u) + em(i + 1, j + 1) * u) * v
}

export const APERTO_DO_KIRIN: ApertoDoKirin = calcularApertoDoKirin()

// ── Campo de distância do corpo ──────────────────────────────────────────────

/** O campo cobre a caixa do desenho mais esta margem (o halo de fora cabe nela). */
const MARGEM_DO_CAMPO = 0.2
const CELULA_DO_CAMPO = 0.005
/** Distância máxima guardada (unidades do Kirin): além disso o campo vale 1. */
const ALCANCE_DO_CAMPO = 0.16
/** O corpo é o desenho "fechado" por um disco deste raio: preenche entre os ramos e as patas, não o vão debaixo do peito. */
const RAIO_DO_FECHO = 0.07

export interface CampoDoKirin {
  colunas: number
  linhas: number
  x0: number
  y0: number
  x1: number
  y1: number
  /** Distância ao traço mais próximo, 0 a 1 (1 = ALCANCE_DO_CAMPO ou mais). */
  distancia: Float32Array
  /** Dentro do corpo, 0 a 1. */
  silhueta: Float32Array
  /** Chegada (ordem do desenho, 0 a 1) do ponto de traço mais próximo. */
  chegada: Float32Array
  /** Aperto dos traços em volta, 0 a 1 (APERTO_DO_KIRIN na grade do campo): onde é alto, o halo baixa. */
  aperto: Float32Array
}

/** Distância (em células) de cada célula marcada até a célula não marcada mais próxima: duas passadas de chanfro. */
function distanciaAoFora(dentro: Uint8Array, colunas: number, linhas: number): Float32Array {
  const LONGE = 1e9
  const DIAGONAL = Math.SQRT2
  const d = new Float32Array(colunas * linhas)
  for (let i = 0; i < d.length; i++) d[i] = dentro[i] ? LONGE : 0
  for (let j = 1; j < linhas; j++) {
    for (let i = 1; i < colunas - 1; i++) {
      const k = j * colunas + i
      d[k] = Math.min(d[k], d[k - 1] + 1, d[k - colunas] + 1, d[k - colunas - 1] + DIAGONAL, d[k - colunas + 1] + DIAGONAL)
    }
  }
  for (let j = linhas - 2; j >= 0; j--) {
    for (let i = colunas - 2; i >= 1; i--) {
      const k = j * colunas + i
      d[k] = Math.min(d[k], d[k + 1] + 1, d[k + colunas] + 1, d[k + colunas + 1] + DIAGONAL, d[k + colunas - 1] + DIAGONAL)
    }
  }
  return d
}

function borrar(campo: Float32Array, colunas: number, linhas: number): Float32Array {
  const saida = new Float32Array(campo.length)
  for (let j = 0; j < linhas; j++) {
    for (let i = 0; i < colunas; i++) {
      let soma = 0
      let conta = 0
      for (let dj = -1; dj <= 1; dj++) {
        for (let di = -1; di <= 1; di++) {
          const a = i + di
          const b = j + dj
          if (a < 0 || b < 0 || a >= colunas || b >= linhas) continue
          soma += campo[b * colunas + a]
          conta++
        }
      }
      saida[j * colunas + i] = soma / conta
    }
  }
  return saida
}

/** O campo do corpo, calculado das polilinhas do traco.json (a linha 0 é a de baixo: v = 0 na textura). */
export function calcularCampoDoKirin(): CampoDoKirin {
  const x0 = CAIXA_DO_KIRIN.x0 - MARGEM_DO_CAMPO
  const y0 = CAIXA_DO_KIRIN.y0 - MARGEM_DO_CAMPO
  const colunas = Math.ceil((CAIXA_DO_KIRIN.x1 - CAIXA_DO_KIRIN.x0 + 2 * MARGEM_DO_CAMPO) / CELULA_DO_CAMPO)
  const linhas = Math.ceil((CAIXA_DO_KIRIN.y1 - CAIXA_DO_KIRIN.y0 + 2 * MARGEM_DO_CAMPO) / CELULA_DO_CAMPO)
  const total = colunas * linhas
  const distancia = new Float32Array(total).fill(ALCANCE_DO_CAMPO)
  const chegada = new Float32Array(total).fill(1)
  const coluna = (x: number) => Math.floor((x - x0) / CELULA_DO_CAMPO)
  const linha = (y: number) => Math.floor((y - y0) / CELULA_DO_CAMPO)
  for (const t of TRACO.tracos) {
    for (let s = 0; s + 3 < t.pontos.length; s += 2) {
      const ax = t.pontos[s]
      const ay = t.pontos[s + 1]
      const vx = t.pontos[s + 2] - ax
      const vy = t.pontos[s + 3] - ay
      const quadrado = vx * vx + vy * vy
      const ca = t.chegadas[s / 2]
      const cb = t.chegadas[s / 2 + 1]
      const i0 = Math.max(0, coluna(Math.min(ax, ax + vx) - ALCANCE_DO_CAMPO))
      const i1 = Math.min(colunas - 1, coluna(Math.max(ax, ax + vx) + ALCANCE_DO_CAMPO))
      const j0 = Math.max(0, linha(Math.min(ay, ay + vy) - ALCANCE_DO_CAMPO))
      const j1 = Math.min(linhas - 1, linha(Math.max(ay, ay + vy) + ALCANCE_DO_CAMPO))
      for (let j = j0; j <= j1; j++) {
        const py = y0 + (j + 0.5) * CELULA_DO_CAMPO
        for (let i = i0; i <= i1; i++) {
          const px = x0 + (i + 0.5) * CELULA_DO_CAMPO
          const u = quadrado > 0 ? clamp01(((px - ax) * vx + (py - ay) * vy) / quadrado) : 0
          const d = Math.hypot(px - ax - vx * u, py - ay - vy * u)
          const k = j * colunas + i
          if (d < distancia[k]) {
            distancia[k] = d
            chegada[k] = ca + (cb - ca) * u
          }
        }
      }
    }
  }
  // Fecho morfológico: dilata o traço pelo raio e depois encolhe o mesmo tanto.
  const perto = new Uint8Array(total)
  for (let k = 0; k < total; k++) perto[k] = distancia[k] <= RAIO_DO_FECHO ? 1 : 0
  const ateFora = distanciaAoFora(perto, colunas, linhas)
  let silhueta = new Float32Array(total)
  for (let k = 0; k < total; k++) silhueta[k] = clamp01((ateFora[k] * CELULA_DO_CAMPO - RAIO_DO_FECHO * 0.6) / (RAIO_DO_FECHO * 0.45))
  silhueta = borrar(borrar(silhueta, colunas, linhas), colunas, linhas)
  for (let k = 0; k < total; k++) distancia[k] /= ALCANCE_DO_CAMPO
  const aperto = new Float32Array(total)
  for (let j = 0; j < linhas; j++) {
    for (let i = 0; i < colunas; i++) aperto[j * colunas + i] = lerAperto(APERTO_DO_KIRIN, x0 + (i + 0.5) * CELULA_DO_CAMPO, y0 + (j + 0.5) * CELULA_DO_CAMPO)
  }
  return { colunas, linhas, x0, y0, x1: x0 + colunas * CELULA_DO_CAMPO, y1: y0 + linhas * CELULA_DO_CAMPO, distancia, silhueta, chegada, aperto }
}

/** Valor de um canal do campo no ponto (x, y) do Kirin (a célula mais próxima; fora do campo, `fora`). */
export function lerCampo(campo: CampoDoKirin, canal: Float32Array, x: number, y: number, fora: number): number {
  const i = Math.floor((x - campo.x0) / CELULA_DO_CAMPO)
  const j = Math.floor((y - campo.y0) / CELULA_DO_CAMPO)
  if (i < 0 || j < 0 || i >= campo.colunas || j >= campo.linhas) return fora
  return canal[j * campo.colunas + i]
}
