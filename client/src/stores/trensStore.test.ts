/**
 * O RELÓGIO DO TREM (28/12/2026, `trensStore.ts`): sem ninguém em cima o mapa não muda a cada tique; com gente, a ficha e o trem são
 * gravados juntos, e nem a pausa, nem o Ctrl+Z, nem gravar e reabrir no meio da viagem deixam alguém para trás. O trem que a jogadora
 * não pode ver não a leva, e o que o relógio larga fica no mapa onde estava.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { Adventure } from '../lib/adventure'
import type { MapData, Token, Trilho } from '../types/map'
import type { Trem } from '../types/mapa/trens'

vi.mock('@tauri-apps/plugin-fs', () => ({ exists: vi.fn(async () => false), readDir: vi.fn(async () => []), readTextFile: vi.fn(async () => '') }))
vi.mock('@tauri-apps/plugin-dialog', () => ({ save: vi.fn(async () => null), open: vi.fn(async () => null) }))
vi.mock('@tauri-apps/api/core', () => ({ invoke: vi.fn(async () => undefined) }))
vi.mock('@tauri-apps/api/path', () => ({ appDataDir: vi.fn(async () => 'C:/appdata'), join: vi.fn(async (...partes: string[]) => partes.join('/')), dirname: vi.fn(async (p: string) => p) }))

const { passosDasFichas } = await import('../doApp/vigiaDosRastros')
const { useAdventureStore } = await import('./adventureStore')
const { useMapStore } = await import('./mapStore')
const { useVidaStore } = await import('./vidaStore')
const { useBatalhaStore } = await import('./batalhaStore')
const { TIQUE_DO_TREM_MS, useTrensStore, chaveDoTrem } = await import('./trensStore')
const { createEmptyMap } = await import('../lib/mapFactory')
const { deserializeMap, serializeMap } = await import('../lib/mapFile')
const { lugarDoTremNoMapa, tremDoMapa } = await import('../regras/ferrovia/naCena')
const { lugarNoTrem } = await import('../regras/ferrovia/quemVai')

const G = 50
const TREM: Trem = {
  id: 't',
  trilho: 'l',
  pos: 24,
  sentido: 1,
  velocidade: 6,
  vagoes: [
    { id: 'a', tipo: 'diesel' },
    { id: 'b', tipo: 'minerio' },
  ],
}
const ficha = (id: string, x: number, y: number): Token => ({ id, characterId: null, name: id, x: x * G, y: y * G, size: 1, image: null })

interface Jeito {
  trem?: Partial<Trem>
  trilho?: Partial<Trilho>
  mapa?: Partial<MapData>
}

const VOLTA = Array.from({ length: 100 }, (_, i) => ({ x: (40 + 30 * Math.cos((i / 100) * 2 * Math.PI)) * G, y: (20 + 15 * Math.sin((i / 100) * 2 * Math.PI)) * G }))

function patio(tokens: Token[], { trem, trilho, mapa: extras }: Jeito = {}): MapData {
  return { ...createEmptyMap('m', 'Pátio', 80, 40, G), trilhos: [{ id: 'l', tipo: 'carga', bitola: 1.4, pontos: VOLTA, anel: true, ...trilho }], trens: [{ ...TREM, ...trem }], tokens, ...extras }
}

/** A ficha no meio do vagão de minério, como este pátio abre. */
function noVagao(id: string, jeito: Jeito = {}): Token {
  const map = patio([], jeito)
  const [trem] = map.trens ?? []
  const carro = trem === undefined ? undefined : tremDoMapa(map, trem)?.carros[1]
  if (carro === undefined) throw new Error('sem vagão')
  return { ...ficha(id, 0, 0), x: carro.x, y: carro.y }
}

/** A ficha em cima do trilho, bem à frente do trem. */
const naLinha = (id: string): Token => ({ ...ficha(id, 0, 0), ...VOLTA[40] })
const SOZINHO: Partial<Trem> = { sozinho: { esperaS: 4 } }
const tunel = (de: number, ate: number): Jeito => ({ trilho: { trechos: [{ jeito: 'tunel', de, ate }] } })

function abrir(map: MapData): void {
  useTrensStore.getState().reset()
  useMapStore.getState().loadMap(map)
  tiques(1)
}
function aToda(): void {
  useTrensStore.getState().acelerar('t')
  useTrensStore.getState().acelerar('t')
}

const mapa = (): MapData => useMapStore.getState().map
const vivo = () => {
  const trem = useTrensStore.getState().trens.get(chaveDoTrem('', 't'))
  if (trem === undefined) throw new Error('o trem não abriu')
  return trem
}
const tiques = (n: number): void => void vi.advanceTimersByTime(n * TIQUE_DO_TREM_MS)
/** Em que vagão a ficha está, pelos carros de agora. */
const vagaoDe = (id: string): number | undefined => {
  const t = mapa().tokens.find((f) => f.id === id)
  return t === undefined ? undefined : lugarNoTrem(vivo().carros, t, G)?.vagao
}

