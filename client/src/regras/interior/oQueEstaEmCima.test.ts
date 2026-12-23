import { describe, expect, it } from 'vitest'
import type { MapData, Prop, RegionPoint, Token } from '../../types/map'
import { createEmptyMap } from '../../lib/mapFactory'
import { criarMovel } from '../../lib/doMobilia/catalogo'
import { filterMapForPlayer } from '../../lib/fogFilter'
import { mapForImageExport } from '../../lib/mapImageExport'
import { comOsDeCima, emCimaDeEscondido, giradoComOsDeCima, levarOsDeCima, noTamanhoComOsDeCima, selecaoComOsDeCima } from './oQueEstaEmCima'

/*
 * O QUE ESTÁ EM CIMA (22/12/2026, item 15): mover, girar e apagar a mesa leva o que é dela e nada da mesa ao lado; e a
 * mesa que o mestre escondeu não deixa o vaso no ar no pacote da jogadora.
 */

const G = 64
const mesa = (id: string, x: number, resto: Partial<Prop> = {}): Prop => ({ ...criarMovel('mesa', { x: x * G, y: 5 * G }, G, id), ...resto })
const vaso = (id: string, x: number, resto: Partial<Prop> = {}): Prop => ({ ...criarMovel('vaso', { x: x * G, y: 5 * G }, G, id), width: 0.36 * G, height: 0.36 * G, emCima: true, ...resto })
/** Duas mesas coladas (2 casas cada), um vaso em cada ponta de cá e de lá da emenda, e um prato sem a marca. */
const CENA: readonly Prop[] = [
  mesa('mesa-a', 5), mesa('mesa-b', 7), vaso('vaso-a', 5.7), vaso('vaso-b', 6.3),
  { ...criarMovel('pratos', { x: 4.5 * G, y: 5 * G }, G, 'prato-a') }, vaso('vaso-de-outro-piso', 5, { piso: 1 }),
  { ...criarMovel('vaso', { x: 5 * G, y: 6.4 * G }, G, 'vaso-no-chao') },
]

