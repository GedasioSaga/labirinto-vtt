/**
 * PRATELEIRA DE CANOS DE CANHÃO (14/12/2026, as peças de torre militar em ruína), de 4 x 3 casas, vista de frente: três
 * cavaletes de ferro em X, cada um com três travessas e os berços de apoio, atravessados por SETE canos de canhão
 * deitados, de calibres diferentes (0,25 a 0,55 casa), as pontas desencontradas e a boca ora para a direita, ora para a
 * esquerda. Três canos têm números tortos em giz. Na frente, a corrente de segurança, em dois lances presos aos
 * cavaletes. A pilha tem três andares; em cada andar o cano de trás aparece um pouco acima do da frente.
 *
 * DESENHADA DE FRENTE nas duas vistas (perfil `EM_PE`). Os canos estão virados um pouco para quem olha: a ponta da
 * direita mostra a face (a boca quase preta com o aro claro, ou a culatra com o botão) e a da esquerda, só a silhueta
 * (a tulipa da boca ou o botão da culatra).
 *
 * VERSÕES: `cheia` (a primeira, aqui) e `meia` (`versoes/prateleiraDeCanosVersoes.ts`): três canos e os berços vazios.
 * MATERIAIS: `canos` (os canos) e `estrutura` (os cavaletes, as travessas e os berços). A corrente é sempre de ferro e o
 * giz, sempre branco-sujo.
 *
 * ESCALA: o desenho é feito em 224 x 168 (56 por casa) e cresce inteiro com o lado mais justo, centrado.
 */
import { batida, CALOR_DE_ARDOSIA, CALOR_DE_PALHA, ESCURO_DA_FORJA, escorrido, FERRUGEM, LUZ_DO_CANO, naEscala, pincelada, por, sujar, tingir as porTom, tonsDe, type EscalaDeTons, type Pintura, type Prancheta } from './canhaoColossal'
import { materialDaPeca, type ContextoDoMovel, type MontarMovel } from './contexto'
import { barra, caixa, cadeia, elipse, elipseGirada, menos, type Forma, type Ponto } from './formas'
import { contato, ruido, type Cena } from './motor'
import { limitar, suave, tingir } from './pedraDeMuralha'
import type { Rgb } from '../../ruido'

// ---------- as medidas (px do desenho: 56 por casa; origem no meio, y para baixo) ----------

const LARGURA = 224
const ALTURA = 168
/** O chão, onde pousam os pés dos cavaletes. */
const PISO = 80
/** Quanto o cano está virado para quem olha: a face da ponta abre isto vezes o raio. */
const VIRA = 0.42
/** Quanto o cano de trás de cada andar aparece acima do da frente. */
const DEGRAU_DE_FUNDO = 8

/** Os cavaletes: o x do meio de cada um, a meia abertura no pé e no alto, e o alto. */
const CAVALETES: readonly number[] = [-78, 2, 80]
const PE = 24
const TOPO = { y: -76, meia: 29.5 } as const
const LARGURA_DA_PERNA = 6.2
/** As travessas de cada andar: a altura e a meia largura. */
const TRAVESSAS: readonly (readonly [number, number])[] = [[58, 22], [8, 16], [-40, 21]]

export interface Cano {
  readonly andar: 0 | 1 | 2
  /** 0 = o da frente; cada passo para trás sobe `DEGRAU_DE_FUNDO`. */
  readonly fundo: number
  readonly r: number
  readonly x0: number
  readonly x1: number
  /** Para que lado a boca aponta. */
  readonly boca: 1 | -1
  readonly sal: number
  readonly giz?: string
}

/** Os sete canos, do andar de baixo para o de cima. Os calibres vão de 0,55 a 0,25 casa. */
export const CANOS: readonly Cano[] = [
  { andar: 0, fundo: 2, r: 12.6, x0: -100, x1: 103, boca: 1, sal: 1 },
  { andar: 0, fundo: 1, r: 14, x0: -108, x1: 92, boca: -1, sal: 2 },
  { andar: 0, fundo: 0, r: 15.4, x0: -92, x1: 105, boca: 1, sal: 3, giz: '7' },
  { andar: 1, fundo: 1, r: 9.8, x0: -104, x1: 96, boca: -1, sal: 4 },
  { andar: 1, fundo: 0, r: 11.2, x0: -97, x1: 98, boca: 1, sal: 5, giz: '12' },
  { andar: 2, fundo: 1, r: 7, x0: -88, x1: 106, boca: 1, sal: 6 },
  { andar: 2, fundo: 0, r: 8.4, x0: -105, x1: 84, boca: -1, sal: 7, giz: '4' },
]

