/**
 * A ROCHA DO RELEVO: a face em pé e a beira clara do alto. As lascas são células sorteadas em TRÊS dimensões (lugar e altura):
 * vista de cima a altura muda depressa e elas saem compridas, acompanhando a beira.
 *
 * O tom é a claridade (de 0 a 100): beira de cima 60 a 72, meio da face 25 a 35, pé 15 a 22. A fresta é o escuro da própria
 * pedra, nunca preto. Veio do protótipo aprovado (`docs/design/relevo`), com a mesma conta. Pura.
 */
import { entre, mistura, sorte, suave } from '../../regras/cidade/contas'
import { ruido } from '../../regras/caverna/ruido'
import { lerCor, SX, SY, type Rgb } from './medidas'

const DEGRAUS = [14, 26, 40, 54, 68, 80]
interface Rocha {
  readonly cores: readonly string[]
  /** Claridade da beira de cima. */
  readonly beira: number
}
/** Na ordem de `MATERIAIS`; a primeira serve também ao Automático sem chão pintado. */
const ROCHAS: readonly Rocha[] = [
  { cores: ['#2b2624', '#463e39', '#695f55', '#8e8373', '#b5aa92', '#d8ceb6'], beira: 69 },
  { cores: ['#2c1f1a', '#4a3429', '#71503b', '#996f51', '#c2976f', '#e0be94'], beira: 64 },
  { cores: ['#292627', '#443f3d', '#665f5b', '#8b837a', '#b1a89b', '#d5cdbf'], beira: 70 },
  { cores: ['#35271a', '#59432a', '#846643', '#ad8a5d', '#d1b07c', '#ecd4a4'], beira: 71 },
  { cores: ['#20262f', '#363f4c', '#56626f', '#7c8a98', '#a9b6c2', '#dbe5ec'], beira: 79 },
  { cores: ['#1f1a20', '#342d34', '#50464d', '#6e6268', '#8d8185', '#afa4a5'], beira: 52 },
  { cores: ['#22364b', '#38546f', '#5a7a97', '#84a1b8', '#b0c7d6', '#dbe9f1'], beira: 76 },
  { cores: ['#242122', '#3c3738', '#5a5453', '#7a7371', '#9b9391', '#beb6b2'], beira: 58 },
]
export const [GRAMA, TERRA, PEDRA, AREIA, NEVE, VULCANICA, GELO, CINZA] = [1, 2, 3, 4, 5, 6, 7, 8]

const luzDe = (r: number, g: number, b: number): number => r * 0.3 + g * 0.59 + b * 0.11
const MAIS_CLARO = 250

/** De 0 a 100 de claridade: três valores por degrau. */
function tabelaDe({ cores }: Rocha, tinge: Rgb | null): Float32Array {
  const tons = cores.map(lerCor)
  const t = new Float32Array(102 * 3)
  for (let l = 0; l <= 101; l += 1) {
    let i = 0
    while (i < DEGRAUS.length - 2 && l > DEGRAUS[i + 1]) i += 1
    const k = Math.max(-0.35, (l - DEGRAUS[i]) / (DEGRAUS[i + 1] - DEGRAUS[i]))
    const cor = [0, 1, 2].map((c) => entre(mistura(tons[i][c], tons[i + 1][c], k), 0, MAIS_CLARO))
    // Tingida, a pedra guarda a claridade de cada tom: o volume é o mesmo.
    const quanto = tinge === null ? 0 : luzDe(cor[0], cor[1], cor[2]) / Math.max(1, luzDe(...tinge))
    for (let c = 0; c < 3; c += 1) t[l * 3 + c] = tinge === null ? cor[c] : Math.min(MAIS_CLARO, tinge[c] * quanto)
  }
  return t
}

const DE_SEMPRE = ROCHAS.map((r) => tabelaDe(r, null))
let tabelas: readonly Float32Array[] = DE_SEMPRE
let corDeAgora: string | undefined

/** A cor da pedra do andar. Ausente = a de cada material. */
export function usarCorDaPedra(cor: string | undefined): void {
  if (cor === corDeAgora) return
  corDeAgora = cor
  tabelas = cor === undefined ? DE_SEMPRE : ROCHAS.map((r) => tabelaDe(r, lerCor(cor)))
}

