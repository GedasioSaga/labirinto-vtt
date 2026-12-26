/** OS FUNDOS DE CÉU: as nuvens vistas de cima e as estrelas. A cor escolhida é a do céu. */
import { ALTURA, LARGURA, alfa, bola, carimbar, mancha, manchas, mistura, noTom, passarGrao, porPonto, respiro, rgb, ruidoTorcido, sorteio, suave, type Folha } from './pincel'

const { PI, sin, cos, floor, max, min } = Math

/** Os gomos de algodão: a distância ao ponto sorteado mais perto, numa grade que emenda. 1 no miolo do gomo, 0 na fresta. */
function gomos(semente: number, nx: number, ny: number): (u: number, v: number) => number {
  const r = sorteio(semente)
  const px = Float32Array.from({ length: nx * ny }, () => r())
  const py = Float32Array.from({ length: nx * ny }, () => r())
  return (u, v) => {
    const x = (((u % 1) + 1) % 1) * nx
    const y = (((v % 1) + 1) % 1) * ny
    const xi = floor(x)
    const yi = floor(y)
    let perto = 9
    for (let j = -1; j < 2; j += 1) {
      for (let i = -1; i < 2; i += 1) {
        const n = ((yi + j + ny) % ny) * nx + ((xi + i + nx) % nx)
        const dx = xi + i + (px[n] ?? 0) - x
        const dy = yi + j + (py[n] ?? 0) - y
        perto = min(perto, dx * dx + dy * dy)
      }
    }
    return max(0, 1 - perto)
  }
}

export async function nuvens(f: Folha, cor: string): Promise<void> {
  const manto = ruidoTorcido(901, 5, 4, 0.9)
  const veu = ruidoTorcido(902, 4, 3, 0.8)
  const grandes = gomos(903, 17, 13)
  const miudos = gomos(904, 38, 28)
  const ceu = rgb(cor)
  const ceuClaro = rgb(mistura(noTom(cor, 0.12, -0.08), '#ffffff', 0.2))
  const ceuFundo = rgb(noTom(cor, -0.07))
  const sombra = rgb(noTom(cor, -0.17))
  const luz = rgb(mistura('#ffffff', cor, 0.03))
  const corpo = rgb(mistura(noTom(cor, 0.3, -0.18), '#ffffff', 0.68))
  const barriga = rgb(mistura(noTom(cor, 0.14, -0.2), '#ffffff', 0.3))
  // A altura da nuvem: o manto diz onde há nuvem, os gomos dão o algodão. Abaixo de zero, céu.
  const altura = (u: number, v: number) => (manto(u, v, 4) - 0.56) * 3 + (grandes(u, v) - 0.62) * 0.46 + (miudos(u, v) - 0.6) * 0.2
  const contas: { w: number; h: number; v: Float32Array } = { w: LARGURA * 14, h: ALTURA * 14, v: new Float32Array(LARGURA * 14 * ALTURA * 14) }
  const { w, h, v: mapa } = contas
  for (let j = 0; j < h; j += 1) {
    for (let i = 0; i < w; i += 1) mapa[j * w + i] = altura(i / w, j / h)
    if (j % 4 === 0) await respiro()
  }
  const em = (i: number, j: number) => mapa[(((j % h) + h) % h) * w + (((i % w) + w) % w)] ?? 0
  await porPonto(f, 14, (u, v, sai) => {
    const i = floor(u * w + 0.5)
    const j = floor(v * h + 0.5)
    const a = em(i, j)
    const tapa = suave(-0.06, 0.14, a)
    const distante = suave(0.45, 0.85, veu(u, v, 4))
    // A sombra caída no azul lá embaixo, para baixo e para a direita.
    const caida = suave(-0.05, 0.35, em(i - 22, j - 28)) * 0.62
    // O relevo: o lado da luz sobe, o outro cai na barriga azulada.
    const relevo = (em(i + 2, j + 2) - em(i - 2, j - 3)) * 1.5 + (em(i + 5, j + 6) - em(i - 5, j - 7)) * 0.5
    const clara = suave(-0.75, 0.85, relevo + min(0.35, a * 0.5))
    for (let k = 0; k < 3; k += 1) {
      let c = (ceu[k] ?? 0) + ((ceuFundo[k] ?? 0) - (ceu[k] ?? 0)) * suave(0.55, 0.25, veu(v, u, 2))
      c += ((ceuClaro[k] ?? 0) - c) * distante * 0.7
      c += ((sombra[k] ?? 0) - c) * caida
      const n = clara < 0.5 ? (barriga[k] ?? 0) + ((corpo[k] ?? 0) - (barriga[k] ?? 0)) * clara * 2 : (corpo[k] ?? 0) + ((luz[k] ?? 0) - (corpo[k] ?? 0)) * (clara - 0.5) * 2
      sai[k] = c + (n - c) * tapa
    }
  })
  await respiro()
  passarGrao(f, 'fino', 0.12)
}

