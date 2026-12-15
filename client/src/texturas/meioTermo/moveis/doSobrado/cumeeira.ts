/**
 * A CUMEEIRA do sobrado: as capas de chumbo dos espigões (a silhueta clara da casa), o gradil de ferro em cima dela e o
 * remate de cada ponta.
 */
import { hash } from '../../../ruido'
import { batida, FERRUGEM, sujar, tingir as tingirFerro } from '../canhaoColossal'
import { cadeia, capsula, elipse, poligono, uniao, type Forma, type Ponto } from '../formas'
import { ruido } from '../motor'
import { limitar, pintarPedra } from '../pedraDeMuralha'
import { LUZ_EM_PE, type Obra } from './obra'

/** A luz que vem de cima à esquerda, na tela. */
const DA_LUZ: Ponto = [-0.62, -0.48]

/** A capa de chumbo de um espigão: o rolo, aceso do lado da luz, com as emendas e os amassados. `luz` = o tom dela. */
function capa(o: Obra, pontos: readonly Ponto[], raio: number, luz: number): void {
  const { g, tons } = o
  const de = pontos[0]
  const ate = pontos[pontos.length - 1]
  const comprido = Math.hypot(ate[0] - de[0], ate[1] - de[1])
  const [ux, uy] = [(ate[0] - de[0]) / comprido, (ate[1] - de[1]) / comprido]
  // A normal do lado da luz.
  const vira = uy * DA_LUZ[0] - ux * DA_LUZ[1] > 0 ? 1 : -1
  const [nx, ny] = [uy * vira, -ux * vira]
  const emenda = 0.58 * g
  o.por(cadeia(pontos, raio), (x, y, s) => {
    const aoLongo = (x - de[0]) * ux + (y - de[1]) * uy
    const q = ((x - de[0]) * nx + (y - de[1]) * ny) / raio
    const j = aoLongo / emenda + 0.3
    const naEmenda = (j - Math.floor(j)) * emenda
    let m = luz + q * 0.75 + ruido(aoLongo * 0.09 + de[0], q + de[1]) * 0.9
    if (naEmenda < 0.016 * g) m -= 0.9
    else if (naEmenda < 0.04 * g) m += 0.35
    pintarPedra(s, tons.chumbo, m)
  }, { contorno: 0.32, projeta: { dist: 0.05 * g, forca: 0.3, suave: 0.03 * g } })
}

/** De onde até onde vai o gradil, em fração da cumeeira, e quantas lanças dele o tempo levou (0 a 1). */
export interface JeitoDoGradil {
  readonly ate: number
  readonly quebrado: number
}

/** O gradil: um arco por vão e uma lança em cada encontro, com as que entortaram e as que quebraram. */
function gradil(o: Obra, jeito: JeitoDoGradil): void {
  const { ca, cb, cume, g, tons, sal } = o
  const de = ca + 0.12 * g
  const ate = ca + (cb - 0.12 * g - ca) * jeito.ate
  const vaos = Math.max(3, Math.round((ate - de) / (0.2 * g)))
  const passo = (ate - de) / vaos
  const alto = 0.165 * g
  const fio = 0.0135 * g
  const folga = 0.03 * g
  const base = cume - 0.02 * g
  const forma: Forma = {
    b: [de - folga, base - alto - 0.05 * g, ate + folga, base + o.cedeu((ca + cb) / 2) + 1],
    d(x, y) {
      const i = Math.round((x - de) / passo)
      const sobe = base + o.cedeu(x) - y
      const sorte = hash(i, 7, sal + 71)
      const torta = sorte > 0.86 ? 0.34 : sorte < 0.1 ? -0.2 : 0
      const dela = sorte > 0.3 && sorte < 0.3 + jeito.quebrado ? alto * 0.42 : alto
      const u = x - de - i * passo - torta * sobe
      const ax = u < 0 ? -u : u
      const haste = Math.max(ax - fio, sobe - dela, -sobe)
      const lanca = dela < alto ? 9 : (ax * 1.5 + Math.abs(sobe - dela)) * 0.62 - 0.042 * g
      const w = x - de - (Math.floor((x - de) / passo) + 0.5) * passo
      const arco = sobe < 0 ? 9 : Math.abs(Math.sqrt(w * w + sobe * sobe * 1.3) - passo * 0.47) - fio
      const trilho = Math.abs(sobe - 0.02 * g) - fio
      return Math.max(Math.min(haste, lanca, arco, trilho), de - folga - x, x - ate - folga)
    },
  }
  o.por(forma, (x, y, s, p) => {
    tingirFerro(s, tons.ferro, 0.36 + batida(x, y, p) + 0.24 * limitar((base - y) / alto, 0, 1) - 0.16 * ((x - de) / (ate - de)))
    sujar(s, FERRUGEM, 0.24 + ruido(x * 0.12, y * 0.1) * 0.6)
  }, { contorno: 0.22 })
}

