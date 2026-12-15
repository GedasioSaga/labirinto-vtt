/**
 * O QUE SOBE DO TELHADO do sobrado: a mansarda (o capuz redondo de chumbo, a frente em arco e o vidro azulado) e a
 * chaminé de tijolo. As duas são vistas de frente e um pouco do alto, como a casa.
 */
import { hash } from '../../../ruido'
import { batida, escorrido, FERRUGEM, sujar, tingir as tingirFerro } from '../canhaoColossal'
import { caixa, elipse, poligono, type Forma } from '../formas'
import { ruido } from '../motor'
import { limitar, mancha, pintarPedra, suave } from '../pedraDeMuralha'
import { daPedrada, LUZ_EM_PE, sombraNoTelhado, SOTAO, TIJOLO, VIDRO_AZULADO, type Obra } from './obra'

// ---------- as mansardas ----------

/** Um vão em arco de meia volta: `r` = meia largura, `reto` = a altura até o começo do arco, `pe` = a soleira. */
function vaoEmArco(x: number, pe: number, r: number, reto: number): Forma {
  const nasce = pe - reto
  return {
    b: [x - r, nasce - r, x + r, pe],
    d(px, py) {
      const dx = px - x
      if (py < nasce) return Math.sqrt(dx * dx + (py - nasce) * (py - nasce)) - r
      return Math.max((dx < 0 ? -dx : dx) - r, py - pe)
    },
  }
}

/** Quanto o capuz recua até encontrar o telhado, em vezes a altura da frente dele naquele ponto. */
const RECUA_O_CAPUZ = 0.6
/** Onde a chapa do capuz tem dobra, da frente (0) ao encontro com o telhado (1). */
const DOBRAS_DO_CAPUZ: readonly number[] = [0.36, 0.74]

/** A mansarda de soleira em `pe`: o capuz que entra no telhado, a frente em arco, a janela e o rufo. */
export function mansarda(o: Obra, x: number, pe: number, quebrada: boolean): void {
  const { g, tons } = o
  const r = 0.285 * g
  const reto = 0.27 * g
  const sobe = 1 + RECUA_O_CAPUZ
  const meiaVolta = elipse(x, pe - reto * sobe, r, r * sobe)
  const doCapuz: Forma = {
    b: [x - r, pe - (reto + r) * sobe, x + r, pe],
    d: (px, py) => (py < pe - reto * sobe ? meiaVolta.d(px, py) : Math.max(Math.abs(px - x) - r, py - pe)),
  }
  o.por(doCapuz, (px, py, s) => {
    const u = limitar((px - x) / r, -1, 1)
    const daFrente = reto + r * Math.sqrt(1 - u * u)
    const entra = ((pe - py) / daFrente - 1) / RECUA_O_CAPUZ
    let m = LUZ_EM_PE(u) * 2 - 0.92 + ruido(u * 5 + x, entra * 2.4) * 0.7
    for (const onde of DOBRAS_DO_CAPUZ) {
      const daDobra = entra - onde
      if (daDobra > -0.035 && daDobra < 0.02) m -= 0.75
      else if (daDobra >= 0.02 && daDobra < 0.09) m += 0.4
    }
    pintarPedra(s, tons.chumbo, m)
    if (entra > 0.9) s[3] -= 0.12
  }, { contorno: 0.34, projeta: { dist: 0.2 * g, forca: 0.36, suave: 0.06 * g } })

  // A frente: a moldura em arco, com a quina de fora acesa em cima à esquerda.
  o.por(vaoEmArco(x, pe, r * 0.97, reto), (px, py, s) => {
    const dx = px - x
    const dy = Math.min(0, py - (pe - reto))
    const comprido = Math.sqrt(dx * dx + dy * dy)
    const longe = comprido / r
    const vira = (dx * -0.62 + dy * -0.48) / (comprido + 0.01)
    let m = -0.02 + vira * 0.55 + mancha(px, py, 31) * 0.5
    if (longe > 0.88) m += 0.3 + vira * 0.5
    else if (longe > 0.8) m -= 0.8
    else if (longe < 0.7) m -= 0.3 + vira * 0.5
    pintarPedra(s, tons.chumbo, m)
  }, { contorno: 0.32, projeta: { dist: 0.03 * g, forca: 0.4, suave: 0.02 * g } })
  vidroDaMansarda(o, x, pe - 0.055 * g, 0.172 * g, reto - 0.055 * g, quebrada)

  // O rufo: a chapa que sai debaixo da soleira por cima da ardósia.
  o.por(poligono([[x - r * 1.06, pe - 0.035 * g], [x + r * 1.06, pe - 0.035 * g], [x + r * 1.14, pe + 0.045 * g], [x + r * 0.4, pe + 0.06 * g], [x - r * 0.3, pe + 0.05 * g], [x - r * 1.14, pe + 0.055 * g]]), (px, py, s) => {
    pintarPedra(s, tons.chumbo, (py < pe - 0.008 * g ? 0.75 : py < pe + 0.012 * g ? -0.5 : -0.1) - 0.3 * ((px - x) / r) + ruido(px * 0.14, py * 0.1) * 0.8)
  }, { contorno: 0.3, projeta: { dist: 0.035 * g, forca: 0.35, suave: 0.02 * g } })
}

