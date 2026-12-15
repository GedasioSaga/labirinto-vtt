/**
 * A BOCA DA CHAMINÉ (14/12/2026): o escuro de dentro dela, a fuligem que o vento levou para um lado e, na apagada, o
 * ninho de palha na beira e a teia (`chamineIndustrial.ts`).
 */
import { hash, type Rgb } from '../../../ruido'
import { capsula, elipse, type Forma } from '../formas'
import { ruido, type MaterialDaPeca, type Sombra, type Textura } from '../motor'
import type { Olhar, PecaNaVista } from '../tubosEmDuasVistas'
import { assentar, clarear, degrau, enferrujar, mistura, PISO_DE_AMEIXA, pintarTom, puxar, type TonsDoMetal } from '../doTubulao/chapa'
import { FULIGEM, quina } from '../doCorpoEmPe/chapaEmPe'
import { noOlhar, type Ponto3, type VistoNoCorpo } from '../doCorpoEmPe/corpo'

/** O rumo do vento na planta (comprimento 1): é para lá que a fuligem vai. */
export type Rumo = readonly [number, number]

/** Até onde a claridade desce pela boca (px do protótipo), e onde ficam as emendas de dentro (vezes isso). */
const CLARIDADE = 19
const EMENDAS_DE_DENTRO = [0.8, 1.9] as const
/** De cima, a parede de dentro aparece como se a boca afunilasse: quantos px de fundo a cada px para dentro. */
const FUNDO_POR_PX = 1.9

/** Rascunho de cor, reescrito a cada ponto (uma lista nova por pixel custava mais que a conta). */
const COR: [number, number, number] = [0, 0, 0]
function misturar(a: Rgb, b: Rgb, t: number): void {
  COR[0] = a[0] + (b[0] - a[0]) * t
  COR[1] = a[1] + (b[1] - a[1]) * t
  COR[2] = a[2] + (b[2] - a[2]) * t
}

export interface PedidoDaAlma {
  readonly altura: number
  readonly raio: number
  readonly olhar: Olhar
  readonly tons: TonsDoMetal
  readonly k: number
  readonly semente: number
  /** Quanto a fuligem cobre a parede de dentro (0 a 1). */
  readonly fuligem: number
  readonly porCima?: (x: number, y: number, s: Float32Array, escala: number) => void
}

/** O escuro de dentro: a parede ainda pega claridade perto da beira, e o resto some. */
export function almaDaBoca(p: PedidoDaAlma, mat: MaterialDaPeca): PecaNaVista {
  const cy = -p.olhar * p.altura
  const { raio, k, olhar, tons, porCima } = p
  const textura: Textura = (_u, _v, X, Y, peca, s, escala) => {
    const x = X
    const y = Y - cy
    const r = Math.sqrt(x * x + y * y)
    // De cima, o lado que olha para a luz é o de baixo à direita; na 3/4 só se vê a parede do fundo.
    const fundura = olhar === 0 ? Math.max(0, raio - r) * FUNDO_POR_PX : Math.max(0, y + Math.sqrt(Math.max(0, raio * raio - x * x)))
    const naLuz = olhar === 0 ? degrau(-0.5, 0.95, (x * 0.79 + y * 0.61) / (r || 1)) : 0.45 + 0.55 * degrau(-0.7, 0.7, x / raio)
    const volta = (olhar === 0 ? Math.atan2(x, y) : Math.asin(Math.max(-1, Math.min(1, x / raio)))) * raio
    puxar(s, PISO_DE_AMEIXA, 1)
    const claro = Math.exp(-fundura / (CLARIDADE * k)) * naLuz
    // Dali para o fundo não há mais parede que se veja.
    if (claro < 0.004) {
      if (porCima !== undefined) porCima(x, y, s, escala)
      return
    }
    const mancha = ruido(volta * 0.07 + peca.su, fundura * 0.04)
    misturar(tons.meio, tons.luz, claro)
    puxar(s, COR, Math.min(1, claro * 0.85 * (1 + mancha * 0.6)))
    const risca = degrau(0, 0.4, ruido(volta * 0.14 + peca.sv, fundura * 0.02))
    enferrujar(s, Math.min(1, claro * 1.6) * risca * 0.6, 0.45 + mancha, 0.3)
    for (const em of EMENDAS_DE_DENTRO) {
      const d = fundura - em * CLARIDADE * k
      const perto = Math.min(1, claro * 4)
      clarear(s, 1 - 0.4 * perto * quina(d, 1.6 * k))
      puxar(s, tons.luz, 0.45 * perto * quina(d - 2.6 * k, 1.5 * k))
    }
    puxar(s, FULIGEM, p.fuligem * (0.2 + 0.5 * degrau(-0.3, 0.3, mancha)) * Math.min(1, claro * 3))
    // O fundo fica no escuro mais fundo que a casa deixa; só a parede clara assenta como o resto do ferro.
    const r0 = s[0]
    const g0 = s[1]
    const b0 = s[2]
    assentar(s)
    const firme = Math.min(1, claro * 2.5)
    s[0] = r0 + (s[0] - r0) * firme
    s[1] = g0 + (s[1] - g0) * firme
    s[2] = b0 + (s[2] - b0) * firme
    if (porCima !== undefined) porCima(x, y, s, escala)
  }
  return { forma: elipse(0, cy, raio, raio), mat, o: { bisel: 0, contorno: 0.2, metal: 0, semente: p.semente, textura } }
}

