/**
 * O CRISTAL visto de cima, a peça de toda a família dos cristais (22/12/2026; não é carimbo): um prisma de seis lados com a
 * ponta em pirâmide torta, escrito em três dimensões e olhado do alto.
 *
 * Ele é a intersecção dos planos dele, e em cada ponto aparece o plano mais baixo: as facetas, as quinas e a silhueta saem
 * da mesma conta e nunca desencontram, deitado, meio tombado ou de pé. O tom vai do fundo no pé ao quase branco na ponta,
 * em degraus por faceta. A que fica contra a luz clareia para a beira de fora, por onde a luz sai: sem isso o cristal lia
 * como plástico pintado.
 */
import { hash, misturar, rgb, type Rgb } from '../../texturas/ruido'
import type { Forma, Ponto } from '../../texturas/meioTermo/moveis/formas'
import { ruido, type Cena, type Projecao, type Textura } from '../../texturas/meioTermo/moveis/motor'
import { atravessada, type Corte } from './_pedrasDeBeira'
import type { ContextoDoCarimbo } from './pintura'

const GRAU = Math.PI / 180

// ---------- as cores ----------

/** Do miolo no escuro ao reflexo da quina. */
export type EscadaDoCristal = readonly [Rgb, Rgb, Rgb, Rgb, Rgb, Rgb]
export const AZUL: EscadaDoCristal = [rgb('#24507e'), rgb('#2f6fa6'), rgb('#5b9fd0'), rgb('#9ecae2'), rgb('#d6edf4'), rgb('#f1f9fa')]
export const LILAS: EscadaDoCristal = [rgb('#4e4072'), rgb('#6f5a92'), rgb('#a08cb8'), rgb('#c5b5d4'), rgb('#e2d8ec'), rgb('#f6f2fa')]
export const VERDE: EscadaDoCristal = [rgb('#2b634b'), rgb('#3c8862'), rgb('#7cca9e'), rgb('#aee0c3'), rgb('#dcf3e6'), rgb('#f3fbf6')]
export const VERMELHO: EscadaDoCristal = [rgb('#682c35'), rgb('#90383c'), rgb('#c86862'), rgb('#df9c90'), rgb('#f2c9bd'), rgb('#fbece6')]
export const AMBAR: EscadaDoCristal = [rgb('#7a461d'), rgb('#a8661e'), rgb('#dc9f3f'), rgb('#e5c076'), rgb('#eedcaa'), rgb('#f7f0d6')]
/** O tom (0 a 1) em que cai cada degrau da escada. */
const DEGRAUS = [0, 0.2, 0.45, 0.68, 0.88, 1] as const

function corDoTom(escada: EscadaDoCristal, tom: number, s: Float32Array): void {
  let i = 0
  while (i < DEGRAUS.length - 2 && tom > DEGRAUS[i + 1]) i += 1
  const k = Math.max(0, Math.min(1, (tom - DEGRAUS[i]) / (DEGRAUS[i + 1] - DEGRAUS[i])))
  const a = escada[i]
  const b = escada[i + 1]
  s[0] = a[0] + (b[0] - a[0]) * k
  s[1] = a[1] + (b[1] - a[1]) * k
  s[2] = a[2] + (b[2] - a[2]) * k
}

/** O escuro em que o motor levanta o fundo da peça: o do próprio cristal. Inteiro, porque o motor acha a luz dele numa tabela. */
export function escuroDoCristal(escada: EscadaDoCristal): Rgb {
  const [r, g, b] = misturar(escada[0], escada[1], 0.2)
  return [Math.round(r), Math.round(g), Math.round(b)]
}

// ---------- o sólido ----------

