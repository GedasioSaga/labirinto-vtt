/**
 * O NÚMERO DE VERSÃO POR CONEXÃO NA PÁGINA DA JOGADORA (R0.2b de `docs/planos/imersao/ROTINA-ARQUITETURA.md`, §4
 * item 2). O mestre passou a dar a cada conexão o seu `rev`, que só sobe quando sai uma tela para ela: o tique da
 * gente escondida já não pula o número. A página não mudou (ela só confere se a `base` é a última tela que recebeu,
 * `telaDoMestre.ts`), e aqui ela é a de verdade, ligada ao mestre de verdade: depois de 3 envios em que nada muda
 * para a Ana (a gente e uma ficha com vida andando na sala secreta), o patch seguinte chega com `rev = base + 1`, a
 * página o aplica e não pede a tela inteira.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { mulberry32 } from '../../lib/dados3d/acaso'
import { createEmptyMap } from '../../lib/mapFactory'
import type { Figurante } from '../../lib/vida/tipos'
import { createHostSession, type HostResult, type HostWorld } from '../../net/hostSession'
import type { HostMessage } from '../../net/protocol'
import type { MapData, Region, RegionPoint, Token } from '../../types/map'
import { createPlayerConnection, type PlayerConnection, type SocketLike } from '../playerConnection'

const CODE = 'REV001'
const CLIENTE = 'c-ana'
const GRID = 50
const RAIO = 700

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

const retangulo = (minX: number, minY: number, maxX: number, maxY: number): RegionPoint[] => [
  { x: minX, y: minY },
  { x: maxX, y: minY },
  { x: maxX, y: maxY },
  { x: minX, y: maxY },
]
const sala = (id: string, points: RegionPoint[], extra: Partial<Region> = {}): Region => ({ id, points, tag: '', fillColor: '#1e8c8c', fillPattern: 'solid', data: {}, room: { shape: 'rect', name: `Sala ${id}` }, ...extra })
const ficha = (id: string, x: number, y: number, extra: Partial<Token> = {}): Token => ({ id, characterId: null, name: `nome-${id}`, x, y, size: 1, image: null, ...extra })
const figurante = (id: number, area: string, x: number, y: number): Figurante => ({ id, area, x, y, ang: 0, angAlvo: null, vel: 1.2, alvo: null, caminho: null, proximo: 0, aguardando: false, esperaAte: 0, desisteEm: 0 })

/** A praça com o cofre (sala secreta) colado nela: a visão da Ana passa por cima dele, e só o segredo o protege. */
function praca(passo: number, anaX: number): MapData {
  return {
    ...createEmptyMap('m-praca', 'Praça', 40, 16, GRID),
    floor: [{ id: 'chao', shape: { kind: 'rect', cx: 1000, cy: 400, w: 2000, h: 800 }, op: 'add', modifiers: {} }],
    regions: [sala('r-praca', retangulo(50, 50, 1150, 750)), sala('r-cofre', retangulo(1150, 300, 1350, 500), { secret: true })],
    tokens: [ficha('f-ana', anaX, 400), ficha('vida-cofre', 1200 + 10 * passo, 400, { vida: { sala: 'r-cofre' } })],
    gente: [{ id: 'g-cofre', sala: 'r-cofre', quantidade: 2 }],
  }
}

function mesa() {
  let ids = 0
  const host = createHostSession({ code: CODE, visionRadius: RAIO, now: () => Date.now(), randomId: () => `id-${(ids += 1)}`, patchMinSnapshotLength: 0, sorteDaGente: mulberry32(7) })
  let mapa = praca(0, 700)
  let gente: Figurante[] = []
  const mundo = (): HostWorld => ({ open: { sceneId: 'praca', name: 'Praça', map: mapa, ...(gente.length > 0 ? { gente } : {}) }, background: [] })
  const socket = new SocketDaMesa()
  const recebidas: HostMessage[] = []
  const entrega = (r: HostResult): void => {
    for (const { clientId, msg } of r.outbound) {
      if (clientId !== CLIENTE) continue
      recebidas.push(msg)
      socket.recebe(JSON.stringify(msg))
    }
  }
  /** O que a página mandou chega ao mestre, e a resposta volta (até a página se calar). Devolve o que ela mandou. */
  const escoa = (): string[] => {
    const mandou: string[] = []
    for (let texto = socket.saida.shift(); texto !== undefined; texto = socket.saida.shift()) {
      mandou.push(texto)
      entrega(host.handleMessage(CLIENTE, texto, mundo()))
    }
    return mandou
  }
  const pagina: PlayerConnection = createPlayerConnection({ url: 'ws://host/ws', code: CODE, name: 'Ana', storage: null, createSocket: () => socket })
  socket.abre()
  escoa()
  const welcome = recebidas.find((msg) => msg.type === 'welcome')
  if (welcome?.type !== 'welcome') throw new Error('esperava welcome')
  entrega(host.assignToken(welcome.playerId, 'f-ana'))
  entrega(host.broadcast(mundo()))
  escoa()
  return {
    pagina,
    /** Um envio do mestre: o mapa e a gente deste passo. Devolve o que saiu para a Ana e o que a página mandou de volta. */
    difunde(passo: number, anaX: number): { recebeu: HostMessage[]; mandou: string[] } {
      vi.advanceTimersByTime(200)
      mapa = praca(passo, anaX)
      gente = [figurante(1, 'g-cofre', 1200 + 5 * passo, 350), figurante(2, 'g-cofre', 1300 - 5 * passo, 450)]
      const antes = recebidas.length
      entrega(host.broadcast(mundo()))
      const mandou = escoa()
      return { recebeu: recebidas.slice(antes), mandou }
    },
  }
}

describe('página da jogadora: o patch depois do segredo andando (R0.2b)', () => {
  beforeEach(() => {
    vi.useFakeTimers()
    vi.setSystemTime(1_000_000)
  })
  afterEach(() => {
    vi.useRealTimers()
  })

  it('3 envios sem mudança para ela e 1 com: o patch chega com rev = base + 1, é aplicado e não pede a tela inteira', () => {
    const m = mesa()
    const base = m.pagina.getState().rev
    expect(m.pagina.getState().map?.tokens.find((t) => t.id === 'f-ana')?.x).toBe(700)
    // A gente e a ficha com vida andam no cofre: nada sai para a Ana.
    for (const passo of [1, 2, 3]) expect(m.difunde(passo, 700).recebeu, `envio ${passo}`).toEqual([])
    const { recebeu, mandou } = m.difunde(4, 760)
    expect(recebeu.map((msg) => msg.type)).toEqual(['patch'])
    const [patch] = recebeu
    if (patch?.type !== 'patch') throw new Error('esperava patch')
    expect(patch.base).toBe(base)
    expect(patch.rev).toBe(base + 1)
    // A página aplicou em cima da tela dela, sem pedir a inteira.
    expect(m.pagina.getState().rev).toBe(patch.rev)
    expect(m.pagina.getState().map?.tokens.find((t) => t.id === 'f-ana')?.x).toBe(760)
    expect(mandou.filter((texto) => texto.includes('"view.resync"'))).toEqual([])
    // E o seguinte também encaixa.
    const seguinte = m.difunde(5, 800).recebeu
    expect(seguinte.map((msg) => (msg.type === 'patch' ? [msg.base, msg.rev] : msg.type))).toEqual([[patch.rev, patch.rev + 1]])
    expect(m.pagina.getState().rev).toBe(patch.rev + 1)
  })
})