/** O raio do cano da frente de cada andar: o tamanho do berço. */
const RAIO_DO_BERCO: readonly number[] = [15.4, 11.2, 8.4]

const yDoCano = (k: Cano): number => TRAVESSAS[k.andar][0] - k.r - 2 - k.fundo * DEGRAU_DE_FUNDO

// ---------- as cores fixas ----------

const SUJO_DO_CHAO: Rgb = [0x3a, 0x30, 0x36]
const ENCARDIDO: Rgb = [0x48, 0x3e, 0x46]
const ALMA: Rgb = [0x1d, 0x18, 0x1e]
const PAREDE_DA_ALMA: Rgb = [0x4a, 0x3e, 0x46]
const GIZ: Rgb = [0xd4, 0xcc, 0xc2]
/** A pátina do cobre velho e do ferro da estrutura: marrom de vinho, que apaga o laranja. */
const PATINA: Rgb = [0x4b, 0x35, 0x3b]

// ---------- o cano ----------

/** O raio relativo ao longo do cano, da culatra (0) à boca (1): anel da culatra, reforço, anel, caça, pescoço e tulipa. */
function perfil(t: number): number {
  if (t < 0.035) return 1.07
  if (t < 0.36) return 1 - t * 0.06
  if (t < 0.39) return 1.05
  if (t < 0.9) return 0.88 - (t - 0.39) * 0.24
  if (t < 0.925) return 0.74
  return 0.74 + 0.15 * suave(0.925, 0.965, t)
}

/** Onde o x está ao longo do cano: 0 na culatra, 1 na boca. */
function aoLongo(k: Cano, x: number): number {
  const t = (x - k.x0) / (k.x1 - k.x0)
  return k.boca === 1 ? t : 1 - t
}

function raioNo(k: Cano, x: number): number {
  return k.r * perfil(limitar(aoLongo(k, x < k.x0 ? k.x0 : x > k.x1 ? k.x1 : x), 0, 1))
}

/** A silhueta do cano virado: o lado de cima e o de baixo seguem o perfil, e as pontas são meias elipses. */
function formaDoCano(k: Cano, y0: number): Forma {
  const [r0, r1] = [raioNo(k, k.x0), raioNo(k, k.x1)]
  const R = k.r * 1.08
  return {
    b: [k.x0 - VIRA * r0 - 1, y0 - R - 1, k.x1 + VIRA * r1 + 1, y0 + R + 1],
    d(x, y) {
      const dy = Math.abs(y - y0)
      const lado = dy - raioNo(k, x)
      const q0 = dy < r0 ? dy / r0 : 1
      const q1 = dy < r1 ? dy / r1 : 1
      const esquerda = k.x0 - VIRA * r0 * Math.sqrt(1 - q0 * q0) - x
      const direita = x - k.x1 - VIRA * r1 * Math.sqrt(1 - q1 * q1)
      return Math.max(lado, esquerda, direita)
    },
  }
}

function pintarCano(k: Cano, y0: number, tons: EscalaDeTons): Pintura {
  return (x, y, s, p) => {
    const r = raioNo(k, x)
    const dy = y - y0
    const q = limitar(dy / r, -1, 1)
    const t = aoLongo(k, x)
    // O degrau de cada anel: a face que olha para a esquerda (para a luz) acende, a outra escurece.
    const dr = raioNo(k, x + 1.1) - raioNo(k, x - 1.1)
    const degrau = dr > 0.25 ? 0.3 : dr < -0.25 ? -0.26 : 0
    porTom(s, tons, LUZ_DO_CANO(q) * 0.74 + pincelada(x, dy * 2.4, p) * 0.9 + degrau * (1 - 0.5 * Math.abs(q)))
    // O encardido de depósito por cima de qualquer metal: o cobre não vira laranja.
    sujar(s, ENCARDIDO, 0.16)
    // A ferrugem: manchas largas, mais na barriga, e o que escorre dela para baixo.
    sujar(s, FERRUGEM, 0.58 * suave(0.04, 0.36, ruido(x * 0.045 + k.sal * 3.1, y * 0.12 + k.sal) + 0.24 * q))
    sujar(s, FERRUGEM, escorrido(x, y, 0.9 * suave(-0.2, 0.6, q), p) * 0.55)
    // O calor perto da boca: a ardósia queimada e, na beira, a palha velha.
    sujar(s, CALOR_DE_ARDOSIA, 0.42 * suave(0.8, 0.95, t))
    sujar(s, CALOR_DE_PALHA, 0.3 * suave(0.97, 1, t) * suave(0.4, -0.6, q))
  }
}

