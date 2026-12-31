/**
 * O QUE A LAVA QUE FERE, O VULCÃO E A ÁGUA VIVA CONTAM À JOGADORA (31/12/2026): do dano, da alavanca e da erupção solta à mão, nada; do jeito novo da
 * água, só onde ela passou de novo.
 */
import { describe, expect, it } from 'vitest'
import { createEmptyMap } from '../lib/mapFactory'
import { VIVA_DE_FABRICA } from '../lib/agua/viva'
import type { Agua, MapData, Prop } from '../types/map'
import { createHostSession, type HostSession } from './hostSession'
import type { HostMessage } from './protocol'

const G = 50
const LAGO: Agua = { id: 'lago', tipo: 'lago', liquido: 'lava', cor: '#d9541e', reto: true, pontos: [[8, 8], [14, 8], [14, 14], [8, 14]].map(([x, y]) => ({ x: x * G, y: y * G })) }
const DANO = { ligado: true, quanto: 7, aCadaS: 10 }
const ALAVANCA: Prop = { id: 'alavanca', src: '', x: 5 * G, y: 5 * G, width: G, height: G, linkedMapPath: null, mobilia: 'alavanca' }

const cena = (aguas: Agua[], extra: Partial<MapData> = {}): MapData => ({ ...createEmptyMap('m', 'M', 60, 24, G), offFloor: 'free', tokens: [{ id: 'ana', characterId: null, name: 'ana', x: 5 * G, y: 10 * G, size: 1, image: null }], aguas, ...extra })
const longe = (map: MapData): MapData => ({ ...map, tokens: map.tokens.map((t) => ({ ...t, x: 55 * G })) })

function abrir(mapa: MapData): { s: HostSession; chegou: HostMessage[] } {
  let n = 0
  const s = createHostSession({ code: 'CD12AB', visionRadius: 400, now: () => 0, randomId: () => `id-${(n += 1)}`, patchMinSnapshotLength: 0 })
  const chegou = s.handleMessage('ana', { type: 'join', code: 'CD12AB', name: 'ana' }, mapa).outbound.map((o) => o.msg)
  const [welcome] = chegou
  if (welcome?.type !== 'welcome') throw new Error('esperava welcome')
  s.assignToken(welcome.playerId, 'ana')
  return { s, chegou }
}
const fio = (...mapas: MapData[]): HostMessage[] => {
  const { s, chegou } = abrir(mapas[0])
  return [...chegou, ...mapas.flatMap((m) => s.broadcast(m).outbound.map((o) => o.msg))]
}
const tela = (...mapas: MapData[]): MapData => {
  const vista = fio(...mapas).flatMap((m) => (m.type === 'snapshot' ? [m.map] : [])).at(-1)
  if (vista === undefined) throw new Error('esperava snapshot')
  return vista
}

describe('a lava que fere e a água viva no fio', () => {
  it('o dano, a alavanca do vulcão e a troca de um só dos dois não mudam nada do que ela recebe, à vista ou longe', () => {
    const [calma, fere] = [cena([LAGO]), cena([{ ...LAGO, dano: DANO }])]
    const comEfeito = (map: MapData): MapData => ({ ...map, props: [{ ...ALAVANCA, automacao: { modo: 'alterna', efeitos: [{ id: 'e1', ligado: true, tipo: 'vulcao', valor: 'soltar', alvo: '0:r1', voltaAoRepetir: true }] } as unknown as Prop['automacao'] }] })
    const semEfeito = (map: MapData): MapData => ({ ...map, props: [{ ...ALAVANCA, automacao: { modo: 'alterna', efeitos: [{ id: 'e1', ligado: true, tipo: 'estado', valor: 'x', alvo: 'y', voltaAoRepetir: true }] } as unknown as Prop['automacao'] }] })
    expect(tela(calma).aguas).toHaveLength(1)
    expect(fio(fere)).toEqual(fio(calma))
    expect(fio(calma, fere, longe(fere), longe(calma))).toEqual(fio(calma, calma, longe(calma), longe(calma)))
    expect(JSON.stringify(fio(fere, longe(fere)))).not.toContain('dano')
    expect(fio(comEfeito(calma))).toEqual(fio(semEfeito(calma)))
    expect(JSON.stringify(fio(comEfeito(calma)))).not.toContain('vulcao')
  })

  it('a água que o mestre deixou viva enquanto ela estava longe só muda na tela dela quando ela volta', () => {
    const rio: Agua = { id: 'rio', tipo: 'rio', cor: '#4b87a8', largura: 3, pontos: [{ x: 9 * G, y: 2 * G }, { x: 9 * G, y: 20 * G }] }
    const [antes, viva] = [cena([rio]), cena([{ ...rio, ...VIVA_DE_FABRICA }])]
    const veios = (map: MapData): number | undefined => map.aguas?.find((a) => a.veios !== undefined)?.veios
    expect(tela(antes, longe(antes), longe(viva)).aguas?.length).toBeGreaterThan(0)
    expect(veios(tela(antes, longe(antes), longe(viva)))).toBeUndefined()
    expect(veios(tela(antes, longe(antes), longe(viva), viva))).toBe(VIVA_DE_FABRICA.veios)
  })
})
