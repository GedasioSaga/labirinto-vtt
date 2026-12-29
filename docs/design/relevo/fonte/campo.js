/**
 * O CAMPO: a malha de meio quadrado vira contorno liso. Para cada andar que passa num pedaço do mapa guarda a distância
 * com sinal até a beira dele (dentro = negativa), a 1/4 de quadrado; daí saem a face, a altura contínua, a sombra e o
 * escuro dos fundos. Roda no Worker, pedaço por pedaço, só do que a tela pede.
 */
import { entre, mistura, naFaixa } from './contas.js'
import { larguraDaFace } from './montanha.js'
import { perfil } from './malha.js'

/** Pontos por quadrado. */
export const RES = 4
/** Lado de um pedaço, em quadrados. */
export const PEDACO = 16
const MARGEM = 8
export const FOLGA_DA_GRADE = 2
const FOLGA = FOLGA_DA_GRADE
/** Lado da grade guardada, em pontos. */
export const N = PEDACO * RES + 1 + FOLGA * 2
const W = (PEDACO + MARGEM * 2) * RES + 1
const LONGE = 8
const GUARDA = 180

const mascara = new Float32Array(W * W)
const rascunho = new Float32Array(W * W)
const vx = new Float32Array(W * W)
const vy = new Float32Array(W * W)

