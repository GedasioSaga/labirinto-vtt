/**
 * AS BASES NO CÉU NA SESSÃO (30/12/2026). Duas mesas iguais, uma com o que o mestre esconde encostado na plataforma (a ponte, a tinta ou a
 * sala na zona oculta; a sala secreta), a outra sem nada ali: a Ana anda até a beira, tenta passar por onde ele está e volta. Toda mensagem
 * que sai tem de ser a mesma, e a resposta é a da beira. Aberto o lugar, ele leva. E, no escuro, a plataforma que ela nunca viu não sai em
 * mensagem nenhuma, nem muda o que ouve quem dirige um carro até a beira da que está vendo.
 */
import { beforeEach, describe, expect, it } from 'vitest'
import { createEmptyMap } from '../lib/mapFactory'
import { useMapStore } from '../stores/mapStore'
import type { FloorPiece, FloorShape, MapData, Region, Token } from '../types/map'
import { createHostSession, type HostResult } from './hostSession'
import { hostPlayerChanges } from './playerChanges'
import type { HostMessage } from './protocol'

const G = 50
const CODIGO = 'CEU030'

const peca = (id: string, shape: FloorShape, extra: Partial<FloorPiece> = {}): FloorPiece => ({ id, op: 'add', modifiers: {}, shape, flutua: { cara: 'ferro', altura: 60 }, material: 'ferro-rebitado-latao', ...extra })
const redonda = (id: string, x: number, y: number, raio: number): FloorPiece => peca(id, { kind: 'ellipse', cx: x * G, cy: y * G, rx: raio * G, ry: raio * G })
/** Até x 17 em y 10: a cabeceira redonda de cá pousa na beira da plataforma da Ana (x 9,6), e a de lá, na escondida. */
const PONTE = peca('segredo-ponte', { kind: 'corridor', points: [{ x: 10.6 * G, y: 10 * G, width: 2 * G }, { x: 17 * G, y: 10 * G, width: 2 * G }] }, { flutua: { cara: 'ponte' } })

const sala = (id: string, x: number, y: number, x2: number, y2: number, extra: Partial<Region> = {}): Region => ({
  id,
  points: [{ x: x * G, y: y * G }, { x: x2 * G, y: y * G }, { x: x2 * G, y: y2 * G }, { x: x * G, y: y2 * G }],
  tag: '',
  fillColor: '#555555',
  fillPattern: 'solid',
  data: {},
  room: { shape: 'rect', name: id },
  ...extra,
})
/** O que o mestre esconde encostado na plataforma da Ana: os três primeiros na zona oculta, a leste; a sala secreta, ao sul, fora dela. */
const SEGREDOS = {
  ponte: { floor: [redonda('segredo-de-la', 20, 10, 4), PONTE] },
  tinta: { texturas: [{ id: 'segredo-tinta', tipo: 'pincel', textura: 'grama', forca: 1, raio: 3 * G, pontos: [12, 14, 16, 18, 20].map((x) => ({ x: x * G, y: 10 * G })) }] },
  sala: { regions: [sala('segredo-sala', 9.5, 6, 22, 14)] },
  secreta: { regions: [sala('segredo-sala', 2, 13.5, 10, 20, { secret: true })] },
} satisfies Record<string, Partial<Pick<MapData, 'floor' | 'texturas' | 'regions'>>>
type Segredo = keyof typeof SEGREDOS

/** Um carrinho de duas casas com a Ana ao volante, no meio da plataforma dela, virado para o leste. */
const CARRO: Token = {
  id: 'carro', characterId: null, name: 'carro', x: 6 * G, y: 10 * G, size: 1, image: null, rotation: 90, veiculo: { lugares: 1, passageiros: ['ana'], motorista: 'ana' },
  corpo: { objeto: { id: 'carro', src: '', x: 6 * G, y: 10 * G, width: G, height: 2 * G, rotation: 90, linkedMapPath: null } },
}