describe('o que está em cima do móvel (item 15)', () => {
  it('a mesa leva e gira o que é dela, sem o da mesa ao lado, o do chão e o de outro piso', () => {
    expect([...comOsDeCima({ props: [...CENA] }, ['mesa-a'])].sort()).toEqual(['mesa-a', 'prato-a', 'vaso-a'])
    expect(comOsDeCima({ props: [...CENA] }, ['vaso-a'])).toEqual(['vaso-a'])
    const girada = giradoComOsDeCima([...CENA], 'mesa-a', 90)
    const em = (id: string): number[] => {
      const p = girada.find((q) => q.id === id)
      return p === undefined ? [] : [p.x / G, p.y / G, p.rotation ?? 0].map((v) => Math.round(v * 100) / 100)
    }
    expect({ mesa: em('mesa-a'), vaso: em('vaso-a'), prato: em('prato-a'), ao_lado: em('vaso-b') }).toEqual({ mesa: [5, 5, 90], vaso: [5, 5.7, 90], prato: [5, 4.5, 90], ao_lado: [6.3, 5, 0] })
    // Pela alça, aos poucos: no meio do giro a mesa passa por cima do vaso da mesa de baixo, que não é dela, e o Esc põe
    // cada coisa no lugar exato.
    const antes = [...CENA, mesa('mesa-c', 5, { y: 6 * G }), vaso('vaso-c', 5, { y: 5.8 * G })]
    let aoVivo = antes
    for (const graus of [30, 60, 90]) aoVivo = giradoComOsDeCima(aoVivo, 'mesa-a', graus, antes)
    expect(aoVivo.filter((p, i) => p !== antes[i]).map((p) => p.id).sort()).toEqual(['mesa-a', 'prato-a', 'vaso-a'])
    expect(giradoComOsDeCima(aoVivo, 'mesa-a', undefined, antes)).toEqual(antes)
    // Copiar, alinhar e mudar o tamanho: o que é dela vai junto, e na mesa encolhida nada passa da beira.
    expect(selecaoComOsDeCima({ props: [...CENA] }, [{ kind: 'prop', id: 'mesa-a' }]).map((i) => i.id).sort()).toEqual(['mesa-a', 'prato-a', 'vaso-a'])
    const andou = CENA.map((p) => (p.id === 'mesa-a' ? { ...p, y: p.y + G } : p))
    const alinhada = levarOsDeCima({ props: [...CENA] }, { props: andou }, ['mesa-a']).props
    expect(alinhada.filter((p, i) => p.y !== CENA[i].y).map((p) => [p.id, p.y / G]).sort()).toEqual([['mesa-a', 6], ['prato-a', 6], ['vaso-a', 6]])
    const encolheu = CENA.map((p) => (p.id === 'mesa-a' ? { ...p, width: G } : p))
    const encolhida = noTamanhoComOsDeCima(encolheu, 'mesa-a', [...CENA]).filter((p) => p.id === 'vaso-a' || p.id === 'prato-a')
    for (const p of encolhida) expect(Math.abs(p.x - 5 * G) + p.width / 2).toBeLessThan(Math.max(G, p.width) / 2 + 0.01)
  })

  it('a mesa escondida ou secreta não deixa no recorte da jogadora o que está em cima dela', () => {
    const base = createEmptyMap('m', 'M', 20 * G, 12 * G, G)
    const heroina: Token = { id: 'heroina', characterId: null, name: 'Nara', x: 5 * G, y: 8 * G, size: 1, image: null }
    const chegam = (resto: Partial<Prop>): string[] =>
      filterMapForPlayer({ ...base, tokens: [heroina], props: CENA.map((p) => (p.id === 'mesa-a' ? { ...p, ...resto } : p)) }, 'p1', { p1: ['heroina'] }, 900).map.props.map((p) => p.id)
    expect(chegam({})).toEqual(expect.arrayContaining(['mesa-a', 'vaso-a', 'prato-a', 'mesa-b', 'vaso-b']))
    for (const resto of [{ hidden: true }, { secret: true }] as const) {
      const ids = chegam(resto)
      expect(ids).toEqual(expect.arrayContaining(['mesa-b', 'vaso-b', 'vaso-no-chao']))
      for (const some of ['mesa-a', 'vaso-a', 'prato-a']) expect(ids).not.toContain(some)
    }
    // Mostrada de novo: o interruptor grava `secret: false`, e o que está em cima volta com ela.
    for (const resto of [{ hidden: false }, { secret: false }] as const) expect(chegam(resto)).toEqual(chegam({}))
    // O móvel que o recorte não entrega por outro motivo (a camada dela) também leva o que está em cima.
    const pelaCamada = CENA.filter((p) => emCimaDeEscondido(p, CENA, (m) => m.id === 'mesa-a')).map((p) => p.id)
    expect(pelaCamada.sort()).toEqual(['prato-a', 'vaso-a'])
  })

  it('a mesa que não sai por camada, ponta em sala secreta, zona ou teto leva as coisas e o claro delas, no recorte e na imagem', () => {
    const retangulo = (x1: number, y1: number, x2: number, y2: number): RegionPoint[] => [{ x: x1 * G, y: y1 * G }, { x: x2 * G, y: y1 * G }, { x: x2 * G, y: y2 * G }, { x: x1 * G, y: y2 * G }]
    // Só a ponta esquerda da mesa cai aqui (4 a 6 casas): o lampião, o vaso e o prato ficam do lado de fora.
    const PONTA = retangulo(3, 4, 4.2, 6)
    const sala = (resto: Partial<MapData['regions'][number]>): MapData['regions'] => [{ id: 's', points: PONTA, tag: 'region', fillColor: '#888888', fillPattern: 'solid', data: {}, room: { shape: 'rect', name: 'S' }, ...resto }]
    const lampiao: Prop = { ...criarMovel('lampiaoDeMesa', { x: 5 * G, y: 5 * G }, G, 'lampiao'), width: 0.36 * G, height: 0.36 * G, emCima: true }
    const props = [mesa('mesa-a', 5), vaso('vaso-a', 5.6), { ...criarMovel('pratos', { x: 4.7 * G, y: 5 * G }, G, 'prato-a'), width: 0.36 * G, height: 0.36 * G }, lampiao]
    const cena: MapData = { ...createEmptyMap('m', 'M', 20 * G, 12 * G, G), dark: true, tokens: [{ id: 'heroina', characterId: null, name: 'Nara', x: 5 * G, y: 10 * G, size: 1, image: null }], props }
    const daMesa = (resto: Partial<Prop>): Prop[] => props.map((p) => (p.id === 'mesa-a' ? { ...p, ...resto } : p))
    const olhar = (mapa: MapData): { objetos: string[]; casas: number; imagem: string[] } => {
      const vista = filterMapForPlayer(mapa, 'p1', { p1: ['heroina'] }, 900)
      const area = vista.vision.reduce((soma, anel) => soma + Math.abs(anel.reduce((t, p, i) => t + p.x * anel[(i + 1) % anel.length].y - anel[(i + 1) % anel.length].x * p.y, 0)) / 2, 0)
      return { objetos: vista.map.props.map((p) => p.id), casas: Math.round((area / (G * G)) * 10) / 10, imagem: mapForImageExport(mapa, { grid: false, masterOnly: false }).props.map((p) => p.id) }
    }
    const semNada = olhar({ ...cena, props: [] })
    const aVista = olhar(cena)
    expect(aVista.objetos).toEqual(props.map((p) => p.id))
    expect(aVista.imagem).toEqual(props.map((p) => p.id))
    expect(aVista.casas).toBeGreaterThan(semNada.casas * 5)
    const escondidas: Record<string, MapData> = {
      secreta: { ...cena, props: daMesa({ secret: true }) },
      'oculta no editor': { ...cena, props: daMesa({ hidden: true }) },
      'camada que os jogadores não veem': { ...cena, props: daMesa({ camada: 'anotacoes' }), ocultasDoJogador: ['anotacoes'] },
      'ponta na sala secreta': { ...cena, regions: sala({ secret: true }) },
      'ponta na zona oculta': { ...cena, concealZones: [{ id: 'z', name: 'Z', revealed: false, points: PONTA }] },
      'ponta sob o teto fechado': { ...cena, regions: sala({ room: { shape: 'rect', name: 'S', roof: true } }) },
    }
    for (const [caso, mapa] of Object.entries(escondidas)) expect({ caso, ...olhar(mapa) }).toEqual({ caso, ...semNada })
  })
})
