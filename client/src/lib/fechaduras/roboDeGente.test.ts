import { describe, expect, it } from 'vitest'
import { confereMeta, criarRoboDeGente, METAS_COM_RELOGIO, REACAO_MINIMA_MS, resumirPartidas, type PartidaDoRobo } from './roboDeGente'

/**
 * O ROBÔ QUE JOGA COMO GENTE (regra global de teste de jogos, camada 1): reação
 * de ~250 ms com variação, nunca reação zero, erro aleatório, e a mesma semente
 * dá a mesma partida.
 */
describe('roboDeGente', () => {
  it('a mesma semente dá a mesma sequência; outra semente, outra', () => {
    const a = criarRoboDeGente({ semente: 77 })
    const b = criarRoboDeGente({ semente: 77 })
    const c = criarRoboDeGente({ semente: 78 })
    const seqA = Array.from({ length: 20 }, () => a.reacao())
    expect(Array.from({ length: 20 }, () => b.reacao())).toEqual(seqA)
    expect(Array.from({ length: 20 }, () => c.reacao())).not.toEqual(seqA)
  })

  it('reage em ~250 ms, nunca abaixo do piso de gente', () => {
    const robo = criarRoboDeGente({ semente: 5 })
    const reacoes = Array.from({ length: 2000 }, () => robo.reacao())
    const media = reacoes.reduce((soma, r) => soma + r, 0) / reacoes.length
    expect(Math.min(...reacoes)).toBeGreaterThanOrEqual(REACAO_MINIMA_MS)
    expect(media).toBeGreaterThan(230)
    expect(media).toBeLessThan(270)
  })

  it('erra mais ou menos na chance pedida', () => {
    const robo = criarRoboDeGente({ semente: 9, chanceDeErro: 0.2 })
    const erros = Array.from({ length: 5000 }, () => robo.errou()).filter(Boolean).length
    expect(erros / 5000).toBeGreaterThan(0.17)
    expect(erros / 5000).toBeLessThan(0.23)
  })

  it('a mira com ruído fica em volta do alvo', () => {
    const robo = criarRoboDeGente({ semente: 3 })
    const tiros = Array.from({ length: 3000 }, () => robo.comRuido(10, 1))
    const media = tiros.reduce((soma, t) => soma + t, 0) / tiros.length
    expect(Math.abs(media - 10)).toBeLessThan(0.1)
    expect(tiros.some((t) => t !== 10)).toBe(true)
  })

  it('o resumo e a meta: Normal pede 60% a 80% em até 60 s', () => {
    const partidas: PartidaDoRobo[] = [
      ...Array.from({ length: 7 }, () => ({ venceu: true, segundos: 30, passos: 10, erros: 1 })),
      ...Array.from({ length: 3 }, () => ({ venceu: false, segundos: 60, passos: 12, erros: 4 })),
      // Abriu depois do tempo: não conta como abrir.
      { venceu: true, segundos: 75, passos: 9, erros: 0 },
    ]
    const resumo = resumirPartidas(partidas, METAS_COM_RELOGIO.normal.ateS)
    expect(resumo.taxa).toBeCloseTo(7 / 11)
    expect(confereMeta(resumo, 'normal')).toEqual({ ok: true, texto: expect.stringContaining('64%') })
    expect(confereMeta(resumirPartidas(partidas.slice(0, 7), 60), 'normal').ok).toBe(false)
  })
})
