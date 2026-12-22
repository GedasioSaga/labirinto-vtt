/**
 * O RELÓGIO DA VIDA (R0.1): em cena com vida, um tique muda o mapa UMA vez (todas as
 * fichas com vida juntas), fora do Ctrl+Z; a patrulha antiga pula a ficha com vida;
 * cena sem vida não liga relógio nenhum.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { Figurante, Ponto } from '../lib/vida/tipos'
import type { AreaDeGente, MapData, Token } from '../types/map'

vi.mock('@tauri-apps/plugin-fs', () => ({
  writeTextFile: vi.fn(async () => undefined),
  rename: vi.fn(async () => undefined),
  mkdir: vi.fn(async () => undefined),
  exists: vi.fn(async () => false),
  readTextFile: vi.fn(async () => {
    throw new Error('sem disco neste teste')
  }),
  readDir: vi.fn(async () => []),
  stat: vi.fn(async () => ({ mtime: null })),
  remove: vi.fn(async () => undefined),
  copyFile: vi.fn(async () => undefined),
}))
vi.mock('@tauri-apps/plugin-dialog', () => ({ save: vi.fn(async () => null), open: vi.fn(async () => null) }))
vi.mock('@tauri-apps/api/core', () => ({ invoke: vi.fn(async () => undefined) }))
vi.mock('@tauri-apps/api/path', () => ({
  appDataDir: vi.fn(async () => 'C:/appdata'),
  join: vi.fn(async (...parts: string[]) => parts.join('/')),
  dirname: vi.fn(async (path: string) => path.slice(0, path.lastIndexOf('/'))),
}))

const { useAdventureStore } = await import('./adventureStore')
const { useMapStore } = await import('./mapStore')
const { usePatrulhaAndandoStore } = await import('./patrulhaAndandoStore')
const { usePausaDosNpcsStore } = await import('./pausaDosNpcsStore')
const { useVidaStore } = await import('./vidaStore')
const { createEmptyMap } = await import('../lib/mapFactory')
const { mulberry32 } = await import('../lib/dados3d/acaso')
const { parede, sala } = await import('../lib/perigoPlanta.fixture')
const { MAIOR_PASSO_DA_VIDA_MS, PASSO_DA_VIDA_MS, VELOCIDADE_DO_FIGURANTE } = await import('../lib/vida/tipos')
const { segmentsIntersect } = await import('../lib/collision')

const GRID = 50
/** O mapa solto (sem aventura) é a "cena" de id vazio do relógio da vida. */
const MAPA_SOLTO = ''
/** O teto do empurrão de `lib/vida/gente/passo.ts`, em casas por segundo, POR EIXO. */
const EMPURRAO_MAXIMO = 1.5
/** O sorteio de velocidade do figurante vai até 1,2 vez `VELOCIDADE_DO_FIGURANTE`. */
const SORTEIO_MAXIMO_DA_VELOCIDADE = 1.2

function npc(id: string, x: number, y: number, extra: Partial<Token> = {}): Token {
  return { id, characterId: null, name: id, x, y, size: 1, image: null, npc: true, ...extra }
}

/** O salão de 30 x 20 casas, fechado por quatro paredes. */
function salao(tokens: Token[]): MapData {
  return {
    ...createEmptyMap('m', 'Salão', 30, 20, GRID),
    walls: [parede('n', 0, 0, 1500, 0), parede('s', 0, 1000, 1500, 1000), parede('o', 0, 0, 0, 1000), parede('l', 1500, 0, 1500, 1000)],
    regions: [sala('salao', 'Salão', 0, 0, 1500, 1000)],
    tokens,
  }
}

/** 30 fichas com vida espalhadas pelo salão, 6 por fileira. */
function trintaComVida(): Token[] {
  return Array.from({ length: 30 }, (_, i) => npc(`n${i}`, 125 + (i % 6) * 250, 125 + Math.floor(i / 6) * 175, { vida: {} }))
}

/** O salão com um muro no meio (x=750, de y=250 ao chão): quem passa de um lado ao outro contorna pelo vão de cima. */
function salaoComMuro(gente: AreaDeGente[]): MapData {
  const base = salao([])
  return { ...base, walls: [...base.walls, parede('muro', 750, 250, 750, 1000)], gente }
}

/** Um figurante já andando: o caminho é a reta até `para`, sem espera e sem prazo para desistir. */
function andando(id: number, area: string, de: Ponto, para: Ponto): Figurante {
  return {
    id,
    area,
    x: de.x,
    y: de.y,
    ang: 0,
    angAlvo: null,
    vel: VELOCIDADE_DO_FIGURANTE,
    alvo: para,
    caminho: [para],
    proximo: 0,
    aguardando: false,
    esperaAte: 0,
    desisteEm: Number.POSITIVE_INFINITY,
  }
}

