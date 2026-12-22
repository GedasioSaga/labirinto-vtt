import { describe, expect, it } from 'vitest'
import type { Prop, Token } from '../../types/map'
import { createEmptyMap } from '../../lib/mapFactory'
import { criarMovel } from '../../lib/doMobilia/catalogo'
import { filterMapForPlayer } from '../../lib/fogFilter'
import { comOsDeCima, giradoComOsDeCima } from './oQueEstaEmCima'

/*
 * O QUE ESTÁ EM CIMA (22/12/2026, item 15): mover, girar e apagar a mesa leva o que é dela e nada da mesa ao lado; e a
 * mesa que o mestre escondeu não deixa o vaso no ar no pacote da jogadora.
 */

const G = 64
const mesa = (id: string, x: number, resto: Partial<Prop> = {}): Prop => ({ ...criarMovel('mesa', { x: x * G, y: 5 * G }, G, id), ...resto })
const vaso = (id: string, x: number, resto: Partial<Prop> = {}): Prop => ({ ...criarMovel('vaso', { x: x * G, y: 5 * G }, G, id), width: 0.36 * G, height: 0.36 * G, emCima: true, ...resto })
/** Duas mesas coladas (2 casas cada), um vaso em cada ponta de cá e de lá da emenda, e um prato sem a marca. */
const CENA: readonly Prop[] = [
  mesa('mesa-a', 5), mesa('mesa-b', 7), vaso('vaso-a', 5.7), vaso('vaso-b', 6.3),
  { ...criarMovel('pratos', { x: 4.5 * G, y: 5 * G }, G, 'prato-a') }, vaso('vaso-de-outro-piso', 5, { piso: 1 }),
  { ...criarMovel('vaso', { x: 5 * G, y: 6.4 * G }, G, 'vaso-no-chao') },
]

describe('o que está em cima do móvel (item 15)', () => {
  it('a mesa leva e gira o que é dela, sem o da mesa ao lado, o do chão e o de outro piso', () => {
    expect([...comOsDeCima({ props: [...CENA] }, ['mesa-a'])].sort()).toEqual(['mesa-a', 'prato-a', 'vaso-a'])
    expect(comOsDeCima({ props: [...CENA] }, ['vaso-a'])).toEqual(['vaso-a'])
    const girada = giradoComOsDeCima([...CENA], 'mesa-a', 90)
    const em = (id: string): number[] => {
      const p = girada.find((q) => q.id === id)
      return p === undefined ? [] : [p.x / G, p.y / G, p.rotation ?? 0].map((v) => Math.round(v * 100) / 100)
    }
    expect({ mesa: em('mesa-a'), vaso: em('vaso-a'), prato: em('prato-a'), ao_lado: em('vaso-b') }).toEqual({ mesa: [5, 5, 90], vaso: [5, 5.7, 90], prato: [5, 4.5, 90], ao_lado: [6.3, 5, 0] })
    // Pela alça, aos poucos: no meio do giro a mesa passa por cima do vaso da mesa de baixo, que não é dela, e o Esc põe
    // cada coisa no lugar exato.
    const antes = [...CENA, mesa('mesa-c', 5, { y: 6 * G }), vaso('vaso-c', 5, { y: 5.8 * G })]
    let aoVivo = antes
    for (const graus of [30, 60, 90]) aoVivo = giradoComOsDeCima(aoVivo, 'mesa-a', graus, antes)
    expect(aoVivo.filter((p, i) => p !== antes[i]).map((p) => p.id).sort()).toEqual(['mesa-a', 'prato-a', 'vaso-a'])
    expect(giradoComOsDeCima(aoVivo, 'mesa-a', undefined, antes)).toEqual(antes)
  })

  it('a mesa escondida ou secreta não deixa no recorte da jogadora o que está em cima dela', () => {
    const base = createEmptyMap('m', 'M', 20 * G, 12 * G, G)
    const heroina: Token = { id: 'heroina', characterId: null, name: 'Nara', x: 5 * G, y: 8 * G, size: 1, image: null }
    const chegam = (resto: Partial<Prop>): string[] =>
      filterMapForPlayer({ ...base, tokens: [heroina], props: CENA.map((p) => (p.id === 'mesa-a' ? { ...p, ...resto } : p)) }, 'p1', { p1: ['heroina'] }, 900).map.props.map((p) => p.id)
    expect(chegam({})).toEqual(expect.arrayContaining(['mesa-a', 'vaso-a', 'prato-a', 'mesa-b', 'vaso-b']))
    for (const resto of [{ hidden: true }, { secret: true }] as const) {
      const ids = chegam(resto)
      expect(ids).toEqual(expect.arrayContaining(['mesa-b', 'vaso-b', 'vaso-no-chao']))
      for (const some of ['mesa-a', 'vaso-a', 'prato-a']) expect(ids).not.toContain(some)
    }
  })
})
