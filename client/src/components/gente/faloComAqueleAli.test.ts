/**
 * O LOJISTA VIRA PESSOA (População, fatia 3), pelas stores de verdade: o mestre clica no lojista, ele vira ficha com o ofício e as horas da
 * loja, guarda o que o mestre escreveu, e na sessão seguinte o clique na ficha acha a MESMA pessoa em vez de não achar ninguém. E quem
 * passeia na rua pintada, fora de toda Sala, vira ficha que continua passeando por perto.
 */
import { beforeEach, expect, it, vi } from 'vitest'

vi.mock('@tauri-apps/plugin-fs', () => ({
  writeTextFile: vi.fn(async () => undefined),
  rename: vi.fn(async () => undefined),
  mkdir: vi.fn(async () => undefined),
  exists: vi.fn(async () => false),
  readTextFile: vi.fn(async () => ''),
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

const { useAdventureStore } = await import('../../stores/adventureStore')
const { useMapStore } = await import('../../stores/mapStore')
const { cenaAbertaDaVida, useVidaStore } = await import('../../stores/vidaStore')
const { parseAdventure, serializeAdventure } = await import('../../lib/adventure')
const { createEmptyMap } = await import('../../lib/mapFactory')
const { deserializeMap, serializeMap } = await import('../../lib/mapFile')
const { mulberry32 } = await import('../../lib/dados3d/acaso')
const { pontoDoPasseio } = await import('../../lib/vida/dia')
const { pisoDaLinha } = await import('../../lib/vida/escadas')
const { dentroDaSala, salaDaVida } = await import('../../lib/vida/sala')
const { sala } = await import('../../lib/perigoPlanta.fixture')
const { moradiaDaCena } = await import('../../regras/moradia/quemMoraOnde')
const { lembrancas } = await import('../../regras/populacao/censo')
const { casaDaFicha } = await import('../../regras/populacao/quemE')
const { comRuaPintada } = await import('../../regras/populacao/rua/mancha')
const { faloComQuemEsta } = await import('./faloComAqueleAli')
type MapData = import('../../types/map').MapData
type Prop = import('../../types/map').Prop
type TipoMobilia = import('../../types/map').TipoMobilia
type Figurante = import('../../lib/vida/tipos').Figurante

const G = 50
const NO_BALCAO = { x: 1200, y: 210 }
const movel = (id: string, mobilia: TipoMobilia, x: number, y: number, width = G, height = 2 * G): Prop => ({ id, x, y, width, height, src: '', linkedMapPath: null, mobilia })

/** Uma casa de quatro camas e o armazém, aberto de tarde e à noite, que o morador 2 da casa atende. */
const vila = (): MapData => ({
  ...createEmptyMap('m_vila', 'Vila', 40, 20, G),
  regions: [sala('c', 'Casa da Ponte', 100, 100, 700, 700), sala('l', 'Armazém', 1000, 100, 1400, 500)],
  props: [...[0, 1, 2, 3].map((i) => movel(`c${i}`, 'catre', 200 + i * 120, 300)), movel('balcao', 'balcao', 1200, 250, 100, 50)],
  moradia: { casas: [{ id: 'casa-1', lugar: { sala: 'c' }, moradores: 4, camas: ['c0#0', 'c1#0', 'c2#0', 'c3#0'] }], lojas: [{ id: 'loja-1', lugar: { sala: 'l' }, dono: { casa: 'casa-1', n: 1 }, abre: ['tarde', 'noite'] }] },
})

/** O lojista atrás do balcão, como o passo dos moradores o deixa na hora da loja. */
const lojista = (): Figurante => ({
  id: 7, area: 'casa:casa-1', ...NO_BALCAO, ang: 0, angAlvo: null, vel: 1, alvo: null, caminho: null, proximo: 0, aguardando: false, esperaAte: 0, desisteEm: 0,
  morador: { casa: 'casa-1', n: 1, piso: 0, cama: 'c1#0', meta: 'balcao', fase: 'atende', desde: 0, trecho: null, naLoja: { lojaId: 'loja-1', papel: 'atende', lugar: 0 } },
})

const mapa = () => useMapStore.getState().map
const campanha = () => useAdventureStore.getState()

beforeEach(() => {
  useAdventureStore.setState({ adventure: null, activeSceneId: null })
  useMapStore.getState().loadMap(vila())
  useVidaStore.setState({ gente: new Map([[cenaAbertaDaVida(), [lojista()]]]) })
})

it('o lojista vira ficha com o ofício e as horas da loja, e na sessão 2 o clique na ficha acha a mesma pessoa, que lembra', () => {
  // Uma campanha sem cidade nenhuma: a primeira conversa cria a dela.
  const aviso = faloComQuemEsta(NO_BALCAO)
  const ficha = mapa().tokens[0]
  const cidade = campanha().adventure?.populacao?.cidades[0]
  if (ficha?.censo === undefined || cidade === undefined) throw new Error('esperava a ficha e a cidade')
  expect(aviso).toContain(`${ficha.name}, lojista`)
  expect(cidade.consultados).toMatchObject([{ oficio: 'lojista', desde: 1, vista: 1 }])
  expect(moradiaDaCena(mapa()).lojas[0]).toMatchObject({ falta: null, dono: null, ficha: ficha.id, abre: ['tarde', 'noite'] })
  const cama = { faz: 'dorme', onde: { t: 'movel', id: 'c1' } }
  const balcao = { faz: 'atende', onde: { t: 'movel', id: 'balcao' } }
  expect(ficha.vida?.dia, 'fechada de dia: é quando ela dorme').toMatchObject({ dia: cama, tarde: balcao, noite: balcao })

  expect(casaDaFicha(mapa(), ficha)?.nome, 'mora na casa que está no mapa').toBe('Casa da Ponte')

  // As horas mudam na loja: o dia dela muda junto, num Ctrl+Z só.
  const passos = useMapStore.getState().past.length
  useMapStore.getState().mudarLoja('loja-1', { abre: ['dia'] })
  expect(mapa().tokens[0]?.vida?.dia).toMatchObject({ dia: balcao, tarde: { faz: 'passeia', onde: { t: 'sala', id: 'c' } }, noite: cama })
  expect(useMapStore.getState().past.length).toBe(passos + 1)

  // Fecha e reabre a campanha na sessão seguinte.
  const endereco = { zona: ficha.censo.zona, n: ficha.censo.n }
  expect(campanha().lembrarPessoa(cidade.id, endereco, 'o grupo pagou a dívida dela')).toBe(true)
  const { adventure, activeSceneId } = campanha()
  if (adventure === null) throw new Error('esperava a campanha')
  const noDisco = { mapa: serializeMap(mapa()), aventura: serializeAdventure(adventure) }
  useMapStore.getState().loadMap(deserializeMap(noDisco.mapa))
  useAdventureStore.setState({ adventure: parseAdventure(noDisco.aventura), activeSceneId })
  useVidaStore.setState({ gente: new Map() })
  campanha().subirSessao()

  const deNovo = faloComQuemEsta({ x: ficha.x + 20, y: ficha.y })
  const depois = campanha().adventure?.populacao?.cidades[0]
  if (depois === undefined) throw new Error('esperava a cidade de volta')
  expect(deNovo).toContain(`${ficha.name} falou de novo com o grupo`)
  expect(mapa().tokens.map((t) => [t.id, t.name]), 'nenhuma ficha nova').toEqual([[ficha.id, ficha.name]])
  expect(depois.consultados).toMatchObject([{ oficio: 'lojista', desde: 1, vista: 2 }])
  expect(lembrancas(depois, endereco, 2)).toEqual([{ sessao: 1, texto: 'o grupo pagou a dívida dela' }])
})

it('quem passeia na rua pintada vira ficha que passeia por perto na rua, sem congelar', () => {
  // A rua de 40 x 3 no segundo andar, embaixo da casa e do armazém.
  const casas = Array.from({ length: 120 }, (_, i): [number, number] => [i % 40, 16 + Math.floor(i / 40)])
  const comRua = comRuaPintada(vila(), 'z', { casas, piso: 1 }, false)
  const [rua] = comRua.gente ?? []
  if (rua === undefined) throw new Error('esperava a rua')
  useMapStore.getState().loadMap(comRua)
  useMapStore.getState().setPisoAtivo(1)
  const alguem: Figurante = { ...lojista(), area: rua.id, x: 975, y: 875, morador: undefined }
  useVidaStore.setState({ gente: new Map([[cenaAbertaDaVida(), [alguem]]]) })

  faloComQuemEsta({ x: 975, y: 875 })
  const ficha = mapa().tokens[0]
  const linha = ficha?.vida?.dia?.dia
  const viva = salaDaVida(mapa(), rua.id)
  if (ficha === undefined || viva === null || linha?.onde.t !== 'perto') throw new Error('esperava a ficha passeando por perto')
  const onde = linha.onde
  const sorte = mulberry32(5)
  const pontos = Array.from({ length: 40 }, () => pontoDoPasseio(mapa(), ficha, onde, sorte))
  expect(pontos.filter((p) => p === null || !dentroDaSala(viva, p) || Math.hypot(p.x - onde.x, p.y - onde.y) > onde.raio * G)).toEqual([])
  expect(new Set(pontos.map((p) => Math.floor((p?.x ?? 0) / G))).size, 'vai a várias casas da rua').toBeGreaterThanOrEqual(6)
  expect(pisoDaLinha(mapa(), { t: 'sala', id: rua.sala }), 'a festa na rua deste andar chama quem mora no outro').toBe(1)
})
