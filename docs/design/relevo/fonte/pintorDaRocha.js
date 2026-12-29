/**
 * A ROCHA: a face em pé e a beira clara do alto. As lascas são células sorteadas em TRÊS dimensões (lugar e altura):
 * vista de cima a altura muda depressa e elas saem compridas, acompanhando a beira; vista de lado viram blocos na
 * parede. É a mesma rocha nos três jeitos de ver.
 *
 * O tom é a claridade (L*, de 0 a 100): beira de cima 60 a 72, meio da face 25 a 35, pé 15 a 22. A fresta é o escuro da
 * própria pedra, nunca preto.
 */
import { DIRECAO_DA_SOMBRA } from '@programa/lib/sombra'
import { entre, mistura, ruido, sorte, suave } from './contas.js'

const [SX, SY] = [DIRECAO_DA_SOMBRA.x, DIRECAO_DA_SOMBRA.y]
const DEGRAUS = [14, 26, 40, 54, 68, 80]
/** Por material do chão alto: a escada de cores nos degraus de cima, a claridade da beira e o quanto ela clareia. */
const ROCHAS = {
  grama: { cores: ['#2b2624', '#463e39', '#695f55', '#8e8373', '#b5aa92', '#d8ceb6'], beira: 69 },
  terra: { cores: ['#2c1f1a', '#4a3429', '#71503b', '#996f51', '#c2976f', '#e0be94'], beira: 64 },
  pedra: { cores: ['#292627', '#443f3d', '#665f5b', '#8b837a', '#b1a89b', '#d5cdbf'], beira: 70 },
  areia: { cores: ['#35271a', '#59432a', '#846643', '#ad8a5d', '#d1b07c', '#ecd4a4'], beira: 71 },
  neve: { cores: ['#20262f', '#363f4c', '#56626f', '#7c8a98', '#a9b6c2', '#dbe5ec'], beira: 79 },
  vulcanica: { cores: ['#1f1a20', '#342d34', '#50464d', '#6e6268', '#8d8185', '#afa4a5'], beira: 52 },
}
const NOMES = ['grama', 'terra', 'pedra', 'areia', 'neve', 'vulcanica']
const hex = (c) => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16))

/** Tabela de 0 a 100 de claridade por rocha: três bytes por degrau. */
const TINTAS = NOMES.map((nome) => {
  const cores = ROCHAS[nome].cores.map(hex)
  const t = new Float32Array(101 * 3)
  for (let l = 0; l <= 100; l += 1) {
    let i = 0
    while (i < DEGRAUS.length - 2 && l > DEGRAUS[i + 1]) i += 1
    const k = (l - DEGRAUS[i]) / (DEGRAUS[i + 1] - DEGRAUS[i])
    for (let c = 0; c < 3; c += 1) t[l * 3 + c] = entre(mistura(cores[i][c], cores[i + 1][c], Math.max(-0.35, k)), 0, 250)
  }
  return t
})
export const claridadeDaBeira = NOMES.map((n) => ROCHAS[n].beira)

