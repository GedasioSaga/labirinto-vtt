/**
 * O BARRO DO COLOSSO (22/12/2026, família "Pedaços de colosso e carranca" do item 16 do goal): os GESTOS com que o rosto, a mão e a
 * carranca são esculpidos. A peça é um bloco de barro (a altura em cada ponto) e uma lista de gestos que valem na ordem: põe a
 * massa, puxa a sobrancelha, cava o olho, corta a testa. Cada gesto só anda na caixa dele: um rosto de quarenta gestos custa pouco
 * mais que um de três. Quem mede o barro, ilumina e pinta é o `apoioDoColosso.ts`.
 */
import { hash } from '../../ruido'
import { poligono, type Caixa, type Ponto } from './formas'
import { ruido } from './motor'

// ---------- o lugar ----------

/** Onde o desenho cai na cena: o meio (px), o giro (rad) e o tamanho. */
export interface Lugar {
  readonly x: number
  readonly y: number
  readonly ang: number
  readonly k?: number
}

/** Um ponto do desenho na cena. */
export function levar({ x, y, ang, k = 1 }: Lugar, [u, v]: Ponto): Ponto {
  const [co, si] = [Math.cos(ang) * k, Math.sin(ang) * k]
  return [x + u * co - v * si, y + u * si + v * co]
}

// ---------- o barro e os gestos ----------

/** O que o escultor tem na mão em um ponto: a altura (px), quanto o tom sai do da pedra e quanto o musgo gosta dali. */
export interface Barro {
  z: number
  tom: number
  limo: number
}

/** Um gesto: a caixa em que ele mexe e o que faz com o barro que já estava lá. */
export interface Gesto {
  readonly b: Caixa
  readonly faz: (x: number, y: number, p: Barro) => void
}

/** A altura de um ponto que não é de peça nenhuma. */
export const FORA = -60

/** Um ponto da massa: onde no eixo (px), a meia largura e a altura ali. */
export type Corte = readonly [v: number, meia: number, alto: number]

/** Um valor dito em poucos pontos e ligado por uma curva que não passa deles (Hermite de inclinação contida). */
function curvaDe(pontos: readonly Ponto[]): (t: number) => number {
  const n = pontos.length
  const queda = pontos.slice(1).map(([b, vb], i) => (vb - pontos[i][1]) / (b - pontos[i][0]))
  const inclina = pontos.map((_, i) => {
    if (i === 0) return queda[0]
    if (i === n - 1) return queda[n - 2]
    const [p, q] = [queda[i - 1], queda[i]]
    return p * q <= 0 ? 0 : (2 * p * q) / (p + q)
  })
  return (t) => {
    if (t <= pontos[0][0]) return pontos[0][1]
    if (t >= pontos[n - 1][0]) return pontos[n - 1][1]
    let i = 0
    while (t > pontos[i + 1][0]) i += 1
    const h = pontos[i + 1][0] - pontos[i][0]
    const k = (t - pontos[i][0]) / h
    const k2 = k * k
    const k3 = k2 * k
    return (2 * k3 - 3 * k2 + 1) * pontos[i][1] + (k3 - 2 * k2 + k) * h * inclina[i] + (3 * k2 - 2 * k3) * pontos[i + 1][1] + (k3 - k2) * h * inclina[i + 1]
  }
}

/**
 * A MASSA de base: um bloco comprido no eixo v, de meia largura e altura ditas em poucos cortes. `cheio` 2 = roliço; 3 e 4 =
 * tampo largo e beira a pique. Fora da largura ela continua caindo, e a silhueta sai lisa.
 */
export function massa(cortes: readonly Corte[], cheio: 2 | 3 | 4, cx = 0): Gesto {
  const largura = curvaDe(cortes.map(([v, meia]): Ponto => [v, meia]))
  const altura = curvaDe(cortes.map(([v, , alto]): Ponto => [v, alto]))
  const [de, ate] = [cortes[0][0], cortes[cortes.length - 1][0]]
  const maior = Math.max(...cortes.map(([, meia]) => meia))
  let [ultimo, w, h, passou] = [NaN, 1, 0, 0]
  return {
    b: [cx - maior * 1.5 - 4, de - 9, cx + maior * 1.5 + 4, ate + 9],
    faz(x, y, p) {
      if (y !== ultimo) {
        ultimo = y
        w = Math.max(4, largura(y))
        h = altura(y)
        passou = y < de ? de - y : y > ate ? y - ate : 0
      }
      const q = Math.abs(x - cx) / w
      if (q > 1.5) return
      const z = h * (1 - (cheio === 3 ? q * q * q : cheio === 2 ? q * q : q * q * q * q)) - passou * 5
      if (z > p.z) p.z = z
    },
  }
}