function abrirMesa({ segredo, escuro = false, longe = escuro, carro = false }: { segredo?: Segredo; escuro?: boolean; longe?: boolean; carro?: boolean } = {}) {
  const escondido: Partial<Pick<MapData, 'floor' | 'texturas' | 'regions'>> = segredo === undefined ? {} : SEGREDOS[segredo]
  let [n, agora] = [0, 1_000_000]
  const recados: { para: string; msg: HostResult['outbound'][number]['msg'] }[] = []
  useMapStore.getState().loadMap({
    ...createEmptyMap('m', 'Base', 60, 24, G),
    offFloor: 'free',
    dark: escuro,
    ladoDeFora: { paisagem: 'nuvens', altura: 'media' },
    ...escondido,
    floor: [redonda('de-ca', 6, 10, 4), ...(escondido.floor ?? []), ...(longe ? [redonda('nunca-vista', 50, 9, 7)] : [])],
    concealZones: [{ id: 'z', name: 'zona', revealed: false, points: [{ x: 10 * G, y: 4 * G }, { x: 26 * G, y: 4 * G }, { x: 26 * G, y: 16 * G }, { x: 10 * G, y: 16 * G }] }],
    tokens: [{ id: 'ana', characterId: null, name: 'ana', x: 6 * G, y: 10 * G, size: 1, image: null, playerCharacter: true }, ...(carro ? [CARRO] : [])],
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
  const anda = (x: number, y: number, trilha?: readonly (readonly number[])[]): HostMessage | undefined => {
    agora += 1000
    const feito = s.handleMessage('ana', JSON.stringify({ type: 'token.move', reqId: 'm', tokenId: 'ana', x: x * G, y: y * G, trilha }), mapa())
    guarda(feito)
    if (feito.applyMove !== undefined) hostPlayerChanges.applyMove(feito.applyMove.tokenId, feito.applyMove.x, feito.applyMove.y, feito.applyMove.sceneId, feito.applyMove.rumo)
    guarda(s.broadcast(mapa()))
    return feito.outbound.find((o) => o.clientId === 'ana')?.msg
  }
  const abrirOSegredo = (): void => {
    const map = mapa()
    useMapStore.getState().loadMap({ ...map, regions: map.regions.map((r) => ({ ...r, secret: false })), concealZones: map.concealZones.map((z) => ({ ...z, revealed: true })) })
    guarda(s.broadcast(mapa()))
  }
  const onde = (): number[][] => mapa().tokens.map((t) => [Math.round(t.x / G), Math.round(t.y / G)])
  return { recados, anda, abrirOSegredo, onde }
}

describe('as bases no céu na sessão', () => {
  beforeEach(() => useMapStore.getState().loadMap(createEmptyMap('vazio', 'Vazio', 10, 10, G)))

  it.each([
    ['ponte', [18, 10]],
    ['tinta', [18, 10]],
    ['sala', [18, 10]],
    ['secreta', [6, 17]],
  ] as const)('%s que ela não pode ver responde como beira, sem uma letra de diferença; aberto o lugar, leva', (oQue, la) => {
    const passeio = (segredo?: Segredo) => {
      const mesa = abrirMesa({ segredo })
      const respostas = ([[8.5, 10], [13, 10], [18, 10], [8.8, 11], [12, 12], [6, 13], [6, 17], [6, 7]] as const).map(([x, y]) => mesa.anda(x, y))
      return { mesa, respostas, ditas: JSON.stringify(mesa.recados) }
    }
    // A store é uma só: a mesa que segue adiante é a que abre por último.
    const sem = passeio()
    const com = passeio(oQue)
    expect(com.respostas).toEqual(sem.respostas)
    expect(com.ditas).toBe(sem.ditas)
    expect(com.ditas).not.toContain('segredo')
    expect(com.mesa.onde(), 'ela não saiu da plataforma').toEqual([[6, 7]])

    com.mesa.abrirOSegredo()
    com.mesa.anda(la[0] === 6 ? 6 : 8, 10)
    com.mesa.anda(la[0], la[1])
    expect(com.mesa.onde(), 'agora dá para passar').toEqual([[...la]])
  })

  it('no escuro, a plataforma que ela nunca viu não sai em mensagem nenhuma', () => {
    const mesa = abrirMesa({ escuro: true })
    mesa.anda(8, 10)
    mesa.anda(6, 12)
    const ditas = JSON.stringify(mesa.recados)
    expect(ditas).toContain('de-ca')
    expect(ditas).not.toContain('nunca-vista')
  })

  it('quem dirige ouve o mesmo "abismo" na beira que está vendo, com ou sem uma plataforma maior que ela nunca viu', () => {
    const ateABeira = (longe: boolean) => {
      const mesa = abrirMesa({ carro: true, longe })
      const resposta = mesa.anda(13, 10, Array.from({ length: 15 }, (_, i) => [(6 + i / 2) * G, 10 * G, 90]))
      return { resposta, ditas: JSON.stringify(mesa.recados) }
    }
    const [so, comLonge] = [ateABeira(false), ateABeira(true)]
    expect(so.resposta).toMatchObject({ type: 'token.move.accepted', parou: 'abismo' })
    expect(comLonge).toEqual(so)
  })
})
