/**
 * O QUE MORA NA SALA NA CÓPIA (22/12/2026, bug 11): o chão do balde, a gente de fundo, o gatilho, a esteira e a "Água
 * sobe" apontam para a sala pelo id. Recortar e colar é a MESMA sala em outro lugar: tudo volta com ela, e quem aponta
 * para ela de fora (a alavanca, o guarda, o fogo) continua apontando. Duplicar traz o que a sala é. Apagar não deixa nada órfão.
 */
import { beforeEach, describe, expect, it } from 'vitest'
import { useMapStore } from './mapStore'
import { buildRoomFromDraft } from '../lib/drawingFactory'
import { createEmptyMap } from '../lib/mapFactory'
import { selecaoDoLacoNoPiso } from '../lib/pisoEmEdicao'
import { EMPTY_SELECTION } from '../lib/selectionModel'
import type { MapData, Pin, Prop, Token } from '../types/map'

const s = () => useMapStore.getState()

const GUARDA: Token = { id: 'guarda', characterId: null, name: 'Guarda', x: 700, y: 700, size: 1, image: null, npc: true, vida: { sala: 'cripta' } }
const ALAVANCA: Pin = {
  id: 'alavanca',
  kind: 'alavanca',
  x: 650,
  y: 650,
  description: '',
  image: null,
  automacao: { quem: 'sozinho', soDePerto: true, deNovo: 'volta', travaS: 2, efeitos: [{ tipo: 'porta', valor: 'abrir', alvo: 'cripta-p1', ligado: true }, { tipo: 'esteira', valor: 'avancar', alvo: 'cripta', rodadas: 1, cadaS: 1, ligado: true }] },
}

/** A Cripta com tudo o que mora numa sala, e o chão do lado pintado com o pincel. */
function cena(): MapData {
  const { region, walls } = buildRoomFromDraft('cripta', ['cripta-p0', 'cripta-p1', 'cripta-p2', 'cripta-p3'], { x: 100, y: 100 }, { x: 300, y: 300 })
  return {
    ...createEmptyMap('map_cena', 'Cena', 30, 20, 50),
    regions: [{ ...region, room: { shape: 'rect', name: 'Cripta' } }],
    walls: walls.map((w) => (w.id === 'cripta-p1' ? { ...w, door: { open: false, locked: false, kind: 'normal' } } : w)),
    tokens: [GUARDA],
    pins: [ALAVANCA],
    texturas: [
      { id: 'capim', tipo: 'pincel', textura: 'grama', forca: 1, raio: 200, pontos: [{ x: 600, y: 400 }] },
      { id: 'pedra', tipo: 'balde', textura: 'pedra', forca: 1, alvo: { tipo: 'regiao', id: 'cripta' } },
    ],
    hazards: [{ id: 'fogo', kind: 'fogo', roomIds: ['cripta'] }],
  }
}

/** Quem mora na sala `id`, uma linha por coisa. */
function moradores(map: MapData, id: string): string[] {
  const passos = (map.texturas ?? []).filter((p) => (p.tipo === 'sala' ? p.regiao === id : p.tipo === 'balde' && p.alvo.tipo === 'regiao' && p.alvo.id === id))
  return [
    // O passo da sala limpa o que está embaixo: depois do balde, ele apagaria o chão pintado.
    ...(passos.at(-1)?.tipo === 'balde' ? ['chao de pedra'] : []),
    ...(map.gente ?? []).filter((g) => g.sala === id).map((g) => `gente ${g.quantidade}`),
    ...(map.gatilhos ?? []).filter((g) => g.regionId === id).map((g) => g.kind),
    ...(map.conveyors ?? []).filter((c) => c.roomId === id).map((c) => `esteira ${c.direction}`),
    ...(map.aguas ?? []).filter((a) => a.enchente?.sala === id).map((a) => `agua em ${a.pontos.map((p) => `${p.x},${p.y}`).join(' ')}`),
  ]
}

const contorno = (map: MapData, id: string): string => (map.regions.find((r) => r.id === id)?.points ?? []).map((p) => `${p.x},${p.y}`).join(' ')
const esperado = (map: MapData, id: string): string[] => ['chao de pedra', 'gente 24', 'armadilha', 'esteira norte', `agua em ${contorno(map, id)}`]
const nova = (): string => s().map.regions.find((r) => r.id !== 'cripta')?.id ?? 'nenhuma'