function figuranteDoMapaSolto(id: number): Figurante {
  const achado = (useVidaStore.getState().gente.get(MAPA_SOLTO) ?? []).find((f) => f.id === id)
  if (achado === undefined) throw new Error(`o figurante ${id} sumiu`)
  return achado
}

function cenaDeFundo(sceneId: string) {
  const slot = useAdventureStore.getState().cache[sceneId]
  if (slot?.status !== 'ok') throw new Error('cena de fundo fora do ar')
  return slot
}

let agora = 0
function proximoTique(): void {
  agora += PASSO_DA_VIDA_MS
  vi.setSystemTime(agora)
}

beforeEach(() => {
  vi.useFakeTimers()
  agora = 0
  vi.setSystemTime(agora)
  vi.spyOn(Math, 'random').mockImplementation(mulberry32(11))
})

afterEach(() => {
  // Sem vida em cena nenhuma, o relógio desliga AINDA no relógio falso deste teste; ligado, o próximo
  // teste herdaria o id de um intervalo que o `useRealTimers` jogou fora, e o relógio não ligaria mais.
  usePausaDosNpcsStore.getState().retomar()
  useAdventureStore.getState().reset()
  useMapStore.getState().loadMap(createEmptyMap('vazio', 'Vazio', 10, 10, GRID))
  useVidaStore.getState().reset()
  usePatrulhaAndandoStore.getState().reset()
  vi.restoreAllMocks()
  vi.useRealTimers()
})

describe('o relógio da vida', () => {
  it('em cena com vida, 30 fichas dão 1 mudança do mapa por tique, fora do Ctrl+Z', () => {
    useMapStore.getState().loadMap(salao(trintaComVida()))
    const inicio = new Map(useMapStore.getState().map.tokens.map((t) => [t.id, { x: t.x, y: t.y }]))
    let mudancas = 0
    const parar = useMapStore.subscribe(
      (estado) => estado.map,
      () => {
        mudancas += 1
      },
    )
    const porTique: number[] = []
    for (let k = 0; k < 10; k += 1) {
      proximoTique()
      const antes = mudancas
      useVidaStore.getState().darPasso()
      porTique.push(mudancas - antes)
    }
    parar()
    expect(porTique).toEqual(Array.from({ length: 10 }, () => 1))
    const andaram = useMapStore.getState().map.tokens.filter((t) => {
      const de = inicio.get(t.id)
      return de !== undefined && (de.x !== t.x || de.y !== t.y)
    })
    // A mudança única leva as fichas todas: em 2 s, quase todas saíram do lugar.
    expect(andaram.length).toBeGreaterThan(20)
    expect(useMapStore.getState().past).toHaveLength(0)
    expect(useVidaStore.getState().fichas.size).toBe(30)
  })

  it('a patrulha antiga pula a ficha com vida (e segue com ela ligada); cena sem vida não liga relógio', () => {
    const rota = { pontos: [{ x: 125, y: 125 }, { x: 625, y: 125 }], atual: 0 }
    useMapStore.getState().loadMap(salao([npc('guarda', 125, 125, { patrulha: rota, vida: {} })]))
    // Com vida, o relógio da vida liga sozinho (antes da patrulha ligar o dela).
    expect(vi.getTimerCount()).toBeGreaterThan(0)
    usePatrulhaAndandoStore.getState().ligar('guarda')
    for (let k = 0; k < 10; k += 1) {
      proximoTique()
      usePatrulhaAndandoStore.getState().darPasso()
    }
    const guarda = useMapStore.getState().map.tokens.find((t) => t.id === 'guarda')
    expect(guarda === undefined ? null : { x: guarda.x, y: guarda.y }).toEqual({ x: 125, y: 125 })
    expect(usePatrulhaAndandoStore.getState().andando.has('guarda')).toBe(true)
    usePatrulhaAndandoStore.getState().reset()

    // A mesma ficha sem vida: o relógio da vida não liga, e nada muda sozinho.
    useMapStore.getState().loadMap(salao([npc('guarda', 125, 125, { patrulha: rota })]))
    // A prova é o relógio desligado: sem vida o passo também não mudaria o mapa, então o `toBe` abaixo sozinho não basta.
    expect(vi.getTimerCount()).toBe(0)
    const mapa = useMapStore.getState().map
    vi.advanceTimersByTime(PASSO_DA_VIDA_MS * 10)
    expect(useMapStore.getState().map).toBe(mapa)
    expect(useVidaStore.getState().fichas.size).toBe(0)
    expect(useVidaStore.getState().gente.size).toBe(0)
    // E sem vida a patrulha a anda, como sempre: o pulo de cima foi pela vida, não por uma patrulha que não andava.
    usePatrulhaAndandoStore.getState().ligar('guarda')
    for (let k = 0; k < 10; k += 1) {
      proximoTique()
      usePatrulhaAndandoStore.getState().darPasso()
    }
    expect(useMapStore.getState().map.tokens.find((t) => t.id === 'guarda')?.x).toBeGreaterThan(125)
  })

  it('cena de fundo com vida anda pela aventura, fora do Ctrl+Z; a cena aberta não muda', () => {
    // O salão vira a cena de fundo quando a Cozinha (vazia) nasce e abre.
    useMapStore.getState().loadMap(salao(trintaComVida()))
    const cozinha = useAdventureStore.getState().createScene('Cozinha', null)
    expect(useAdventureStore.getState().activeSceneId).toBe(cozinha)
    const [salaoId] = Object.keys(useAdventureStore.getState().cache)
    if (salaoId === undefined) throw new Error('o salão não ficou de fundo')
    const aberta = useMapStore.getState().map
    const antes = cenaDeFundo(salaoId)
    for (let k = 0; k < 10; k += 1) {
      proximoTique()
      useVidaStore.getState().darPasso()
    }
    const depois = cenaDeFundo(salaoId)
    const andaram = depois.map.tokens.filter((t) => {
      const de = antes.map.tokens.find((a) => a.id === t.id)
      return de !== undefined && (de.x !== t.x || de.y !== t.y)
    })
    expect(andaram.length).toBeGreaterThan(20)
    expect(depois.past).toHaveLength(antes.past.length)
    expect(useVidaStore.getState().fichas.size).toBe(30)
    expect(useMapStore.getState().map).toBe(aberta)
    expect(useMapStore.getState().past).toHaveLength(0)
  })
})

