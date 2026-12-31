import { describe, expect, it } from 'vitest'
import { createEmptyMap } from '../../lib/mapFactory'
import type { MapData, Prop } from '../../types/map'
import { lugarDoRaio } from './altos'
import { RAIOS_POR_MINUTO_MAX } from './limites'
import { brilhoDoClarao, criarPortaoDoClarao, raioDaJanela } from './raios'

/** OS RAIOS DA ATMOSFERA (31/12/2026): o céu nunca pisca mais de 3 vezes num segundo, e o raio procura o que é alto. */
const QUADROS_POR_SEGUNDO = 60
const DURA_S = 120
/** Um pisco é uma subida de pelo menos um décimo do brilho, depois de ter descido outro tanto. */
const PISCO = 0.1

/** Os instantes de cada pisco, com raios no máximo e o mestre clicando a cada `cliqueS`. */
function piscos(cliqueS: number, semMovimento: boolean): number[] {
  const portao = criarPortaoDoClarao()
  const acesos: number[] = []
  const subidas: number[] = []
  let [ultimo, vale, pico, subindo, clique] = [Number.NaN, 0, 0, false, 0]
  for (let q = 0; q < DURA_S * QUADROS_POR_SEGUNDO; q += 1) {
    const t = 1_000_000 + q / QUADROS_POR_SEGUNDO
    const raio = raioDaJanela(t, RAIOS_POR_MINUTO_MAX)
    if (raio !== null && raio.numero !== ultimo && t >= raio.inicio) {
      ultimo = raio.numero
      if (portao.passa(t, semMovimento)) acesos.push(t)
    }
    if (q / QUADROS_POR_SEGUNDO >= clique) {
      clique += cliqueS
      if (portao.passa(t, semMovimento)) acesos.push(t)
    }
    const brilho = Math.max(0, ...acesos.slice(-6).map((desde) => brilhoDoClarao(t - desde, semMovimento)))
    if (subindo) {
      pico = Math.max(pico, brilho)
      if (pico - brilho >= PISCO) [subindo, vale] = [false, brilho]
    } else {
      vale = Math.min(vale, brilho)
      if (brilho - vale >= PISCO) {
        ;[subindo, pico] = [true, brilho]
        subidas.push(t)
      }
    }
  }
  return subidas
}

const noMesmoSegundo = (instantes: readonly number[]): number => Math.max(...instantes.map((t) => instantes.filter((u) => u >= t && u < t + 1).length))

const objeto = (id: string, x: number, mobilia: string, casas: number): Prop => ({ id, src: '', x, y: 400, width: casas * 50, height: casas * 50, linkedMapPath: null, mobilia })
const lugares = (map: MapData, onde: 'altos' | 'mestre') => new Set(Array.from({ length: 200 }, (_, numero) => lugarDoRaio(numero, onde, map)?.prop ?? 'nenhum'))

describe('os raios da atmosfera', () => {
  it('com raios no máximo e o mestre clicando sem parar, o céu nunca pisca mais de 3 vezes num segundo', () => {
    for (const cliqueS of [0.1, 0.3, 0.7]) {
      const vistos = piscos(cliqueS, false)
      expect(vistos.length, `clique a cada ${cliqueS} s`).toBeGreaterThan(DURA_S)
      expect(noMesmoSegundo(vistos), `clique a cada ${cliqueS} s`).toBeLessThanOrEqual(3)
      // Com "menos movimento", o céu clareia devagar: uma subida a cada três segundos, no máximo.
      expect(piscos(cliqueS, true).length, `menos movimento, clique a cada ${cliqueS} s`).toBeLessThanOrEqual(DURA_S / 3)
    }
  })

  it('"só no que é alto" cai na torre e nunca no barril; com um para-raios na cena, todos caem nele', () => {
    const campo = { ...createEmptyMap('m', 'Campo', 2000, 800, 50), externa: true, props: [objeto('barril', 300, 'barril', 1), objeto('torre', 900, 'torreDeGuarda', 3)] }
    expect(lugares(campo, 'altos')).toEqual(new Set(['torre']))
    expect(lugares({ ...campo, props: [...campo.props, objeto('haste', 1500, 'paraRaios', 1)] }, 'altos')).toEqual(new Set(['haste']))
    expect(lugares(campo, 'mestre')).toEqual(new Set(['nenhum']))
  })
})
