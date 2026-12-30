/**
 * O QUE VOA (29/12/2026): pousado, o dirigível é um veículo do chão e tudo o segura; no ar, só a borda. Ele pousa onde o casco cabe, sobe-se pela
 * escada ou pela torre, e quem sai no alto cai.
 */
import { describe, expect, it } from 'vitest'
import { entradaDaFicha } from '../../lib/caminhamento/daFicha'
import { planejarCaminhada } from '../../lib/cliqueParaAndar'
import { createEmptyMap, setTokenPosition } from '../../lib/mapFactory'
import { validateTokenMove } from '../../lib/moveValidation'
import { boardVehicle } from '../../lib/vehicle'
import { descerDoVeiculo } from '../../lib/veiculo/descerDoVeiculo'
import type { MapData, Prop, RegionPoint, Token } from '../../types/map'
import { celula as celulaDe, gravarMancha } from '../relevo/celulas'
import { CARA_PADRAO } from '../relevo/medidas'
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

/** Uma faixa de chão erguida 6, de cima a baixo do campo, entre estas duas colunas. */
function morroEntre(x0: number, x1: number): Partial<MapData> {
  const celulas = gravarMancha(Array.from({ length: 40 }, (_, j) => Array.from({ length: (x1 - x0) * 2 }, (_v, i) => celulaDe(x0 * 2 + i, j))).flat())
  return celulas === null ? {} : { alturas: [{ grade: G, proximo: 2, cara: CARA_PADRAO, formas: [{ id: 'r1', tipo: 'pincel', sobe: 6, celulas }] }] }
}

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

const fichaDe = (m: MapData, id: string): Token => m.tokens.find((t) => t.id === id) ?? ficha('ninguém', 0, 0)
/** A Ana a bordo, no alto. */
function noAlto(map: MapData): MapData {
  const subiu = boardVehicle(map, 'v', 'ana')
  if (!subiu.ok) throw new Error('não embarcou')
  return comNivel(subiu.map, 'v', 'alto')
}

const NO_CAMINHO: Record<string, Partial<MapData>> = {
  parede: { walls: [{ id: 'w', x1: 18 * G, y1: 0, x2: 18 * G, y2: 20 * G, blocksMove: true, blocksLight: true, door: null }] },
  água: { aguas: [{ id: 'rio', tipo: 'lago', reto: true, barra: true, cor: '#2f7f8f', pontos: caixa(15, 0, 22, 20) }] },
  abismo: { abismos: [{ id: 'a', pontos: caixa(15, 0, 22, 20) }] },
  relevo: morroEntre(16, 24),
  objeto: { props: [objeto('carroca', 'carroca', 18, 10, 2, 3)] },
}

