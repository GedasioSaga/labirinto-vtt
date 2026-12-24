/**
 * O RITMO DA LUZ (0.6.41): a segurança dos olhos, a mesma força nas duas telas,
 * e o campo levado inteiro (e só o que vale) ao arquivo e ao jogador.
 */
import { describe, expect, it } from 'vitest'
import type { Light, MapData, RitmoDaLuz, Token, VelocidadeDoRitmo } from '../types/map'
import { filterMapForPlayer } from './fogFilter'
import { createEmptyMap } from './mapFactory'
import { deserializeMap, serializeMap } from './mapFile'
import { BATIDAS_POR_SEGUNDO_MAX, bateJunto, forcaDoRitmo, lerRitmoDaLuz, MINIMO_QUE_PISCA_FORTE, minimoDoRitmo } from './ritmoDaLuz'

const PASSO_MS = 4
const VELOCIDADES: VelocidadeDoRitmo[] = ['lenta', 'media', 'rapida']

/** Quantos claros (a força média das luzes cruza o meio do caminho subindo) cabem na pior janela de 1 segundo. */
function pioresClarosPorSegundo(ritmo: RitmoDaLuz, ...ids: string[]): number {
  const forca = (t: number): number => ids.reduce((soma, id) => soma + forcaDoRitmo(ritmo, t, id), 0) / ids.length
  const meio = (1 + minimoDoRitmo(ritmo) / 100) / 2
  const subidas: number[] = []
  let antes = forca(0)
  for (let t = PASSO_MS; t <= 60_000; t += PASSO_MS) {
    const agora = forca(t)
    if (antes < meio && agora >= meio) subidas.push(t)
    antes = agora
  }
  return Math.max(0, ...subidas.map((inicio) => subidas.filter((t) => t >= inicio && t < inicio + 1000 - PASSO_MS).length))
}

const TIPOS = ['crepita', 'pulsa', 'sirene', 'falha'] as const
/** Quedas de luzes diferentes mais perto que isto são um clarão só, como o olho vê. */
const JUNTOS_MS = 100

/**
 * Os instantes dos clarões fortes de várias luzes no mesmo lugar, em 30 s de hora do mundo: cada luz que escurece forte
 * (mínimo abaixo de `MINIMO_QUE_PISCA_FORTE`) passa do meio da descida dela.
 */
function clarosFortes(ritmos: RitmoDaLuz[]): number[] {
  const inicio = 1_797_000_000_000
  const luzes = ritmos.flatMap((ritmo, i) => (minimoDoRitmo(ritmo) < MINIMO_QUE_PISCA_FORTE ? [{ ritmo, id: `luz-${i}`, minimo: minimoDoRitmo(ritmo) / 100 }] : []))
  const meio = (ritmo: RitmoDaLuz, t: number, id: string, minimo: number): number => (forcaDoRitmo(ritmo, t, id) - minimo) / (1 - minimo)
  const antes = luzes.map(({ ritmo, id, minimo }) => meio(ritmo, inicio, id, minimo))
  const quedas: number[] = []
  for (let t = PASSO_MS; t <= 30_000; t += PASSO_MS) {
    let caiu = false
    luzes.forEach(({ ritmo, id, minimo }, i) => {
      const agora = meio(ritmo, inicio + t, id, minimo)
      if ((antes[i] ?? 0) >= 0.5 && agora < 0.5) caiu = true
      antes[i] = agora
    })
    const ultima = quedas.at(-1)
    if (caiu && (ultima === undefined || t - ultima > JUNTOS_MS)) quedas.push(t)
  }
  return quedas
}

const luz = (extra: Partial<Light> = {}): Light => ({ id: 'alarme', x: 300, y: 300, radius: 200, color: '#ff3020', intensity: 1, ...extra })
const lara: Token = { id: 'lara', characterId: null, name: 'Lara', x: 250, y: 300, size: 1, image: null }
const mapa = (l: Light): MapData => ({ ...createEmptyMap('m', 'Torre', 20, 20, 50), tokens: [lara], lights: [l] })

