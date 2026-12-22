/**
 * APOIO DA HORTA E QUINTAL (22/12/2026, família "Horta e quintal" do item 16 do goal): o que as abóboras e o espantalho
 * visto de cima dividem: a cor em degraus, o talo e o feixe de palha.
 *
 * A COR TEM DEGRAUS, da sombra ao brilho, e a luz só escolhe o degrau. Laranja que perde luz por conta vira marrom sujo;
 * o da escada passa pelo queimado, e é isso que diz "abóbora". O mesmo com a palha: a sombra dela é parda, nunca cinza.
 *
 * O TALO é tudo o que é roliço e torto (o cabo, a rama, a gavinha, a vara): a luz do cilindro acompanha a curva. O FEIXE é a
 * palha amarrada: os fios abrem em leque da amarra para a ponta, cada um com o tom e o comprimento dele. Fio por fio seriam
 * trinta peças; é uma só, com a ponta desfiada na própria forma.
 */
import { hash, misturar, type Rgb } from '../../ruido'
import type { Caixa, Forma, Ponto } from './formas'
import { ruido, type Cena, type OpcoesDaPeca, type Textura } from './motor'
import type { ContextoDoMovel } from './contexto'
import { porDegrau } from './apoioDasCercas'
import { claridade, inclinacaoDoRolo, liso, luzNaCoisa } from './apoioDosLivrosEPapeis'

/** Uma cor em degraus, da sombra ao brilho. */
export type Escada = readonly Rgb[]

/** A palha: o pardo do fundo do feixe, o dourado ao sol e a ponta quase creme. */
export const PALHA: Escada = [[0x6a, 0x54, 0x36], [0x8c, 0x72, 0x43], [0xaa, 0x8c, 0x4c], [0xc6, 0xa8, 0x5f], [0xd8, 0xbc, 0x74], [0xe6, 0xd0, 0x90], [0xee, 0xe0, 0xaa]]

/** Quantos degraus a luz sobe ou desce. Do lado da sombra ela anda devagar: senão o escuro come a cor. */
const SOBE = 5.4
const DESCE = 2.4
export const degrausDaLuz = (claro: number): number => claro * (claro > 0 ? SOBE : DESCE)

const CREME: Rgb = [0xf0, 0xe6, 0xcc]
/** Os degraus de um pano que o mestre escolheu: vezes a cor dele e quanto puxa para o creme. */
const DO_PANO: readonly (readonly [vezes: number, creme: number])[] = [[0.5, 0], [0.68, 0], [0.86, 0.02], [1.02, 0.05], [1.14, 0.14], [1.2, 0.3]]

export function escadaDoPano(cor: Rgb): Escada {
  return DO_PANO.map(([vezes, creme]) => misturar([Math.min(236, cor[0] * vezes), Math.min(236, cor[1] * vezes), Math.min(236, cor[2] * vezes)], CREME, creme))
}