export function criarCampo() {
  let cena = null
  const pedacos = new Map()

  return { trocarCena, pedaco, comSombra, alturaEm }

  /** `caixas`: os lugares que mudaram, em quadrados; sem elas, tudo. */
  function trocarCena(nova, caixas) {
    cena = nova
    if (!caixas) pedacos.clear()
    else for (const [chave, p] of pedacos) {
      if (caixas.some((c) => c[0] < p.x0 + PEDACO + MARGEM && c[2] > p.x0 - MARGEM && c[1] < p.y0 + PEDACO + MARGEM && c[3] > p.y0 - MARGEM)) pedacos.delete(chave)
      // A sombra de uma montanha chega longe: quem está perto refaz só a sombra.
      else if (caixas.some((c) => c[0] < p.x0 + PEDACO + 16 && c[2] > p.x0 - 16 && c[1] < p.y0 + PEDACO + 16 && c[3] > p.y0 - 16)) p.sombra = null
    }
  }

  function pedaco(ci, cj) {
    const chave = ci * 4096 + cj
    let p = pedacos.get(chave)
    if (!p) {
      p = fazer(ci, cj)
      pedacos.set(chave, p)
      if (pedacos.size > GUARDA) pedacos.delete(pedacos.keys().next().value)
    }
    return p
  }

  /** Célula da malha na beira do mapa quando o ponto cai fora: o penhasco continua para além do papel. */
  function naMalha(i, j) {
    return entre(j, 0, cena.A - 1) * cena.L + entre(i, 0, cena.L - 1)
  }

  /** Quanto do ponto está dentro do conjunto `sim`, com a beira amaciada: é o que tira o degrau da malha. */
  function encherMascara(ax, ay, sim, passadas) {
    const n = Math.ceil(W / 2) + 2
    const i0 = Math.floor(ax * 2 - 0.5)
    const j0 = Math.floor(ay * 2 - 0.5)
    const celulas = rascunho
    let [algum, todos] = [false, true]
    for (let j = 0; j < n; j += 1) {
      for (let i = 0; i < n; i += 1) {
        const v = sim(naMalha(i0 + i, j0 + j)) ? 1 : 0
        celulas[j * n + i] = v
        if (v) algum = true
        else todos = false
      }
    }
    if (!algum) return 0
    if (todos) return 1
    for (let j = 0; j < W; j += 1) {
      const y = (ay + j / RES) * 2 - 0.5 - j0
      const jj = Math.floor(y)
      const fy = y - jj
      for (let i = 0; i < W; i += 1) {
        const x = (ax + i / RES) * 2 - 0.5 - i0
        const ii = Math.floor(x)
        const fx = x - ii
        const q = jj * n + ii
        mascara[j * W + i] = mistura(mistura(celulas[q], celulas[q + 1], fx), mistura(celulas[q + n], celulas[q + n + 1], fx), fy)
      }
    }
    for (let k = 0; k < passadas; k += 1) {
      amaciar(mascara, rascunho, 1)
      amaciar(rascunho, mascara, W)
    }
    return 0.5
  }

  /** Distância com sinal até a linha de 0,5 da máscara, em quadrados, na grade guardada. */
  function distancias(saida, vetorX, vetorY) {
    vx.fill(1e4)
    vy.fill(1e4)
    const semente = (q, dx, dy) => { if (dx * dx + dy * dy < vx[q] * vx[q] + vy[q] * vy[q]) { vx[q] = dx; vy[q] = dy } }
    for (let j = 0; j < W; j += 1) {
      for (let i = 0; i < W; i += 1) {
        const q = j * W + i
        const a = mascara[q] - 0.5
        if (i + 1 < W) {
          const b = mascara[q + 1] - 0.5
          if (a > 0 !== b > 0) { const t = a / (a - b); semente(q, t, 0); semente(q + 1, t - 1, 0) }
        }
        if (j + 1 < W) {
          const b = mascara[q + W] - 0.5
          if (a > 0 !== b > 0) { const t = a / (a - b); semente(q, 0, t); semente(q + W, 0, t - 1) }
        }
      }
    }
    const passa = (q, v, dx, dy) => {
      const nx = vx[v] + dx
      const ny = vy[v] + dy
      if (nx * nx + ny * ny < vx[q] * vx[q] + vy[q] * vy[q]) { vx[q] = nx; vy[q] = ny }
    }
    for (let j = 1; j < W; j += 1) {
      for (let i = 1; i < W - 1; i += 1) { const q = j * W + i; passa(q, q - W, 0, -1); passa(q, q - 1, -1, 0); passa(q, q - W - 1, -1, -1); passa(q, q - W + 1, 1, -1) }
      for (let i = W - 2; i >= 0; i -= 1) { const q = j * W + i; passa(q, q + 1, 1, 0) }
    }
    for (let j = W - 2; j >= 0; j -= 1) {
      for (let i = W - 2; i > 0; i -= 1) { const q = j * W + i; passa(q, q + W, 0, 1); passa(q, q + 1, 1, 0); passa(q, q + W + 1, 1, 1); passa(q, q + W - 1, -1, 1) }
      for (let i = 1; i < W; i += 1) { const q = j * W + i; passa(q, q - 1, -1, 0) }
    }
    const canto = MARGEM * RES - FOLGA
    for (let j = 0; j < N; j += 1) {
      for (let i = 0; i < N; i += 1) {
        const q = (j + canto) * W + i + canto
        const d = Math.min(LONGE, Math.sqrt(vx[q] * vx[q] + vy[q] * vy[q]) / RES)
        saida[j * N + i] = mascara[q] > 0.5 ? -d : d
        if (vetorX) {
          vetorX[j * N + i] = vx[q] / RES
          vetorY[j * N + i] = vy[q] / RES
        }
      }
    }
    return saida
  }

  function recorte() {
    const o = new Float32Array(N * N)
    const canto = MARGEM * RES - FOLGA
    for (let j = 0; j < N; j += 1) for (let i = 0; i < N; i += 1) o[j * N + i] = mascara[(j + canto) * W + i + canto]
    return o
  }

  function fazer(ci, cj) {
    const [x0, y0] = [ci * PEDACO, cj * PEDACO]
    const [ax, ay] = [x0 - MARGEM, y0 - MARGEM]
    const p = { x0, y0, niveis: [], sdf: [], z: new Float32Array(N * N), rocha: new Uint8Array(N * N), beira: null, agua: null, cai: null, mats: [], conhecido: null, sombra: null, zmin: 99, zmax: -99 }
    const [niveis, mats] = [new Set(), new Set()]
    let [temAgua, cai, temBeira] = [false, false, false]
    for (let j = 0; j < (PEDACO + MARGEM * 2) * 2; j += 1) {
      for (let i = 0; i < (PEDACO + MARGEM * 2) * 2; i += 1) {
        const q = naMalha(ax * 2 + i, ay * 2 + j)
        niveis.add(cena.H[q])
        mats.add(cena.mat[q])
        if (cena.agua[q]) temAgua = true
        if (cena.cai[q]) cai = true
        if (cena.beira[q]) temBeira = true
      }
    }
    const ordem = [...niveis].sort((a, b) => a - b)
    const vetores = []
    p.niveis.push(ordem[0])
    let base = ordem[0]
    for (const k of ordem.slice(1)) {
      const cheio = encherMascara(ax, ay, (q) => cena.H[q] >= k, 2)
      if (cheio === 1) {
        base = k
        p.niveis[0] = k
        continue
      }
      if (cheio === 0) continue
      const [sx, sy] = [new Float32Array(N * N), new Float32Array(N * N)]
      p.niveis.push(k)
      p.sdf.push(distancias(new Float32Array(N * N), sx, sy))
      vetores.push([sx, sy])
    }
    p.niveis[0] = base
    if (temAgua) {
      const cheio = encherMascara(ax, ay, (q) => cena.agua[q] > 0, 2)
      p.agua = cheio === 0.5 ? distancias(new Float32Array(N * N)) : cheio ? new Float32Array(N * N).fill(-LONGE) : null
    }
    if (cai && encherMascara(ax, ay, (q) => cena.cai[q] > 0, 1) === 0.5) p.cai = recorte()
    if (cena.conhecido) {
      const cheio = encherMascara(ax, ay, (q) => cena.conhecido[q] > 0, 2)
      p.conhecido = cheio === 0.5 ? recorte() : new Float32Array(N * N).fill(cheio)
    }
    for (const m of mats) {
      const cheio = encherMascara(ax, ay, (q) => cena.mat[q] === m, 2)
      if (cheio === 1) p.mats = [{ m, peso: null }]
      else if (cheio) p.mats.push({ m, peso: recorte() })
    }
    if (temBeira) p.beira = new Uint8Array(N * N)
    alturas(p, vetores)
    return p
  }

  /** A altura em cada ponto, e de que rocha é a face: a do chão alto de onde ela desce. */
  function alturas(p, vetores) {
    const faixas = cena.passagens.filter((f) => Math.max(f.a[0], f.b[0]) > p.x0 - 3 && Math.min(f.a[0], f.b[0]) < p.x0 + PEDACO + 3 && Math.max(f.a[1], f.b[1]) > p.y0 - 3 && Math.min(f.a[1], f.b[1]) < p.y0 + PEDACO + 3)
    for (let j = 0; j < N; j += 1) {
      const y = p.y0 + (j - FOLGA) / RES
      for (let i = 0; i < N; i += 1) {
        const x = p.x0 + (i - FOLGA) / RES
        const q = j * N + i
        let h = p.niveis[0]
        let z = h
        let [ox, oy] = [x, y]
        for (let n = 0; n < p.sdf.length; n += 1) {
          const s = p.sdf[n][q]
          const k = p.niveis[n + 1]
          if (s < 0) {
            h = k
            z = k
            ox = x
            oy = y
            continue
          }
          if (s > 4.3) continue
          const [sx, sy] = [vetores[n][0][q], vetores[n][1][q]]
          const l = Math.sqrt(sx * sx + sy * sy) || 1e-6
          const [bx, by] = [x + (sx / l) * (l + 0.5), y + (sy / l) * (l + 0.5)]
          const beira = p.beira ? cena.beira[naMalha(Math.floor(bx * 2), Math.floor(by * 2))] : 0
          const w = larguraDaFace(k - h, beira)
          if (s >= w) continue
          const zz = h + (k - h) * (1 - perfil(s / w, beira, k - h))
          if (zz <= z) continue
          z = zz
          ox = bx
          oy = by
        }
        const c = naMalha(Math.floor(ox * 2), Math.floor(oy * 2))
        p.rocha[q] = cena.mat[c]
        if (p.beira) p.beira[q] = cena.beira[c]
        for (const f of faixas) {
          const [r, v, l] = naFaixa(f.a, f.b, x, y)
          if (r >= 0 && r <= l && Math.abs(v) <= f.largura / 2) z = mistura(f.za, f.zb, r / l)
        }
        p.z[q] = z
        if (z < p.zmin) p.zmin = z
        if (z > p.zmax) p.zmax = z
      }
    }
  }

  function alturaEm(x, y) {
    const p = pedaco(Math.floor(x / PEDACO), Math.floor(y / PEDACO))
    return p.z[Math.round((y - p.y0) * RES + FOLGA) * N + Math.round((x - p.x0) * RES + FOLGA)]
  }

  /**
   * A sombra: de cada ponto anda na direção do sol; o que passar da linha do sol faz sombra, dura junto do pé e macia
   * longe. `fundo` é o tanto de céu que as paredes em volta tapam.
   */
  function comSombra(ci, cj) {
    const p = pedaco(ci, cj)
    if (p.sombra) return p
    const { dx, dy, comprida } = cena.sol
    const sombra = new Float32Array(N * N)
    const fundo = new Float32Array(N * N)
    let teto = p.zmax
    for (let j = cj - 1; j <= cj + 1; j += 1) for (let i = ci - 1; i <= ci + 1; i += 1) teto = Math.max(teto, pedaco(i, j).zmax)
    // De meio em meio quadrado, com passos curtos: a beira da sombra sai lisa e macia, sem escada.
    for (let j = 0; j < N; j += 2) {
      const y = p.y0 + (j - FOLGA) / RES
      for (let i = 0; i < N; i += 2) {
        const x = p.x0 + (i - FOLGA) / RES
        const q = j * N + i
        const z = p.z[q]
        const ate = Math.min(14, (teto - z) * comprida)
        let f = 0
        for (let s = 0.3; s < ate; s += 0.22) {
          const passa = alturaEm(x - dx * s, y - dy * s) - z - s / comprida
          if (passa <= 0) continue
          const v = passa / (0.25 + s * 0.16)
          if (v > f) f = v
          if (f >= 1) break
        }
        sombra[q] = f > 1 ? 1 : f
        if (teto > z) {
          let tapa = 0
          for (let k = 0; k < 8; k += 1) {
            const [cx, cy] = RODA[k]
            tapa += Math.min(1, Math.max(0, alturaEm(x + cx * 1.4, y + cy * 1.4) - z) / 3) * 0.6 + Math.min(1, Math.max(0, alturaEm(x + cx * 3.6, y + cy * 3.6) - z) / 5) * 0.4
          }
          fundo[q] = tapa / 8
        }
      }
    }
    for (const v of [sombra, fundo]) completar(v)
    p.sombra = sombra
    p.fundo = fundo
    return p
  }
}

