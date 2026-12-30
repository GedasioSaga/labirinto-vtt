/**
 * A PINTURA POR CIMA DO CHÃO COM MATERIAL (29/12/2026), da ferramenta do mestre até o que cada tela mostra em cada ponto: a pincelada
 * nova aparece, o caminho posto depois a cobre, e no cavado da caverna vale o que se pôs lá depois de cavar. A plataforma no ar posta
 * depois abre a pintura até a faixa do Chão, onde estão a moldura e o piso de grade vazada dela.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { Texture } from 'pixi.js'
import { filterMapForPlayer } from '../lib/fogFilter'
import { FAIXAS_EDITOR } from '../lib/camadas/ordem'
import { pointInRing } from '../lib/floorContour'
import { createEmptyMap } from '../lib/mapFactory'
import { passosDeBaixo } from '../lib/pinturaDeCima'
import type { PlanoDasTexturas } from '../lib/planoDasTexturas'
import { createTexturasRenderer, type OpcoesDasTexturas } from '../pixi/drawTexturas'
import { criarPinturaDeCima } from '../pixi/pinturaDeCima'
import { criarTerrenoDoChao } from '../pixi/terrenoDoChao'
import { APARENCIA_PADRAO } from '../regras/caverna/aparencia'
import { cavar } from '../regras/caverna/gestos'
import { ALTO, DESCONHECIDA, SEM, celulaEm, ehAberta, lerBlocos } from '../regras/caverna/malha'
import { porNivel } from '../regras/caverna/niveis'
import { cenaDaCaverna, comOGesto } from '../regras/caverna/noMapa'
import { caminho, mapaDeCapim } from '../regras/cidade/cidadeGrande.testkit'
import { distanciaDoTrecho } from '../regras/fresta'
import { useMapStore } from '../stores/mapStore'
import type { FloorPiece, MapData, PlataformaNoAr, RegionPoint } from '../types/map'

const G = 50
const CAPIM = 'grama-calma'
const em = (x: number, y: number): RegionPoint => ({ x: x * G, y: y * G })

describe('a pintura por cima do Chão com material', () => {
  beforeEach(() => {
    vi.useFakeTimers()
  })
  afterEach(() => {
    vi.useRealTimers()
  })

  const store = () => useMapStore.getState()
  const pincelada = (textura: string, de: RegionPoint, ate: RegionPoint) => store().pintarTextura({ tipo: 'pincel', textura, forca: 1, raio: G, pontos: [de, ate] })

  /** A textura que este plano deixa à vista em `p`; `null` = nada. */
  function noPlano(plano: PlanoDasTexturas, p: RegionPoint): string | null {
    const cobre = new Set<number>()
    for (const { forma, camada, apagaDe } of plano.passos) {
      const dentro = forma.tipo === 'balde' ? pointInRing(p, forma.forma.contorno) : distanciaDoTrecho(p, forma.pontos[0], forma.pontos.at(-1) ?? forma.pontos[0]) < forma.raio
      if (!dentro) continue
      if (camada !== null) cobre.add(camada)
      else for (const i of apagaDe) cobre.delete(i)
    }
    return cobre.size === 0 ? null : plano.camadas[Math.max(...cobre)].textura
  }

  /** O que se vê em cada ponto, com as faixas na ordem do programa; 'caverna' = o piso cavado. */
  async function aVista(map: MapData, pontos: readonly RegionPoint[], quais: readonly { id: string }[] = FAIXAS_EDITOR): Promise<(string | null)[]> {
    const pintor = <T extends { atualizar: (e: never) => void }>(criar: (falsos: Pick<OpcoesDasTexturas, 'rasterizar' | 'ladrilho' | 'mascara'>) => T): { planos: PlanoDasTexturas[]; feito: T } => {
      const planos: PlanoDasTexturas[] = []
      const rasterizar = async (plano: PlanoDasTexturas) => {
        planos.push(plano)
        return plano.camadas.map(() => document.createElement('canvas'))
      }
      return { planos, feito: criar({ rasterizar, ladrilho: async () => new Texture(), mascara: () => new Texture() }) }
    }
    const comum = { cena: map.id, mapa: map, importadas: undefined, regioes: map.regions, desenhos: map.drawings }
    const [texturas, terreno, cima] = [pintor(createTexturasRenderer), pintor(criarTerrenoDoChao), pintor(criarPinturaDeCima)]
    texturas.feito.atualizar({ ...comum, passos: passosDeBaixo(map.texturas) })
    terreno.feito.atualizar({ cena: map.id, mapa: map, floor: map.floor, importadas: undefined })
    cima.feito.atualizar({ ...comum, passos: map.texturas, floor: map.floor })
    await vi.advanceTimersByTimeAsync(1000)
    const temNaCaverna = map.floor.some((f) => f.naCaverna === true) || (map.texturas ?? []).some((t) => 'naCaverna' in t)
    const [sobre, alta] = temNaCaverna && cima.planos.length === 1 ? [undefined, cima.planos[0]] : cima.planos
    const blocos = map.cavernas?.[0]?.blocos ?? map.cavernaVista
    const cavado = blocos === undefined ? null : lerBlocos(blocos, map.cavernas === undefined ? DESCONHECIDA : SEM)
    const faixas: Record<string, (p: RegionPoint) => string | null> = {
      texturas: (p) => (texturas.planos.length === 0 ? null : noPlano(texturas.planos[0], p)),
      terrenoDoChao: (p) => noPlano(terreno.planos[0], p),
      pinturaSobreOChao: (p) => (sobre === undefined ? null : noPlano(sobre, p)),
      cavernaChao: (p) => (cavado !== null && ehAberta(celulaEm(cavado, Math.floor(p.x / (G / 2)), Math.floor(p.y / (G / 2)))) ? 'caverna' : null),
      pinturaNaCaverna: (p) => (alta === undefined ? null : noPlano(alta, p)),
    }
    for (const { feito } of [texturas, terreno, cima]) feito.destruir()
    return pontos.map((p) => quais.reduce<string | null>((antes, { id }) => faixas[id]?.(p) ?? antes, null))
  }

  const daAna = (map: MapData, onde: RegionPoint): MapData => filterMapForPlayer({ ...map, tokens: [{ id: 'ana', characterId: null, name: 'ana', ...onde, size: 1, image: null }] }, 'ana', { ana: ['ana'] }, 100 * G).map

  it('aparece para o mestre e para ela; o caminho e a caverna de depois a cobrem, e o botão sobe a antiga com um Ctrl+Z', async () => {
    store().loadMap({ ...mapaDeCapim(40, G), offFloor: 'free', texturas: [{ id: 'antiga', tipo: 'pincel', textura: 'areia', forca: 1, raio: G, pontos: [em(5, 30), em(12, 30)] }] })
    expect(pincelada('floresta', em(5, 10), em(30, 10))).toBe('pintou')
    store().addFloorPiece(caminho('trilha', [[10, 5], [10, 15]], 2, G))
    pincelada('areia', em(5, 13), em(15, 13))
    const { map } = store()
    const cavada = comOGesto(map, 0, cavar(cenaDaCaverna(map, 0, { casca: 1, irregular: 0 }), [[20, 10], [30, 10]]), { grao: 1, aparencia: APARENCIA_PADRAO })
    // O salão tem um pedaço alto, de x = 25 em diante: a pincelada cai toda nele.
    store().loadMap(comOGesto(cavada, 0, porNivel(cenaDaCaverna(cavada, 0, { casca: 1, irregular: 0 }), [[28, 10], [32, 10]], 6, ALTO, false), { grao: 1, aparencia: APARENCIA_PADRAO }))
    pincelada('pedra', em(27, 10), em(29, 10))
    const [ONDE, SE_VE] = [[em(7, 10), em(10, 10), em(10, 13), em(22, 10), em(28, 10), em(8, 30), em(35, 35)], ['floresta', 'calcamento', 'areia', 'caverna', 'pedra', CAPIM, CAPIM]]
    expect(await aVista(store().map, ONDE)).toEqual(SE_VE)
    expect(await aVista(daAna(store().map, em(16, 12)), ONDE.slice(0, 3))).toEqual(SE_VE.slice(0, 3))
    expect(await aVista(daAna(store().map, em(28, 10)), [em(28, 10)])).toEqual(['pedra'])

    store().trazerAPinturaParaCima()
    expect((await aVista(store().map, ONDE)).slice(3)).toEqual(['caverna', 'pedra', 'areia', CAPIM])
    expect(store().past).toHaveLength(2)
    store().undo()
    expect(await aVista(store().map, ONDE)).toEqual(SE_VE)
  })

  it('a plataforma no ar e a passarela de grade postas depois abrem a pintura: nada por cima da moldura delas', async () => {
    store().loadMap({ ...createEmptyMap('ceu', 'Céu', 40, 40, G), offFloor: 'free' })
    const noAr = (id: string, x: number, material: string, flutua: PlataformaNoAr): FloorPiece => ({ id, op: 'add', modifiers: {}, shape: { kind: 'ellipse', cx: x * G, cy: 10 * G, rx: 3 * G, ry: 3 * G }, material, flutua })
    store().addFloorPiece(noAr('a', 8, 'ferro-rebitado-latao', { cara: 'ferro' }))
    pincelada('floresta', em(8, 10), em(30, 10))
    store().addFloorPiece(noAr('b', 16, 'ferro-rebitado-latao', { cara: 'ferro' }))
    store().addFloorPiece(noAr('grade', 24, 'grade-sobre-a-nuvem', { cara: 'passarela' }))
    const onde = [em(9, 10), em(16, 10), em(24, 10)]
    for (const map of [store().map, daAna(store().map, em(16, 10))]) {
      expect(await aVista(map, onde, [{ id: 'pinturaSobreOChao' }])).toEqual(['floresta', null, null])
      expect(await aVista(map, onde)).toEqual(['floresta', 'ferro-rebitado-latao', null])
    }
  })

  it('os números que ela recebe não contam a pintura, o chão nem a caverna que ela não viu', () => {
    const base: MapData = { ...mapaDeCapim(40, G), walls: [{ id: 'muro', x1: 20 * G, y1: 0, x2: 20 * G, y2: 40 * G, blocksLight: true, blocksMove: true, door: null }] }
    const pintar = (longe: boolean): MapData => {
      store().loadMap(base)
      if (longe) for (const y of [5, 12, 20]) {
        pincelada('pedra', em(28, y), em(32, y))
        store().addFloorPiece(caminho(`longe-${y}`, [[28, y], [32, y]], 2, G))
      }
      pincelada('floresta', em(5, 10), em(9, 10))
      return { ...store().map, texturas: store().map.texturas?.map((t, i) => ({ ...t, id: `p-${t.tipo === 'pincel' && t.textura === 'floresta' ? 'perto' : i}` })) }
    }
    const [so, comLonge] = [pintar(false), pintar(true)].map((map) => daAna(map, em(7, 13)))
    expect(so.texturas).toHaveLength(1)
    expect([comLonge.texturas, comLonge.floor]).toEqual([so.texturas, so.floor])
  })
})
