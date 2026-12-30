/**
 * O QUE VOA (29/12/2026): pousado, o dirigível é um veículo do chão e tudo o segura; no ar, só a borda. Ele pousa onde o casco cabe, sobe-se pela
 * escada ou pela torre, e quem sai no alto cai.
 */
import { describe, expect, it } from 'vitest'
import { createEmptyMap } from '../../lib/mapFactory'
import { boardVehicle } from '../../lib/vehicle'
import { descerDoVeiculo } from '../../lib/veiculo/descerDoVeiculo'
import type { MapData, Prop, RegionPoint, Token } from '../../types/map'
import { objetoViraVeiculo } from './conversao'
import { temCorpo, type FichaComCorpo } from './corpo'
import { porOndeDesce, porOndeEmbarca } from './embarque'
import { estradaDoVeiculo, noTrechoInteiro } from './estrada'
import { comNivel, fichasNoAr, mapaDoPassoDoVeiculo, type NivelDoVoo } from './noAr'
import { porQueNaoPousa } from './pouso'

const G = 50
const caixa = (x0: number, y0: number, x1: number, y1: number): RegionPoint[] => [{ x: x0 * G, y: y0 * G }, { x: x1 * G, y: y0 * G }, { x: x1 * G, y: y1 * G }, { x: x0 * G, y: y1 * G }]
const objeto = (id: string, mobilia: Prop['mobilia'], x: number, y: number, w: number, h: number): Prop => ({ id, src: '', x: x * G, y: y * G, width: w * G, height: h * G, linkedMapPath: null, mobilia })
const ficha = (id: string, x: number, y: number): Token => ({ id, characterId: null, name: id, x: x * G, y: y * G, size: 1, image: null })

/** O dirigível pequeno em (6, 10), olhando para a direita, num campo de 40 por 20. */
function campo(extra: Partial<MapData> = {}): MapData {
  const base: MapData = { ...createEmptyMap('m', 'Campo', 40, 20, G), offFloor: 'free', ...extra }
  const comObjeto: MapData = { ...base, props: [objeto('d', 'dirigivelPequeno', 6, 10, 7, 3.5), ...base.props] }
  return objetoViraVeiculo(comObjeto, 'd', 'v')
}
const veiculo = (map: MapData): Token & FichaComCorpo => {
  const v = map.tokens.find((t) => t.id === 'v')
  if (v === undefined || !temCorpo(v)) throw new Error('o objeto não virou veículo')
  return v
}
/** O que o segura ao atravessar o campo em linha reta até a casa `x`. */
function atravessar(map: MapData, nivel: NivelDoVoo, x = 30): string | null {
  const v = veiculo(comNivel(map, 'v', nivel))
  const pose = { x: v.x, y: v.y, rotation: v.rotation ?? 0 }
  return noTrechoInteiro(estradaDoVeiculo(mapaDoPassoDoVeiculo(map, v), v), pose, { ...pose, x: x * G }, G)
}

const NO_CAMINHO: Record<string, Partial<MapData>> = {
  parede: { walls: [{ id: 'w', x1: 18 * G, y1: 0, x2: 18 * G, y2: 20 * G, blocksMove: true, blocksLight: true, door: null }] },
  água: { aguas: [{ id: 'rio', tipo: 'lago', reto: true, barra: true, cor: '#2f7f8f', pontos: caixa(15, 0, 22, 20) }] },
  abismo: { abismos: [{ id: 'a', pontos: caixa(15, 0, 22, 20) }] },
  objeto: { props: [objeto('estatua', 'armario', 18, 10, 2, 2)] },
}

describe('o veículo que voa', () => {
  it.each(Object.entries(NO_CAMINHO))('%s: segura pousado, e não segura baixo nem alto', (_nome, extra) => {
    const map = campo(extra)
    expect(atravessar(map, 'pousado')).not.toBeNull()
    expect(atravessar(map, 'baixo')).toBeNull()
    expect(atravessar(map, 'alto')).toBeNull()
    expect(atravessar(map, 'alto', 39), 'a borda do mapa segura sempre').toBe('outside_map')
  })

  it('pousa no campo, e não em cima de parede, água, telhado nem de alguém', () => {
    const telhado: Partial<MapData> = { regions: [{ id: 'casa', points: caixa(4, 8, 9, 12), tag: '', fillColor: '#888888', fillPattern: 'solid', data: {}, room: { shape: 'rect', name: 'Casa', roof: true } }] }
    const aqui = (extra: Partial<MapData>): string | null => {
      const map = comNivel(campo(extra), 'v', 'baixo')
      return porQueNaoPousa(map, veiculo(map))
    }
    expect(aqui({})).toBeNull()
    expect(aqui({ walls: [{ id: 'w', x1: 6 * G, y1: 0, x2: 6 * G, y2: 20 * G, blocksMove: true, blocksLight: true, door: null }] })).toBe('parede')
    expect(aqui({ aguas: [{ id: 'rio', tipo: 'lago', reto: true, barra: true, cor: '#2f7f8f', pontos: caixa(3, 6, 10, 14) }] })).toBe('agua')
    expect(aqui(telhado)).toBe('telhado')
    expect(aqui({ tokens: [ficha('gato', 7, 10)] })).toBe('ficha')
  })

  it('sobe-se pela escada com ele baixo ou pela torre em qualquer altura; sair no alto, sem torre, é cair', () => {
    const map = campo({ tokens: [ficha('ana', 6, 13), ficha('bia', 14, 10)] })
    const de = (m: MapData, id: string): Token => m.tokens.find((t) => t.id === id) ?? ficha('ninguém', 0, 0)
    const [baixo, alto] = [comNivel(map, 'v', 'baixo'), comNivel(map, 'v', 'alto')]
    expect(porOndeEmbarca(baixo, veiculo(baixo), de(baixo, 'ana'))).toBe('escada')
    expect(porOndeEmbarca(baixo, veiculo(baixo), de(baixo, 'bia')), 'longe da escada').toBeNull()
    expect(porOndeEmbarca(alto, veiculo(alto), de(alto, 'ana'))).toBeNull()
    const naTorre: MapData = { ...alto, props: [objeto('torre', 'torreDeAtracar', 12, 10, 3, 3)] }
    expect(porOndeEmbarca(naTorre, veiculo(naTorre), de(naTorre, 'bia'))).toBe('torre')

    const subiu = boardVehicle(baixo, 'v', 'ana')
    if (!subiu.ok) throw new Error('não embarcou')
    const la = comNivel(subiu.map, 'v', 'alto')
    expect([...fichasNoAr(la)].sort()).toEqual(['ana', 'v'])
    expect(porOndeDesce(la, veiculo(la))).toBeNull()
    expect(de(descerDoVeiculo(la, 'v', 'ana'), 'ana').conditions).toEqual(['caido'])
    expect(de(descerDoVeiculo(subiu.map, 'v', 'ana'), 'ana').conditions, 'pela escada ela não cai').toBeUndefined()
  })
})
