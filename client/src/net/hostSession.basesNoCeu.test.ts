/**
 * AS BASES NO CÉU NA SESSÃO (30/12/2026). Duas mesas iguais, uma com a ponte e a plataforma que o mestre esconde na zona oculta, a outra sem
 * nada ali: a Ana anda até a beira, tenta passar por onde a ponte está e volta. Toda mensagem que sai tem de ser a mesma, e a resposta é a da
 * beira. Aberta a zona, a ponte leva. E, no escuro, a plataforma que ela nunca viu não sai em mensagem nenhuma.
 */
import { beforeEach, describe, expect, it } from 'vitest'
import { createEmptyMap } from '../lib/mapFactory'
import { useMapStore } from '../stores/mapStore'
import type { FloorPiece, FloorShape, MapData } from '../types/map'
import { createHostSession, type HostResult } from './hostSession'
import { hostPlayerChanges } from './playerChanges'
import type { HostMessage } from './protocol'

const G = 50
const CODIGO = 'CEU030'

const peca = (id: string, shape: FloorShape, extra: Partial<FloorPiece> = {}): FloorPiece => ({ id, op: 'add', modifiers: {}, shape, flutua: { cara: 'ferro', altura: 60 }, material: 'ferro-rebitado-latao', ...extra })
const redonda = (id: string, x: number, y: number, raio: number): FloorPiece => peca(id, { kind: 'ellipse', cx: x * G, cy: y * G, rx: raio * G, ry: raio * G })
/** De x 8 a x 17 em y 10: a cabeceira de cá pousa na plataforma da Ana, e a de lá, na escondida. */
const PONTE = peca('segredo-ponte', { kind: 'corridor', points: [{ x: 8 * G, y: 10 * G, width: 2 * G }, { x: 17 * G, y: 10 * G, width: 2 * G }] }, { flutua: { cara: 'ponte' } })

function abrirMesa({ segredo = false, escuro = false }: { segredo?: boolean; escuro?: boolean } = {}) {
  let [n, agora] = [0, 1_000_000]
  const recados: { para: string; msg: HostResult['outbound'][number]['msg'] }[] = []
  useMapStore.getState().loadMap({
    ...createEmptyMap('m', 'Base', 60, 24, G),
    offFloor: 'free',
    dark: escuro,
    ladoDeFora: { paisagem: 'nuvens', altura: 'media' },
    floor: [redonda('de-ca', 6, 10, 4), ...(segredo ? [redonda('segredo-de-la', 20, 10, 4), PONTE] : []), ...(escuro ? [redonda('nunca-vista', 52, 12, 4)] : [])],
    concealZones: [{ id: 'z', name: 'zona', revealed: false, points: [{ x: 11 * G, y: 4 * G }, { x: 26 * G, y: 4 * G }, { x: 26 * G, y: 16 * G }, { x: 11 * G, y: 16 * G }] }],
    tokens: [{ id: 'ana', characterId: null, name: 'ana', x: 6 * G, y: 10 * G, size: 1, image: null, playerCharacter: true }],
  })
  const mapa = (): MapData => useMapStore.getState().map
  const s = createHostSession({ code: CODIGO, visionRadius: 12 * G, now: () => agora, randomId: () => `id-${(n += 1)}` })
  const guarda = ({ outbound }: Pick<HostResult, 'outbound'>): void => {
    for (const { clientId, msg } of outbound) recados.push({ para: clientId, msg })
  }
  const r = s.handleMessage('ana', { type: 'join', code: CODIGO, name: 'ana' }, mapa())
  const welcome = r.outbound.find((o) => o.msg.type === 'welcome')?.msg
  if (welcome?.type !== 'welcome') throw new Error('esperava welcome')
  guarda(r)
  s.assignToken(welcome.playerId, 'ana')
  guarda(s.broadcast(mapa()))
  /** Anda em linha reta até a casa e devolve o que ela ouve: a posição aceita, ou o motivo. */
  const anda = (x: number, y: number): HostMessage | undefined => {
    agora += 1000
    const feito = s.handleMessage('ana', JSON.stringify({ type: 'token.move', reqId: 'm', tokenId: 'ana', x: x * G, y: y * G }), mapa())
    guarda(feito)
    if (feito.applyMove !== undefined) hostPlayerChanges.applyMove(feito.applyMove.tokenId, feito.applyMove.x, feito.applyMove.y, feito.applyMove.sceneId, feito.applyMove.rumo)
    guarda(s.broadcast(mapa()))
    return feito.outbound.find((o) => o.clientId === 'ana')?.msg
  }
  const abrirAZona = (): void => {
    const map = mapa()
    useMapStore.getState().loadMap({ ...map, concealZones: map.concealZones.map((z) => ({ ...z, revealed: true })) })
    guarda(s.broadcast(mapa()))
  }
  const onde = (): number[] => mapa().tokens.map((t) => Math.round(t.x / G))
  return { recados, anda, abrirAZona, onde }
}

describe('as bases no céu na sessão', () => {
  beforeEach(() => useMapStore.getState().loadMap(createEmptyMap('vazio', 'Vazio', 10, 10, G)))

  it('a ponte escondida responde como beira, sem uma letra de diferença; aberta a zona, ela leva', () => {
    const passeio = (segredo: boolean) => {
      const mesa = abrirMesa({ segredo })
      const respostas = ([[8.5, 10], [13, 10], [18, 10], [8.8, 11], [12, 12], [6, 7]] as const).map(([x, y]) => mesa.anda(x, y))
      return { mesa, respostas, ditas: JSON.stringify(mesa.recados) }
    }
    // A store é uma só: a mesa que segue adiante é a que abre por último.
    const sem = passeio(false)
    const com = passeio(true)
    expect(com.respostas).toEqual(sem.respostas)
    expect(com.ditas).toBe(sem.ditas)
    expect(com.ditas).not.toContain('segredo')
    expect(com.mesa.onde(), 'ela não saiu da plataforma').toEqual([6])

    com.mesa.abrirAZona()
    com.mesa.anda(8, 10)
    com.mesa.anda(18, 10)
    expect(com.mesa.onde(), 'agora a ponte leva até o outro lado').toEqual([18])
  })

  it('no escuro, a plataforma que ela nunca viu não sai em mensagem nenhuma', () => {
    const mesa = abrirMesa({ escuro: true })
    mesa.anda(8, 10)
    mesa.anda(6, 12)
    const ditas = JSON.stringify(mesa.recados)
    expect(ditas).toContain('de-ca')
    expect(ditas).not.toContain('nunca-vista')
  })
})