export interface CristalEscrito {
  /** O pé, em px, sem o giro. */
  readonly x: number
  readonly y: number
  /** Para onde a ponta vai (graus; 0 = direita, 90 = embaixo), sem o giro. */
  readonly rumo: number
  /** Do pé à ponta, em px, como aparece do alto. */
  readonly comprimento: number
  /** De lado a lado, em px. */
  readonly largura: number
  /** Quanto ele se levanta do chão, em graus: 0 = deitado, 90 = de pé. */
  readonly sobe: number
  /** Quanto ele roda no próprio eixo, em graus: 0 = uma quina para cima, 30 = uma face para cima. */
  readonly roda: number
  /** O comprimento da ponta, em larguras; ausente = 0,8. */
  readonly bico?: number
  /** Quanto o corpo afina do pé ao ombro, em fração da largura; ausente = 0,12. */
  readonly afina?: number
  /** O chanfro que come a ponta: para que lado olha (graus em volta do eixo, 0 = para cima) e quanto come, em larguras. */
  readonly chanfro?: readonly [number, number]
  /** Quantos planos compridos comem uma quina do meio do corpo até a ponta; ausente = nenhum. */
  readonly cortes?: number
  /** Quanto as três facetas menores da ponta recuam a mais, em bicos: sem isto a ponta do cristal grande lia redonda. */
  readonly agudo?: number
}

type V3 = readonly [number, number, number]

interface Plano {
  readonly n: V3
  readonly d: number
  readonly ponta: boolean
}

/** Um plano que olha para cima: a altura dele no pé, quanto ela muda por px, a luz que pega e para que lado olha. */
interface Faceta {
  readonly c: number
  readonly gx: number
  readonly gy: number
  readonly luz: number
  /** Quanto ele olha para o lado direito de quem anda do pé à ponta (-1 a 1). */
  readonly direita: number
  readonly ponta: boolean
}

export interface CristalPronto {
  readonly forma: Forma
  readonly x: number
  readonly y: number
  readonly co: number
  readonly si: number
  readonly comprimento: number
  readonly raio: number
  readonly numero: number
  readonly facetas: readonly Faceta[]
  /** As facetas de baixo, que o cristal grande deixa ver por dentro. */
  readonly fundos: readonly Faceta[]
}

const escalar = (a: V3, b: V3): number => a[0] * b[0] + a[1] * b[1] + a[2] * b[2]
const vetorial = (a: V3, b: V3): V3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]
const somar = (a: V3, ka: number, b: V3, kb: number): V3 => [a[0] * ka + b[0] * kb, a[1] * ka + b[1] * kb, a[2] * ka + b[2] * kb]

/** A luz dos móveis (`motor.ts`), já de comprimento 1. */
const LUZ: V3 = [-0.62, -0.48, 0.62]
/** Os lados do prisma, e quanto cada um foge da distância certa: o sextavado perfeito lê como lápis. */
const LADOS = 6
const LADO_TORTO = 0.16
/** Quanto o chanfro da ponta se inclina do eixo, em graus. */
const INCLINA_DO_CHANFRO = 40
/** A folga da conta: o canto que cai no próprio plano ainda está dentro dele. */
const DENTRO = 1e-3

/** Os cantos do sólido, vistos do alto: todo encontro de três planos que fica dentro dos outros. */
function cantosDoAlto(planos: readonly Plano[]): Ponto[] {
  const cantos: Ponto[] = []
  const n = planos.length
  for (let i = 0; i < n; i += 1) {
    for (let j = i + 1; j < n; j += 1) {
      const ab = vetorial(planos[i].n, planos[j].n)
      for (let k = j + 1; k < n; k += 1) {
        const [a, b, c] = [planos[i], planos[j], planos[k]]
        const det = escalar(ab, c.n)
        if (Math.abs(det) < 1e-6) continue
        const bc = vetorial(b.n, c.n)
        const ca = vetorial(c.n, a.n)
        const p: V3 = [
          (a.d * bc[0] + b.d * ca[0] + c.d * ab[0]) / det,
          (a.d * bc[1] + b.d * ca[1] + c.d * ab[1]) / det,
          (a.d * bc[2] + b.d * ca[2] + c.d * ab[2]) / det,
        ]
        if (planos.every((q) => escalar(q.n, p) <= q.d + DENTRO)) cantos.push([p[0], p[1]])
      }
    }
  }
  return cantos
}

