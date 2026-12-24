import { describe, expect, it } from 'vitest'
import { mobiliarSala } from '../../regras/interior/aplicar'
import type { MapData, Prop, Wall } from '../../types/map'
import { criarMovel } from '../doMobilia/catalogo'
import { filterMapForPlayer } from '../fogFilter'
import { createEmptyMap } from '../mapFactory'

// O ESPELHO DA SALA SECRETA (24/12/2026, conferência do item 17): na Quantidade "Muita" o espelho do banheiro secreto ia
// parar dentro da parede, com o meio do lado de fora, e a jogadora do corredor o recebia. São duas barreiras: a peça não
// sai da sala, e o recorte segura o que pende da parede dela, virado para dentro.

const G = 64
const [OESTE, NORTE, LADO] = [6 * G, 2 * G, 4 * G]

const parede = (id: string, x1: number, y1: number, x2: number, y2: number, secreta = false): Wall => ({
  id, x1: OESTE + x1 * G, y1: NORTE + y1 * G, x2: OESTE + x2 * G, y2: NORTE + y2 * G, blocksLight: true, blocksMove: true,
  door: secreta ? { open: false, locked: false, kind: 'normal', secret: true } : null, material: 'madeira', thickness: 'medium', regionId: 'sala',
})

/** Banheiro secreto de 4x4, com a porta secreta na casa mais a oeste da parede sul, e Nara no corredor, a oeste. */
const banheiro = (): MapData => ({
  ...createEmptyMap('m', 'Casa', 18, 13, G),
  regions: [{
    id: 'sala', tag: 'sala', secret: true, fillColor: '#8a6a44', fillPattern: 'solid', data: {}, room: { shape: 'rect', name: 'Banheiro' },
    points: [{ x: OESTE, y: NORTE }, { x: OESTE + LADO, y: NORTE }, { x: OESTE + LADO, y: NORTE + LADO }, { x: OESTE, y: NORTE + LADO }],
  }],
  walls: [parede('n', 0, 0, 4, 0), parede('l', 4, 0, 4, 4), parede('s', 4, 4, 1, 4), parede('porta', 1, 4, 0, 4, true), parede('o', 0, 4, 0, 0)],
  tokens: [{ id: 'nara', characterId: null, name: 'Nara', x: OESTE - 2 * G, y: NORTE + 2 * G, size: 1, image: null }],
})

const queElaRecebe = (map: MapData, props: Prop[]): string[] => filterMapForPlayer({ ...map, props }, 'ana', { ana: ['nara'] }, 1500).map.props.map((p) => p.id)

/** Nara ao norte do banheiro. */
const comNaraAoNorte = (map: MapData): MapData => ({ ...map, tokens: map.tokens.map((t) => ({ ...t, x: OESTE + 2 * G, y: NORTE - G })) })

describe('sala secreta mobiliada na "Muita": nada dela chega à jogadora', () => {
  it('as peças ficam com o meio na sala, e o espelho posto dentro da parede só vai se olhar para o corredor', () => {
    let n = 0
    const posta = mobiliarSala(banheiro(), { salaId: 'sala', modeloId: 'banheiro', modo: 'trocar', vez: 1, opcoes: { epoca: 'medieval', padrao: 'medio', quantidade: 'cheia' } }, () => `posto-${(n += 1)}`)
    expect(posta.postos.length, 'o banheiro saiu mobiliado').toBeGreaterThan(4)
    expect(posta.map.props.filter((p) => p.x <= OESTE || p.x >= OESTE + LADO || p.y <= NORTE || p.y >= NORTE + LADO).map((p) => p.mobilia)).toEqual([])
    expect(queElaRecebe(banheiro(), posta.map.props)).toEqual([])

    // O corpo da parede de madeira tem 20 px: o meio 9 px para fora do eixo ainda é ela que o segura.
    const naParede = (id: string, rotation: number): Prop => ({ ...criarMovel('espelhoDeParede', { x: OESTE - 9, y: NORTE + 2 * G }, G, id), rotation })
    expect(queElaRecebe(banheiro(), [naParede('de dentro', 270), naParede('do corredor', 90)])).toEqual(['do corredor'])
  })

  // A segunda conferência: sem giro a frente é o sul, e na parede norte isso é para dentro da sala. O espelho que o mestre
  // só arrastou para o lado de fora, sem girar, sumia da tela da jogadora.
  it('o que o mestre pendura por fora sem girar segue à vista; o que tem o meio dentro da sala, não', () => {
    const naNorte = (px: number): Prop => criarMovel('espelhoDeParede', { x: OESTE + 2 * G, y: NORTE - px }, G, `a ${px} px`)
    expect(queElaRecebe(comNaraAoNorte(banheiro()), [6, 9, 12, 14, -6, -16].map(naNorte))).toEqual(['a 6 px', 'a 9 px', 'a 12 px', 'a 14 px'])
  })
})