/** O botão da culatra: o pescoço e a bola, além da ponta da culatra. */
function botao(pr: Prancheta, k: Cano, y0: number, tons: EscalaDeTons): void {
  const ponta = k.boca === 1 ? k.x0 : k.x1
  const rp = raioNo(k, ponta)
  const lado = -k.boca
  const cx = ponta + lado * (VIRA * rp + 0.45 * k.r)
  const rb = 0.33 * k.r
  por(pr, barra(ponta, y0, cx, y0, 0.42 * k.r), (x, y, s, p) => porTom(s, tons, LUZ_DO_CANO(limitar((y - y0) / (0.21 * k.r), -1, 1)) * 0.75 + batida(x, y, p) * 0.5), { contorno: 0.3 })
  por(pr, elipse(cx, y0, rb, rb), (x, y, s, p) => {
    const luz = (-(x - cx) * 0.7 - (y - y0) * 0.72) / rb
    porTom(s, tons, 0.3 + 0.36 * luz + batida(x * 2, y * 2, p) * 0.4)
  }, { contorno: 0.34, projeta: { dist: 0.6, forca: 0.3 } })
}

/** A face da ponta da direita: a boca (o aro claro e a alma quase preta) ou a culatra lisa. */
function faceDaDireita(pr: Prancheta, k: Cano, y0: number, tons: EscalaDeTons): void {
  const r1 = raioNo(k, k.x1)
  const rx = VIRA * r1
  por(pr, elipse(k.x1, y0, rx, r1), (x, y, s, p) => {
    const [u, v] = [(x - k.x1) / rx, (y - y0) / r1]
    const beira = Math.sqrt(u * u + v * v)
    // O corte da boca é polido pelo uso: claro, com a beira de cima mais acesa.
    const base = k.boca === 1 ? 0.66 : 0.4
    porTom(s, tons, base - 0.16 * v - 0.18 * suave(0.7, 1, beira) + batida(x * 2, y * 2, p) * 0.5)
    if (k.boca === 1) sujar(s, CALOR_DE_PALHA, 0.25 * suave(0.2, 1, v))
  }, { contorno: 0.32, bisel: 0.3 })
  if (k.boca !== 1) return
  const [ax, ay] = [0.56 * rx, 0.56 * r1]
  const cx = k.x1 + 0.1 * rx
  por(pr, elipse(cx, y0, ax, ay), (x, y, s) => {
    const [u, v] = [(x - cx) / ax, (y - y0) / ay]
    tingir(s, ALMA, 1)
    // A parede de dentro da alma, que a volta do cano mostra do lado esquerdo e em cima.
    tingir(s, PAREDE_DA_ALMA, 0.85 * suave(0.05, -0.85, u) * suave(0.9, -0.2, v))
  }, { contorno: 0.12 })
}

/** O munhão: o toco redondo do lado de quem olha, perto do anel do reforço. */
function munhao(pr: Prancheta, k: Cano, y0: number, tons: EscalaDeTons): void {
  const t = 0.44
  const x = k.boca === 1 ? k.x0 + t * (k.x1 - k.x0) : k.x1 - t * (k.x1 - k.x0)
  const [rx, ry] = [0.3 * k.r, 0.34 * k.r]
  const cy = y0 + 0.06 * k.r
  por(pr, elipse(x, cy, rx, ry), (px, py, s, p) => {
    const [u, v] = [(px - x) / rx, (py - cy) / ry]
    const beira = Math.sqrt(u * u + v * v)
    porTom(s, tons, 0.46 - 0.2 * suave(0.55, 1, beira) * (u + v > 0 ? 1 : -0.6) + batida(px * 2, py * 2, p) * 0.5)
  }, { contorno: 0.36, bisel: 0.5, projeta: { dist: 0.8, forca: 0.36 } })
}

// ---------- o giz ----------

/** Os algarismos em traços, numa caixa de 1 x 1,6 (y para baixo). */
const ALGARISMOS: Readonly<Record<string, readonly (readonly Ponto[])[]>> = {
  '1': [[[0.15, 0.4], [0.6, 0], [0.55, 1.6]]],
  '2': [[[0, 0.38], [0.3, 0.02], [0.78, 0.05], [0.95, 0.42], [0.75, 0.85], [0.05, 1.58], [1.05, 1.52]]],
  '4': [[[0.7, 1.62], [0.75, 0]], [[0.75, 0], [0, 1.08], [1.05, 1.1]]],
  '7': [[[0, 0.06], [1, 0], [0.38, 1.6]], [[0.3, 0.86], [0.86, 0.8]]],
}

