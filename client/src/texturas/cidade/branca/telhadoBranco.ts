/**
 * O TELHADO BRANCO (P46), com a conta do protótipo: a casa cúbica com terraço, a cúpula, o cone, a abóbada e o armazém. Sai como imagem no
 * nível pedido, do mesmo jeito do telhado de telha: níveis, sombra e carimbo do pintor da cidade seguem sem saber a diferença.
 * Tudo é distância até uma forma, por isso fica nítido em qualquer zoom.
 */
import { caixaDosPontos, comprimento, entre, mistura, sorte, suave, type Cantos, type Ponto } from '../../../regras/cidade/contas'
import type { Cor, VesteDaCasa } from '../../../regras/cidade/estilo'
import { ruido } from '../../../regras/cidade/mar/curvas'
import type { TelhadoDoNivel } from '../imagemDoNivel'
import { PX } from '../medida'
import { CAL, OURO, SX, SY, TOM, daCor, naSombra, pinta, quadro } from './tom'

export interface TintasDaCasa {
  readonly parede: Cor
  readonly tinta: Cor
}

/** Os pisos do terraço: cal, barro lavado, pedra, areia e lajota rosada. */
const PISOS: readonly Cor[] = [[238, 234, 224], [230, 219, 199], [222, 219, 211], [234, 224, 205], [226, 205, 185]]
const PARAPEITO = 0.24
const AGUA_DA_PISCINA: Cor = [92, 190, 200]
const FOLHA: Cor = [92, 124, 78]
const FLORES: readonly Cor[] = [[204, 74, 118], [196, 58, 62], [224, 122, 158]]
const LARGURA_DA_ABOBADA = 3
const BRILHO: Cor = [255, 252, 244]
const TRACO: Cor = [112, 118, 138]
const LADRILHO = 0.62
const VOLTA = Math.PI * 2

// ---------------------------------------------------------------- o desenho de uma casa

interface Volume {
  readonly u0: number
  readonly v0: number
  readonly u1: number
  readonly v1: number
  readonly z: number
  readonly faixa: boolean
  readonly piso: Cor
  readonly ladrilho?: boolean
  readonly cupulinha?: boolean
}

interface Redondo {
  readonly forma: 'cone' | 'cupula'
  readonly u: number
  readonly v: number
  readonly r: number
  /** A casa inteira é redonda. */
  readonly so: boolean
}

export type CoisaDoTerraco = { readonly p: Ponto } & (
  | { readonly tipo: 'vaso'; readonly r: number; readonly flor: number }
  | { readonly tipo: 'varal'; readonly giro: number; readonly comp: number; readonly sorte: number }
  | { readonly tipo: 'piscina' | 'latada'; readonly giro: number; readonly meia: Ponto }
  | { readonly tipo: 'cadeira'; readonly giro: number }
  | { readonly tipo: 'sol'; readonly giro: number; readonly r: number; readonly listra: boolean }
)

/** Volumes, redondos e coisas do terraço, em casas a partir do canto A (u ao longo da frente, v para dentro). */
interface Desenho {
  readonly volumes: readonly Volume[]
  readonly redondo: Redondo | null
  readonly abobada: { readonly ao: 'u' | 'v'; readonly quantas: number; readonly azul: boolean } | null
  readonly coisas: readonly CoisaDoTerraco[]
}

const pisoDaSorte = (q: number): Cor => PISOS[Math.floor(q * PISOS.length)]

