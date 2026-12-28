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
const { TIQUE_DO_TREM_MS, useTrensStore, chaveDoTrem, guardarOsTrensDeAgora, quemVaiNoTrem } = await import('./trensStore')
const { apagarOTrecho, mudarTipoEBitola } = await import('./mudarOsTrilhos')
const { useFerramentaDosTrilhos } = await import('./ferramentaDosTrilhos')
const { useToastStore } = await import('./toastStore')
const { buildPin, createEmptyMap } = await import('../lib/mapFactory')
const { deserializeMap, serializeMap } = await import('../lib/mapFile')
const { lugarDoTremNoMapa, tremDoMapa } = await import('../regras/ferrovia/naCena')
const { lugarNoTrem } = await import('../regras/ferrovia/quemVai')
const { linhaDoTrilho, maisPerto, posDoS } = await import('../regras/ferrovia/linha')
const { cortarTrecho, soOPedaco } = await import('../regras/ferrovia/trechos')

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

/** Uma carroça neste lugar, com o Caio nela, a tocha presa nele e o sino preso nela. */
function comCarroca(em: Pick<Token, 'x' | 'y'>): Pick<MapData, 'tokens' | 'lights' | 'pins'> {
  const { x, y } = em
  return {
    tokens: [{ ...ficha('carroca', 0, 0), x, y, size: 2, veiculo: { lugares: 2, passageiros: ['caio'] } }, { ...ficha('caio', 0, 0), x: x + G / 2, y }],
    lights: [{ id: 'tocha', x: x + G / 2, y, radius: 200, color: '#ffcc88', intensity: 1, attachedTokenId: 'caio' }],
    pins: [{ ...buildPin('sino', { x, y: y - G / 2 }, 'exclamacao'), presoA: 'carroca' }],
  }
}

/** De quem leva até o que ele leva, em casas: o Caio, a tocha dele e o sino da carroça. */
function oQueVaiJunto(): number[] {
  const { tokens, lights, pins } = mapa()
  const [carroca, caio] = ['carroca', 'caio'].map((id) => tokens.find((t) => t.id === id) ?? ficha(id, NaN, NaN))
  const longe = (a: Pick<Token, 'x' | 'y'>, b: Pick<Token, 'x' | 'y'>): number => Math.round((Math.hypot(a.x - b.x, a.y - b.y) / G) * 100) / 100
  return [longe(caio, carroca), longe(lights[0], caio), longe(pins[0], carroca)]
}

/** O lugar da ficha dentro do vagão, em casas. */
const lugarNoCarro = (id: string): { vagao: number; frente: number; lado: number } | undefined => quemVaiNoTrem(vivo(), mapa().tokens).find((p) => p.tokenId === id)

const daFicha = (id: string): Token | undefined => mapa().tokens.find((t) => t.id === id)
const lugarDe = (id: string) => ({ x: daFicha(id)?.x, y: daFicha(id)?.y, noTunel: daFicha(id)?.noTunel })
/** Onde a frente do trem está pelo que o mapa diz. */
function sNoMapa(map: MapData): number | undefined {
  const [trem] = map.trens ?? []
  return trem === undefined ? undefined : lugarDoTremNoMapa(map, trem)?.s
}

/** O mestre muda as linhas, como a ferramenta faz. */
function mudarALinha(trocar: (linha: Trilho) => Trilho[]): boolean {
  guardarOsTrensDeAgora()
  return useMapStore.getState().trocarTrilhos((trilhos) => trilhos.flatMap((t) => (t.id === 'l' ? trocar(t) : [t])))
}

/** O Selecionar com a linha, sozinha ou com a ficha, andando de lado. */
function moverALinha(casas: number, comAFicha: boolean): void {
  const { setSelection, moveSelectionBy } = useMapStore.getState()
  setSelection([{ kind: 'trilho', id: 'l' }, ...(comAFicha ? [{ kind: 'token' as const, id: 'bia' }] : [])])
  moveSelectionBy(casas * G, 0)
}

/** O pátio como a praça de uma aventura, com a torre ao lado. */
function abrirVila(praca: MapData): void {
  const torre = createEmptyMap('torre', 'Torre', 12, 10, G)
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
}

