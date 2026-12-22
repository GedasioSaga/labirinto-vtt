/**
 * A NÉVOA DO GRUPO pelo caminho da mesa de verdade (22/12/2026, item 25): o que o grupo abriu vai no arquivo do mestre e
 * volta noutra noite, só para a cena que mudou sem ela, mesmo que ela só vá lá mais tarde. E "Reiniciar a névoa" de
 * todos fecha tudo: a de quem está na sala, a que as fichas lembram, a do grupo e a de quem ainda não voltou.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { decodeExploration, isPointExplored } from '../lib/exploration'
import { createEmptyMap } from '../lib/mapFactory'
import { parseSavedExploration, type SavedExploration, type SavedTable } from '../lib/savedTable'
import type { MapData, Token } from '../types/map'
import { BROADCAST_THROTTLE_MS, createHostBridge, EXPLORATION_SAVE_DELAY_MS } from './hostBridge'
import type { HostWorld } from './hostSession'

const ROOM = { code: 'NEVOA2', urls: [], qrSvg: '' }
const DIA = 24 * 60 * 60_000
const OESTE = 150
const MEIO = 1000
const LESTE = 1850

type Lugar = readonly [cena: 'm-salao' | 'm-cripta', x: number]

/** Duas cenas de 2.000 px de largura: com o raio de 200, quem está numa ponta não vê a outra. */
function mundo(ana: Lugar, caio: Lugar): HostWorld {
  const ficha = (id: string, x: number): Token => ({ id, characterId: null, name: id, x, y: 250, size: 1, image: null })
  const cena = (id: Lugar[0]): MapData => ({
    ...createEmptyMap(id, id, 40, 10, 50),
    tokens: [...(ana[0] === id ? [ficha('ana-f', ana[1])] : []), ...(caio[0] === id ? [ficha('caio-f', caio[1])] : [])],
  })
  return { open: { sceneId: 's-salao', name: 'Salão', map: cena('m-salao') }, background: [{ sceneId: 's-cripta', name: 'Cripta', map: cena('m-cripta') }] }
}

interface Arquivo {
  mesa: SavedTable | null
  explorado: SavedExploration | null
}

/** Uma noite de jogo: abre a sala com o que está no arquivo e devolve o que o mestre faz e o que ficou gravado. */
async function abrir(arquivo: Arquivo, inicio: HostWorld) {
  const handlers = new Map<string, (event: { payload: unknown }) => void>()
  let agora = inicio
  let mesa = arquivo.mesa
  let explorado = arquivo.explorado
  const bridge = createHostBridge({
    invoke: vi.fn(async (cmd: string) => (cmd === 'net_start_room' ? ROOM : undefined)),
    listen: vi.fn(async (name: string, handler: (event: { payload: unknown }) => void) => {
      handlers.set(name, handler)
      return vi.fn()
    }),
    getMap: () => agora.open.map,
    getWorld: () => agora,
    applyMove: vi.fn(),
    applyDoor: vi.fn(),
    visionRadius: 200,
    getNevoaDoGrupo: () => ({ quemFaltouRecebe: true }),
    loadTable: () => mesa,
    saveTable: (nova) => void (mesa = nova),
    loadExploration: () => explorado,
    saveExploration: (novo) => void (explorado = novo),
  })
  await bridge.start({ resume: arquivo.mesa !== null })
  const passaOTempo = () => vi.advanceTimersByTimeAsync(BROADCAST_THROTTLE_MS + EXPLORATION_SAVE_DELAY_MS)
  const manda = (canal: string, payload: unknown) => {
    const handler = handlers.get(canal)
    if (handler === undefined) throw new Error(`sem listener de ${canal}`)
    handler({ payload })
  }
  return {
    bridge,
    entra: async (nome: string): Promise<string> => {
      manda('net:message', { clientId: `c-${nome}`, msg: { type: 'join', code: ROOM.code, name: nome } })
      const jogador = bridge.players().find((p) => p.clientId === `c-${nome}`)
      if (jogador === undefined) throw new Error(`${nome} deveria ter entrado`)
      await passaOTempo()
      return jogador.playerId
    },
    cai: (nome: string) => manda('net:peer', { clientId: `c-${nome}`, event: 'disconnected' }),
    vai: async (ana: Lugar, caio: Lugar) => {
      agora = mundo(ana, caio)
      bridge.notifyMapChanged()
      await passaOTempo()
    },
    passaOTempo,
    /** O dono da ficha conhece este ponto? `null` = nem a cena ele lembra. */
    conhece: (tokenId: string, [cena, x]: Lugar): boolean | null => {
      const gravada = bridge.seatSeedFor(tokenId)?.cenas.find((c) => c.mapId === cena)
      const exp = gravada === undefined ? null : decodeExploration(gravada.explored)
      return exp === null ? null : isPointExplored(exp, { x, y: 250 })
    },
    /** O grupo gravado conhece este ponto? */
    grupoConhece: ([cena, x]: Lugar): boolean =>
      (explorado?.grupo?.cenas ?? []).some((c) => {
        const exp = decodeExploration(c.explored)
        return c.mapId === cena && exp !== null && isPointExplored(exp, { x, y: 250 })
      }),
    /** Fecha a sala e devolve o arquivo como o disco o devolve: texto lido de novo. */
    fecha: async (): Promise<Arquivo> => {
      await bridge.stop()
      return { mesa, explorado: parseSavedExploration(JSON.parse(JSON.stringify(explorado))) }
    },
  }
}