function desenhoDaCasa(veste: VesteDaCasa, w: number, d: number): Desenho {
  const q = (k: number): number => sorte(141, veste.h, k)
  const menor = Math.min(w, d)
  const { forma } = veste
  const base: Volume = { u0: 0, v0: 0, u1: w, v1: d, z: 0, faixa: veste.faixa, piso: pisoDaSorte(q(0)), ladrilho: q(1) < 0.45 }
  const semNada: Desenho = { volumes: [base], redondo: null, abobada: null, coisas: [] }
  if (forma === 'armazem') return { ...semNada, abobada: { ao: 'v', quantas: Math.max(2, Math.round(w / LARGURA_DA_ABOBADA)), azul: true } }
  if (forma === 'abobada') {
    const ao = w >= d ? 'u' : 'v'
    return { ...semNada, abobada: { ao, quantas: Math.max(1, Math.round((ao === 'u' ? d : w) / LARGURA_DA_ABOBADA)), azul: q(2) < 0.22 } }
  }
  if (forma === 'cone' || forma === 'cupula') {
    const r = forma === 'cone' ? menor / 2 - 0.12 : menor * 0.35
    const folga = forma === 'cone' ? r + 0.1 : r + 0.55
    // Na planta comprida o redondo fica numa ponta e o resto é um corpo baixo.
    const [su, sv] = [Math.max(0, w - folga * 2), Math.max(0, d - folga * 2)]
    const [u, v] = [folga + su * (q(3) < 0.5 ? 0 : 1), folga + sv * (q(4) < 0.5 ? 0 : 1)]
    return { ...semNada, redondo: { forma, u: forma === 'cupula' && su < 1 ? w / 2 : u, v: forma === 'cupula' && sv < 1 ? d / 2 : v, r, so: forma === 'cone' && Math.max(su, sv) < 1.4 } }
  }
  // O andar de cima ocupa uma ponta da casa; o que sobra é o terraço.
  const volumes = [base]
  let livre: readonly [number, number, number, number] = [0, 0, w, d]
  if (menor >= 3.4) {
    const parte = 0.34 + q(5) * 0.22
    const naFrente = q(6) < 0.5
    const deitado = w >= d ? q(7) < 0.75 : q(7) < 0.25
    const recuo = q(8) < 0.4 ? 1 + q(9) : 0
    const [deUmLado, doOutro] = q(14) < 0.5 ? [recuo, 0] : [0, recuo]
    const alto = { z: 0.75 + q(10) * 0.7, faixa: q(11) < 0.4, piso: pisoDaSorte(q(12)), ladrilho: q(13) < 0.3 }
    let c: Volume
    if (deitado) {
      const corte = w * parte
      c = { ...alto, u0: naFrente ? 0 : w - corte, u1: naFrente ? corte : w, v0: deUmLado, v1: d - doOutro }
      livre = naFrente ? [corte, 0, w, d] : [0, 0, w - corte, d]
    } else {
      const corte = d * parte
      c = { ...alto, v0: naFrente ? 0 : d - corte, v1: naFrente ? corte : d, u0: deUmLado, u1: w - doOutro }
      livre = naFrente ? [0, corte, w, d] : [0, 0, w, d - corte]
    }
    volumes.push(c)
    // A casinha da escada, por cima do andar de cima.
    if (q(15) < 0.5 && menor >= 4.6) {
      const [cu, cv] = [mistura(c.u0 + 0.9, c.u1 - 0.9, q(16)), mistura(c.v0 + 0.9, c.v1 - 0.9, q(17))]
      volumes.push({ u0: cu - 0.62, u1: cu + 0.62, v0: cv - 0.62, v1: cv + 0.62, z: c.z + 0.6, faixa: q(18) < 0.3, piso: PISOS[0], cupulinha: q(19) < 0.4 })
    }
  }
  return { ...semNada, volumes, coisas: coisasDoTerraco(livre, veste.terraco, q) }
}

