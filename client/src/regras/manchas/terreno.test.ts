/** O TERRENO UM POR UM: o penhasco, o abismo pintado e o barranco se escolhem, mudam, andam e saem sozinhos, e a linha se puxa pelos pontos. */
import { expect, it } from 'vitest'
import { alvoDaRampa, aplicarRampa, barrancoOuVazio, geosDoBarranco, pincelarArea, riscarBarranco } from '../../lib/barranco'
import { createEmptyMap } from '../../lib/mapFactory'
import { moverRiscos } from '../../lib/terrenoNaSelecao'
import { criarPontosDoTerreno } from '../../pixi/manchas/pontosDoTerreno'
import { useFerramentaDoAbismo } from '../../stores/ferramentaDoAbismo'
import { useMapStore } from '../../stores/mapStore'
import type { BarrancoDoMapa, MapData, RegionPoint } from '../../types/map'
import { manchasEm, type Mancha } from './achar'
import { desenhoDaMancha } from './contorno'
import { apagarMancha, copiarMancha, levarMancha, mudarMancha } from './mexer'

const G = 50
const em = (x: number, y: number): RegionPoint => ({ x: x * G, y: y * G })
const vazio: MapData = createEmptyMap('m', 'Mapa', 40, 30, G)
const COR = '#8fa27a'
let n = 0
const novoId = (): string => `novo-${(n += 1)}`
function a(map: MapData, x: number, y: number): Mancha {
  const [qual] = manchasEm(map, 0, em(x, y))
  if (qual === undefined) throw new Error(`esperava uma mancha em ${x}, ${y}`)
  return qual
}
/** A rampa posta com o clique neste ponto da beira. */
function comRampa(b: BarrancoDoMapa, onde: RegionPoint, id: string): BarrancoDoMapa {
  const alvo = alvoDaRampa(geosDoBarranco(b, 0, G), onde, G)
  if (alvo === null) throw new Error('esperava um lugar para a rampa')
  return aplicarRampa(b, alvo, 0, id)
}

