/** O MUSEU (31/12/2026): o esqueleto gigante no estrado e a vitrine. Tudo visto de cima. */
import type { Rgb } from '../../../../ruido'
import type { Obra } from '../../apoioDaLoja'
import { sorte } from '../../basesNoCeu/apoio'
import { mais, rgbDe, type Cor } from '../../dirigiveis/apoio'
import { barra, cadeia, caixa, elipse, elipseGirada, menos, poligono, uniao, type Ponto } from '../../formas'
import { juntos, naCupula, naMedida, porRachadura, porSombraEmCima, type VersaoDaMaquina, type VersoesDaMaquina } from '../../vapor/apoio'
import { CREME, emTabuas, MADEIRA_ESCURA, OURO } from '../apoio'
import { BRANCO, manchado, NOITE, porReflexo, TINTA_ESCURA } from './apoio'

// ---------- o esqueleto ----------

const ESQUELETO = naMedida(8, 4)
type JeitoDoEsqueleto = 'pescoco' | 'chifres' | 'desmontado'
const COBRE_DA_HASTE: Rgb = [0x5a, 0x4a, 0x40]

/** Um osso comprido: a haste e as duas cabeças. */
function porOsso(o: Obra, [ax, ay]: Ponto, [bx, by]: Ponto, r: number, z: number, cor: Cor, n: number, camada: number): void {
  const ponta = (x: number, y: number) => elipse(x, y, r * 1.5, r * 1.5)
  o.bloco(uniao(barra(ax, ay, bx, by, r * 1.7), uniao(ponta(ax, ay), ponta(bx, by))), z, z + r * 1.4, cor, n, { camada, bisel: r * 0.8, contorno: 0.54 })
}

/** A espinha pela fila de pontos, com uma vértebra a cada tanto: a do meio do corpo é a maior. */
function porEspinha(o: Obra, pontos: readonly Ponto[], larguraEm: (t: number) => number, z: number, cor: Cor, n: number): void {
  const somas = pontos.reduce<number[]>((s, p, i) => [...s, i === 0 ? 0 : s[i - 1] + Math.hypot(p[0] - pontos[i - 1][0], p[1] - pontos[i - 1][1])], [])
  const total = somas[somas.length - 1]
  o.bloco(cadeia(pontos, 3), z - 6, z - 3, COBRE_DA_HASTE, n, { camada: 4, bisel: 1.6, contorno: 0.5 })
  let andado = 0
  for (let k = 0; andado < total; k += 1) {
    let i = 1
    while (somas[i] < andado) i += 1
    const f = (andado - somas[i - 1]) / (somas[i] - somas[i - 1])
    const [a, b] = [pontos[i - 1], pontos[i]]
    const meia = larguraEm(andado / total)
    const q = o.em(a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f, Math.atan2(b[1] - a[1], b[0] - a[0]))
    q.bloco(uniao(elipse(0, 0, 3.6 + meia * 0.14, 3 + meia * 0.36), elipse(0, 0, 2.2, meia)), z, z + 5 + meia * 0.2, cor, n + 1 + k, { camada: 5, bisel: 2, contorno: 0.54 })
    andado += 7.4 + meia * 0.22
  }
}

/** As costelas: um par a cada passo, curvas para trás, mais compridas no meio. */
function porCostelas(o: Obra, de: number, ate: number, quantas: number, comprida: number, z: number, cor: Cor, n: number): void {
  for (let i = 0; i < quantas; i += 1) {
    const t = (i + 0.5) / quantas
    const x = de + (ate - de) * t
    const l = comprida * (0.52 + 0.48 * Math.sin(t * Math.PI))
    for (const lado of [-1, 1]) {
      const curva: Ponto[] = [[x, lado * 5], [x - 4, lado * l * 0.5], [x - 12, lado * l * 0.84], [x - 24, lado * l]]
      o.chapa(cadeia(curva.map(([px, py]): Ponto => [px + 5, py + 8]), 3), 9, NOITE, n + i * 4 + lado + 1, { camada: 3, alfa: 0.26, contorno: 0, bisel: 0, suave: 2 })
      o.bloco(cadeia(curva, 3), z - 8, z - 3, cor, n + 200 + i * 2 + (lado > 0 ? 1 : 0), { camada: 4, bisel: 1.8, contorno: 0.54 })
    }
  }
}