function coisasDoTerraco([u0, v0, u1, v1]: readonly [number, number, number, number], cheio: boolean, q: (k: number) => number): CoisaDoTerraco[] {
  const [a, b, c, e] = [u0 + PARAPEITO + 0.2, v0 + PARAPEITO + 0.2, u1 - PARAPEITO - 0.2, v1 - PARAPEITO - 0.2]
  const [w, d] = [c - a, e - b]
  if (Math.min(w, d) < 0.7) return []
  const coisas: CoisaDoTerraco[] = []
  const deitado = w >= d
  /** `t` ao comprido do terraço, `s` de través, de 0 a 1. */
  const em = (t: number, s: number): Ponto => (deitado ? [a + w * t, b + d * s] : [a + w * s, b + d * t])
  const giro = deitado ? 0 : Math.PI / 2
  const [longo, curto] = [Math.max(w, d), Math.min(w, d)]
  const vaso = (t: number, s: number, k: number): void => { coisas.push({ tipo: 'vaso', p: em(t, s), r: 0.2 + q(k) * 0.12, flor: Math.floor(q(k + 1) * 4) }) }
  if (q(30) < 0.8) vaso(0.05, 0.08, 31)
  if (q(33) < 0.55) vaso(0.95, 0.92, 34)
  if (!cheio) {
    if (longo > 2 && q(36) < 0.5) coisas.push({ tipo: 'varal', p: em(0.5, 0.5), giro, comp: Math.min(3, longo * 0.8), sorte: q(37) })
    return coisas
  }
  const virado = q(38) < 0.5
  const ponta = (t: number): number => (virado ? 1 - t : t)
  if (longo >= 3 && curto >= 1.7 && q(39) < 0.6) {
    const [pw, pd] = [Math.min(2.6, longo * 0.46), Math.min(1.7, curto * 0.66)]
    coisas.push({ tipo: 'piscina', p: em(ponta(0.28), 0.5), giro, meia: [pw / 2, pd / 2] })
    for (const k of [0, 1]) if (longo * 0.44 > 0.8 + k * 0.85) coisas.push({ tipo: 'cadeira', p: em(ponta(0.64 + (k * 0.85) / longo), 0.42), giro: giro + Math.PI / 2 })
    if (longo > 4) coisas.push({ tipo: 'sol', p: em(ponta(0.93), 0.6), r: 0.72, listra: q(40) < 0.5, giro: q(41) * 3 })
    return coisas
  }
  if (longo > 2.6 && curto > 1.2 && q(42) < 0.4) coisas.push({ tipo: 'latada', p: em(ponta(0.24), 0.5), giro, meia: [Math.min(1.1, longo * 0.22), curto / 2] })
  coisas.push({ tipo: 'sol', p: em(ponta(longo > 2.6 ? 0.68 : 0.5), 0.5), r: Math.min(0.95, curto * 0.46), listra: q(43) < 0.5, giro: q(44) * 3 })
  if (longo > 3.4) coisas.push({ tipo: 'cadeira', p: em(ponta(0.93), 0.45), giro: giro + Math.PI / 2 })
  return coisas
}

// ---------------------------------------------------------------- a imagem

/** O que cada forma precisa saber da casa. O desenho é girado, a luz não: `sx, sy` é o rumo da sombra visto de dentro dela. */
export interface LuzDaCasa {
  readonly tinta: Cor
  readonly claro: Cor
  readonly sx: number
  readonly sy: number
  /** O lado de um pixel, em casas. */
  readonly u: number
}

/** O telhado com esta veste num nível, com a cor já vezes a opacidade. */
export function pintarTelhadoBranco(cantos: Cantos, veste: VesteDaCasa, nivel: number, { parede, tinta }: TintasDaCasa): TelhadoDoNivel {
  const u = 2 ** nivel / PX
  const [A, B, , D] = cantos
  const [w, d] = [comprimento(B[0] - A[0], B[1] - A[1]), comprimento(D[0] - A[0], D[1] - A[1])]
  const [ux, uy, vx, vy] = [(B[0] - A[0]) / w, (B[1] - A[1]) / w, (D[0] - A[0]) / d, (D[1] - A[1]) / d]
  const desenho = desenhoDaCasa(veste, w, d)
  // Cada tinta desbotou do seu jeito: o azul igual em toda porta parece plástico.
  const [sol, cinza, caiada] = [0.94 + sorte(149, veste.h) * 0.18, 0.08 + sorte(150, veste.h) * 0.2, 0.965 + sorte(142, veste.h) * 0.07]
  const media = (tinta[0] + tinta[1] + tinta[2]) / 3 + 26
  const casa: LuzDaCasa = { u, sx: SX * ux + SY * uy, sy: SX * vx + SY * vy, claro: daCor(parede, (v) => v * caiada), tinta: daCor(tinta, (v) => mistura(v * sol, media, cinza)) }
  const caixa = caixaDosPontos(cantos, 0.1)
  const [x, y] = [Math.floor(caixa[0] / u), Math.floor(caixa[1] / u)]
  const [L, H] = [Math.ceil(caixa[2] / u) - x, Math.ceil(caixa[3] / u) - y]
  const px = new Uint8ClampedArray(L * H * 4)
  for (let j = 0; j < H; j += 1) {
    for (let i = 0; i < L; i += 1) {
      const [X, Y] = [(x + i + 0.5) * u - A[0], (y + j + 0.5) * u - A[1]]
      const [pu, pv] = [X * ux + Y * uy, X * vx + Y * vy]
      const daBeira = desenho.redondo?.so === true ? desenho.redondo.r + 0.1 - comprimento(pu - desenho.redondo.u, pv - desenho.redondo.v) : Math.min(pu, pv, w - pu, d - pv)
      const a = entre(daBeira / u + 0.5, 0, 1)
      if (a <= 0) continue
      pixelDaCasa(casa, desenho, w, d, pu, pv, daBeira)
      const o = (j * L + i) * 4
      for (let k = 0; k < 3; k += 1) px[o + k] = Math.min(255, TOM[k]) * a
      px[o + 3] = a * 255
    }
  }
  return { L, A: H, x, y, px }
}

