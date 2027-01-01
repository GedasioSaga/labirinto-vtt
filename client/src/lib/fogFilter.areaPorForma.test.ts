/**
 * A ÁREA FEITA POR FORMA no recorte da jogadora: retângulo, círculo, polígono, à mão e pincel deixam no mapa o mesmo tipo de dado que a mão deixava
 * (pincelada, contorno, células), e o recorte corta igual. A linha `pincel` da tabela é a pincelada de sempre: a régua que as outras têm de respeitar.
 */
import { describe, expect, it } from 'vitest'
import { contornoDaArea } from '../regras/formaDoTraco/contorno'
import { areaDoTraco, type FormaDoTraco } from '../regras/formaDoTraco/formaDoTraco'
import { mexerNoContorno } from '../regras/formaDoTraco/mexer'
import { pinturaPorLugar } from '../regras/formaDoTraco/porLugar'
import type { ConcealZone, MapData, RegionPoint, Token } from '../types/map'
import { cellCenter, comFormaDaZona, paintRevealArea } from './concealBrush'
import { pointInRing } from './floorContour'
import { filterMapForPlayer } from './fogFilter'
import { createEmptyMap } from './mapFactory'

const G = 50
const RAIO = 300
const ANA = { x: 300, y: 500 }
const ficha = (id: string, x: number, y: number): Token => ({ id, characterId: null, name: `nome-${id}`, x, y, size: 1, image: null })
const ver = (mapa: MapData): MapData => filterMapForPlayer(mapa, 'p1', { p1: ['ana'] }, RAIO).map
const cena = (extra: Partial<MapData>): MapData => ({ ...createEmptyMap('m', 'Mundo', 40, 20, G), ...extra, tokens: [ficha('ana', ANA.x, ANA.y), ...(extra.tokens ?? [])] })

const FORMAS: readonly FormaDoTraco[] = ['retangulo', 'circulo', 'poligono', 'mao', 'pincel']

/** A forma na caixa dada, em quadrados. O polígono, a mão e o pincel fazem um L: a reentrância é o canto de cima à direita. */
function area(forma: FormaDoTraco, [x0, y0, x1, y1]: readonly [number, number, number, number]) {
  const [w, h] = [x1 - x0, y1 - y0]
  const L = [[x0, y0], [x0 + w * 0.3, y0], [x0 + w * 0.3, y0 + h * 0.7], [x1, y0 + h * 0.7], [x1, y1], [x0, y1]] as const
  const grosso = Math.min(w, h) * 0.3
  const meio = [[x0 + grosso / 2, y0 + grosso / 2], [x0 + grosso / 2, y1 - grosso / 2], [x1 - grosso / 2, y1 - grosso / 2]] as const
  const pronta = areaDoTraco(forma, forma === 'retangulo' || forma === 'circulo' ? [[x0, y0], [x1, y1]] : forma === 'pincel' ? meio : L, { tamanho: grosso })
  if (pronta === null) throw new Error(`a forma ${forma} não deu área`)
  return pronta
}
const contorno = (...a: Parameters<typeof area>): RegionPoint[] => contornoDaArea(area(...a), G)
/** A pintura como o editor a grava: `lugares` são as zonas ocultas e as salas secretas que o piso já tem. */
const pintado = (forma: FormaDoTraco, caixa: Parameters<typeof area>[1], lugares: readonly RegionPoint[][] = []): Partial<MapData> => {
  const { deFora, deDentro } = pinturaPorLugar(area(forma, caixa), lugares, G)
  const feitas = [...deFora, ...deDentro].map(({ pontos, raio }, n) => ({ id: n === 0 ? 'p' : `p~${n < deFora.length ? n : 'dentro'}`, tipo: 'pincel' as const, forca: 0.5, raio: raio * G, pontos: pontos.map(([x, y]) => ({ x: x * G, y: y * G })) }))
  return { texturas: feitas.map((p) => ({ ...p, textura: 'floresta' })), neblinaPintada: feitas.map((p) => ({ ...p, densidade: 0.5 })) }
}
const enviados = (mapa: MapData): { p: RegionPoint; raio: number }[] =>
  [...(mapa.texturas ?? []), ...(mapa.neblinaPintada ?? [])].flatMap((t) => ('pontos' in t ? t.pontos.map((p) => ({ p, raio: t.raio })) : []))
