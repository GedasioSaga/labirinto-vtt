import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { CENARIO_PADRAO } from '../cenario/catalogo'
import { automacaoNoApp } from '../doApp/automacaoNoApp'
import { ficha } from '../lib/__fixtures__/hazardTower'
import { createEmptyMap } from '../lib/mapFactory'
import { FAZERES, listaDaFrase } from '../regras/pinos/frases'
import { moldeDaIntencao, pinoDoMolde } from '../regras/pinos/molde'
import { useAdventureStore } from '../stores/adventureStore'
import { useMapStore } from '../stores/mapStore'
import { useToastStore } from '../stores/toastStore'
import type { MapData, Pin } from '../types/map'
import type { RegraDoPino } from '../types/mapa/pinosDeIntencao'
import { createHostBridge } from './hostBridge'
import type { HostWorld } from './hostSession'
import { hostPlayerChanges } from './playerChanges'

/**
 * A ANIMAÇÃO DE LUGAR E O SEGREDO (31/12/2026). Fechado, o pino não conta que tem animação nem qual é. Quem abre recebe o nome da animação, já
 * escolhida, sem a intenção do mestre; quem não abriu não recebe nada. A TV só toca a cena que é de todos, e nunca leva o texto do pino.
 */
const SALA = { code: 'LUG4R0', urls: ['http://192.168.0.2:7777'], qrSvg: '<svg/>' }
const [TV, ANA, BIA] = ['c-tv', 'c-ana', 'c-bia']
const IMAGEM = 'data:image/png;base64,iVBORw0KGgo='

const passagem = (id: string, regra: RegraDoPino = {}): Pin => {
  const molde = pinoDoMolde(moldeDaIntencao('passagem'), id, { x: 200, y: 200 })
  const aMao = { id: 'mostrar', ligada: true, quando: { tipo: 'mestre' as const }, paraTodos: true, lista: listaDaFrase([{ ...FAZERES.cartao.novo }]) }
  return {
    ...molde, nome: `Nome de ${id}`, description: `Texto de ${id}`, image: IMAGEM,
    cenario: { ...CENARIO_PADRAO, quando: 'sempre', lugar: { linha: `Linha de ${id}`, forca: 1.4 } },
    regra: { ...molde.regra, frases: [aMao], ...regra },
  }
}
const mesa = (): MapData => ({
  ...createEmptyMap('m-lugar', 'Praça', 40, 20, 50),
  tokens: [ficha('ana', 150, 200), ficha('bia', 150, 300)],
  pins: [passagem('salao'), passagem('cripta', { soPara: ['ana'] })],
})

type Mensagem = { type: string; [campo: string]: unknown }

async function abrirMesa() {
  useMapStore.getState().loadMap(mesa())
  const recebidas = new Map<string, Mensagem[]>()
  const ouvintes = new Map<string, (event: { payload: unknown }) => void>()
  const invoke = vi.fn(async (cmd: string, args?: unknown) => {
    if (cmd === 'net_start_room') return SALA
    if (cmd === 'net_send') {
      const { clientId, msg }: { clientId: string; msg: Mensagem } = JSON.parse(JSON.stringify(args))
      recebidas.set(clientId, [...(recebidas.get(clientId) ?? []), msg])
    }
    return undefined
  })
  const listen = vi.fn(async (nome: string, handler: (event: { payload: unknown }) => void) => {
    ouvintes.set(nome, handler)
    return () => undefined
  })
  const mundo = (): HostWorld => ({ open: { sceneId: 'c1', name: 'Praça', map: useMapStore.getState().map }, background: [] })
  const bridge = createHostBridge({ invoke, listen, getMap: () => useMapStore.getState().map, getWorld: mundo, redeDosSons: false, ...hostPlayerChanges, ...automacaoNoApp })
  await bridge.start()
  const manda = async (clientId: string, msg: unknown) => {
    ouvintes.get('net:message')?.({ payload: { clientId, msg } })
    await vi.advanceTimersByTimeAsync(300)
  }
  await manda(TV, { type: 'join', code: SALA.code, name: 'TV', role: 'table', tableKey: bridge.tableKey() })
  bridge.setTableScene('c1')
  for (const [clientId, name, tokenId] of [[ANA, 'Ana', 'ana'], [BIA, 'Bia', 'bia']]) {
    await manda(clientId, { type: 'join', code: SALA.code, name })
    bridge.assignToken(bridge.players().find((p) => p.name === name)?.playerId ?? '', tokenId)
    await vi.advanceTimersByTimeAsync(300)
  }
  return {
    bridge, manda,
    /** O que saiu para esta tela desde a última vez, em texto. */
    colher: (clientId: string): string => {
      const texto = JSON.stringify(recebidas.get(clientId) ?? [])
      recebidas.set(clientId, [])
      return texto
    },
  }
}

describe('a animação de lugar e o segredo do mestre', () => {
  beforeEach(() => {
    vi.useFakeTimers()
    useAdventureStore.getState().reset()
    useToastStore.setState({ toasts: [] })
  })
  afterEach(() => {
    vi.restoreAllMocks()
    vi.useRealTimers()
  })

  it('vai só a quem abriu, já com o nome da animação; a TV só toca a que é de todos, sem o texto', async () => {
    const { bridge, manda, colher } = await abrirMesa()
    const SEGREDOS = /"cenario"|"lugar"|porta-dupla|Linha de|Texto de|"intencao":"passagem"/
    const chegada = [ANA, BIA, TV].map(colher)
    for (const tela of chegada) expect(tela, 'o pino está nas três telas').toContain('"id":"salao"')
    for (const tela of chegada) expect(tela, 'fechado, ele é só a cara no mapa').not.toMatch(SEGREDOS)

    await manda(ANA, { type: 'pino.tocar', pinId: 'salao' })
    const [daAna, daBia, daTv] = [ANA, BIA, TV].map(colher)
    expect(daAna).toContain('"animacao":"porta-dupla"')
    expect(daAna).toContain('Linha de salao')
    expect(daAna, 'a intenção é do mestre').not.toContain('"intencao":"passagem"')
    expect(daBia).not.toMatch(SEGREDOS)
    expect(daTv, 'o toque dela não é da mesa').not.toMatch(SEGREDOS)

    // O mestre mostra o que é só da Ana: a Bia e a TV não ficam sabendo.
    expect(bridge.mandarNoPino('cripta')).toBe('feito')
    await vi.advanceTimersByTimeAsync(300)
    expect(colher(ANA)).toContain('Linha de cripta')
    expect(colher(BIA)).not.toContain('cripta')
    expect(colher(TV), 'a TV é vista por todas').not.toContain('cripta')

    // E o que é de todos: a TV toca junto.
    expect(bridge.mandarNoPino('salao')).toBe('feito')
    await vi.advanceTimersByTimeAsync(300)
    expect(colher(BIA)).toContain('"animacao":"porta-dupla"')
    const naTv = colher(TV)
    expect(naTv).toContain('"animacao":"porta-dupla"')
    expect(naTv).toContain('Nome de salao')
    expect(naTv, 'o texto do pino nunca vai à TV').not.toContain('Texto de')
    await bridge.stop()
  }, 60_000)
})
