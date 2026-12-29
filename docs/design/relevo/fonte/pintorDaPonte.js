/**
 * AS PONTES, soltas do chão: cada uma é uma imagem com transparência, desenhada por cima das fichas que passam embaixo e
 * por baixo das que passam em cima. A de pedra é um arco natural da mesma rocha; a de corda, tábuas com vão entre elas.
 */
import { PX } from './cena.js'
import { entre, mistura, ruido, sorte, suave } from './contas.js'
import { blocoDaBeira, cel, celula2, claridadeDaFace, claridadeDoTopo, tingir } from './pintorDaRocha.js'
import { SUBIDA } from './vistas.js'

const PEDRA = 2
/** O quanto a ponta da ponte de pedra entra no topo, para a emenda sumir. */
const EMENDA = 1.1
const FOLGA = 1.6
const TABUA = 0.42

/** `luz(x, y, z)` devolve os três multiplicadores da hora naquele lugar. */
export function pintarPonte(inteira, nivel, deLado, luz) {
  const passo = 2 ** nivel / PX
  const p = inteira.tipo === 'corda' ? comAPonta(inteira) : inteira
  const l = Math.hypot(p.b[0] - p.a[0], p.b[1] - p.a[1])
  const [ux, uy] = [(p.b[0] - p.a[0]) / l, (p.b[1] - p.a[1]) / l]
  const [zmin, zmax] = [Math.min(p.za, p.zb), Math.max(p.za, p.zb)]
  const corda = p.tipo === 'corda'
  const meia = p.largura / 2
  const pinta = corda ? pontoDaCorda : pontoDaPedra
  const x0 = Math.min(p.a[0], p.b[0]) - FOLGA - meia
  const x1 = Math.max(p.a[0], p.b[0]) + FOLGA + meia
  const y0 = Math.min(p.a[1], p.b[1]) - FOLGA - meia - (deLado ? (zmax + 1) * SUBIDA : 0)
  const y1 = Math.max(p.a[1], p.b[1]) + FOLGA + meia - (deLado ? (zmin - 4) * SUBIDA : 0)
  const [L, A] = [Math.ceil((x1 - x0) / passo), Math.ceil((y1 - y0) / passo)]
  const px = new Uint8ClampedArray(L * A * 4)
  const cor = [0, 0, 0]
  const o = { s: 0, v: 0, l, meia, t: 0, passo, deLado, ux, uy, comeca: p.comeca, acaba: p.acaba }
  const em = (x, y) => {
    o.s = (x - p.a[0]) * ux + (y - p.a[1]) * uy
    o.v = (y - p.a[1]) * ux - (x - p.a[0]) * uy
    o.t = entre(o.s / l, 0, 1)
  }
  // A corda cede no meio; a pedra sobe um pouco.
  const piso = (t) => mistura(p.za, p.zb, t) + (corda ? -0.55 * 4 * t * (1 - t) : 0.25 * 4 * t * (1 - t))
  for (let j = 0; j < A; j += 1) {
    for (let i = 0; i < L; i += 1) {
      const x = x0 + (i + 0.5) * passo
      const sy = y0 + (j + 0.5) * passo
      let y = sy
      let z = 0
      if (deLado) {
        // A altura do piso muda ao longo da ponte: duas ou três voltas acham o ponto certo.
        z = mistura(p.za, p.zb, 0.5)
        for (let k = 0; k < 5; k += 1) {
          y = sy + z * SUBIDA
          em(x, y)
          z = piso(o.t)
        }
      } else {
        em(x, y)
        z = piso(o.t)
      }
      let a = pinta(x, y, z, 0, o, cor)
      if (deLado && a < 1) {
        // A frente da ponte: o que se vê descendo a partir da beira de baixo dela.
        const atras = [cor[0], cor[1], cor[2], a]
        const grossa = corda ? 0.22 : 0.7 + 2.6 * (2 * o.t - 1) ** 2
        for (let k = 1; k <= 14; k += 1) {
          const desce = (grossa * k) / 14
          em(x, y - desce * SUBIDA)
          const f = pinta(x, y - desce * SUBIDA, z - desce, desce / grossa, o, cor)
          if (f <= 0.5) continue
          a = 1
          for (let m = 0; m < 3; m += 1) cor[m] = mistura(cor[m], atras[m], atras[3])
          break
        }
        if (a < 1) [cor[0], cor[1], cor[2]] = atras
      }
      if (corda) {
        const c = cordas(x, sy, y, o, em, deLado, cor, a)
        if (c > a) a = c
      }
      if (a <= 0) continue
      const [la, lb, lc] = luz(x, y, z)
      const q = (j * L + i) * 4
      px[q] = cor[0] * la
      px[q + 1] = cor[1] * lb
      px[q + 2] = cor[2] * lc
      px[q + 3] = Math.min(1, a) * 255
    }
  }
  return { x: x0, y: y0, passo, L, A, px, z: mistura(p.za, p.zb, 0.5) }
}

/** A ponte de corda entra meio passo no chão de cada lado: a beira de rocha é torta e não pode sobrar vão. */
function comAPonta(p) {
  const l = Math.hypot(p.b[0] - p.a[0], p.b[1] - p.a[1])
  const [ux, uy] = [((p.b[0] - p.a[0]) / l) * 0.7, ((p.b[1] - p.a[1]) / l) * 0.7]
  return { ...p, a: p.comeca ? [p.a[0] - ux, p.a[1] - uy] : p.a, b: p.acaba ? [p.b[0] + ux, p.b[1] + uy] : p.b }
}