it('cada pedaço do terreno muda sozinho, e a rampa segue a parede dela', () => {
  // O penhasco: o risco de cima, e não o que foi apagado.
  const costa: MapData = {
    ...vazio,
    relevo: true,
    penhascos: [
      { id: 'um', modo: 'riscar', raio: G, pontos: [em(4, 4), em(8, 4)] },
      { id: 'dois', modo: 'riscar', raio: G, pontos: [em(7, 4), em(12, 4)] },
      { id: 'fora', modo: 'apagar', raio: G, pontos: [em(12, 4)] },
    ],
  }
  expect(manchasEm(costa, 0, em(7.5, 4))).toEqual([{ onde: 'penhascos', id: 'dois' }, { onde: 'penhascos', id: 'um' }])
  expect(manchasEm(costa, 0, em(12.5, 4))).toEqual([])
  const alto = mudarMancha(costa, 0, a(costa, 5, 4), { alturaDoPenhasco: 'alto', raio: 2 * G }, COR, novoId).map
  expect(alto.penhascos?.map((t) => [t.altura, t.raio])).toEqual([['alto', 2 * G], [undefined, G], [undefined, G]])
  expect(levarMancha(costa, 0, a(costa, 5, 4), 0, 3 * G).map.penhascos?.at(-1)).toMatchObject({ id: 'um', pontos: [em(4, 7), em(8, 7)] })
  expect(apagarMancha(costa, 0, a(costa, 5, 4)).map.penhascos?.map((t) => t.id)).toEqual(['dois', 'fora'])

  // O abismo pintado: o pedaço ligado, que não cai em cima do outro.
  const quadrado = (x: number, y: number) => ({ x, y })
  const buracos: MapData = { ...vazio, abismoPintado: { quadrado: G, origem: { x: 10, y: 0 }, quadrados: [quadrado(2, 2), quadrado(3, 3), quadrado(8, 2)] } }
  const buraco = a(buracos, 2.5, 2.5)
  expect(desenhoDaMancha(buracos, 0, buraco)?.caixa).toEqual({ minX: 110, minY: 100, maxX: 210, maxY: 200 })
  expect(mudarMancha(buracos, 0, buraco, { brilho: 'brasa' }, COR, novoId).map.abismoPintado?.quadrados.map((q) => q.brilho)).toEqual(['brasa', 'brasa', undefined])
  const emCima = levarMancha(buracos, 0, buraco, 6 * G, 0)
  expect([emCima.map === buracos, emCima.aviso === null]).toEqual([true, false])
  expect(levarMancha(buracos, 0, buraco, 0, 5 * G).map.abismoPintado?.quadrados).toEqual([quadrado(8, 2), quadrado(2, 7), quadrado(3, 8)])
  expect(copiarMancha(buracos, 0, buraco, novoId).map.abismoPintado?.quadrados).toHaveLength(5)
  expect(apagarMancha(buracos, 0, buraco).map.abismoPintado?.quadrados).toEqual([quadrado(8, 2)])

  // A parte alta do barranco leva a rampa dela; a do risco fica.
  const pintado = pincelarArea(barrancoOuVazio(vazio), em(10, 10), 2, 0, false, 'medio', 0, null)
  const comRisco = riscarBarranco(pintado, [em(20, 20), em(25, 20), em(30, 20)], 'medio', 0, 'risco', null)
  const [daArea] = geosDoBarranco(pintado, 0, G)
  const b = comRampa(comRampa(comRisco, { x: daArea.lip[0][0], y: daArea.lip[0][1] }, 'da-area'), em(24, 20), 'do-risco')
  const serra: MapData = { ...vazio, barranco: b }
  const ondeEsta = (qual: BarrancoDoMapa | undefined, id: string): RegionPoint => {
    const rampa = qual?.rampas.find((r) => r.id === id)
    return { x: Math.round(rampa?.x ?? 0), y: Math.round(rampa?.y ?? 0) }
  }
  const mais = (p: RegionPoint, x: number, y: number): RegionPoint => ({ x: p.x + x * G, y: p.y + y * G })
  const levada = levarMancha(serra, 0, a(serra, 10, 10), 3 * G, 0).map.barranco
  expect([ondeEsta(levada, 'da-area'), ondeEsta(levada, 'do-risco')]).toEqual([mais(ondeEsta(b, 'da-area'), 3, 0), ondeEsta(b, 'do-risco')])
  expect(apagarMancha(serra, 0, a(serra, 10, 10)).map.barranco).toMatchObject({ quadrados: [], rampas: [{ id: 'do-risco' }], riscos: [{ id: 'risco' }] })
  const andou = moverRiscos(b, G, new Set(['risco']), 2 * G, G)
  expect([ondeEsta(andou, 'da-area'), ondeEsta(andou, 'do-risco')]).toEqual([ondeEsta(b, 'da-area'), mais(ondeEsta(b, 'do-risco'), 2, 1)])

  // Os pontos da boca: puxar muda a forma num passo só, e dois cliques tiram o ponto.
  const boca = [em(5, 20), em(11, 20), em(11, 26), em(5, 26)]
  useMapStore.getState().loadMap({ ...vazio, abismos: [{ id: 'poço', pontos: boca }] })
  useMapStore.getState().setActiveTool('abismo')
  useFerramentaDoAbismo.setState({ modo: 'contornar', escolhido: 'poço' })
  const pontos = criarPontosDoTerreno()
  const contorno = (): readonly RegionPoint[] => useMapStore.getState().map.abismos?.[0]?.pontos ?? []
  const passos = useMapStore.getState().past.length
  expect(pontos.pegar(em(8.5, 23), false)).toBe(false)
  expect(pontos.pegar(em(11, 20), false)).toBe(true)
  pontos.mover(em(13, 18))
  expect(contorno()).toEqual(boca)
  pontos.soltar()
  expect(contorno()).toContainEqual(em(13, 18))
  expect(useMapStore.getState().past.length).toBe(passos + 1)
  const quantos = contorno().length
  for (let clique = 0; clique < 2; clique += 1) {
    expect(pontos.pegar(em(13, 18), false)).toBe(true)
    pontos.soltar()
  }
  expect(contorno()).not.toContainEqual(em(13, 18))
  expect(contorno().length).toBeLessThan(quantos)
  pontos.destruir()
})
