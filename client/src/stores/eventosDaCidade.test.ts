/**
 * FEIRA, FESTA E TOQUE DE RECOLHER NUMA VILA INTEIRA (Cidade viva, parte 2, B8): o botão muda a rua, as bancas, as lojas, os moradores e o
 * lojista que já virou ficha; desligado, tudo volta. Uma ficha de jogadora olha a praça o tempo todo.
 */
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import type { MapData, Periodo } from '../types/map'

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
const { cenaAbertaDaVida, useVidaStore } = await import('./vidaStore')
const { vigiarAsBancas } = await import('./bancasDaFeira')
const { createEmptyMap } = await import('../lib/mapFactory')
const { parede, porta, sala } = await import('../lib/perigoPlanta.fixture')
const { comFichaDoMorador } = await import('../lib/vida/gente/moradorViraFicha')
const { PASSO_DA_VIDA_MS } = await import('../lib/vida/tipos')
const { zonaDasCasas } = await import('../regras/populacao/quemE')

const MORAM = 6
const NA_RUA = 20

/** Quatro paredes com a porta na de baixo, numa casa inteira da grade, como a ferramenta Porta a põe. */
const casa = (id: string, x1: number, y1: number, x2: number, y2: number) => {
  const m = (x1 + x2) / 2 - 25
  return [
    parede(`${id}-n`, x1, y1, x2, y1), parede(`${id}-o`, x1, y1, x1, y2), parede(`${id}-l`, x2, y1, x2, y2),
    parede(`${id}-s1`, x1, y2, m - 25, y2), parede(`${id}-porta`, m - 25, y2, m + 25, y2, porta(false)), parede(`${id}-s2`, m + 25, y2, x2, y2),
  ]
}
const movel = (id: string, mobilia: 'catre' | 'balcao', x: number, y: number, width: number, height: number) => ({ id, x, y, width, height, src: '', linkedMapPath: null, mobilia })

/** A casa e a loja em cima, o Mercado e a Praça embaixo, a céu aberto. A lojista já virou ficha; a jogadora está na Praça. */
function vila(): MapData {
  const antes: MapData = {
    ...createEmptyMap('vila', 'Vila', 45, 30, 50),
    walls: [...casa('c', 100, 100, 500, 500), ...casa('l', 600, 100, 1000, 500)],
    regions: [sala('c', 'Casa', 100, 100, 500, 500), sala('l', 'Loja', 600, 100, 1000, 500), sala('mercado', 'Mercado', 100, 700, 1100, 1300), sala('praca', 'Praça', 1200, 100, 2000, 1300)],
    props: [...Array.from({ length: MORAM }, (_, i) => movel(`cama${i}`, 'catre', 150 + i * 60, 200, 50, 100)), movel('balcao', 'balcao', 800, 250, 100, 50)],
    gente: [{ id: 'g1', sala: 'mercado', quantidade: NA_RUA, zona: 'z-mercado' }, { id: 'g2', sala: 'praca', quantidade: NA_RUA, zona: 'z-praca' }],
    moradia: { casas: [{ id: 'casa-1', lugar: { sala: 'c' }, moradores: MORAM }], lojas: [{ id: 'loja-1', lugar: { sala: 'l' }, dono: { casa: 'casa-1', n: 0 }, balcao: 'balcao' }] },
  }
  const ficha = comFichaDoMorador(antes, { morador: { casa: 'casa-1', n: 0 }, ponto: { x: 300, y: 350, piso: 0 }, tokenId: 'lojista', cor: '#884422', nome: 'Lojista', censo: { semente: 's', zona: zonaDasCasas('vila'), n: 0 } })
  return { ...ficha, tokens: [...ficha.tokens, { id: 'jogadora', characterId: null, name: 'Jogadora', x: 1600, y: 700, size: 1, image: null }] }
}

const cidade = {
  id: 'cid', nome: 'Porto', semente: 's', epoca: 'medieval' as const, moradores: 300, consultados: [], cenas: ['vila'],
  zonas: [
    { id: 'z-mercado', nome: 'Mercado', uso: 'comercio' as const, padrao: 'medio' as const, moradores: 60, porHora: { ligada: true, dia: 100, tarde: 100, noite: 40 } },
    { id: 'z-praca', nome: 'Praça', uso: 'parque' as const, padrao: 'medio' as const, moradores: 60, porHora: { ligada: true, dia: 100, tarde: 100, noite: 40 } },
  ],
}

const gente = () => useVidaStore.getState().gente.get(cenaAbertaDaVida()) ?? []
const dentro = (p: { x: number; y: number }, x1: number, y1: number, x2: number, y2: number): boolean => p.x >= x1 && p.x <= x2 && p.y >= y1 && p.y <= y2
const naRua = () => gente().filter((f) => f.morador === undefined && f.area === 'g1').length
const moradores = () => gente().flatMap((f) => (f.morador === undefined ? [] : [{ x: f.x, y: f.y, ...f.morador }]))
const lojista = () => {
  const ela = useMapStore.getState().map.tokens.find((t) => t.id === 'lojista')
  if (ela === undefined) throw new Error('a lojista sumiu')
  return ela
}
const andar = (segundos: number, periodo: Periodo) => {
  useAdventureStore.getState().setPeriodo(periodo)
  for (let i = 0; i < (segundos * 1000) / PASSO_DA_VIDA_MS; i += 1) {
    vi.setSystemTime(Date.now() + PASSO_DA_VIDA_MS)
    vi.advanceTimersByTime(PASSO_DA_VIDA_MS)
  }
}
const evento = (nome: 'feira' | 'festa' | 'recolher', ligado: boolean) => {
  expect(useAdventureStore.getState().mudarEvento('cid', nome, { ligado })).toBe(true)
}
/** O que o botão pode mexer no mapa e na campanha. */
const guardado = () => {
  const { props, moradia, gente: areas, bancasDaFeira } = useMapStore.getState().map
  return structuredClone({ props, moradia, areas, bancasDaFeira, populacao: useAdventureStore.getState().adventure?.populacao })
}

