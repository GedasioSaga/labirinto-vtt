/**
 * A SUPERFÍCIE DA ÁGUA (22/12/2026; não é carimbo): a bolha e a gotinha que `bolhaNaAgua.ts` e a poça de esgoto
 * (`pocaRasa.ts`) dividem, e a tinta transparente em camadas com que as duas peças são pintadas.
 *
 * A bolha NÃO TEM COR: é um escuro fraco na beira, um claro fraco no miolo e um brilho firme, por cima do líquido que
 * estiver lá. Por isso serve na água, no esgoto, no ácido, no piche e na lava. O volume vem de quatro coisas, as mesmas de
 * uma gota de vidro: o brilho no alto à esquerda, a meia-lua clara do lado oposto (a luz que atravessou), a beira que
 * escurece mais desse lado e a sombra fina que cai fora dela.
 */
import { limitar01, passoSuave, rgb, type Rgb } from '../../texturas/ruido'
import type { Caixa, Forma } from '../../texturas/meioTermo/moveis/formas'
import { ruido, type Cena, type Textura } from '../../texturas/meioTermo/moveis/motor'
import { folha } from './_chaoSujo'
import { LUZ_X, LUZ_Y, VOLTA } from './_folha'
import { AGUA } from './_ondas'
import type { ContextoDoCarimbo } from './pintura'

/** O escuro da beira e da sombra: um petróleo que não puxa a cor do líquido. */
export const FUNDURA: Rgb = rgb('#17323a')
/** O claro do miolo e o branco do brilho. */
export const CLARO: Rgb = AGUA.fraca
export const BRILHO: Rgb = AGUA.crista

/** Põe `cor` por cima do que o ponto já tem, com a cobertura `a` de 0 a 1. `s` = [r, g, b, luz, emissão, alfa]. */
export function cobrir(s: Float32Array, cor: Rgb, a: number): void {
  if (a <= 0) return
  const total = a + s[5] * (1 - a)
  for (let q = 0; q < 3; q += 1) s[q] += (cor[q] - s[q]) * (a / total)
  s[5] = total
}

/** O quanto a forma cobre o pixel que está a `d` px da beira dela (negativo = dentro). */
export function firme(d: number, escala: number): number {
  return limitar01(0.5 - d * escala)
}

// ---------- a bolha ----------

export type Feitio = 'gota' | 'losango' | 'virgula'

export interface Bolha {
  /** O meio e o raio, em px do motor, já no giro. */
  readonly x: number
  readonly y: number
  readonly raio: number
  /** Quanto ela foge do redondo, em fração do raio, e para onde estica (radianos). */
  readonly oval: number
  readonly vira: number
  readonly feitio: Feitio
  /** De que lado do rumo da luz fica o brilho, em radianos. */
  readonly desvia: number
  /** O tamanho da meia-lua do lado oposto. Ausente = 1. */
  readonly lua?: number
  /** Onde mora o brilho, do meio (0) à pele (1). Ausente = 0,6. */
  readonly brilho?: number
}

/** A distância até a beira da bolha, em px. */
function atePele(b: Bolha, x: number, y: number): number {
  const dx = x - b.x
  const dy = y - b.y
  const r2 = dx * dx + dy * dy
  if (r2 < 1e-6) return -b.raio
  const estica = ((dx * dx - dy * dy) * Math.cos(2 * b.vira) + 2 * dx * dy * Math.sin(2 * b.vira)) / r2
  return Math.sqrt(r2) - b.raio * (1 + b.oval * estica)
}

const LUGAR_DO_BRILHO = 0.6
const RUMO_DA_LUZ = Math.atan2(LUZ_Y, LUZ_X)

