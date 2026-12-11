import { beforeEach, describe, expect, it } from 'vitest'
import { useMapStore } from './mapStore'
import { useToastStore } from './toastStore'
import * as mapFactory from '../lib/mapFactory'
import { ficha, objeto, parede, pino, rabisco } from '../lib/__fixtures__/itensDeCamada'

/**
 * CARACTERIZAÇÃO DO CORTE DA STORE (Fase 3, item 5). Uma ação de cada assunto
 * (cada `mapa/fatia*.ts`), num mapa vazio, sem nenhum campo opcional. O resumo
 * foi gravado com o `mapStore.ts` inteiro, antes do corte, e tem de sair igual
 * com as ações nas fatias: prova que o `set`, o `get`, o desfazer e os avisos
 * chegam a cada fatia como chegavam ao objeto único.
 */

const s = () => useMapStore.getState()

function contagem(nome: string) {
  const { map, past, future, selection } = s()
  return {
    nome,
    paredes: map.walls.length,
    fichas: map.tokens.length,
    pinos: map.pins.length,
    objetos: map.props.length,
    desenhos: map.drawings.length,
    passado: past.length,
    futuro: future.length,
    selecao: selection.length,
  }
}

describe('store do mapa cortada em fatias', () => {
  beforeEach(() => {
    s().loadMap(mapFactory.createEmptyMap('m', 'M', 20, 12, 50))
    useToastStore.setState({ toasts: [] })
  })

  it('cada fatia responde como antes do corte', () => {
    const passos: unknown[] = []
    s().setDrawWidth(7)
    s().setFloorBrushSize(999)
    s().setActiveTool('room')
    passos.push({ nome: 'ferramentas', drawWidth: s().drawWidth, floorBrushSize: s().floorBrushSize, activeTool: s().activeTool })
    s().addWall(parede)
    passos.push(contagem('parede'))
    s().moveWall(parede.id, 10, 0)
    passos.push({ nome: 'arrasto', paredes: s().map.walls })
    s().setSelection([{ kind: 'wall', id: parede.id }])
    s().removeSelected()
    passos.push(contagem('apagar a seleção'))
    s().undo()
    passos.push(contagem('desfazer'))
    s().addToken(ficha)
    s().setTokenPosition(ficha.id, 96, 32)
    passos.push({ nome: 'ficha', fichas: s().map.tokens })
    s().addProp(objeto)
    passos.push(contagem('objeto'))
    s().setShowGrid(false)
    passos.push({ nome: 'grade', showGrid: s().map.showGrid })
    s().setPisoAtivo(1)
    passos.push({ nome: 'piso', pisoAtivo: s().pisoAtivo, selecao: s().selection.length })
    s().setPisoAtivo(0)
    s().addPin(pino)
    passos.push(contagem('pino'))
    s().setOutdoor(true)
    passos.push({ nome: 'cena', externa: s().map.externa })
    const antes = s().past.length
    s().apagarTodasAsTexturas()
    passos.push({ nome: 'terreno sem textura não gasta passo', passosNovos: s().past.length - antes })
    s().addDrawing(rabisco)
    s().setDrawingColor(rabisco.id, '#ff0000')
    passos.push({ nome: 'desenho', cores: s().map.drawings.map((d) => d.color) })
    passos.push({ nome: 'avisos', textos: useToastStore.getState().toasts.map((t) => t.text) })
    expect(passos).toMatchInlineSnapshot(`
      [
        {
          "activeTool": "room",
          "drawWidth": 7,
          "floorBrushSize": 3,
          "nome": "ferramentas",
        },
        {
          "desenhos": 0,
          "fichas": 0,
          "futuro": 0,
          "nome": "parede",
          "objetos": 0,
          "paredes": 1,
          "passado": 1,
          "pinos": 0,
          "selecao": 0,
        },
        {
          "nome": "arrasto",
          "paredes": [
            {
              "blocksLight": true,
              "blocksMove": true,
              "door": null,
              "id": "w1",
              "wallKind": undefined,
              "x1": 10,
              "x2": 74,
              "y1": 0,
              "y2": 0,
            },
          ],
        },
        {
          "desenhos": 0,
          "fichas": 0,
          "futuro": 0,
          "nome": "apagar a seleção",
          "objetos": 0,
          "paredes": 0,
          "passado": 3,
          "pinos": 0,
          "selecao": 0,
        },
        {
          "desenhos": 0,
          "fichas": 0,
          "futuro": 1,
          "nome": "desfazer",
          "objetos": 0,
          "paredes": 1,
          "passado": 2,
          "pinos": 0,
          "selecao": 0,
        },
        {
          "fichas": [
            {
              "characterId": null,
              "id": "t1",
              "image": null,
              "name": "Ana",
              "size": 1,
              "x": 96,
              "y": 32,
            },
          ],
          "nome": "ficha",
        },
        {
          "desenhos": 0,
          "fichas": 1,
          "futuro": 0,
          "nome": "objeto",
          "objetos": 1,
          "paredes": 1,
          "passado": 5,
          "pinos": 0,
          "selecao": 0,
        },
        {
          "nome": "grade",
          "showGrid": false,
        },
        {
          "nome": "piso",
          "pisoAtivo": 1,
          "selecao": 0,
        },
        {
          "desenhos": 0,
          "fichas": 1,
          "futuro": 0,
          "nome": "pino",
          "objetos": 1,
          "paredes": 1,
          "passado": 7,
          "pinos": 1,
          "selecao": 0,
        },
        {
          "externa": true,
          "nome": "cena",
        },
        {
          "nome": "terreno sem textura não gasta passo",
          "passosNovos": 0,
        },
        {
          "cores": [
            "#ff0000",
          ],
          "nome": "desenho",
        },
        {
          "nome": "avisos",
          "textos": [],
        },
      ]
    `)
  })
})
