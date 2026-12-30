import { describe, expect, it } from 'vitest'
import { createEmptyMap } from '../lib/mapFactory'
import { deserializeMap, serializeMap } from '../lib/mapFile'
import type { MapData, Region, RoomMeta, Token } from '../types/map'
import type { TelhadoDaSala } from '../types/mapa/telhados'
import { createHostSession, type HostWorld } from './hostSession'
import type { HostMessage } from './protocol'

/**
 * A FORMA DO TELHADO pelo PACOTE REAL e pelo ARQUIVO (30/12/2026). De fora, com o teto fechado, a jogadora recebe a mesma
 * forma do mestre. A escolha guardada numa sala sem teto, ou numa sala secreta, não sai em mensagem nenhuma: diria que ali
 * há um telhado. No arquivo, só o mapa que usa o campo ganha o número 56.
 */

const CODE = 'AB12CD'
const DE_VILA: TelhadoDaSala = { forma: 'duasAguas', inclinacao: 40, lucarnas: 2, fumaca: true }
/** A isca: só existe nas salas que a jogadora não pode conhecer. */
const ISCA: TelhadoDaSala = { forma: 'pagode', beiral: 13 }

const ficha: Token = { id: 'heroi', characterId: null, name: 'Heroi', x: 500, y: 700, size: 1, image: null }

function sala(id: string, x: number, room: Partial<RoomMeta>, daRegiao: Partial<Region> = {}): Region {
  const points = [{ x, y: 100 }, { x: x + 200, y: 100 }, { x: x + 200, y: 300 }, { x, y: 300 }]
  return { id, points, tag: '', fillColor: '#654', fillPattern: 'solid', data: {}, room: { shape: 'rect', name: '', ...room }, ...daRegiao }
}

const mapa = (regions: Region[]): MapData => ({ ...createEmptyMap('mapa-vila', 'Vila', 25, 25, 40), tokens: [ficha], regions })

describe('a forma do telhado: a rede e o arquivo', () => {
  it('a jogadora de fora recebe a forma do mestre; sem teto e em sala secreta, nem a palavra', () => {
    const map = mapa([
      sala('casa', 100, { roof: true, chamine: true, telhado: DE_VILA }),
      sala('sem-teto', 400, { telhado: ISCA }),
      sala('secreta', 700, { roof: true, telhado: ISCA }, { secret: true }),
    ])
    const mundo: HostWorld = { open: { sceneId: 'cena', name: 'Vila', map }, background: [] }
    let n = 0
    const s = createHostSession({ code: CODE, visionRadius: 900, now: () => 1_000_000, randomId: () => `id-${(n += 1)}` })
    const entrada = s.handleMessage('c1', { type: 'join', code: CODE, name: 'Ana' }, mundo).outbound
    const bemVinda = entrada[0]?.msg
    if (bemVinda?.type !== 'welcome') throw new Error('esperava welcome')
    s.assignToken(bemVinda.playerId, 'heroi')
    const saida = s.broadcast(mundo).outbound
    const comMapa = saida.map((o) => o.msg).filter((m): m is Extract<HostMessage, { type: 'snapshot' | 'delta' }> => m.type === 'snapshot' || m.type === 'delta')
    const recebida: MapData | undefined = JSON.parse(JSON.stringify(comMapa[comMapa.length - 1] ?? {})).map
    expect(recebida?.regions.find((r) => r.id === 'casa')?.room?.telhado).toEqual(DE_VILA)
    const fio = JSON.stringify([...entrada, ...saida])
    expect(fio, 'a sala sem teto chegou, sem a escolha guardada').toContain('sem-teto')
    expect(fio).not.toContain('pagode')
  })

  it('o mapa sem forma grava como antes; com forma grava o 56 e volta igual', () => {
    const texto = (m: MapData) => serializeMap(m)
    const deAntes = mapa([sala('casa', 100, { roof: true, chamine: true })])
    expect(texto(deserializeMap(texto(deAntes)))).toBe(texto(deAntes))
    expect(texto(deAntes)).not.toContain('versaoDoFormato')
    const comForma = mapa([sala('casa', 100, { roof: true, telhado: DE_VILA })])
    expect(JSON.parse(texto(comForma)).versaoDoFormato).toBe(56)
    expect(deserializeMap(texto(comForma)).regions[0]?.room?.telhado).toEqual(DE_VILA)
  })
})
