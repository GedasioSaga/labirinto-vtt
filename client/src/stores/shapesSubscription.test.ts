import { describe, expect, it, vi, beforeEach } from 'vitest'
import { useMapStore } from './mapStore'
import { subscribeToShapesRedraw } from './shapesSubscription'
import { novaPecaDoCassino } from '../lib/desafios'
import { criarMovel } from '../lib/doMobilia/catalogo'
import * as mapFactory from '../lib/mapFactory'
import type { Wall, Light, Region, Token, Trilho } from '../types/map'

const wall: Wall = { id: 'w1', x1: 0, y1: 0, x2: 64, y2: 0, blocksLight: true, blocksMove: true, door: null }
const light: Light = { id: 'l1', x: 0, y: 0, radius: 64, color: '#ffffff', intensity: 1 }
const region: Region = { id: 'r1', points: [{ x: 0, y: 0 }, { x: 10, y: 0 }, { x: 10, y: 10 }], tag: 'terreno', fillColor: '#3a7ad0', fillPattern: 'solid', data: {} }
const token: Token = { id: 't1', characterId: null, name: 'Herói', x: 0, y: 0, size: 1, image: null }

describe('subscribeToShapesRedraw', () => {
  beforeEach(() => {
    useMapStore.setState({
      map: mapFactory.createEmptyMap('map_test', 'Teste', 10, 10, 64),
      camera: { x: 0, y: 0, scale: 1 },
    })
  })

  it('não dispara quando addToken/setCamera/setShowGrid mudam algo não relacionado a shapes', () => {
    const onChange = vi.fn()
    const unsubscribe = subscribeToShapesRedraw(onChange)

    useMapStore.getState().addToken(token)
    useMapStore.getState().setCamera({ x: 10, y: 0, scale: 1 })
    useMapStore.getState().setShowGrid(false)

    expect(onChange).not.toHaveBeenCalled()
    unsubscribe()
  })

  it('dispara quando addWall muda as paredes', () => {
    const onChange = vi.fn()
    const unsubscribe = subscribeToShapesRedraw(onChange)

    useMapStore.getState().addWall(wall)

    expect(onChange).toHaveBeenCalledTimes(1)
    unsubscribe()
  })

  it('dispara quando addLight muda as luzes', () => {
    const onChange = vi.fn()
    const unsubscribe = subscribeToShapesRedraw(onChange)

    useMapStore.getState().addLight(light)

    expect(onChange).toHaveBeenCalledTimes(1)
    unsubscribe()
  })

  it('dispara quando addRegion muda as regiões', () => {
    const onChange = vi.fn()
    const unsubscribe = subscribeToShapesRedraw(onChange)

    useMapStore.getState().addRegion(region)

    expect(onChange).toHaveBeenCalledTimes(1)
    unsubscribe()
  })

  it('dispara quando addDrawing muda os desenhos', () => {
    const onChange = vi.fn()
    const unsubscribe = subscribeToShapesRedraw(onChange)

    useMapStore.getState().addDrawing({ id: 'd1', kind: 'line', x1: 0, y1: 0, x2: 10, y2: 0, color: '#fff', width: 4 })

    expect(onChange).toHaveBeenCalledTimes(1)
    unsubscribe()
  })

  it('dispara quando a seleção muda (destaque visual de parede/luz/região selecionada)', () => {
    const onChange = vi.fn()
    const unsubscribe = subscribeToShapesRedraw(onChange)

    useMapStore.getState().setSelection([{ kind: 'wall', id: 'w1' }])

    expect(onChange).toHaveBeenCalledTimes(1)

    // O trilho escolhido só tem a moldura do grupo: mudou a linha, ela acompanha. Sem escolha, desenhar trilho não custa nada aqui.
    const linha = (y: number): Trilho[] => [{ id: 'linha', pontos: [{ x: 0, y }, { x: 320, y }], tipo: 'mina', bitola: 0.6 }]
    const comLinha = (y: number) => useMapStore.setState((state) => ({ map: { ...state.map, trilhos: linha(y) } }))
    useMapStore.getState().setSelection([{ kind: 'trilho', id: 'linha' }])
    comLinha(64)
    expect(onChange).toHaveBeenCalledTimes(3)
    useMapStore.getState().setSelection([])
    comLinha(128)
    expect(onChange).toHaveBeenCalledTimes(4)
    unsubscribe()
  })

  // RELEVO: a chave "Relevo" e o "Tipo de mapa" do "Configurar cena" ligam e
  // desligam o relevo sem mexer em nenhuma forma. Sem disparar aqui, o editor
  // seguia mostrando (ou sem mostrar) o relevo até o próximo zoom ou edição.
  it('dispara quando a chave Relevo muda', () => {
    useMapStore.getState().setTipoDeMapa('continente')
    const onChange = vi.fn()
    const unsubscribe = subscribeToShapesRedraw(onChange)

    useMapStore.getState().setRelevo(false)
    expect(onChange).toHaveBeenCalledTimes(1)
    useMapStore.getState().setRelevo(true)
    expect(onChange).toHaveBeenCalledTimes(2)
    // A vista dos móveis também não mexe em forma: sem ela aqui, o selo do jogo ficava na altura de antes, por cima da peça que subiu.
    useMapStore.getState().definirVistaDosMoveis('tres-quartos')
    expect(onChange).toHaveBeenCalledTimes(3)
    unsubscribe()
  })

  it('dispara quando a chave Nomes dos lugares muda', () => {
    useMapStore.getState().setTipoDeMapa('continente')
    const onChange = vi.fn()
    const unsubscribe = subscribeToShapesRedraw(onChange)

    useMapStore.getState().setNomesDosLugares(false)
    expect(onChange).toHaveBeenCalledTimes(1)
    useMapStore.getState().setNomesDosLugares(true)
    expect(onChange).toHaveBeenCalledTimes(2)
    unsubscribe()
  })

  it('a chave Nomes dos lugares entra no desfazer, e o mesmo valor não vira passo vazio', () => {
    useMapStore.getState().setTipoDeMapa('continente')
    useMapStore.getState().setNomesDosLugares(true)
    expect('nomesDosLugares' in useMapStore.getState().map).toBe(false)
    useMapStore.getState().setNomesDosLugares(false)
    expect(useMapStore.getState().map.nomesDosLugares).toBe(false)
    useMapStore.getState().undo()
    expect('nomesDosLugares' in useMapStore.getState().map).toBe(false)
    expect(useMapStore.getState().map.continente).toBe(true)
  })

  it('dispara quando a chave Nuvens muda; ela entra no desfazer, e o mesmo valor não vira passo vazio', () => {
    useMapStore.getState().setTipoDeMapa('continente')
    const onChange = vi.fn()
    const unsubscribe = subscribeToShapesRedraw(onChange)

    // Ligada já é o padrão do Continente: nada muda, nada dispara, nada no desfazer.
    const passos = useMapStore.getState().past.length
    useMapStore.getState().setNuvens(true)
    expect(onChange).not.toHaveBeenCalled()
    expect(useMapStore.getState().past.length).toBe(passos)
    expect('nuvens' in useMapStore.getState().map).toBe(false)

    useMapStore.getState().setNuvens(false)
    expect(onChange).toHaveBeenCalledTimes(1)
    expect(useMapStore.getState().map.nuvens).toBe(false)
    useMapStore.getState().undo()
    expect('nuvens' in useMapStore.getState().map).toBe(false)
    expect(useMapStore.getState().map.continente).toBe(true)
    expect(onChange).toHaveBeenCalledTimes(2)
    unsubscribe()
  })

  it('dispara quando o Tipo de mapa muda (Continente liga o relevo por padrão)', () => {
    const onChange = vi.fn()
    const unsubscribe = subscribeToShapesRedraw(onChange)

    useMapStore.getState().setTipoDeMapa('continente')

    expect(onChange).toHaveBeenCalledTimes(1)
    unsubscribe()
  })

  it('dispara quando o perigo da sala e a cor dele mudam (14/12: no mestre, só apareciam no próximo zoom)', () => {
    useMapStore.getState().addRegion({ ...region, room: { shape: 'rect', name: 'Caldeira' } })
    const onChange = vi.fn()
    const unsubscribe = subscribeToShapesRedraw(onChange)

    useMapStore.getState().setRoomHazard(region.id, 'fumaca')
    expect(onChange).toHaveBeenCalledTimes(1)
    useMapStore.getState().setRoomHazardColor(region.id, '#8a4fc4')
    expect(onChange).toHaveBeenCalledTimes(2)
    unsubscribe()
  })

  it('o selo do jogo e o do baú seguem o objeto: dispara no arrasto, ao pôr só ele em 3/4 e ao trocar o estilo; o móvel sem selo não dispara', () => {
    const [cofre, bau, mesa] = [
      criarMovel('cofre', { x: 320, y: 320 }, 64, 'cofre'),
      { ...criarMovel('bau', { x: 128, y: 320 }, 64, 'bau'), conteudo: { itens: [], moedas: 5, armadilha: null } },
      criarMovel('mesa', { x: 512, y: 128 }, 64, 'mesa'),
    ]
    useMapStore.setState((state) => ({ map: { ...state.map, props: [cofre, bau, mesa], desafios: [novaPecaDoCassino('jogo', 'cofre', 'keno')] } }))
    const onChange = vi.fn()
    const unsubscribe = subscribeToShapesRedraw(onChange)
    const { movePropLive, definirTresQuartosDosMoveis, definirEstiloVisual } = useMapStore.getState()

    movePropLive('mesa', 512, 140)
    definirTresQuartosDosMoveis(['mesa'], true)
    expect(onChange, 'a camada das formas não é a do móvel').not.toHaveBeenCalled()
    movePropLive('cofre', 320, 340)
    expect(onChange).toHaveBeenCalledTimes(1)
    movePropLive('bau', 128, 340)
    expect(onChange).toHaveBeenCalledTimes(2)
    definirTresQuartosDosMoveis(['cofre'], true)
    expect(onChange).toHaveBeenCalledTimes(3)
    // No Simples ninguém sobe: o selo volta para junto do desenho visto de cima.
    definirEstiloVisual('simples')
    expect(onChange).toHaveBeenCalledTimes(4)
    unsubscribe()
  })
})
