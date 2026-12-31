import { describe, expect, it } from 'vitest'
import { curvarParede, pedacosDaParede, porPortaNaCurva } from '../../regras/paredeCurva/noMapa'
import type { DoorState, MapData, Region, Token, Wall } from '../../types/map'
import { filterMapForPlayer, planOfWholeMap } from '../fogFilter'
import { createEmptyMap } from '../mapFactory'
import { createExploration, markRings } from '../exploration'

/**
 * A PAREDE CURVA PARA A JOGADORA (31/12/2026), todas as situações juntas. A pergunta é sempre o que ela RECEBE. Ela descobre a curva por
 * pedaços, como as retas, e nada no pacote diz que os pedaços são uma parede só.
 *
 * A curva vai de (200, 600) a (1000, 600), com a barriga em (600, 300). A Ana está em (600, 700), do lado de baixo; o guarda, em cima.
 */
const RAIO = 2000
const DONAS = { ana: ['da-ana'], bia: ['da-bia'] }
const PORTA: DoorState = { open: false, locked: false, kind: 'normal' }
const parede = (id: string, x1: number, y1: number, x2: number, y2: number, mais: Partial<Wall> = {}): Wall => ({ id, x1, y1, x2, y2, blocksLight: true, blocksMove: true, door: null, ...mais })
const ficha = (id: string, x: number, y: number): Token => ({ id, characterId: null, name: id, x, y, size: 1, image: null })

function mesa(mais: Partial<MapData> = {}): MapData {
  const vazio = createEmptyMap('m', 'Curva', 1200, 1200, 40)
  return { ...vazio, walls: [parede('esq', 0, 600, 200, 600), parede('arco', 200, 600, 1000, 600), parede('dir', 1000, 600, 1200, 600)], tokens: [ficha('da-ana', 600, 700), ficha('guarda', 600, 100)], ...mais }
}
const curvar = (map: MapData): MapData => curvarParede(map, 'arco', [{ x: 600, y: 300 }])
const visto = (map: MapData, quem = 'ana', raio = RAIO): MapData => filterMapForPlayer(map, quem, DONAS, raio).map
const naLinha = (w: Wall): string => [w.x1, w.y1, w.x2, w.y2].map((n) => n.toFixed(2)).join(' ')
const pedacosDe = (map: MapData): string[] => pedacosDaParede(map.walls, 'arco').map(naLinha)
/** O pacote com os ids trocados pela ordem em que aparecem: o que sobra é o que dá para notar. */
function semIds(map: MapData): string {
  const ordem = new Map<string, string>()
  const { id: _doMapa, ...resto } = map
  return JSON.stringify(resto).replace(/"(id|regionId)":"([^"]+)"/g, (_tudo, campo: string, id: string) => {
    if (!ordem.has(id)) ordem.set(id, `#${ordem.size}`)
    return `"${campo}":"${ordem.get(id) ?? ''}"`
  })
}

const NUMERO = /-?\d+(\.\d+)?/g
/** O mesmo pacote, campo a campo e na mesma ordem. Os números podem mudar no arredondamento: a curva é refeita pelas alças. */
function expectQuaseIgual(um: string, outro: string): void {
  expect(um.replace(NUMERO, 'N')).toBe(outro.replace(NUMERO, 'N'))
  const doOutro = [...outro.matchAll(NUMERO)].map(([n]) => Number(n))
  expect(Math.max(...[...um.matchAll(NUMERO)].map(([n], i) => Math.abs(Number(n) - doOutro[i])))).toBeLessThan(0.1)
}

