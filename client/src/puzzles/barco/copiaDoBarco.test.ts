import { describe, expect, it } from 'vitest'
import { extrasDaPeca } from '../../lib/doTokenLibrary/extrasDaPeca'
import { cloneSceneMap, cloneToken } from '../../lib/entityClone'
import { addToken, removeToken } from '../../lib/mapFactory'
import { deserializeMap, serializeMap } from '../../lib/mapFile'
import { cloneSelectionInto } from '../../stores/mapa/copias'
import type { MapData } from '../../types/map'
import { barco, cais, EFEITOS, LUGARES } from './cais.fixture'
import { ligarOBarco, porNoBarco, tirarDoBarco, valendoNoBarco } from './noMapa'

/** A CÓPIA DO BARCO (25/12/2026): leva os efeitos e a lista deles juntos, e a mesma melhoria nunca soma duas vezes. */
const cheio = (): MapData => EFEITOS.reduce((map, { id }) => porNoBarco(map, 'd1', id), ligarOBarco(cais(), 'd1', 'barco'))
const comEfeito = EFEITOS.filter(({ valor }) => valor > 0)
const deNovo = (map: MapData): MapData => EFEITOS.reduce((atual, { id }) => porNoBarco(atual, 'd1', id), map)
const semNada = (map: MapData): MapData => EFEITOS.reduce((atual, { id }) => tirarDoBarco(atual, 'd1', id), map)

describe('A cópia do barco melhorado', () => {
  it('na cena duplicada, o puzzle copiado reconhece o que já está no barco copiado e sabe tirar', () => {
    const original = cheio()
    const copia = deserializeMap(serializeMap(cloneSceneMap(original, 'outra', 'Cais (cópia)', new Set(['ana', 'bia']))))
    const barcoNovo = copia.desafios?.[0].barcoLigado ?? ''
    expect(barcoNovo).not.toBe('barco')
    expect(barco(copia, barcoNovo)).toEqual({ ...barco(original), passageiros: undefined })
    expect(comEfeito.filter(({ id }) => !valendoNoBarco(copia, 'd1', id)), 'a ficha do puzzle vê as três valendo').toEqual([])
    expect([deNovo(copia).tokens, deNovo(copia).lights], 'pôr de novo não soma').toEqual([copia.tokens, copia.lights])
    const vazio = semNada(copia)
    expect([barco(vazio, barcoNovo), vazio.lights]).toEqual([{ lugares: LUGARES }, []])
  })

  it('copiada e colada, ou duplicada com Alt, a ficha traz a conta certa e não soma duas vezes', () => {
    const original = cheio()
    const colado = cloneSelectionInto(original, original, [{ kind: 'token', id: 'barco' }], { dx: 80, dy: 0 }, false, 0)
    const colada = colado.items[0].id
    expect(barco(colado.map, colada)?.melhorias).toEqual(barco(original)?.melhorias)
    const trocado = deNovo(ligarOBarco(colado.map, 'd1', colada))
    expect(barco(trocado, colada)).toEqual(barco(colado.map, colada))
    expect(trocado.lights.map((luz) => luz.attachedTokenId), 'uma lanterna só, a da cópia').toEqual([colada])
    expect(barco(trocado), 'o de antes devolveu').toEqual({ lugares: LUGARES, passageiros: ['ana', 'bia'] })
    // Com Alt a tocha não vem: a lista também não diz que ela está lá, e o puzzle ligado põe uma.
    const comAlt = { ...cloneToken(original.tokens[0], { dx: 0, dy: 40 }), id: 'alt' }
    const daAlt = deNovo(ligarOBarco(addToken(original, comAlt), 'd1', 'alt'))
    expect([barco(daAlt, 'alt')?.lugares, daAlt.lights.map((luz) => luz.attachedTokenId)]).toEqual([barco(original)?.lugares, ['alt']])
  })

  it('a peça do Acervo não leva melhoria nem lanterna, e o barco apagado leva a lanterna embora', () => {
    const original = cheio()
    const peca = extrasDaPeca(original.tokens[0], { personagens: [], sistemaId: undefined, mochilaNaFicha: false, luzes: original.lights, grade: original.grid })
    expect(peca.luzes).toBeUndefined()
    expect(removeToken(original, 'barco').lights).toEqual([])
  })
})