/** A cor de uma rocha numa claridade, em `s[o..o+2]`. */
export function tingir(rocha, L, s, o = 0) {
  const l = L < 6 ? 6 : L > 96 ? 96 : L
  const i = Math.floor(l)
  const f = l - i
  const t = TINTAS[rocha]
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

export function celula3(x, y, z) {
  const [i, j, k] = [Math.floor(x), Math.floor(y), Math.floor(z)]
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

export function celula2(x, y) {
  const [i, j] = [Math.floor(x), Math.floor(y)]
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
export function blocoDaBeira(x, y) {
  celula2((x + ruido(x * 0.7, y * 0.7) * 1.1 + ruido(x * 2.1, y * 2.1) * 0.3) / BLOCO, (y + ruido(x * 0.7 + 50, y * 0.7) * 1.1 + ruido(x * 2.1 + 50, y * 2.1) * 0.3) / BLOCO)
}

// ---------------------------------------------------------------- a claridade

/**
 * A face. `u` = 0 na beira de cima e 1 no pé; `(gx, gy)` aponta para fora da montanha. `fundo` é o quanto já se desceu:
 * em quadrados de chão visto de cima, em altura na vista inclinada (`deLado`), onde as lascas ficam em pé.
 */
export function claridadeDaFace(x, y, fundo, u, gx, gy, passo, deLado) {
  const sol = -(gx * SX + gy * SY)
  const perto = entre(1.35 - passo * 7, 0.15, 1)
  const wx = x + ruido(x * 0.6, y * 0.6 + fundo * 0.5) * 1.1
  const wy = y + ruido(y * 0.6 + 31, x * 0.6 - fundo * 0.5) * 1.1
  const wz = fundo + ruido(x * 0.45 + 7, y * 0.45) * 1.5 + ruido(x * 1.5, y * 1.5 + 9) * 0.35
  // Do alto claro ao pé escuro: é esta descida que o olho lê como altura.
  let L = deLado ? mistura(55, 23, u ** 0.9) : mistura(60, 23, u ** 0.85)
  L += sol > 0 ? sol * 15 * (1 - u * 0.85) : sol * 7

  // Os blocos: compridos ao longo da beira, um por cima do outro.
  if (deLado) celula3(wx / 0.95, wy / 0.95, wz / 3.1)
  else celula3(wx / 1.75, wy / 1.75, wz / 0.98)
  const firme = 0.3 + 0.7 * suave(-0.12, 0.2, ruido(x * 0.7 + 90, y * 0.7 + fundo))
  L += entre(cel.dz, -0.7, 0.7) * -13 + (cel.sorte - 0.5) * 11
  L -= (cel.dx * SX + cel.dy * SY) * 12
  L -= 17 * firme * (1 - suave(0.01, 0.1 + passo * 0.8, cel.longe)) + 6 * (1 - suave(0.05, 0.34, cel.longe))

  // As lascas: dentro de cada bloco, e mais miúdas no pé.
  const miudo = (0.45 + 0.55 * suave(0.25, 0.85, u)) * perto
  if (miudo > 0.12) {
    if (deLado) celula3(wx / 0.42 + 9, wy / 0.42, wz / 1.7)
    else celula3(wx / 0.86 + 9, wy / 0.86, wz / 0.42)
    L += (entre(cel.dz, -0.6, 0.6) * -10 + (cel.sorte - 0.5) * 10 - (cel.dx * SX + cel.dy * SY) * 7 - 9 * firme * (1 - suave(0.01, 0.12 + passo * 1.2, cel.longe))) * miudo
  }
  L += (ruido(x * 6, y * 6 + fundo * 5) * 6 + ruido(x * 2.3 + fundo, y * 2.3) * 7) * perto
  // Logo abaixo da beira, na sombra do beiral, a pedra afunda.
  L -= (1 - suave(0, deLado ? 0.05 : 0.12, u)) * (sol > 0 ? 1 : 8)
  L -= (1 - suave(0, 0.3, 1 - u)) * 5
  return entre(L, 11, 78)
}

/** A beira de cima: blocos largos e claros, boleados, com fresta fina que some e volta. Chame `blocoDaBeira` antes. */
export function claridadeDoTopo(x, y, dentro, faixa, gx, gy, passo, base) {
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
  const [dx, dy] = [x + ruido(x * 1.5, y * 1.5) * 0.6, y + ruido(x * 1.5, y * 1.5 + 9) * 0.6]
  celula2(dx / 0.8 + 13, dy / 0.8)
  L += ((cel.sorte - 0.5) * 9 - (cel.dx * SX + cel.dy * SY) * 9) * perto - 5 * suave(0, 0.2, ruido(x * 0.8, y * 0.8 + 33)) * (1 - suave(0.01, 0.1 + passo, cel.longe))
  L += ruido(x * 7, y * 7) * 5 * perto + ruido(x * 2.6, y * 2.6) * 6 + ruido(x * 0.8, y * 0.8) * 9
  return entre(L, 24, 92)
}
