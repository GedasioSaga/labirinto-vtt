import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createEmptyMap } from '../lib/mapFactory'
import { useToastStore } from '../stores/toastStore'
import type { Pin, Token } from '../types/map'
import type { AppliedTransfer, HostWorld } from './hostSession'
import { createHostBridge } from './hostBridge'
import type { HostMessage } from './protocol'

/**
 * VIAJAR JUNTO (G10) do lado da ponte: o aviso do pedido ganha "Deixar ir com
 * quem está perto (N)" só com alguém perto, e o clique leva cada um pela mesma
 * conclusão do "Deixar ir" (store primeiro, depois o "Você chegou").
 */

const ROOM = { code: 'AB12CD', urls: ['http://192.168.0.2:7777'], qrSvg: '<svg/>' }
const TOGETHER = /com quem está perto/

/** Salão (aberto) e Cripta (de fundo). `pos` diz onde cada ficha está no Salão; quem viajou sai dele. */
async function mesa(pos: Record<string, { x: number; y: number }>) {
  const naCripta = new Map<string, { x: number; y: number }>()
  const ficha = (id: string, p: { x: number; y: number }): Token => ({ id, characterId: null, name: id, x: p.x, y: p.y, size: 1, image: null })
  const escada = (id: string, x: number, y: number, sceneId: string, pinId: string): Pin => ({ id, x, y, kind: 'viagem', description: 'Escada', image: null, destino: { sceneId, pinId } })
  const world = (): HostWorld => ({
    open: {
      sceneId: 'cena-a',
      name: 'Salão',
      map: {
        ...createEmptyMap('mapa-a', 'A', 40, 10, 50),
        tokens: Object.entries(pos).filter(([id]) => !naCripta.has(id)).map(([id, p]) => ficha(id, p)),
        pins: [escada('escada-a', 525, 275, 'cena-b', 'escada-b')],
      },
    },
    background: [
      {
        sceneId: 'cena-b',
        name: 'Cripta',
        map: { ...createEmptyMap('mapa-b', 'B', 40, 10, 50), tokens: [...naCripta].map(([id, p]) => ficha(id, p)), pins: [escada('escada-b', 1025, 275, 'cena-a', 'escada-a')] },
      },
    ],
  })
  const applyTransfer = vi.fn((transfer: AppliedTransfer) => {
    naCripta.set(transfer.tokenId, { x: transfer.x, y: transfer.y })
    return true
  })
  const handlers = new Map<string, (event: { payload: unknown }) => void>()
  const invoke = vi.fn(async (cmd: string, _args?: unknown) => (cmd === 'net_start_room' ? ROOM : undefined))
  const listen = vi.fn(async (name: string, handler: (event: { payload: unknown }) => void) => {
    handlers.set(name, handler)
    return vi.fn()
  })
  const bridge = createHostBridge({
    invoke,
    listen,
    getMap: () => world().open.map,
    getWorld: world,
    applyMove: vi.fn(),
    applyDoor: vi.fn(),
    applyTransfer,
    onPlayersChange: vi.fn(),
    now: () => 0,
  })
  const emit = (payload: unknown) => {
    const handler = handlers.get('net:message')
    if (handler === undefined) throw new Error('sem listener de net:message')
    handler({ payload })
  }
  await bridge.start()
  const entra = (clientId: string, name: string, tokenId: string) => {
    emit({ clientId, msg: { type: 'join', code: ROOM.code, name } })
    const player = bridge.players().find((p) => p.name === name)
    if (player === undefined) throw new Error(`${name} deveria ter entrado`)
    bridge.assignToken(player.playerId, tokenId)
  }
  entra('c1', 'Ana', 'ficha-ana')
  entra('c2', 'Bruno', 'ficha-bruno')
  // Quem mais estiver no Salão entra pela mesma porta (c3, c4...).
  const outros = Object.keys(pos).filter((id) => id !== 'ficha-ana' && id !== 'ficha-bruno')
  outros.forEach((id, i) => entra(`c${i + 3}`, id.replace('ficha-', ''), id))
  const pede = (clientId: string) => emit({ clientId, msg: { type: 'pin.travel.request', pinId: 'escada-a' } })
  const sent = () => invoke.mock.calls.filter((call) => call[0] === 'net_send').map((call) => call[1])
  /** As mensagens que chegaram a UMA tela, na ordem, a partir do envio `desde`. */
  const paraTela = (clientId: string, desde: number): HostMessage[] =>
    sent().slice(desde).flatMap((envio) => {
      const { clientId: destino, msg } = envio as { clientId: string; msg: HostMessage } // o `invoke` de mentira guarda `unknown`; todo `net_send` da ponte tem esta forma
      return destino === clientId ? [msg] : []
    })
  return { pede, sent, paraTela, applyTransfer, naCripta }
}

const avisoDe = (nome: string) => useToastStore.getState().toasts.find((t) => t.text.startsWith(`${nome} quer passar`))

