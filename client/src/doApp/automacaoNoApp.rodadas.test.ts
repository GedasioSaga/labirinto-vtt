/**
 * A AUTOMAÇÃO DOS ACIONÁVEIS no app do mestre, fatia f: as provas que faltavam do que roda pelo relógio e do que vai a
 * outro dono (`doApp/automacaoNoApp.ts`). A esteira por rodadas (a primeira volta na hora, as outras a cada `cadaS`,
 * e o Desfazer cancela as que faltam), o Avisar "sala" (às donas das fichas na sala, e o "Acionar agora" do mestre
 * entregando pela sala aberta) e o efeito numa cena de fundo (só nela, fora do Ctrl+Z do mestre, com o atraso e o
 * Desfazer).
 *
 * A torre de `lib/__fixtures__/hazardTower.ts` (grade 50): sala-a | sala-b | sala-c; a Ana em A, a Bia em C.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { ficha, torre } from '../lib/__fixtures__/hazardTower'
import type { PlayerInfo } from '../net/hostSession'
import type { RodadaDaAutomacao } from '../net/ponte/automacaoNaPonte'
import { useAdventureStore } from '../stores/adventureStore'
import { useMapStore } from '../stores/mapStore'
import type { EfeitoDaAutomacao, MapData, Prop } from '../types/map'
import { acionarDoMestre, ligarSalaAAutomacao, type SalaDaAutomacao } from './automacaoNoApp'

const ONDE = { acionavel: { tipo: 'objeto' as const, id: 'alavanca' } }
const ESTEIRA_DA_SALA_A = { id: 'e-a', roomId: 'sala-a', direction: 'sul' as const, stepCells: 1 }
const AVISO_NA_SALA_C: EfeitoDaAutomacao = { tipo: 'avisar', ligado: true, alvo: 'sala-c', valor: 'sala', frase: 'A grade range.' }

function alavanca(efeitos: EfeitoDaAutomacao[]): Prop {
  return { id: 'alavanca', src: '', x: 250, y: 200, width: 50, height: 50, linkedMapPath: null, mobilia: 'alavancaDeParede', automacao: { quem: 'sozinho', soDePerto: true, deNovo: 'volta', travaS: 2, efeitos } }
}

function cena(efeitos: EfeitoDaAutomacao[], extra: Partial<MapData> = {}, id = 'm-torre'): MapData {
  return { ...torre({ tokens: [ficha('ana', 75, 75), ficha('bia', 1075, 75)] }, id), props: [alavanca(efeitos)], ...extra }
}

const yDa = (id: string) => useMapStore.getState().map.tokens.find((t) => t.id === id)?.y
const portaAberta = (m: MapData | undefined, id: string) => m?.walls.find((w) => w.id === id)?.door?.open

function jogador(playerId: string, tokenIds: string[]): PlayerInfo {
  return { clientId: `c-${playerId}`, playerId, name: playerId, status: 'playing', connected: true, tokenIds, visionRadius: 300, visionFactor: 1 }
}

describe('automacaoNoApp: o que roda pelo relógio e o que vai a outro dono', () => {
  beforeEach(() => {
    vi.useFakeTimers()
    useAdventureStore.getState().reset()
  })
  afterEach(() => {
    ligarSalaAAutomacao(null)
    vi.useRealTimers()
  })

  it('a esteira por rodadas: a 1ª volta na hora e as outras a cada 6 s, só a esteira da sala A, e cada volta chama a entrega', () => {
    useMapStore.getState().loadMap(cena([{ tipo: 'esteira', ligado: true, alvo: 'sala-a', valor: 'avancar', rodadas: 3, cadaS: 6 }], { conveyors: [ESTEIRA_DA_SALA_A] }))
    const rodadas: RodadaDaAutomacao[] = []
    expect(acionarDoMestre(ONDE, { aoRodar: (r) => rodadas.push(r) })).not.toBeNull()
    const naHora = rodadas.length
    expect(yDa('ana'), 'a 1ª volta na hora').toBe(125)
    vi.advanceTimersByTime(6_000)
    expect(yDa('ana')).toBe(175)
    vi.advanceTimersByTime(6_000)
    expect(yDa('ana')).toBe(225)
    vi.advanceTimersByTime(60_000)
    expect([yDa('ana'), yDa('bia')], 'três voltas e para; a Bia, na sala C, não anda').toEqual([225, 75])
    expect(rodadas.length - naHora, 'cada volta pelo relógio chamou a entrega uma vez').toBe(2)
  })

  it('o Desfazer cancela as voltas da esteira que ainda não andaram (a que andou, andou)', () => {
    useMapStore.getState().loadMap(cena([{ tipo: 'esteira', ligado: true, alvo: 'sala-a', valor: 'avancar', rodadas: 5, cadaS: 6 }], { conveyors: [ESTEIRA_DA_SALA_A] }))
    const feita = acionarDoMestre(ONDE, { aoRodar: () => {} })
    vi.advanceTimersByTime(6_000)
    expect(yDa('ana')).toBe(175)
    feita?.desfazer()
    vi.advanceTimersByTime(60_000)
    expect(yDa('ana')).toBe(175)
  })

  it('o Avisar "sala" vai às fichas da sala C; sem aoRodar, o "Acionar agora" entrega pela sala aberta só à dona delas', () => {
    useMapStore.getState().loadMap(cena([AVISO_NA_SALA_C]))
    const rodadas: RodadaDaAutomacao[] = []
    acionarDoMestre(ONDE, { aoRodar: (r) => rodadas.push(r) })
    expect(rodadas.at(-1)?.avisos).toEqual([{ para: 'fichas', fichas: ['bia'], frase: 'A grade range.' }])

    const recados: [string, string][] = []
    let telas = 0
    const sala: SalaDaAutomacao = {
      players: () => [jogador('p-ana', ['ana']), jogador('p-bia', ['bia'])],
      playerNote: (playerId, texto) => {
        recados.push([playerId, texto])
        return 'sent'
      },
      notifyMapChanged: () => {
        telas += 1
      },
      tocarSomAoVivo: () => ({ ok: true, enviados: 0 }),
      soltarEco: () => undefined,
    }
    ligarSalaAAutomacao(() => sala)
    acionarDoMestre(ONDE)
    expect(recados, 'só a Bia, dona da ficha na sala C').toEqual([['p-bia', 'A grade range.']])
    expect(telas).toBeGreaterThan(0)
  })

  it('o efeito numa cena de fundo muda só ela, fora do Ctrl+Z do mestre; o atraso cai nela, e o Desfazer a devolve', () => {
    const aberta = torre({}, 'm-aberta')
    useMapStore.getState().loadMap(aberta)
    const fundo = cena([
      { tipo: 'porta', ligado: true, alvo: 'porta-bc', valor: 'abrir' },
      { tipo: 'porta', ligado: true, alvo: 'porta-ab', valor: 'fechar', atrasoS: 5 },
    ], {}, 'm-fundo')
    useAdventureStore.setState({ cache: { s_fundo: { status: 'ok', map: fundo, past: [], future: [], camera: null } } })
    const mapaDoFundo = () => {
      const slot = useAdventureStore.getState().cache.s_fundo
      return slot?.status === 'ok' ? slot.map : undefined
    }
    const passosDoMestre = useMapStore.getState().past.length

    const feita = acionarDoMestre({ ...ONDE, sceneId: 's_fundo' })
    expect(feita?.quantas).toBe(2)
    expect([portaAberta(mapaDoFundo(), 'porta-bc'), portaAberta(mapaDoFundo(), 'porta-ab')], 'na hora, a B-C abre; a A-B espera').toEqual([true, true])
    vi.advanceTimersByTime(5_000)
    expect(portaAberta(mapaDoFundo(), 'porta-ab'), 'o atraso fechou a A-B na cena de fundo').toBe(false)
    expect([portaAberta(useMapStore.getState().map, 'porta-bc'), useMapStore.getState().past.length], 'a cena aberta e o Ctrl+Z do mestre ficam').toEqual([false, passosDoMestre])
    expect(useAdventureStore.getState().dirty.s_fundo).toBe(true)

    feita?.desfazer()
    expect([portaAberta(mapaDoFundo(), 'porta-bc'), portaAberta(mapaDoFundo(), 'porta-ab')], 'o Desfazer devolve as duas').toEqual([false, true])
  })
})