const daRocha = (material: number): number => Math.max(0, material - 1)
export const claridadeDaBeira = (material: number): number => ROCHAS[daRocha(material)].beira

/** A cor de uma rocha numa claridade, em `s[o..o+2]`. */
export function tingir(material: number, claridade: number, s: Float32Array, o = 0): void {
  const l = claridade < 6 ? 6 : claridade > 96 ? 96 : claridade
  const i = Math.floor(l)
  const f = l - i
  const t = tabelas[daRocha(material)]
  const a = i * 3
  s[o] = t[a] + (t[a + 3] - t[a]) * f
  s[o + 1] = t[a + 1] + (t[a + 4] - t[a + 1]) * f
  s[o + 2] = t[a + 2] + (t[a + 5] - t[a + 2]) * f
}

// ---------------------------------------------------------------- células sorteadas

const P = 32
const PONTOS = new Float32Array(P * P * P * 4)
for (let q = 0; q < P * P * P; q += 1) {
  for (let k = 0; k < 3; k += 1) PONTOS[q * 4 + k] = 0.12 + sorte(77, q, k) * 0.76
  PONTOS[q * 4 + 3] = sorte(78, q)
}

/** A última célula achada: `longe` = distância até a borda com a vizinha, `dx, dy, dz` do meio dela até o ponto. */
export const cel = { f1: 0, longe: 0, dx: 0, dy: 0, dz: 0, sorte: 0 }

export function celula3(x: number, y: number, z: number): void {
  const i = Math.floor(x)
  const j = Math.floor(y)
  const k = Math.floor(z)
  let f1 = 9
  let f2 = 9
  for (let c = -1; c <= 1; c += 1) {
    for (let b = -1; b <= 1; b += 1) {
      const linha = (((k + c) & 31) << 10) | (((j + b) & 31) << 5)
      for (let a = -1; a <= 1; a += 1) {
        const q = (linha | ((i + a) & 31)) << 2
        const dx = x - i - a - PONTOS[q]
        const dy = y - j - b - PONTOS[q + 1]
        const dz = z - k - c - PONTOS[q + 2]
        const d = dx * dx + dy * dy + dz * dz
        if (d < f1) {
          f2 = f1
          f1 = d
          cel.dx = dx
          cel.dy = dy
          cel.dz = dz
          cel.sorte = PONTOS[q + 3]
        } else if (d < f2) f2 = d
      }
    }
  }
  cel.f1 = Math.sqrt(f1)
  cel.longe = Math.sqrt(f2) - cel.f1
}

export function celula2(x: number, y: number): void {
  const i = Math.floor(x)
  const j = Math.floor(y)
  let f1 = 9
  let f2 = 9
  for (let b = -1; b <= 1; b += 1) {
    for (let a = -1; a <= 1; a += 1) {
      const q = ((((j + b) & 127) << 7) | ((i + a) & 127)) << 2
      const dx = x - i - a - PONTOS[q]
      const dy = y - j - b - PONTOS[q + 1]
      const d = dx * dx + dy * dy
      if (d < f1) {
        f2 = f1
        f1 = d
        cel.dx = dx
        cel.dy = dy
        cel.sorte = PONTOS[q + 3]
      } else if (d < f2) f2 = d
    }
  }
  cel.f1 = Math.sqrt(f1)
  cel.longe = Math.sqrt(f2) - cel.f1
}

/** Lado dos blocos da beira de cima, em quadrados. */
const BLOCO = 2.3
/** Os blocos da beira no ponto: servem para a cor e para o recorte (a beira incha em cada bloco e recua na fresta). */
export function blocoDaBeira(x: number, y: number): void {
  celula2((x + ruido(x * 0.7, y * 0.7) * 1.1 + ruido(x * 2.1, y * 2.1) * 0.3) / BLOCO, (y + ruido(x * 0.7 + 50, y * 0.7) * 1.1 + ruido(x * 2.1 + 50, y * 2.1) * 0.3) / BLOCO)
}

// ---------------------------------------------------------------- a claridade