/** O remate de uma ponta da cumeeira: o pé de chumbo e a agulha de ferro com dois nós. `torto` = quanto ela pende. */
function remate(o: Obra, x: number, alto: number, torto: number): void {
  const { cume, g, tons } = o
  const pe = cume + 0.045 * g
  const h = alto * g
  const no = (sobe: number, r: number): Forma => elipse(x + torto * sobe * g, pe - sobe * g, r * g, r * 0.86 * g)
  o.por(uniao(capsula(x, pe - 0.06 * g, x + torto * h, pe - h, 0.0135 * g), uniao(no(0.165, 0.042), no(0.262, 0.024))), (px, py, s, p) => {
    const sobe = (pe - py) / g
    const meia = sobe < 0.22 ? 0.042 * g : sobe < 0.3 ? 0.024 * g : 0.014 * g
    tingirFerro(s, tons.ferro, 0.08 + LUZ_EM_PE((px - x - torto * sobe * g) / meia) * 0.8 + batida(px, py, p) * 0.4)
    sujar(s, FERRUGEM, 0.2)
  }, { contorno: 0.3 })
  o.por(poligono([[x - 0.092 * g, pe], [x - 0.07 * g, pe - 0.05 * g], [x - 0.026 * g, pe - 0.135 * g], [x + 0.026 * g, pe - 0.135 * g], [x + 0.07 * g, pe - 0.05 * g], [x + 0.092 * g, pe]]), (px, py, s) => {
    const meia = (0.026 + 0.066 * limitar((py - pe + 0.135 * g) / (0.135 * g), 0, 1)) * g
    pintarPedra(s, tons.chumbo, LUZ_EM_PE((px - x) / meia) * 2 - 0.95 + (py > pe - 0.03 * g ? -0.3 : 0))
  }, { contorno: 0.32, projeta: { dist: 0.04 * g, forca: 0.32, suave: 0.03 * g } })
}

/** Os espigões, a cumeeira e o ferro em cima dela. `comRemateDireito` = falso quando alguma coisa tomou o lugar dele. */
export function cumeeira(o: Obra, jeito: JeitoDoGradil, comRemateDireito: boolean): void {
  const { x0, x1, ca, cb, cume, ombro, beiral, g } = o
  const raio = 0.042 * g
  gradil(o, jeito)
  // As beiras das águas dos lados, que são a silhueta da casa.
  const [xa, xb] = [x0 + raio * 0.6, x1 - raio * 0.6]
  capa(o, [[xa, ombro], [xa, beiral - raio]], raio * 0.72, 0.25)
  capa(o, [[xb, ombro], [xb, beiral - raio]], raio * 0.72, -0.75)
  capa(o, [[xa, ombro], [ca, cume]], raio * 0.8, 0.4)
  capa(o, [[xb, ombro], [cb, cume]], raio * 0.8, -0.25)
  capa(o, [[cb, cume], [x1 - raio, beiral - raio]], raio, -0.3)
  capa(o, [[ca, cume], [x0 + raio, beiral - raio]], raio, 0.35)
  capa(o, [0, 0.2, 0.4, 0.6, 0.8, 1].map((t): Ponto => [ca + (cb - ca) * t, cume + o.cedeu(ca + (cb - ca) * t)]), raio * 1.1, 0.25)
  remate(o, ca, 0.4, -0.02)
  if (comRemateDireito) remate(o, cb, 0.36, 0.09)
}