function pixelDaCasa(casa: LuzDaCasa, { volumes, redondo, abobada, coisas }: Desenho, w: number, d: number, u: number, v: number, daBeira: number): void {
  if (abobada !== null) abobadas(casa, abobada, w, d, u, v)
  else if (redondo?.so !== true) blocos(casa, volumes, u, v)
  for (const c of coisas) coisaDoTerraco(casa, c, u, v)
  if (redondo?.forma === 'cone') cone(casa, redondo, u, v)
  else if (redondo !== null) cupula(casa, redondo, u, v)
  // O traço é um tom escuro e azulado do próprio branco, nunca preto.
  pinta(TRACO, 1, (1 - suave(0.02, 0.05 + casa.u, daBeira)) * 0.5)
}

const dentroDe = (b: Volume, x: number, y: number): number => Math.min(x - b.u0, y - b.v0, b.u1 - x, b.v1 - y)

/** Os cubos da casa: parapeito claro (ou da cor), o piso mais baixo dentro dele e a sombra do que é mais alto. */
function blocos(casa: LuzDaCasa, volumes: readonly Volume[], u: number, v: number): void {
  const { sx, sy, tinta, claro, u: passo } = casa
  let topo = volumes[0]
  for (const b of volumes) if (b.z > topo.z && dentroDe(b, u, v) > 0) topo = b
  const e = dentroDe(topo, u, v)
  if (topo.cupulinha === true) {
    pinta(claro, 1.02, 1)
    bola(casa, (topo.u0 + topo.u1) / 2, (topo.v0 + topo.v1) / 2, 0.5, u, v)
  } else if (e < PARAPEITO) {
    // O lado do parapeito que olha para o sol brilha; o de costas esfria.
    const deQue = Math.abs(e - (u - topo.u0)) < 1e-6 ? -sx : Math.abs(e - (topo.u1 - u)) < 1e-6 ? sx : Math.abs(e - (v - topo.v0)) < 1e-6 ? -sy : sy
    const luz = 1.03 + deQue * 0.05
    pinta(topo.faixa ? tinta : claro, topo.faixa ? luz * (1.02 + ruido(u * 3, v * 3) * 0.12) : luz, 1)
    pinta(BRILHO, 1, (1 - suave(0, 0.07 + passo, Math.abs(e - 0.06))) * (topo.faixa ? 0.16 : 0.5))
  } else pisoDoTerraco(casa, topo, e, u, v)
  for (const b of volumes) {
    if (b.z <= topo.z) continue
    const alto = (b.z - topo.z) * 0.95
    const f = Math.max(dentroDe(b, u - sx * alto, v - sy * alto), dentroDe(b, u - sx * alto * 0.6, v - sy * alto * 0.6), dentroDe(b, u - sx * alto * 0.25, v - sy * alto * 0.25))
    naSombra(suave(-0.05, 0.05 + passo, f) * 0.5)
  }
}

const JUNTA: Cor = [150, 142, 130]
function pisoDoTerraco({ sx, sy, claro, u: passo }: LuzDaCasa, topo: Volume, e: number, u: number, v: number): void {
  const comLadrilho = topo.ladrilho === true
  const daJunta = (k: number): number => Math.abs(((k / LADRILHO) % 1) - 0.5)
  const largo = ruido(u * 0.7 + topo.z * 9, v * 0.7)
  const ladrilho = comLadrilho ? (sorte(143, Math.floor(u / LADRILHO), Math.floor(v / LADRILHO)) - 0.5) * 0.05 : 0
  pinta(topo.piso, 0.985 + largo * 0.09 + ladrilho + ruido(u * 6, v * 6) * 0.035, 1)
  if (comLadrilho) pinta(JUNTA, 1, (1 - suave(0.02, 0.05 + passo, Math.min(daJunta(u), daJunta(v)) * LADRILHO)) * 0.2 * entre(1.4 - passo * 9, 0, 1))
  // O parapeito joga sombra para dentro, do lado da luz.
  const alcance = 0.5
  const recuado = Math.min(dentroDe(topo, u - sx * alcance, v - sy * alcance), dentroDe(topo, u - sx * alcance * 0.5, v - sy * alcance * 0.5)) - PARAPEITO
  naSombra((1 - suave(-0.05, 0.05 + passo, recuado)) * 0.44)
  pinta(claro, 0.9, (1 - suave(0, 0.05 + passo, e - PARAPEITO)) * 0.4)
}

