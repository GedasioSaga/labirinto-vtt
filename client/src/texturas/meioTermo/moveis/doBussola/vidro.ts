/**
 * A ESFERA DE VIDRO COM AGULHA das bússolas (`../bussolaDePedestal.ts`, `../bussolaDeEsfera.ts`,
 * `../bussolaDeAmpulheta.ts`): o miolo do vidro com a lua de luz que junta embaixo, à direita; a pele com a beira acesa
 * e o reflexo em vírgula; o fosco; o vidro em estrela; e a agulha de duas cores, vermelho-tijolo e marfim, sem letra
 * nenhuma. Não é um objeto.
 *
 * As medidas são as do desenho de quem chama (a prancheta de `../canhaoColossal.ts`), e a luz vem de cima, à esquerda.
 * O vidro é desenhado em camadas, de trás para a frente: `miolo`, o que está dentro (a agulha, a ilha), `pele`. A
 * agulha que gira fica fora do reflexo: a vírgula mora entre `RAIO_LIVRE` e a beira.
 */
import type { Rgb } from '../../../ruido'
import { batida, por, tingir as porTom, type EscalaDeTons, type Prancheta } from '../canhaoColossal'
import { anel, cadeia, dentroDe, elipse, poligono, uniao, type Forma, type Ponto } from '../formas'
import { ruido } from '../motor'
import { suave, tingir } from '../pedraDeMuralha'

/** Para onde fica a luz, na tela (para a esquerda e para cima). */
export const LUZ_X = -0.7
export const LUZ_Y = -0.72

export interface Esfera {
  readonly cx: number
  readonly cy: number
  readonly r: number
}

/** Aceso: a luz quente de dentro. Escuro: o vidro limpo no escuro. Fosco: o leitoso, sem luz. */
export type EstadoDoVidro = 'aceso' | 'escuro' | 'fosco'

interface Paleta {
  readonly centro: Rgb
  readonly meio: Rgb
  readonly beira: Rgb
  readonly lua: Rgb
  /** A parte da cor que não pega sombra (a luz de dentro). */
  readonly brilho: number
}

const PALETAS: Readonly<Record<EstadoDoVidro, Paleta>> = {
  aceso: { centro: [0xb0, 0x92, 0x6e], meio: [0x52, 0x46, 0x52], beira: [0x29, 0x25, 0x31], lua: [0xc4, 0xa6, 0x7e], brilho: 0.6 },
  escuro: { centro: [0x4c, 0x50, 0x64], meio: [0x3a, 0x3c, 0x4e], beira: [0x25, 0x23, 0x2f], lua: [0x8a, 0x92, 0xa4], brilho: 0 },
  fosco: { centro: [0x86, 0x7e, 0x88], meio: [0x72, 0x6a, 0x76], beira: [0x52, 0x4a, 0x58], lua: [0x9c, 0x94, 0x9c], brilho: 0 },
}

const CLARO_DO_FOSCO: Rgb = [0xa6, 0x9e, 0xa6]
const DO_CEU: Rgb = [0xd8, 0xd0, 0xd2]
const BEIRA_ACESA: Rgb = [0xb6, 0xae, 0xb8]
const DO_CHAO: Rgb = [0x8c, 0x82, 0x8c]

/** O miolo do vidro: o fundo escuro na beira grossa, o meio e a lua de luz que atravessa a bola e junta do outro lado. */
export function miolo(pr: Prancheta, e: Esfera, estado: EstadoDoVidro, sal: number): void {
  const pal = PALETAS[estado]
  por(pr, elipse(e.cx, e.cy, e.r, e.r), (x, y, s) => {
    const [u, v] = [(x - e.cx) / e.r, (y - e.cy) / e.r]
    const d = Math.sqrt(u * u + v * v)
    tingir(s, pal.centro, 1)
    tingir(s, pal.meio, suave(0.08, 0.62, d + ruido((x / e.r) * 2.2 + sal, (y / e.r) * 2.2) * 0.16))
    tingir(s, pal.beira, suave(0.74, 1.01, d))
    const lado = Math.max(0, (u * 0.62 + v * 0.78) / Math.max(d, 1e-3))
    tingir(s, pal.lua, 0.85 * lado * lado * suave(0.4, 0.7, d) * suave(0.98, 0.8, d))
    if (estado === 'fosco') tingir(s, CLARO_DO_FOSCO, 0.42 * suave(0.3, -0.8, u + v) + ruido((x / e.r) * 9 + sal, (y / e.r) * 9) * 0.12)
    if (pal.brilho > 0) s[4] = pal.brilho * (1 - suave(0.1, 0.92, d))
  }, { contorno: 0.32 })
}

/** Onde a agulha que gira não chega: o reflexo e a beira ficam daqui para fora (fração do raio). */
export const RAIO_LIVRE = 0.82

export interface Reflexo {
  /** O raio do meio da vírgula (fração do raio da esfera) e o da cabeça dela. */
  readonly raio: number
  readonly cabeca: number
  /** O pontinho de luz embaixo da vírgula (só nas esferas pequenas, que não giram nada). */
  readonly ponto: boolean
}