describe('o veículo que voa', () => {
  it.each(Object.entries(NO_CAMINHO))('%s: segura pousado, e não segura baixo nem alto', (_nome, extra) => {
    const map = campo(extra)
    expect(atravessar(map, 'pousado')).not.toBeNull()
    expect(atravessar(map, 'baixo')).toBeNull()
    expect(atravessar(map, 'alto')).toBeNull()
    expect(atravessar(map, 'alto', 39), 'a borda do mapa segura sempre').toBe('outside_map')
  })

  it('pousa no campo, e não em cima de parede, água, telhado nem de alguém, nem onde não há Chão', () => {
    const telhado: Partial<MapData> = { regions: [{ id: 'casa', points: caixa(4, 8, 9, 12), tag: '', fillColor: '#888888', fillPattern: 'solid', data: {}, room: { shape: 'rect', name: 'Casa', roof: true } }] }
    const aqui = (extra: Partial<MapData>): string | null => {
      const map = comNivel(campo(extra), 'v', 'baixo')
      return porQueNaoPousa(map, veiculo(map))
    }
    expect(aqui({})).toBeNull()
    expect(aqui({ walls: [{ id: 'w', x1: 6 * G, y1: 0, x2: 6 * G, y2: 20 * G, blocksMove: true, blocksLight: true, door: null }] })).toBe('parede')
    expect(aqui({ aguas: [{ id: 'rio', tipo: 'lago', reto: true, barra: true, cor: '#2f7f8f', pontos: caixa(3, 6, 10, 14) }] })).toBe('agua')
    expect(aqui(telhado)).toBe('telhado')
    expect(aqui(morroEntre(6, 14)), 'metade no alto e metade embaixo').toBe('parede')
    expect(aqui(morroEntre(0, 14)), 'inteiro em cima do morro').toBeNull()
    expect(aqui({ tokens: [ficha('gato', 7, 10)] })).toBe('ficha')
    const chaoEm = (cx: number): Partial<MapData> => ({ offFloor: 'blocked', floor: [{ id: 'chao', shape: { kind: 'rect', cx: cx * G, cy: 10 * G, w: 12 * G, h: 12 * G }, op: 'add', modifiers: {} }] })
    expect(aqui(chaoEm(6))).toBeNull()
    expect(aqui(chaoEm(20)), 'fora do Chão da cena').toBe('foraDoChao')
    // Quem desce fora do Chão vai para a beira dele.
    const beira = noAlto(campo({ ...chaoEm(14), tokens: [ficha('ana', 6, 13)] }))
    expect(fichaDe(descerDoVeiculo(beira, 'v', 'ana'), 'ana').x).toBeGreaterThan(8 * G)
  })

  it('sobe-se pela escada com ele baixo ou pela torre em qualquer altura; sair no alto, sem torre, é cair', () => {
    const map = campo({ tokens: [ficha('ana', 6, 13), ficha('bia', 14, 10)] })
    const [baixo, alto] = [comNivel(map, 'v', 'baixo'), comNivel(map, 'v', 'alto')]
    expect(porOndeEmbarca(baixo, veiculo(baixo), fichaDe(baixo, 'ana'))).toBe('escada')
    expect(porOndeEmbarca(baixo, veiculo(baixo), fichaDe(baixo, 'bia')), 'longe da escada').toBeNull()
    expect(porOndeEmbarca(alto, veiculo(alto), fichaDe(alto, 'ana'))).toBeNull()
    const naTorre: MapData = { ...alto, props: [objeto('torre', 'torreDeAtracar', 12, 10, 3, 3)] }
    expect(porOndeEmbarca(naTorre, veiculo(naTorre), fichaDe(naTorre, 'bia'))).toBe('torre')

    const la = noAlto(baixo)
    expect([...fichasNoAr(la)].sort()).toEqual(['ana', 'v'])
    expect(porOndeDesce(la, veiculo(la))).toBeNull()
    expect(fichaDe(descerDoVeiculo(la, 'v', 'ana'), 'ana').conditions).toEqual(['caido'])
    expect(fichaDe(descerDoVeiculo(comNivel(la, 'v', 'baixo'), 'v', 'ana'), 'ana').conditions, 'pela escada ela não cai').toBeUndefined()
  })

  it('quem vai nele voa por inteiro: a ferida que ela leva passa a parede, o clique e o personagem do mestre não contam o chão, e na queda as duas caem', () => {
    const ferida: Token = { ...ficha('ferida', 6, 13), levadoPor: 'ana' }
    const la = noAlto(campo({ ...NO_CAMINHO['parede'], tokens: [ficha('ana', 5, 13), ferida, ficha('gato', 4, 16)] }))
    const longe = setTokenPosition(la, 'v', 30 * G, 10 * G)
    expect(fichaDe(longe, 'ferida').x, 'a parede do chão não a deixa para trás').toBe(30 * G)
    const tudo = { explored: undefined, vision: [caixa(0, 0, 40, 20)], concealed: [] }
    expect(planejarCaminhada(la, fichaDe(la, 'ana'), { x: 30 * G, y: 10 * G }, tudo)).toMatchObject({ tipo: 'andar', trechos: [{ x: 30 * G, y: 10 * G }] })
    expect(entradaDaFicha(la, 'v'), 'ele em patrulha').toMatchObject({ mapa: { walls: [] }, fichas: [] })
    expect(entradaDaFicha(la, 'gato')?.fichas, 'embaixo dele não se desvia').toEqual([])
    const caiu = descerDoVeiculo(longe, 'v', 'ana')
    expect(fichaDe(caiu, 'ferida').conditions).toEqual(['caido'])
    const [ana, dela] = [fichaDe(caiu, 'ana'), fichaDe(caiu, 'ferida')]
    expect(Math.hypot(ana.x - dela.x, ana.y - dela.y) / G, 'caem juntas').toBeLessThan(2)
  })

  it('pousado, o casco barra quem anda a pé, e de cima dele se sai; no ar, ninguém o sente', () => {
    const map = campo({ tokens: [ficha('ana', 6, 14)] })
    const andar = (m: MapData, y: number) => validateTokenMove(m, { playerId: 'p', tokenId: 'ana', x: 6 * G, y: y * G }, { p: ['ana'] })
    expect(andar(map, 6)).toEqual({ ok: false, reason: 'objeto' })
    expect(andar(comNivel(map, 'v', 'baixo'), 6)).toMatchObject({ ok: true })
    const emCima: MapData = { ...map, tokens: map.tokens.map((t) => (t.id === 'ana' ? { ...t, y: 10 * G } : t)) }
    expect(andar(emCima, 6), 'nunca prende').toMatchObject({ ok: true })
  })
})