/** A face. `u` = 0 na beira de cima e 1 no pé; `(gx, gy)` aponta para fora da montanha; `fundo` = o quanto já se desceu, em quadrados. */
export function claridadeDaFace(x: number, y: number, fundo: number, u: number, gx: number, gy: number, passo: number): number {
  const sol = -(gx * SX + gy * SY)
  const perto = entre(1.35 - passo * 7, 0.15, 1)
  const wx = x + ruido(x * 0.6, y * 0.6 + fundo * 0.5) * 1.1
  const wy = y + ruido(y * 0.6 + 31, x * 0.6 - fundo * 0.5) * 1.1
  const wz = fundo + ruido(x * 0.45 + 7, y * 0.45) * 1.5 + ruido(x * 1.5, y * 1.5 + 9) * 0.35
  // Do alto claro ao pé escuro: é esta descida que o olho lê como altura.
  let L = mistura(56, 22, u ** 0.8)
  L += sol > 0 ? sol * 10 * (1 - u * 0.85) : sol * 7

  // Os blocos: compridos ao longo da beira, um por cima do outro.
  celula3(wx / 1.75, wy / 1.75, wz / 0.98)
  const firme = 0.3 + 0.7 * suave(-0.12, 0.2, ruido(x * 0.7 + 90, y * 0.7 + fundo))
  L += entre(cel.dz, -0.7, 0.7) * -13 + (cel.sorte - 0.5) * 11
  L -= (cel.dx * SX + cel.dy * SY) * 12
  L -= 17 * firme * (1 - suave(0.01, 0.1 + passo * 0.8, cel.longe)) + 6 * (1 - suave(0.05, 0.34, cel.longe))

  // As lascas: dentro de cada bloco, e mais miúdas no pé.
  const miudo = (0.45 + 0.55 * suave(0.25, 0.85, u)) * perto
  if (miudo > 0.12) {
    celula3(wx / 0.86 + 9, wy / 0.86, wz / 0.42)
    L += (entre(cel.dz, -0.6, 0.6) * -10 + (cel.sorte - 0.5) * 10 - (cel.dx * SX + cel.dy * SY) * 7 - 9 * firme * (1 - suave(0.01, 0.12 + passo * 1.2, cel.longe))) * miudo
  }
  L += (ruido(x * 6, y * 6 + fundo * 5) * 6 + ruido(x * 2.3 + fundo, y * 2.3) * 7) * perto
  // Logo abaixo da beira, na sombra do beiral, a pedra afunda.
  L -= (1 - suave(0, 0.12, u)) * (sol > 0 ? 1 : 8)
  L -= (1 - suave(0, 0.3, 1 - u)) * 5
  return entre(L, 11, 78)
}

/** A beira de cima: blocos largos e claros, boleados, com fresta fina que some e volta. Chame `blocoDaBeira` antes. */
export function claridadeDoTopo(x: number, y: number, dentro: number, faixa: number, gx: number, gy: number, passo: number, base: number): number {
  const perto = entre(1.35 - passo * 7, 0.2, 1)
  const sol = -(gx * SX + gy * SY)
  const bloco = cel.sorte
  const firme = suave(-0.22, 0.12, ruido(x * 0.55 + 20, y * 0.55) + (1 - suave(0.2, 1.1, dentro)) * 0.3)
  let L = base + (bloco - 0.5) * 10 - (cel.dx * SX + cel.dy * SY) * 16
  L -= 23 * firme * (1 - suave(0.008, 0.055 + passo * 0.7, cel.longe)) + 11 * (0.4 + 0.6 * firme) * (1 - suave(0.03, 0.26, cel.longe))
  // O lábio: o último palmo antes da queda pega o sol de frente.
  L += (1 - suave(0.05, 0.45, dentro)) * (sol > 0 ? 7 : 2)
  L -= suave(0.45, 1, dentro / faixa) * 6
  // Facetas largas: a pedra é talhada, não é seixo.
  const dx = x + ruido(x * 1.5, y * 1.5) * 0.6
  const dy = y + ruido(x * 1.5, y * 1.5 + 9) * 0.6
  celula2(dx / 0.8 + 13, dy / 0.8)
  L += ((cel.sorte - 0.5) * 9 - (cel.dx * SX + cel.dy * SY) * 9) * perto - 5 * suave(0, 0.2, ruido(x * 0.8, y * 0.8 + 33)) * (1 - suave(0.01, 0.1 + passo, cel.longe))
  L += ruido(x * 7, y * 7) * 5 * perto + ruido(x * 2.6, y * 2.6) * 6 + ruido(x * 0.8, y * 0.8) * 9
  return entre(L, 24, 92)
}