/** Quanto a fuligem pousou num ponto do alto da chaminé: um leque para o lado do vento, de beira esfiapada. */
export function fuligemDoVento(vento: Rumo, v: VistoNoCorpo, k: number): number {
  const lado = v.ux * vento[0] + v.uy * vento[1]
  const fiapo = ruido(v.ux * 4.5 + 3, v.uy * 4.5 + (v.r * 0.02) / k) * 0.5
  return degrau(0.34, 0.92, lado + fiapo)
}

/** A fuligem que caiu no chão, do lado do vento: um leque que se esfiapa e some. */
export function fuligemNoChao(vento: Rumo, k: number): Sombra {
  const [vx, vy] = vento
  const leque: Forma = capsula(vx * 62 * k, vy * 62 * k, vx * 78 * k, vy * 78 * k, 30 * k)
  const suave = 9 * k
  return {
    forma: {
      b: leque.b,
      d(x, y) {
        const doLeque = leque.d(x, y)
        if (doLeque > suave) return doLeque
        // Cada fiapo vai até onde o ruído deixa, a partir da boca.
        const r = Math.sqrt(x * x + y * y)
        const lado = (y * vx - x * vy) / r
        const fiapo = ruido(lado * 9 + 5, 1.5) * 34 * k + ruido(lado * 23, (r * 0.03) / k) * 14 * k
        return Math.max(doLeque + 4 * k, r - 93 * k - fiapo)
      },
    },
    z: 0,
    suave,
    forca: 0.3,
  }
}

// ---------- o abandono ----------

const FIO_DA_TEIA: Rgb = [0xb4, 0xa8, 0xb4]
const RAIOS_DA_TEIA = 7

/** A teia num canto da boca: os fios de apoio partem de um ponto da beira, e os de través fazem barriga entre eles. */
export function teiaNaBoca(raio: number, canto: number, k: number): (x: number, y: number, s: Float32Array, escala: number) => void {
  const [cx, cy] = [Math.cos(canto) * raio * 0.98, Math.sin(canto) * raio * 0.98]
  const abertura = 1.35
  const alcance = raio * 1.02
  return (x, y, s, escala) => {
    const dx = x - cx
    const dy = y - cy
    const r = Math.sqrt(dx * dx + dy * dy)
    if (r > alcance) return
    let a = Math.atan2(dy, dx) - (canto + Math.PI)
    a -= Math.round(a / (Math.PI * 2)) * Math.PI * 2
    if (Math.abs(a) > abertura / 2 + 0.03) return
    const passo = abertura / (RAIOS_DA_TEIA - 1)
    const q = (a + abertura / 2) / passo
    const meia = Math.max(0.28 * k, 0.5 / escala)
    const doRaio = Math.abs(q - Math.round(q)) * passo * r
    let fio = quina(doRaio, meia)
    // O fio de través afunda no meio de cada gomo.
    const barriga = Math.sin((q - Math.floor(q)) * Math.PI)
    const volta = (r + barriga * 0.07 * r) / alcance
    for (const em of [0.3, 0.46, 0.62, 0.78, 0.92]) {
      const rasgada = hash(Math.floor(q), Math.round(em * 100), 77) < 0.16
      if (!rasgada) fio = Math.max(fio, quina((volta - em) * alcance, meia) * 0.85)
    }
    puxar(s, FIO_DA_TEIA, fio * 0.55 * degrau(1, 0.6, r / alcance + 0.1))
  }
}