describe('o que mora na sala', () => {
  beforeEach(() => {
    useMapStore.setState({ map: cena(), past: [], future: [], selection: EMPTY_SELECTION, activeTool: 'select', clipboard: null, pisoAtivo: 0 })
    s().porEnchenteNaSala('cripta')
    s().porGenteNaSala('cripta', 'media')
    s().setRoomConveyor('cripta', { direction: 'norte', stepCells: 1 })
    s().setRegionTrigger('cripta', 'armadilha')
    expect(moradores(s().map, 'cripta')).toEqual(esperado(s().map, 'cripta'))
    s().setSelection([{ kind: 'region', id: 'cripta' }])
  })

  it('volta com a sala no Ctrl+X e Ctrl+V, e quem apontava para ela aponta para a colada', () => {
    expect(s().cutSelected()).toBe(true)
    expect(moradores(s().map, 'cripta'), 'a sala saiu, e nada dela ficou').toEqual([])
    expect(s().map.aguas ?? []).toEqual([])
    expect(s().pasteClipboardAt({ x: 700, y: 400 })).toBe(true)

    const { map } = s()
    expect(contorno(map, nova())).toBe('600,300 800,300 800,500 600,500')
    expect(moradores(map, nova())).toEqual(esperado(map, nova()))
    expect(map.tokens[0]?.vida?.sala).toBe(nova())
    expect(map.hazards).toEqual([{ id: 'fogo', kind: 'fogo', roomIds: [nova()] }])
    const porta = map.walls.find((w) => w.door !== null)
    expect(map.pins[0]?.automacao?.efeitos.map((e) => e.alvo)).toEqual([porta?.id, nova()])
  })

  it('vem na cópia do Ctrl+D e do Alt+arrastar, e a original fica com o dela', () => {
    const inteira = s().map
    s().duplicateSelected()
    expect(moradores(s().map, nova())).toEqual(esperado(s().map, nova()))
    expect(moradores(s().map, 'cripta')).toEqual(esperado(s().map, 'cripta'))
    // O guarda e a alavanca são da original: a cópia não os leva.
    expect([s().map.tokens[0]?.vida?.sala, s().map.pins[0]?.automacao]).toEqual(['cripta', ALAVANCA.automacao])

    const original = inteira.regions[0]
    if (original === undefined) throw new Error('a sala sumiu')
    s().loadMap(inteira)
    s().insertClonedEntityLive({ kind: 'region', entity: { ...original, id: 'copia' } }, 'cripta')
    s().moveRegionLive('copia', 400, 0)
    expect(moradores(s().map, 'copia')).toEqual(esperado(s().map, 'copia'))
    expect(moradores(s().map, 'cripta')).toEqual(esperado(s().map, 'cripta'))

    // No 1º piso, o passo que limpa o chão embaixo da cópia nasce no piso dela.
    const noPrimeiro = <T extends object>(lista: T[]): T[] => lista.map((item) => ({ ...item, piso: 1 }))
    s().loadMap({ ...inteira, regions: noPrimeiro(inteira.regions), walls: noPrimeiro(inteira.walls), texturas: noPrimeiro(inteira.texturas ?? []) })
    s().insertClonedEntityLive({ kind: 'region', entity: { ...original, id: 'copia', piso: 1 } }, 'cripta')
    expect((s().map.texturas ?? []).map((passo) => [passo.tipo, passo.piso])).toEqual([['pincel', 1], ['balde', 1], ['sala', 1], ['balde', 1]])
  })

  it('pega pelo laço, que leva o lago junto na seleção: a sala nova tem um lago só, e o grupo vem inteiro', () => {
    const inteira = s().map
    const noLaco = selecaoDoLacoNoPiso(inteira, 0, { x1: 50, y1: 50, x2: 350, y2: 350 })
    expect(noLaco.map((item) => item.kind)).toContain('agua')
    s().setSelection(noLaco)
    s().groupSelected()
    s().duplicateSelected()
    expect(s().map.aguas).toHaveLength(2)
    expect(moradores(s().map, 'cripta')).toEqual(esperado(s().map, 'cripta'))
    expect(moradores(s().map, nova())).toEqual(esperado(s().map, nova()))
    expect(s().map.grupos?.map((grupo) => grupo.members.length)).toEqual([noLaco.length, noLaco.length])

    s().loadMap(inteira)
    s().setSelection(noLaco)
    expect(s().cutSelected()).toBe(true)
    expect(s().pasteClipboardAt({ x: 700, y: 400 })).toBe(true)
    expect(s().map.aguas).toHaveLength(1)
    expect(moradores(s().map, nova())).toEqual(esperado(s().map, nova()))
  })

  it('o estado da sala (saqueada) volta no Ctrl+X e Ctrl+V, com as peças que ele tirou; a cópia do Ctrl+D nasce arrumada', () => {
    const peca = (id: string, x: number): Prop => ({ id, src: '', x, y: 200, width: 50, height: 50, linkedMapPath: null, mobilia: 'mesa' })
    const inteira = s().map
    const comEstado: MapData = {
      ...inteira,
      props: [{ ...peca('mesa', 160), rotation: 40 }, peca('caco', 240)],
      regions: inteira.regions.map((r) => ({
        ...r,
        estadoDoInterior: { estado: 'saqueada', forca: 60, vez: 1, mexidas: [peca('mesa', 150)], tiradas: [peca('cofre', 200)], postas: [{ kind: 'prop', id: 'caco' }] },
      })),
    }
    s().loadMap(comEstado)
    s().setSelection([{ kind: 'region', id: 'cripta' }, { kind: 'prop', id: 'mesa' }, { kind: 'prop', id: 'caco' }])
    s().duplicateSelected()
    expect(s().map.regions.map((r) => r.estadoDoInterior?.estado), 'só a original está saqueada').toEqual(['saqueada', undefined])

    s().loadMap(comEstado)
    s().setSelection([{ kind: 'region', id: 'cripta' }, { kind: 'prop', id: 'mesa' }, { kind: 'prop', id: 'caco' }])
    expect(s().cutSelected()).toBe(true)
    expect(s().pasteClipboardAt({ x: 700, y: 400 })).toBe(true)
    const { map } = s()
    const [mesa, caco] = map.props
    // A sala andou 500 x 200: o que ela lembra anda junto, e as peças que vieram têm id novo.
    expect(contorno(map, nova())).toBe('600,300 800,300 800,500 600,500')
    expect(map.regions[0]?.estadoDoInterior).toEqual({
      estado: 'saqueada', forca: 60, vez: 1,
      mexidas: [{ ...peca('mesa', 650), id: mesa?.id, y: 400 }],
      tiradas: [{ ...peca('cofre', 700), y: 400 }],
      postas: [{ kind: 'prop', id: caco?.id }],
    })
  })
})
