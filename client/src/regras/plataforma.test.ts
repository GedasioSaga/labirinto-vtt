/**
 * PLATAFORMAS (mecânica 3b): a plataforma leva quem está em cima para a parada seguinte, na mesma casa, e no piso em
 * que ela não está o vão barra a passagem como parede. Quem está ao lado, ou noutro piso, fica.
 */
import { describe, expect, it } from 'vitest'
import type { Plataforma } from '../types/mapa/plataformas'
import { comFichaNoPiso } from '../lib/pisos'
import { createEmptyMap } from '../lib/mapFactory'
import type { MapData, Token } from '../types/map'
import { planejarViagem, vaoQueBarra, vistaNoPiso } from './plataforma'

const G = 50
const ELEVADOR: Plataforma = { id: 'p1', x: 2 * G, y: 2 * G, largura: 2 * G, altura: 2 * G, paradas: [0, 1, 2], atual: 0, segundos: 3, aparencia: 'metal' }
const ficha = (id: string, x: number, y: number, piso?: number): Token => ({ id, characterId: null, name: id, x, y, size: 1, image: null, ...(piso === undefined ? {} : { piso }) })

describe('plataforma: leva quem está em cima e o vão barra', () => {
  it('sobe com a ficha de cima para o piso seguinte, na mesma casa; a do lado e a do outro piso ficam; o vão barra o atalho', () => {
    const ana = ficha('ana', 2.5 * G, 2.5 * G)
    const bia = ficha('bia', 4.5 * G, 2.5 * G)
    const caio = ficha('caio', 3.5 * G, 3.5 * G, 2)
    const plano = planejarViagem(ELEVADOR, 'sobe', [ana, bia, caio], 10_000)
    expect(plano).toEqual({ para: 1, vaoJunto: ['ana'], viagem: { de: 0, inicio: 10_000, ms: 3_000 } })
    if (plano === null) return
    // A viagem anda: outro "Subir" no meio dela não começa outra; sem parada abaixo do térreo, "Descer" não anda.
    const depois: Plataforma = { ...ELEVADOR, atual: plano.para, viagem: plano.viagem }
    expect(planejarViagem(depois, 'sobe', [], 11_000)).toBeNull()
    expect(planejarViagem(ELEVADOR, 'desce', [], 10_000)).toBeNull()

    // A ficha de cima troca de piso e fica na mesma casa: não atravessa nada.
    const mapa: MapData = { ...createEmptyMap('m', 'M', 10, 10, G), tokens: [ana, bia, caio] }
    const levado = plano.vaoJunto.reduce((m, id) => comFichaNoPiso(m, id, plano.para), mapa)
    expect(levado.tokens.map((t) => ({ id: t.id, x: t.x, y: t.y, piso: t.piso ?? 0 }))).toEqual([
      { id: 'ana', x: 2.5 * G, y: 2.5 * G, piso: 1 },
      { id: 'bia', x: 4.5 * G, y: 2.5 * G, piso: 0 },
      { id: 'caio', x: 3.5 * G, y: 3.5 * G, piso: 2 },
    ])

    // No térreo, onde ela não está mais, o vão barra quem tenta cruzar a área; contornar passa; no 1º piso, ela está ali e passa.
    const plataformas = [depois]
    expect(vaoQueBarra(plataformas, 0, { x: 1.5 * G, y: 3 * G }, { x: 4.5 * G, y: 3 * G }, G)?.id).toBe('p1')
    expect(vaoQueBarra(plataformas, 0, { x: 1.5 * G, y: 1.5 * G }, { x: 4.5 * G, y: 1.5 * G }, G)).toBeNull()
    expect(vaoQueBarra(plataformas, 1, { x: 1.5 * G, y: 3 * G }, { x: 4.5 * G, y: 3 * G }, G)).toBeNull()
    // A secreta não barra (a recusa contaria que ela existe); no piso fora das paradas não há vão.
    expect(vaoQueBarra([{ ...depois, secret: true }], 0, { x: 1.5 * G, y: 3 * G }, { x: 4.5 * G, y: 3 * G }, G)).toBeNull()
    expect(vaoQueBarra([{ ...depois, paradas: [1, 2] }], 0, { x: 1.5 * G, y: 3 * G }, { x: 4.5 * G, y: 3 * G }, G)).toBeNull()

    // A mesma conta para os dois lados: chegando no 1º piso, saindo do térreo, e nada depois que acabou.
    expect(vistaNoPiso(depois, 1, 11_000, 'v')?.viagem).toEqual({ fase: 'chega', sentido: 'sobe', inicio: 10_000, ms: 3_000 })
    expect(vistaNoPiso(depois, 0, 11_000, 'v')).toMatchObject({ estado: 'vao', viagem: { fase: 'sai', sentido: 'sobe' } })
    expect(vistaNoPiso(depois, 1, 13_500, 'v')?.viagem).toBeUndefined()
  })
})
