/**
 * O MATO POR ÁGUA no arquivo e nas cópias (24/12/2026): a escolha volta como foi gravada, a torta sai sozinha, só ela pede o
 * formato 9, e copiar, apagar um pedaço ou dar material não a perde.
 */
import { expect, it } from 'vitest'
import { cloneAgua } from '../entityClone'
import { eraseFromDrawing } from '../eraseGeometry'
import { createEmptyMap } from '../mapFactory'
import { deserializeMap, serializeMap } from '../mapFile'
import type { Agua, Drawing, FloorPiece, MapData } from '../../types/map'
import type { MatoDaBeira } from '../../types/mapa/bordas'

const G = 64
const ponto = (x: number, y: number) => ({ x: x * G, y: y * G })
const MATO: MatoDaBeira = { ligado: true, valor: 35, pedras: false, semente: 77 }
const LAGO: Agua = { id: 'lago', tipo: 'lago', cor: '#3f86a8', pontos: [ponto(2, 2), ponto(6, 2), ponto(5, 6)] }
const TRILHA: FloorPiece = { id: 'trilha', op: 'add', material: 'terra', borda: 0.4, soPintura: true, modifiers: {}, shape: { kind: 'corridor', points: [{ ...ponto(0, 8), width: G }, { ...ponto(12, 8), width: G }] } }
const CAMINHO: Extract<Drawing, { kind: 'path' }> = { id: 'caminho', kind: 'path', points: [ponto(0, 10), ponto(6, 10), ponto(12, 10)], color: '#8a6a45', width: G }

const mapa = (mudanca: Partial<MapData>): MapData => ({ ...createEmptyMap('m', 'Mato', 12, 12, G), bordas: { beira: { ligado: true, valor: 60 } }, aguas: [LAGO], floor: [TRILHA], drawings: [CAMINHO], ...mudanca })
const formatoGravado = (m: MapData): number => JSON.parse(serializeMap(m)).versaoDoFormato ?? 0

it('a escolha de cada beira vai e volta, a torta sai, e só ela pede o formato 9', () => {
  expect(formatoGravado(mapa({}))).toBe(8)
  expect(formatoGravado(mapa({ bordas: undefined }))).toBe(0)
  const casos: Record<string, Partial<MapData>> = {
    'da água': { aguas: [{ ...LAGO, mato: MATO }] },
    'da peça de chão': { floor: [{ ...TRILHA, mato: MATO }] },
    'do caminho': { drawings: [{ ...CAMINHO, mato: MATO }] },
    'das pintadas': { bordas: { beira: { ligado: true, valor: 60 }, pintada: MATO } },
  }
  for (const [nome, mudanca] of Object.entries(casos)) {
    const m = mapa(mudanca)
    expect(formatoGravado(m), nome).toBe(9)
    const volta = deserializeMap(serializeMap(m))
    expect({ aguas: volta.aguas, floor: volta.floor[0].mato, drawings: volta.drawings, bordas: volta.bordas }, nome).toEqual({ aguas: m.aguas, floor: m.floor[0].mato, drawings: m.drawings, bordas: m.bordas })
  }

  // Torto: a parte errada sai, o resto da água fica, e sem escolha nenhuma o arquivo é o de antes.
  const torto = { ...JSON.parse(serializeMap(mapa({}))), aguas: [{ ...LAGO, mato: { ligado: 'sim', valor: 3 } }], floor: [{ ...TRILHA, mato: 7 }], drawings: [{ ...CAMINHO, mato: { ligado: true, valor: 900, folhas: 0, semente: 'x' } }] }
  const lido = deserializeMap(JSON.stringify(torto))
  expect([lido.aguas, 'mato' in lido.floor[0], lido.drawings]).toEqual([[LAGO], false, [{ ...CAMINHO, mato: { ligado: true, valor: 100 } }]])

  // A cópia e os dois pedaços que a borracha deixa levam a escolha.
  expect(cloneAgua({ ...LAGO, mato: MATO }, { dx: G, dy: 0 }).mato).toEqual(MATO)
  const pedacos = eraseFromDrawing({ ...CAMINHO, mato: MATO }, ponto(6, 10), G / 2)
  expect(pedacos.map((d) => (d.kind === 'path' ? d.mato : null))).toEqual([MATO, MATO])
})