/** O contorno convexo dos pontos, em volta. */
function contornoDe(pontos: readonly Ponto[]): Ponto[] {
  const ordem = [...pontos].sort((a, b) => a[0] - b[0] || a[1] - b[1])
  const meia = (lista: readonly Ponto[]): Ponto[] => {
    const saida: Ponto[] = []
    for (const p of lista) {
      while (saida.length > 1) {
        const [ax, ay] = saida[saida.length - 2]
        const [bx, by] = saida[saida.length - 1]
        if ((bx - ax) * (p[1] - ay) - (by - ay) * (p[0] - ax) > 1e-6) break
        saida.pop()
      }
      saida.push(p)
    }
    saida.pop()
    return saida
  }
  return [...meia(ordem), ...meia(ordem.reverse())]
}

/** A forma de um contorno convexo com o pé em (x, y): a distância até o lado mais perto de fora. */
function formaConvexa(contorno: readonly Ponto[], x: number, y: number): Forma {
  const n = contorno.length
  const NX = new Float64Array(n)
  const NY = new Float64Array(n)
  const D = new Float64Array(n)
  let lados = 0
  for (let i = 0; i < n; i += 1) {
    const [ax, ay] = contorno[i]
    const [bx, by] = contorno[(i + 1) % n]
    const l = Math.hypot(bx - ax, by - ay)
    if (l < 1e-6) continue
    NX[lados] = (by - ay) / l
    NY[lados] = -(bx - ax) / l
    D[lados] = ax * NX[lados] + ay * NY[lados]
    lados += 1
  }
  const xs = contorno.map((p) => p[0])
  const ys = contorno.map((p) => p[1])
  return {
    b: [x + Math.min(...xs), y + Math.min(...ys), x + Math.max(...xs), y + Math.max(...ys)],
    d(px, py) {
      const dx = px - x
      const dy = py - y
      let maior = -Infinity
      for (let i = 0; i < lados; i += 1) {
        const d = dx * NX[i] + dy * NY[i] - D[i]
        if (d > maior) maior = d
      }
      return maior
    },
  }
}

export function fazerCristal(e: CristalEscrito, giro: number, numero: number): CristalPronto {
  const sorte = (i: number, salto: number): number => hash(i, numero, 8800 + salto)
  const rumo = e.rumo * GRAU + giro
  const co = Math.cos(rumo)
  const si = Math.sin(rumo)
  const ce = Math.cos(e.sobe * GRAU)
  const se = Math.sin(e.sobe * GRAU)
  const eixo: V3 = [co * ce, si * ce, se]
  const lado: V3 = [-si, co, 0]
  const alto: V3 = [-co * se, -si * se, ce]
  const r = e.largura / 2
  const L = e.comprimento / ce
  const bico = Math.min((e.bico ?? 0.8) * e.largura, L * 0.75)
  const afina = ((e.afina ?? 0.12) * r) / L
  const inclina = Math.atan2(r, bico)

  const planos: Plano[] = [{ n: [-eixo[0], -eixo[1], -eixo[2]], d: 0, ponta: false }]
  for (let k = 0; k < LADOS; k += 1) {
    const roda = (e.roda + 30 + 60 * k + (sorte(k, 1) - 0.5) * 12) * GRAU
    const fora = somar(alto, Math.cos(roda), lado, Math.sin(roda))
    planos.push({ n: somar(fora, 1, eixo, afina), d: r * (1 - LADO_TORTO * sorte(k, 2)), ponta: false })
    // Uma sim, uma não: três facetas grandes na ponta e três que mal aparecem, como no quartzo.
    const recua = bico * (k % 2 === 0 ? 0.08 * sorte(k, 3) : 0.16 + 0.34 * sorte(k, 3) + (e.agudo ?? 0))
    planos.push({ n: somar(fora, Math.cos(inclina), eixo, Math.sin(inclina)), d: Math.sin(inclina) * (L + recua), ponta: true })
  }
  if (e.chanfro !== undefined) {
    const [vira, come] = e.chanfro
    const fora = somar(alto, Math.cos(vira * GRAU), lado, Math.sin(vira * GRAU))
    const abre = INCLINA_DO_CHANFRO * GRAU
    planos.push({ n: somar(eixo, Math.cos(abre), fora, Math.sin(abre)), d: Math.cos(abre) * L - come * e.largura, ponta: true })
  }
  for (let i = 0; i < (e.cortes ?? 0); i += 1) {
    // De um lado e do outro do alto, nas quinas que aparecem.
    const vira = ((i % 2 === 0 ? 1 : -1) * (18 + 52 * sorte(i, 4)) + e.roda - 30) * GRAU
    const abre = (3.5 + 5 * sorte(i, 5)) * GRAU
    const nasce = L * (0.18 + 0.4 * sorte(i, 6))
    planos.push({ n: somar(somar(alto, Math.cos(vira), lado, Math.sin(vira)), Math.cos(abre), eixo, Math.sin(abre)), d: 0.98 * r * Math.cos(abre) + nasce * Math.sin(abre), ponta: false })
  }

  const facetas: Faceta[] = []
  const fundos: Faceta[] = []
  for (const p of planos) {
    const t = Math.hypot(...p.n)
    const n: V3 = [p.n[0] / t, p.n[1] / t, p.n[2] / t]
    // O plano a prumo não aparece do alto.
    if (Math.abs(n[2]) < 0.02) continue
    const deLado = Math.hypot(n[0], n[1]) || 1
    ;(n[2] > 0 ? facetas : fundos).push({ c: p.d / t / n[2], gx: -n[0] / n[2], gy: -n[1] / n[2], luz: escalar(n, LUZ), direita: (-si * n[0] + co * n[1]) / deLado, ponta: p.ponta })
  }
  const x = e.x * Math.cos(giro) - e.y * Math.sin(giro)
  const y = e.x * Math.sin(giro) + e.y * Math.cos(giro)
  return { forma: formaConvexa(contornoDe(cantosDoAlto(planos)), x, y), x, y, co, si, comprimento: e.comprimento, raio: r, numero, facetas, fundos }
}

