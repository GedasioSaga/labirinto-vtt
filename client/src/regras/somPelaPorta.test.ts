import { describe, expect, it } from 'vitest'
import { createEmptyMap } from '../lib/mapFactory'
import type { MapData, Region, SomDaSala, Wall } from '../types/map'
import { chegadaDoSom, SOM_PELA_PORTA } from './somPelaPorta'

/**
 * O SOM PELA PORTA (ideia 7), a regra do protótipo (`ouvir.js`): três salas lado a lado, casas de 50 px. A Oficina
 * (x 0 a 300) tem o som; a porta dela (x = 300, y 200 a 300) dá para o Corredor (x 300 a 900), onde está a Ana; a
 * Despensa (x 900 a 1500) é separada do Corredor por parede inteira, e a Bia está lá.
 */
const G = 50
const ANA = { x: 8.5 * G, y: 2.5 * G }
const BIA = { x: 20.5 * G, y: 5.5 * G }
const MARTELADAS: SomDaSala = { fonte: 'pronto:maquina', volume: 0.8, alcance: 20, texto: 'Marteladas' }

const sala = (id: string, x1: number, x2: number, som?: SomDaSala): Region => ({
  id,
  points: [{ x: x1, y: 0 }, { x: x2, y: 0 }, { x: x2, y: 500 }, { x: x1, y: 500 }],
  tag: 'sala',
  fillColor: '#333333',
  fillPattern: 'solid',
  data: {},
  room: { shape: 'rect', name: id },
  ...(som === undefined ? {} : { som }),
})
const parede = (id: string, x: number, y1: number, y2: number, door: Wall['door'] = null): Wall => ({ id, x1: x, y1, x2: x, y2, blocksLight: true, blocksMove: true, door })

function casa(portaAberta: boolean): MapData {
  const porta: Wall['door'] = { open: portaAberta, locked: false, kind: 'normal' }
  return {
    ...createEmptyMap('m-som', 'Oficina', 30, 10, G),
    regions: [sala('oficina', 0, 300, MARTELADAS), sala('corredor', 300, 900), sala('despensa', 900, 1500)],
    walls: [parede('w-a', 300, 0, 200), parede('w-porta', 300, 200, 300, porta), parede('w-b', 300, 300, 500), parede('w-inteira', 900, 0, 500)],
  }
}

describe('som pela porta: porta fechada abafa, aberta deixa passar, parede corta', () => {
  it('a mesma sala, a mesma Ana: fechada chega baixo e sem agudo; aberta chega mais alto e claro; a parede inteira cala a Bia', () => {
    const fechada = casa(false)
    const aberta = casa(true)
    const oficina = (m: MapData) => m.regions[0] as Region
    const abafado = chegadaDoSom(fechada, oficina(fechada), ANA, { conhece: false })
    const claro = chegadaDoSom(aberta, oficina(aberta), ANA, { conhece: false })

    expect(abafado).not.toBeNull()
    expect(claro).not.toBeNull()
    if (abafado === null || claro === null) return
    // Fechada: uma porta no caminho, o agudo cortado abaixo da linha do "abafado" e o volume menor.
    expect(abafado.portas).toBe(1)
    expect(abafado.abafado).toBe(true)
    expect(abafado.filtroHz).toBeLessThan(SOM_PELA_PORTA.abafado)
    // Aberta: nada no meio, o agudo inteiro (só o ar tira um pouco) e mais alto.
    expect(claro.portas).toBe(0)
    expect(claro.abafado).toBe(false)
    expect(claro.filtroHz).toBeGreaterThan(SOM_PELA_PORTA.abafado * 3)
    expect(claro.volume).toBeGreaterThan(abafado.volume * 2)
    // O lado é a porta (embaixo, à esquerda da Ana), nunca o meio da Oficina (à esquerda, na altura dela).
    expect([5, 6]).toContain(abafado.lado)
    expect(abafado.lado).toBe(claro.lado)

    // Parede inteira: com a porta aberta ou fechada, nada chega à Despensa.
    expect(chegadaDoSom(fechada, oficina(fechada), BIA, { conhece: false })).toBeNull()
    expect(chegadaDoSom(aberta, oficina(aberta), BIA, { conhece: false })).toBeNull()
  })
})