/** O quanto o brilho cobre o ponto: uma mancha firme, curvada como a cúpula, e o pingo que a acompanha. */
function brilhoDaBolha(b: Bolha, dx: number, dy: number, r: number, escala: number): number {
  const longe = b.raio * (b.brilho ?? LUGAR_DO_BRILHO)
  let volta = Math.atan2(dy, dx) - RUMO_DA_LUZ - b.desvia
  volta -= Math.round(volta / VOLTA) * VOLTA
  const a = volta * longe
  const v = r - longe
  const [longo, gordo] = b.feitio === 'virgula' ? [0.46, 0.085] : b.feitio === 'gota' ? [0.31, 0.125] : [0.3, 0.15]
  const u = a / (longo * b.raio)
  let meia = -1
  if (Math.abs(u) < 1) {
    if (b.feitio === 'gota') meia = Math.sqrt(1 - u * u) * (1 - 0.5 * u) * 0.86
    else if (b.feitio === 'losango') meia = 1 - Math.abs(u)
    else meia = (1 - Math.abs(u)) ** 0.6 * (1 - 0.35 * u)
  }
  const mancha = firme(Math.abs(v) - Math.max(0.55, gordo * b.raio) * meia, escala)
  const lado = b.feitio === 'virgula' ? -1 : 1
  const pingo = firme(Math.hypot(a - lado * (longo + 0.17) * b.raio, v + 0.02 * b.raio) - Math.max(0.6, 0.06 * b.raio), escala)
  return Math.max(mancha * 0.86, pingo * 0.66)
}

/** O rasgo no alto da bolha: some a película e aparece o líquido, na sombra dela. O beiço só acende onde olha para a luz. */
function rasgar(s: Float32Array, rasgo: Forma, dentro: number, x: number, y: number, escala: number): void {
  const d = rasgo.d(x, y)
  if (d > 2.4) return
  const aberto = firme(d, escala) * dentro
  if (aberto > 0) {
    s[5] *= 1 - aberto
    cobrir(s, FUNDURA, aberto * (0.1 + 0.3 * passoSuave(-1.2, 1, rasgo.d(x + LUZ_X * 3, y + LUZ_Y * 3))))
  }
  const olha = passoSuave(-0.7, 0.8, rasgo.d(x - LUZ_X * 1.4, y - LUZ_Y * 1.4) - d)
  cobrir(s, BRILHO, dentro * (0.16 + 0.44 * olha) * firme(Math.abs(d - 0.5) - 0.25 - 0.3 * olha, escala))
}

/** Bolhas que se encostam dividem uma parede: o ponto é da que o tem mais fundo. */
function texturaDasBolhas(bolhas: readonly Bolha[], rasgo?: Forma): Textura {
  return (_u, _v, x, y, p, s, escala) => {
    s[5] = 0
    let dona = bolhas[0]
    let d = Infinity
    let vizinha = Infinity
    let sombra = Infinity
    for (const b of bolhas) {
      const e = atePele(b, x, y)
      if (e < d) {
        vizinha = d
        d = e
        dona = b
      } else if (e < vizinha) vizinha = e
      const cai = 0.9 + b.raio * 0.085
      sombra = Math.min(sombra, atePele(b, x + LUZ_X * cai, y + LUZ_Y * cai))
    }
    const dentro = firme(d, escala)
    const dx = x - dona.x
    const dy = y - dona.y
    const r = Math.sqrt(dx * dx + dy * dy)
    const paraALuz = r < 1e-3 ? 0 : (dx * LUZ_X + dy * LUZ_Y) / r
    // Fora: a sombra fina e, do lado da luz, a água que sobe na pele.
    if (dentro < 1) {
      cobrir(s, FUNDURA, 0.3 * passoSuave(1.5, -1.1, sombra) * (1 - dentro))
      cobrir(s, CLARO, 0.3 * passoSuave(2.1, 0, d) * passoSuave(-0.1, 0.8, paraALuz) * (1 - dentro))
    }
    if (dentro <= 0) return
    const q = Math.min(1, 1 + d / dona.raio)
    const nuvem = ruido(x * (2.6 / dona.raio) + p.su, y * (2.6 / dona.raio) + p.sv)
    cobrir(s, CLARO, dentro * (0.1 + 0.1 * passoSuave(0.5, -0.7, paraALuz * q) + 0.09 * nuvem))
    // A beira: uma faixa que fecha para fora e a pele, um fio firme.
    const longeDaLuz = 0.5 - 0.5 * paraALuz
    cobrir(s, FUNDURA, dentro * (0.2 + 0.16 * longeDaLuz) * passoSuave(0.66, 0.98, q))
    cobrir(s, FUNDURA, dentro * (0.16 + 0.2 * longeDaLuz) * firme(-d - 0.95, escala))
    // A meia-lua da luz que atravessou.
    const lua = dona.lua ?? 1
    const arco = passoSuave(1 - 0.52 * lua, 0.99, -paraALuz)
    if (arco > 0) cobrir(s, BRILHO, dentro * (0.2 + 0.22 * arco) * firme(Math.abs(r - dona.raio * 0.8) - dona.raio * 0.07 * lua * arco, escala * 0.5))
    // A parede entre duas que se encostam.
    if (vizinha < 2) cobrir(s, CLARO, dentro * 0.5 * firme(Math.abs(vizinha - d) / 2 - 0.45, escala) * passoSuave(0.6, -0.6, vizinha))
    cobrir(s, BRILHO, dentro * brilhoDaBolha(dona, dx, dy, r, escala))
    if (rasgo) rasgar(s, rasgo, dentro, x, y, escala)
  }
}