function porCordao(o: Obra, cor: Cor, n: number): void {
  const [x, y] = [206, 96]
  const postes: readonly Ponto[] = [[-x, -y], [-x / 3, -y], [x / 3, -y], [x, -y], [x, 0], [x, y], [x / 3, y], [-x / 3, y], [-x, y], [-x, 0]]
  for (const [i, [ax, ay]] of postes.entries()) {
    const [bx, by] = postes[(i + 1) % postes.length]
    if (i !== 6) o.bloco(cadeia(Array.from({ length: 7 }, (_, k): Ponto => { const t = k / 6; const b = Math.sin(t * Math.PI) * 6; return [ax + (bx - ax) * t + (ay === by ? 0 : Math.sign(ax) * -b), ay + (by - ay) * t + (ay === by ? b * -Math.sign(ay) : 0)] }), 2.3), 22, 26, cor, n + i * 3, { camada: 6, bisel: 1.6, contorno: 0.52 })
  }
  for (const [i, [px, py]] of postes.entries()) {
    o.bloco(elipse(px, py, 7, 7), 8, 12, mais(OURO, MADEIRA_ESCURA, 0.3), n + 40 + i * 2, { camada: 6, bisel: 1.8, contorno: 0.54, metal: 0.3 })
    o.bloco(elipse(px, py, 4.2, 4.2), 12, 30, OURO, n + 41 + i * 2, { camada: 6, bisel: 2.4, contorno: 0.52, metal: 0.38 })
  }
}