describe('a parede curva para a jogadora', () => {
  const curva = curvar(mesa())

  it('vista inteira, por pedaços e de cada lado: chegam só os pedaços à vista, sem nada que diga que é uma parede só', () => {
    const daAna = visto(curva)
    expect(new Set(daAna.walls.map(naLinha))).toEqual(new Set(curva.walls.map(naLinha)))
    expect(JSON.stringify(daAna)).not.toContain('curva')
    // Com pouca visão, encostada no lado esquerdo: só os pedaços dali, e nenhum número da parte que falta.
    const perto = visto({ ...curva, tokens: [ficha('da-ana', 260, 640)] }, 'ana', 160)
    const chegaram = perto.walls.filter((w) => pedacosDe(curva).includes(naLinha(w)))
    expect(chegaram.length).toBeGreaterThan(0)
    expect(chegaram.length).toBeLessThan(pedacosDe(curva).length / 2)
    // De dentro da barriga e do lado de fora dela, a curva tapa o que está do outro lado.
    expect(daAna.tokens.map((t) => t.id)).toEqual(['da-ana'])
    const deCima = visto({ ...curva, tokens: [ficha('da-ana', 600, 200), ficha('guarda', 600, 500)] })
    expect(deCima.tokens.map((t) => t.id)).toEqual(['da-ana'])
    // A reta deixaria ver o guarda que está dentro da barriga: a curva vale para a visão, e não a corda dela.
    expect(visto({ ...curva, tokens: [ficha('da-ana', 600, 700), ficha('guarda', 600, 450)] }).tokens).toHaveLength(2)
  })

  it('lembrança: o que ela já viu fica, sem a conta da curva; a Bia, que não viu, não recebe nada', () => {
    const comBia = { ...curva, tokens: [ficha('da-ana', 100, 1100), ficha('da-bia', 100, 100)] }
    const lembrado = createExploration(comBia)
    markRings(lembrado, [[{ x: 150, y: 250 }, { x: 600, y: 250 }, { x: 600, y: 650 }, { x: 150, y: 650 }]])
    // A memória é o que já saiu para ela: os pedaços que ela viu quando esteve encostada no lado esquerdo.
    const jaSaiu = new Set(visto({ ...curva, tokens: [ficha('da-ana', 260, 640)] }, 'ana', 160).walls.map(naLinha))
    const memoria = { ...planOfWholeMap(comBia), walls: new Map(curva.walls.filter((w) => jaSaiu.has(naLinha(w))).map((w) => [w.id, w])) }
    const daAna = filterMapForPlayer(comBia, 'ana', DONAS, 100, lembrado, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, memoria).map
    const chegaram = daAna.walls.filter((w) => pedacosDe(curva).includes(naLinha(w)))
    expect(chegaram.length).toBeGreaterThan(2)
    expect(chegaram.length).toBeLessThan(pedacosDe(curva).length / 2)
    expect(JSON.stringify(daAna)).not.toContain('curva')
    expect(visto(comBia, 'bia', 100).walls.filter((w) => pedacosDe(curva).includes(naLinha(w)))).toEqual([])
  })

  it('porta na curva: fechada tapa; aberta mostra o outro lado; sala secreta e zona oculta com lado curvo não saem', () => {
    const comPorta = porPortaNaCurva(curva, 'arco', { x: 600, y: 300 }, 60, PORTA)
    expect(visto(comPorta).tokens).toHaveLength(1)
    expect(visto(comPorta).walls.filter((w) => w.door !== null)).toHaveLength(1)
    const aberta = { ...comPorta, walls: comPorta.walls.map((w) => (w.door === null ? w : { ...w, door: { ...PORTA, open: true } })) }
    expect(visto(aberta).tokens.map((t) => t.id)).toContain('guarda')

    const pontos = [{ x: 200, y: 200 }, { x: 1000, y: 200 }, { x: 1000, y: 600 }, { x: 200, y: 600 }]
    const secreta: Region = { id: 'secreta', points: pontos, tag: '', fillColor: '#123456', fillPattern: 'solid', data: {}, secret: true, room: { shape: 'rect', name: 'Cofre' } }
    const comSala = curvarParede(mesa({ regions: [secreta], walls: pontos.map((p, i) => parede(i === 2 ? 'arco' : `s${i}`, p.x, p.y, pontos[(i + 1) % 4].x, pontos[(i + 1) % 4].y, { regionId: 'secreta', regionEdgeIndex: i })), tokens: [ficha('da-ana', 600, 1000)] }), 'arco', [{ x: 600, y: 800 }])
    const pacote = visto(comSala)
    expect(pacote.regions).toEqual([])
    expect(pacote.walls).toEqual([])
    expect(JSON.stringify(pacote)).not.toMatch(/Cofre|secreta/)
    const naZona = { ...curva, concealZones: [{ id: 'z', name: 'Zona', points: [{ x: 100, y: 250 }, { x: 1100, y: 250 }, { x: 1100, y: 620 }, { x: 100, y: 620 }], revealed: false }] }
    expect(visto(naZona).walls.filter((w) => pedacosDe(curva).includes(naLinha(w)))).toEqual([])
  })

  it('porta secreta na curva: o pacote é o da mesma curva sem porta nenhuma, na parede solta e na Sala, na tela e na lembrança', () => {
    const pontos = [{ x: 200, y: 600 }, { x: 1000, y: 600 }, { x: 1000, y: 1000 }, { x: 200, y: 1000 }]
    const sala: Region = { id: 'sala', points: pontos, tag: '', fillColor: '#123456', fillPattern: 'solid', data: {}, room: { shape: 'rect', name: 'Salão' } }
    const naSala = curvar(mesa({ regions: [sala], walls: pontos.map((p, i) => parede(i === 0 ? 'arco' : `s${i}`, p.x, p.y, pontos[(i + 1) % 4].x, pontos[(i + 1) % 4].y, { regionId: 'sala', regionEdgeIndex: i })), tokens: [ficha('da-ana', 600, 700)] }))
    for (const lisa of [curva, naSala]) {
      const comSegredo = porPortaNaCurva(lisa, 'arco', { x: 600, y: 300 }, 60, { ...PORTA, secret: true, open: true })
      expect(comSegredo.walls.some((w) => w.door !== null)).toBe(true)
      expectQuaseIgual(semIds(visto(comSegredo)), semIds(visto(lisa)))
      const lembrar = (m: MapData): string => [...planOfWholeMap(m).walls.values()].map(naLinha).join('\n')
      expectQuaseIgual(lembrar(comSegredo), lembrar(lisa))
    }
  })
})
