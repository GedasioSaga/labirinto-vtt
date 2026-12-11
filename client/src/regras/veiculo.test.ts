import { describe, expect, it } from 'vitest'
import { marcaABordo, vaiABordoSemDirigir } from './veiculo'
import { boardVehicle, vehicleDrivenBy } from '../lib/vehicle'
import { createEmptyMap } from '../lib/mapFactory'
import type { MapData, Token } from '../types/map'

/**
 * A marca de bordo e o "vai sem dirigir", iguais no mestre e no cartão.
 * Caracterizada contra as contas de antes: `ridesWithoutDriving` (mestre),
 * `aboardOf` (recorte, `lib/fogFilter.ts`) e `vaiSemDirigir(token)` (cartão).
 */

function ficha(id: string, x: number, extra: Partial<Token> = {}): Token {
  return { id, characterId: null, name: id, x, y: 300, size: 1, image: null, ...extra }
}

function embarcar(map: MapData, veiculoId: string, tokenId: string): MapData {
  const result = boardVehicle(map, veiculoId, tokenId)
  if (!result.ok) throw new Error(`${tokenId} não embarcou: ${result.motivo}`)
  return result.map
}

const base: MapData = {
  ...createEmptyMap('v', 'Rio', 20, 20, 64),
  tokens: [ficha('barco', 300, { npc: true, veiculo: { lugares: 3 } }), ficha('cesto', 600, { npc: true, veiculo: { lugares: 2 } }), ficha('ana', 280), ficha('bia', 320), ficha('caio', 900), ficha('duda', 620)],
}
const comGente = embarcar(embarcar(embarcar(base, 'barco', 'ana'), 'barco', 'bia'), 'cesto', 'duda')
const semVeiculo: MapData = { ...createEmptyMap('p', 'Praça', 20, 20, 64), tokens: [ficha('ana', 280), ficha('bia', 320)] }

describe('regras/veiculo', () => {
  it('a marca de cada ficha: motorista, passageira ou a pé', () => {
    expect(Object.fromEntries(comGente.tokens.map((t) => [t.id, marcaABordo(comGente, t.id)]))).toEqual({
      barco: undefined,
      cesto: undefined,
      ana: { motorista: true },
      bia: { motorista: false },
      caio: undefined,
      duda: { motorista: true },
    })
  })

  it.each([
    { nome: 'barco com motorista e passageira, cesto só com motorista', map: comGente, semDirigir: ['bia'] },
    { nome: 'veículos vazios', map: base, semDirigir: [] },
    { nome: 'mapa sem veículo', map: semVeiculo, semDirigir: [] },
  ])('$nome', ({ map, semDirigir }) => {
    expect(map.tokens.filter((t) => vaiABordoSemDirigir(marcaABordo(map, t.id))).map((t) => t.id)).toEqual(semDirigir)
    // Quem vai a bordo sem dirigir não é motorista de veículo nenhum.
    for (const id of semDirigir) expect(vehicleDrivenBy(map, id)).toBeNull()
  })

  it('a marca crua do fio: só motorista === true dirige', () => {
    expect([undefined, { motorista: true }, { motorista: false }].map((marca) => vaiABordoSemDirigir(marca))).toEqual([false, false, true])
  })
})