// ---------- o caco ----------

export interface CacoEscrito {
  /** O meio, em px, sem o giro. */
  readonly x: number
  readonly y: number
  readonly rumo: number
  readonly comprimento: number
  readonly largura: number
  /** O contorno, em volta: o comprimento vai de 0 a 1 (a ponta) e a largura de -0,5 a 0,5. Convexo. */
  readonly contorno: readonly Ponto[]
  /** Onde fica o alto do caco, na mesma medida. */
  readonly alto: Ponto
  /** A altura dele, em larguras. */
  readonly altura: number
}

/** Um caco deitado: cada lado do contorno sobe até o alto e vira uma faceta. */
export function fazerCaco(e: CacoEscrito, giro: number, numero: number): CristalPronto {
  const rumo = e.rumo * GRAU + giro
  const co = Math.cos(rumo)
  const si = Math.sin(rumo)
  const x = e.x * Math.cos(giro) - e.y * Math.sin(giro) - (co * e.comprimento) / 2
  const y = e.x * Math.sin(giro) + e.y * Math.cos(giro) - (si * e.comprimento) / 2
  const noLugar = ([u, v]: Ponto): Ponto => [u * e.comprimento * co - v * e.largura * si, u * e.comprimento * si + v * e.largura * co]
  const contorno = contornoDe(e.contorno.map(noLugar))
  const [ax, ay] = noLugar(e.alto)
  const alto = e.altura * e.largura
  const facetas = contorno.map((p, i): Faceta => {
    const q = contorno[(i + 1) % contorno.length]
    const l = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1
    const nx = (q[1] - p[1]) / l
    const ny = -(q[0] - p[0]) / l
    const beira = p[0] * nx + p[1] * ny
    const sobe = alto / Math.max(0.5, beira - ax * nx - ay * ny)
    const t = Math.hypot(sobe, 1)
    return { c: sobe * beira, gx: -sobe * nx, gy: -sobe * ny, luz: escalar([(sobe * nx) / t, (sobe * ny) / t, 1 / t], LUZ), direita: -si * nx + co * ny, ponta: false }
  })
  return { forma: formaConvexa(contorno, x, y), x, y, co, si, comprimento: e.comprimento, raio: e.largura / 2, numero, facetas, fundos: [] }
}

// ---------- a quina mais perto ----------