/** Os números tortos de giz em cima do cano: um traço seco, que falha. */
function giz(pr: Prancheta, k: Cano, y0: number): void {
  if (!k.giz) return
  const alto = 0.62 * k.r
  const passo = 0.78 * alto
  const meioX = k.x0 + (k.x1 - k.x0) * (k.boca === 1 ? 0.62 : 0.4)
  const torto = ((k.sal * 37) % 11 - 5) * 0.022
  const [c, s] = [Math.cos(torto), Math.sin(torto)]
  const largura = (k.giz.length - 1) * passo + 0.6 * alto
  for (const [i, letra] of [...k.giz].entries()) {
    for (const traco of ALGARISMOS[letra] ?? []) {
      const pontos = traco.map(([u, v]): Ponto => {
        const [lx, ly] = [i * passo + u * 0.6 * alto - largura / 2, (v / 1.6 - 0.5) * alto]
        return [meioX + lx * c - ly * s + (k.sal * 1.7 * (i + 1)) % 1.3, y0 - 0.12 * k.r + lx * s + ly * c]
      })
      por(pr, cadeia(pontos, 0.62 + 0.05 * k.r * 0.1), (x, y, sAmostra) => {
        tingir(sAmostra, GIZ, 1)
        // O giz seco: falha onde a chapa é funda.
        tingir(sAmostra, [0x8e, 0x86, 0x84], 0.55 * suave(0.05, 0.3, ruido(x * 0.7 + k.sal, y * 0.9)))
      }, { contorno: 0, alfa: 0.72 })
    }
  }
}

/** Um cano inteiro, com o botão, a face, o munhão e o giz. */
export function porCano(pr: Prancheta, k: Cano, tons: EscalaDeTons): void {
  const y0 = yDoCano(k)
  botao(pr, k, y0, tons)
  por(pr, formaDoCano(k, y0), pintarCano(k, y0, tons), { contorno: 0.3, projeta: { dist: 2.2, forca: 0.4, suave: 1.6 } })
  faceDaDireita(pr, k, y0, tons)
  munhao(pr, k, y0, tons)
  giz(pr, k, y0)
}

// ---------- os cavaletes ----------

function pintarFerro(tons: EscalaDeTons, base: number, sal: number): Pintura {
  return (x, y, s, p) => {
    porTom(s, tons, base + batida(x, y, p) * 0.9)
    sujar(s, PATINA, 0.52)
    sujar(s, FERRUGEM, 0.4 * suave(0.1, 0.42, ruido(x * 0.06 + sal, y * 0.05 + sal * 0.3)))
    sujar(s, FERRUGEM, escorrido(x, y, 0.6 * suave(0.2, 0.5, ruido(x * 0.2 + sal, 1.3)), p) * 0.3)
    sujar(s, SUJO_DO_CHAO, 0.55 * suave(PISO - 26, PISO, y))
  }
}

function rebite(pr: Prancheta, x: number, y: number, r: number, tons: EscalaDeTons): void {
  por(pr, elipse(x, y, r, r), (px, py, s) => {
    porTom(s, tons, 0.32 + (0.5 * (-(px - x) * 0.7 - (py - y) * 0.72)) / r)
    sujar(s, PATINA, 0.3)
  }, { contorno: 0.32, projeta: { dist: 0.5, forca: 0.32 } })
}