const avisos = (comeco: string): number => useToastStore.getState().toasts.filter((t) => t.text.startsWith(comeco)).length
const emCasas = (pontos: readonly (readonly [number, number])[]): Trilho['pontos'] => pontos.map(([x, y]) => ({ x: x * G, y: y * G }))

/** O truque mais longe do trilho desenhado agora, em casas. */
function truquesForaDaLinha(): number {
  const linhas = (mapa().trilhos ?? []).map((t) => linhaDoTrilho(t, G))
  return Math.max(
    ...vivo().carros.flatMap(({ x, y, ang, truque }) =>
      [1, -1].map((lado) => Math.min(...linhas.map((l) => maisPerto(l, { x: x + Math.cos(ang) * truque * lado, y: y + Math.sin(ang) * truque * lado })?.distancia ?? Infinity)) / G),
    ),
  )
}

/** Cada passo muda a lista de pontos de um jeito: a volta abre, ganha pontos no começo, anda de lado e muda de largura. */
const PASSOS: readonly [string, (linha: Trilho) => Trilho[]][] = [
  ['cortar', (l) => cortarTrecho(l, 60, 66, G, () => 'l2')],
  ['emendar', (l) => [{ ...l, pontos: [...[6, 5, 4, 3, 2, 1].map((k) => ({ x: l.pontos[0].x + k * G, y: l.pontos[0].y - k * 0.3 * G })), ...l.pontos] }]],
  ['puxar', (l) => [{ ...l, pontos: l.pontos.map((p) => ({ x: p.x + 0.8 * G, y: p.y - 0.5 * G })) }]],
  ['bitola', (l) => [{ ...l, bitola: 1.6 }]],
]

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
    // Nem quando ela vai na carroça do guarda.
    abrir(patio([noVagao('bia', oculto), { ...noVagao('guarda', oculto), veiculo: { lugares: 2, passageiros: ['bia'] } }], oculto))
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
    abrirVila(patio([], { trem: SOZINHO }))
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

  it('mexer na linha não tira o trem do trilho nem quem vai nele, parado ou andando, e o Ctrl+Z também não', () => {
    for (const andando of [false, true]) {
      abrir(patio([noVagao('bia')]))
      if (andando) aToda()
      tiques(andando ? 8 : 1)
      let [antes] = vivo().carros
      const conferir = (passo: string): void => {
        tiques(2)
        const nome = `${passo}, ${andando ? 'andando' : 'parado'}`
        expect.soft(mapa().trens?.length, nome).toBe(1)
        expect.soft(vagaoDe('bia'), nome).toBe(1)
        expect.soft(truquesForaDaLinha(), nome).toBeLessThan(0.05)
        expect.soft(vivo().estado.v > 0, nome).toBe(andando)
        const [agora] = vivo().carros
        expect.soft(Math.hypot(agora.x - antes.x, agora.y - antes.y) / G, `${nome}: o trem pulou`).toBeLessThan(andando ? 4 : 1.2)
        antes = agora
      }
      for (const [passo, trocar] of PASSOS) {
        expect.soft(mudarALinha(trocar), passo).toBe(true)
        conferir(passo)
      }
      for (const [passo] of [...PASSOS].reverse()) {
        useMapStore.getState().undo()
        conferir(`desfazer ${passo}`)
      }
      // Dois Ctrl+Y e dois Ctrl+Z no mesmo tique: o relógio só vê o último.
      useMapStore.getState().redo()
      useMapStore.getState().redo()
      conferir('refazer dois')
      useMapStore.getState().undo()
      useMapStore.getState().undo()
      conferir('desfazer dois')
    }

    // A linha e a ficha movidas juntas pelo Selecionar: ela vai o mesmo tanto que a linha, e nenhum Ctrl+Z a tira do lugar no vagão.
    for (const andando of [false, true]) {
      abrir(patio([noVagao('bia')]))
      if (andando) aToda()
      tiques(andando ? 8 : 1)
      const noComeco = lugarNoCarro('bia')
      const conferir = (passo: string): void => {
        tiques(1)
        const agora = lugarNoCarro('bia')
        const nome = `${passo}, ${andando ? 'andando' : 'parado'}`
        expect.soft(agora?.vagao, nome).toBe(1)
        expect.soft(Math.hypot((agora?.frente ?? 9) - (noComeco?.frente ?? 0), (agora?.lado ?? 9) - (noComeco?.lado ?? 0)), nome).toBeLessThan(0.05)
      }
      moverALinha(2.5, false)
      conferir('só a linha')
      moverALinha(1, true)
      conferir('linha e ficha')
      useMapStore.getState().undo()
      conferir('desfazer linha e ficha')
      useMapStore.getState().redo()
      conferir('refazer linha e ficha')
      // O Ctrl+Z segurado: os dois passos no mesmo tique.
      useMapStore.getState().undo()
      useMapStore.getState().undo()
      conferir('desfazer os dois')
    }

    // O corte que não deixa linha para ele é recusado, e o aviso não se empilha.
    abrir(patio([]))
    mudarALinha(PASSOS[0][1])
    tiques(2)
    const inteira = mapa().trilhos
    const lugar = vivo().guardado.pos
    for (let i = 0; i < 2; i += 1) expect.soft(mudarALinha((l) => [soOPedaco(l, lugar - 4, lugar + 4, G)])).toBe(false)
    expect.soft(mapa().trilhos).toBe(inteira)
    expect.soft(avisos('O trem não caberia mais')).toBe(1)

    // Apagar o trecho debaixo do trem, com sobra de linha para ele em outro lugar: ele pularia para lá, e o Ctrl+Z o deixaria longe de quem ia nele.
    abrir(patio([noVagao('bia')]))
    const volta = mapa()
    const [aVolta] = volta.trilhos ?? []
    const debaixo = vivo().carros[1]
    const daVolta = linhaDoTrilho(aVolta, G)
    const noChao = maisPerto(daVolta, debaixo)?.s ?? 0
    expect.soft(apagarOTrecho(aVolta, posDoS(daVolta, noChao - G), posDoS(daVolta, noChao + G)), 'debaixo do trem').toBe(false)
    expect.soft(mapa().trilhos, 'debaixo do trem').toBe(volta.trilhos)
    expect.soft(avisos('Há um trem em cima deste trecho')).toBe(1)
    const doOutroLado = noChao + daVolta.total / 2
    expect.soft(apagarOTrecho(aVolta, posDoS(daVolta, (doOutroLado - G) % daVolta.total), posDoS(daVolta, (doOutroLado + G) % daVolta.total)), 'do outro lado').toBe(true)
    expect.soft(vagaoDe('bia'), 'do outro lado').toBe(1)

    // Nem apagar com o Selecionar, nem recortar, a linha emendada em que o resto do trem está: nada sai, e a escolha fica.
    const emendadas: Trilho[] = [
      { id: 'l', tipo: 'carga', bitola: 1.4, pontos: emCasas([[2, 10], [4, 10], [6, 10]]) },
      { id: 'l2', tipo: 'carga', bitola: 1.4, pontos: emCasas([[6, 10], [14, 10], [22, 10], [30, 10]]) },
    ]
    abrir(patio([ficha('bia', 20, 20)], { trem: { pos: 1 }, mapa: { trilhos: emendadas } }))
    const emendado = mapa()
    const escolha = [{ kind: 'trilho' as const, id: 'l2' }, { kind: 'token' as const, id: 'bia' }]
    useMapStore.getState().setSelection(escolha)
    useMapStore.getState().removeSelected()
    expect.soft(mapa(), 'Delete').toBe(emendado)
    useMapStore.getState().setSelection(escolha)
    expect.soft(useMapStore.getState().cutSelected(), 'Ctrl+X').toBe(false)
    expect.soft(mapa(), 'Ctrl+X').toBe(emendado)
    expect.soft([useMapStore.getState().clipboard, useMapStore.getState().selection.length]).toEqual([null, 2])
    expect.soft(avisos('O trem não caberia mais')).toBe(1)

    // Trocar o tipo do ramal levaria a linha ligada, e o trem dela sumiria calado. A linha escolhida, com o trem à vista na ficha dela, pode.
    const comRamal: Trilho[] = [
      { id: 'l', tipo: 'carga', bitola: 1.4, pontos: emCasas([[2, 10], [10, 10], [20, 10], [30, 10], [40, 10]]) },
      { id: 'r', tipo: 'carga', bitola: 1.4, pontos: emCasas([[20, 10], [23, 10.2], [26, 11], [30, 13], [34, 15]]) },
    ]
    const tipos = (): (string | undefined)[] => ['l', 'r'].map((id) => mapa().trilhos?.find((t) => t.id === id)?.tipo)
    const trocarOTipo = (id: string, tipo: Trilho['tipo']): void => {
      const linha = mapa().trilhos?.find((t) => t.id === id)
      if (linha !== undefined) mudarTipoEBitola(linha, { tipo })
      tiques(1)
    }
    abrir(patio([], { trem: { pos: 1 }, mapa: { trilhos: comRamal } }))
    useFerramentaDosTrilhos.getState().setMudarAsLigadas(true)
    trocarOTipo('r', 'metro')
    expect.soft(tipos(), 'ramal com a linha do trem ligada').toEqual(['carga', 'carga'])
    expect.soft(avisos('Uma linha ligada a esta tem um trem')).toBe(1)
    trocarOTipo('l', 'metro')
    expect.soft(tipos(), 'a linha do trem').toEqual(['metro', 'metro'])
    // Guardado na linha que virou metrô, ele não se perde quando ela é cortada.
    mudarALinha((l) => cortarTrecho(l, 2.4, 2.6, G, () => 'l3'))
    trocarOTipo('l', 'carga')
    expect.soft(mapa().trens?.map((t) => t.trilho), 'cortada').toEqual(['l'])
    expect.soft(truquesForaDaLinha()).toBeLessThan(0.05)

    // O trem que a jogadora não vê leva o guarda e a deixa onde está: levada, ela saberia dele.
    useVidaStore.getState().definirFichasDosJogadores(new Set(['bia']))
    const oculto: Jeito = { trem: { secret: true } }
    abrir(patio([noVagao('bia', oculto), noVagao('guarda', oculto)], oculto))
    const parada = lugarDe('bia')
    expect.soft(mudarALinha(PASSOS[2][1])).toBe(true)
    tiques(2)
    expect.soft(lugarDe('bia'), 'trem oculto').toEqual(parada)
    expect.soft(lugarDe('guarda').x, 'trem oculto').toBeCloseTo((parada.x ?? 0) + 0.8 * G, 0)
  })

  it('ir a outra cena e voltar não para o trem; quem fica debaixo dele sai de lá ou não vai junto; e ele diz por que está parado', () => {
    // Sozinho ou de mão, com a jogadora a bordo (a cena segue andando sem o mestre) ou vazia (o trem espera): na volta, a mesma viagem.
    for (const [jeito, trem] of [['sozinho', SOZINHO], ['de mão', {}]] as const) {
      for (const comEla of [true, false]) {
        const nome = `${jeito}, ${comEla ? 'com a jogadora' : 'vazio'}`
        useVidaStore.getState().definirFichasDosJogadores(new Set(comEla ? ['bia'] : []))
        abrirVila(patio(comEla ? [noVagao('bia')] : [], { trem }))
        tiques(1)
        if (jeito === 'de mão') aToda()
        tiques(20)
        const naPraca = () => useTrensStore.getState().trens.get(chaveDoTrem('s_praca', 't'))
        const antes = naPraca()
        useAdventureStore.getState().switchScene('s_torre')
        tiques(5)
        useAdventureStore.getState().switchScene('s_praca')
        tiques(1)
        const agora = naPraca()
        expect.soft(agora?.estado.v, nome).toBeGreaterThan((antes?.estado.v ?? 0) - 0.5)
        expect.soft(agora?.estado.marcha, nome).toBe(2)
        expect.soft(agora?.bordo.map((p) => p.tokenId), nome).toEqual(comEla ? ['bia'] : [])
        // Vazio ele esperou: um tique de viagem. Com ela, os seis.
        const andou = (agora?.estado.andou ?? 0) - (antes?.estado.andou ?? 0)
        expect.soft(andou, nome).toBeGreaterThan(comEla ? 4 : 0.5)
        expect.soft(andou, nome).toBeLessThan(comEla ? 8 : 1.6)
        useAdventureStore.getState().reset()
      }
    }
    useVidaStore.getState().definirFichasDosJogadores(new Set())

    // Parado em cima de alguém pela pausa da cena: ela vai para o lado, o mestre lê, e na partida ela fica.
    const pararEmCimaDe = (id: string, jeito: Jeito, extra: Partial<Token> = {}): void => {
      abrir(patio([{ ...naLinha(id), ...extra }], { ...jeito, trem: { ...SOZINHO, passa: true, ...jeito.trem } }))
      for (let i = 0; i < 200 && vagaoDe(id) === undefined; i += 1) tiques(1)
      // Mexida debaixo do trem que passa, ela não sobe nele.
      useMapStore.getState().applyPlayerChange((m) => ({ ...m, tokens: m.tokens.map((t) => (t.id === id ? { ...t, x: t.x + 2 } : t)) }))
      tiques(1)
      expect.soft(vagaoDe(id), `${id} debaixo`).toBeDefined()
      expect.soft(vivo().bordo, `${id} debaixo`).toEqual([])
      useTrensStore.getState().definirPausadas(new Set(['m']))
      tiques(2)
    }
    const seguir = (id: string): void => {
      const onde = lugarDe(id)
      useTrensStore.getState().definirPausadas(new Set())
      const deOnde = vivo().estado.andou
      tiques(15)
      expect.soft(vivo().estado.andou - deOnde, `${id}: o trem seguiu`).toBeGreaterThan(2)
      expect.soft(lugarDe(id), `${id}: ficou`).toEqual(onde)
      expect.soft(vivo().bordo, id).toEqual([])
    }
    pararEmCimaDe('bia', {})
    expect.soft(vagaoDe('bia'), 'foi para o lado').toBeUndefined()
    const daBia = daFicha('bia')
    const linha = linhaDoTrilho({ pontos: VOLTA, anel: true }, G)
    expect.soft((daBia === undefined ? 0 : (maisPerto(linha, daBia)?.distancia ?? 0)) / G, 'fora do trilho').toBeGreaterThan(2)
    expect.soft(avisos('O trem parou em cima de bia')).toBe(1)
    seguir('bia')

    // A travada não se mexe, e o guarda à vista debaixo de um trem oculto também não: pular sozinho contaria que há um trem ali.
    pararEmCimaDe('presa', {}, { locked: true })
    expect.soft(vagaoDe('presa'), 'travada').toBeDefined()
    expect.soft(quemVaiNoTrem(vivo(), mapa().tokens), 'travada').toEqual([])
    expect.soft(avisos('presa está debaixo do trem')).toBe(1)
    seguir('presa')
    const antesDele = naLinha('guarda')
    pararEmCimaDe('guarda', { trem: { secret: true } })
    expect.soft(lugarDe('guarda'), 'trem oculto').toEqual({ x: antesDele.x + 2, y: antesDele.y, noTunel: undefined })
    expect.soft(avisos('guarda está debaixo do trem')).toBe(1)
    seguir('guarda')

    // A carroça sai com quem está nela, a tocha dele e o sino; e no vagão o trem leva tudo, sem ninguém descer dela.
    const junto = [0.5, 0, 0.5]
    pararEmCimaDe('carroca', { mapa: comCarroca(naLinha('carroca')) })
    expect.soft([vagaoDe('carroca'), vagaoDe('caio')], 'a carroça e o Caio saíram').toEqual([undefined, undefined])
    expect.soft(oQueVaiJunto().map((casas, i) => Math.abs(casas - junto[i]) < 0.05), 'empurrada').toEqual([true, true, true])
    expect.soft([avisos('O trem parou em cima de carroca'), avisos('O trem parou em cima de caio')]).toEqual([1, 0])
    seguir('carroca')
    abrir(patio([], { mapa: comCarroca(noVagao('carroca')) }))
    const naEstacao = lugarDe('carroca')
    aToda()
    tiques(15)
    expect.soft(Math.hypot((lugarDe('carroca').x ?? 0) - (naEstacao.x ?? 0), (lugarDe('carroca').y ?? 0) - (naEstacao.y ?? 0)) / G, 'a carroça viajou').toBeGreaterThan(3)
    expect.soft(oQueVaiJunto(), 'no vagão').toEqual(junto)
    expect.soft(daFicha('carroca')?.veiculo?.passageiros, 'no vagão').toEqual(['caio'])

    // Linha dupla: o empurrão não a põe em cima do trem parado ao lado, nem no trilho vazio dele.
    const dupla = ([['l', 10], ['l2', 14]] as const).map(([id, y]): Trilho => ({ id, tipo: 'carga', bitola: 1.4, pontos: emCasas([2, 20, 40, 60].map((x) => [x, y] as const)) }))
    const indo: Trem = { ...TREM, ...SOZINHO, passa: true, pos: 1 }
    for (const vizinho of [[{ ...TREM, id: 'outro', trilho: 'l2', pos: 1.65 }], []]) {
      const nome = vizinho.length > 0 ? 'com trem ao lado' : 'trilho vazio ao lado'
      pararEmCimaDe('bia', { mapa: { tokens: [ficha('bia', 30, 10.5)], trilhos: dupla, trens: [indo, ...vizinho] } })
      const doMeio = dupla.map((l) => (maisPerto(linhaDoTrilho(l, G), daFicha('bia') ?? { x: 0, y: 0 })?.distancia ?? 0) / G)
      expect.soft(Math.min(...doMeio), nome).toBeGreaterThan(2)
      const noOutro = useTrensStore.getState().trens.get(chaveDoTrem('', 'outro'))
      expect.soft(noOutro === undefined ? [] : quemVaiNoTrem(noOutro, mapa().tokens), nome).toEqual([])
      seguir('bia')
    }

    // Por que ele está parado: a ponta da linha, ou o outro trem.
    const reta: Trilho[] = [{ id: 'l', tipo: 'carga', bitola: 1.4, pontos: emCasas([[2, 10], [20, 10], [40, 10], [60, 10]]) }]
    abrir(patio([], { mapa: { trilhos: reta }, trem: { pos: 2 } }))
    expect.soft(vivo().porque, 'parado por querer').toBeNull()
    aToda()
    tiques(60)
    expect.soft([vivo().estado.v, vivo().porque]).toEqual([0, 'fim'])
    abrir(patio([], { mapa: { trilhos: reta, trens: [{ ...TREM, pos: 1 }, { ...TREM, id: 'outro', pos: 2.6 }] } }))
    aToda()
    tiques(60)
    expect.soft([vivo().estado.v, vivo().porque]).toEqual([0, 'outro-trem'])

    // O aviso a quem está no trilho: uma `vez` por chegada, só à ficha de jogadora, e o trem que parou por ela avisa de novo ao partir.
    const vezes = new Map<number, string>()
    const largar = useTrensStore.subscribe(({ aviso }) => aviso?.fichas.forEach((f) => vezes.set(f.vez, f.tokenId)))
    const chega = (t: Token, jeito: Partial<Trem> = {}): string[] => {
      vezes.clear()
      abrir(patio([t], { trem: { aviso: { antesS: 2, tremor: 60 }, ...jeito } }))
      aToda()
      tiques(50)
      return [...vezes.values()]
    }
    const daMesa: Token = { ...naLinha('bia'), playerCharacter: true }
    expect.soft(chega(daMesa)).toEqual(['bia'])
    expect.soft([vivo().estado.v, daFicha('bia')?.x], 'só avisa: o trem parou antes, e ela não saiu do lugar').toEqual([0, daMesa.x])
    useTrensStore.getState().deixarPassar('t')
    tiques(10)
    expect.soft([...vezes.values()], 'partiu de novo para cima dela').toEqual(['bia', 'bia'])
    // A cena pausada com o trem já em cima dela, por mais tempo que a chegada dura: na volta ele parte do zero, e avisa de novo.
    vezes.clear()
    abrir(patio([daMesa], { trem: { aviso: { antesS: 2, tremor: 60 } } }))
    aToda()
    for (let i = 0; i < 100 && (vezes.size === 0 || vivo().estado.v > 2); i += 1) tiques(1)
    useTrensStore.getState().definirPausadas(new Set(['m']))
    tiques(60)
    useTrensStore.getState().definirPausadas(new Set())
    tiques(20)
    expect.soft([...vezes.values()], 'voltou da pausa').toEqual(['bia', 'bia'])
    expect.soft(chega(naLinha('npc')), 'o NPC').toEqual([])
    expect.soft(chega({ ...daMesa, hidden: true }), 'a ficha escondida').toEqual([])
    expect.soft(chega(daMesa, { secret: true }), 'o trem oculto').toEqual([])
    expect.soft(chega(daMesa, { aviso: undefined }), 'desligado').toEqual([])
    largar()
  })
})
