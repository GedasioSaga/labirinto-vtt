/**
 * O METRÔ COM MAPA DE DENTRO (28/12/2026, `stores/aventura/fatiaDoDentroDoTrem.ts`): com todos lá dentro, e o mestre noutra cena, o trem
 * segue. Nenhum Ctrl+Z tira a cena de dentro de quem está nela, e ninguém fica lá sem saída: ou o mestre tira todos, ou nada muda.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { Adventure } from '../lib/adventure'
import type { MapData, Token } from '../types/map'
import type { Trem } from '../types/mapa/trens'

vi.mock('@tauri-apps/plugin-fs', () => ({ exists: vi.fn(async () => false), readDir: vi.fn(async () => []), readTextFile: vi.fn(async () => '') }))
vi.mock('@tauri-apps/plugin-dialog', () => ({ save: vi.fn(async () => null), open: vi.fn(async () => null) }))
vi.mock('@tauri-apps/api/core', () => ({ invoke: vi.fn(async () => undefined) }))
vi.mock('@tauri-apps/api/path', () => ({ appDataDir: vi.fn(async () => 'C:/appdata'), join: vi.fn(async (...partes: string[]) => partes.join('/')), dirname: vi.fn(async (p: string) => p) }))

const { useAdventureStore } = await import('./adventureStore')
const { useMapStore } = await import('./mapStore')
const { useVidaStore } = await import('./vidaStore')
const { useToastStore } = await import('./toastStore')
const { TIQUE_DO_TREM_MS, useTrensStore, chaveDoTrem, portasDe } = await import('./trensStore')
const { apagarOTrilho, mudarTipoEBitola } = await import('./mudarOsTrilhos')
const { viagemDosTrens } = await import('./trem/viagemDosTrens')
const { createEmptyMap } = await import('../lib/mapFactory')
const { folgaDoCarro } = await import('../regras/ferrovia/naFrente')
const { chegadaLaDentro, salasDosCarros } = await import('../regras/ferrovia/porDentro')

const G = 50
const Y = 10.5 * G
const METRO: Trem = {
  id: 'metro',
  nome: 'Linha azul',
  trilho: 'l',
  pos: 30,
  sentido: 1,
  velocidade: 6,
  vagoes: [{ id: 'a', tipo: 'metroPonta' }, { id: 'b', tipo: 'metro' }, { id: 'c', tipo: 'metroCauda' }],
}
const ANA: Token = { id: 'ana', characterId: null, playerCharacter: true, name: 'ana', x: 2.5 * G, y: 2.5 * G, size: 1, image: null }
const mapa = (): MapData => useMapStore.getState().map
const oMetro = (): Trem | undefined => mapa().trens?.find((t) => t.id === METRO.id)
const tiques = (n: number): void => void vi.advanceTimersByTime(n * TIQUE_DO_TREM_MS)
const frente = (): number => useTrensStore.getState().trens.get(chaveDoTrem('s_rua', METRO.id))?.carros[0].x ?? NaN
function daCena(sceneId: string): MapData {
  const slot = useAdventureStore.getState().cache[sceneId]
  if (slot?.status !== 'ok') throw new Error(`a cena ${sceneId} não abriu`)
  return slot.map
}

/** A rua, com a linha e ainda sem trem, e a torre ao lado. */
function abrirCidade(): void {
  const rua: MapData = { ...createEmptyMap('rua', 'Rua', 120, 20, G), trilhos: [{ id: 'l', tipo: 'metro', bitola: 1.1, pontos: Array.from({ length: 119 }, (_, i) => ({ x: (i + 1) * G, y: Y })) }], tokens: [ANA] }
  const adventure: Adventure = {
    version: 1,
    id: 'adv',
    name: 'Cidade',
    startSceneId: 's_rua',
    scenes: [
      { id: 's_rua', name: 'Rua', file: 'map.json' },
      { id: 's_torre', name: 'Torre', file: 'scenes/s_torre/map.json' },
    ],
  }
  const [daRua, daTorre] = adventure.scenes
  void useAdventureStore.getState().open({
    path: 'C:/mapas/cidade/map.json',
    map: rua,
    adventure,
    adventureDir: 'C:/mapas/cidade',
    activeSceneId: 's_rua',
    scenes: [
      { entry: daRua, status: 'ok', map: rua },
      { entry: daTorre, status: 'ok', map: createEmptyMap('torre', 'Torre', 12, 10, G) },
    ],
    changedSceneIds: [],
    adventureChanged: false,
    legacySources: [],
  })
}