export async function estrelas(f: Folha, cor: string): Promise<void> {
  const { x } = f
  const r = sorteio(951)
  const nuvem = ruidoTorcido(952, 4, 3, 0.9)
  const poeira = ruidoTorcido(953, 7, 5, 0.9)
  const fundo = rgb(noTom(cor, -0.05))
  const azul = rgb(noTom(cor, 0.2, 0, 8))
  const roxo = rgb(noTom(cor, 0.16, 0.04, 48))
  const brasa = rgb(mistura(noTom(cor, 0.24, 0, 100), '#c98aa0', 0.4))
  // A nebulosa: duas cores que se cruzam, com poeira escura por cima.
  await porPonto(f, 12, (u, v, sai) => {
    const a = nuvem(u, v, 5)
    const b = nuvem((v + 0.37) % 1, (u + 0.11) % 1, 5)
    const forcaA = suave(0.4, 0.78, a)
    const forcaB = suave(0.46, 0.8, b)
    const quente = suave(0.56, 0.84, a) * suave(0.42, 0.74, b)
    const po = suave(0.52, 0.78, poeira(u, v, 5)) * 0.55
    for (let i = 0; i < 3; i += 1) {
      let c = fundo[i] ?? 0
      c += ((azul[i] ?? 0) - c) * forcaA * 0.8
      c += ((roxo[i] ?? 0) - c) * forcaB * 0.66
      c += ((brasa[i] ?? 0) - c) * quente * 0.6
      sai[i] = c + ((fundo[i] ?? 0) * 0.6 - c) * po
    }
  })
  await respiro()
  manchas(f, 954, 8, [3, 6], 0.7, [noTom(cor, 0.26, 0, 20)], [0.05, 0.13])
  // Pó de estrelas, mais junto onde a nebulosa é clara.
  for (let i = 0; i < 2600; i += 1) {
    const a = r() * LARGURA
    const b = r() * ALTURA
    const perto = nuvem(a / LARGURA, b / ALTURA, 3)
    if (r() > 0.25 + perto * 0.9) continue
    x.fillStyle = `rgba(${r() > 0.7 ? '255,226,196' : r() > 0.5 ? '196,216,255' : '246,248,255'},${0.2 + r() * 0.6})`
    bola(x, a, b, 0.012 + r() * r() * 0.034)
    x.fill()
  }
  await respiro()
  for (let i = 0; i < 64; i += 1) {
    const a = r() * LARGURA
    const b = r() * ALTURA
    const q = 0.045 + r() * r() * 0.075
    const tinta = ['#fff1d6', '#d3e2ff', '#ffffff', '#ffd9b8'][floor(r() * 4)] ?? '#ffffff'
    const pontas = q > 0.075
    carimbar(f, a, b, q * 9, q * 9, (c) => {
      mancha(c, a, b, q * 6, q * 6, tinta, 0.34, 0.12)
      if (pontas) {
        for (const [dx, dy] of [[1, 0], [0, 1]] as const) {
          c.fillStyle = alfa(tinta, 0.6)
          c.beginPath()
          c.moveTo(a - dx * q * 7, b - dy * q * 7)
          c.quadraticCurveTo(a - dy * q * 0.3, b - dx * q * 0.3, a + dx * q * 7, b + dy * q * 7)
          c.quadraticCurveTo(a + dy * q * 0.3, b + dx * q * 0.3, a - dx * q * 7, b - dy * q * 7)
          c.fill()
        }
      }
      bola(c, a, b, q)
      c.fillStyle = '#ffffff'
      c.fill()
    })
  }
  await respiro()
  // Três galáxias pequenas, em espiral deitada.
  for (const [a, b, q, gira, tinta] of [[8.6, 7.4, 1.25, 0.5, '#e7dcff'], [29.8, 19.6, 1.5, -0.35, '#d8e8ff'], [18.2, 25.8, 0.8, 1.1, '#ffe4cc']] as const) {
    x.save()
    x.translate(a, b)
    x.rotate(gira)
    x.scale(1, 0.5)
    mancha(x, 0, 0, q * 1.5, q * 1.5, tinta, 0.26, 0.3)
    for (let k = 0; k < 340; k += 1) {
      const t = r()
      const braco = k % 2 === 0 ? 0 : PI
      const v = braco + t * 5.2 + (r() - 0.5) * 0.7
      const d = q * (0.12 + t * 1.05)
      x.fillStyle = alfa(tinta, (1 - t) * 0.75 + 0.1)
      bola(x, cos(v) * d, sin(v) * d, 0.02 + r() * 0.024)
      x.fill()
    }
    mancha(x, 0, 0, q * 0.42, q * 0.42, '#fffaf0', 0.95, 0.4)
    x.restore()
  }
}
