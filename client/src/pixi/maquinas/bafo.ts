/**
 * O DESENHO DO BAFO (30/12/2026): a fumaça e o vapor eram um disco com anéis. Aqui cada bafo é um punhado de tufos redondos amontoados, com a
 * beira comida pelo ruído e o claro vindo de cima à esquerda, a luz do mapa. Branco: a cor entra no sprite. Só a conta dos pixels, sem canvas.
 */

/** Quantos bafos diferentes há em cada tom: vizinhos na coluna nunca são o mesmo. */
export const QUANTOS_BAFOS = 4
export const LADO_DO_BAFO = 128
/** Quanto do lado o bafo enche: o resto é a folga em volta da beira que se desfaz. */
export const OCUPA_DO_BAFO = 0.72

/** Quanto a face da sombra guarda do claro: funda na fumaça escura, rasa no vapor claro, que com a funda pareceria sujo. */
export const FUNDO_DO_BAFO = { escuro: 0.4, claro: 0.76 } as const
export type TomDoBafo = keyof typeof FUNDO_DO_BAFO

const TUFOS = 11
/** De onde a luz vem, já com comprimento 1: de cima à esquerda, e de frente. */
const LUZ = [-0.5, -0.6, 0.62] as const
const RELEVO = 1.2
const MIOLO_OPACO = 0.34

const mistura = (a: number, b: number, t: number): number => a + (b - a) * t
const macio = (t: number): number => t * t * (3 - 2 * t)
const degrau = (de: number, ate: number, x: number): number => macio(Math.min(1, Math.max(0, (x - de) / (ate - de))))

/** Um número de 0 a 1 que depende só dos dois inteiros. */
export function sorteado(a: number, b: number): number {
  let h = Math.imul(a | 0, 0x27d4eb2d) ^ Math.imul((b | 0) + 0x165667b1, 0x9e3779b1)
  h = Math.imul(h ^ (h >>> 15), 0x85ebca6b)
  h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35)
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296
}

/** Os cantos do ruído, sorteados uma vez: os bafos saem no meio do jogo, e a conta de cada pixel tem de ser curta. */
const CANTOS = 4096
const cantos = Float32Array.from({ length: CANTOS }, (_, i) => sorteado(i, 7))

function ruido(x: number, y: number, semente: number): number {
  const ix = Math.floor(x)
  const iy = Math.floor(y)
  const fx = macio(x - ix)
  const de = ix * 73 + iy * 1171 + semente
  const emCima = mistura(cantos[de & (CANTOS - 1)], cantos[(de + 73) & (CANTOS - 1)], fx)
  const embaixo = mistura(cantos[(de + 1171) & (CANTOS - 1)], cantos[(de + 1244) & (CANTOS - 1)], fx)
  return mistura(emCima, embaixo, macio(y - iy))
}

const nuvens = (x: number, y: number, semente: number): number => ruido(x, y, semente) * 0.62 + ruido(x * 2.1, y * 2.1, semente + 311) * 0.28 + ruido(x * 4.3, y * 4.3, semente + 677) * 0.1

/** A altura do bafo em cada ponto, de 0 (nada) para cima: o tufo mais alto vence, e entre dois fica o vinco. */
function altura(semente: number): Float32Array {
  const tufos = Array.from({ length: TUFOS }, (_, k) => {
    const longe = k === 0 ? 0 : 0.2 + 0.3 * sorteado(semente, k * 5 + 1)
    const rumo = k * 2.39996 + sorteado(semente, k * 5 + 2) * 1.1
    return { x: Math.cos(rumo) * longe, y: Math.sin(rumo) * longe * 0.86, raio: k === 0 ? 0.46 : 0.2 + 0.17 * sorteado(semente, k * 5 + 3) }
  })
  const mapa = new Float32Array(LADO_DO_BAFO * LADO_DO_BAFO)
  const alcance = 1.35
  for (let py = 0; py < LADO_DO_BAFO; py += 1) {
    for (let px = 0; px < LADO_DO_BAFO; px += 1) {
      const u = ((px + 0.5) / LADO_DO_BAFO) * 2 - 1
      const v = ((py + 0.5) / LADO_DO_BAFO) * 2 - 1
      const x = u + (nuvens(u * 3 + 9, v * 3, semente) - 0.5) * 0.32
      const y = v + (nuvens(u * 3, v * 3 + 9, semente + 131) - 0.5) * 0.32
      let alto = 0
      for (const t of tufos) {
        const longe = ((x - t.x) ** 2 + (y - t.y) ** 2) / (t.raio * alcance) ** 2
        if (longe < 1) alto = Math.max(alto, t.raio * (1 - longe))
      }
      const naBorda = 1 - degrau(0.72, 0.97, Math.hypot(u, v))
      mapa[py * LADO_DO_BAFO + px] = alto * naBorda * (0.82 + 0.36 * nuvens(u * 5, v * 5, semente + 5))
    }
  }
  return mapa
}

const alturas = new Map<number, Float32Array>()

/** Os pixels de um bafo (RGBA, sem multiplicar pelo alfa). Os dois tons são o mesmo bafo, com outra sombra. */
export function pixelsDoBafo(qual: number, tom: TomDoBafo): Uint8ClampedArray<ArrayBuffer> {
  const mapa = alturas.get(qual) ?? altura(101 + qual * 977)
  alturas.set(qual, mapa)
  const em = (x: number, y: number): number => mapa[Math.min(LADO_DO_BAFO - 1, Math.max(0, y)) * LADO_DO_BAFO + Math.min(LADO_DO_BAFO - 1, Math.max(0, x))]
  const pixels = new Uint8ClampedArray(LADO_DO_BAFO * LADO_DO_BAFO * 4)
  const fundo = FUNDO_DO_BAFO[tom]
  const PASSO = 2
  for (let y = 0; y < LADO_DO_BAFO; y += 1) {
    for (let x = 0; x < LADO_DO_BAFO; x += 1) {
      const alto = em(x, y)
      const i = (y * LADO_DO_BAFO + x) * 4
      const inclina = (RELEVO * LADO_DO_BAFO) / (4 * PASSO)
      const nx = (em(x - PASSO, y) - em(x + PASSO, y)) * inclina
      const ny = (em(x, y - PASSO) - em(x, y + PASSO)) * inclina
      const claro = Math.max(0, (nx * LUZ[0] + ny * LUZ[1] + LUZ[2]) / Math.hypot(nx, ny, 1))
      const luz = 255 * mistura(fundo, 1, Math.min(1, claro * 1.12))
      pixels[i] = luz
      pixels[i + 1] = luz
      pixels[i + 2] = luz
      pixels[i + 3] = 255 * degrau(0, MIOLO_OPACO, alto)
    }
  }
  return pixels
}