const NERVURA: Cor = [236, 238, 236]
/** Arcos deitados lado a lado: a curva dá a luz. O branco esfria do lado da sombra, o azul do armazém tem as nervuras. */
function abobadas({ sx, sy, tinta, claro, u: passo }: LuzDaCasa, { ao, quantas, azul }: NonNullable<Desenho['abobada']>, w: number, d: number, u: number, v: number): void {
  const [s, t, comp, larg, sol] = ao === 'u' ? [u, v, w, d, sy] : [v, u, d, w, sx]
  const cada = larg / quantas
  const c = ((t / cada) % 1) * 2 - 1
  const curva = Math.sqrt(Math.max(0, 1 - c * c * 0.92))
  const luz = (azul ? 0.74 : 0.8) + curva * (azul ? 0.36 : 0.23) - c * sol * (azul ? 0.36 : 0.16)
  pinta(azul ? tinta : claro, luz * (1 + ruido(s * 1.1, t * 3) * 0.08), 1)
  naSombra(entre(c * sol - 0.1, 0, 1) * (azul ? 0.22 : 0.42))
  if (azul) pinta(NERVURA, 1, (1 - suave(0.02, 0.05 + passo, Math.abs(((s / 1.1) % 1) - 0.5) * 1.1)) * 0.2 * entre(1.3 - passo * 6, 0, 1))
  // A calha funda entre dois arcos e a empena branca nas pontas.
  naSombra((1 - suave(0.03, 0.16 + passo, (1 - Math.abs(c)) * cada * 0.5)) * 0.5)
  pinta(BRILHO, 1, (1 - suave(0.05, 0.3, Math.abs(c + sol * 0.42))) * (azul ? 0.2 : 0.3))
  const empena = 1 - suave(0.3, 0.3 + passo, Math.min(s, comp - s))
  if (empena > 0) pinta(claro, 1.04, empena)
  else {
    const solDaPonta = ao === 'u' ? sx : sy
    const daSombra = solDaPonta > 0 ? s : comp - s
    naSombra((1 - suave(0.3, 0.72, daSombra)) * 0.34 * Math.abs(solDaPonta))
  }
}

/** Meia esfera com gomos e luz de cima à esquerda. */
export function bola({ sx, sy, tinta, u: passo }: LuzDaCasa, cu: number, cv: number, r: number, u: number, v: number): void {
  const [x, y] = [(u - cu) / r, (v - cv) / r]
  const f = comprimento(x, y)
  if (f > 1 + passo / r) return
  const z = Math.sqrt(Math.max(0, 1 - f * f))
  const luz = 0.62 + entre(-(x * sx + y * sy) * 0.52 + z * 0.48, -0.2, 0.8) * 0.82
  const cobre = 1 - suave(-passo / r, passo / r, f - 1)
  const a = (Math.atan2(y, x) / VOLTA) * 12
  const gomo = Math.abs(a - Math.floor(a) - 0.5) * 2
  pinta(tinta, luz * (1 - 0.1 * suave(0.82, 1, gomo) * entre(f * 2 - 0.3, 0, 1)), cobre)
  pinta(BRILHO, 1, (1 - suave(0.02, 0.4, comprimento(x + sx * 0.42, y + sy * 0.42))) * 0.5 * cobre)
}

