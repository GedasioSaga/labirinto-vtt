// As peças da montanha e da caverna, pintadas por relevo como as naves: a altura de cada ponto dá a luz, sempre de cima à
// esquerda, e a borda leva o traço escuro da própria cor. Pinheiro, pedra, ovelha, feno; estalagmite, cristal e cogumelo.
const PX = 40
const PASSO = 0.05
const VOLTA = Math.PI * 2
const comprimento = Math.hypot
const entre = (v, a, b) => Math.min(b, Math.max(a, v))
const suave = (a, b, t) => { const v = entre((t - a) / (b - a), 0, 1); return v * v * (3 - 2 * v) }
const mistura = (a, b, t) => a + (b - a) * t
const vidro = (a, b, t) => a.map((v, k) => mistura(v, b[k], t))
const sorte = (...n) => { let h = 2166136261; for (const v of n) { h = Math.imul(h ^ (v | 0), 16777619); h ^= h >>> 13 } h = Math.imul(h ^ (h >>> 16), 2246822507); return ((h ^ (h >>> 13)) >>> 0) / 4294967296 }
const ruido = (x, y, s) => {
  const [i, j] = [Math.floor(x), Math.floor(y)]
  const [u, v] = [suave(0, 1, x - i), suave(0, 1, y - j)]
  return mistura(mistura(sorte(i, j, s), sorte(i + 1, j, s), u), mistura(sorte(i, j + 1, s), sorte(i + 1, j + 1, s), u), v) - 0.5
}

/**
 * O pinheiro de cima: andares de galhos em ponta, cada um girado contra o de baixo, e a ponta clara no meio. `nevado`: a
 * neve pousa no lado de cima dos galhos.
 */
function pinheiro(s, nevado) {
  const R = 1.5
  const andares = 5
  const tom = [[72, 98, 74], [82, 102, 70], [64, 92, 78], [90, 104, 70]][s % 4]
  return { w: 3.4, h: 3.4, em: (x, y) => {
    let [z, cor, d] = [-1, null, 9]
    for (let k = 0; k < andares; k += 1) {
      const raio = R * (1 - k / (andares + 0.4)) * (1 + (sorte(s, k) - 0.5) * 0.12)
      const [cx, cy] = [(sorte(s, k, 1) - 0.5) * 0.1, (sorte(s, k, 2) - 0.5) * 0.1]
      const [dx, dy] = [x - cx, y - cy]
      const r = comprimento(dx, dy)
      const pontas = 17 - k * 2
      const a = (Math.atan2(dy, dx) / VOLTA) * pontas + sorte(s, k, 3)
      const galho = Math.floor(a)
      const f = Math.abs(a - galho - 0.5) * 2
      // As agulhas serrilham o galho dos dois lados: é o que separa um pinheiro de uma flor.
      const serra = Math.abs(((r * 8.5 + sorte(s, k, galho, 5)) % 1) - 0.5) * 0.16 * f
      const alcance = raio * (0.74 + 0.26 * sorte(s, k, galho, 4)) * (1 - 0.46 * f ** 1.15 - serra)
      if (r > alcance) continue
      const alto = 0.55 + k * 0.42 - (r / raio) * 0.5 - f * 0.12
      if (alto < z) continue
      z = alto
      d = r - alcance
      const agulha = ruido(x * 16, y * 16, s) * 0.18 + ruido(a * 3, r * 9, s + 5) * 0.16
      cor = tom.map((v) => v * (0.8 + k * 0.105 + agulha - f * 0.13))
      if (nevado) {
        const neve = suave(0.02, 0.32, 0.36 - (dx * 0.54 + dy * 0.84) / raio * 0.3 - f * 0.3 + ruido(x * 5, y * 5, s + 9) * 0.7 + k * 0.05 - (r / raio) * 0.1)
        cor = vidro(cor, [226, 233, 238], neve * 0.93)
      }
    }
    return { z, d, cor }
  }, traco: 0.05, relevo: 1.5 }
}

/** A pedra em facetas: planos cortados em volta de um topo, com o contorno irregular. */
function pedra(s, tom) {
  const lados = 6 + (s % 3)
  const planos = Array.from({ length: lados }, (_, k) => { const a = ((k + sorte(s, k, 7) * 0.6) / lados) * VOLTA; return [Math.cos(a), Math.sin(a), 0.62 + sorte(s, k, 8) * 0.36, 0.7 + sorte(s, k, 9) * 1.2] })
  return { w: 2.4, h: 2.4, em: (x, y) => {
    let [z, d] = [0.85 + ruido(x * 3, y * 3, s) * 0.2, -9]
    for (const [co, si, r, ingreme] of planos) {
      const longe = x * co + y * si
      d = Math.max(d, longe - r - ruido(x * 4, y * 4, s) * 0.06)
      z = Math.min(z, (r + 0.05 - longe) * ingreme * 1.6 + 0.12)
    }
    return { z, d, cor: d > 0 ? null : tom.map((v) => v * (1 + ruido(x * 11, y * 11, s) * 0.2 + ruido(x * 2, y * 2, s + 3) * 0.16)) }
  }, traco: 0.06, relevo: 1.05 }
}