/** A caixa das bolhas, com a folga da sombra. */
function caixaDas(bolhas: readonly Bolha[]): Caixa {
  const folga = (b: Bolha): number => b.raio * (1 + b.oval) + 4 + b.raio * 0.1
  return [
    Math.min(...bolhas.map((b) => b.x - folga(b))),
    Math.min(...bolhas.map((b) => b.y - folga(b))),
    Math.max(...bolhas.map((b) => b.x + folga(b))),
    Math.max(...bolhas.map((b) => b.y + folga(b))),
  ]
}

/** Põe as bolhas na cena, numa peça só. Com `rasgo`, o alto delas está aberto ali. */
export function porBolhas(c: ContextoDoCarimbo, cena: Cena, bolhas: readonly Bolha[], semente: number, rasgo?: Forma): void {
  cena.partes.push(c.peca(folha(caixaDas(bolhas)), { classe: 'liso', rgb: CLARO }, { bisel: 0, contorno: 0, semente, textura: texturaDasBolhas(bolhas, rasgo) }))
}

// ---------- a gotinha ----------

export interface Gota {
  readonly x: number
  readonly y: number
  readonly raio: number
  /** Para onde ela voa (radianos) e o quanto estica nesse rumo: 0 = redonda. */
  readonly rumo: number
  readonly estica: number
}

/** A gota que caiu fora: um ponto de água com o brilho de um lado e a sombra do outro. */
export function porGotas(c: ContextoDoCarimbo, cena: Cena, gotas: readonly Gota[], semente: number): void {
  gotas.forEach((g, n) => {
    const co = Math.cos(g.rumo)
    const si = Math.sin(g.rumo)
    const longa = 1 + g.estica
    const d = (x: number, y: number): number => (Math.hypot(((x - g.x) * co + (y - g.y) * si) / longa, -(x - g.x) * si + (y - g.y) * co) - g.raio) * 0.9
    const folga = g.raio * longa + 3
    const textura: Textura = (_u, _v, x, y, _p, s, escala) => {
      s[5] = 0
      const e = d(x, y)
      const dentro = firme(e, escala)
      const cai = 0.7 + g.raio * 0.2
      cobrir(s, FUNDURA, 0.32 * passoSuave(0.9, -0.7, d(x + LUZ_X * cai, y + LUZ_Y * cai)) * (1 - dentro))
      if (dentro <= 0) return
      const lado = ((x - g.x) * LUZ_X + (y - g.y) * LUZ_Y) / g.raio
      cobrir(s, CLARO, dentro * (0.26 + 0.26 * passoSuave(0.2, -0.8, lado)))
      cobrir(s, FUNDURA, dentro * 0.32 * firme(-e - 0.7, escala) * (0.6 + 0.4 * passoSuave(0.4, -0.6, lado)))
      cobrir(s, BRILHO, dentro * 0.86 * firme(Math.hypot(x - g.x - LUZ_X * g.raio * 0.38, y - g.y - LUZ_Y * g.raio * 0.38) - Math.max(0.5, g.raio * 0.27), escala))
    }
    cena.partes.push(c.peca(folha([g.x - folga, g.y - folga, g.x + folga, g.y + folga]), { classe: 'liso', rgb: CLARO }, { bisel: 0, contorno: 0, semente: semente + n, textura }))
  })
}
