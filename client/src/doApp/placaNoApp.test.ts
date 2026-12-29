/**
 * A PLACA DE PRESSÃO (`regras/placa/`, o motor da automação e `doApp/placaNoApp.ts`): quem pesa nela, e o que ela faz com
 * uma porta de verdade na cena aberta, inclusive a ficha que só passa correndo e a caixa que segura a porta.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { parede, porta } from '../lib/__fixtures__/hazardTower'
import { createEmptyMap } from '../lib/mapFactory'
import { placaApertada } from '../regras/placa/estado'
import { passaramPelaPlaca, pesosNaPlaca } from '../regras/placa/pesos'
import { useAdventureStore } from '../stores/adventureStore'
import { useMapStore } from '../stores/mapStore'
import type { AutomacaoDoAcionavel, MapData, Prop, Token } from '../types/map'
import { vigiarAsPlacas } from './placaNoApp'

const EM_CIMA = { x: 220, y: 220 }
const LONGE = { x: 60, y: 220 }
const DO_OUTRO_LADO = { x: 420, y: 220 }

const ficha = (id: string, onde: { x: number; y: number }, extra: Partial<Token> = {}): Token => ({ id, characterId: null, name: id, ...onde, size: 1, image: null, ...extra })
const ana = (onde: { x: number; y: number }, extra: Partial<Token> = {}): Token => ficha('Ana', onde, { playerCharacter: true, ...extra })
const objeto = (id: string, mobilia: Prop['mobilia'], onde: { x: number; y: number }, extra: Partial<Prop> = {}): Prop => ({ id, src: '', ...onde, width: 40, height: 40, linkedMapPath: null, mobilia, ...extra })

const abrePorta = (atrasoS?: number): AutomacaoDoAcionavel => ({
  quem: 'sozinho', soDePerto: true, deNovo: 'volta', travaS: 0,
  efeitos: [{ tipo: 'porta', ligado: true, alvo: 'porta', valor: 'abrir', ...(atrasoS === undefined ? {} : { atrasoS }) }],
})
const PLACA = objeto('placa', 'placaDePressao', EM_CIMA, { placa: {} })

const cena = (tokens: Token[], extra: Partial<MapData> = {}): MapData => ({
  ...createEmptyMap('sala', 'Sala', 640, 480, 40),
  walls: [porta('porta', 520, false)],
  props: [PLACA],
  tokens,
  ...extra,
})
const ehJogador = (t: Token): boolean => t.playerCharacter === true
const quem = (map: MapData, placa: Prop = PLACA): string[] => pesosNaPlaca(map, placa, ehJogador).map((p) => `${p.tipo}:${p.nome}`)
const passou = (antes: MapData, agora: MapData): string[] => passaramPelaPlaca(antes, agora, PLACA, ehJogador).map((p) => p.nome)

describe('placa de pressão', () => {
  it('pesa quem está no chão em cima dela, do tipo que o mestre deixou; passar correndo conta, com parede no meio não', () => {
    const caixa = objeto('caixa', 'barril', EM_CIMA)
    expect(quem(cena([ana(EM_CIMA), ficha('Guarda', EM_CIMA)], { props: [PLACA, caixa] }))).toEqual(['jogador:Ana', 'npc:Guarda', 'objeto:barril'])
    expect(quem(cena([ana(EM_CIMA), ficha('Guarda', EM_CIMA)], { props: [PLACA, caixa] }), { ...PLACA, placa: { semNpcs: true, semObjetos: true } })).toEqual(['jogador:Ana'])
    // Quem voa, a ficha que o mestre escondeu, quem está noutro piso, o tapete, o item no chão e o objeto escondido não pesam.
    const leves = [ana(EM_CIMA, { movimento: { jeito: 'voar', altura: 1 } }), ficha('Vulto', EM_CIMA, { hidden: true }), ficha('Vizinho', EM_CIMA, { piso: 1 }), ficha('Perto', { x: 262, y: 220 })]
    const enfeites = [objeto('tapete', 'tapete', EM_CIMA), objeto('some', 'barril', EM_CIMA, { hidden: true }), objeto('foto', undefined, EM_CIMA)]
    expect(quem(cena(leves, { props: [PLACA, ...enfeites] }))).toEqual([])
    expect(passou(cena([ana(LONGE)]), cena([ana(DO_OUTRO_LADO)]))).toEqual(['Ana'])
    const comMuro = { walls: [parede('muro', 140, 100, 140, 340)] }
    expect(passou(cena([ana(LONGE)], comMuro), cena([ana(DO_OUTRO_LADO)], comMuro))).toEqual([])
  })

  describe('ligada a uma porta', () => {
    let desligar = (): void => {}
    beforeEach(() => {
      vi.useFakeTimers()
      useAdventureStore.getState().reset()
    })
    afterEach(() => {
      desligar()
      vi.useRealTimers()
    })
    const mapa = (): MapData => useMapStore.getState().map
    const portaAberta = (): boolean | undefined => mapa().walls.find((w) => w.id === 'porta')?.door?.open
    const afundada = (): boolean => mapa().props.some((p) => p.id === 'placa' && placaApertada(p))
    const mover = (id: string, onde: { x: number; y: number }): void =>
      useMapStore.getState().applyPlayerChange((m) => ({ ...m, tokens: m.tokens.map((t) => (t.id === id ? { ...t, ...onde } : t)), props: m.props.map((p) => (p.id === id ? { ...p, ...onde } : p)) }))
    const abrir = (map: MapData): void => {
      useMapStore.getState().loadMap(map)
      desligar = vigiarAsPlacas()
    }

    it('a caixa em cima segura a porta aberta; sair fecha e cancela o atraso; quem passa correndo abre e ela volta', () => {
      const placa = { ...PLACA, automacao: abrePorta() }
      abrir(cena([ana(LONGE)], { props: [placa, objeto('caixa', 'barril', LONGE)] }))
      mover('Ana', EM_CIMA)
      expect([portaAberta(), afundada()]).toEqual([true, true])
      mover('caixa', EM_CIMA)
      mover('Ana', LONGE)
      expect([portaAberta(), afundada()], 'a caixa segura').toEqual([true, true])
      mover('caixa', LONGE)
      expect([portaAberta(), afundada()], 'sem peso, fecha').toEqual([false, false])
      mover('Ana', DO_OUTRO_LADO)
      expect([portaAberta(), afundada()], 'passou por cima sem parar').toEqual([true, true])
      vi.advanceTimersByTime(1_000)
      expect([portaAberta(), afundada()]).toEqual([false, false])

      useMapStore.getState().applyPlayerChange((m) => ({ ...m, props: m.props.map((p) => (p.id === 'placa' ? { ...p, automacao: abrePorta(3) } : p)) }))
      mover('Ana', EM_CIMA)
      vi.advanceTimersByTime(2_000)
      mover('Ana', LONGE)
      vi.advanceTimersByTime(5_000)
      expect(portaAberta(), 'saiu antes dos 3 s: a porta nem abre').toBe(false)
    })
  })
})
