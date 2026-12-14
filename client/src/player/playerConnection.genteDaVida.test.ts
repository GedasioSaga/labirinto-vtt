/**
 * GENTE DE FUNDO NA PÁGINA (R0.2a): a página nova avisa que lê a vida e guarda a lista do mestre (`state.gente`) como
 * chegou, pela tela inteira e pelo remendo; ninguém à vista apaga a lista. O desenho é do R0.3: aqui só o estado.
 * O mestre é o de verdade (`createHostSession`); a página também (`createPlayerConnection`).
 */
import { describe, expect, it } from 'vitest'
import { mulberry32 } from '../lib/dados3d/acaso'
import { createEmptyMap } from '../lib/mapFactory'
import type { Figurante } from '../lib/vida/tipos'
import { createHostSession, type HostResult, type HostWorld } from '../net/hostSession'
import type { HostMessage } from '../net/protocol'
import type { FiguranteNoFio } from '../net/protocoloDaVida'
import type { MapData, RegionPoint } from '../types/map'
import { createPlayerConnection, type SocketLike } from './playerConnection'

const CODE = 'VIDA02'
const GRID = 50

class SocketDaMesa implements SocketLike {
  readyState = 0
  saida: string[] = []
  onopen: ((event: Event) => void) | null = null
  onmessage: ((event: MessageEvent) => void) | null = null
  onclose: ((event: CloseEvent) => void) | null = null
  onerror: ((event: Event) => void) | null = null
  send(data: string): void {
    this.saida.push(data)
  }
  close(): void {
    this.readyState = 3
  }
  abre(): void {
    this.readyState = 1
    this.onopen?.(new Event('open'))
  }
  recebe(data: string): void {
    this.onmessage?.(new MessageEvent('message', { data }))
  }
}

const QUADRADO: RegionPoint[] = [
  { x: 50, y: 50 },
  { x: 950, y: 50 },
  { x: 950, y: 750 },
  { x: 50, y: 750 },
]
const PRACA: MapData = {
  ...createEmptyMap('m-praca', 'Praça', 20, 16, GRID),
  floor: [{ id: 'chao', shape: { kind: 'rect', cx: 500, cy: 400, w: 1000, h: 800 }, op: 'add', modifiers: {} }],
  regions: [{ id: 'r-praca', points: QUADRADO, tag: '', fillColor: '#1e8c8c', fillPattern: 'solid', data: {}, room: { shape: 'rect', name: 'Praça' } }],
  tokens: [{ id: 'f-ana', characterId: null, name: 'Ana', x: 500, y: 400, size: 1, image: null }],
  gente: [{ id: 'g-praca', sala: 'r-praca', quantidade: 2 }],
}
const figurante = (id: number, x: number, y: number): Figurante => ({ id, area: 'g-praca', x, y, ang: 0, angAlvo: null, vel: 1.2, alvo: null, caminho: null, proximo: 0, aguardando: false, esperaAte: 0, desisteEm: 0 })

describe('página: a gente de fundo no estado da vista (R0.2a)', () => {
  it('avisa que lê a vida e guarda a lista da tela inteira e do remendo; ninguém à vista apaga', () => {
    let n = 0
    const host = createHostSession({ code: CODE, visionRadius: 700, now: () => Date.now(), randomId: () => `id-${(n += 1)}`, patchMinSnapshotLength: 0, sorteDaGente: mulberry32(5) })
    let gente: readonly Figurante[] = [figurante(1, 300, 300), figurante(2, 600, 500)]
    const mundo = (): HostWorld => ({ open: { sceneId: 'praca', name: 'Praça', map: PRACA, ...(gente.length > 0 ? { gente } : {}) }, background: [] })
    const socket = new SocketDaMesa()
    const pagina = createPlayerConnection({ url: 'ws://host/ws', code: CODE, name: 'Ana', storage: null, createSocket: () => socket })
    const recebidas: HostMessage[] = []
    const entrega = (r: HostResult): void => {
      for (const { msg } of r.outbound) {
        recebidas.push(msg)
        socket.recebe(JSON.stringify(msg))
      }
    }
    const escoa = (): void => {
      for (let texto = socket.saida.shift(); texto !== undefined; texto = socket.saida.shift()) entrega(host.handleMessage('c-ana', texto, mundo()))
    }
    socket.abre()
    escoa()
    const welcome = recebidas.find((m) => m.type === 'welcome')
    if (welcome?.type !== 'welcome') throw new Error('esperava welcome')
    entrega(host.assignToken(welcome.playerId, 'f-ana'))
    entrega(host.broadcast(mundo()))
    escoa()

    const ultimaDoMestre = (): FiguranteNoFio[] | undefined => {
      const m = [...recebidas].reverse().find((r) => (r.type === 'snapshot' || r.type === 'patch') && r.vida !== undefined)
      return m !== undefined && (m.type === 'snapshot' || m.type === 'patch') ? m.vida?.gente : undefined
    }
    expect(pagina.getState().gente).toHaveLength(2)
    expect(pagina.getState().gente).toEqual(ultimaDoMestre())

    // O passo da gente vai no remendo, e a página fica com a lista nova.
    const antes = recebidas.length
    gente = [figurante(1, 320, 300), figurante(2, 600, 520)]
    entrega(host.broadcast(mundo()))
    expect(recebidas.slice(antes).map((m) => m.type)).toEqual(['patch'])
    expect(pagina.getState().gente).toEqual(ultimaDoMestre())
    expect(pagina.getState().gente?.map(([, x, y]) => [x, y])).toEqual(expect.arrayContaining([[102, 96], [192, 166]]))

    // Ninguém mais: o remendo diz lista vazia, e a página fica sem ninguém.
    gente = []
    entrega(host.broadcast(mundo()))
    expect(ultimaDoMestre()).toEqual([])
    expect(pagina.getState().gente).toBeUndefined()
    // A ficha dela segue na tela: a vida não mexeu no resto.
    expect(pagina.getState().map?.tokens.map((t) => t.id)).toEqual(['f-ana'])
  })
})
