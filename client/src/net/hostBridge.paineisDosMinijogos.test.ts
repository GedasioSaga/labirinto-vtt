/**
 * Caracterização (Fase 3): os painéis do fogo, da bolha, da alavanca e do
 * tiro pela ponte — o que cada comando devolve, o que o painel ouve e o que
 * sai pela rede. Gravado no código de antes do corte do `createHostBridge`.
 */
import { afterEach, describe, expect, it, vi } from 'vitest'
import { buildPin, createEmptyMap } from '../lib/mapFactory'
import { minigamePadraoDo } from '../lib/pins'
import type { MapData, Token, Wall } from '../types/map'
import { createHostBridge, type HostBridge } from './hostBridge'
import type { AlavancaAoVivo } from './alavancaNoHost'
import type { BolhaAoVivo } from './bolhaNoHost'
import type { FogoAoVivo } from './fogoNoHost'

const ROOM = { code: 'P41N3L', urls: ['http://192.168.0.2:7777'], qrSvg: '<svg/>' }
const ficha = (id: string, x: number): Token => ({ id, characterId: null, name: id, x, y: 200, size: 1, image: null })
const PORTA: Wall = { id: 'porta-ponte', x1: 900, y1: 0, x2: 900, y2: 1000, blocksLight: true, blocksMove: true, door: { open: false, locked: true, kind: 'normal' } }

function mapa(): MapData {
  const pinos = [
    { ...buildPin('pino-fogo', { x: 300, y: 300 }, 'minigame'), minigame: minigamePadraoDo('fogo') },
    { ...buildPin('pino-bolha', { x: 400, y: 300 }, 'minigame'), minigame: minigamePadraoDo('bolha') },
    { ...buildPin('pino-alavanca', { x: 500, y: 300 }, 'minigame'), portaLigada: PORTA.id, minigame: minigamePadraoDo('alavanca') },
    { ...buildPin('pino-tiro', { x: 600, y: 300 }, 'minigame'), minigame: minigamePadraoDo('tiro') },
  ]
  return { ...createEmptyMap('m', 'Pátio', 1000, 1000, 50), walls: [PORTA], pins: pinos, tokens: [ficha('ficha-gabi', 100), ficha('ficha-ana', 200)] }
}

let aberta: HostBridge | null = null
afterEach(async () => {
  await aberta?.stop()
  aberta = null
})