/** O maior dos dois, com o encontro arredondado: a menos de `macio` px de diferença, uma parte vira a outra numa curva. */
function juntar(a: number, b: number, macio: number): number {
  const h = macio - (a > b ? a - b : b - a)
  return (a > b ? a : b) + (h > 0 ? (h * h) / (4 * macio) : 0)
}

const caixaGirada = (cx: number, cy: number, rx: number, ry: number, giro: number, folga: number): Caixa => {
  const [co, si] = [Math.abs(Math.cos(giro)), Math.abs(Math.sin(giro))]
  const [ex, ey] = [Math.hypot(rx * co, ry * si) + folga, Math.hypot(rx * si, ry * co) + folga]
  return [cx - ex, cy - ey, cx + ex, cy + ey]
}

/**
 * Puxa (ou afunda, com `alto` negativo) o que está lá, numa mancha oval. `firme` 1 = um calombo manso; 2 ou mais = tampo largo com
 * a beira a pique.
 */
export function puxar(cx: number, cy: number, rx: number, ry: number, alto: number, giro = 0, firme = 1, tom = 0): Gesto {
  const co = Math.cos(giro) / rx
  const si = Math.sin(giro) / rx
  const cp = Math.cos(giro) / ry
  const sp = Math.sin(giro) / ry
  return {
    b: caixaGirada(cx, cy, rx, ry, giro, 0),
    faz(x, y, p) {
      const dx = x - cx
      const dy = y - cy
      const u = dx * co + dy * si
      const v = dy * cp - dx * sp
      const q = u * u + v * v
      if (q >= 1) return
      const f = 1 - (firme === 1 ? q : firme === 2 ? q * q : Math.pow(q, firme))
      p.z += alto * f * f
      p.tom += tom * f
    },
  }
}

/** Um nó de um cordão ou de um membro: o lugar, a meia largura e a altura (px). */
export type No = readonly [x: number, y: number, raio: number, alto: number]

/** Os mesmos nós ligados por uma curva, com `passos` trechos entre um e outro. */
export function curvo(nos: readonly No[], passos = 3): No[] {
  const saida: No[] = []
  for (let i = 0; i < nos.length - 1; i += 1) {
    const [a, b, c, d] = [nos[Math.max(0, i - 1)], nos[i], nos[i + 1], nos[Math.min(nos.length - 1, i + 2)]]
    for (let k = 0; k < passos; k += 1) {
      const t = k / passos
      const em = (q: 0 | 1 | 2 | 3): number =>
        0.5 * (2 * b[q] + (c[q] - a[q]) * t + (2 * a[q] - 5 * b[q] + 4 * c[q] - d[q]) * t * t + (3 * b[q] - a[q] - 3 * c[q] + d[q]) * t * t * t)
      saida.push([em(0), em(1), Math.max(0.3, em(2)), em(3)])
    }
  }
  saida.push(nos[nos.length - 1])
  return saida
}

/** O mesmo caminho do outro lado do eixo. */
export const doOutroLado = (nos: readonly No[]): No[] => nos.map(([x, y, r, z]): No => [-x, y, r, z])

/** Os trechos de um caminho em linha, para a conta por ponto não andar por listas: 9 números cada um. */
const POR_TRECHO = 9
function trechosDe(nos: readonly No[]): Float64Array {
  const t = new Float64Array((nos.length - 1) * POR_TRECHO)
  for (let i = 0, o = 0; i < nos.length - 1; i += 1, o += POR_TRECHO) {
    const [a, b] = [nos[i], nos[i + 1]]
    const dx = b[0] - a[0]
    const dy = b[1] - a[1]
    t.set([a[0], a[1], dx, dy, 1 / (dx * dx + dy * dy || 1e-9), a[2], b[2] - a[2], a[3], b[3] - a[3]], o)
  }
  return t
}