export function cupula(casa: LuzDaCasa, { u: cu, v: cv, r }: Pick<Redondo, 'u' | 'v' | 'r'>, u: number, v: number): void {
  const { sx, sy, claro, u: passo } = casa
  const f = comprimento(u - cu, v - cv)
  const tambor = r + 0.3
  const naSombraDe = (k: number): number => comprimento(u - cu - sx * k, v - cv - sy * k) - tambor + k * 0.12
  if (f > tambor) naSombra((1 - suave(-0.06, 0.06 + passo, Math.min(naSombraDe(0.45), naSombraDe(0.85), naSombraDe(1.25)))) * 0.5)
  const contra = (u - cu) * sx + (v - cv) * sy
  pinta(claro, 1.03 - contra * (0.12 / r), 1 - suave(tambor - passo, tambor + passo * 0.5, f))
  pinta(OURO, 1.06 - contra * (0.3 / r), (1 - suave(r + 0.1 - passo * 0.5, r + 0.1 + passo * 0.5, f)) * 0.95)
  bola(casa, cu, cv, r, u, v)
  lanternim(casa, cu, cv, Math.min(0.34, r * 0.2), u, v)
}

/** O bloquinho branco com a ponta dourada, no alto de cúpula e de cone. */
export function lanternim({ sx, sy, u: passo }: LuzDaCasa, cu: number, cv: number, r: number, u: number, v: number): void {
  const f = comprimento(u - cu, v - cv)
  const naSombraDe = (k: number): number => comprimento(u - cu - sx * r * k, v - cv - sy * r * k)
  naSombra((1 - suave(r * 0.7, r * 1.3 + passo, Math.min(naSombraDe(1.6), naSombraDe(0.8)))) * 0.42)
  pinta(CAL, 1.02 - ((u - cu) * sx + (v - cv) * sy) * (0.2 / r), 1 - suave(r - passo * 0.5, r + passo * 0.5, f))
  pinta(OURO, 1.12, 1 - suave(r * 0.42, r * 0.5 + passo * 0.5, f))
}

/** O cone de doze águas, com o beiral para fora da torre branca e o friso dourado. */
export function cone(casa: LuzDaCasa, { u: cu, v: cv, r, so }: Omit<Redondo, 'forma'>, u: number, v: number): void {
  const { sx, sy, tinta, u: passo } = casa
  const [x, y] = [u - cu, v - cv]
  const f = comprimento(x, y)
  if (!so && f > r) {
    const naSombraDe = (k: number): number => comprimento(x - sx * k, y - sy * k) - r + k * 0.2
    naSombra((1 - suave(-0.06, 0.06 + passo, Math.min(naSombraDe(0.5), naSombraDe(1), naSombraDe(1.5)))) * 0.5)
  }
  const cobre = 1 - suave(r - passo * 0.6, r + passo * 0.6, f)
  if (cobre <= 0 && !so) return
  if (so) pinta(casa.claro, 1, 1)
  const fatia = Math.floor((Math.atan2(y, x) / VOLTA) * 12)
  const eixo = ((fatia + 0.5) / 12) * VOLTA
  const sol = -(Math.cos(eixo) * sx + Math.sin(eixo) * sy)
  const fiada = f / 0.34
  const luz = 0.98 + sol * 0.34 + (sorte(144, fatia + 20, Math.floor(fiada)) - 0.5) * 0.07 - 0.14 * suave(0.78, 1, fiada - Math.floor(fiada)) * entre(1.3 - passo * 8, 0, 1)
  pinta(tinta, luz, cobre)
  pinta(BRILHO, 1, (1 - suave(0, 0.5, Math.abs(f - r * 0.5) / r)) * Math.max(0, sol - 0.55) * 0.5 * cobre)
  pinta(OURO, 1.02 + sol * 0.22, (1 - suave(0.05, 0.08 + passo * 0.5, Math.abs(f - r + 0.12))) * 0.9)
  lanternim(casa, cu, cv, Math.min(0.36, r * 0.15), u, v)
}

// ---------------------------------------------------------------- o que há no terraço

const PANOS: readonly (Cor | null)[] = [[246, 243, 236], null, [214, 122, 104], [240, 214, 150]]
const LONA: Cor = [244, 241, 232]
const FIO: Cor = [120, 112, 104]

