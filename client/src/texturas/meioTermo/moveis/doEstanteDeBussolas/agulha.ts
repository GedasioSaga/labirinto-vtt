/**
 * A AGULHA DAS BÚSSOLAS DA ESTANTE (`./bussolas.ts`). Não é um objeto.
 *
 * 15/12/2026, a terceira crítica: a agulha comum (`../doBussola/vidro.ts`) tem as duas metades do mesmo tamanho, e na
 * estante a de marfim, clara contra o vidro escuro, lia como a ponta comprida apontando para CIMA, com um toco vermelho
 * embaixo. A estante pede a ponta que aponta comprida, afiada e vermelha (sete décimos da agulha) para baixo, e a cauda
 * curta, cega e apagada para cima. A agulha comum fica como está: as bússolas de pedestal, de ampulheta e de esfera já
 * passaram com ela.
 */
import type { Rgb } from '../../../ruido'
import { batida, por, tingir as porTom, type EscalaDeTons, type Prancheta } from '../canhaoColossal'
import { LUZ_X, LUZ_Y } from '../doBussola/vidro'
import { elipse, poligono, type Ponto } from '../formas'
import { tingir } from '../pedraDeMuralha'

/** Os três tons de uma metade da agulha: o lado na sombra, o meio e o lado que pega a luz. */
export interface TomDaAgulha {
  readonly fundo: Rgb
  readonly meio: Rgb
  readonly luz: Rgb
}

/** A ponta que aponta: vermelha e mais acesa que o tijolo da agulha comum, para se recortar no vidro escuro. */
export const VERMELHA: TomDaAgulha = { fundo: [0x6e, 0x24, 0x1e], meio: [0xb0, 0x42, 0x30], luz: [0xd8, 0x6c, 0x52] }
/** As duas agulhas de baixo da bússola de três agulhas. */
export const DE_LATAO: TomDaAgulha = { fundo: [0x6a, 0x4e, 0x26], meio: [0xae, 0x86, 0x46], luz: [0xd6, 0xb2, 0x6c] }
/** O ferro é escuro, mas o vidro também: o lado aceso dele vai mais claro, para a agulha se recortar. */
export const DE_FERRO: TomDaAgulha = { fundo: [0x2c, 0x2a, 0x32], meio: [0x5a, 0x58, 0x64], luz: [0x9e, 0x9c, 0xaa] }
/** A cauda: osso apagado, um tom abaixo da ponta, para o olho ler a vermelha como a que aponta. */
const CAUDA: TomDaAgulha = { fundo: [0x58, 0x50, 0x48], meio: [0x80, 0x76, 0x6a], luz: [0xa2, 0x98, 0x88] }

/** Quanto da agulha, de ponta a ponta, é a ponta que aponta; o resto é a cauda. */
const PONTA_DO_TODO = 0.7
/** A cauda é cega: o fim dela é cortado reto, com esta fração da largura do meio. */
const FIM_DA_CAUDA = 0.5

export interface AgulhaQueAponta {
  readonly cx: number
  readonly cy: number
  /**
   * Até onde a ponta chega, a partir do pino: o meio comprimento da agulha comum de antes, para a ponta caber no vidro
   * do mesmo jeito. A cauda sai daí, nos três décimos que faltam.
   */
  readonly alcance: number
  readonly largura: number
  /** Para onde a ponta aponta, em graus da tela (0 = direita, 90 = para baixo). */
  readonly angulo: number
  /** O tom da ponta; sem ele, a vermelha. */
  readonly tom?: TomDaAgulha
  /** O tom do latão do pino (a ferragem escolhida). */
  readonly pino: EscalaDeTons
  /** Sem o pino: quando várias agulhas dividem um pino só, só a de cima o desenha. */
  readonly semPino?: boolean
}

/** A agulha: a ponta em triângulo comprido, a cauda curta cortada reta e o pino de latão em cúpula no meio. */
export function agulhaQueAponta(pr: Prancheta, ag: AgulhaQueAponta): void {
  const a = (ag.angulo * Math.PI) / 180
  const [c, s] = [Math.cos(a), Math.sin(a)]
  const w = ag.largura / 2
  const cauda = (ag.alcance * (1 - PONTA_DO_TODO)) / PONTA_DO_TODO
  // (u, v): u ao longo da agulha, para a ponta; v de lado.
  const no = (u: number, v: number): Ponto => [ag.cx + c * u - s * v, ag.cy + s * u + c * v]
  const ponta = poligono([no(ag.alcance, 0), no(0, w), no(0, -w)])
  const rabo = poligono([no(0, -w), no(0, w), no(-cauda, w * FIM_DA_CAUDA), no(-cauda, -w * FIM_DA_CAUDA)])
  for (const [forma, tom] of [[rabo, CAUDA], [ponta, ag.tom ?? VERMELHA]] as const) {
    por(pr, forma, (x, y, sa, p) => {
      // O lado da quina que olha para a luz acende, como na agulha comum.
      const deLado = (x - ag.cx) * -s + (y - ag.cy) * c
      const paraALuz = (-s * LUZ_X + c * LUZ_Y) * (deLado > 0 ? 1 : -1)
      tingir(sa, tom.meio, 1)
      tingir(sa, paraALuz > 0 ? tom.luz : tom.fundo, Math.abs(paraALuz) * 0.85)
      tingir(sa, tom.fundo, 0.18 + batida(x * 3, y * 3, p) * 0.6)
    }, { contorno: 0.42, projeta: { dist: ag.largura * 0.5, forca: 0.32, suave: ag.largura * 0.3 } })
  }
  if (ag.semPino) return
  const rp = ag.largura * 0.42
  por(pr, elipse(ag.cx, ag.cy, rp, rp), (x, y, sa) => porTom(sa, ag.pino, 0.4 + (0.5 * ((x - ag.cx) * LUZ_X + (y - ag.cy) * LUZ_Y)) / rp), { contorno: 0.36 })
}
