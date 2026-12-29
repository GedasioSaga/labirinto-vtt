/**
 * A ÁGUA: rio e lago vistos de cima (margem molhada, raso claro, fundo escuro) e a cachoeira (fios brancos que descem
 * pela face). A espuma do pé, que mexe, é desenhada por cima na tela.
 */
import { entre, mistura, ruido, suave } from './contas.js'

/** `agua` é a distância até a margem, em quadrados: negativa dentro d'água. Muda a cor `g`. */
export function pintarAgua(g, x, y, agua, { passo }) {
  const d = agua + ruido(x * 1.3, y * 1.3) * 0.36 + ruido(x * 4, y * 4) * 0.08
  if (d > 0) {
    // A margem: terra molhada, mais escura quanto mais perto.
    const f = (1 - suave(0.04, 0.55, d)) * 0.5
    g[0] = mistura(g[0], 62, f)
    g[1] = mistura(g[1], 56, f)
    g[2] = mistura(g[2], 42, f)
    if (d > 0.06 + passo) return
  }
  const fundo = suave(0, 1.7, -d)
  const onda = ruido(x * 0.8 + ruido(x * 0.4, y * 0.4) * 2, y * 2.2) + ruido(x * 2.1, y * 5) * 0.5
  const [a, b, c] = [mistura(84, 16, fundo) + onda * 16, mistura(176, 104, fundo) + onda * 24, mistura(158, 104, fundo) + onda * 20]
  // Malha de luz do fundo raso, e duas linhas de luz que acompanham a margem.
  const linha = (onde, larga) => (1 - suave(larga * 0.4, larga + passo, Math.abs(-d - onde - ruido(x * 0.7, y * 0.7) * 0.16))) * entre(0.55 + ruido(x * 0.9 + onde * 20, y * 0.9) * 1.6, 0, 1)
  const luz = Math.max(linha(0.12, 0.05) * 0.75, linha(0.52, 0.035) * 0.32, (1 - suave(0, 0.05 + passo, Math.abs(ruido(x * 0.9, y * 0.9 + 70) + ruido(x * 2.2, y * 2.2) * 0.4))) * 0.2)
  const borda = suave(0.06 + passo, -0.02, d)
  g[0] = mistura(g[0], mistura(a, 214, luz), borda)
  g[1] = mistura(g[1], mistura(b, 236, luz), borda)
  g[2] = mistura(g[2], mistura(c, 232, luz), borda)
}

/** Os fios da cachoeira na face. `u` vai de 0 (em cima) a 1 (no pé); `(gx, gy)` é para onde ela cai. */
export function pintarCachoeira(cor, c, x, y, u, gx, gy) {
  const largo = x * -gy + y * gx
  const fio = ruido(largo * 3.4, u * 1.4) + ruido(largo * 9, u * 2.6 + 5) * 0.6
  const L = entre(0.52 + fio * 1.15 + (1 - suave(0, 0.12, u)) * 0.25 + suave(0.7, 1, u) * 0.35, 0, 1)
  cor[c] = mistura(34, 236, L)
  cor[c + 1] = mistura(104, 248, L)
  cor[c + 2] = mistura(112, 246, L)
}
