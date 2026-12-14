import { expect, it } from 'vitest'
import { diaEHora, linhaDoPonto, porDia } from './textosDosPontos'

const AGORA = new Date(2026, 11, 14, 0, 30).getTime()
const em = (ano: number, mes: number, dia: number, h: number, min: number): number => new Date(ano, mes - 1, dia, h, min).getTime()

it('a linha conta o dia pelo calendário, e não por 24 horas, e só diz o que mudou quando sabe', () => {
  expect(linhaDoPonto({ quando: em(2026, 12, 14, 0, 5), motivo: 'salvar', mudaram: 1 }, AGORA)).toBe('Hoje, 0h05 · ao salvar · 1 arquivo mudou')
  expect(linhaDoPonto({ quando: em(2026, 12, 13, 23, 50), motivo: 'abrir', mudaram: 0 }, AGORA)).toBe('Ontem, 23h50 · ao abrir · nenhum arquivo mudou')
  // O primeiro ponto (`null`) e os do Google Drive (sem o campo) não têm com o que comparar.
  expect(linhaDoPonto({ quando: em(2026, 12, 12, 21, 40), motivo: 'antes-de-restaurar', mudaram: null }, AGORA)).toBe('sáb., 12/12, 21h40 · guardado antes de voltar')
  expect(linhaDoPonto({ quando: em(2025, 12, 31, 9, 0), motivo: 'salvar' }, AGORA)).toBe('qua., 31/12/2025, 9h00 · ao salvar')
})

it('a data da frase leva o ano só quando é outro, e o agrupamento guarda a ordem', () => {
  expect(diaEHora(em(2026, 12, 12, 21, 40), AGORA)).toBe('12/12 às 21h40')
  expect(diaEHora(em(2025, 1, 2, 8, 5), AGORA)).toBe('02/01/2025 às 8h05')
  const itens = [em(2026, 12, 14, 0, 5), em(2026, 12, 13, 22, 0), em(2026, 12, 13, 9, 0)].map((quando) => ({ quando }))
  expect(porDia(itens, AGORA).map(({ dia, itens: doDia }) => [dia, doDia.length])).toEqual([
    ['Hoje', 1],
    ['Ontem', 2],
  ])
  expect(porDia([], AGORA)).toEqual([])
})