function esqueleto(jeito: JeitoDoEsqueleto): VersaoDaMaquina {
  return ESQUELETO.versao((o, a, b, { m }) => {
    const osso = m.estrutura
    o.sombra(caixa(-a + 4, -b + 4, a - 4, b - 4, 14), 9)
    o.bloco(caixa(-a + 4, -b + 4, a - 4, b - 4, 14), 0, 8, mais(m.pano, MADEIRA_ESCURA, 0.3), 2, { camada: 1, bisel: 3, contorno: 0.56, pincel: emTabuas(16, 5) })
    o.chapa(caixa(-a + 26, -b + 26, a - 26, b - 26, 8), 8.4, [0xc4, 0xac, 0x7e], 3, { camada: 1, contorno: 0.44, pincel: juntos(manchado(0.2, 50, 9), manchado(0.1, 14, 10)) })
    if (jeito === 'desmontado') {
      // Os ossos separados na areia, cada um com a plaquinha, e a escova de quem monta.
      const soltos: readonly (readonly [number, number, number, number, number])[] = [[-150, -48, 0.3, 70, 7], [-128, 40, -0.5, 58, 6], [-40, 54, 0.12, 82, 6], [70, 52, -0.24, 64, 7], [150, -44, 1.2, 46, 5], [28, -56, 0.06, 60, 5]]
      for (const [i, [x, y, ang, l, r]] of soltos.entries()) {
        const q = o.em(x, y, ang)
        porSombraEmCima(q.em(4, 5), barra(-l / 2, 0, l / 2, 0, r * 2), 8, 10 + i * 6, 2, 0.28)
        porOsso(q, [-l / 2, 0], [l / 2, 0], r, 9, osso, 11 + i * 6, 3)
        q.bloco(caixa(-7, r + 9, 7, r + 16, 1), 9, 10, CREME, 12 + i * 6, { camada: 3, bisel: 0.8, contorno: 0.46 })
      }
      porEspinha(o.em(-60, -14, 0.1), [[-70, 4], [-20, -4], [40, 6]], () => 9, 16, osso, 60)
      for (let i = 0; i < 6; i += 1) o.em(20 + i * 17, 2 + (i % 2) * 4, 1.4 + (sorte(i) - 0.5) * 0.4).bloco(cadeia([[-26, -6], [-8, 4], [12, 5], [28, -4]], 3), 10, 15, osso, 90 + i, { camada: 4, bisel: 1.8, contorno: 0.54 })
      porCranio(o.em(146, 34, 0.5), 'chifres', 0.9, 12, osso, 110)
      o.em(-96, 74, 0.4).bloco(barra(-14, 0, 8, 0, 5), 9, 13, MADEIRA_ESCURA, 130, { camada: 3, bisel: 1.6, contorno: 0.52 })
      o.em(-96, 74, 0.4).bloco(caixa(8, -7, 18, 7, 2), 9, 13, mais(CREME, MADEIRA_ESCURA, 0.2), 131, { camada: 3, bisel: 1.6, contorno: 0.52 })
      porCordao(o, [0x9c, 0x3e, 0x3a], 140)
      return
    }
    const comprido = jeito === 'pescoco'
    const espinha: Ponto[] = comprido
      ? [[-176, -52], [-150, -30], [-112, -10], [-70, 0], [-20, 2], [30, 0], [66, -6], [100, -20], [130, -32], [156, -32]]
      : [[-170, 34], [-136, 16], [-94, 4], [-40, 0], [20, 0], [70, 0]]
    // A sombra do bicho inteiro na areia, que o deixa em pé.
    o.chapa(cadeia(espinha.map(([x, y]): Ponto => [x + 12, y + 18]), 7), 8.8, NOITE, 8, { camada: 2, alfa: 0.26, contorno: 0, bisel: 0, suave: 4 })
    // As patas: a coxa, a canela e o pé, abertas para os lados.
    const patas = comprido ? ([[34, 1], [-74, 1.12]] as const) : ([[36, 0.92], [-88, 1.06]] as const)
    for (const [i, [x, k]] of patas.entries()) {
      for (const l of [-1, 1]) {
        const joelho: Ponto = [x + (i === 0 ? 14 : -12) * k, l * 40 * k]
        const pe: Ponto = [x + (i === 0 ? 24 : 8) * k, l * 62 * k]
        porOsso(o, [x, l * 13], joelho, 5.4 * k, 18, osso, 20 + i * 14 + (l > 0 ? 7 : 0), 3)
        porOsso(o, joelho, pe, 4.4 * k, 12, osso, 21 + i * 14 + (l > 0 ? 7 : 0), 3)
        for (const [j, d] of [-0.5, 0, 0.5].entries()) o.em(pe[0], pe[1], d).bloco(barra(0, 0, 13 * k, 0, 4.4), 9, 12, osso, 22 + i * 14 + (l > 0 ? 7 : 0) + j, { camada: 3, bisel: 1.4, contorno: 0.5 })
      }
    }
    // A bacia e as omoplatas.
    for (const [i, x] of [-78, 34].entries()) for (const l of [-1, 1]) o.em(x, l * 12, l * (i === 0 ? 0.5 : -0.4)).bloco(menos(elipse(0, 0, i === 0 ? 24 : 18, 10), elipse(i === 0 ? 4 : 2, 0, i === 0 ? 9 : 5, 3.6)), 22, 30, osso, 60 + i * 2 + (l > 0 ? 1 : 0), { camada: 4, bisel: 3, contorno: 0.54 })
    porCostelas(o, -58, comprido ? 26 : 34, 9, comprido ? 46 : 50, 36, osso, 300)
    porEspinha(o, espinha, comprido ? (t) => 4 + 10 * Math.sin(Math.min(1, t * 1.5) * Math.PI * 0.62) ** 2 * (t > 0.66 ? 1.5 - t : 1) : (t) => 3 + 11 * Math.sin(Math.min(1, t * 1.2) * Math.PI * 0.6), 38, osso, 600)
    porCranio(comprido ? o.em(174, -30, 0.1) : o.em(106, 0), comprido ? 'pescoco' : 'chifres', comprido ? 0.72 : 1.1, 44, osso, 760)
    porCordao(o, [0x9c, 0x3e, 0x3a], 800)
  })
}

