/**
 * AS FORMAS EM LEQUE: tudo sobe para um ponto só no meio. Pirâmide (um triângulo por parede), octogonal (oito faces dentro da
 * sala quadrada, com um telhadinho baixo em cada canto) e o cone da torre (sem emenda, a luz roda com ele). Puro.
 */
import type { GeometriaDasAguas } from '../../../lib/telhado/aguas'
import { apertoDasFiadas, forcaDaEmenda, tanDe, type AmostraDoTelhado, type MotorDaForma } from '../amostra'
import type { PlantaDoTelhado } from '../planta'

/** Um plano que sobe da borda para o meio: a normal de dentro, a distância até ela na origem, e a do meio até a borda. */
interface Plano {
  readonly nx: number
  readonly ny: number
  readonly o: number
  readonly doMeio: number
}

const ALTURA_DO_DEGRAU_PX = 9
/** A quina cortada do octógono: com isto, na sala quadrada, os oito lados saem iguais. */
const CORTE_DA_QUINA = 2 - Math.SQRT2
/** Largura média de uma peça na beira do cone, em px do mapa. */
const PECA_DO_CONE_PX = 13

/** O centro de área: na sala sem reentrância ele fica sempre dentro. */
function centroDeArea(geo: GeometriaDasAguas): { x: number; y: number } {
  let area = 0
  let x = 0
  let y = 0
  for (let i = 0; i < geo.n; i += 1) {
    const j = (i + 1) % geo.n
    const c = geo.ax[i] * geo.ay[j] - geo.ax[j] * geo.ay[i]
    area += c
    x += (geo.ax[i] + geo.ax[j]) * c
    y += (geo.ay[i] + geo.ay[j]) * c
  }
  return { x: x / (3 * area), y: y / (3 * area) }
}

/** A face é a do plano mais baixo ali; a emenda, onde o segundo mais baixo empata com ele. */
function noLeque(planos: readonly Plano[], alto: number, base: number, beiral: number): (x: number, y: number, saida: AmostraDoTelhado) => void {
  const tans = planos.map((p) => alto / p.doMeio)
  const apertos = tans.map(apertoDasFiadas)
  const alturas = new Float64Array(planos.length)
  return (x, y, saida) => {
    let dona = 0
    for (let i = 0; i < planos.length; i += 1) {
      alturas[i] = (x * planos[i].nx + y * planos[i].ny - planos[i].o) * tans[i]
      if (alturas[i] < alturas[dona]) dona = i
    }
    const p = planos[dona]
    saida.face = dona
    saida.dx = -p.nx
    saida.dy = -p.ny
    saida.tan = tans[dona]
    saida.z = Math.max(0, base + alturas[dona])
    saida.v = (alturas[dona] / tans[dona] + beiral) * apertos[dona]
    saida.emenda = 'espigao'
    for (let i = 0; i < planos.length; i += 1) {
      if (i === dona) continue
      const gx = p.nx * tans[dona] - planos[i].nx * tans[i]
      const gy = p.ny * tans[dona] - planos[i].ny * tans[i]
      const k = Math.sqrt(gx * gx + gy * gy)
      const ate = k < 1e-9 ? Infinity : (alturas[i] - alturas[dona]) / k
      if (ate >= saida.ate) continue
      saida.ate = ate
      saida.forca = forcaDaEmenda(p.nx, p.ny, planos[i].nx, planos[i].ny)
      const troca = dona < i ? 1 : -1
      saida.aoLongo = (troca * (y * gx - x * gy)) / k
    }
  }
}

export function piramide(geo: GeometriaDasAguas, graus: number, beiral: number): MotorDaForma {
  const { x: cx, y: cy } = centroDeArea(geo)
  const planos: Plano[] = Array.from({ length: geo.n }, (_, i) => {
    const o = geo.ax[i] * geo.nx[i] + geo.ay[i] * geo.ny[i]
    return { nx: geo.nx[i], ny: geo.ny[i], o, doMeio: Math.max(1, cx * geo.nx[i] + cy * geo.ny[i] - o) }
  })
  const menor = Math.min(...planos.map((p) => p.doMeio))
  const alto = tanDe(graus) * menor
  const leque = noLeque(planos, alto, (beiral * alto) / menor, beiral)
  return (x, y, _dist, saida) => {
    leque(x, y, saida)
    return true
  }
}