const zona = (points: RegionPoint[]): ConcealZone => ({ id: 'z', name: 'Ala', revealed: false, points })
const vistas = (mapa: MapData): string[] => ver(mapa).tokens.map((t) => t.id).filter((id) => id !== 'ana').sort()

describe.each(FORMAS)('área feita com a forma %s', (forma) => {
  it('a pintura que entra na névoa para a um raio do conhecido; a que está toda nela, ou numa zona oculta, não sai', () => {
    const meio = enviados(ver(cena(pintado(forma, [3, 5, 24, 15]))))
    expect(meio.length).toBeGreaterThan(2)
    for (const { p, raio } of meio) expect(Math.hypot(p.x - ANA.x, p.y - ANA.y)).toBeLessThanOrEqual(RAIO + raio * 2 + 1)
    expect(enviados(ver(cena(pintado(forma, [22, 5, 36, 15]))))).toEqual([])

    // A zona é chão aberto na tela dela: a pintura que a atravessa passa como passaria sem zona, e a que acaba lá para onde para a pintada depois da zona.
    const ala = contorno('retangulo', [7, 0, 20, 20])
    const naEntrada = (p: RegionPoint): boolean => Math.abs(p.x - 7 * G) < 1
    const livres = new Set(meio.map(({ p }) => `${p.x},${p.y}`))
    const comZona = enviados(ver(cena({ ...pintado(forma, [3, 5, 24, 15]), concealZones: [zona(ala)] })))
    expect(comZona.length).toBeGreaterThan(0)
    const depoisDaZona = enviados(ver(cena({ ...pintado(forma, [3, 5, 24, 15], [ala]), concealZones: [zona(ala)] })))
    const naDeDepois = ({ x, y }: RegionPoint): boolean => depoisDaZona.some(({ p, raio }) => Math.hypot(p.x - x, p.y - y) <= raio)
    expect(comZona.filter(({ p }) => !livres.has(`${p.x},${p.y}`) && !naEntrada(p) && !naDeDepois(p) && pointInRing(p, ala))).toEqual([])
    // A que mora nela não sai, nem quando passa um pouco da beira.
    expect(enviados(ver(cena({ ...pintado(forma, [8, 6, 11, 14]), concealZones: [zona(ala)] })))).toEqual([])
    const quarto = [7, 7, 12, 13] as const
    for (const folga of [0, 0.3]) {
      const pintura = pintado(forma, [quarto[0] - folga, quarto[1] - folga, quarto[2] + folga, quarto[3] + folga])
      expect(enviados(ver(cena({ ...pintura, concealZones: [zona(contorno(forma, quarto))] })))).toEqual([])
    }
  })

  it('a pintura que acaba num lugar fechado para na entrada dele, e o lado de fora é igual seja qual for o tamanho do de dentro', () => {
    const ala = contorno('retangulo', [8, 4, 22, 17])
    const secreta = { id: 'r', points: ala, tag: '', fillColor: '#222222', fillPattern: 'solid' as const, data: {}, room: { shape: 'polygon' as const, name: 'Cofre' }, secret: true }
    const lugares: Partial<MapData>[] = [{ concealZones: [zona(ala)] }, { regions: [secreta] }]
    for (const lugar of lugares) {
      const vista = (caixa: Parameters<typeof area>[1]) => ver(cena({ ...pintado(forma, caixa, [ala]), ...lugar }))
      const dela = vista([3, 6, 12, 14])
      expect(enviados(dela).length).toBeGreaterThan(2)
      expect(enviados(dela).filter(({ p }) => p.x > 8 * G + 1)).toEqual([])
      expect(JSON.stringify(dela)).not.toContain('p~dentro')
      if (forma !== 'retangulo') continue
      const maior = vista([3, 6, 20, 14])
      expect([maior.texturas, maior.neblinaPintada]).toEqual([dela.texturas, dela.neblinaPintada])
    }
  })

  it('a zona oculta e a sala secreta com esta forma escondem o de dentro, e só o de dentro', () => {
    const caixa = [6, 7, 11, 13] as const
    const points = contorno(forma, caixa)
    // No canto da caixa: dentro do retângulo, fora do círculo e na reentrância do L.
    const noCanto = ficha('canto', 10.9 * G, 7.1 * G)
    const tokens = [ficha('dentro', (forma === 'circulo' ? 8 : 6.5) * G, 10 * G), noCanto]
    const fora = forma === 'retangulo' ? [] : ['canto']
    expect(vistas(cena({ tokens, concealZones: [zona(points)] }))).toEqual(fora)
    expect(vistas(cena({ tokens, concealZones: [{ ...zona(points), revealed: true }] }))).toEqual(['canto', 'dentro'])

    const secreta = { id: 'r', points, tag: '', fillColor: '#222222', fillPattern: 'solid' as const, data: {}, room: { shape: 'polygon' as const, name: 'Cofre' }, secret: true }
    const view = ver(cena({ regions: [secreta], tokens: tokens.slice(0, 1) }))
    expect(view.regions.map((r) => r.id)).not.toContain('r')
    expect(JSON.stringify(view)).not.toContain('Cofre')
    expect(view.tokens.map((t) => t.id)).toEqual(['ana'])
  })

  it('revelar com esta forma abre só o que é da zona e do piso, e esconder de volta fecha igual', () => {
    const ala = zona(contorno('retangulo', [6, 6, 11, 14]))
    const noPorao = { ...ala, id: 'porao', piso: -1 }
    const antes = cena({ concealZones: [ala, noPorao], tokens: [ficha('aberto', 7.2 * G, 9 * G), ficha('fechado', 10.5 * G, 6.5 * G)] })
    const feito = paintRevealArea(antes, contorno(forma, [4, 7, 10, 13]), 'revelar', 0)
    if (feito === null) throw new Error('a área coube na conta')
    const [aberta, doPorao] = feito.map.concealZones
    const celulas = (aberta.unveiledCells ?? []).map(cellCenter)
    expect(celulas.length).toBeGreaterThan(50)
    expect(celulas.every((c) => c !== null && pointInRing(c, ala.points))).toBe(true)
    expect(doPorao).toBe(noPorao)
    expect(vistas(antes)).toEqual([])
    if (forma === 'retangulo' || forma === 'circulo') expect(vistas(feito.map)).toEqual(['aberto'])
    expect(vistas(feito.map)).not.toContain('fechado')
    expect(paintRevealArea(feito.map, contorno(forma, [4, 7, 10, 13]), 'esconder', 0)?.map.concealZones).toEqual(antes.concealZones)
  })
})

