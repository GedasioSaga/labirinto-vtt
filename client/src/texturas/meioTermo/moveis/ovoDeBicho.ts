/**
 * OVO DE BICHO visto de cima (22/12/2026, família "Gosma, carne e ninho" do item 16 do goal): um ovo grande, meio deitado,
 * do tamanho de um cachorro. As outras versões (o de escamas, a ninhada, o rachado, o quebrado e o ninho) são de
 * `versoes/ovoDeBichoVersoes.ts`.
 *
 * Como lê a 25% de zoom: uma oval gorda numa ponta e fina na outra, com uma meia-lua de luz e a casca pintada. A casca é
 * medida na SUPERFÍCIE do ovo, e não na tela: a pinta que chega à beira encurta e se deita, e é isso que o deixa redondo.
 * Pintas todas do mesmo feitio, espalhadas por igual, liam como joaninha: há meia dúzia grandes, em cacho para a ponta
 * grossa, e as miúdas em volta.
 *
 * Tudo é desenhado em volta do meio do ovo, com a ponta fina para a direita, e levado para o lugar dele: a luz vem sempre
 * de cima à esquerda da tela.
 */
import { hash, misturar, passoSuave, rgb, type Rgb } from '../../ruido'
import type { Forma, Ponto } from './formas'
import { contato, ruido, type Cena, type Projecao } from './motor'
import type { ContextoDoMovel, MontarMovel } from './contexto'
import type { Lugar } from './apoioDosCaixotes'
import { degrauDoPlano, limitar, liso, pintarNoLugar, porTom } from './apoioDoBarcoENavio'
import { firme, norma } from './apoioDaGosmaECarne'
import { luzNaCoisa, noTamanho, tingir } from './apoioDosLivrosEPapeis'

/** A pegada em que ele é desenhado (px): 1 x 0,9 casa. */
export const PEGADA_DO_OVO: Ponto = [56, 50.4]
/** A altura para a sombra do chão, em casas. */
export const ALTURA_DO_OVO_DE_BICHO = 0.35

export interface Casca {
  /** Do fundo ao claro, sete tons: o 3 é a cor da casca deitada. */
  readonly escada: readonly Rgb[]
  readonly pinta: Rgb
  readonly brilho: Rgb
}

export const VERDE: Casca = { escada: ['#465232', '#596740', '#6f7d4b', '#8b9a5a', '#a6b66a', '#bbc885', '#d0daa6'].map(rgb), pinta: rgb('#3f4a30'), brilho: rgb('#eef2d8') }
export const VERDE_AGUA: Casca = { escada: ['#33585c', '#3c6c6f', '#468284', '#639f9d', '#86bfb8', '#ace2d6', '#c8ece3'].map(rgb), pinta: rgb('#2f5054'), brilho: rgb('#ecf6f0') }
export const MARFIM: Casca = { escada: ['#7c6e58', '#9c8e73', '#bfb291', '#d3c8aa', '#e2d8bd', '#ebe4cf', '#f1ecde'].map(rgb), pinta: rgb('#a48a62'), brilho: rgb('#f3efe4') }

/** Um ovo no chão: o lugar, a meia-largura ao comprido e de través, e a sorte dele. */
export interface Ovo extends Lugar {
  readonly a: number
  readonly b: number
  readonly sem: number
}

/** Quanto a ponta fina é mais fina que a grossa. */
const AFINA = 0.17

/** O ponto no ovo: de -1 a 1 ao comprido e de través, e quanto falta para a beira (0 no meio, 1 na beira). */
export interface NoOvo {
  readonly u: number
  readonly v: number
  readonly r: number
}

export function pontoNoOvo({ a, b }: Ovo, px: number, py: number): NoOvo {
  const u = px / a
  const v = py / (b * (1 - AFINA * u))
  return { u, v, r: norma(u, v) }
}

export function formaDoOvo(o: Ovo): Forma {
  const [co, si] = [Math.cos(o.ang), Math.sin(o.ang)]
  const largo = o.b * (1 + AFINA)
  const ex = norma(o.a * co, largo * si) + 0.5
  const ey = norma(o.a * si, largo * co) + 0.5
  return {
    b: [o.x - ex, o.y - ey, o.x + ex, o.y + ey],
    d(x, y) {
      const dx = x - o.x
      const dy = y - o.y
      const px = dx * co + dy * si
      const py = dy * co - dx * si
      const s = o.b * (1 - AFINA * (px / o.a))
      const u = px / o.a
      const v = py / s
      const r = Math.sqrt(u * u + v * v)
      if (r < 1e-4) return -o.b
      const gx = (u + (v * v * AFINA * o.b) / s) / (r * o.a)
      const gy = v / (r * s)
      return (r - 1) / Math.sqrt(gx * gx + gy * gy)
    },
  }
}

/** O que a casca tem desenhado: recebe o ponto já pintado com a luz, e o tom (0 a 6) que ele levou. */
export type Pintura = (s: Float32Array, q: NoOvo, tom: number, escala: number) => void