describe('o metrô com mapa de dentro', () => {
  beforeEach(() => vi.useFakeTimers({ now: 1_000_000 }))
  afterEach(() => {
    useVidaStore.getState().definirFichasDosJogadores(new Set())
    useMapStore.getState().loadMap(createEmptyMap('vazio', 'Vazio', 10, 10, G))
    useTrensStore.getState().reset()
    vi.useRealTimers()
  })

  it('segue com todos lá dentro, o Ctrl+Z não desfaz a cena, e ninguém fica nela sem saída', () => {
    abrirCidade()
    expect(useMapStore.getState().porTrem(METRO)).toBe(true)
    const { criarDentroDoTrem, transferToken, switchScene, desligarDentroDoTrem } = useAdventureStore.getState()
    const passos = useMapStore.getState().past.length
    const dentro = criarDentroDoTrem(METRO.id, 'Linha azul por dentro', null)
    if (dentro === null) throw new Error('não criou')
    // Uma sala por vagão, sem virar passo do desfazer; e uma cena só por trem.
    const salas = salasDosCarros(oMetro() ?? METRO, daCena(dentro))
    expect(salas.map((s) => s.vagao)).toEqual([0, 1, 2])
    expect(useMapStore.getState().past).toHaveLength(passos)
    expect(criarDentroDoTrem(METRO.id, 'Outra', null)).toBeNull()

    // A Ana entra no vagão do meio e o mestre vai para a torre: na rua não ficou ninguém, e o trem continua.
    const casa = chegadaLaDentro(salas, { vagao: 1, frente: 0, lado: 1 }, G)
    if (casa === null) throw new Error('sem sala')
    expect(transferToken('ana', 's_rua', dentro, casa.x, casa.y)).toBe(true)
    useVidaStore.getState().definirFichasDosJogadores(new Set(['ana']))
    tiques(1)
    useTrensStore.getState().acelerar(METRO.id)
    useTrensStore.getState().acelerar(METRO.id)
    tiques(10)
    switchScene('s_torre')
    const antes = frente()
    tiques(40)
    expect(frente() - antes).toBeGreaterThan(10 * G)
    // Lá dentro o fundo corre com ele, e só na cena dele.
    expect([...viagemDosTrens()].map(([cena, { ritmo }]) => [cena, ritmo > 0])).toEqual([[dentro, true]])

    // De volta à rua: com ela lá dentro, nada tira a saída dela, nem desfazer até antes de o trem existir.
    switchScene('s_rua')
    tiques(1)
    const [linha] = mapa().trilhos ?? []
    expect(desligarDentroDoTrem(METRO.id)).toBe(false)
    expect(useMapStore.getState().apagarTrem(METRO.id)).toBe(false)
    apagarOTrilho(linha.id)
    mudarTipoEBitola(linha, { tipo: 'carga' })
    useMapStore.getState().setSelection([{ kind: 'trilho', id: linha.id }])
    useMapStore.getState().removeSelected()
    expect([mapa().trilhos, oMetro()?.dentro]).toEqual([[linha], dentro])
    while (useMapStore.getState().past.length > 0) useMapStore.getState().undo()
    expect(oMetro()).toMatchObject({ dentro, vagoes: [{ id: 'a' }, { id: 'b', sala: oMetro()?.vagoes[1].sala }, { id: 'c' }] })
    expect(salasDosCarros(oMetro() ?? METRO, daCena(dentro))).toHaveLength(3)

    // "Tirar todos", no aviso: ao lado do carro em que ela estava, fora do trilho. Aí o mapa de dentro pode sair, e a cena fica.
    tiques(1)
    useToastStore.getState().toasts.find((t) => t.actions?.[0]?.label === 'Tirar todos')?.actions?.[0]?.run()
    const ana = mapa().tokens.find((t) => t.id === 'ana')
    const carros = useTrensStore.getState().trens.get(chaveDoTrem('s_rua', METRO.id))?.carros ?? []
    const folgas = carros.map((c) => folgaDoCarro(c, { x: ana?.x ?? c.x, y: ana?.y ?? c.y, raio: G / 2 }))
    expect(folgas).toHaveLength(3)
    expect(Math.min(...folgas)).toBeGreaterThanOrEqual(0)
    expect(folgas[1]).toBeLessThan(2 * G)
    expect(desligarDentroDoTrem(METRO.id)).toBe(true)
    expect(oMetro()?.dentro).toBeUndefined()
    expect(oMetro()?.vagoes.some((v) => v.sala !== undefined)).toBe(false)
    expect(daCena(dentro).regions).toHaveLength(3)
    expect(useMapStore.getState().apagarTrem(METRO.id)).toBe(true)
  })

  it('quem o mestre tira de dentro fica numa casa em que não segura o próprio trem', () => {
    // Com a linha por aqui, a primeira casa da grade ao lado da frente fica fora do trem por menos do que ele aceita.
    for (let k = 0; k < 8; k += 1) {
      abrirCidade()
      const y = (10 + k / 40) * G
      useMapStore.getState().loadMap({ ...mapa(), trilhos: (mapa().trilhos ?? []).map((l) => ({ ...l, pontos: l.pontos.map((p) => ({ x: p.x, y })) })) })
      useTrensStore.getState().reset()
      expect(useMapStore.getState().porTrem(METRO)).toBe(true)
      const { criarDentroDoTrem, transferToken } = useAdventureStore.getState()
      const dentro = criarDentroDoTrem(METRO.id, 'Por dentro', null)
      const casa = dentro === null ? null : chegadaLaDentro(salasDosCarros(oMetro() ?? METRO, daCena(dentro)), { vagao: 0, frente: 0, lado: -1 }, G)
      if (dentro === null || casa === null) throw new Error('sem sala')
      transferToken('ana', 's_rua', dentro, casa.x, casa.y)
      useVidaStore.getState().definirFichasDosJogadores(new Set(['ana']))
      tiques(1)
      useAdventureStore.getState().desligarDentroDoTrem(METRO.id)
      useToastStore.getState().toasts.filter((t) => t.actions?.[0]?.label === 'Tirar todos').at(-1)?.actions?.[0]?.run()
      expect(mapa().tokens.map((t) => t.id)).toEqual(['ana'])
      useTrensStore.getState().acelerar(METRO.id)
      useTrensStore.getState().acelerar(METRO.id)
      const antes = frente()
      tiques(30)
      expect([k, useTrensStore.getState().trens.get(chaveDoTrem('s_rua', METRO.id))?.bloqueio?.nome, frente() - antes > 5 * G]).toEqual([k, undefined, true])
    }
  })

  it('quem espera na plataforma, na primeira fileira que seja, não segura o trem nem é avisado; quem está no trilho, sim', () => {
    /** A viagem até a estação e além dela, com a Ana em pé neste lugar. */
    const viagem = (y: number, ana: Token, plataforma?: number) => {
      const estacoes = [{ id: 'central', nome: 'Central', trilho: 'l', pos: 60, lado: 1 as const, esperaS: 5, ...(plataforma === undefined ? {} : { plataforma }) }]
      const trem: Trem = { ...METRO, aviso: { antesS: 6, tremor: 40 } }
      useMapStore.getState().loadMap({ ...createEmptyMap('rua', 'Rua', 120, 20, G), trilhos: [{ id: 'l', tipo: 'metro', bitola: 1.1, pontos: Array.from({ length: 119 }, (_, i) => ({ x: (i + 1) * G, y })) }], trens: [trem], estacoes, tokens: [ana] })
      useTrensStore.getState().reset()
      tiques(1)
      useTrensStore.getState().acelerar(METRO.id)
      useTrensStore.getState().acelerar(METRO.id)
      const visto = { portas: 0, avisos: 0, bloqueio: '', passou: false }
      for (let i = 0; i < 200; i += 1) {
        tiques(1)
        const { trens, aviso } = useTrensStore.getState()
        const vivo = [...trens.values()][0]
        visto.portas = Math.max(visto.portas, portasDe(vivo))
        visto.avisos = Math.max(visto.avisos, aviso?.fichas.length ?? 0)
        visto.bloqueio ||= vivo.bloqueio?.nome ?? ''
        visto.passou ||= vivo.carros[2].x > 75 * G
      }
      const depois = mapa().tokens[0]
      return { ...visto, ficou: depois.x === ana.x && depois.y === ana.y }
    }
    for (let k = 0; k < 20; k += 1) {
      const y = (6 + k / 20) * G
      // A primeira casa da grade com o meio no piso, que começa a 1,25 casa do meio da linha.
      const casa = { ...ANA, x: 65.5 * G, y: (Math.ceil(y / G + 1.25 - 0.5) + 0.5) * G }
      for (const plataforma of [undefined, 0]) expect(viagem(y, casa, plataforma), `linha em ${y / G}, ${plataforma === 0 ? 'sem desenho' : 'com o piso'}`).toEqual({ portas: 1, avisos: 0, bloqueio: '', passou: true, ficou: true })
    }
    // No trilho, em frente à mesma plataforma, e do lado que não tem plataforma, tudo como antes.
    for (const y of [6.5, 5.1]) expect(viagem(6 * G, { ...ANA, x: 65.5 * G, y: y * G })).toMatchObject({ portas: 0, avisos: 1, bloqueio: 'ana', passou: false, ficou: true })
  })
})