it('tirar pedaço que parte a zona: os dois lados seguem no escuro, e só o corte aparece', () => {
  const ala = zona(contorno('retangulo', [6, 6, 11, 14]))
  const tokens = [ficha('norte', 8 * G, 7 * G), ficha('sul', 8 * G, 12.5 * G), ficha('corte', 8 * G, 10 * G)]
  const aberta = paintRevealArea(cena({ concealZones: [ala], tokens }), contorno('retangulo', [6, 9, 11, 10]), 'revelar', 0)
  if (aberta === null) throw new Error('a área coube na conta')
  const { pedacos } = mexerNoContorno(ala.points, [{ x: 5 * G, y: 10 * G }, { x: 12 * G, y: 10 * G }], G, true, G)
  const mapa = comFormaDaZona(aberta.map, 'z', pedacos, () => 'nova')
  expect(mapa.concealZones.map((z) => z.id)).toEqual(['z', 'nova'])
  expect(vistas(mapa)).toEqual(['corte'])
  // A célula aberta que ficou fora da forma nova não pode voltar a valer se a zona crescer de novo.
  for (const z of mapa.concealZones) expect((z.unveiledCells ?? []).every((k) => pointInRing(cellCenter(k) ?? { x: -1, y: -1 }, z.points))).toBe(true)
})