export function coisaDoTerraco(casa: LuzDaCasa, c: CoisaDoTerraco, u: number, v: number): void {
  const { sx, sy, tinta } = casa
  const aa = Math.max(0.03, casa.u * 0.7)
  const [dx, dy] = [u - c.p[0], v - c.p[1]]
  if (Math.abs(dx) > 2.4 || Math.abs(dy) > 2.4) return
  if (c.tipo === 'vaso') {
    vaso(c, dx, dy, sx, sy, aa)
    return
  }
  const [co, si] = [Math.cos(c.giro), Math.sin(c.giro)]
  const [x, y] = [dx * co + dy * si, dy * co - dx * si]
  const [lx, ly] = [sx * co + sy * si, sy * co - sx * si]
  switch (c.tipo) {
    case 'piscina': return piscina(c.meia, x, y, lx, ly, aa)
    case 'cadeira':
      naSombra((1 - suave(0, 0.08 + aa, quadro(x - lx * 0.14, y - ly * 0.14, 0.6, 0.26, 0.06))) * 0.36)
      pinta(LONA, 1.02, 1 - suave(-aa, aa, quadro(x, y, 0.6, 0.26, 0.06)))
      return pinta(tinta, 1.12, (1 - suave(-aa, aa, quadro(x + 0.06, y, 0.46, 0.18, 0.05))) * (x > 0.24 ? 0.55 : 0.9))
    case 'varal': return varal(tinta, c, x, y, aa)
    case 'latada': return latada(tinta, c.meia, x, y, lx, ly, aa)
    case 'sol': return guardaSol(tinta, c, x, y, lx, ly, aa)
  }
}

function vaso({ r, flor }: { readonly r: number; readonly flor: number }, dx: number, dy: number, sx: number, sy: number, aa: number): void {
  const f = comprimento(dx, dy)
  if (f > r * 2 + 0.4) return
  naSombra((1 - suave(r * 0.7, r * 1.1 + aa, comprimento(dx - sx * 0.2, dy - sy * 0.2))) * 0.4)
  const folha = r * (0.86 + ruido(dx * 9, dy * 9 + r * 50) * 0.5)
  pinta(FOLHA, 0.95 + ruido(dx * 14, dy * 14) * 0.7 - (dx * sx + dy * sy) * 0.7, 1 - suave(folha - aa, folha + aa, f))
  if (flor < FLORES.length) pinta(FLORES[flor], 1.05, (1 - suave(folha - aa, folha, f)) * suave(0.02, 0.16, ruido(dx * 11 + 5, dy * 11)))
}

const BEIRA_DA_PISCINA: Cor = [240, 236, 224]
const ESPUMA: Cor = [246, 250, 248]
function piscina([mx, my]: Ponto, x: number, y: number, lx: number, ly: number, aa: number): void {
  const f = quadro(x, y, mx, my, 0.22)
  pinta(BEIRA_DA_PISCINA, 1.03, 1 - suave(0.16 - aa, 0.16 + aa, f))
  const agua = 1 - suave(-aa, aa, f)
  if (agua <= 0) return
  pinta(AGUA_DA_PISCINA, 0.98 + ruido(x * 2.2, y * 3.1) * 0.24 - f * 0.05, agua)
  naSombra((1 - suave(-0.02, 0.06, -quadro(x - lx * 0.2, y - ly * 0.2, mx, my, 0.22))) * 0.34 * agua)
  pinta(ESPUMA, 1, (1 - suave(0.02, 0.06, Math.abs(ruido(x * 1.8 + 7, y * 2.4)))) * 0.24 * agua)
}

function varal(tinta: Cor, { comp, sorte: semente }: { readonly comp: number; readonly sorte: number }, x: number, y: number, aa: number): void {
  if (Math.abs(x) > comp / 2 + 0.1 || Math.abs(y) > 0.6) return
  const peca = Math.floor((x + comp / 2) / 0.46)
  const m = (x + comp / 2) / 0.46 - peca - 0.5
  const h = sorte(145, Math.floor(semente * 9999), peca)
  if (h < 0.75 && Math.abs(x) < comp / 2) {
    const pano = Math.max(Math.abs(m) * 0.46 - 0.18, Math.abs(y - 0.02) - 0.11 - h * 0.12)
    naSombra((1 - suave(0, 0.08, Math.max(Math.abs(m) * 0.46 - 0.18, Math.abs(y - 0.24) - 0.14))) * 0.3)
    pinta(PANOS[Math.floor(h * 5.3)] ?? tinta, 1.02 + m * 0.12, 1 - suave(-aa, aa, pano))
  }
  pinta(FIO, 1, (1 - suave(0.012, 0.03 + aa * 0.5, Math.abs(y))) * 0.7)
}