/** O crânio, com o focinho para a direita: o comprido, ou o de gola e três chifres. */
function porCranio(q: Obra, jeito: 'pescoco' | 'chifres', k: number, z: number, osso: Cor, n: number): void {
  const e = (cx: number, cy: number, rx: number, ry: number) => elipse(cx * k, cy * k, rx * k, ry * k)
  porSombraEmCima(q.em(7, 10), uniao(e(-6, 0, 24, 20), e(20, 0, 24, 12)), z - 20, n, 4, 0.26)
  if (jeito === 'chifres') {
    q.bloco({ b: [-46 * k, -44 * k, 8 * k, 44 * k], d: (x, y) => { const a = Math.atan2(y, x + 4 * k); return Math.max(Math.hypot((x + 4 * k) * 1.05, y) - k * (39 + 3 * Math.cos(a * 9)), x - 6 * k) } }, z - 4, z + 4, osso, n + 1, { camada: 6, bisel: 4 * k, contorno: 0.54, pincel: (x, y, s, _z, topo) => { if (topo) s[3] += 0.09 * Math.cos(Math.atan2(y, x + 4 * k) * 9) } })
    for (const l of [-1, 1]) q.chapa(elipseGirada(-20 * k, l * 17 * k, 9 * k, 6 * k, l * 0.6), z + 4.4, mais(osso, NOITE, 0.62), n + 2 + l, { camada: 6, contorno: 0.4 })
  }
  q.bloco(uniao(e(2, 0, 18, 15), poligono([[8 * k, -13 * k], [36 * k, -8 * k], [46 * k, 0], [36 * k, 8 * k], [8 * k, 13 * k]])), z, z + 10, osso, n + 5, { camada: 6, bisel: 4 * k, contorno: 0.56 })
  for (const l of [-1, 1]) {
    q.chapa(e(12, l * 7.6, 5, 3.6), z + 10.4, mais(osso, NOITE, 0.8), n + 7 + l, { camada: 6, contorno: 0.4 })
    q.chapa(e(35, l * 3.4, 2.6, 1.5), z + 10.4, mais(osso, NOITE, 0.76), n + 10 + l, { camada: 6, contorno: 0.3 })
    if (jeito === 'chifres') q.bloco(poligono([[4 * k, l * 9 * k], [12 * k, l * 9 * k], [44 * k, l * 19 * k], [6 * k, l * 15 * k]]), z + 8, z + 16, mais(osso, CREME, 0.4), n + 13 + l, { camada: 6, bisel: 2, contorno: 0.54 })
  }
  if (jeito === 'chifres') q.bloco(poligono([[24 * k, -3.6 * k], [40 * k, 0], [24 * k, 3.6 * k]]), z + 10, z + 15, mais(osso, CREME, 0.4), n + 16, { camada: 6, bisel: 1.6, contorno: 0.52 })
}
export const esqueletoGigante: VersoesDaMaquina = { pescoco: esqueleto('pescoco'), chifres: esqueleto('chifres'), desmontado: esqueleto('desmontado') }

// ---------- a vitrine ----------

const VITRINE = naMedida(2, 1)
type JeitoDaVitrine = 'joias' | 'elmos' | 'vasos'
const ACO_DO_ELMO: Rgb = [0xa4, 0xac, 0xb4]
const BARRO: Rgb = [0xb4, 0x6c, 0x48]
const PEDRARIA: readonly Rgb[] = [[0x4c, 0x82, 0xae], [0xb4, 0x3a, 0x4c], [0x5c, 0x9a, 0x66]]
const ESMALTES: readonly Rgb[] = [BARRO, [0x5e, 0x46, 0x44], [0x5e, 0x8c, 0x94]]