/** Os planos em fila, prontos para a conta que roda em cada pixel. */
interface Fila {
  readonly n: number
  readonly c: Float64Array
  readonly gx: Float64Array
  readonly gy: Float64Array
  /** Quanto a altura do plano i se afasta da do j a cada px, em [i * n + j]. */
  readonly afasta: Float64Array
}

/** O plano que aparece num ponto (`a`), o vizinho dele (`b`) e a distância até a quina entre os dois, em px. */
interface Quina {
  a: number
  b: number
  longe: number
}

/** `sinal` é 1 para os planos de cima, em que aparece o mais baixo, e -1 para os de baixo, em que aparece o mais alto. */
function emFila(facetas: readonly Faceta[], sinal: 1 | -1): Fila {
  const n = facetas.length
  const afasta = new Float64Array(n * n)
  facetas.forEach((f, i) => facetas.forEach((g, j) => { afasta[i * n + j] = Math.hypot(f.gx - g.gx, f.gy - g.gy) || 1 }))
  const fila = (valor: (f: Faceta) => number): Float64Array => Float64Array.from(facetas, (f) => sinal * valor(f))
  return { n, c: fila((f) => f.c), gx: fila((f) => f.gx), gy: fila((f) => f.gy), afasta }
}

function acharQuina({ n, c, gx, gy, afasta }: Fila, dx: number, dy: number, quina: Quina): void {
  let menor = Infinity
  let segundo = Infinity
  let a = 0
  let b = 0
  for (let i = 0; i < n; i += 1) {
    const z = c[i] + gx[i] * dx + gy[i] * dy
    if (z < menor) {
      segundo = menor
      b = a
      menor = z
      a = i
    } else if (z < segundo) {
      segundo = z
      b = i
    }
  }
  quina.a = a
  quina.b = b
  quina.longe = a === b ? Infinity : (segundo - menor) / afasta[a * n + b]
}

// ---------- a pintura ----------

/** Com menos diferença de luz que isto entre um lado e o outro, o cristal lia chapado. */
const DIFERENCA_DOS_LADOS = 0.42

/**
 * A luz de cada faceta, com um lado claro e o outro escuro em qualquer rumo: no cristal que aponta para a luz (ou foge
 * dela) os dois lados pegam o mesmo tanto, e quem desempata é o lado que olha para baixo, que fica no escuro.
 */
function luzesDasFacetas(p: CristalPronto): number[] {
  const paraADireita = -p.si * LUZ[0] + p.co * LUZ[1]
  const falta = DIFERENCA_DOS_LADOS - Math.abs(paraADireita)
  if (falta <= 0) return p.facetas.map((f) => f.luz)
  const claro = Math.abs(paraADireita) > 0.12 ? Math.sign(paraADireita) : p.co > 0 ? -1 : 1
  return p.facetas.map((f) => f.luz + claro * falta * f.direita * Math.min(1, Math.hypot(f.gx, f.gy)))
}

export interface PinturaDoCristal {
  readonly escada: EscadaDoCristal
  /** Quanto da cor não pega sombra: a luz que anda por dentro (0 a 1). */
  readonly acende: number
  /** Um tanto somado ao tom do cristal inteiro. */
  readonly tom?: number
  /** Quanto o tom muda no pé: o miolo do cacho é fundo (ausente), e o do cristal aceso é claro. */
  readonly pe?: number
  /** A beira reta em que o cristal some, debaixo da parede. */
  readonly corte?: Corte
  /** O caco fino não tem fissura. */
  readonly semFissura?: boolean
  /** Quanto o claro e o escuro se afastam; ausente = 1. */
  readonly contraste?: number
}

