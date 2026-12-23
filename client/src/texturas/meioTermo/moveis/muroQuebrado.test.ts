import { describe, expect, it } from 'vitest'
import { criarMovel } from '../../../lib/mobilia'
import { chaveDoMovel } from '../../../pixi/rasterDosMoveis'
import { G } from './contexto'
import type { Caixa, Ponto } from './formas'
import { GRADE_DE_REFERENCIA, montarCena } from './index'
import { ALTURA_DO_MURO_QUEBRADO } from './muroQuebrado'

/**
 * O MURO QUEBRADO EM PLANTA (23/12/2026, item 16 do goal): o L, o T e o U nascem na pegada do reto, de 0,7 casa de altura,
 * e ali viravam um banco de pedra: a perna era um toco. Agora ela sai da pegada, com a parede do reto. Tudo é medido pelo
 * caminho do programa (`chaveDoMovel`), na grade de um mapa novo, nos quatro quartos de volta.
 */

const GRADE = 64
/** Quantos px do desenho tem uma casa do mapa. */
const CASA = (GRADE / GRADE_DE_REFERENCIA) * G
const PLANTAS = ['emL', 'emT', 'emU'] as const
const GIROS = [0, 90, 180, 270] as const
const DE_FABRICA = [3, 0.7] as const

interface Retangulo {
  readonly x0: number
  readonly y0: number
  readonly x1: number
  readonly y1: number
}

/** Um retângulo da tela, em casas, visto por quem está girado `giro` graus: o braço de cima fica em cima, a perna desce. */
function noQuadro([x0, y0, x1, y1]: Caixa, giro: number): Retangulo {
  const volta = ([x, y]: Ponto): Ponto => (giro === 0 ? [x, y] : giro === 90 ? [y, -x] : giro === 180 ? [-x, -y] : [-y, x])
  const [a, b] = [volta([x0, y0]), volta([x1, y1])]
  return { x0: Math.min(a[0], b[0]) / CASA, y0: Math.min(a[1], b[1]) / CASA, x1: Math.max(a[0], b[0]) / CASA, y1: Math.max(a[1], b[1]) / CASA }
}

/** O chão de cada pedaço de parede e a caixa de tudo o que se vê, em volta do meio da pegada. */
function muro(versao: string, giro: number, casas: readonly [number, number] = DE_FABRICA, quadro = giro): { paredes: Retangulo[]; tudo: Retangulo } {
  const prop = { ...criarMovel('muroQuebrado', { x: 0, y: 0 }, GRADE, 'muro'), width: casas[0] * GRADE, height: casas[1] * GRADE, rotation: giro, mobiliaVersao: versao }
  const chave = chaveDoMovel(prop, 1, 1)
  if (chave === null) throw new Error('o muro quebrado perdeu o desenho')
  const cena = montarCena(chave.desenho)
  // Só a parede tem a altura de uma fiada ou mais: os blocos que caíram são mais baixos.
  const fiada = (ALTURA_DO_MURO_QUEBRADO * G) / 3 - 0.01
  const pecas = cena.partes.map(({ forma: { b }, dx, dy }) => noQuadro([b[0] + dx, b[1] + dy, b[2] + dx, b[3] + dy], quadro))
  return {
    paredes: cena.sombras.filter((s) => s.z >= fiada).map((s) => noQuadro(s.forma.b, quadro)),
    tudo: { x0: Math.min(...pecas.map((p) => p.x0)), y0: Math.min(...pecas.map((p) => p.y0)), x1: Math.max(...pecas.map((p) => p.x1)), y1: Math.max(...pecas.map((p) => p.y1)) },
  }
}

const [RETO] = muro('reto', 0).paredes
const GROSSURA_DO_RETO = RETO.y1 - RETO.y0
/** Os pedaços de perna: os que descem abaixo do braço de cima. */
const pernas = (paredes: readonly Retangulo[]): Retangulo[] => {
  const cima = Math.min(...paredes.map((p) => p.y0))
  return paredes.filter((p) => p.y0 > cima + 0.1)
}

describe('muro quebrado em planta', () => {
  it('recém-posto, a perna sai cerca de 1,5 casa da pegada, com a parede do reto', () => {
    for (const versao of PLANTAS) for (const giro of GIROS) {
      const { paredes, tudo } = muro(versao, giro)
      const caso = `${versao} a ${giro} graus`
      for (const p of pernas(paredes)) expect(p.x1 - p.x0, `${caso}: grossura da perna`).toBeCloseTo(GROSSURA_DO_RETO, 2)
      // Meia volta, a face da parede toma 0,2 casa da perna: por isso a conta começa em 1,25.
      expect(Math.max(...paredes.map((p) => p.y1)) - DE_FABRICA[1] / 2, `${caso}: fim da parede`).toBeGreaterThan(0.75)
      expect(tudo.y1 - DE_FABRICA[1] / 2, `${caso}: fim dos blocos`).toBeGreaterThan(1.25)
      expect(tudo.y1 - DE_FABRICA[1] / 2, `${caso}: fim dos blocos`).toBeLessThan(1.65)
    }
  })

  it('esticado, enche a pegada sem sair dela, e a perna nunca vira toco', () => {
    for (const versao of PLANTAS) for (const giro of GIROS) for (const altura of [1.2, 1.5, 2, 2.5]) {
      const { paredes, tudo } = muro(versao, giro, [3, altura])
      const caso = `${versao} de 3 x ${altura} a ${giro} graus`
      // Os blocos soltos da ponta chegam à beira; meia volta, a face da parede ocupa ali 0,2 casa.
      expect(tudo.y1, `${caso}: embaixo`).toBeLessThan(altura / 2 + 0.03)
      expect(tudo.y1, `${caso}: embaixo`).toBeGreaterThan(altura / 2 - 0.35)
      expect(tudo.y0, `${caso}: em cima`).toBeGreaterThan(-altura / 2 - 0.05)
      const daPerna = pernas(paredes)
      const grossura = daPerna[0].x1 - daPerna[0].x0
      expect((Math.max(...daPerna.map((p) => p.y1)) - Math.min(...daPerna.map((p) => p.y0))) / grossura, `${caso}: comprimento da perna`).toBeGreaterThan(1.5)
      if (altura >= 2) expect(grossura, `${caso}: grossura`).toBeCloseTo(GROSSURA_DO_RETO, 1)
    }
  })

  it('emenda: a perna corre onde um reto em pé corre, com as beiras das pegadas alinhadas', () => {
    for (const giro of GIROS) {
      // O reto um quarto de volta à frente, visto do quadro da planta: a pegada dele tem 0,7 de largura.
      const [emPe] = muro('reto', (giro + 90) % 360, DE_FABRICA, giro).paredes
      const daBeira = [emPe.x0 + 0.35, emPe.x1 + 0.35]
      for (const casas of [DE_FABRICA, [3, 2.5]] as const) {
        const [doL] = pernas(muro('emL', giro, casas).paredes)
        expect(doL.x0 + 1.5, `L de ${casas.join(' x ')} a ${giro} graus`).toBeCloseTo(daBeira[0], 1)
        expect(doL.x1 + 1.5, `L de ${casas.join(' x ')} a ${giro} graus`).toBeCloseTo(daBeira[1], 1)
      }
    }
  })
})