/** O octógono dentro da sala de quatro cantos. A sala que já tem oito lados usa a pirâmide nas próprias paredes. */
export function octogonal(geo: GeometriaDasAguas, planta: PlantaDoTelhado, graus: number, beiral: number): MotorDaForma {
  if (planta.tipo !== 'retangulo') return piramide(geo, graus, beiral)
  const { cos, sen, caixa } = planta
  const mx = (caixa.x0 + caixa.x1) / 2
  const my = (caixa.y0 + caixa.y1) / 2
  const hx = (caixa.x1 - caixa.x0) / 2
  const hy = (caixa.y1 - caixa.y0) / 2
  const corte = CORTE_DA_QUINA * Math.min(hx, hy)
  const daQuina = (hx + hy - corte) / Math.SQRT2
  const cx = mx * cos - my * sen
  const cy = mx * sen + my * cos
  const noMapa = (nx: number, ny: number, doMeio: number): Plano => {
    const n = { nx: nx * cos - ny * sen, ny: nx * sen + ny * cos }
    return { ...n, o: cx * n.nx + cy * n.ny - doMeio, doMeio }
  }
  const r = Math.SQRT1_2
  const planos = [noMapa(0, 1, hy), noMapa(-r, r, daQuina), noMapa(-1, 0, hx), noMapa(-r, -r, daQuina), noMapa(0, -1, hy), noMapa(r, -r, daQuina), noMapa(1, 0, hx), noMapa(r, r, daQuina)]
  const menor = Math.min(hx, hy, daQuina)
  const tan = tanDe(graus)
  const alto = tan * menor
  const leque = noLeque(planos, alto, ALTURA_DO_DEGRAU_PX + (beiral * alto) / menor, beiral)
  const baixo = tan * 0.35
  const aperto = apertoDasFiadas(baixo)
  return (x, y, _dist, saida) => {
    const lx = x * cos + y * sen - mx
    const ly = y * cos - x * sen - my
    const daPonta = (hx - Math.abs(lx) + hy - Math.abs(ly)) / Math.SQRT2
    const ateODegrau = daPonta - corte / Math.SQRT2
    if (ateODegrau >= 0) leque(x, y, saida)
    else {
      const sx = lx < 0 ? -r : r
      const sy = ly < 0 ? -r : r
      saida.face = 8 + (lx < 0 ? 1 : 0) + (ly < 0 ? 2 : 0)
      saida.dx = sx * cos - sy * sen
      saida.dy = sx * sen + sy * cos
      saida.tan = baixo
      saida.z = Math.max(0, (daPonta + beiral * Math.SQRT2) * baixo)
      saida.v = (daPonta + beiral * Math.SQRT2) * aperto
    }
    if (Math.abs(ateODegrau) < saida.ate) {
      saida.emenda = 'degrau'
      saida.ate = Math.abs(ateODegrau)
      saida.acima = ateODegrau >= 0
      saida.forca = 1
      saida.aoLongo = lx
    }
    return true
  }
}

/** O cone: a luz roda com ele, e as peças diminuem de número a cada metade do caminho até a ponta, como numa torre de verdade. */
export function cone(planta: PlantaDoTelhado, graus: number, beiral: number, alcance: number): MotorDaForma {
  const { cx, cy, raio } = planta
  const tan = tanDe(graus)
  const aperto = apertoDasFiadas(tan)
  // O polígono da sala redonda varia um pouco de raio: a altura conta da ponta mais longe.
  const maior = raio * 1.06 + alcance
  const pecas = (2 * Math.PI * raio) / PECA_DO_CONE_PX
  return (x, y, _dist, saida) => {
    const px = x - cx
    const py = y - cy
    const r = Math.max(0.01, Math.sqrt(px * px + py * py))
    saida.face = 0
    saida.dx = px / r
    saida.dy = py / r
    saida.tan = tan
    saida.z = Math.max(0, maior - r) * tan
    saida.v = Math.max(0, raio + beiral - r) * aperto
    const metades = Math.min(5, Math.max(0, Math.floor(Math.log2(raio / r))))
    const nesteAnel = 2 * Math.max(3, Math.round(pecas / 2 ** (metades + 1)))
    saida.u = (Math.atan2(py, px) / (2 * Math.PI)) * nesteAnel * PECA_DO_CONE_PX
    saida.emenda = 'cumeeira'
    saida.ate = Math.max(0, r - 1.5)
    saida.forca = 1
    saida.aoLongo = 0
    return true
  }
}
