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
import { ligarSinalDeGesto } from '../stores/mapa/gesto'
import { useMapStore } from '../stores/mapStore'
import { useToastStore } from '../stores/toastStore'
import type { AutomacaoDoAcionavel, MapData, Prop, Token } from '../types/map'
import { acionarDoMestre } from './automacaoNoApp'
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
    // Nem a peça em que se entra ou por baixo de que se passa: o portão, a cela, a tenda, o arco, o elevador, o pórtico.
    const porDentro = (['portaoComGradeLevadica', 'jaulaDeChao', 'tenda', 'arcoDoPortao', 'elevadorAntigo', 'elevadorDeGrade', 'porticoDetector'] as const).map((tipo) => objeto(tipo, tipo, EM_CIMA))
    // Nem o que está pendurado na parede ou no teto, nem o fogo solto.
    const semPe = (['quadroDeInvestigacao', 'tochaDeParede', 'lustreDeVelas', 'fogo', 'pinturaRupestre'] as const).map((tipo) => objeto(tipo, tipo, EM_CIMA))
    // Nem a versão que pende ou que é só a marca no chão, da peça que nas outras versões pesa.
    const deOutroJeito = ([['placaDePerigo', 'naParede'], ['lampiaoDeMineiro', 'pendurado'], ['dinamite', 'estourada'], ['barrilDePolvora', 'estourado']] as const).map(([tipo, mobiliaVersao]) => objeto(tipo, tipo, EM_CIMA, { mobiliaVersao }))
    expect(deOutroJeito.map((p) => quem(cena([], { props: [PLACA, { ...p, mobiliaVersao: undefined }] })).length)).toEqual([1, 1, 1, 1])
    enfeites.push(...porDentro, ...semPe, ...deOutroJeito)
    expect(quem(cena(leves, { props: [PLACA, ...enfeites] }))).toEqual([])
    // O móvel que guarda e o extintor ficam no chão: pesam como a caixa.
    const moveis = (['gaveteiroDeArquivo', 'mesaDeEscritorio', 'extintor'] as const).map((tipo) => objeto(tipo, tipo, EM_CIMA))
    expect(moveis.map((movel) => quem(cena([], { props: [PLACA, movel] })).length)).toEqual([1, 1, 1])
    expect(passou(cena([ana(LONGE)]), cena([ana(DO_OUTRO_LADO)]))).toEqual(['Ana'])
    const comMuro = { walls: [parede('muro', 140, 100, 140, 340)] }
    expect(passou(cena([ana(LONGE)], comMuro), cena([ana(DO_OUTRO_LADO)], comMuro))).toEqual([])
  })

  describe('ligada a uma porta', () => {
    let desligar = (): void => {}
    beforeEach(() => {
      vi.useFakeTimers()
      useAdventureStore.getState().reset()
      useToastStore.setState({ toasts: [] })
    })
    afterEach(() => {
      desligar()
      vi.useRealTimers()
    })
    const mapa = (): MapData => useMapStore.getState().map
    const avisos = (): string[] => useToastStore.getState().toasts.map(({ text }) => text)
    const portaAberta = (): boolean | undefined => mapa().walls.find((w) => w.id === 'porta')?.door?.open
    const afundada = (): boolean => mapa().props.some((p) => p.id === 'placa' && placaApertada(p))
    const mover = (id: string, onde: { x: number; y: number }): void =>
      useMapStore.getState().applyPlayerChange((m) => ({ ...m, tokens: m.tokens.map((t) => (t.id === id ? { ...t, ...onde } : t)), props: m.props.map((p) => (p.id === id ? { ...p, ...onde } : p)) }))
    const abrir = (map: MapData): void => {
      useMapStore.getState().loadMap(map)
      desligar = vigiarAsPlacas()
    }

    it('a caixa em cima segura a porta aberta; sair fecha e cancela o atraso; quem passa correndo abre e ela volta, com um relato curto', () => {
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
      expect(avisos()).toEqual(['Ana passou pela placa de pressão: 1 coisa mudou e voltou.'])
      vi.advanceTimersByTime(10_000)
      expect(avisos(), 'o relato some sozinho').toEqual([])

      // O mestre leva a caixa por cima sem soltar: ela só pesa onde ele a larga, e quem corre no meio do arrasto conta.
      const soltarOMouse = ligarSinalDeGesto(() => true)
      useMapStore.getState().movePropLive('caixa', EM_CIMA.x, EM_CIMA.y)
      vi.advanceTimersByTime(500)
      expect(portaAberta(), 'a caixa ainda está na mão').toBe(false)
      mover('Ana', LONGE)
      expect(portaAberta(), 'a Ana passou no meio do arrasto').toBe(true)
      vi.advanceTimersByTime(1_000)
      expect(portaAberta()).toBe(false)
      soltarOMouse()
      vi.advanceTimersByTime(500)
      expect(portaAberta(), 'solta em cima, a caixa pesa').toBe(true)
      mover('caixa', LONGE)
      expect(portaAberta()).toBe(false)

      useMapStore.getState().applyPlayerChange((m) => ({ ...m, props: m.props.map((p) => (p.id === 'placa' ? { ...p, automacao: abrePorta(3) } : p)) }))
      mover('Ana', EM_CIMA)
      vi.advanceTimersByTime(2_000)
      mover('Ana', LONGE)
      vi.advanceTimersByTime(5_000)
      expect(portaAberta(), 'saiu antes dos 3 s: a porta nem abre').toBe(false)
    })

    it('duas placas na mesma porta não se atrapalham, nem o "Acionar agora" nem desligar a placa com gente em cima a deixam presa', () => {
      const placa = { ...PLACA, automacao: abrePorta() }
      const [naOutra, perto] = [{ x: 220, y: 380 }, { x: 60, y: 380 }]
      abrir(cena([ana(LONGE), ficha('Beto', perto)], { props: [placa, { ...placa, id: 'outra', ...naOutra }] }))
      mover('Ana', EM_CIMA)
      mover('Beto', naOutra)
      mover('Ana', LONGE)
      expect(portaAberta(), 'o Beto segura pela outra').toBe(true)
      mover('Beto', perto)
      expect(portaAberta(), 'ninguém em placa nenhuma').toBe(false)

      acionarDoMestre({ acionavel: { tipo: 'objeto', id: 'placa' } })
      expect(portaAberta(), 'o mestre abriu').toBe(true)
      mover('Ana', EM_CIMA)
      mover('Ana', LONGE)
      expect(portaAberta(), 'quem pisa e sai fecha').toBe(false)

      mover('Ana', EM_CIMA)
      useMapStore.getState().ligarPlaca('placa', false)
      expect([portaAberta(), afundada()], 'desligada com a Ana em cima').toEqual([false, false])
    })
  })
})
