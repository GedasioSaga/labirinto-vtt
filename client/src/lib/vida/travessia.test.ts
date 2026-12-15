/**
 * R5.3, AS METAS COM NÚMERO DO GOAL (item 9): o robô da Ana atravessa "A travessia" 200 vezes em cada jeito de andar
 * (sementes 101 a 300), com a Furtividade ligada e o fôlego "Sempre: 5 casas a cada 3 s", e o robô do mestre prende
 * de 5 a 15 s depois de cada alcance (`travessia.fixture.ts`). Metas: com cuidado 70% ou mais chegam; andando direto,
 * de 35 a 60%; correndo reto, até 15%.
 *
 * O teste IMPRIME os três números e não falha por eles enquanto a faixa do "andando direto" está com o dono
 * (`DESENHO.md` §5: veio de uma conta com defeito). Falha só no que não se discute: parede atravessada, guarda preso,
 * e corrida com a Furtividade desligada (lá o guarda só avisa).
 */
import { describe, expect, it } from 'vitest'
import { atravessar, type JeitoDoRobo, type Partida } from './travessia.fixture'

const SEMENTES = Array.from({ length: 200 }, (_, i) => 101 + i)
const JEITOS: readonly JeitoDoRobo[] = ['cuidado', 'direto', 'correndo']
/** 200 partidas de até 4 minutos de mesa cada: de 10 a 40 s numa máquina ocupada. */
const TETO_MS = 240_000

function resumo(jeito: JeitoDoRobo, partidas: readonly Partida[]): string {
  const chegou = partidas.filter((p) => p.fim === 'chegou').length
  const pega = partidas.filter((p) => p.fim === 'pega').length
  const tempo = partidas.length - chegou - pega
  const pedras = partidas.reduce((s, p) => s + p.pedras, 0)
  return `${jeito}: ${Math.round((chegou / partidas.length) * 100)}% (${chegou} chegaram / ${pega} pegas / ${tempo} sem tempo; ${pedras} pedras)`
}

describe('a travessia: o robô da Ana com a Furtividade ligada (R5.3)', () => {
  for (const jeito of JEITOS) {
    it(`${jeito}: 200 partidas, 0 parede atravessada e 0 guarda preso`, () => {
      const partidas = SEMENTES.map((s) => atravessar(s, jeito))
      console.info(`[R5.3] ${resumo(jeito, partidas)}`)
      const incidentes = partidas.flatMap((p) => p.incidentes.map((i) => `${p.semente}: ${i}`))
      expect({ paredes: partidas.reduce((s, p) => s + p.paredes, 0), presos: partidas.reduce((s, p) => s + p.presos, 0), incidentes: incidentes.slice(0, 5) }).toEqual({ paredes: 0, presos: 0, incidentes: [] })
    }, TETO_MS)
  }

  it('com a Furtividade desligada, 200 partidas: 0 corrida (o guarda só avisa)', () => {
    const partidas = SEMENTES.map((s, i) => atravessar(s, JEITOS[i % 3] ?? 'direto', { ligada: false }))
    const corridas = partidas.reduce((s, p) => s + p.corridas, 0)
    console.info(`[R5.3] Furtividade desligada: ${corridas} corridas em 200 partidas; ${partidas.filter((p) => p.fim === 'chegou').length} chegaram`)
    expect(corridas).toBe(0)
    expect(partidas.reduce((s, p) => s + p.paredes + p.presos, 0)).toBe(0)
  }, TETO_MS)
})
