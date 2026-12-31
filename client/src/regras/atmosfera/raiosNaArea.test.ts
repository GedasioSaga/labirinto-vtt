/** RAIOS NUMA ÁREA: onde cai cada um, com todas as situações do lugar numa tabela, e de quanto em quanto tempo, com duas áreas ao mesmo tempo. */
import { expect, it } from 'vitest'
import { createEmptyMap } from '../../lib/mapFactory'
import type { MapData, Prop, Region, Wall } from '../../types/map'
import type { AreaDeRaios, FormaDaArea } from '../../types/mapa/raiosNaArea'
import { APARENCIA_PADRAO } from '../caverna/aparencia'
import { cavar, encherOResto } from '../caverna/gestos'
import { cenaDaCaverna, comOGesto } from '../caverna/noMapa'
import { type AreaChovendo, areaNova, comFormaEsticada, comFormaMovida, deQuemEAVez, dentroDaForma, esperaDaArea, formaDoArrasto, lugarNaArea } from './raiosNaArea'

const G = 50
/** Um sorteio de semente fixa, de 0 a 1. */
const sorteioDe = (semente: number): (() => number) => {
  let s = semente
  return () => {
    s = (s * 16807) % 2147483647
    return s / 2147483647
  }
}
const mapa = (partes: Partial<MapData> = {}): MapData => ({ ...createEmptyMap('m', 'Campo', 40, 40, G), externa: true, ...partes })
const quadrado: FormaDaArea = { tipo: 'retangulo', x: 500, y: 500, largura: 400, altura: 400 }
const area = (partes: Partial<AreaDeRaios> = {}): AreaDeRaios => ({ ...areaNova('a', quadrado, 0), ...partes })
const cantos = (x1: number, y1: number, x2: number, y2: number) => [{ x: x1, y: y1 }, { x: x2, y: y1 }, { x: x2, y: y2 }, { x: x1, y: y2 }]
const casa = (extra: Partial<Region> = {}): Region => ({ id: 'casa', points: cantos(450, 450, 950, 950), tag: '', fillColor: '#2b2b2b', fillPattern: 'solid', data: {}, room: { shape: 'rect', name: 'Casa', roof: true }, ...extra })
const paredes: Wall[] = cantos(450, 450, 950, 950).map((p, i, todos) => ({ id: `p${i}`, x1: p.x, y1: p.y, x2: todos[(i + 1) % 4].x, y2: todos[(i + 1) % 4].y, blocksLight: true, blocksMove: true, door: null }))
const objeto = (mobilia: Prop['mobilia'], x: number, y: number, extra: Partial<Prop> = {}): Prop => ({ id: mobilia ?? 'o', src: '', x, y, width: 50, height: 50, linkedMapPath: null, mobilia, ...extra })
const naRocha = (map: MapData): MapData => {
  const cara = { grao: 3, aparencia: APARENCIA_PADRAO }
  const cena = (m: MapData) => cenaDaCaverna(m, 0, { casca: 3, irregular: 0 })
  const cheia = comOGesto(map, 0, encherOResto(cena(map)), cara)
  return comOGesto(cheia, 0, cavar(cena(cheia), [[14, 14]], 5), cara)
}
const trinta = (a: AreaDeRaios, map: MapData) => {
  const sorteio = sorteioDe(7)
  return Array.from({ length: 30 }, () => lugarNaArea(a, map, sorteio))
}