function caixaDosNos(nos: readonly No[], folga: number): Caixa {
  let [x0, y0, x1, y1] = [Infinity, Infinity, -Infinity, -Infinity]
  for (const [x, y, r] of nos) [x0, y0, x1, y1] = [Math.min(x0, x - r), Math.min(y0, y - r), Math.max(x1, x + r), Math.max(y1, y + r)]
  return [x0 - folga, y0 - folga, x1 + folga, y1 + folga]
}

/** O trecho mais perto (em raios) de um ponto: o quadrado da distância, a altura do nó e o raio ali. */
const PERTO = { q: 0, alto: 0, raio: 1 }
function maisPerto(t: Float64Array, x: number, y: number): boolean {
  let menor = Infinity
  for (let o = 0; o < t.length; o += POR_TRECHO) {
    const px = x - t[o]
    const py = y - t[o + 1]
    let h = (px * t[o + 2] + py * t[o + 3]) * t[o + 4]
    h = h < 0 ? 0 : h > 1 ? 1 : h
    const ex = px - t[o + 2] * h
    const ey = py - t[o + 3] * h
    const r = t[o + 5] + t[o + 6] * h
    const q = (ex * ex + ey * ey) / (r * r)
    if (q >= menor) continue
    menor = q
    PERTO.alto = t[o + 7] + t[o + 8] * h
    PERTO.raio = r
  }
  PERTO.q = menor
  return menor < Infinity
}

/** Um CORDÃO puxado (ou um sulco, com a altura negativa) ao longo de um caminho, por cima do que está lá. */
export function cordao(nos: readonly No[], firme = 1, tom = 0): Gesto {
  const t = trechosDe(nos)
  return {
    b: caixaDosNos(nos, 0),
    faz(x, y, p) {
      if (!maisPerto(t, x, y) || PERTO.q >= 1) return
      const f = 1 - (firme === 1 ? PERTO.q : Math.pow(PERTO.q, firme))
      p.z += PERTO.alto * f * f
      p.tom += tom * f
    },
  }
}

/** Quanto um membro cai, px por px, passada a meia largura dele: a beira a pique que dá a silhueta. */
const A_PIQUE = 9

/**
 * Um MEMBRO roliço (o dedo, o braço, o chifre): a silhueta é a meia largura, a altura do nó é a da beira dele, e o lombo sobe
 * `rolico` raios acima dela. Encosta no que está lá com o encontro `macio`.
 */
export function membro(nos: readonly No[], rolico = 0.85, macio = 0, tom = 0): Gesto {
  const t = trechosDe(nos)
  return {
    b: caixaDosNos(nos, 7),
    faz(x, y, p) {
      if (!maisPerto(t, x, y)) return
      const { q, alto, raio } = PERTO
      const z = q <= 1 ? alto + rolico * raio * Math.sqrt(1 - q * 0.97) : alto + 0.17 * rolico * raio - A_PIQUE * raio * (Math.sqrt(q) - 1)
      if (z <= p.z - macio) return
      if (z > p.z) p.tom = tom
      p.z = macio > 0 && p.z > FORA / 2 ? juntar(p.z, z, macio) : Math.max(p.z, z)
    },
  }
}

// ---------- a quebra ----------

/** O passo de uma malha de quadrados para a de triângulos. */
const ENTORTA = (Math.sqrt(3) - 1) / 2

/** Altura sorteada nos nós de uma malha de triângulos e RETA entre eles (-0,5 a 0,5): cada triângulo é um plano de quina viva. */
export function facetas(x: number, y: number, sem: number): number {
  const s = (x + y) * ENTORTA
  const i = Math.floor(x + s)
  const j = Math.floor(y + s)
  const fx = x + s - i
  const fy = y + s - j
  const a = hash(i, j, sem)
  const c = hash(i + 1, j + 1, sem)
  if (fx > fy) return a * (1 - fx) + hash(i + 1, j, sem) * (fx - fy) + c * fy - 0.5
  return a * (1 - fy) + hash(i, j + 1, sem) * (fy - fx) + c * fx - 0.5
}

interface Quebra {
  /** Por onde a quebra passa e para que lado ela cai (rad). */
  readonly x: number
  readonly y: number
  readonly rumo: number
  /** Quanto ela cai por px. */
  readonly queda: number
  /** Em que altura ela passa por (x, y): acima da pedra, a quina começa mais adiante. */
  readonly alto: number
  /** O tamanho das faces da quebra e quanto elas sobem e descem (px). */
  readonly face?: number
  readonly aspera?: number
  readonly sem: number
  /** A pedra nova de dentro, um tom fora da de fora. */
  readonly tom?: number
  /** Até onde a quebra corta, ao longo dela (px para cada lado); ausente = de fora a fora. */
  readonly meia?: number
}