function estalagmite(s) {
  const pes = Array.from({ length: 1 + (s % 3) }, (_, k) => (k ? [(sorte(s, k, 1) - 0.5) * 1.3, (sorte(s, k, 2) - 0.5) * 1.3, 0.3 + sorte(s, k, 3) * 0.22] : [0, 0, 0.72 + sorte(s, 3) * 0.2]))
  return { w: 2.6, h: 2.6, em: (x, y) => {
    let [z, d, cor] = [-1, 9, null]
    for (const [cx, cy, raio] of pes) {
      const [dx, dy] = [x - cx, y - cy]
      const r = comprimento(dx, dy) * (1 + 0.1 * Math.sin(Math.atan2(dy, dx) * 5 + s) + ruido(x * 3, y * 3, s) * 0.16)
      if (r > raio) continue
      const t = 1 - r / raio
      const alto = raio * (2.1 * t ** 1.25) + 0.1
      if (alto < z) continue
      z = alto
      d = r - raio
      const anel = 1 + 0.09 * Math.sin(r * 24 + ruido(x * 5, y * 5, s) * 3)
      cor = vidro([112, 104, 100], [176, 166, 154], t ** 0.8).map((v) => v * anel * (1 + ruido(x * 12, y * 12, s) * 0.14))
    }
    return { z, d, cor }
  }, traco: 0.05, relevo: 0.95 }
}

/** Um punhado de prismas deitados para fora: a face da luz clara, a outra funda, o fio branco na quina. */
function cristal(s, [escuro, claro]) {
  const dedos = Array.from({ length: 5 + (s % 3) }, (_, k) => { const a = ((k + sorte(s, k, 1) * 0.7) / (5 + (s % 3))) * VOLTA; return { co: Math.cos(a), si: Math.sin(a), l: 0.6 + sorte(s, k, 2) * 0.62, r: 0.15 + sorte(s, k, 3) * 0.1, k } })
  return { w: 2.8, h: 2.8, em: (x, y) => {
    let [z, d, cor] = [-1, 9, null]
    for (const { co, si, l, r, k } of dedos) {
      const [u, v] = [x * co + y * si, y * co - x * si]
      const ponta = entre((l - u) / 0.3, 0, 1)
      const larga = r * ponta * (1 + 0.25 * entre(u / l, 0, 1))
      const fora = Math.max(-0.14 - u, Math.abs(v) - larga, u - l)
      if (fora > 0) continue
      const alto = 1.4 - u * 0.7 + (1 - Math.abs(v) / (r + 0.01)) * 0.12 + k * 0.01
      if (alto < z) continue
      z = alto
      d = fora
      const sol = -((v > 0 ? -si : si) * 0.54 + (v > 0 ? co : -co) * 0.84)
      const quina = 1 - suave(0.015, 0.05, Math.abs(v))
      cor = vidro(vidro(escuro, claro, 0.45 + sol * 0.42 + u * 0.12), [240, 246, 248], quina * 0.6)
    }
    if (!cor) {
      const r = comprimento(x, y) + ruido(x * 4, y * 4, s) * 0.2
      if (r < 0.62) return { z: 0.2 + (0.62 - r) * 0.5, d: r - 0.62, cor: [96, 90, 92].map((v) => v * (1 + ruido(x * 9, y * 9, s) * 0.25)) }
    }
    return { z, d, cor }
  }, traco: 0.04, relevo: 0.35 }
}

function cogumelo(s, [aba, meio]) {
  const chapeus = Array.from({ length: 3 + (s % 3) }, (_, k) => { const a = k * 2.4 + s; const longe = k ? 0.52 + sorte(s, k, 1) * 0.34 : 0; return [Math.cos(a) * longe, Math.sin(a) * longe, k ? 0.2 + sorte(s, k, 2) * 0.22 : 0.56, k] })
  return { w: 2.6, h: 2.6, em: (x, y) => {
    let [z, d, cor] = [-1, 9, null]
    for (const [cx, cy, raio, k] of chapeus) {
      const r = comprimento(x - cx, y - cy) * (1 + ruido(x * 4, y * 4, s + k) * 0.08)
      if (r > raio) continue
      const t = r / raio
      const alto = raio * 1.5 * Math.sqrt(1 - t * t * 0.92) + (k ? 0 : 0.35)
      if (alto < z) continue
      z = alto
      d = r - raio
      const pinta = Math.max(...[0, 1, 2, 3, 4].map((p) => { const a = p * 1.7 + s + k; const l = raio * (0.3 + sorte(s, k, p) * 0.4); return 1 - suave(raio * 0.09, raio * 0.17, comprimento(x - cx - Math.cos(a) * l, y - cy - Math.sin(a) * l)) }))
      cor = vidro(vidro(meio, aba, suave(0.2, 0.95, t)), [246, 240, 222], pinta * 0.75)
    }
    return { z, d, cor }
  }, traco: 0.045, relevo: 0.6 }
}