describe('"Tirar a gente" (bug de 16/12/2026: os figurantes ficavam parados no mapa)', () => {
  it('pôr, tirar, pôr, tirar: cada "Tirar a gente" leva os figurantes da área na hora, sem esperar tique', () => {
    useMapStore.getState().loadMap(salao([]))
    for (let volta = 0; volta < 2; volta += 1) {
      useMapStore.getState().porGenteNaSala('salao', 'pouca')
      for (let k = 0; k < 3; k += 1) {
        proximoTique()
        useVidaStore.getState().darPasso()
      }
      expect((useVidaStore.getState().gente.get(MAPA_SOLTO) ?? []).length).toBeGreaterThan(0)
      const area = useMapStore.getState().map.gente?.find((a) => a.sala === 'salao')
      if (area === undefined) throw new Error('a área não nasceu')
      useMapStore.getState().tirarAGente(area.id)
      // A lista que o desenho do mestre e o recorte da jogadora leem fica sem ninguém, e nenhum relógio sobra ligado.
      expect(useVidaStore.getState().gente.get(MAPA_SOLTO) ?? []).toEqual([])
      expect(vi.getTimerCount()).toBe(0)
    }
  })
})

describe('a troca de cena não leva a vida da cena que abre (bug de 22/12/2026)', () => {
  it('sair da praça e voltar, com os NPCs pausados: os mesmos figurantes no mesmo lugar, e o cone do guarda', () => {
    // No meio da troca a aventura já aponta para a cena que abre e o mapa na mesa ainda é o da outra, sem gente nem guarda.
    useMapStore.getState().loadMap(salao([npc('guarda', 500, 500, { vida: { jeito: 'guarda' } })]))
    const vila = useAdventureStore.getState().createScene('Vila', null)
    const [praca] = Object.keys(useAdventureStore.getState().cache)
    if (praca === undefined) throw new Error('a praça não ficou de fundo')
    useAdventureStore.getState().switchScene(praca)
    useMapStore.getState().porGenteNaSala('salao', 'pouca')
    for (let k = 0; k < 3; k += 1) {
      proximoTique()
      useVidaStore.getState().darPasso()
    }
    const gente = useVidaStore.getState().gente.get(praca)
    const cones = useVidaStore.getState().cones.get(praca)
    expect(gente?.length).toBeGreaterThan(0)
    expect(cones).toHaveLength(1)
    usePausaDosNpcsStore.getState().pausar()
    useAdventureStore.getState().switchScene(vila)
    useAdventureStore.getState().switchScene(praca)
    expect(useVidaStore.getState().gente.get(praca)).toEqual(gente)
    expect(useVidaStore.getState().cones.get(praca)).toEqual(cones)
  })
})