describe('hostBridge: a névoa do grupo de uma noite para a outra', () => {
  beforeEach(() => {
    vi.useFakeTimers()
    vi.setSystemTime(100 * DIA)
  })
  afterEach(() => {
    vi.useRealTimers()
  })

  it('Ana recebe só a cena que mudou sem ela, mesmo indo lá noites depois; reiniciar a de todos deixa só o que cada um vê agora', async () => {
    // Noite 1: os dois no Salão, um em cada ponta. Ana sai, e só então Caio abre a Cripta.
    const juntos = mundo(['m-salao', OESTE], ['m-salao', LESTE])
    const noite1 = await abrir({ mesa: null, explorado: null }, juntos)
    noite1.bridge.assignToken(await noite1.entra('Ana'), 'ana-f')
    noite1.bridge.assignToken(await noite1.entra('Caio'), 'caio-f')
    await noite1.passaOTempo()
    noite1.cai('Ana')
    // Pouco tempo, para a varredura não derrubar o Caio, que aqui não manda ping.
    await noite1.passaOTempo()
    await noite1.vai(['m-salao', OESTE], ['m-cripta', LESTE])
    const depoisDaNoite1 = await noite1.fecha()

    // Noite 2: Ana joga no Salão e não vai à Cripta. A outra ponta do Salão abriu com ela na mesa: não é falta.
    vi.setSystemTime(101 * DIA)
    const noite2 = await abrir(depoisDaNoite1, mundo(['m-salao', OESTE], ['m-cripta', LESTE]))
    await noite2.entra('Ana')
    expect(noite2.conhece('ana-f', ['m-salao', OESTE])).toBe(true)
    expect(noite2.conhece('ana-f', ['m-salao', LESTE])).toBe(false)
    const depoisDaNoite2 = await noite2.fecha()

    // Noite 3: ela entra na Cripta pela primeira vez, e a ponta que Caio abriu naquela noite está lá.
    vi.setSystemTime(102 * DIA)
    const noite3 = await abrir(depoisDaNoite2, mundo(['m-salao', OESTE], ['m-cripta', LESTE]))
    await noite3.entra('Ana')
    await noite3.vai(['m-cripta', OESTE], ['m-cripta', LESTE])
    expect(noite3.conhece('ana-f', ['m-cripta', LESTE])).toBe(true)
    expect(noite3.conhece('ana-f', ['m-cripta', MEIO])).toBe(false)
    expect(noite3.grupoConhece(['m-cripta', LESTE])).toBe(true)
    expect(noite3.conhece('caio-f', ['m-cripta', LESTE])).toBe(true)

    // Reiniciar a de todos, em todas as cenas, com Caio ainda fora.
    expect(noite3.bridge.reiniciarNevoa('todos', 'tudo')).toEqual({ jogadores: 2, plantaConhecida: false })
    await noite3.passaOTempo()
    expect(noite3.conhece('ana-f', ['m-cripta', OESTE])).toBe(true)
    expect(noite3.conhece('ana-f', ['m-cripta', LESTE])).toBe(false)
    expect(noite3.conhece('ana-f', ['m-salao', OESTE])).toBeNull()
    expect(noite3.grupoConhece(['m-cripta', LESTE])).toBe(false)
    // A ficha dela também esqueceu o Salão: voltando pelo meio, o oeste está fechado.
    await noite3.vai(['m-salao', MEIO], ['m-cripta', MEIO])
    expect(noite3.conhece('ana-f', ['m-salao', MEIO])).toBe(true)
    expect(noite3.conhece('ana-f', ['m-salao', OESTE])).toBe(false)
    // E Caio, que só volta agora, não traz a Cripta de volta.
    await noite3.entra('Caio')
    expect(noite3.conhece('caio-f', ['m-cripta', MEIO])).toBe(true)
    expect(noite3.conhece('caio-f', ['m-cripta', LESTE])).toBe(false)
    await noite3.fecha()
  })
})
