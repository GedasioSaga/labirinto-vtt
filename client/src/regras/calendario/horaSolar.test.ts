import { describe, expect, it } from 'vitest'
import { comPeriodo, type Adventure } from '../../lib/adventure'
import { AMBIENTE_PADRAO, LUZ_POR_PERIODO, PERIODOS } from '../../lib/periodo'
import type { Periodo } from '../../types/map'
import { comPeriodoDaHora, horaDoSolDaAventura, ligarCalendarioNoVisual, minutoDoPeriodo } from './horaDaSessao'
import { ceuDaCena, periodoDaHora } from './horaSolar'
import { misturarPelaHora } from './tintaDaHora'
import type { HoraDoSol } from './tipos'

const AVENTURA: Adventure = { version: 1, id: 'adv_prova', name: 'Prova', scenes: [{ id: 's1', name: 'Vila', file: 'map.json' }], startSceneId: 's1' }
const FORA = { externa: true } as const
/** O sol de três estações: a do meio, um verão comprido e um inverno curto. */
const ESTACOES = [{ nascer: 360, por: 1080 }, { nascer: 300, por: 1200 }, { nascer: 450, por: 990 }]
const naHora = (minuto: number, estacao: { nascer: number; por: number }): HoraDoSol => ({ minuto, ...estacao, lua: 0 })
const tintaDo = (periodo: Periodo) => ({ ...AMBIENTE_PADRAO[periodo], fatorDaLuz: LUZ_POR_PERIODO[periodo] })

describe('a hora solar do calendário', () => {
  it('o sol nasce às 6 e se põe às 18 em toda estação, e a luz anda aos poucos nas 24 horas', () => {
    for (const estacao of ESTACOES) {
      expect(ceuDaCena(FORA, naHora(estacao.nascer, estacao))?.hora).toBe(6)
      expect(ceuDaCena(FORA, naHora(estacao.por, estacao))?.hora).toBe(18)
      let antes = ceuDaCena(FORA, naHora(1430, estacao))?.pesos
      for (let minuto = 0; minuto < 1440; minuto += 10) {
        const pesos = ceuDaCena(FORA, naHora(minuto, estacao))?.pesos
        if (pesos === undefined || antes === undefined) throw new Error(`sem céu às ${minuto}`)
        expect(pesos.dia + pesos.tarde + pesos.noite).toBeCloseTo(1, 9)
        for (const periodo of PERIODOS) expect(Math.abs(pesos[periodo] - antes[periodo])).toBeLessThanOrEqual(0.15 + 1e-9)
        antes = pesos
      }
      for (const periodo of PERIODOS) expect(periodoDaHora(naHora(minutoDoPeriodo(periodo, estacao), estacao))).toBe(periodo)
    }
    // A cena de dentro e a de período fixo não olham o relógio.
    expect(ceuDaCena({}, naHora(720, ESTACOES[0]))).toBeNull()
    expect(ceuDaCena({ externa: true, periodoFixo: 'noite' }, naHora(720, ESTACOES[0]))).toBeNull()
  })

  it('ligar o calendário em cada período deixa a mesma tinta de antes', () => {
    for (const periodo of PERIODOS) {
      const ligada = ligarCalendarioNoVisual(comPeriodo(AVENTURA, periodo))
      const ceu = ceuDaCena(FORA, horaDoSolDaAventura(ligada))
      if (ceu === null) throw new Error('o calendário não mandou na luz')
      const { cor, forca, fatorDaLuz } = misturarPelaHora(ceu, AMBIENTE_PADRAO, LUZ_POR_PERIODO)
      expect({ cor, forca, fatorDaLuz }).toEqual(tintaDo(periodo))
      expect(comPeriodoDaHora(ligada).periodo).toBe(periodo === 'dia' ? undefined : periodo)
    }
  })
})