/** A curva mole que passa pelos pontos (Catmull-Rom), aberta, em `passos` pedaços entre dois vizinhos. */
export function curvaMole(pontos: readonly Ponto[], passos = 5): Ponto[] {
  const n = pontos.length
  const saida: Ponto[] = [pontos[0]]
  for (let i = 0; i + 1 < n; i += 1) {
    const [a, b, c, d] = [pontos[Math.max(0, i - 1)], pontos[i], pontos[i + 1], pontos[Math.min(n - 1, i + 2)]]
    for (let j = 1; j <= passos; j += 1) {
      const t = j / passos
      const eixo = (k: 0 | 1): number => 0.5 * (2 * b[k] + (c[k] - a[k]) * t + (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * t * t + (3 * b[k] - a[k] - 3 * c[k] + d[k]) * t * t * t)
      saida.push([eixo(0), eixo(1)])
    }
  }
  return saida
}

// ---------- o talo ----------

export interface Talo {
  readonly pontos: readonly Ponto[]
  /** O raio no pé e na ponta (px). */
  readonly r: number
  readonly rDaPonta?: number
  readonly escada: Escada
  /** O degrau dele no plano. */
  readonly tom: number
  readonly sem: number
  /** Sulcos ao comprido: quantos cabem na largura (o cabo da abóbora). */
  readonly sulcos?: number
}

/** O ponto mais perto do eixo do talo: [px andados, px de lado, rumo x, rumo y]. */
const NO_EIXO = new Float64Array(4)

/** Um pau roliço e torto pelos pontos, com a luz do cilindro acompanhando a curva. Devolve a forma, para a sombra no chão. */
export function porTalo(c: ContextoDoMovel, cena: Cena, q: Talo, o: OpcoesDaPeca = {}): Forma {
  const { pontos, r, escada, sem } = q
  const rDaPonta = q.rDaPonta ?? r
  const trechos: { ax: number; ay: number; ux: number; uy: number; l: number; de: number }[] = []
  let total = 0
  let [x0, y0, x1, y1] = [Infinity, Infinity, -Infinity, -Infinity]
  pontos.forEach(([x, y], i) => {
    x0 = Math.min(x0, x)
    y0 = Math.min(y0, y)
    x1 = Math.max(x1, x)
    y1 = Math.max(y1, y)
    if (i === 0) return
    const [ax, ay] = pontos[i - 1]
    const l = Math.hypot(x - ax, y - ay) || 1e-6
    trechos.push({ ax, ay, ux: (x - ax) / l, uy: (y - ay) / l, l, de: total })
    total += l
  })
  const folga = Math.max(r, rDaPonta) * 1.1 + 0.4
  const b: Caixa = [x0 - folga, y0 - folga, x1 + folga, y1 + folga]
  const noEixo = (x: number, y: number): number => {
    let menor = Infinity
    for (const t of trechos) {
      const [wx, wy] = [x - t.ax, y - t.ay]
      const ao = wx * t.ux + wy * t.uy
      const preso = ao < 0 ? 0 : ao > t.l ? t.l : ao
      const fora = wy * t.ux - wx * t.uy
      const dd = (ao - preso) * (ao - preso) + fora * fora
      if (dd >= menor) continue
      menor = dd
      NO_EIXO[0] = t.de + preso
      NO_EIXO[1] = fora
      NO_EIXO[2] = t.ux
      NO_EIXO[3] = t.uy
    }
    return Math.sqrt(menor)
  }
  const raioEm = (ao: number): number => r + ((rDaPonta - r) * ao) / total + (r > 1.4 ? 0.22 * r * ruido(ao * 0.35 + sem, sem * 1.7) : 0)
  const forma: Forma = {
    b,
    d(x, y) {
      const longe = noEixo(x, y)
      return longe - raioEm(NO_EIXO[0])
    },
  }
  const luz = luzNaCoisa(c.giro, 0)
  const sulcos = q.sulcos ?? 0
  const textura: Textura = (_u, _v, x, y, _p, s) => {
    noEixo(x, y)
    const [ao, fora, ux, uy] = NO_EIXO
    const l = fora / raioEm(ao)
    const inc = inclinacaoDoRolo(l) * 0.8
    let tom = q.tom + degrausDaLuz(claridade(luz, -uy * inc, ux * inc)) + 0.9 * ruido(ao * 0.3 + sem, l * 2.1)
    if (sulcos > 0) {
      const f = l * sulcos * 0.5 + 0.3 * ruido(ao * 0.2, sem)
      const doSulco = Math.abs(f - Math.round(f))
      tom -= 1.5 * Math.max(0, 1 - doSulco / 0.2)
    }
    porDegrau(s, escada, tom)
  }
  cena.partes.push(c.peca(forma, liso(escada[Math.round(q.tom)]), { bisel: 0, contorno: r > 1 ? 0.16 : 0.08, semente: sem % 97, textura, ...o }))
  return forma
}

// ---------- o feixe de palha ----------

export interface Feixe {
  /** Da amarra à ponta do fio mais comprido (px). */
  readonly de: Ponto
  readonly ate: Ponto
  /** A meia largura na amarra e na ponta (px). */
  readonly pe: number
  readonly ponta: number
  readonly sem: number
  /** O degrau do meio dele na escada da palha. */
  readonly tom?: number
  /** Quanto o fio mais curto encolhe, em fração do comprimento. */
  readonly desigual?: number
}

/** A largura de um fio na ponta do feixe (px): menos que isto ele some a 64 px por casa. */
const LARGURA_DO_FIO = 1.5

/** A palha amarrada, aberta em leque da amarra para a ponta. Devolve a forma, para a sombra no chão. */
export function porFeixe(c: ContextoDoMovel, cena: Cena, q: Feixe, o: OpcoesDaPeca = {}): Forma {
  const [ax, ay] = q.de
  const comprido = Math.hypot(q.ate[0] - ax, q.ate[1] - ay)
  const [ux, uy] = [(q.ate[0] - ax) / comprido, (q.ate[1] - ay) / comprido]
  const { sem, pe, ponta } = q
  const desigual = q.desigual ?? 0.36
  const n = Math.max(3, Math.round((Math.max(pe, ponta) * 2) / LARGURA_DO_FIO))
  const fio = (l: number): number => Math.max(0, Math.min(n - 1, Math.floor((l * 0.5 + 0.5) * n)))
  const tons = Float32Array.from({ length: n }, (_v, i) => (hash(i, sem, 741) - 0.5) * 2.6 - (hash(i, sem, 742) < 0.22 ? 1.3 : 0))
  // Os fios do meio vão mais longe; os da beira ficam pelo caminho.
  const fins = Float32Array.from({ length: n }, (_v, i) => comprido * (1 - desigual * hash(i, sem, 743) * (0.55 + 0.45 * Math.abs((i + 0.5) / n - 0.5) * 2)))
  const meia = (u: number): number => pe + (ponta - pe) * Math.max(0, Math.min(1, u / comprido)) ** 1.25
  const forma: Forma = {
    b: ((): Caixa => {
      const m = Math.max(pe, ponta) + 0.8
      const xs = [ax - uy * m, ax + uy * m, q.ate[0] - uy * m, q.ate[0] + uy * m]
      const ys = [ay - ux * m, ay + ux * m, q.ate[1] - ux * m, q.ate[1] + ux * m]
      return [Math.min(...xs) - 0.5, Math.min(...ys) - 0.5, Math.max(...xs) + 0.5, Math.max(...ys) + 0.5]
    })(),
    d(x, y) {
      const u = (x - ax) * ux + (y - ay) * uy
      const v = (y - ay) * ux - (x - ax) * uy
      const w = meia(u)
      const l = v / w
      const i = fio(l)
      // Cada fio acaba em bico: longe do meio dele, acaba antes.
      const doMeio = Math.abs((l * 0.5 + 0.5) * n - i - 0.5)
      return Math.max(Math.abs(v) - w, -u, (u - fins[i] + doMeio * 4.4) * 0.45)
    },
  }
  const luz = luzNaCoisa(c.giro, 0)
  const textura: Textura = (_u, _v, x, y, _p, s, escala) => {
    const u = (x - ax) * ux + (y - ay) * uy
    const v = (y - ay) * ux - (x - ax) * uy
    const l = v / meia(u)
    const i = fio(l)
    const noFio = (l * 0.5 + 0.5) * n - i - 0.5
    const inc = inclinacaoDoRolo(l) * 0.55
    const miudo = escala < 1.5 ? 0.7 : 1
    let tom = (q.tom ?? 3.6) + degrausDaLuz(claridade(luz, -uy * inc, ux * inc)) + miudo * (tons[i] + 0.9 * ruido(u * 0.16 + i * 13, sem))
    tom -= miudo * 4.5 * Math.max(0, Math.abs(noFio) - 0.3)
    porDegrau(s, PALHA, tom)
  }
  cena.partes.push(c.peca(forma, liso(PALHA[3]), { bisel: 0, contorno: 0.1, semente: sem % 97, textura, ...o }))
  return forma
}