/** O vidro da mansarda: o céu que ele devolve, o caixilho em cruz e, na quebrada, o vidro que caiu. */
function vidroDaMansarda(o: Obra, x: number, pe: number, r: number, reto: number, quebrada: boolean): void {
  const { g, tons, sal } = o
  const fio = 0.0135 * g
  const desloca = (hash(Math.round(x), 1, sal + 81) - 0.5) * 0.5
  o.por(vaoEmArco(x, pe, r, reto), (px, py, s) => {
    const dx = px - x
    const dy = py - (pe - reto)
    if (Math.abs(dx) < fio || Math.abs(dy - 0.01 * g) < fio || Math.abs(dy - reto * 0.56) < fio * 0.6) {
      pintarPedra(s, tons.chumbo, dx < -fio * 0.2 || dy < 0 ? 0.35 : 0)
      return
    }
    // O céu em duas faixas atravessadas, cada mansarda com as suas.
    const faixa = (dx - dy * 0.55) / r + desloca
    const m = -0.35 - 0.5 * (dy / (r + reto)) + (faixa > -0.1 && faixa < 0.42 ? 0.75 : faixa > 0.58 && faixa < 0.72 ? 0.5 : 0) + ruido(px * 0.09, py * 0.07) * 0.5
    pintarPedra(s, VIDRO_AZULADO, m)
    if (quebrada) {
      const falta = daPedrada(dx - 0.36 * r, dy - 0.1 * r, 0.86 * r, 5)
      if (falta < 0) pintarPedra(s, SOTAO, -1)
      else if (falta < 0.02 * g) s[3] += 0.2
    }
    // A sombra da moldura, de cima e da esquerda.
    const daMoldura = Math.min(dx + r, dy < 0 ? (r - Math.sqrt(dx * dx + dy * dy)) * 1.2 : 99)
    if (daMoldura < 0.05 * g) s[3] -= 0.2 * (1 - daMoldura / (0.05 * g))
  }, { contorno: 0.36 })
}

// ---------- a chaminé ----------

/** Os tijolos em fiadas, cada um no seu tom, com a massa entre eles. Devolve a luz a somar. */
function pintarTijolo(s: Float32Array, x: number, y: number, g: number, m: number): number {
  const alto = y / (0.083 * g)
  const fiada = Math.floor(alto)
  const naFiada = alto - fiada
  const t = x / (0.175 * g) + (fiada & 1) * 0.5 + 0.12 * hash(fiada, 2, 731)
  const tijolo = Math.floor(t)
  pintarPedra(s, TIJOLO, m + (hash(tijolo, fiada, 732) - 0.5) * 1.1 + ruido(x * 0.3, y * 0.3) * 0.5)
  return naFiada < 0.2 || t - tijolo < 0.09 ? -0.13 : naFiada < 0.38 ? 0.05 : 0
}