function vitrine(jeito: JeitoDaVitrine): VersaoDaMaquina {
  return VITRINE.versao((o, a, b, { m }) => {
    const [x, y] = [a - 3, b - 3]
    o.sombra(caixa(-x, -y, x, y, 3), 26)
    o.bloco(caixa(-x, -y, x, y, 3), 0, 22, m.estrutura, 2, { camada: 1, bisel: 2.6, contorno: 0.58, pincel: emTabuas(9, 7) })
    const fundo = caixa(-x + 6, -y + 6, x - 6, y - 6, 2)
    o.chapa(fundo, 22.4, m.pano, 4, { camada: 2, contorno: 0.5, pincel: juntos(manchado(0.1, 20, 5), (px, py, s) => { s[3] -= 0.12 * Math.max(0, 1 - (px + x - 6) / 14) + 0.12 * Math.max(0, 1 - (py + y - 6) / 10) - 0.1 }) })
    if (jeito === 'joias') {
      o.bloco(elipse(-30, 0, 13, 12), 22, 25, CREME, 10, { camada: 3, bisel: 3, contorno: 0.46 })
      o.bloco(menos(elipse(-30, -1, 10.4, 9.6), elipse(-30, -1, 6, 5.4)), 25, 28, OURO, 11, { camada: 3, bisel: 1.8, contorno: 0.52, metal: 0.4 })
      o.bloco(elipse(-30, 8, 4.6, 4.6), 26, 31, [0xb4, 0x3a, 0x4c], 12, { camada: 3, bisel: 1.8, contorno: 0.48, pincel: naCupula(-30, 8.6, 4, 4, undefined, 0.4, 70) })
      o.bloco(poligono([[-15, -11], [-8, 0], [0, -13], [8, 0], [15, -11], [13, 10], [-13, 10]]), 22, 28, OURO, 13, { camada: 3, bisel: 2, contorno: 0.54, metal: 0.4 })
      for (const [i, px] of [-6.4, 0, 6.4].entries()) o.chapa(elipse(px * 1.2, 5, 2.8, 2.8), 28.6, PEDRARIA[i], 14 + i, { camada: 3, contorno: 0.34 })
      o.bloco(poligono([[32, -12], [43, -2], [32, 13], [21, -2]]), 22, 31, [0x62, 0xa8, 0xc4], 18, { camada: 3, bisel: 4, contorno: 0.52, pincel: naCupula(30, -3, 12, 12, undefined, 0.4, 70) })
    } else if (jeito === 'elmos') {
      for (const [i, px] of [-30, 0, 30].entries()) {
        const cor = i === 1 ? OURO : ACO_DO_ELMO
        o.bloco(uniao(elipse(px, -2, 11, 11), poligono([[px - 8, 4], [px + 8, 4], [px, 17]])), 14, 26, cor, 10 + i * 4, { camada: 3, bisel: 5, contorno: 0.56, metal: 0.3, pincel: naCupula(px, -2, 12, 13, undefined, 0.34, 50) })
        o.bloco(barra(px, -13, px, 8, 3), 26, 30, i === 1 ? [0xb4, 0x4a, 0x42] : mais(cor, OURO, 0.5), 11 + i * 4, { camada: 3, bisel: 1.6, contorno: 0.5 })
        o.chapa(caixa(px - 6.4, 6, px + 6.4, 8.4, 1), 26.6, TINTA_ESCURA, 12 + i * 4, { camada: 3, contorno: 0.2 })
      }
    } else {
      for (const [i, [px, r]] of ([[-32, 12], [-3, 14], [29, 13]] as const).entries()) {
        const cor = ESMALTES[i]
        o.bloco(elipse(px, 0, r, r), 14, 28, cor, 10 + i * 5, { camada: 3, bisel: 5, contorno: 0.56, pincel: juntos((u, v, s, _z, topo) => { const d = Math.hypot(u - px, v); if (topo && d > r * 0.66 && d < r * 0.84) { const c = rgbDe(CREME); s[0] = c[0]; s[1] = c[1]; s[2] = c[2] } }, naCupula(px, 0, r + 1, r + 1, undefined, 0.36, 50)) })
        o.bloco(menos(elipse(px, 0, r * 0.5, r * 0.5), elipse(px, 0, r * 0.32, r * 0.32)), 28, 32, mais(cor, CREME, 0.24), 11 + i * 5, { camada: 3, bisel: 1.6, contorno: 0.5 })
        o.chapa(elipse(px, 0, r * 0.32, r * 0.32), 28.4, NOITE, 12 + i * 5, { camada: 3, contorno: 0.2 })
        for (const l of [-1, 1]) o.bloco(elipseGirada(px + l * r * 0.96, 0, 3.4, 2.2, 0), 22, 26, cor, 13 + i * 5 + (l > 0 ? 1 : 0), { camada: 3, bisel: 1.2, contorno: 0.5 })
      }
      porRachadura(o, [[-9, -8], [-4, -2], [-6, 6]], 28.6, 30, { camada: 3, r: 0.8 })
    }
    // O vidro com o reflexo e a moldura de latão.
    o.chapa(fundo, 36, [0xc8, 0xe4, 0xec], 60, { camada: 5, alfa: 0.12, contorno: 0.3, bisel: 0 })
    porReflexo(o, fundo, 36.4, 61, 5, -26, 10, 0.3)
    o.bloco(menos(caixa(-x, -y, x, y, 3), caixa(-x + 5, -y + 5, x - 5, y - 5, 2)), 34, 39, mais(m.estrutura, OURO, 0.76), 64, { camada: 5, bisel: 1.8, contorno: 0.56, metal: 0.3 })
    o.chapa(caixa(-11, y - 4.4, 11, y - 0.8, 1), 39.4, BRANCO, 65, { camada: 5, contorno: 0.36 })
  })
}
export const vitrineDeMuseu: VersoesDaMaquina = { joias: vitrine('joias'), elmos: vitrine('elmos'), vasos: vitrine('vasos') }