/** Põe o ovo: a luz da casca pela inclinação dela, a pintura, o brilho em meia-lua e a beira no tom fundo. */
export function porOvo(c: ContextoDoMovel, cena: Cena, o: Ovo, casca: Casca, pintura?: Pintura, projeta?: Projecao): Forma {
  const forma = formaDoOvo(o)
  const luz = luzNaCoisa(c.giro, o.ang)
  const m = norma(luz[0], luz[1])
  const [ux, uy] = [luz[0] / m, luz[1] / m]
  const rumo = Math.atan2(uy, ux)
  cena.partes.push(
    c.peca(forma, liso(casca.escada[3]), {
      bisel: 0,
      contorno: 0,
      semente: o.sem,
      projeta,
      textura: pintarNoLugar(o, (px, py, s, escala) => {
        const q = pontoNoOvo(o, px, py)
        const r = Math.min(q.r, 0.955)
        const cai = 1 / Math.sqrt(1 - r * r)
        const [gx, gy] = [((-o.b * q.u) / o.a) * cai, -q.v * cai]
        const olha = (q.u * o.b * ux + q.v * o.a * uy) / (norma(q.u * o.b, q.v * o.a) + 1e-6)
        const tom = limitar(3.2 + 0.74 * degrauDoPlano(luz, gx, gy) + 0.5 * ruido(px * 0.09 + o.sem, py * 0.09), 0, 6)
        porTom(s, casca.escada, tom)
        pintura?.(s, q, tom, escala)
        // A luz do piso, que volta e clareia de leve a barriga do lado de lá.
        tingir(s, casca.escada[3], 0.5 * passoSuave(0.3, 0.9, -olha) * firme(Math.abs(q.r - 0.87) * o.b - 0.055 * o.b, escala))
        let da = Math.atan2(q.v, q.u) - rumo
        da -= Math.round(da / (Math.PI * 2)) * Math.PI * 2
        const lua = Math.abs(da + 0.1) / 0.78
        if (lua < 1) tingir(s, casca.brilho, 0.94 * firme(Math.abs(q.r - 0.63 + 0.03 * lua) * o.b - 0.098 * o.b * (1 - lua * lua) ** 0.7, escala))
        tingir(s, casca.escada[0], (0.5 + 0.35 * passoSuave(0.3, -0.5, olha)) * firme((1 - q.r) * o.b - 0.9 - 0.5 * passoSuave(0.2, -0.6, olha), escala))
      }),
    }),
  )
  return forma
}

/** A sombra curta do ovo no chão: ele encosta em pouco piso, então a do pé é estreita e a do corpo vai solta. */
export function porSombraDoOvo(cena: Cena, forma: Forma, b: number): void {
  cena.sombras.push(contato(forma, 0.36), { forma, z: b * 0.95, forca: 0.3 })
}

// ---------- a casca de pintas ----------

interface Pinta {
  readonly u: number
  /** O ângulo em volta do eixo do ovo: 0 = o alto. */
  readonly volta: number
  /** O raio, em fração da meia largura. */
  readonly raio: number
}

const GRANDES = 7
const MIUDAS = 26

function sortearPintas(sem: number): Pinta[] {
  const pintas: Pinta[] = []
  for (let i = 0, k = 0; i < GRANDES + MIUDAS && k < 260; k += 1) {
    const grande = i < GRANDES
    // As grandes se juntam na ponta grossa; as miúdas vão até a fina.
    const u = -0.86 + 1.72 * hash(k, 1, sem) ** (grande ? 1.35 : 0.95)
    const volta = (hash(k, 2, sem) - 0.5) * 2.9
    const raio = grande ? 0.13 + 0.085 * hash(k, 3, sem) : 0.028 + 0.05 * hash(k, 3, sem) ** 2
    const longe = (p: Pinta): number => norma((p.u - u) * 1.3, p.volta - volta)
    if (pintas.some((p) => longe(p) < (p.raio + raio) * (grande ? 1.35 : 1.25) + 0.03)) continue
    pintas.push({ u, volta, raio })
    i += 1
  }
  return pintas
}

/** As pintas escuras, medidas na superfície: cada uma de feitio próprio, com a beira que morre na casca. */
export function pintasDe(o: Ovo, casca: Casca): Pintura {
  const pintas = sortearPintas(o.sem)
  return (s, q, tom, escala) => {
    const cintura = Math.sqrt(Math.max(0.02, 1 - q.u * q.u))
    const volta = Math.asin(limitar(q.v / cintura, -1, 1))
    const largo = o.b * (1 - AFINA * q.u) * cintura
    const torto = ruido(q.u * 4.2 + o.sem, volta * 3.4) * 0.09 * o.b
    let falta = Infinity
    for (const p of pintas) falta = Math.min(falta, norma((q.u - p.u) * o.a, (volta - p.volta) * largo) - p.raio * o.b)
    if (falta > 3) return
    // De lado, a pinta encurta: a beira dela é medida na tela, não na superfície.
    const deLado = Math.max(0.3, Math.cos(volta))
    const cor = misturar(casca.pinta, casca.escada[Math.round(tom)], 0.16)
    tingir(s, misturar(cor, casca.escada[Math.round(tom)], 0.55), 0.8 * firme((falta + torto - 0.9) * deLado, escala))
    tingir(s, cor, firme((falta + torto) * deLado, escala))
  }
}

export const montarOvoDeBicho: MontarMovel = (c, cena) =>
  noTamanho(c, cena, PEGADA_DO_OVO, (alvo) => {
    const o: Ovo = { x: 0, y: 0, ang: 0.5, a: 26, b: 19.4, sem: 21 }
    porSombraDoOvo(alvo, formaDoOvo(o), o.b)
    porOvo(c, alvo, o, VERDE, pintasDe(o, VERDE))
  })