const ovelha = { w: 1.5, h: 1.1, em: (x, y) => {
  const lombo = comprimento((x + 0.08) / 0.5, y / 0.31) + ruido(x * 8, y * 8, 5) * 0.2
  const cabeca = comprimento((x - 0.5) / 0.17, y / 0.12)
  if (cabeca < 1) return { z: 0.5 + 0.2 * (1 - cabeca), d: (cabeca - 1) * 0.13, cor: [92, 80, 72] }
  if (lombo < 1) return { z: 0.62 * Math.sqrt(1 - lombo * lombo * 0.95), d: (lombo - 1) * 0.36, cor: [226, 220, 204].map((v) => v * (1 + ruido(x * 12, y * 12, 7) * 0.16)) }
  return { z: -1, d: 9, cor: null }
}, traco: 0.05, relevo: 0.8 }

const feno = { w: 2.6, h: 2.6, em: (x, y) => {
  const r = comprimento(x, y) + ruido(x * 3, y * 3, 2) * 0.1
  if (r > 1.1) return { z: -1, d: 9, cor: null }
  const palha = ruido(Math.atan2(y, x) * 9, r * 2, 3) * 0.34 + ruido(x * 14, y * 14, 4) * 0.18
  return { z: 1.5 * (1 - (r / 1.1) ** 1.7) + 0.1, d: r - 1.1, cor: [204, 176, 108].map((v) => v * (0.94 + palha)) }
}, traco: 0.05, relevo: 0.8 }

const PECAS = {
  ...Object.fromEntries([0, 1, 2, 3].flatMap((s) => [[`pinheiro${s}`, pinheiro(s, false)], [`pinheiro${s}Nevado`, pinheiro(s, true)]])),
  ...Object.fromEntries([0, 1, 2].flatMap((s) => [
    [`pedra${s}`, pedra(s + 2, [150, 146, 136])], [`pedraDaGruta${s}`, pedra(s + 12, [116, 106, 102])], [`estalagmite${s}`, estalagmite(s + 3)],
    [`cristal${s}`, cristal(s + 4, [[[52, 92, 120], [142, 200, 212]], [[82, 70, 126], [182, 168, 218]], [[66, 112, 108], [164, 216, 196]]][s])],
    [`cogumelo${s}`, cogumelo(s + 2, [[[88, 132, 138], [150, 194, 186]], [[150, 98, 92], [214, 168, 140]], [[108, 98, 150], [176, 166, 204]]][s])],
  ])),
  feno,
}

function pintar(nome, { w, h, em, traco, relevo }, quartos = 0) {
  const [W, H] = quartos % 2 ? [h, w] : [w, h]
  const [L, A] = [Math.round(W * PX), Math.round(H * PX)]
  const pixels = Buffer.alloc(L * A * 4)
  const [co, si] = [[1, 0], [0, 1], [-1, 0], [0, -1]][quartos]
  const no = (x, y) => em(x * co + y * si, y * co - x * si)
  for (let j = 0; j < A; j += 1) {
    for (let i = 0; i < L; i += 1) {
      const [x, y] = [(i + 0.5) / PX - W / 2, (j + 0.5) / PX - H / 2]
      const aqui = no(x, y)
      if (!aqui.cor) continue
      const dif = (dx, dy) => { const v = no(x + dx, y + dy); return entre((v.cor ? v.z : 0) - aqui.z, -0.4, 0.4) }
      const luz = 1 + entre((dif(PASSO, 0) * 0.54 + dif(0, PASSO) * 0.84) * 2.6 * relevo, -0.44, 0.38)
      const borda = 1 - 0.42 * entre(1 + aqui.d / traco, 0, 1)
      const o = (j * L + i) * 4
      for (let k = 0; k < 3; k += 1) pixels[o + k] = entre(aqui.cor[k] * luz * borda, 0, 255)
      pixels[o + 3] = Math.round(255 * entre(-aqui.d / 0.03 + 0.4, 0, 1))
    }
  }
  return { nome, x: -L / 2, y: -A / 2, w: L, h: A, pixels }
}

const pintarPecasDoAlto = () => [...Object.entries(PECAS).map(([nome, peca]) => pintar(nome, peca)), ...[0, 1, 2, 3].map((k) => pintar(`ovelha${k * 90}`, ovelha, k))]

module.exports = { pintarPecasDoAlto, oficina: { pintar, pedra, sorte, ruido, suave, mistura, vidro, entre, PX } }