/** Acima deste raio (px) o cristal é grande: as estrias alargam e as quinas de trás aparecem por dentro dele. */
const RAIO_DO_GRANDE = 12
/** O cristal comprido tem uma fissura a cada tanto, em px. */
const PX_POR_FISSURA = 110
/** Meia largura do fio de luz na quina (a do cristal pequeno e a do grande) e na fissura, em px. */
const FIO = 0.62
const FIO_DO_GRANDE = 1
const FIO_DA_FISSURA = 0.5
const FIO_DE_TRAS = 0.9
/** No cristal grande a fissura forte lia como risco no vidro. */
const BRILHO_DA_FISSURA = 0.6
const BRILHO_DA_FISSURA_NO_GRANDE = 0.42
/** Abaixo desta luz a faceta está contra a luz, e clareia para a beira de fora. */
const CONTRA_A_LUZ = 0.45
/** O tom de que o claro e o escuro se afastam. */
const TOM_DO_MEIO = 0.42
/** Junto da parede em que some, o cristal escurece: quanto, e em quantos px isso passa. */
const NO_ESCURO_DA_PAREDE = 0.24
const ALCANCE_DO_ESCURO = 5
/** Quanto as facetas da ponta clareiam, e quanto mais quando ela foge da luz: é por ali que a luz de dentro sai. */
const CLARAO_DA_PONTA = 0.13
const CLARAO_CONTRA_A_LUZ = 0.24
/** Quanto o tom sobe na ponta e desce no pé. */
const NA_PONTA = 0.2
const NO_PE = -0.34

/** O tom da faceta pela luz que ela pega: a de costas para a luz no fundo da escada, a de frente no pálido. */
function tomDaLuz(luz: number): number {
  return 0.02 + 0.74 * Math.max(0, Math.min(1, (luz + 0.25) / 1.2))
}

/** De 0 a 1 em um pixel, com a passagem na linha `d = 0`. */
const passagem = (d: number, escala: number): number => Math.max(0, Math.min(1, 0.5 + d * escala))

/** A fissura: um plano de dentro que corta o corpo de través; só um trecho dele brilha, e depois dele o cristal clareia. */
interface Fissura {
  readonly em: number
  readonly torta: number
  readonly lado: number
  readonly meia: number
}

/** Uma no cristal pequeno; no grande, uma a cada tanto, e curtas: atravessando o corpo elas liam como vidro riscado. */
function fissurasDe(p: CristalPronto): Fissura[] {
  const sorte = (i: number, salto: number): number => hash(i, p.numero, 8890 + salto)
  const quantas = 1 + Math.floor(p.comprimento / PX_POR_FISSURA)
  return Array.from({ length: quantas }, (_, i): Fissura => ({
    em: p.comprimento * (quantas === 1 ? 0.42 + 0.22 * sorte(1, 0) : 0.24 + (0.6 * (i + 0.15 + 0.7 * sorte(i, 1))) / quantas),
    torta: (sorte(i, 2) - 0.5) * 2.2,
    lado: (sorte(i, 3) - 0.5) * p.raio * (quantas === 1 ? 1 : 1.2),
    meia: Math.min(8, p.raio * (0.3 + 0.25 * sorte(i, 4))),
  }))
}

