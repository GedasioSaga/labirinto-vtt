import { beforeEach, describe, expect, it } from 'vitest'
import type { ItemDoCatalogo } from '../lib/itens/modelo'
import { createEmptyMap } from '../lib/mapFactory'
import { useMapStore } from '../stores/mapStore'
import { acoesDoAcervo } from './acervoNoEditor'

/**
 * CARACTERIZAÇÃO do soltar e do "+" do acervo quando saíram do App (Fase 3 da
 * arrumação): o que não passa pelo disco do Tauri. O resto (guardar, trazer,
 * pastas) só fala com o disco e saiu sem mudar uma linha.
 */

const POCAO: ItemDoCatalogo = { id: 'item_pocao', nome: 'Poção', imagem: null, descricao: 'Cura.', categoria: 'Consumível', preco: 30, empilhavel: true }

function acervoSemCanvas(vista: { width: number; height: number } | null) {
  return acoesDoAcervo({ map: useMapStore.getState().map, canvasHostRef: { current: null }, vistaDoCanvas: () => vista })
}

beforeEach(() => {
  useMapStore.getState().loadMap(createEmptyMap('m-acervo', 'Mapa do acervo', 20, 15, 50))
  // O jsdom não mede a tela: ninguém está sob o ponteiro.
  Reflect.set(document, 'elementFromPoint', () => null)
})

describe('acervo no editor', () => {
  it('soltar fora do mapa desiste: nada nasce, nas duas estantes', () => {
    const acervo = acervoSemCanvas({ width: 800, height: 600 })
    expect(acervo.handleSoltarItemNoMapa(POCAO, 10, 10, false)).toBe(false)
    expect(acervo.handleSoltarItemNoMapa(POCAO, 10, 10, true)).toBe(false)
    const { map } = useMapStore.getState()
    expect([map.props.length, map.pins.length, map.tokens.length]).toEqual([0, 0, 0])
  })

  it('o "+" do item sem imagem põe a estrela no centro da vista, já selecionada; sem vista, nada', () => {
    acervoSemCanvas(null).handlePorItemNoCentro(POCAO)
    expect(useMapStore.getState().map.props).toEqual([])
    acervoSemCanvas({ width: 800, height: 600 }).handlePorItemNoCentro(POCAO)
    const { map, selection } = useMapStore.getState()
    expect(map.props).toHaveLength(1)
    const { id, ...semId } = map.props[0]
    expect(selection).toEqual([{ kind: 'prop', id }])
    expect(semId).toMatchInlineSnapshot(`
      {
        "height": 50,
        "item": {
          "categoria": "Consumível",
          "descricao": "Cura.",
          "empilhavel": true,
          "itemId": "item_pocao",
          "livre": true,
          "nome": "Poção",
          "preco": 30,
        },
        "linkedMapPath": null,
        "marcaDoItem": "estrela",
        "src": "",
        "width": 50,
        "x": 400,
        "y": 300,
      }
    `)
  })
})
