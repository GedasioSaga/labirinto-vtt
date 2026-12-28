import { beforeEach, describe, expect, it } from 'vitest'
import { filterMapForPlayer } from '../lib/fogFilter'
import { NOME_DO_BRILHO } from '../lib/itemNoMapa'
import type { ItemDoCatalogo } from '../lib/itens/modelo'
import { createEmptyMap } from '../lib/mapFactory'
import { verbeteNovo } from '../lib/preparo/enciclopedia'
import { montarPreludioDaMesa } from '../lib/preparo/preludioDaMesa'
import { nomeParaOMestre } from '../regras/nomeDoVerbete'
import { useMapStore } from '../stores/mapStore'
import { usePreludioNaMesa } from '../stores/preludioNaMesaStore'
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

  it('o "+" do item sem imagem põe a estrela no centro da vista, já selecionada; sem vista, nada; o de verbete não revelado nasce sem o nome', () => {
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

    // O item de um verbete do Prelúdio que ninguém provou estar revelado (Prelúdio não lido, ou verbete na Lixeira) já nasce
    // fechado, no "+" e no "Pôr todas no mapa".
    const sino = { ...POCAO, id: 'item_verbete_vb-sino', nome: 'Sino de Prata' }
    const naLixeira = { ...verbeteNovo('item', 'Sino de Prata', { campanhas: ['camp'] }, () => 'vb-sino'), lixeira: '2026-12-28T10:00:00.000Z' }
    const comALixeira = montarPreludioDaMesa({ campanhaId: 'camp', verbetes: new Map([[naLixeira.id, naLixeira]]), revelados: new Map(), imagemDe: () => null })
    for (const mesa of [null, comALixeira]) {
      usePreludioNaMesa.setState({ mesa })
      const ficha = { id: 'arco', characterId: null, name: 'Arco', x: 400, y: 300, size: 1, image: null }
      useMapStore.getState().loadMap({ ...createEmptyMap('m-sino', 'Sino', 20, 15, 50), tokens: [ficha] })
      acervoSemCanvas({ width: 800, height: 600 }).handlePorItemNoCentro(sino)
      acervoSemCanvas({ width: 800, height: 600 }).handlePorPecasNoMapa([{ item: sino, quantas: 1 }], false)
      const { props } = useMapStore.getState().map
      expect(props.map(({ item }) => (item === undefined ? '' : nomeParaOMestre(item))), 'o mestre lê o de verdade').toEqual(['Sino de Prata', 'Sino de Prata'])
      const dela = filterMapForPlayer(useMapStore.getState().map, 'duda', { duda: ['arco'] }, 300).map
      expect(dela.props.map(({ item }) => item?.nome)).toEqual([NOME_DO_BRILHO, NOME_DO_BRILHO])
      expect(JSON.stringify(dela)).not.toContain('Sino de Prata')
    }
    usePreludioNaMesa.setState({ mesa: null })
  })
})