async function mesa() {
  const map = mapa()
  const handlers = new Map<string, (event: { payload: unknown }) => void>()
  const invoke = vi.fn(async (cmd: string, _args?: unknown) => (cmd === 'net_start_room' ? ROOM : undefined))
  const listen = vi.fn(async (name: string, handler: (event: { payload: unknown }) => void) => {
    handlers.set(name, handler)
    return vi.fn()
  })
  const painel = {
    onFogoChange: vi.fn<(fogo: FogoAoVivo | null) => void>(),
    onBolhaChange: vi.fn<(bolha: BolhaAoVivo | null) => void>(),
    onAlavancaChange: vi.fn<(alavanca: AlavancaAoVivo | null) => void>(),
    onTiroChange: vi.fn(),
    onPescaChange: vi.fn(),
    onJogosDeMesaChange: vi.fn(),
    onDancaChange: vi.fn(),
  }
  const bridge = createHostBridge({ invoke, listen, getMap: () => map, applyMove: vi.fn(), applyDoor: vi.fn(), unlockAndOpenDoor: vi.fn(), applyItems: vi.fn(), ...painel, now: () => 0 })
  const fechada = {
    convidarParaFogo: bridge.convidarParaFogo('pino-fogo', [], 'equipe'),
    comecarFogo: bridge.comecarFogo('normal'),
    convidarParaBolha: bridge.convidarParaBolha('pino-bolha', [], 'equipe'),
    encerrarBolha: bridge.encerrarBolha(),
    convidarParaAlavanca: bridge.convidarParaAlavanca('pino-alavanca', []),
    pausarAlavanca: bridge.pausarAlavanca(),
    convidarParaTiro: bridge.convidarParaTiro('pino-tiro', []),
    encerrarTiro: bridge.encerrarTiro('pino-tiro'),
  }
  await bridge.start()
  aberta = bridge
  const entra = (clientId: string, name: string, tokenId: string): string => {
    handlers.get('net:message')?.({ payload: { clientId, msg: { type: 'join', code: ROOM.code, name } } })
    const player = bridge.players().find((p) => p.name === name)
    if (player === undefined) throw new Error(`${name} deveria ter entrado`)
    bridge.assignToken(player.playerId, tokenId)
    return player.playerId
  }
  const gabi = entra('c-gabi', 'Gabi', 'ficha-gabi')
  const ana = entra('c-ana', 'Ana', 'ficha-ana')
  const tipos = () => invoke.mock.calls.flatMap(([cmd, args]) => (cmd === 'net_send' ? [JSON.stringify(args).match(/"type":"([^"]+)"/)?.[1] ?? '?'] : []))
  const chamadas = (fn: { mock: { calls: unknown[][] } }) => fn.mock.calls.length
  return { bridge, invoke, gabi, ana, painel, fechada, tipos, chamadas }
}

describe('hostBridge: painéis dos minijogos', () => {
  it('sala fechada: todo comando do painel devolve nada', async () => {
    const { fechada, painel, chamadas } = await mesa()
    expect(fechada).toMatchInlineSnapshot(`
      {
        "comecarFogo": false,
        "convidarParaAlavanca": null,
        "convidarParaBolha": null,
        "convidarParaFogo": null,
        "convidarParaTiro": null,
        "encerrarBolha": false,
        "encerrarTiro": false,
        "pausarAlavanca": false,
      }
    `)
    expect(Object.values(painel).map(chamadas)).toMatchInlineSnapshot(`
      [
        0,
        0,
        0,
        0,
        0,
        0,
        0,
      ]
    `)
  })

  it('bolha e fogo: convite, painel e encerrar', async () => {
    const { bridge, invoke, gabi, ana, painel, tipos, chamadas } = await mesa()
    invoke.mockClear()
    const bolha = bridge.convidarParaBolha('pino-bolha', [gabi, ana], 'equipe')
    expect(bolha?.ok).toMatchInlineSnapshot(`true`)
    expect(painel.onBolhaChange.mock.lastCall?.[0]?.fase).toMatchInlineSnapshot(`"convite"`)
    expect(bridge.comecarBolha('normal')).toMatchInlineSnapshot(`false`)
    expect(bridge.pausarBolha()).toMatchInlineSnapshot(`false`)
    expect(bridge.encerrarBolha()).toMatchInlineSnapshot(`true`)
    expect(painel.onBolhaChange.mock.calls.map(([b]) => (b === null ? null : b.fase))).toMatchInlineSnapshot(`
      [
        "convite",
        "encerrada",
      ]
    `)
    const fogo = bridge.convidarParaFogo('pino-fogo', [{ playerId: gabi, ferramenta: 'mangueira' }, { playerId: ana, ferramenta: 'areia' }], 'equipe')
    expect(fogo?.ok).toMatchInlineSnapshot(`true`)
    expect(bridge.mudarFerramentaNoFogo(ana, 'bolha')).toMatchInlineSnapshot(`true`)
    expect(bridge.encerrarFogo()).toMatchInlineSnapshot(`true`)
    expect(painel.onFogoChange.mock.calls.map(([f]) => (f === null ? null : f.fase))).toMatchInlineSnapshot(`
      [
        "convite",
        "convite",
        "encerrada",
      ]
    `)
    expect(Object.values(painel).map(chamadas)).toMatchInlineSnapshot(`
      [
        3,
        2,
        0,
        0,
        0,
        0,
        0,
      ]
    `)
    expect(tipos()).toMatchInlineSnapshot(`
      [
        "bolha.convite",
        "bolha.convite",
        "bolha.encerra",
        "bolha.encerra",
        "fogo.convite",
        "fogo.convite",
        "fogo.estado",
        "fogo.estado",
        "fogo.encerra",
        "fogo.encerra",
      ]
    `)
  })

  it('alavanca e tiro: convite, painel e encerrar', async () => {
    const { bridge, invoke, gabi, ana, painel, tipos, chamadas } = await mesa()
    invoke.mockClear()
    const alavanca = bridge.convidarParaAlavanca('pino-alavanca', [gabi, ana])
    expect(alavanca?.ok).toMatchInlineSnapshot(`true`)
    expect(bridge.comecarAlavanca()).toMatchInlineSnapshot(`false`)
    expect(bridge.pausarAlavanca()).toMatchInlineSnapshot(`false`)
    expect(bridge.retomarAlavanca()).toMatchInlineSnapshot(`false`)
    expect(bridge.encerrarAlavanca()).toMatchInlineSnapshot(`true`)
    expect(painel.onAlavancaChange.mock.calls.map(([a]) => (a === null ? null : a.fase))).toMatchInlineSnapshot(`
      [
        "convite",
        "encerrada",
      ]
    `)
    const tiro = bridge.convidarParaTiro('pino-tiro', [gabi, ana])
    expect(tiro?.ok).toMatchInlineSnapshot(`true`)
    expect(bridge.pausarTiro('pino-tiro')).toMatchInlineSnapshot(`true`)
    expect(bridge.encerrarTiro('pino-tiro')).toMatchInlineSnapshot(`true`)
    expect(bridge.tiro().length).toMatchInlineSnapshot(`1`)
    expect(Object.values(painel).map(chamadas)).toMatchInlineSnapshot(`
      [
        0,
        0,
        2,
        3,
        0,
        0,
        0,
      ]
    `)
    expect(tipos()).toMatchInlineSnapshot(`
      [
        "alavanca.convite",
        "alavanca.convite",
        "alavanca.estado",
        "alavanca.estado",
        "alavanca.encerra",
        "alavanca.encerra",
        "tiro.convite",
        "tiro.convite",
        "tiro.estado",
        "tiro.estado",
        "tiro.pausa",
        "tiro.pausa",
        "tiro.encerra",
        "tiro.encerra",
      ]
    `)
  })
})