describe('hostBridge: "Deixar ir com quem está perto"', () => {
  beforeEach(() => {
    useToastStore.setState({ toasts: [] })
  })

  it('sem ninguém perto, o aviso não oferece o botão', async () => {
    const m = await mesa({ 'ficha-ana': { x: 475, y: 325 }, 'ficha-bruno': { x: 625, y: 325 } })
    m.pede('c1')
    expect(avisoDe('Ana')?.actions?.map((a) => a.label)).toEqual(['Deixar ir', 'Não'])
  })

  it('com Bruno perto: o botão diz (1), leva os dois e cada um lê a chegada; o pedido de Bruno sai da tela junto', async () => {
    const m = await mesa({ 'ficha-ana': { x: 475, y: 325 }, 'ficha-bruno': { x: 575, y: 325 } })
    m.pede('c1')
    m.pede('c2')
    const botao = avisoDe('Ana')?.actions?.find((a) => TOGETHER.test(a.label))
    if (botao === undefined) throw new Error('o aviso de Ana deveria oferecer ir com quem está perto')
    expect(botao.label).toBe('Deixar ir com quem está perto (1)')
    const antes = m.sent().length
    botao.run()
    expect(m.applyTransfer.mock.calls.map(([t]) => t.tokenId)).toEqual(['ficha-ana', 'ficha-bruno'])
    const depois = m.sent().slice(antes)
    expect(depois).toContainEqual({ clientId: 'c1', msg: { type: 'scene.changed' } })
    expect(depois).toContainEqual({ clientId: 'c2', msg: { type: 'scene.changed' } })
    // Nenhum nome de cena ao jogador.
    expect(JSON.stringify(depois)).not.toMatch(/Cripta|Salão/)
    const [ana, bruno] = [...m.naCripta.values()]
    expect(`${ana.x}|${ana.y}`).not.toBe(`${bruno.x}|${bruno.y}`)
    expect(avisoDe('Ana')).toBeUndefined()
    expect(avisoDe('Bruno')).toBeUndefined()
  })

  // 0.6.39: antes, a tela era mandada depois de mover só quem pediu. A sessão via o acompanhante "avisado da
  // Cripta, com a ficha no Salão" e mandava "O mestre levou você", por cima do "Você chegou".
  it.each([1, 2, 3])('%i acompanhante(s): cada um lê "Você chegou" uma vez só, antes da tela nova, e quem fica não recebe ficha de quem foi', async (n) => {
    const perto = [
      { id: 'ficha-bruno', x: 575, y: 325 },
      { id: 'ficha-caio', x: 475, y: 275 },
      { id: 'ficha-davi', x: 525, y: 375 },
    ].slice(0, n)
    const foram = ['ficha-ana', ...perto.map(({ id }) => id)]
    const pos: Record<string, { x: number; y: number }> = { 'ficha-ana': { x: 475, y: 325 }, 'ficha-bruno': { x: 575, y: 325 } }
    for (const { id, x, y } of perto) pos[id] = { x, y }
    // Eva está a 7 casas de Ana: vê o grupo sair e não vai.
    pos['ficha-eva'] = { x: 825, y: 325 }
    const m = await mesa(pos)
    m.pede('c1')
    const antes = m.sent().length
    avisoDe('Ana')?.actions?.find((a) => TOGETHER.test(a.label))?.run()
    expect([...m.naCripta.keys()]).toEqual(foram)

    for (let i = 0; i <= n; i += 1) {
      const recebidas = m.paraTela(`c${i + 1}`, antes)
      expect(recebidas.filter((msg) => msg.type === 'scene.changed')).toEqual([{ type: 'scene.changed' }])
      const telas = recebidas.flatMap((msg, ordem) => (msg.type === 'snapshot' || msg.type === 'delta' ? [{ ordem, mapa: msg.map.id }] : []))
      expect(telas.length).toBeGreaterThan(0)
      expect(telas.every(({ ordem, mapa }) => mapa === 'mapa-b' && ordem > recebidas.findIndex((msg) => msg.type === 'scene.changed'))).toBe(true)
    }
    const daEva = m.paraTela(`c${n + 2}`, antes)
    const fichasDaEva = daEva.flatMap((msg) => (msg.type === 'snapshot' || msg.type === 'delta' ? msg.map.tokens.map((ficha) => ficha.id) : []))
    expect(fichasDaEva).toContain('ficha-eva')
    expect(fichasDaEva.filter((id) => foram.includes(id))).toEqual([])
    expect(daEva.some((msg) => msg.type === 'scene.changed')).toBe(false)
  })

  it('a ficha que a store não moveu: só ela fica, com a recusa de sempre, e os outros chegam', async () => {
    const m = await mesa({ 'ficha-ana': { x: 475, y: 325 }, 'ficha-bruno': { x: 575, y: 325 } })
    m.pede('c1')
    const antes = m.sent().length
    const mover = m.applyTransfer.getMockImplementation()
    m.applyTransfer.mockImplementation((transfer) => transfer.tokenId !== 'ficha-bruno' && mover?.(transfer) === true)
    avisoDe('Ana')?.actions?.find((a) => TOGETHER.test(a.label))?.run()
    expect([...m.naCripta.keys()]).toEqual(['ficha-ana'])
    expect(m.paraTela('c1', antes).filter((msg) => msg.type === 'scene.changed')).toEqual([{ type: 'scene.changed' }])
    expect(m.paraTela('c2', antes)).toContainEqual({ type: 'pin.travel.rejected', reason: 'unavailable' })
    expect(m.paraTela('c2', antes)).not.toContainEqual({ type: 'scene.changed' })
  })
})
