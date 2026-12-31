import { describe, expect, it } from 'vitest'
import { criarMovel } from '../lib/mobilia'
import { propForPlayer } from '../lib/nevoa/pecasParaJogador'
import { horaQueSeMostra, VIAGEM_DO_PONTEIRO_MS } from '../regras/relogio'
import type { Prop } from '../types/map'
import { definirHoraDaCena } from './horaDaCena'
import { acertarACorrida, giroDoPonteiro, horaDaPeca, levarAHora, voltasNaTela } from './ponteirosECorredores'

/** O RELÓGIO e a CORRIDA, na tela do mestre e na página da jogadora: as duas leem a mesma peça e têm de mostrar a mesma coisa. */
const graus = (prop: Prop, qual: 'horas' | 'minutos'): number => {
  const giro = giroDoPonteiro(levarAHora(null, horaDaPeca(prop), 0), { qual, repouso: 0 }, 0, false)
  return Math.round((giro * 180) / Math.PI)
}
const daJogadora = (prop: Prop): Prop => propForPlayer(prop, new Map(), new Set())

describe('o relógio da torre e a corrida nas duas telas', () => {
  it('15h30 do calendário, a Noite sem calendário e a hora presa dão o mesmo ângulo no mestre e na jogadora', () => {
    const torre = criarMovel('torreDoRelogio', { x: 100, y: 100 }, 50, 'torre')
    const casos: readonly [Prop, number, number, number][] = [
      [torre, horaQueSeMostra({ periodo: 'tarde', hora: 15.5 }), 105, 180],
      [torre, horaQueSeMostra({ periodo: 'noite' }), 0, 0],
      [{ ...torre, relogio: { hora: 8.25 } }, horaQueSeMostra({ periodo: 'dia' }), 248, 90],
    ]
    for (const [peca, cena, horas, minutos] of casos) {
      definirHoraDaCena(cena)
      for (const vista of [peca, daJogadora(peca)]) expect([graus(vista, 'horas'), graus(vista, 'minutos')]).toEqual([horas, minutos])
    }
    // Das 23h para a 1h o ponteiro passa pelo 12, e não dá a volta por trás.
    const viagem = levarAHora(levarAHora(null, 23, 0), 1, 1000)
    const noMeio = giroDoPonteiro(viagem, { qual: 'horas', repouso: 0 }, 1000 + VIAGEM_DO_PONTEIRO_MS / 2, false)
    expect(Math.abs((((noMeio * 180) / Math.PI + 180) % 360) - 180)).toBeLessThanOrEqual(30)
  })

  it('com a rede adiantando e atrasando, os seis correm iguais nas duas telas, sem pulo', () => {
    const corrida = { animais: 6, voltas: 2, segundos: 20, semente: 77 }
    const pista = { ...criarMovel('corridaDeAnimais', { x: 100, y: 100 }, 50, 'pista'), corrida }
    const noPasso = (passo: number): Prop => ({ ...pista, largada: { n: 1, desde: 0, passo, corrida } })
    const atraso = [120, 40, 310, 90, 260, 30, 180, 70, 220, 110, 60, 140, 90]
    let mestre = acertarACorrida(null, noPasso(0), 0, false)
    let dela = acertarACorrida(null, daJogadora(noPasso(0)), atraso[0], false)
    let antes = 0
    for (let ms = 400; ms < 24_000; ms += 20) {
      const passo = Math.floor(ms / 2000)
      mestre = acertarACorrida(mestre, noPasso(passo), ms, false)
      const chegou = ms - passo * 2000 >= atraso[passo] ? passo : passo - 1
      dela = acertarACorrida(dela, daJogadora(noPasso(Math.max(0, chegou))), ms, false)
      const [a, b] = [voltasNaTela(mestre, 3, ms, false), voltasNaTela(dela, 3, ms + atraso[0], false)]
      expect(Math.abs(a - b), `aos ${ms} ms`).toBeLessThan(0.006)
      expect(a - antes, `pulo aos ${ms} ms`).toBeLessThan(ms === 400 ? 1 : 0.01)
      antes = a
    }
  })
})