describe('a conta do ritmo', () => {
  it('nenhum ritmo passa de 2 claros por segundo, e a força fica entre o mínimo e o cheio', () => {
    for (const tipo of ['crepita', 'pulsa', 'sirene', 'falha'] as const) {
      for (const velocidade of VELOCIDADES) {
        const ritmo: RitmoDaLuz = { tipo, velocidade, minimo: 0 }
        for (const id of ['a', 'luz-2']) expect(pioresClarosPorSegundo(ritmo, id), `${tipo} ${velocidade}`).toBeLessThanOrEqual(BATIDAS_POR_SEGUNDO_MAX)
        for (let t = 0; t < 5000; t += 37) {
          const forca = forcaDoRitmo({ ...ritmo, minimo: 40 }, t, 'a')
          expect(forca).toBeGreaterThanOrEqual(0.4 - 1e-9)
          expect(forca).toBeLessThanOrEqual(1 + 1e-9)
        }
      }
    }
  })

  it('a crepita se vê: com o mínimo de fábrica ela varia mais de 35% da força', () => {
    const forcas = Array.from({ length: 2000 }, (_, i) => forcaDoRitmo({ tipo: 'crepita' }, i * 10, 'a'))
    expect(Math.max(...forcas) - Math.min(...forcas)).toBeGreaterThan(0.35)
  })

  it('o que escurece forte nasce batendo junto e pode ser solto; a crepita, o contrário', () => {
    expect(TIPOS.map((tipo) => bateJunto({ tipo }))).toEqual([false, true, true, true])
    const instantes = Array.from({ length: 40 }, (_, i) => i * 53)
    for (const tipo of ['pulsa', 'sirene', 'falha'] as const) {
      const juntas = (t: number, id: string): number => forcaDoRitmo({ tipo }, t, id)
      const soltas = (t: number, id: string): number => forcaDoRitmo({ tipo, juntas: false }, t, id)
      expect(instantes.every((t) => juntas(t, 'a') === juntas(t, 'b')), tipo).toBe(true)
      expect(instantes.some((t) => soltas(t, 'a') !== soltas(t, 'b')), tipo).toBe(true)
    }
  })

  it('três luzes de fábrica no mesmo lugar, de qualquer ritmo e velocidade: entre um clarão forte e o segundo depois dele passa 1 s', () => {
    const itens = TIPOS.flatMap((tipo) => VELOCIDADES.map((velocidade): RitmoDaLuz => ({ tipo, velocidade })))
    for (let i = 0; i < itens.length; i += 1) {
      for (let j = i; j < itens.length; j += 1) {
        for (let k = j; k < itens.length; k += 1) {
          const tres = [itens[i], itens[j], itens[k]].flatMap((ritmo) => (ritmo === undefined ? [] : [ritmo]))
          const quedas = clarosFortes(tres)
          const nome = tres.map(({ tipo, velocidade }) => `${tipo} ${velocidade}`).join(', ')
          for (let q = 2; q < quedas.length; q += 1) expect((quedas[q] ?? 0) - (quedas[q - 2] ?? 0), nome).toBeGreaterThanOrEqual(1000 - JUNTOS_MS)
        }
      }
    }
    // São milhares de trios: com a máquina cheia passa dos 5 s de fábrica.
  }, 60_000)
})

describe('o ritmo no arquivo e no jogador', () => {
  it('vai e volta no arquivo, chega à jogadora, e a luz sem ritmo salva como sempre', () => {
    const ritmo: RitmoDaLuz = { tipo: 'pulsa', velocidade: 'rapida', minimo: 55, juntas: false }
    const json = serializeMap(mapa(luz({ ritmo })))
    const lido = deserializeMap(json)
    expect(lido.lights[0]?.ritmo).toEqual(ritmo)
    expect(serializeMap(lido)).toBe(json)
    expect(filterMapForPlayer(lido, 'p', { p: ['lara'] }, 400).map.lights[0]?.ritmo).toEqual(ritmo)
    expect(serializeMap(mapa(luz()))).not.toContain('ritmo')
  })

  it('valor torto: a luz fica parada; o que é igual ao de sempre não entra', () => {
    for (const torto of [null, 'pulsa', 3, [], {}, { tipo: 'disco' }]) expect(lerRitmoDaLuz(torto), JSON.stringify(torto)).toBeUndefined()
    expect(lerRitmoDaLuz({ tipo: 'pulsa', velocidade: 'media', minimo: 30, juntas: 'sim', extra: 1 })).toEqual({ tipo: 'pulsa' })
    expect(lerRitmoDaLuz({ tipo: 'sirene', minimo: 400, juntas: true })).toEqual({ tipo: 'sirene', minimo: 100 })
    expect(lerRitmoDaLuz({ tipo: 'sirene', juntas: false })).toEqual({ tipo: 'sirene', juntas: false })
    expect(lerRitmoDaLuz({ tipo: 'crepita', minimo: 20, velocidade: 'lenta' })).toEqual({ tipo: 'crepita', minimo: 20, velocidade: 'lenta' })
  })
})
