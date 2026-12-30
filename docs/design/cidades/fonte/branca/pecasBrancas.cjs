// As peças do sul, pintadas por relevo como as da montanha: a trepadeira em flor, a oliveira prateada e o pinheiro de
// copa larga. A altura de cada ponto dá a luz, de cima à esquerda, e a borda leva o tom escuro da própria cor.
const PX = 40
const PASSO = 0.05
const comprimento = Math.hypot
const entre = (v, a, b) => Math.min(b, Math.max(a, v))
const mistura = (a, b, t) => a + (b - a) * t
const sorte = (...n) => { let h = 2166136261; for (const v of n) { h = Math.imul(h ^ (v | 0), 16777619); h ^= h >>> 13 } h = Math.imul(h ^ (h >>> 16), 2246822507); return ((h ^ (h >>> 13)) >>> 0) / 4294967296 }
const macio = (t) => t * t * (3 - 2 * t)
const ruido = (x, y, s) => {
  const [i, j] = [Math.floor(x), Math.floor(y)]
  const [u, v] = [macio(x - i), macio(y - j)]
  return mistura(mistura(sorte(i, j, s), sorte(i + 1, j, s), u), mistura(sorte(i, j + 1, s), sorte(i + 1, j + 1, s), u), v) - 0.5
}

/** Um monte de tufos redondos: o mais alto em cada ponto aparece. `tons`: a cor de cada tufo; `pinta`: a flor por cima. */
function tufos({ s, R, quantos, raio, tons, abre = 1, pinta }) {
  const bolas = Array.from({ length: quantos }, (_, k) => {
    const a = k * 2.4 + sorte(s, k) * 0.7
    const f = Math.sqrt((k + 0.4) / quantos) * (R - raio * 0.7)
    return [Math.cos(a) * f * abre, Math.sin(a) * f, raio * (0.72 + sorte(s, k, 1) * 0.5), 1 - (f / R) * 0.62 + sorte(s, k, 2) * 0.24, tons[Math.floor(sorte(s, k, 3) * tons.length)]]
  })
  const lado = R * 2 + 0.3
  return { w: lado, h: lado, em: (x, y) => {
    let [z, d, cor] = [-1, 9, null]
    for (const [cx, cy, r, alto, tom] of bolas) {
      const f = comprimento(x - cx, y - cy) / r
      const beira = 1 + ruido(x * 7, y * 7, s) * 0.5
      if (f > beira) { d = Math.min(d, (f - beira) * r); continue }
      const h = alto + Math.sqrt(Math.max(0, 1 - f * f)) * r * 0.8
      if (h < z) continue
      ;[z, d, cor] = [h, Math.min(0, (f - beira) * r), tom]
    }
    if (!cor) return { z, d, cor }
    const folha = 1 + ruido(x * 15, y * 15, s + 3) * 0.42 + ruido(x * 4, y * 4, s + 5) * 0.2
    const flor = pinta && pinta(x, y)
    return { z: z + ruido(x * 12, y * 12, s + 4) * 0.16, d, cor: flor || cor.map((v) => v * folha) }
  } }
}

const trepadeira = (s, flores) => tufos({ s, R: 0.95, quantos: 9, raio: 0.4, abre: 1.15, tons: [[96, 122, 74], [82, 110, 68], [110, 130, 82]], pinta: (x, y) => {
  // Cacho por cacho, cada um redondo e fora de esquadro: a flor cobre quase tudo, e a folha aparece nos vãos.
  const cada = 6.4
  const [i, j] = [Math.floor(x * cada), Math.floor(y * cada)]
  let [perto, qual] = [9, 0]
  for (let b = -1; b <= 1; b += 1) for (let a = -1; a <= 1; a += 1) {
    const h = sorte(s, i + a, j + b, 6)
    const d = comprimento(x * cada - i - a - 0.15 - h * 0.7, y * cada - j - b - 0.15 - sorte(s, i + a, j + b, 7) * 0.7)
    if (d < perto) [perto, qual] = [d, h]
  }
  if (perto > 0.56 || qual < 0.16 - ruido(x * 2, y * 2, s) * 0.5) return null
  return flores[Math.floor(qual * 31) % flores.length].map((v) => v * (1.12 - perto * 0.42))
} })

const PECAS = {
  moitaFlor0: trepadeira(3, [[212, 84, 132], [226, 116, 156], [190, 62, 112]]),
  moitaFlor1: trepadeira(8, [[202, 62, 66], [216, 92, 78], [178, 48, 58]]),
  moitaFlor2: trepadeira(13, [[222, 108, 150], [236, 226, 222], [204, 70, 116]]),
  copaOliva0: tufos({ s: 21, R: 1.45, quantos: 15, raio: 0.5, tons: [[128, 142, 110], [142, 152, 122], [112, 128, 98]] }),
  copaOliva1: tufos({ s: 27, R: 1.35, quantos: 13, raio: 0.52, tons: [[136, 146, 112], [122, 138, 108], [150, 158, 130]] }),
  copaManso0: tufos({ s: 33, R: 2.3, quantos: 26, raio: 0.66, tons: [[86, 118, 72], [98, 128, 78], [76, 108, 70]] }),
  copaManso1: tufos({ s: 39, R: 2.2, quantos: 23, raio: 0.7, tons: [[92, 122, 70], [80, 112, 72], [106, 132, 80]] }),
}

function pintar(nome, { w, h, em }) {
  const [L, A] = [Math.round(w * PX), Math.round(h * PX)]
  const pixels = Buffer.alloc(L * A * 4)
  for (let j = 0; j < A; j += 1) {
    for (let i = 0; i < L; i += 1) {
      const [x, y] = [(i + 0.5) / PX - w / 2, (j + 0.5) / PX - h / 2]
      const aqui = em(x, y)
      if (!aqui.cor) continue
      const dif = (dx, dy) => { const v = em(x + dx, y + dy); return entre((v.cor ? v.z : 0) - aqui.z, -0.4, 0.4) }
      const luz = 1 + entre((dif(PASSO, 0) * 0.54 + dif(0, PASSO) * 0.84) * 2.6, -0.4, 0.34)
      const borda = 1 - 0.34 * entre(1 + aqui.d / 0.05, 0, 1)
      const o = (j * L + i) * 4
      for (let k = 0; k < 3; k += 1) pixels[o + k] = entre(aqui.cor[k] * luz * borda, 0, 255)
      pixels[o + 3] = Math.round(255 * entre(-aqui.d / 0.03 + 0.4, 0, 1))
    }
  }
  return { nome, x: -L / 2, y: -A / 2, w: L, h: A, pixels }
}

const pintarPecasBrancas = () => Object.entries(PECAS).map(([nome, peca]) => pintar(nome, peca))

module.exports = { pintarPecasBrancas }