export const REFLEXO_DA_GRANDE: Reflexo = { raio: 0.885, cabeca: 0.068, ponto: false }
export const REFLEXO_DA_PEQUENA: Reflexo = { raio: 0.6, cabeca: 0.16, ponto: true }

/** A vírgula de luz em volta de (cx, cy): a cabeça redonda em cima, à esquerda, e o rabo que afina pela curva. */
function virgula(e: Esfera, re: Reflexo): Forma {
  const a0 = 232 * (Math.PI / 180)
  const R = re.raio * e.r
  const h = re.cabeca * e.r
  const cabeca = elipse(e.cx + Math.cos(a0) * R, e.cy + Math.sin(a0) * R, h, h)
  const fora: Ponto[] = []
  const dentro: Ponto[] = []
  const passos = 9
  for (let i = 0; i <= passos; i += 1) {
    const f = i / passos
    const a = a0 - f * 0.78
    const meia = h * (1 - f) ** 1.3 * 0.92
    fora.push([e.cx + Math.cos(a) * (R + meia), e.cy + Math.sin(a) * (R + meia)])
    dentro.push([e.cx + Math.cos(a) * (R - meia), e.cy + Math.sin(a) * (R - meia)])
  }
  return uniao(cabeca, poligono([...fora, ...dentro.reverse()]))
}

/** A pele do vidro: a beira acesa em cima, à esquerda, o fio do chão embaixo, à direita, e a vírgula. */
export function pele(pr: Prancheta, e: Esfera, estado: EstadoDoVidro, re: Reflexo): void {
  const fosco = estado === 'fosco'
  const casca = anel(e.cx, e.cy, e.r * 0.985, e.r * 0.985, e.r * 0.9, e.r * 0.9)
  const metade = (vx: number, vy: number, corte: number): Forma => ({
    b: [e.cx - e.r, e.cy - e.r, e.cx + e.r, e.cy + e.r],
    d: (x, y) => corte * e.r - ((x - e.cx) * vx + (y - e.cy) * vy),
  })
  por(pr, dentroDe(casca, metade(LUZ_X, LUZ_Y, 0.5)), (_x, _y, s) => tingir(s, BEIRA_ACESA, 1), { contorno: 0, alfa: fosco ? 0.3 : 0.5, suave: e.r * 0.05 })
  por(pr, dentroDe(casca, metade(-LUZ_X, -LUZ_Y, 0.62)), (_x, _y, s) => tingir(s, DO_CHAO, 1), { contorno: 0, alfa: fosco ? 0.2 : 0.34, suave: e.r * 0.04 })
  // A janela larga e mole que o vidro devolve, por dentro da beira acesa.
  por(pr, dentroDe(anel(e.cx + e.r * 0.05, e.cy + e.r * 0.05, e.r * 0.8, e.r * 0.8, e.r * 0.58, e.r * 0.58), metade(LUZ_X, LUZ_Y, 0.42)), (_x, _y, s) => tingir(s, BEIRA_ACESA, 1), { contorno: 0, alfa: fosco ? 0.1 : 0.17, suave: e.r * 0.09 })
  por(pr, virgula(e, re), (_x, _y, s) => tingir(s, DO_CEU, 1), { contorno: 0, alfa: fosco ? 0.45 : 0.86, suave: e.r * 0.012 })
  if (re.ponto) {
    const a = 252 * (Math.PI / 180)
    const R = (re.raio + re.cabeca * 1.9) * e.r
    const rp = re.cabeca * 0.42 * e.r
    por(pr, elipse(e.cx + Math.cos(a) * R, e.cy + Math.sin(a) * R, rp, rp), (_x, _y, s) => tingir(s, DO_CEU, 1), { contorno: 0, alfa: fosco ? 0.4 : 0.8 })
  }
}

// ---------- a agulha ----------

const TIJOLO = { fundo: [0x5e, 0x28, 0x26] as Rgb, meio: [0x92, 0x40, 0x35] as Rgb, luz: [0xb4, 0x60, 0x4e] as Rgb }
const MARFIM = { fundo: [0x86, 0x7c, 0x70] as Rgb, meio: [0xbe, 0xb2, 0x9e] as Rgb, luz: [0xd8, 0xce, 0xba] as Rgb }

export interface Agulha {
  readonly cx: number
  readonly cy: number
  /** De ponta a ponta e a largura no meio. */
  readonly comprimento: number
  readonly largura: number
  /** Para onde a ponta vermelha aponta, em graus da tela (0 = direita, 90 = para baixo). */
  readonly angulo: number
  /** Quanto a ponta foge para dentro do vidro (1 = deitada de frente; menos = inclinada). */
  readonly encurta?: number
  readonly alfa?: number
  /** O tom do latão do pino (a ferragem escolhida). */
  readonly pino: EscalaDeTons
}