/** As duas pernas em X de um cavalete, com os pés no chão, a chapa do cruzamento e o chapéu em cima. */
function cavalete(pr: Prancheta, xc: number, i: number, tons: EscalaDeTons): void {
  const pernas: readonly (readonly [Ponto, Ponto])[] = [
    [[xc + PE, PISO - 1], [xc - TOPO.meia, TOPO.y]],
    [[xc - PE, PISO - 1], [xc + TOPO.meia, TOPO.y]],
  ]
  for (const [j, [a, b]] of pernas.entries()) {
    por(pr, barra(a[0], a[1], b[0], b[1], LARGURA_DA_PERNA), pintarFerro(tons, 0.24 + j * 0.05, 11 + i * 3 + j), { bisel: 1.1, contorno: 0.3, projeta: { dist: 1.6, forca: 0.36, suave: 1.2 } })
    // Os rebites ao longo da perna, onde as chapas emendam.
    for (const f of [0.2, 0.86]) rebite(pr, a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f, 1.5, tons)
  }
  // Os pés: a sapata no chão, com dois parafusos.
  for (const lado of [-1, 1]) {
    const x = xc + lado * PE
    por(pr, caixa(x - 7.5, PISO - 3.4, x + 7.5, PISO + 0.6, 0.8), pintarFerro(tons, 0.22, 21 + i + lado), { bisel: 0.8, contorno: 0.3, projeta: { dist: 1, forca: 0.32 } })
    for (const dx of [-4.6, 4.6]) rebite(pr, x + dx, PISO - 1.6, 1.1, tons)
  }
  // O chapéu: a chapa que amarra as duas pontas de cima.
  por(pr, caixa(xc - TOPO.meia - 4, TOPO.y - 3.2, xc + TOPO.meia + 4, TOPO.y + 2.6, 1), pintarFerro(tons, 0.3, 31 + i), { bisel: 1, contorno: 0.3, projeta: { dist: 1.4, forca: 0.36 } })
  for (const dx of [-TOPO.meia, TOPO.meia]) rebite(pr, xc + dx, TOPO.y - 0.3, 1.4, tons)
}

/** A chapa redonda e o parafuso do cruzamento das pernas. */
function cruzamento(pr: Prancheta, xc: number, tons: EscalaDeTons): void {
  const t = PE / (PE + TOPO.meia)
  const y = PISO - 1 + (TOPO.y - PISO + 1) * t
  por(pr, elipse(xc, y, 5.4, 5.4), (x, py, s, p) => {
    porTom(s, tons, 0.3 + (0.24 * (-(x - xc) * 0.7 - (py - y) * 0.72)) / 5.4 + batida(x, py, p) * 0.6)
    sujar(s, PATINA, 0.36)
  }, { bisel: 1, contorno: 0.32, projeta: { dist: 1.2, forca: 0.36 } })
  rebite(pr, xc, y, 2.2, tons)
}

/** A travessa de um andar e o berço do cano da frente: a chapa com o recorte redondo. */
function travessa(pr: Prancheta, xc: number, andar: number, tons: EscalaDeTons, vazio: boolean): void {
  const [y, meia] = TRAVESSAS[andar]
  const r = RAIO_DO_BERCO[andar]
  por(pr, caixa(xc - meia, y - 1.2, xc + meia, y + 3.6, 0.8), pintarFerro(tons, 0.28, 41 + andar + xc * 0.01), { bisel: 0.9, contorno: 0.3, projeta: { dist: 1.4, forca: 0.36 } })
  for (const dx of [-meia + 3, meia - 3]) rebite(pr, xc + dx, y + 1.2, 1.1, tons)
  const yc = y - r - 2
  const berco = menos(caixa(xc - r - 3.2, yc + 0.34 * r, xc + r + 3.2, y - 0.6, 1), elipse(xc, yc, r + 0.4, r + 0.4))
  por(pr, berco, (x, py, s, p) => {
    porTom(s, tons, 0.27 + batida(x, py, p) * 0.8)
    sujar(s, PATINA, 0.38)
    // O vazio mostra a curva gasta, polida pelo cano que saiu.
    if (vazio) porTom(s, tons, 0.27 + 0.26 * suave(2.2, 0.4, Math.hypot(x - xc, py - yc) - r) + batida(x, py, p) * 0.6)
  }, { bisel: 0.8, contorno: 0.32, projeta: { dist: 1.2, forca: 0.36 } })
}

// ---------- a corrente ----------

