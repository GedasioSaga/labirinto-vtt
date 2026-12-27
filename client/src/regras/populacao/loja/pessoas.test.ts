/** QUEM ESTÁ NA LOJA (População, fatia 2): a fila e a equipe são moradores da cena, cada um com um lugar só, e a fila anda. */
import { describe, expect, it } from 'vitest'
import { createEmptyMap } from '../../../lib/mapFactory'
import { parede, sala } from '../../../lib/perigoPlanta.fixture'
import type { MapData, Prop, TipoMobilia } from '../../../types/map'
import type { LojaAberta } from '../../../types/mapa/moradia'
import { chaveDoMorador } from '../../moradia/quemMoraOnde'
import { FILA_ANDA_MS, pessoasDasLojas } from './pessoas'

const G = 50
const movel = (id: string, mobilia: TipoMobilia, x: number, y: number, width = G, height = 2 * G): Prop => ({ id, x, y, width, height, src: '', linkedMapPath: null, mobilia })

/** Uma casa com 8 camas e o armazém, com o balcão a 100 px da parede de cima e a porta embaixo. */
function vila(loja: Partial<LojaAberta>, armazem = { x1: 1000, x2: 1400 }): MapData {
  const camas = Array.from({ length: 8 }, (_, i) => movel(`c${i}`, 'catre', 150 + (i % 4) * 100, i < 4 ? 200 : 400))
  const { x1, x2 } = armazem
  return {
    ...createEmptyMap('m', 'Vila', 40, 20, G),
    walls: [parede('n', x1, 100, x2, 100), parede('o', x1, 100, x1, 500), parede('l', x2, 100, x2, 500), parede('s', x1, 500, x2, 500)],
    regions: [sala('c', 'Casa', 100, 100, 600, 500), sala('l', 'Armazém', x1, 100, x2, 500)],
    props: [...camas, movel('balcao', 'balcao', 1200, 250, 100, 50)],
    moradia: { casas: [{ id: 'casa-1', lugar: { sala: 'c' }, moradores: 8 }], lojas: [{ id: 'loja-1', lugar: { sala: 'l' }, ...loja }] },
  }
}
const nomes = (map: MapData, papel: string, agora = 0) => pessoasDasLojas(map, 'dia', agora).filter((p) => p.papel === papel)

describe('quem está na loja', () => {
  it('a equipe e a fila saem dos moradores, cada um num lugar só, dentro da loja e sem encostar em ninguém; à noite só a equipe continua da loja', () => {
    const map = vila({ fila: 4, equipe: { ajudantes: 2, vigia: true } })
    const todos = pessoasDasLojas(map, 'dia', 0)
    expect(todos.map((p) => p.papel)).toEqual(['atende', 'ajuda', 'ajuda', 'vigia', 'fila', 'fila', 'fila', 'fila'])
    expect(new Set(todos.map((p) => chaveDoMorador(p.quem))).size).toBe(8)
    const postos = todos.flatMap((p) => (p.loja.posto === null ? [] : [p.loja.posto]))
    for (const p of postos) expect(p.x > 1000 && p.x < 1400 && p.y > 100 && p.y < 500).toBe(true)
    postos.forEach((a, i) => postos.slice(i + 1).forEach((b) => expect(Math.hypot(a.x - b.x, a.y - b.y)).toBeGreaterThan(0.6 * G)))
    // Os da fila ficam na frente do balcão, do mais perto para o mais longe.
    const fila = nomes(map, 'fila').map((p) => p.loja.posto?.y ?? 0)
    expect(fila).toEqual([...fila].sort((a, b) => a - b))
    expect(fila[0]).toBeGreaterThan(275)
    expect(pessoasDasLojas(map, 'noite', 0).some((p) => p.papel === 'fila')).toBe(false)
  })

  it('a fila anda: o segundo de agora é o primeiro da vez seguinte, e ninguém entra em cima de parede quando falta espaço', () => {
    const map = vila({ fila: 3 })
    const antes = nomes(map, 'fila').map((p) => chaveDoMorador(p.quem))
    const depois = nomes(map, 'fila', FILA_ANDA_MS).map((p) => chaveDoMorador(p.quem))
    expect(depois.slice(0, 2)).toEqual(antes.slice(1))
    expect(depois[2]).not.toBe(antes[0])
    // Loja estreita: a fila para na parede em vez de atravessar.
    const estreita = vila({ fila: 8 }, { x1: 1145, x2: 1255 })
    const lugares = nomes(estreita, 'fila').map((p) => p.loja.posto?.y ?? 0)
    expect(lugares.length).toBeGreaterThan(0)
    for (const y of lugares) expect(y).toBeLessThan(500)
  })
})