/** As duas metades em losango: cada uma com a quina no meio, o lado de cima aceso e o de baixo na sombra. */
export function agulha(pr: Prancheta, ag: Agulha): void {
  const a = (ag.angulo * Math.PI) / 180
  const [c, s] = [Math.cos(a), Math.sin(a)]
  const meio = (ag.comprimento / 2) * (ag.encurta ?? 1)
  const w = ag.largura / 2
  const ponta = (sinal: number): Ponto => [ag.cx + c * meio * sinal, ag.cy + s * meio * sinal]
  const lados: Ponto[] = [[ag.cx - s * w, ag.cy + c * w], [ag.cx + s * w, ag.cy - c * w]]
  const alfa = ag.alfa ?? 1
  for (const [sinal, cor] of [[-1, MARFIM], [1, TIJOLO]] as const) {
    por(pr, poligono([ponta(sinal), lados[0], lados[1]]), (x, y, sa, p) => {
      // O lado da quina que olha para a luz acende.
      const deLado = (x - ag.cx) * -s + (y - ag.cy) * c
      const paraALuz = (-s * LUZ_X + c * LUZ_Y) * (deLado > 0 ? 1 : -1)
      tingir(sa, cor.meio, 1)
      tingir(sa, paraALuz > 0 ? cor.luz : cor.fundo, Math.abs(paraALuz) * 0.85)
      tingir(sa, cor.fundo, 0.18 + batida(x * 3, y * 3, p) * 0.6)
    }, { contorno: 0.42, alfa, projeta: alfa < 1 ? undefined : { dist: ag.largura * 0.5, forca: 0.32, suave: ag.largura * 0.3 } })
  }
  // O pino: o latão em cúpula, com o brilho no alto.
  const rp = ag.largura * 0.42
  por(pr, elipse(ag.cx, ag.cy, rp, rp), (x, y, sa) => porTom(sa, ag.pino, 0.4 + (0.5 * ((x - ag.cx) * LUZ_X + (y - ag.cy) * LUZ_Y)) / rp), { contorno: 0.36, alfa })
}

// ---------- o vidro em estrela ----------

/** As trincas que saem do golpe, em fração do raio: [ângulo em graus, comprimento, entorta]. Desiguais. */
const RAIOS_DA_ESTRELA: readonly (readonly [number, number, number])[] = [
  [-80, 0.95, 0.12], [-28, 0.7, -0.1], [12, 1.1, 0.08], [64, 0.62, 0.14], [118, 0.98, -0.12], [168, 0.74, 0.1], [214, 1.05, -0.06], [262, 0.5, 0.1],
]

/** O vidro em estrela: o buraco do golpe em (gx, gy) e as trincas, presas dentro da esfera. */
export function estrela(pr: Prancheta, e: Esfera, gx: number, gy: number, alcance: number, larg: number): void {
  const vidro = elipse(e.cx, e.cy, e.r * 0.97, e.r * 0.97)
  let trincas: Forma | null = null
  for (const [graus, comp, torto] of RAIOS_DA_ESTRELA) {
    const a = (graus * Math.PI) / 180
    const pontos: Ponto[] = []
    for (let i = 0; i <= 3; i += 1) {
      const f = i / 3
      const ab = a + torto * Math.sin(f * 3.1)
      pontos.push([gx + Math.cos(ab) * comp * alcance * f, gy + Math.sin(ab) * comp * alcance * f])
    }
    const traco = cadeia(pontos, larg / 2)
    trincas = trincas === null ? traco : uniao(trincas, traco)
  }
  // O anel de teia, quebrado, a um terço do caminho.
  const teia = dentroDe(anel(gx, gy, alcance * 0.38 + larg / 2, alcance * 0.36 + larg / 2, alcance * 0.38 - larg / 2, alcance * 0.36 - larg / 2), {
    b: [gx - alcance, gy - alcance, gx + alcance, gy + alcance],
    d: (x, y) => 0.25 - Math.sin(Math.atan2(y - gy, x - gx) * 3 + 0.6),
  })
  if (trincas === null) return
  const tudo = dentroDe(uniao(trincas, teia), vidro)
  const sombra: Forma = { b: [tudo.b[0], tudo.b[1], tudo.b[2] + larg, tudo.b[3] + larg], d: (x, y) => tudo.d(x - larg * 0.7, y - larg * 0.7) }
  por(pr, sombra, (_x, _y, s) => tingir(s, [0x2a, 0x26, 0x30], 1), { contorno: 0, alfa: 0.42 })
  por(pr, tudo, (_x, _y, s) => tingir(s, [0xb6, 0xb0, 0xba], 1), { contorno: 0, alfa: 0.66 })
  const rb = larg * 1.7
  por(pr, elipse(gx, gy, rb, rb * 0.9), (x, y, s) => {
    tingir(s, [0x22, 0x1e, 0x26], 1)
    tingir(s, [0xb8, 0xb0, 0xb6], 0.8 * suave(0.6, 1, Math.hypot(x - gx, y - gy) / rb) * suave(-0.2, 0.6, ((x - gx) * -LUZ_X + (y - gy) * -LUZ_Y) / rb))
  }, { contorno: 0.2 })
}