/** A chaminé de tijolo, com a cinta de ferro, a coroa de pedra e dois potes. */
export function chamine(o: Obra): void {
  const { g, tons } = o
  const [x, pe] = o.noTelhado(1.05 + (o.sal === 0 ? 0 : (hash(o.sal, 3, 741) - 0.5) * 0.3), 0.4)
  const meia = 0.225 * g
  const topo = pe - 0.98 * g
  const longe = 0.46 * g
  sombraNoTelhado(o, poligono([[x - meia * 0.4, pe], [x + meia, pe - 0.72 * g], [x + meia + longe, pe - 0.34 * g], [x + meia + longe, pe + 0.16 * g], [x + meia * 0.9, pe + 0.16 * g]]))
  o.por(caixa(x - meia, topo, x + meia, pe, 0.6), (px, py, s, p) => {
    const u = (px - x) / meia
    const desce = (py - topo) / (pe - topo)
    // A fuligem que escorreu da coroa, e o lado direito na sombra.
    let luz = pintarTijolo(s, px, py, g, 0.42 - 0.85 * u - 0.9 * suave(0.5, 0.02, desce + ruido(px * 0.14, 3) * 0.5))
    if (u < -0.86) luz += 0.2
    else if (u > 0.8) luz -= 0.16
    const daCinta = (desce - 0.5) * (pe - topo)
    if (daCinta > -0.034 * g && daCinta < 0.034 * g) {
      tingirFerro(s, tons.ferro, LUZ_EM_PE(u * 0.8 - 0.1) * 0.5 + (daCinta < -0.014 * g ? 0.16 : 0) + batida(px, py, p) * 0.6)
      sujar(s, FERRUGEM, 0.24)
      return
    }
    if (daCinta >= 0.034 * g && daCinta < 0.08 * g) luz -= 0.2
    s[3] += luz
    if (daCinta > 0) sujar(s, FERRUGEM, 0.46 * escorrido(px * 1.4, py, 0.6 - daCinta / (0.6 * g), p))
  }, { contorno: 0.34 })
  // O rufo do pé, a chapa dobrada por cima da ardósia.
  o.por(poligono([[x - meia - 0.03 * g, pe - 0.075 * g], [x + meia + 0.03 * g, pe - 0.075 * g], [x + meia + 0.05 * g, pe + 0.05 * g], [x - meia - 0.05 * g, pe + 0.06 * g]]), (px, py, s) => {
    pintarPedra(s, tons.chumbo, (py < pe - 0.05 * g ? 0.6 : 0) - 0.5 * ((px - x) / meia) - 0.35 + ruido(px * 0.16, py * 0.2) * 0.8)
  }, { contorno: 0.32, projeta: { dist: 0.03 * g, forca: 0.35, suave: 0.02 * g } })
  // A coroa, da pedra do telhado: a face da frente e o tampo, que se vê porque se olha de cima.
  const fora = meia + 0.05 * g
  o.por(caixa(x - fora, topo - 0.1 * g, x + fora, topo + 0.04 * g, 0.8), (px, py, s) => {
    pintarPedra(s, tons.chumbo, -0.35 - 0.6 * ((px - x) / fora) + mancha(px, py, 33) * 0.9)
    s[3] += py > topo + 0.012 * g ? -0.2 : 0
  }, { contorno: 0.32, bisel: 0.5, projeta: { dist: 0.06 * g, forca: 0.42, suave: 0.03 * g } })
  o.por(caixa(x - fora, topo - 0.27 * g, x + fora, topo - 0.1 * g, 0.8), (px, py, s) => {
    pintarPedra(s, tons.chumbo, 0.2 - 0.5 * ((px - x) / fora) + mancha(px, py, 34) * 0.8)
    // A fuligem em volta dos potes.
    s[3] += (py > topo - 0.122 * g ? 0.12 : 0) - 0.24 * suave(0.17 * g, 0.02 * g, Math.abs(py - topo + 0.19 * g) + Math.abs(px - x) * 0.2)
  }, { contorno: 0.28, bisel: 0.6 })
  pote(o, x - meia * 0.48, topo - 0.165 * g, 0.072 * g, 0.19 * g)
  pote(o, x + meia * 0.5, topo - 0.165 * g, 0.066 * g, 0.12 * g)
}

/** Um pote de barro em cima da chaminé, com a boca cheia de fuligem. `pe` = onde ele assenta. */
function pote(o: Obra, x: number, pe: number, r: number, alto: number): void {
  const { g } = o
  const topo = pe - alto
  const volta = (q: number): number => 0.4 * r * Math.sqrt(Math.max(0, 1 - q * q))
  o.por({ b: [x - r, topo, x + r, pe + r * 0.4], d: (px, py) => Math.max(Math.abs(px - x) - r, topo - py, py - pe - volta((px - x) / r)) }, (px, py, s) => {
    const q = (px - x) / r
    const desce = (py - volta(q) - topo) / alto
    pintarPedra(s, TIJOLO, LUZ_EM_PE(q) * 1.9 - 0.75 - 0.7 * suave(0.5, 0.1, desce) + ruido(px * 0.3, py * 0.2) * 0.5)
  }, { contorno: 0.3, projeta: { dist: 0.05 * g, forca: 0.36, suave: 0.03 * g } })
  o.por(elipse(x, topo, r * 1.14, r * 0.5), (px, py, s) => {
    const ex = (px - x) / (r * 1.14)
    const ey = (py - topo) / (r * 0.5)
    if (ex * ex + ey * ey < 0.44) {
      pintarPedra(s, TIJOLO, -1)
      s[3] -= 0.4
    } else pintarPedra(s, TIJOLO, 0.75 - 0.55 * ex + (ey < 0 ? -0.2 : 0.1))
  }, { contorno: 0.22 })
}