/** Um CORTE: tudo que passa de um plano inclinado some, e o miolo que aparece é de faces chapadas. */
export function quebrar(q: Quebra, b: Caixa): Gesto {
  const { x: x0, y: y0, queda, alto, face = 17, aspera = 9, sem, tom = 0.07, meia = Infinity } = q
  const [co, si] = [Math.cos(q.rumo), Math.sin(q.rumo)]
  return {
    b,
    faz(x, y, p) {
      if (p.z < -20) return
      const dx = x - x0
      const dy = y - y0
      if (meia !== Infinity && Math.abs(dy * co - dx * si) > meia) return
      const longe = dx * co + dy * si
      const plano = alto - queda * longe
      if (plano - aspera > p.z) return
      const torto = 3 * ruido(x * 0.05 + sem, y * 0.05)
      const z = plano + aspera * facetas((x + torto) / face, (y - torto) / face, sem) + aspera * 0.4 * facetas(x / (face * 0.42) + 9, y / (face * 0.42), sem + 5)
      if (z >= p.z) return
      p.z = z
      p.tom = tom
      p.limo -= 0.5
    },
  }
}

// ---------- mais gestos ----------

/** Os mesmos gestos em outro lugar do bloco: o rosto que olha um pouco para o lado é o rosto de frente, andado. */
export function mover(gestos: readonly Gesto[], dx: number, dy: number): Gesto[] {
  return gestos.map(({ b, faz }) => ({ b: [b[0] + dx, b[1] + dy, b[2] + dx, b[3] + dy], faz: (x, y, p) => faz(x - dx, y - dy, p) }))
}

/** Os mesmos gestos do outro lado do eixo: a mão direita vira a esquerda. */
export function espelhar(gestos: readonly Gesto[]): Gesto[] {
  return gestos.map(({ b, faz }) => ({ b: [-b[2], b[1], -b[0], b[3]], faz: (x, y, p) => faz(-x, y, p) }))
}

/** Uma peça esculpida à parte e encostada no bloco: os cortes dela não tocam no que já está lá. */
export function aParte(b: Caixa, gestos: readonly Gesto[]): Gesto {
  const q: Barro = { z: FORA, tom: 0, limo: 0 }
  return {
    b,
    faz(x, y, p) {
      q.z = FORA
      q.tom = 0
      q.limo = 0
      for (let i = 0; i < gestos.length; i += 1) {
        const g = gestos[i]
        if (x >= g.b[0] && x <= g.b[2] && y >= g.b[1] && y <= g.b[3]) g.faz(x, y, q)
      }
      if (q.z <= p.z) return
      p.z = q.z
      p.tom = q.tom
      p.limo = q.limo
    },
  }
}

/** A peça AFUNDA `quanto` px no chão, e mais `aos` px a cada px andado para baixo na caixa: o que já era baixo some. */
export const afundar = (b: Caixa, quanto: number, aos = 0): Gesto => ({
  b,
  faz(_x, y, p) {
    if (p.z > FORA / 2) p.z -= quanto + aos * (y - b[1])
  },
})

/** Um PEDAÇO solto no chão: o contorno, a altura e quanto o tampo sobe por px em cada direção. */
export function pedaco(pontos: readonly Ponto[], alto: number, [px, py]: Ponto = [0, 0], tom = 0): Gesto {
  const { b, d } = poligono(pontos)
  const [cx, cy] = [(b[0] + b[2]) / 2, (b[1] + b[3]) / 2]
  return {
    b: [b[0] - 6, b[1] - 6, b[2] + 6, b[3] + 6],
    faz(x, y, p) {
      const fora = d(x, y)
      if (fora > 6) return
      const z = Math.min(alto + (x - cx) * px + (y - cy) * py, -fora * A_PIQUE * 0.45)
      if (z <= p.z) return
      p.z = z
      p.tom = tom
    },
  }
}

/** Uma medida tirada de cada ponto (o quanto se andou na faixa, o quanto se saiu do eixo dela). */
type Medida = (x: number, y: number) => number