const PALHA_ESCURA: Rgb = [0x5c, 0x4a, 0x3a]
const PALHA: Rgb = [0x84, 0x70, 0x56]
const PALHA_CLARA: Rgb = [0xae, 0x98, 0x7a]
const OVO: Rgb = [0xb6, 0xae, 0xa6]

/** O ninho de palha pousado na beira: o anel trançado, o fundo escuro com dois ovos, e os gravetos que sobram. */
export function ninhoDePalha(p: Ponto3, raio: number, olhar: Olhar, k: number, mat: MaterialDaPeca, semente: number): PecaNaVista[] {
  const [cx, cy] = noOlhar(p, olhar)
  const fundo = raio * 0.5
  const graveto = (i: number): PecaNaVista => {
    const a = hash(i, 1, semente) * Math.PI * 2
    const vira = (hash(i, 2, semente) - 0.5) * 1.1
    const [x0, y0] = [cx + Math.cos(a) * raio * 0.7, cy + Math.sin(a) * raio * 0.64]
    const l = raio * (0.42 + 0.34 * hash(i, 3, semente))
    const claro = hash(i, 4, semente)
    return {
      forma: capsula(x0, y0, x0 + Math.cos(a + vira) * l, y0 + Math.sin(a + vira) * l, 0.62 * k),
      mat,
      o: {
        bisel: 0,
        contorno: 0.3,
        metal: 0,
        semente: semente + 20 + i,
        textura: (_u, _v, _x, _y, _q, s) => {
          puxar(s, mistura(PALHA_ESCURA, PALHA_CLARA, 0.25 + 0.6 * claro), 1)
          assentar(s)
        },
      },
    }
  }
  const anel: PecaNaVista = {
    forma: elipse(cx, cy, raio, raio * 0.92),
    mat,
    o: {
      bisel: 0,
      contorno: 0.3,
      metal: 0,
      semente,
      projeta: { dist: 3.4 * k, forca: 0.4, suave: 1.4 * k },
      textura: (_u, _v, X, Y, peca, s) => {
        const [dx, dy] = [X - cx, (Y - cy) / 0.92]
        const r = Math.sqrt(dx * dx + dy * dy)
        const a = Math.atan2(dy, dx)
        // A palha corre em volta, torta: o ruído muda muito de través e pouco ao comprido.
        const fio = ruido(r * 1.5 / k + a * 2.4 + peca.su, a * 3.2) + ruido(r * 0.9 / k - a * 3.1, a * 2.1 + peca.sv) * 0.8
        const noAnel = (r - fundo) / (raio - fundo)
        if (noAnel < 0) {
          puxar(s, mistura(PALHA_ESCURA, PALHA, 0.2 + fio * 0.4), 1)
          clarear(s, 0.7 + 0.25 * degrau(-1, 1, (dx + dy) / fundo))
        } else {
          const alto = Math.sqrt(Math.max(0, 1 - (noAnel * 2 - 1) ** 2))
          const tomba = (noAnel * 2 - 1) / Math.max(0.2, 1)
          const direta = 0.62 * alto + tomba * (-0.62 * dx - 0.48 * dy) / (r || 1)
          puxar(s, mistura(PALHA_ESCURA, PALHA_CLARA, Math.max(0, Math.min(1, 0.36 + direta * 0.6 + fio * 0.7))), 1)
        }
        assentar(s)
      },
    },
  }
  const ovo = (dx: number, dy: number, i: number): PecaNaVista => ({
    forma: elipse(cx + dx * raio, cy + dy * raio, 2.5 * k, 3.1 * k),
    mat,
    o: {
      bisel: 2.2 * k,
      contorno: 0.24,
      metal: 0,
      semente: semente + 40 + i,
      projeta: { dist: 1.2 * k, forca: 0.4, suave: 0.7 },
      textura: (_u, _v, _x, _y, _q, s) => puxar(s, OVO, 1),
    },
  })
  return [...Array.from({ length: 7 }, (_, i) => graveto(i)), anel, ovo(-0.16, 0.04, 0), ovo(0.17, -0.06, 1)]
}

const SUJA = new Float32Array(3)

/** A fuligem pousada no ferro ou no tijolo: o escuro dela, com um resto do tom do ferro por baixo. */
export function pintarFuligem(s: Float32Array, quanto: number, tons: TonsDoMetal, direta: number): void {
  if (quanto <= 0.01) return
  pintarTom(tons, direta * 0.5, SUJA)
  for (let i = 0; i < 3; i += 1) s[i] += (FULIGEM[i] * 0.72 + SUJA[i] * 0.28 - s[i]) * quanto
}