describe('o cone sai com a ficha (bug de 22/12/2026: ele ficava no mapa depois de apagar o guarda)', () => {
  it('apagar o último guarda leva o cone dele na hora; Ctrl+Z e o tique o trazem de volta', () => {
    useMapStore.getState().loadMap(salao([npc('guarda', 500, 500, { vida: { jeito: 'guarda' } })]))
    proximoTique()
    useVidaStore.getState().darPasso()
    expect(useVidaStore.getState().cones.get(MAPA_SOLTO)).toHaveLength(1)
    // Sem ficha com vida o relógio desliga: nenhum tique viria tirar o cone.
    useMapStore.getState().removeToken('guarda')
    expect(vi.getTimerCount()).toBe(0)
    expect(useVidaStore.getState().cones.get(MAPA_SOLTO) ?? []).toEqual([])
    useMapStore.getState().undo()
    proximoTique()
    useVidaStore.getState().darPasso()
    expect(useVidaStore.getState().cones.get(MAPA_SOLTO)).toHaveLength(1)
  })
})

describe('janela escondida: o navegador segura o relógio', () => {
  it('um tique de 5 s anda o mesmo que um de 1 s (MAIOR_PASSO_DA_VIDA_MS), sem cruzar parede nem sair da sala', () => {
    // 1) Um figurante numa reta longa (y=100, de x=100 a x=700, longe do muro): a distância é exata.
    useMapStore.getState().loadMap(salaoComMuro([{ id: 'reta', sala: 'salao', quantidade: 1 }]))
    useVidaStore.setState({ gente: new Map([[MAPA_SOLTO, [andando(1, 'reta', { x: 100, y: 100 }, { x: 700, y: 100 })]]]) })
    const andou: number[] = []
    // O 1º tique depois do relógio ligar anda o passo comum; o seguinte chega 1 s depois; o último, 5 s depois.
    for (const atraso of [0, 1000, 5000]) {
      agora += atraso
      vi.setSystemTime(agora)
      const de = figuranteDoMapaSolto(1)
      useVidaStore.getState().darPasso()
      const para = figuranteDoMapaSolto(1)
      andou.push(Math.round(Math.hypot(para.x - de.x, para.y - de.y) * 1000) / 1000)
    }
    const pxPorSegundo = VELOCIDADE_DO_FIGURANTE * GRID
    const umSegundo = (pxPorSegundo * MAIOR_PASSO_DA_VIDA_MS) / 1000
    expect(andou).toEqual([(pxPorSegundo * PASSO_DA_VIDA_MS) / 1000, umSegundo, umSegundo])

    // 2) Uma multidão com caminho de verdade (o muro no meio), 5 min de tiques de 5 s. O figurante
    // de cima entrou por `setState`, fora da conta de ids da store: sai antes, senão um recém-nascido herda o id 1.
    useVidaStore.getState().reset()
    useMapStore.getState().loadMap(salaoComMuro([{ id: 'roda', sala: 'salao', quantidade: 30 }]))
    const paredes = useMapStore.getState().map.walls
    // O pior caso de 1 s: o mais rápido do sorteio, mais o empurrão no teto nos dois eixos.
    const piorSegundo = (VELOCIDADE_DO_FIGURANTE * SORTEIO_MAXIMO_DA_VELOCIDADE + EMPURRAO_MAXIMO * Math.SQRT2) * GRID
    let maior = 0
    let andaram = 0
    const cruzou: string[] = []
    const fora: Ponto[] = []
    for (let k = 0; k < 60; k += 1) {
      agora += 5000
      vi.setSystemTime(agora)
      const antes = new Map((useVidaStore.getState().gente.get(MAPA_SOLTO) ?? []).map((f) => [f.id, { x: f.x, y: f.y }]))
      useVidaStore.getState().darPasso()
      for (const f of useVidaStore.getState().gente.get(MAPA_SOLTO) ?? []) {
        if (f.x < 0 || f.x > 1500 || f.y < 0 || f.y > 1000) fora.push({ x: f.x, y: f.y })
        const de = antes.get(f.id)
        if (de === undefined || (de.x === f.x && de.y === f.y)) continue
        andaram += 1
        maior = Math.max(maior, Math.hypot(f.x - de.x, f.y - de.y))
        for (const w of paredes) if (segmentsIntersect(de, f, { x: w.x1, y: w.y1 }, { x: w.x2, y: w.y2 })) cruzou.push(`${w.id}: ${de.x},${de.y} -> ${f.x},${f.y}`)
      }
    }
    expect(cruzou).toEqual([])
    expect(fora).toEqual([])
    // A prova não vale com a gente parada.
    expect(andaram).toBeGreaterThan(30 * 20)
    expect(maior).toBeLessThanOrEqual(piorSegundo)
  })
})