/**
 * A FAIXA ENTALHADA do colosso (o diadema, o bracelete): duas molduras e, no fundo entre elas, um losango por casa. O mesmo friso em
 * todos os pedaços é o que diz que eles são da mesma estátua.
 */
export function faixaEntalhada(b: Caixa, longo: Medida, eixo: Medida, meia: number, alto: number, casa: number): Gesto {
  return {
    b,
    faz(x, y, p) {
      const a = Math.abs(eixo(x, y))
      if (a >= meia || p.z < -20) return
      const beira = (meia - a) / 2.2
      p.z += alto * (beira > 1 ? 1 : beira)
      const campo = (meia * 0.68 - a) / 1.8
      if (campo <= 0) return
      const l = longo(x, y) / casa
      const losango = (0.86 - Math.abs(l - Math.floor(l) - 0.5) * 2 - a / (meia * 0.72)) * 3.2
      p.z -= alto * 0.95 * ((campo > 1 ? 1 : campo) - (losango <= 0 ? 0 : losango > 1 ? 1 : losango) * 0.9)
    },
  }
}

/** Um monte de areia ou de terra: o meio, as meias medidas e a altura (px, na cena). */
export type Monte = readonly [x: number, y: number, rx: number, ry: number, alto: number]

/** A areia acaba a esta distância da beira da pegada (px) e começa a baixar nesta fração da meia medida: cortada na borda, lia como tapete. */
const SOBRA_DA_AREIA = 5
const BAIXA_A_AREIA = 0.32

/** A areia de uma peça: a altura em cada ponto do desenho (px) e a caixa dela na cena. */
export interface Duna {
  readonly b: Caixa
  readonly alta: (x: number, y: number) => number
}

/** Os montes juntos, a beira torta, as ondas do vento, e nada fora da pegada nem da caixa do desenho (que é onde o barro é medido). */
export function duna(l: Lugar, [meiaLargura, meiaAltura]: Ponto, caixa: Caixa, montes: readonly Monte[], sem: number, onda = 0.26): Duna {
  const { k = 1 } = l
  const [co, si] = [Math.cos(l.ang) * k, Math.sin(l.ang) * k]
  const baixa = BAIXA_A_AREIA * Math.min(meiaLargura, meiaAltura)
  const m = new Float64Array(montes.flatMap(([x, y, rx, ry, alto]) => [x, y, 1 / rx, 1 / ry, alto]))
  const lados = (qual: 0 | 1, meia: number): readonly [number, number] => [
    Math.max(-meia, Math.min(...montes.map((q) => q[qual] - q[qual === 0 ? 2 : 3]))),
    Math.min(meia, Math.max(...montes.map((q) => q[qual] + q[qual === 0 ? 2 : 3]))),
  ]
  const [[bx0, bx1], [by0, by1]] = [lados(0, meiaLargura), lados(1, meiaAltura)]
  const alta = (u: number, v: number): number => {
    const daMalha = Math.min(u - caixa[0], caixa[2] - u, v - caixa[1], caixa[3] - v) * k
    if (daMalha <= SOBRA_DA_AREIA) return -4
    const x = l.x + u * co - v * si
    const y = l.y + u * si + v * co
    if (x < bx0 || x > bx1 || y < by0 || y > by1) return -4
    let h = 0
    for (let o = 0; o < m.length; o += 5) {
      const a = (x - m[o]) * m[o + 2]
      const b = (y - m[o + 1]) * m[o + 3]
      const q = 1 - a * a - b * b
      if (q > 0) h += m[o + 4] * q * q
    }
    if (h <= 0) return -4
    const larga = ruido(x * 0.021 + sem, y * 0.021)
    h += 6 * larga + 2.4 * ruido(x * 0.07, y * 0.07 + sem) - 1.6
    const beira = (Math.min(meiaLargura - Math.abs(x), meiaAltura - Math.abs(y), daMalha) - SOBRA_DA_AREIA + 0.24 * baixa * larga) / baixa
    if (beira < 1) h = beira <= 0 ? -4 : (h + 3) * beira * beira * (3 - 2 * beira) - 3
    if (h > 0) h += onda * Math.sin(x * 0.2 + y * 0.5 + 7 * ruido(x * 0.03 + 9, y * 0.03 + sem)) * (h > 6 ? 1 : h / 6)
    return h / k
  }
  return { b: [bx0, by0, bx1, by1], alta }
}
