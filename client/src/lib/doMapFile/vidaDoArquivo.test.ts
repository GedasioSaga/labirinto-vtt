/**
 * VIDA NO ARQUIVO (R0.1): o mapa salvo antes abre e salva igual, sem chave nova; a vida e
 * a gente boas fazem a ida e volta, e as tortas saem pelo leitor tolerante sem levar o mapa.
 */
import { afterEach, describe, expect, it, vi } from 'vitest'
import legacyMapJson from '../__fixtures__/legacy-map.json'
import { createEmptyMap } from '../mapFactory'
import { deserializeMap, serializeMap } from '../mapFile'

afterEach(() => {
  vi.restoreAllMocks()
})

describe('vida no arquivo do mapa', () => {
  it('o mapa salvo antes (fixture real) abre e salva igual, sem `vida` nem `gente`', () => {
    const salvoUmaVez = serializeMap(deserializeMap(JSON.stringify(legacyMapJson)))
    const salvoDuasVezes = serializeMap(deserializeMap(salvoUmaVez))
    expect(salvoDuasVezes).toBe(salvoUmaVez)
    expect(salvoUmaVez).not.toContain('"vida"')
    expect(salvoUmaVez).not.toContain('"gente"')
  })

  it('a vida e a gente boas vão e voltam; as tortas saem com aviso e o resto do mapa abre', () => {
    const aviso = vi.spyOn(console, 'warn').mockImplementation(() => undefined)
    const ficha = (id: string, vida: unknown) => ({ id, characterId: null, name: id, x: 0, y: 0, size: 1, image: null, vida })
    const bruto = {
      ...createEmptyMap('m', 'Vila', 10, 10, 50),
      tokens: [ficha('com-sala', { sala: 'feira' }), ficha('sem-sala', {}), ficha('torta', 'muito viva')],
      gente: [
        { id: 'g1', sala: 'feira', quantidade: 24 },
        { id: 'g2', sala: 'patio', quantidade: 12, ligada: false },
        { id: 'g3', sala: 'adega', quantidade: -1 },
        { id: 'g1', sala: 'repetida', quantidade: 3 },
      ],
    }
    const lido = deserializeMap(JSON.stringify(bruto))
    expect(lido.tokens.map((t) => t.vida)).toEqual([{ sala: 'feira' }, {}, undefined])
    expect(lido.tokens.some((t) => 'vida' in t && t.vida === undefined)).toBe(false)
    expect(lido.gente).toEqual([
      { id: 'g1', sala: 'feira', quantidade: 24 },
      { id: 'g2', sala: 'patio', quantidade: 12, ligada: false },
    ])
    expect(aviso).toHaveBeenCalledWith(expect.stringContaining('"vida"'))
    // Ida e volta: o que ficou é o que volta.
    expect(deserializeMap(serializeMap(lido))).toEqual(lido)
    // Lista toda torta: a chave nem fica no mapa.
    expect('gente' in deserializeMap(JSON.stringify({ ...bruto, gente: 'cheia' }))).toBe(false)
  })

  it('R1.3: a roupa do lugar e o balanço da área vão e voltam; tortos saem e a área fica', () => {
    const bruto = {
      ...createEmptyMap('m', 'Vila', 10, 10, 50),
      gente: [
        { id: 'g1', sala: 'cais', quantidade: 12, roupaDoLugar: { ligada: true, lugar: 'porto' }, balanco: { ligado: true, forca: 0.5 } },
        { id: 'g2', sala: 'feira', quantidade: 12, roupaDoLugar: { ligada: false }, balanco: { ligado: false, forca: 9 } },
        { id: 'g3', sala: 'adega', quantidade: 12, roupaDoLugar: { ligada: true, lugar: 'lua' }, balanco: 'muito' },
      ],
    }
    const lido = deserializeMap(JSON.stringify(bruto))
    expect(lido.gente).toEqual([
      { id: 'g1', sala: 'cais', quantidade: 12, roupaDoLugar: { ligada: true, lugar: 'porto' }, balanco: { ligado: true, forca: 0.5 } },
      { id: 'g2', sala: 'feira', quantidade: 12, roupaDoLugar: { ligada: false }, balanco: { ligado: false, forca: 1.5 } },
      { id: 'g3', sala: 'adega', quantidade: 12, roupaDoLugar: { ligada: true } },
    ])
    expect(deserializeMap(serializeMap(lido))).toEqual(lido)
  })
})