let soltar = (): void => undefined
beforeEach(() => {
  vi.useFakeTimers()
  useMapStore.getState().loadMap(vila())
  useAdventureStore.getState().virarAventura(null)
  useAdventureStore.setState(({ adventure }) => (adventure === null ? {} : { adventure: { ...adventure, populacao: { sessao: 1, cidades: [cidade] } } }))
  useVidaStore.getState().definirFichasDosJogadores(new Set(['jogadora']))
  soltar = vigiarAsBancas()
})
afterEach(() => {
  soltar()
  useAdventureStore.getState().reset()
  useMapStore.getState().loadMap(createEmptyMap('vazio', 'Vazio', 10, 10, 50))
  useVidaStore.getState().reset()
  vi.useRealTimers()
})

it('a feira enche o Mercado, põe as bancas e dá fila à loja; desligada, tudo volta', () => {
  andar(60, 'dia')
  const antes = guardado()
  expect(naRua()).toBe(NA_RUA)
  expect(moradores().filter((m) => m.naLoja?.papel === 'fila')).toHaveLength(0)

  evento('feira', true)
  andar(90, 'dia')
  expect(naRua()).toBe(NA_RUA * 1.5)
  // A fila é de gente que saiu de casa e chegou à loja.
  expect(moradores().filter((m) => m.naLoja?.papel === 'fila' && m.fase === 'atende' && dentro(m, 600, 100, 1000, 500)).length).toBeGreaterThan(0)
  const bancas = useMapStore.getState().map.props.slice(antes.props.length)
  expect(bancas.map((b) => b.mobilia)).toEqual(['barraca', 'bancaDeFrutas', 'barracaDeEspeciarias'])
  expect(bancas.every((b) => dentro(b, 100, 700, 1100, 1300))).toBe(true)
  // Outra mudança no mapa não refaz nem repõe nada, e o Ctrl+Z do mapa não leva as bancas.
  useMapStore.getState().porMoradores([])
  andar(2, 'dia')
  expect(useMapStore.getState().map.bancasDaFeira).toEqual([{ sala: 'mercado', pedidas: 3, ids: bancas.map((b) => b.id) }])

  evento('feira', false)
  andar(90, 'dia')
  expect(guardado()).toEqual(antes)
  expect(naRua()).toBe(NA_RUA)
  expect(moradores().filter((m) => m.naLoja?.papel === 'fila')).toHaveLength(0)
})

it('o toque de recolher esvazia a rua de Tarde, fecha a loja e manda cada um para casa; desligado, a lojista volta ao balcão', () => {
  andar(90, 'tarde')
  const antes = guardado()
  expect(naRua()).toBe(NA_RUA)
  expect(dentro(lojista(), 600, 100, 1000, 500)).toBe(true)

  evento('recolher', true)
  // De Dia o toque ainda não vale.
  andar(10, 'dia')
  expect(naRua()).toBe(NA_RUA)
  andar(150, 'tarde')
  expect(naRua()).toBeLessThanOrEqual(NA_RUA * 0.1)
  expect(moradores()).toHaveLength(MORAM - 1)
  expect(moradores().every((m) => dentro(m, 100, 100, 500, 500))).toBe(true)
  expect(moradores().some((m) => m.fase === 'atende')).toBe(false)
  expect(dentro(lojista(), 100, 100, 500, 500)).toBe(true)

  evento('recolher', false)
  andar(150, 'tarde')
  expect(guardado()).toEqual(antes)
  expect(naRua()).toBe(NA_RUA)
  expect(dentro(lojista(), 600, 100, 1000, 500)).toBe(true)
})

it('a festa leva os moradores à Praça à Noite, com a jogadora olhando, mesmo no toque de recolher; desligada, todos dormem', () => {
  andar(60, 'noite')
  const antes = guardado()
  expect(moradores().every((m) => m.fase === 'dorme')).toBe(true)

  evento('recolher', true)
  evento('festa', true)
  andar(200, 'noite')
  const naPraca = moradores().filter((m) => dentro(m, 1200, 100, 2000, 1300))
  expect(naPraca.length / (MORAM - 1)).toBeGreaterThanOrEqual(0.7)
  expect(gente().filter((f) => f.morador === undefined && f.area === 'g2').length).toBeGreaterThan(NA_RUA * 0.4)

  evento('festa', false)
  evento('recolher', false)
  andar(200, 'noite')
  expect(moradores().every((m) => m.fase === 'dorme')).toBe(true)
  expect(guardado()).toEqual(antes)
})
