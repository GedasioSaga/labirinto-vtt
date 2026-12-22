import { describe, expect, it } from 'vitest'
import { chaveDaForma } from '../../lib/luzViva'
import { pointInRing } from '../../lib/floorContour'
import type { RegionPoint } from '../../types/map'
import { areaDaLuz, dentroDoCone, type LuzComForma } from './formaDaLuz'

/** A luz no meio de uma sala de 200 px: a visibilidade dela é a sala, e o alcance passa das paredes. */
const SALA: RegionPoint[] = [{ x: 0, y: 0 }, { x: 200, y: 0 }, { x: 200, y: 200 }, { x: 0, y: 200 }]
const luz = (forma?: LuzComForma['forma']): LuzComForma => ({ x: 100, y: 100, radius: 300, ...(forma === undefined ? {} : { forma }) })
const LESTE = { x: 190, y: 100 }
const OESTE = { x: 10, y: 100 }
const SUL = { x: 100, y: 190 }
const NORTE = { x: 100, y: 10 }
/** O canto da sala fica a 45 graus: a beira do cone de 100 passa dele, e o canto continua aceso. */
const CANTO = { x: 196, y: 196 }

describe('a forma da luz: o cone recorta o que a luz acende', () => {
  it('cone de 90 para leste acende o leste e não o oeste; de 270 só deixa o oeste apagado; e o giro leva junto', () => {
    const acesos = (forma: LuzComForma['forma'], pontos: RegionPoint[]) => {
      const area = areaDaLuz(luz(forma), SALA)
      // As duas contas (o recorte do desenho e a pergunta por ponto) dão a mesma resposta.
      const respostas = pontos.map((p) => pointInRing(p, area))
      expect(pontos.map((p) => dentroDoCone(luz(forma), p))).toEqual(respostas)
      return respostas
    }
    expect(acesos({ cone: 90 }, [LESTE, OESTE, SUL, NORTE])).toEqual([true, false, false, false])
    expect(acesos({ cone: 90, giro: 90 }, [LESTE, OESTE, SUL, NORTE])).toEqual([false, false, true, false])
    expect(acesos({ cone: 270 }, [LESTE, OESTE, SUL, NORTE])).toEqual([true, false, true, true])
    expect(acesos({ cone: 100 }, [CANTO, LESTE, OESTE])).toEqual([true, true, false])
  })

  it('sem cone a luz é a de sempre: o mesmo polígono, a mesma chave e nenhum ponto de fora', () => {
    expect(areaDaLuz(luz(), SALA)).toBe(SALA)
    expect(areaDaLuz(luz({ claro: 40 }), SALA)).toBe(SALA)
    expect(dentroDoCone(luz(), OESTE)).toBe(true)
    expect(chaveDaForma(undefined)).toBe('')
  })
})
