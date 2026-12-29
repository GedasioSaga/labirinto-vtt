/**
 * A ÁGUA: o rio e o lago em cima da malha. O rio parte da ponta mais alta e o nível dele nunca sobe: onde o chão sobe no
 * caminho ele corta uma garganta, onde o andar acaba ele cai em cachoeira. A água segura a ficha.
 */
import { comprimento, curva, enxugar } from './contas.js'
import { larguraDaFace } from './montanha.js'

export const RIO = 1
export const LAGO = 2
const PASSO = 0.5
/** Água que sobra de um lago antes de ele deixar de existir, em meios quadrados. */
const LAGO_MINIMO = 6

const linhas = new WeakMap()
export function linhaDoRio(f) {
  let l = linhas.get(f)
  if (!l) linhas.set(f, (l = curva(enxugar(f.linha, 0.7), PASSO)))
  return l
}

const naMalha = (M, x, y) => {
  const i = Math.floor(x * 2)
  const j = Math.floor(y * 2)
  return i < 0 || j < 0 || i >= M.L || j >= M.A ? -1 : j * M.L + i
}

/** Risca o rio na malha e devolve por onde ele passa: `[{ x, y, nivel }]`, da nascente para a foz. */
export function riscarRio(M, f) {
  let linha = linhaDoRio(f).filter(([x, y]) => naMalha(M, x, y) >= 0)
  if (linha.length < 2) return []
  const chao = ([x, y]) => M.H[naMalha(M, x, y)]
  if (chao(linha[linha.length - 1]) > chao(linha[0])) linha = [...linha].reverse()
  const r = f.largura / 2
  let nivel = Infinity
  const curso = linha.map(([x, y]) => {
    // O nível olha a largura toda: água nenhuma fica em pé ao lado de um buraco.
    for (let j = Math.floor((y - r) * 2); j <= (y + r) * 2; j += 1) {
      for (let i = Math.floor((x - r) * 2); i <= (x + r) * 2; i += 1) {
        if (i < 0 || j < 0 || i >= M.L || j >= M.A || comprimento((i + 0.5) / 2 - x, (j + 0.5) / 2 - y) > r) continue
        nivel = Math.min(nivel, M.H[j * M.L + i])
      }
    }
    return { x, y, nivel }
  })
  // Cada célula responde ao trecho mais perto dela: assim o lábio da cachoeira sai atravessado na corrente.
  const alcance = r + larguraDaFace(25) + 0.5
  const perto = new Map()
  curso.forEach((p, k) => {
    for (let j = Math.max(0, Math.floor((p.y - alcance) * 2)); j <= Math.min(M.A - 1, (p.y + alcance) * 2); j += 1) {
      for (let i = Math.max(0, Math.floor((p.x - alcance) * 2)); i <= Math.min(M.L - 1, (p.x + alcance) * 2); i += 1) {
        const d = comprimento((i + 0.5) / 2 - p.x, (j + 0.5) / 2 - p.y)
        if (d > alcance) continue
        const q = j * M.L + i
        const tem = perto.get(q)
        if (!tem || d < tem[0] - 1e-6) perto.set(q, [d, k])
      }
    }
  })
  for (const [q, [d, k]] of perto) {
    const n = curso[k].nivel
    if (d <= r) {
      if (M.agua[q] && M.H[q] < n) continue
      M.agua[q] = RIO
      M.H[q] = n
    } else if (!M.agua[q] && M.H[q] > n && d <= r + larguraDaFace(M.H[q] - n, M.beira[q]) + 0.25) M.H[q] = n
  }
  return curso
}

/** Enche o lago no andar em que o gesto começou; `false` quando não sobrou lugar para ele. */
export function encherLago(M, f) {
  const nivel = M.H[f.celulas[0]]
  let quantas = 0
  for (const q of f.celulas) {
    if (M.H[q] !== nivel || M.agua[q]) continue
    M.agua[q] = LAGO
    quantas += 1
  }
  return quantas >= LAGO_MINIMO
}