it('cai dentro da área, a céu aberto ou no telhado, e nunca dentro de sala fechada, de caverna ou fora do mapa', () => {
  const formas: FormaDaArea[] = [quadrado, { tipo: 'circulo', x: 700, y: 700, raio: 200 }, { tipo: 'mao', pontos: [{ x: 500, y: 500 }, { x: 900, y: 520 }, { x: 640, y: 900 }] }]
  for (const forma of formas) for (const p of trinta(area({ forma }), mapa())) expect(p !== null && dentroDaForma(forma, p), forma.tipo).toBe(true)

  const nada = Array.from({ length: 30 }, () => null)
  expect(trinta(area(), mapa({ walls: paredes })), 'na sala só de paredes').toEqual(nada)
  expect(trinta(area({ soNosAltos: true }), mapa({ walls: paredes, props: [objeto('torreDeVigia', 700, 640)] })), 'nem no que é alto lá dentro').toEqual(nada)
  expect(trinta(area(), naRocha(mapa())), 'na caverna').toEqual(nada)
  expect(trinta(area({ forma: { ...quadrado, x: -900 } }), mapa()), 'fora do mapa').toEqual(nada)
  expect(trinta(area(), mapa({ regions: [casa()] })), 'em cima do telhado').not.toContain(null)
  // A sala do térreo não cobre quem está no terraço do piso 1, e a de cima não segura o raio do térreo de outra área.
  expect(trinta(area({ piso: 1 }), mapa({ walls: paredes })), 'no outro piso').not.toContain(null)

  // Só no que é alto: a torre da área, nunca a de fora, a escondida nem a do outro piso. Sem torre, o telhado; sem nada, qualquer lugar.
  const altos = area({ soNosAltos: true })
  const torres = [objeto('torreDeVigia', 700, 640), objeto('torreDeVigia', 1500, 640), objeto('torreDeVigia', 560, 560, { hidden: true }), objeto('torreDeVigia', 800, 800, { piso: 1 })]
  expect(new Set(trinta(altos, mapa({ props: torres })).map((p) => `${p?.x} ${p?.y}`))).toEqual(new Set(['700 640']))
  expect(new Set(trinta(altos, mapa({ regions: [casa()] })).map((p) => `${p?.x} ${p?.y}`))).toEqual(new Set(['700 700']))
  expect(trinta(altos, mapa())).not.toContain(null)
  // O para-raios da área puxa todos, mesmo em "qualquer lugar".
  expect(new Set(trinta(area(), mapa({ props: [objeto('paraRaios', 820, 540)] })).map((p) => `${p?.x} ${p?.y}`))).toEqual(new Set(['820 540']))
})

it('duas áreas na mesma cena dividem um raio por segundo, e a média de uma sozinha é a que o mestre pediu', () => {
  const rodar = (porMinuto: readonly number[], segundos: number): number[][] => {
    const sorteio = sorteioDe(11)
    let chovendo: AreaChovendo[] = porMinuto.map((_, i) => ({ id: String(i), proximo: 0 }))
    const quedas: number[][] = porMinuto.map(() => [])
    let ultimo = -Infinity
    for (let t = 0; t < segundos; t += 0.2) {
      const vez = deQuemEAVez(chovendo, t, ultimo)
      if (vez === null) continue
      const qual = Number(vez.id)
      quedas[qual].push(t)
      ultimo = t
      chovendo = chovendo.map((c) => (c.id === vez.id ? { ...c, proximo: t + esperaDaArea(porMinuto[qual], sorteio) } : c))
    }
    return quedas
  }
  const [sozinha] = rodar([12], 600)
  expect(sozinha.length / 10).toBeGreaterThan(10)
  expect(sozinha.length / 10).toBeLessThan(14)

  const juntas = rodar([40, 40], 300)
  const todas = juntas.flat().sort((a, b) => a - b)
  for (let i = 1; i < todas.length; i += 1) expect(todas[i] - todas[i - 1]).toBeGreaterThanOrEqual(0.999)
  // Nenhuma fica sem vez por causa da outra.
  expect(Math.min(...juntas.map((q) => q.length)) / Math.max(...juntas.map((q) => q.length))).toBeGreaterThan(0.8)
})

it('a alça leva e estica as três formas, com o canto oposto parado e nunca menor que uma casa', () => {
  expect(formaDoArrasto('retangulo', [{ x: 900, y: 700 }, { x: 500, y: 500 }])).toEqual({ tipo: 'retangulo', x: 500, y: 500, largura: 400, altura: 200 })
  expect(comFormaEsticada(quadrado, [0, 0], { x: 600, y: 300 }, G)).toEqual({ tipo: 'retangulo', x: 600, y: 300, largura: 300, altura: 600 })
  expect(comFormaEsticada(quadrado, [1, 1], { x: 0, y: 0 }, G)).toEqual({ tipo: 'retangulo', x: 500, y: 500, largura: G, altura: G })
  expect(comFormaEsticada({ tipo: 'circulo', x: 100, y: 100, raio: 60 }, [1, 0], { x: 190, y: 80 }, G)).toEqual({ tipo: 'circulo', x: 100, y: 100, raio: 90 })
  const mao: FormaDaArea = { tipo: 'mao', pontos: [{ x: 0, y: 0 }, { x: 100, y: 0 }, { x: 50, y: 100 }] }
  expect(comFormaEsticada(mao, [1, 1], { x: 200, y: 100 }, G)).toEqual({ tipo: 'mao', pontos: [{ x: 0, y: 0 }, { x: 200, y: 0 }, { x: 100, y: 100 }] })
  expect(comFormaMovida(mao, 10, -5)).toEqual({ tipo: 'mao', pontos: [{ x: 10, y: -5 }, { x: 110, y: -5 }, { x: 60, y: 95 }] })
})