function latada(tinta: Cor, [mx, my]: Ponto, x: number, y: number, lx: number, ly: number, aa: number): void {
  const f = quadro(x, y, mx, my, 0.02)
  if (f > 0.5) return
  naSombra((1 - suave(0, 0.12, quadro(x - lx * 0.35, y - ly * 0.35, mx, my, 0.02))) * 0.3)
  const ripa = Math.abs(((x / 0.3) % 1) - (x < 0 ? -0.5 : 0.5)) * 0.3
  const dentro = 1 - suave(-aa, aa, f)
  pinta(tinta, 1.08, (1 - suave(0.05, 0.07 + aa * 0.6, ripa)) * dentro)
  pinta(tinta, 0.92, (1 - suave(0.05, 0.05 + aa, Math.abs(Math.abs(y) - my + 0.08))) * dentro)
  pinta(FOLHA, 0.92 + ruido(x * 8, y * 8) * 0.6, (1 - suave(0, 0.3, f + 0.5)) * suave(0.06, 0.2, ruido(x * 2.4 + 3, y * 2.4)) * 0.95)
}

function guardaSol(tinta: Cor, { r, listra }: { readonly r: number; readonly listra: boolean }, x: number, y: number, lx: number, ly: number, aa: number): void {
  const f = comprimento(x, y)
  if (f > r + 1) return
  naSombra((1 - suave(r - 0.1, r + 0.06 + aa, comprimento(x - lx * 0.42, y - ly * 0.42))) * 0.42)
  const a = Math.atan2(y, x)
  const gomo = Math.floor((a / VOLTA + 1) * 8)
  const eixo = ((gomo + 0.5) / 8) * VOLTA
  const beira = r * (0.94 + 0.06 * Math.cos((a - eixo) * 8))
  const luz = 1.04 - (Math.cos(eixo) * lx + Math.sin(eixo) * ly) * 0.2
  const cobre = 1 - suave(beira - aa, beira + aa, f)
  pinta(listra && gomo % 2 === 1 ? LONA : tinta, luz * 1.08, cobre)
  pinta(CAL, luz, (1 - suave(0.04, 0.06 + aa, Math.abs(f - r * 0.86))) * 0.6 * cobre)
  pinta(CAL, 1.05, 1 - suave(0.07, 0.08 + aa, f))
}

// ---------------------------------------------------------------- de longe e a sombra

/** O contorno que faz sombra no chão: a casa redonda não joga sombra quadrada. */
export function contornoDaSombra(cantos: Cantos, veste: VesteDaCasa): readonly Ponto[] {
  if (veste.forma !== 'cone') return cantos
  const [A, B, , D] = cantos
  const [w, d] = [comprimento(B[0] - A[0], B[1] - A[1]), comprimento(D[0] - A[0], D[1] - A[1])]
  const { redondo } = desenhoDaCasa(veste, w, d)
  if (redondo?.so !== true) return cantos
  const [x, y] = [A[0] + ((B[0] - A[0]) * redondo.u) / w + ((D[0] - A[0]) * redondo.v) / d, A[1] + ((B[1] - A[1]) * redondo.u) / w + ((D[1] - A[1]) * redondo.v) / d]
  return Array.from({ length: 14 }, (_, k): Ponto => [x + Math.cos((k / 14) * VOLTA) * redondo.r, y + Math.sin((k / 14) * VOLTA) * redondo.r])
}

/** A cor lisa da casa antes de a pintura chegar: a do piso, ou a dos detalhes no cone e no armazém. */
export function corDeLonge({ forma, faixa, h }: VesteDaCasa, { parede, tinta }: TintasDaCasa): Cor {
  if (forma === 'armazem' || forma === 'cone') return daCor(tinta, (v) => v * (0.98 + (h % 9) / 60) + 8)
  const piso = PISOS[h % PISOS.length]
  const branco = daCor(parede, (v, k) => mistura(v, piso[k], 0.4) * (0.94 + (h % 7) / 70))
  return faixa || forma === 'cupula' ? daCor(branco, (v, k) => mistura(v, tinta[k], forma === 'cupula' ? 0.3 : 0.16)) : branco
}