const daFicha = (id: string): Token | undefined => mapa().tokens.find((t) => t.id === id)
const lugarDe = (id: string) => ({ x: daFicha(id)?.x, y: daFicha(id)?.y, noTunel: daFicha(id)?.noTunel })
/** Onde a frente do trem está pelo que o mapa diz. */
function sNoMapa(map: MapData): number | undefined {
  const [trem] = map.trens ?? []
  return trem === undefined ? undefined : lugarDoTremNoMapa(map, trem)?.s
}

describe('o relógio do trem', () => {
  beforeEach(() => vi.useFakeTimers({ now: 1_000_000 }))
  afterEach(() => {
    // Sem trem em cena nenhuma o relógio desliga ainda no relógio falso; ligado, o próximo teste herdaria um que não anda.
    useMapStore.getState().loadMap(createEmptyMap('vazio', 'Vazio', 10, 10, G))
    useTrensStore.getState().reset()
    useVidaStore.getState().definirFichasDosJogadores(new Set())
    vi.useRealTimers()
  })

  it('o mapa só muda por quem vai em cima, e ninguém fica para trás na pausa, na batalha, no desfazer nem ao reabrir', () => {
    // Vazio: 20 tiques (4 s) andando não tocam no mapa.
    useMapStore.getState().loadMap(patio([ficha('longe', 40, 20)]))
    tiques(1)
    useTrensStore.getState().acelerar('t')
    useTrensStore.getState().acelerar('t')
    const antes = mapa()
    const deOnde = vivo().estado.andou
    tiques(20)
    expect(vivo().estado.andou - deOnde).toBeGreaterThan(6)
    expect(mapa().tokens).toBe(antes.tokens)

    // Com a Bia no vagão de minério: ela vai, no mesmo lugar dele, e o mapa muda no máximo a cada dois tiques.
    useMapStore.getState().loadMap(patio([]))
    tiques(1)
    const { x, y } = vivo().carros[1]
    useMapStore.getState().applyPlayerChange((m) => ({ ...m, tokens: [{ ...ficha('bia', 0, 0), x: x + 30, y }] }))
    let gravadas = 0
    const parar = useMapStore.subscribe((s, p) => {
      if (s.map.tokens !== p.map.tokens) gravadas += 1
    })
    useTrensStore.getState().acelerar('t')
    useTrensStore.getState().acelerar('t')
    tiques(25)
    parar()
    expect(vagaoDe('bia')).toBe(1)
    expect(Math.hypot((mapa().tokens[0]?.x ?? 0) - x, (mapa().tokens[0]?.y ?? 0) - y)).toBeGreaterThan(5 * G)
    expect(gravadas).toBeGreaterThan(8)
    expect(gravadas).toBeLessThanOrEqual(13)

    // A pausa e a batalha param o trem na hora; ao voltar ele arranca, e ela segue nele.
    const pausas: [string, () => void, () => void][] = [
      ['pausa', () => useTrensStore.getState().definirPausadas(new Set(['m'])), () => useTrensStore.getState().definirPausadas(new Set())],
      ['batalha', () => useBatalhaStore.getState().ligar('m'), () => useBatalhaStore.getState().desligar('m')],
    ]
    for (const [nome, parar_, voltar] of pausas) {
      parar_()
      tiques(1)
      const onde = vivo().estado.s
      tiques(10)
      expect(vivo().estado.s, nome).toBe(onde)
      expect(vagaoDe('bia'), nome).toBe(1)
      voltar()
      tiques(10)
      expect(vivo().estado.s, nome).not.toBe(onde)
      expect(vagaoDe('bia'), nome).toBe(1)
    }

    // O mestre põe uma sala no meio da viagem e desfaz: ninguém volta para o trilho.
    useMapStore.getState().mudarTrem('t', (t) => ({ ...t, nome: 'Expresso' }))
    tiques(6)
    useMapStore.getState().undo()
    tiques(6)
    expect(mapa().trens?.[0]?.nome).toBeUndefined()
    expect(vagaoDe('bia')).toBe(1)
    expect(vivo().bordo.map((p) => p.tokenId)).toEqual(['bia'])

    // Gravar e reabrir no meio da viagem.
    const arquivo = deserializeMap(serializeMap(mapa()))
    useTrensStore.getState().reset()
    useMapStore.getState().loadMap(arquivo)
    tiques(1)
    expect(vivo().estado.v).toBe(0)
    expect(vagaoDe('bia')).toBe(1)

    // Levada para dentro do túnel ela não deixa pegada, e salvar e reabrir ali não a larga no morro, nem com o trem que já sai andando.
    abrir(patio([noVagao('bia')], { ...tunel(30, 60), trem: SOZINHO, mapa: { rastros: { ligado: true, duracaoMin: 20, quem: 'todos' } } }))
    const pegadas: unknown[] = []
    const pararDeOlhar = useMapStore.subscribe((s, p) => pegadas.push(...passosDasFichas(p.map, s.map)))
    for (let i = 0; i < 100 && daFicha('bia')?.noTunel === undefined; i += 1) tiques(1)
    tiques(4)
    pararDeOlhar()
    expect.soft(daFicha('bia')?.noTunel).toBe('t')
    expect.soft(pegadas, 'quem é levada não pisa no chão').toEqual([])
    abrir(deserializeMap(serializeMap(mapa())))
    tiques(25)
    expect.soft(vivo().estado.andou).toBeGreaterThan(8)
    expect.soft(vagaoDe('bia'), 'reabriu dentro do túnel').toBe(1)

    // O trem que a jogadora não vê não a leva: o oculto, e o que já abre debaixo do morro em que ela está. O guarda do mestre vai.
    useVidaStore.getState().definirFichasDosJogadores(new Set(['bia']))
    const oculto: Jeito = { trem: { secret: true } }
    abrir(patio([noVagao('bia', oculto), noVagao('guarda', oculto)], oculto))
    aToda()
    const parada = lugarDe('bia')
    tiques(12)
    expect.soft(lugarDe('bia'), 'trem oculto').toEqual(parada)
    expect.soft(vagaoDe('guarda'), 'trem oculto').toBe(1)
    const debaixo = tunel(2, 48)
    const noMorro = noVagao('bia', debaixo)
    abrir(patio([noMorro], debaixo))
    aToda()
    tiques(12)
    expect.soft(lugarDe('bia'), 'em pé no morro').toEqual({ x: noMorro.x, y: noMorro.y, noTunel: undefined })

    // Na linha oculta sem túnel não há morro por cima: ele para antes de quem está nela, e leva o guarda.
    const linhaOculta: Jeito = { trilho: { secret: true } }
    abrir(patio([naLinha('bia')], linhaOculta))
    useMapStore.getState().applyPlayerChange((m) => ({ ...m, tokens: [...m.tokens, noVagao('guarda', linhaOculta)] }))
    aToda()
    tiques(60)
    expect.soft(vivo().bloqueio?.nome, 'linha oculta').toBe('bia')
    expect.soft(vagaoDe('guarda'), 'linha oculta').toBe(1)

    // A ficha de camada que os jogadores não veem não o para: eles veriam o trem parar por nada.
    abrir(patio([naLinha('bia')], { mapa: { ocultasDoJogador: ['tokens'] } }))
    aToda()
    tiques(60)
    expect.soft(vivo().estado.andou, 'camada oculta').toBeGreaterThan(40)

    // A pausa é da sala: reabrir o mapa com a cena pausada não solta o trem.
    useTrensStore.getState().definirPausadas(new Set(['m']))
    abrir(patio([], { trem: SOZINHO }))
    tiques(10)
    expect.soft(vivo().estado.andou, 'reabriu pausada').toBe(0)
    useTrensStore.getState().definirPausadas(new Set())

    // O mestre troca de cena: o trem fica onde estava, e não onde foi gravado há até 5 s.
    const [praca, torre] = [patio([], { trem: SOZINHO }), createEmptyMap('torre', 'Torre', 12, 10, G)]
    const adventure: Adventure = {
      version: 1,
      id: 'adv',
      name: 'Vila',
      startSceneId: 's_praca',
      scenes: [
        { id: 's_praca', name: 'Praça', file: 'map.json' },
        { id: 's_torre', name: 'Torre', file: 'scenes/s_torre/map.json' },
      ],
    }
    const [daPraca, daTorre] = adventure.scenes
    void useAdventureStore.getState().open({
      path: 'C:/mapas/vila/map.json',
      map: praca,
      adventure,
      adventureDir: 'C:/mapas/vila',
      activeSceneId: 's_praca',
      scenes: [
        { entry: daPraca, status: 'ok', map: praca },
        { entry: daTorre, status: 'ok', map: torre },
      ],
      changedSceneIds: [],
      adventureChanged: false,
      legacySources: [],
    })
    tiques(20)
    const naPraca = useTrensStore.getState().trens.get(chaveDoTrem('s_praca', 't'))?.estado.s
    useAdventureStore.getState().switchScene('s_torre')
    const guardada = useAdventureStore.getState().cache.s_praca
    expect.soft(guardada?.status === 'ok' ? sNoMapa(guardada.map) : undefined, 'trocou de cena').toBeCloseTo(naPraca ?? 0, 3)
    useAdventureStore.getState().reset()

    // Sair para o menu para os trens onde estão, e nenhum passo suja o mapa depois.
    abrir(patio([], { trem: SOZINHO }))
    tiques(12)
    const naSaida = vivo().estado.s
    useTrensStore.getState().pararTodos()
    const gravado = mapa()
    expect(sNoMapa(gravado)).toBeCloseTo(naSaida, 3)
    tiques(40)
    expect(mapa()).toBe(gravado)
  })
})