const RODA = Array.from({ length: 8 }, (_, k) => [Math.cos((k * Math.PI) / 4), Math.sin((k * Math.PI) / 4)])

/** Enche os pontos ímpares da grade com a média dos vizinhos já feitos. */
function completar(v) {
  for (let j = 0; j < N; j += 2) for (let i = 1; i < N; i += 2) v[j * N + i] = (v[j * N + i - 1] + v[j * N + i + 1]) / 2
  for (let j = 1; j < N; j += 2) for (let i = 0; i < N; i += 1) v[j * N + i] = (v[(j - 1) * N + i] + v[(j + 1) * N + i]) / 2
}

/** Média de 5 pontos numa direção. */
function amaciar(de, para, passo) {
  const outro = passo === 1 ? W : 1
  for (let l = 0; l < W; l += 1) {
    const b = l * outro
    for (let k = 0; k < W; k += 1) {
      const q = b + k * passo
      const [m1, m2] = [b + Math.max(0, k - 1) * passo, b + Math.max(0, k - 2) * passo]
      const [p1, p2] = [b + Math.min(W - 1, k + 1) * passo, b + Math.min(W - 1, k + 2) * passo]
      para[q] = de[q] * 0.28 + (de[m1] + de[p1]) * 0.23 + (de[m2] + de[p2]) * 0.13
    }
  }
}
