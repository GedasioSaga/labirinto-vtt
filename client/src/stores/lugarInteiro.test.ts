/** O lugar inteiro na store: cada gesto é um Ctrl+Z só, o trancado não sai do lugar, e solto ele vira mapa comum sem perder peça. */
import { beforeEach, describe, expect, it } from 'vitest'
import { createEmptyMap } from '../lib/mapFactory'
import { serializeMap } from '../lib/mapFile'
import type { RefDoInteiro } from '../regras/lugares/inteiro'
import { useLugarInteiro } from './lugarInteiroStore'
import { useMapStore } from './mapStore'

const store = () => useMapStore.getState()
const passos = (): number => store().past.length
const PASSO = { dx: 40, dy: 12 }

describe('o lugar inteiro na mão', () => {
  let ref: RefDoInteiro = { qual: 'lugar', id: '' }
  beforeEach(() => {
    store().loadMap(createEmptyMap('m', 'm', 160, 120, 64))
    const feito = store().porLugar({ tipo: 'circo', tamanho: 'medio', cor: 'vinho', entrada: 0, gente: 'media', semente: 7 }, { em: [10, 10] })
    if (feito === null || feito === 'semEspaco') throw new Error('o circo não entrou')
    ref = { qual: 'lugar', id: feito.lugar.id }
  })
  const noDisco = (): string => serializeMap(store().map)

  it('levar, copiar, trancar e soltar são um passo cada, e um Ctrl+Z volta tudo', () => {
    const gestos: readonly (readonly [string, () => unknown])[] = [
      ['levar', () => store().levarInteiro(ref, PASSO, false)], ['copiar', () => store().copiarInteiro(ref, PASSO)], ['trancar', () => store().trancarInteiro(ref, true)], ['soltar', () => store().soltarInteiro(ref)],
    ]
    for (const [nome, gesto] of gestos) {
      const [antes, quantos] = [noDisco(), passos()]
      gesto()
      expect(passos(), nome).toBe(quantos + 1)
      expect(noDisco() === antes, `${nome} mudou o mapa`).toBe(false)
      store().undo()
      expect(noDisco(), `${nome}, e um Ctrl+Z`).toBe(antes)
    }
    store().trancarInteiro(ref, true)
    const trancado = noDisco()
    expect(store().levarInteiro(ref, PASSO, false)).toBe('trancado')
    expect([store().tirarLugar(ref.id), store().refazerLugar(ref.id, { tamanho: 'grande' })], 'nem tirar nem refazer').toEqual(['trancado', null])
    expect(noDisco(), 'trancado não sai do lugar').toBe(trancado)
    store().trancarInteiro(ref, false)
    const pecas = [store().map.props.length, store().map.floor.length, store().map.walls.length]
    useLugarInteiro.getState().pegar(ref)
    store().setSelection([{ kind: 'prop', id: store().map.props[0].id }])
    expect(useLugarInteiro.getState().pego, 'escolher outra peça larga o lugar').toBeNull()
    expect(store().soltarInteiro(ref)).toBe('foi')
    expect([store().map.lugares, store().map.props.length, store().map.floor.length, store().map.walls.length]).toEqual([undefined, ...pecas])
  })
})