/** Um lance de corrente entre os ganchos `a` e `b`, caído no meio: elos de frente e de lado, alternados. */
function corrente(pr: Prancheta, a: Ponto, b: Ponto, queda: number, tons: EscalaDeTons, sal: number): void {
  const comprimento = Math.hypot(b[0] - a[0], b[1] - a[1]) + queda * 0.9
  const elos = Math.round(comprimento / 5.6)
  const em = (f: number): Ponto => [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f + queda * 4 * f * (1 - f)]
  for (const ponta of [a, b]) {
    por(pr, menos(elipse(ponta[0], ponta[1], 2.4, 2.4), elipse(ponta[0], ponta[1], 1.1, 1.1)), (x, y, s) => porTom(s, tons, 0.5 + (0.3 * (-(x - ponta[0]) - (y - ponta[1]))) / 2.4), { contorno: 0.34 })
  }
  for (let i = 0; i < elos; i += 1) {
    const f = (i + 0.5) / elos
    const [x, y] = em(f)
    const [x2, y2] = em(f + 0.01)
    const ang = Math.atan2(y2 - y, x2 - x)
    const [c, s] = [Math.cos(ang), Math.sin(ang)]
    const tom = 0.44 + (ruido(i * 0.7 + sal, sal) * 0.3)
    const forma: Forma = i % 2 === 0
      ? menos(elipseGirada(x, y, 3.6, 2.4, ang), elipseGirada(x, y, 2.1, 0.95, ang))
      : barra(x - c * 2.6, y - s * 2.6, x + c * 2.6, y + s * 2.6, 1.7)
    por(pr, forma, (px, py, sAmostra, p) => {
      const luz = (-(px - x) * 0.7 - (py - y) * 0.72) / 3
      porTom(sAmostra, tons, tom + 0.32 * luz + batida(px * 2, py * 2, p) * 0.4)
      sujar(sAmostra, FERRUGEM, 0.35 * suave(0, 0.3, ruido(px * 0.3 + sal, py * 0.3)))
    }, { contorno: 0.36, projeta: { dist: 1.3, forca: 0.4, suave: 0.8 } })
  }
}

// ---------- a peça ----------

export interface EstadoDaPrateleira {
  /** Os canos que ficam, pelo índice em `CANOS`. */
  readonly canos: readonly number[]
}

export const CHEIA: EstadoDaPrateleira = { canos: [0, 1, 2, 3, 4, 5, 6] }
export const MEIA: EstadoDaPrateleira = { canos: [1, 4, 5] }

function reguaDe(c: ContextoDoMovel): number {
  return Math.min(c.w / LARGURA, c.h / ALTURA)
}

function sombras(cena: Cena, k: number): void {
  cena.sombras.push(contato(naEscala(caixa(-106, PISO - 3, 106, PISO + 1.5, 2), k), 0.22))
  for (const xc of CAVALETES) for (const lado of [-1, 1]) cena.sombras.push(contato(naEscala(caixa(xc + lado * PE - 9, PISO - 2, xc + lado * PE + 9, PISO + 1.2, 1), k), 0.32))
}

export function prateleiraNo(estado: EstadoDaPrateleira): MontarMovel {
  return (c, cena) => {
    const k = reguaDe(c)
    const pr: Prancheta = { c, cena, k }
    cena.corDoPiso = ESCURO_DA_FORJA
    const tonsDaEstrutura = tonsDe(c.m.estrutura.rgb)
    const tonsDosCanos = tonsDe(c.m.canos.rgb)
    const tonsDaCorrente = tonsDe(materialDaPeca('ferro').rgb)
    sombras(cena, k)
    for (const [i, xc] of CAVALETES.entries()) cavalete(pr, xc, i, tonsDaEstrutura)
    const ficam = new Set(estado.canos)
    // De cima para baixo: o andar de baixo fica na frente da sombra do de cima.
    for (const andar of [2, 1, 0] as const) {
      const temFrente = CANOS.some((k2, i) => k2.andar === andar && k2.fundo === 0 && ficam.has(i))
      for (const xc of CAVALETES) travessa(pr, xc, andar, tonsDaEstrutura, !temFrente)
      if (andar === 1) for (const xc of CAVALETES) cruzamento(pr, xc, tonsDaEstrutura)
      const doAndar = CANOS.map((k2, i) => [k2, i] as const).filter(([k2, i]) => k2.andar === andar && ficam.has(i))
      doAndar.sort((a, b) => b[0].fundo - a[0].fundo)
      for (const [cano] of doAndar) porCano(pr, cano, tonsDosCanos)
    }
    // A corrente de segurança, em dois lances, presa nas pernas dos cavaletes.
    const ganchos: readonly Ponto[] = CAVALETES.map((xc): Ponto => [xc, 13])
    corrente(pr, [ganchos[0][0] + 7, ganchos[0][1]], [ganchos[1][0] - 7, ganchos[1][1]], 15, tonsDaCorrente, 3)
    corrente(pr, [ganchos[1][0] + 7, ganchos[1][1]], [ganchos[2][0] - 7, ganchos[2][1] + 1], 13, tonsDaCorrente, 7)
  }
}

/** CHEIA: os sete canos (a primeira versão). */
export const montarPrateleiraDeCanos: MontarMovel = prateleiraNo(CHEIA)
/** MEIA: três canos, um por andar, e os berços da frente vazios. */
export const montarPrateleiraDeCanosMeia: MontarMovel = prateleiraNo(MEIA)