export function texturaDoCristal(p: CristalPronto, o: PinturaDoCristal): Textura {
  const { facetas, fundos, co, si, comprimento, raio } = p
  const { escada, acende, corte, pe = NO_PE, semFissura = false, contraste = 1 } = o
  const grande = raio > RAIO_DO_GRANDE
  const daFrente = emFila(facetas, 1)
  // O caco não tem quinas de trás.
  const deTras = grande && fundos.length > 0 ? emFila(fundos, -1) : undefined
  const frente: Quina = { a: 0, b: 0, longe: 0 }
  const tras: Quina = { a: 0, b: 0, longe: 0 }
  const luzes = luzesDasFacetas(p)
  const clarao = CLARAO_DA_PONTA + CLARAO_CONTRA_A_LUZ * Math.max(0, -co * LUZ[0] - si * LUZ[1])
  const tons = facetas.map((f, i) => TOM_DO_MEIO + (tomDaLuz(luzes[i]) - TOM_DO_MEIO) * contraste + (f.ponta ? clarao : 0) + (o.tom ?? 0))
  // Quanto o tom da faceta muda do meio para a beira de fora.
  const paraFora = luzes.map((luz) => (luz < CONTRA_A_LUZ ? 0.24 * (CONTRA_A_LUZ - luz) : -0.06))
  const r1 = p.numero * 13.7
  const r2 = p.numero * 4.3
  const reflexo = escada[5]
  const fio = grande ? FIO_DO_GRANDE : FIO
  const fina = 0.42 * Math.min(1, Math.sqrt(RAIO_DO_GRANDE / raio))
  const fissuras = semFissura ? [] : fissurasDe(p)
  const claroDaFissura = grande ? BRILHO_DA_FISSURA_NO_GRANDE : BRILHO_DA_FISSURA
  const tomDa = (i: number, deLado: number): number => tons[i] + paraFora[i] * Math.max(0, Math.min(1, (deLado * facetas[i].direita) / raio))
  return (_u, _v, x, y, _p, s, escala) => {
    const dx = x - p.x
    const dy = y - p.y
    acharQuina(daFrente, dx, dy, frente)
    const { a, b, longe: daQuina } = frente
    const corre = dx * co + dy * si
    const aoLongo = Math.max(0, Math.min(1, corre / comprimento))
    const deLado = -dx * si + dy * co
    let tom = tomDa(a, deLado)
    const troca = 0.5 - daQuina * escala
    if (troca > 0) tom += (tomDa(b, deLado) - tom) * troca
    tom += NA_PONTA * aoLongo * aoLongo + pe * (1 - aoLongo) * (1 - aoLongo)
    // As estrias de dentro correm no comprido, com a beira firme.
    const estria = ruido(deLado * fina + r2, aoLongo * 1.6 + r1)
    tom += 0.07 * passagem((estria - 0.1) / fina, escala) - 0.05 * passagem((-0.16 - estria) / fina, escala)
    let brilho = daQuina < fio ? (1 - daQuina / fio) * (0.1 + 0.62 * Math.max(0, luzes[a], luzes[b]) * (0.3 + 0.7 * aoLongo)) : 0
    if (deTras !== undefined) {
      // As quinas de trás, vistas por dentro.
      acharQuina(deTras, dx, dy, tras)
      tom += 0.05 * fundos[tras.a].luz * passagem(tras.longe, escala)
      if (tras.longe < FIO_DE_TRAS) brilho = Math.max(brilho, 0.13 * (1 - tras.longe / FIO_DE_TRAS))
    }
    for (const f of fissuras) {
      const daFissura = (corre - f.em - f.torta * (deLado - f.lado)) / Math.sqrt(1 + f.torta * f.torta)
      tom += 0.05 * passagem(daFissura, escala) * Math.max(0, 1 - Math.max(0, daFissura) / (raio * 2.2))
      const nela = Math.abs(deLado - f.lado) / f.meia
      if (nela < 1) brilho = Math.max(brilho, claroDaFissura * (1 - nela * nela) * (1 - Math.abs(daFissura) / FIO_DA_FISSURA))
    }
    const daParede = corte === undefined ? 0 : x * corte.nx + y * corte.ny - corte.c
    if (corte !== undefined) tom -= NO_ESCURO_DA_PAREDE * Math.exp(-Math.max(0, daParede) / ALCANCE_DO_ESCURO)
    corDoTom(escada, tom, s)
    if (brilho > 0) {
      s[0] += (reflexo[0] - s[0]) * brilho
      s[1] += (reflexo[1] - s[1]) * brilho
      s[2] += (reflexo[2] - s[2]) * brilho
    }
    s[4] = acende
    if (corte !== undefined) s[5] *= passagem(daParede, escala)
  }
}

/** A sombra de um cristal no de baixo: mais longa quanto mais alto ele passa. */
function sombraNoDeBaixo(largura: number): Projecao {
  return { dist: 1.2 + largura * 0.1, forca: 0.5, suave: 0.9 + largura * 0.045 }
}

/** Põe o cristal na cena, por cima do que já está lá. */
export function porCristal(c: ContextoDoCarimbo, cena: Cena, p: CristalPronto, pintura: PinturaDoCristal): void {
  cena.partes.push(
    c.peca(pintura.corte === undefined ? p.forma : atravessada(p.forma, pintura.corte), { classe: 'liso', rgb: pintura.escada[2] }, {
      bisel: Math.min(1.2, 0.35 + p.raio * 0.045),
      contorno: 0.1,
      semente: p.numero,
      textura: texturaDoCristal(p, pintura),
      projeta: sombraNoDeBaixo(p.raio * 2),
    }),
  )
}
