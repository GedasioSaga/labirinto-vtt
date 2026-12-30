import { Graphics } from 'pixi.js'
import { beforeEach, describe, expect, it } from 'vitest'
import { filterMapForPlayer } from '../lib/fogFilter'
import { createEmptyMap } from '../lib/mapFactory'
import { deserializeMap, serializeMap } from '../lib/mapFile'
import { objetoViraVeiculo } from '../regras/veiculo/conversao'
import { ondeBoia } from '../regras/veiculo/naAgua'
import { useFerramentaDaAgua } from '../stores/ferramentaDaAgua'
import { useMapStore } from '../stores/mapStore'
import type { Agua, MapData, RegionPoint, Token } from '../types/map'
import { criarGestoDaAgua, type GestoDaAgua } from './aguaNoEditor'

/**
 * AREIA NO MAR (28/12/2026, dono: "to tentando por areia mas não ta indo"): o pincel de areia pintado no meio do mar fica, no
 * mar desenhado e no mar do fundo da cena. Pelo gesto de verdade da ferramenta Água, num mapa de 20 x 20 casas de 40 px.
 */
const G = 40
const casa = (x: number, y: number): RegionPoint => ({ x: x * G, y: y * G })
const MAR: Agua = { id: 'mar', tipo: 'mar', reto: true, barra: true, cor: '#2f6f9f', pontos: [casa(2, 2), casa(18, 2), casa(18, 18), casa(2, 18)] }
let gesto: GestoDaAgua

const map = (): MapData => useMapStore.getState().map
const oMar = (): Agua => {
  const a = map().aguas?.[0]
  if (a === undefined) throw new Error('sem mar')
  return a
}

function pintar(caminho: readonly (readonly [number, number])[], alt = false): void {
  const pontos = caminho.map(([x, y]) => casa(x, y))
  gesto.comecar(pontos[0], alt)
  for (const p of pontos.slice(1)) gesto.mover(p)
  gesto.soltar(pontos[pontos.length - 1])
}

/** O bote em (x, y) cabe na água de agora? */
function boteBoia(x: number, y: number): boolean {
  const bote = { id: 'bote', src: '', x: x * G, y: y * G, width: 2 * G, height: G, linkedMapPath: null, mobilia: 'bote' as const }
  const m = objetoViraVeiculo({ ...map(), props: [bote] }, 'bote', 'v')
  const v = m.tokens.find((t) => t.id === 'v')
  if (v === undefined) throw new Error('sem bote')
  return ondeBoia(m, v)?.({ x: x * G, y: y * G }) === true
}

beforeEach(() => {
  useMapStore.getState().loadMap({ ...createEmptyMap('m', 'M', 20, 20, G), aguas: [MAR] })
  useMapStore.setState({ activeTool: 'agua', camera: { x: 0, y: 0, scale: 1 } })
  useFerramentaDaAgua.setState({ tipo: 'mar', forma: 'mao', escolhida: 'mar', pincel: 'areia', modoDaAreia: 'por', areiaNoFundo: false, tamanho: 3 })
  gesto = criarGestoDaAgua({ rascunho: new Graphics(), avisar: () => undefined })
})

describe('areia pintada no mar', () => {
  it('fica no meio do mar desenhado: um traço é um Ctrl+Z, o bote não entra, o arquivo guarda, e tirar apaga', () => {
    expect(boteBoia(10, 10)).toBe(true)
    pintar([[9, 10], [11, 10]])
    expect(oMar().bancos).toHaveLength(1)
    expect(boteBoia(10, 10)).toBe(false)
    expect(boteBoia(10, 15)).toBe(true)
    // Um traço por cima do outro é uma ilha só, e cada um é um passo do desfazer.
    pintar([[10, 9], [10, 12]])
    expect(oMar().bancos).toHaveLength(1)
    useMapStore.getState().undo()
    useMapStore.getState().undo()
    expect(oMar().bancos).toBeUndefined()
    useMapStore.getState().redo()
    // Vai e volta do arquivo, no formato novo: o app de antes abre só para leitura em vez de perder a ilha.
    const texto = serializeMap(map())
    expect(JSON.parse(texto)).toMatchObject({ versaoDoFormato: 22 })
    expect(deserializeMap(texto).aguas?.[0].bancos).toEqual(oMar().bancos)
    // Tirar no meio parte a ilha em duas; por cima do resto, ela some.
    useFerramentaDaAgua.setState({ modoDaAreia: 'tirar', tamanho: 1 })
    pintar([[10, 7], [10, 13]])
    expect(oMar().bancos).toHaveLength(2)
    useFerramentaDaAgua.setState({ tamanho: 8 })
    pintar([[8, 10], [12, 10]])
    expect(oMar().bancos).toBeUndefined()
    expect(oMar().areia).toBeUndefined()
  })

  it('fica também no mar do fundo da cena, e a jogadora recebe só a areia que ela conhece', () => {
    const ana: Token = { id: 'ana', characterId: null, name: 'Ana', x: 5 * G, y: 5 * G, size: 1, image: null, playerCharacter: true }
    useMapStore.getState().loadMap({ ...createEmptyMap('m', 'M', 20, 20, G), ladoDeFora: { paisagem: 'marAberto', altura: 'rente' }, tokens: [ana] })
    useFerramentaDaAgua.getState().setAreiaNoFundo(true)
    pintar([[4, 5], [16, 5]])
    expect(map().ladoDeFora?.areia).toHaveLength(1)
    expect(deserializeMap(serializeMap(map())).ladoDeFora?.areia).toEqual(map().ladoDeFora?.areia)
    // Ela enxerga 3 casas: a ilha chega cortada, e nada diz até onde ela vai.
    const dela = filterMapForPlayer(map(), 'p1', { p1: ['ana'] }, 3 * G)
    const areia = dela.map.areiaDoFundo?.recorte?.areia
    expect(areia?.celulas?.length ?? 0).toBeGreaterThan(5)
    const pacote = JSON.stringify([dela.map.areiaDoFundo, dela.map.ladoDeFora])
    expect(Math.max(...(areia?.celulas ?? []).map((c) => Number(c.split(',')[0])))).toBeLessThan(10)
    expect(pacote).not.toMatch(/"(1[1-9]|2\d),\d+"/)
    expect(dela.map.ladoDeFora?.areia).toBeUndefined()
    useMapStore.getState().undo()
    expect(map().ladoDeFora?.areia).toBeUndefined()
  })
})