/** Ponto do arco de pedra: devolve a opacidade e põe a cor. `desce` > 0 é a frente dele, embaixo da beira. */
function pontoDaPedra(x, y, z, desce, o, cor) {
  const { s, v, l, meia, t, passo } = o
  if (Math.abs(v) > meia * 1.45 + 0.4 || s < -FOLGA || s > l + FOLGA) return 0
  // Pedras menores que as da beira: a ponte é fina e um bloco largo a cortaria em gomos.
  blocoDaBeira(x * 1.6, y * 1.6)
  const bloco = cel.f1
  // Mais estreita no meio, aberta nas pontas onde nasce da rocha.
  const larga = meia * (0.92 + 0.5 * (2 * t - 1) ** 4) + ruido(x * 0.9 + 12, y * 0.9) * 0.3 - (bloco - 0.4) * 0.45
  const dentro = larga - Math.abs(v)
  const ponta = Math.min(s, l - s)
  let a = suave(-passo * 0.7, passo * 0.7, dentro)
  if (a <= 0) return 0
  if (ponta < 0) a *= (s < 0 ? o.comeca : o.acaba) ? 1 - suave(0.15, EMENDA, -ponta + ruido(x * 1.7, y * 1.7) * 0.7) : 0
  if (a <= 0) return 0
  const lado = Math.sign(v)
  const [gx, gy] = [-o.uy * lado, o.ux * lado]
  if (desce > 0) {
    tingir(PEDRA, claridadeDaFace(x, y, -z, 0.15 + desce * 0.75, gx, gy, passo, true), cor)
    return a
  }
  // O miolo pisado é mais claro; a beira cai no escuro.
  const L = claridadeDoTopo(x, y, Math.max(0, dentro), 1.4, gx, gy, passo, 66) + 5 * suave(meia, 0, Math.abs(v)) - 24 * (1 - suave(0, 0.3, dentro)) * (gx * 0.54 + gy * 0.84 > 0 ? 1 : 0.45)
  tingir(PEDRA, L, cor)
  const musgo = suave(0.12, 0.34, ruido(x * 0.8 + 40, y * 0.8)) * suave(0.15, 0.5, dentro) * 0.55
  cor[0] = mistura(cor[0], 112, musgo)
  cor[1] = mistura(cor[1], 126, musgo)
  cor[2] = mistura(cor[2], 74, musgo)
  return a
}

/** Ponto das tábuas: cada uma tem o seu tamanho, tom e folga; entre elas se vê o fundo. */
function pontoDaCorda(x, y, z, desce, o, cor) {
  const { s, v, l, meia, passo } = o
  const n = Math.max(3, Math.round(l / TABUA))
  const d = (s / l) * n
  const k = Math.floor(d)
  if (k < 0 || k >= n) return 0
  const t = d - k
  const torta = (sorte(31, k) - 0.5) * 0.12
  const ponta = meia * (0.82 + sorte(32, k) * 0.16)
  const perto = Math.min(t, 1 - t) * (l / n) - 0.035 + torta * 0.2 * v
  const a = suave(-passo * 0.6, passo * 0.6, perto) * suave(-passo * 0.6, passo * 0.6, ponta - Math.abs(v))
  if (a <= 0) return 0
  const tom = 0.82 + sorte(33, k) * 0.3 + ruido(v * 1.6 + k * 7, t * 6) * 0.22 + (t < 0.2 ? 0.1 : 0) - (t > 0.82 ? 0.2 : 0)
  const escuro = desce > 0 ? 0.5 : 1
  cor[0] = 152 * tom * escuro
  cor[1] = 116 * tom * escuro
  cor[2] = 78 * tom * escuro
  return a
}

/** As duas cordas de cada lado, presas em estacas; na vista inclinada o corrimão sobe do piso. */
function cordas(x, sy, y, o, em, deLado, cor, ja) {
  const { l, meia, passo } = o
  let melhor = 0
  for (const sobe of deLado ? [0, 1.1] : [0]) {
    em(x, y + sobe * SUBIDA)
    const { s, v } = o
    if (s < -0.5 || s > l + 0.5) continue
    const barriga = deLado && sobe ? 0 : 0.05 * Math.sin((s / l) * Math.PI)
    const d = Math.abs(Math.abs(v) - meia * 0.96 + barriga)
    const a = 1 - suave(0.045, 0.045 + passo, d)
    if (a > melhor) {
      melhor = a
      const trama = 0.85 + 0.25 * Math.sin(s * 34)
      cor[0] = 206 * trama
      cor[1] = 172 * trama
      cor[2] = 122 * trama
    }
    const naEstaca = Math.min(Math.abs(s + 0.1), Math.abs(l + 0.1 - s))
    const estaca = 1 - suave(0.15, 0.15 + passo, Math.hypot(naEstaca, Math.abs(v) - meia * 0.96))
    if (estaca > melhor) {
      melhor = estaca
      celula2(x * 3, sy * 3)
      cor[0] = 108 + cel.sorte * 20
      cor[1] = 78 + cel.sorte * 14
      cor[2] = 52 + cel.sorte * 10
    }
  }
  em(x, y)
  return melhor > 0.05 ? Math.max(ja, melhor) : 0
}
