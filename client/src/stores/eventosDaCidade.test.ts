/**
 * FEIRA, FESTA E TOQUE DE RECOLHER NUMA VILA INTEIRA (Cidade viva, parte 2, B8): o botão muda a rua, as bancas, as lojas, os moradores e o
 * lojista que já virou ficha; desligado, tudo volta. Uma ficha de jogadora olha a praça o tempo todo.
 */
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import type { SelectionSet } from '../lib/selectionModel'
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
const { cloneSelectionInto } = await import('./mapa/copias')
const { createEmptyMap } = await import('../lib/mapFactory')
const { parede, porta, sala } = await import('../lib/perigoPlanta.fixture')
const { comFichaDoMorador } = await import('../lib/vida/gente/moradorViraFicha')
const { PASSO_DA_VIDA_MS } = await import('../lib/vida/tipos')
const { zonaDasCasas } = await import('../regras/populacao/quemE')
const { bancasQueFaltam, comMudancaDasBancas } = await import('../regras/populacao/bancasDaFeira')
const { efetivoDaArea, zonasDaCampanha } = await import('../regras/populacao/efetivo')
const { casasDaMancha } = await import('../regras/populacao/rua/mancha')
const { ruaViva } = await import('../regras/populacao/rua/ruaViva')
const { nomeDoLugar } = await import('../regras/populacao/rua/nome')
const { validateTokenMove } = await import('../lib/moveValidation')
const { efeitoDaFeira } = await import('../components/populacao/efeitoDosEventos')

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

/** Onde a andarilha dorme: um ponto da Praça, porque ela não tem cama. */
const DORME_NA_RUA = { x: 1300, y: 1200 }

/**
 * A casa e a loja em cima, o Mercado e a Praça embaixo, a céu aberto. No Mercado há uma lojinha aberta feita só de paredes e um balcão solto.
 * A lojista já virou ficha, e a andarilha, que era gente da Praça, também; a jogadora está na Praça.
 */
function vila(): MapData {
  const antes: MapData = {
    ...createEmptyMap('vila', 'Vila', 45, 30, 50),
    walls: [...casa('c', 100, 100, 500, 500), ...casa('l', 600, 100, 1000, 500), ...casa('m', 800, 1050, 1100, 1300)],
    regions: [sala('c', 'Casa', 100, 100, 500, 500), sala('l', 'Loja', 600, 100, 1000, 500), sala('mercado', 'Mercado', 100, 700, 1100, 1300), sala('praca', 'Praça', 1200, 100, 2000, 1300)],
    props: [...Array.from({ length: MORAM }, (_, i) => movel(`cama${i}`, 'catre', 150 + i * 60, 200, 50, 100)), movel('balcao', 'balcao', 800, 250, 100, 50), movel('balcao-m', 'balcao', 950, 1150, 100, 50), movel('balcao-solto', 'balcao', 200, 1250, 100, 50)],
    gente: [{ id: 'g1', sala: 'mercado', quantidade: NA_RUA, zona: 'z-mercado' }, { id: 'g2', sala: 'praca', quantidade: NA_RUA, zona: 'z-praca' }],
    moradia: { casas: [{ id: 'casa-1', lugar: { sala: 'c' }, moradores: MORAM }], lojas: [{ id: 'loja-1', lugar: { sala: 'l' }, dono: { casa: 'casa-1', n: 0 }, balcao: 'balcao' }, { id: 'loja-2', lugar: { sala: 'mercado' }, balcao: 'balcao-m' }] },
  }
  const ficha = comFichaDoMorador(antes, { morador: { casa: 'casa-1', n: 0 }, ponto: { x: 300, y: 350, piso: 0 }, tokenId: 'lojista', cor: '#884422', nome: 'Lojista', censo: { semente: 's', zona: zonaDasCasas('vila'), n: 0 } })
  const passeia = { faz: 'passeia' as const, onde: { t: 'sala' as const, id: 'praca' } }
  const andarilha = { id: 'andarilha', characterId: null, name: 'Andarilha', ...DORME_NA_RUA, size: 1, image: null, npc: true, censo: { semente: 's', zona: 'z-praca', n: 5 }, vida: { sala: 'praca', jeito: 'morador' as const, dia: { dia: passeia, tarde: passeia, noite: { faz: 'dorme' as const, onde: { t: 'ponto' as const, ...DORME_NA_RUA } } } } }
  return { ...ficha, tokens: [...ficha.tokens, andarilha, { id: 'jogadora', characterId: null, name: 'Jogadora', x: 1600, y: 700, size: 1, image: null }] }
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
const ficha = (id: 'lojista' | 'andarilha') => {
  const ela = useMapStore.getState().map.tokens.find((t) => t.id === id)
  if (ela === undefined) throw new Error(`a ficha ${id} sumiu`)
  return ela
}
const lojista = () => ficha('lojista')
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

it('a feira enche o Mercado, põe as bancas e dá fila à loja; desligada, tudo volta; sem banca, diz por quê', () => {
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
  expect(bancas.every((b) => dentro(b, 100, 700, 1100, 1300) && !dentro(b, 800, 1050, 1100, 1300)), 'no Mercado, fora da lojinha').toBe(true)
  // Outra mudança no mapa não refaz nem repõe nada, e o Ctrl+Z do mapa não leva as bancas.
  useMapStore.getState().porMoradores([])
  andar(2, 'dia')
  const { map: comBancas } = useMapStore.getState()
  expect(comBancas.bancasDaFeira).toEqual([{ sala: 'mercado', pedidas: 3, ids: bancas.map((b) => b.id) }])
  // Copiar o Mercado com tudo dentro deixa as bancas: a cópia leva a zona, e a feira põe as dela. A banca copiada sozinha é um objeto comum.
  const asBancas = bancas.map((b) => ({ kind: 'prop' as const, id: b.id }))
  const copiar = (selecao: SelectionSet) => cloneSelectionInto(comBancas, comBancas, selecao, { dx: 0, dy: 2000 }, false, 0).items.map((i) => i.kind)
  expect(copiar([{ kind: 'region', id: 'mercado' }, ...asBancas])).toEqual(['region'])
  expect(copiar(asBancas.slice(0, 1))).toEqual(['prop'])

  evento('feira', false)
  andar(90, 'dia')
  expect(guardado()).toEqual(antes)
  expect(naRua()).toBe(NA_RUA)
  expect(moradores().filter((m) => m.naLoja?.papel === 'fila')).toHaveLength(0)

  // Quando nenhuma banca sai, a aba diz por quê: não coube, ou a sala é uma loja fechada por paredes.
  const comFeira = { ...cidade, eventos: { feira: { ligado: true, valor: 50 } } }
  const populacao = { sessao: 1, cidades: [comFeira] }
  const efeito = (map: MapData) => {
    const zonas = zonasDaCampanha(populacao)
    const mudanca = bancasQueFaltam(map, zonas, () => 'banca')
    return efeitoDaFeira({ sceneId: 'vila', map: mudanca === null ? map : comMudancaDasBancas(map, mudanca, zonas), periodo: 'dia', populacao }, comFeira)
  }
  const mapa = vila()
  const beco = mapa.regions.map((r) => (r.id === 'mercado' ? sala('mercado', 'Beco', 100, 700, 250, 850) : r))
  expect(efeito({ ...mapa, regions: beco })).toMatchObject({ bancas: 0, semVao: ['Beco'], soCasaOuLoja: false })
  expect(efeito({ ...mapa, walls: [...mapa.walls, ...casa('g', 100, 700, 1100, 1300)] })).toMatchObject({ bancas: 0, semVao: [], soCasaOuLoja: true })
  expect(efeito(mapa)).toMatchObject({ bancas: 3, semVao: [], faltaram: [], soCasaOuLoja: false })
  // Coube só uma: a aba diz quantas faltaram e onde.
  const apertado = mapa.regions.map((r) => (r.id === 'mercado' ? sala('mercado', 'Viela', 100, 700, 400, 1100) : r))
  expect(efeito({ ...mapa, regions: apertado })).toMatchObject({ bancas: 1, semVao: [], faltaram: [{ nome: 'Viela', pediu: 3, coube: 1 }] })
  // O vai e vem da rua para no Mercado em feira, e segue na Praça.
  expect(mapa.gente?.map((a) => efetivoDaArea(a, zonasDaCampanha(populacao)).passagem.ligada)).toEqual([false, true])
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
  // Quem não tem cama vai para onde dorme e para lá, sem zanzar na frente da jogadora.
  const parada = { x: ficha('andarilha').x, y: ficha('andarilha').y }
  expect(Math.hypot(parada.x - DORME_NA_RUA.x, parada.y - DORME_NA_RUA.y)).toBeLessThanOrEqual(25)
  for (let i = 0; i < 10; i += 1) {
    andar(2, 'tarde')
    expect({ x: ficha('andarilha').x, y: ficha('andarilha').y }).toEqual(parada)
  }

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

it('a feira na rua pintada segue o tamanho dela: a banca movida fica, a apagada não volta, nenhuma sobra fora da pintura nem tapa uma porta, e o mapa de antes abre igual', () => {
  const store = useMapStore.getState
  const G = 50
  store().loadMap(createEmptyMap('feira', 'Feira', 60, 40, G))
  const caixa = (c0: number, l0: number, colunas: number, linhas: number) => Array.from({ length: colunas * linhas }, (_, i) => [c0 + (i % colunas), l0 + Math.floor(i / colunas)] as const)
  const pintar = (casas: ReturnType<typeof caixa>) => {
    store().pintarRua('z-mercado', { casas, piso: 0 }, false)
    vi.advanceTimersByTime(1)
  }
  const bancas = () => store().map.props
  // Os traços soltos são ruas separadas: a banca cai na pintura de uma delas, da zona da feira.
  const foraDaPintura = () => {
    const casas = new Set((store().map.gente ?? []).flatMap((a) => (a.mancha === undefined || a.zona !== 'z-mercado' ? [] : casasDaMancha(a.mancha))).map(String))
    return bancas().filter((b) => !casas.has(String([Math.floor(b.x / G), Math.floor(b.y / G)])))
  }

  // Ligada antes de haver rua, com um toque pequeno: não cabe nenhuma, e a pintura que cresce tenta de novo.
  evento('feira', true)
  pintar(caixa(4, 4, 3, 3))
  expect(bancas()).toHaveLength(0)
  pintar(caixa(4, 4, 16, 6))
  pintar(caixa(4, 10, 48, 5))
  const antes = bancas().length
  expect(antes).toBeGreaterThanOrEqual(5)
  expect(foraDaPintura()).toEqual([])

  const [movida, apagada] = bancas()
  if (movida === undefined || apagada === undefined) throw new Error('sem bancas para mexer')
  store().moveProp(movida.id, movida.x + 2 * G, movida.y)
  store().removeProp(apagada.id)
  vi.advanceTimersByTime(1)
  expect(bancas()).toHaveLength(antes - 1)
  pintar(caixa(4, 20, 26, 10))
  expect(bancas().length).toBeGreaterThan(antes - 1)
  expect(bancas().find((b) => b.id === movida.id)?.x).toBe(movida.x + 2 * G)
  expect(bancas().some((b) => b.id === apagada.id)).toBe(false)
  expect(foraDaPintura()).toEqual([])
  // Mais um tique sem mudança nenhuma não põe nem tira nada.
  const { map } = store()
  vi.advanceTimersByTime(10)
  expect(store().map).toBe(map)

  // A borracha leva a banca da casa apagada no mesmo passo do Ctrl+Z.
  const comRuaNova = bancas().length
  const embaixo = bancas().filter((b) => b.y > 20 * G).length
  store().apagarDaZona({ casas: caixa(4, 20, 26, 10), piso: 0 }, [])
  expect(bancas()).toHaveLength(comRuaNova - embaixo)
  vi.advanceTimersByTime(1)
  expect(foraDaPintura()).toEqual([])
  store().undo()
  vi.advanceTimersByTime(1)
  expect(bancas().filter((b) => b.y > 20 * G)).toHaveLength(embaixo)
  store().undo()
  vi.advanceTimersByTime(1)
  expect(foraDaPintura()).toEqual([])

  // A rua de outra zona pintada por cima também leva as bancas dali, e passar o pincel da feira onde ela já está não tira nenhuma.
  const daFeira = bancas().map((b) => b.id)
  pintar(caixa(4, 10, 52, 5))
  expect(bancas().map((b) => b.id)).toEqual(expect.arrayContaining(daFeira))
  const inteira = bancas()
  store().pintarRua('z-praca', { casas: caixa(4, 10, 30, 5), piso: 0 }, false)
  expect(bancas().length).toBeLessThan(inteira.length)
  expect(foraDaPintura()).toEqual([])
  vi.advanceTimersByTime(1)
  expect(foraDaPintura()).toEqual([])
  store().undo()
  vi.advanceTimersByTime(1)
  expect(bancas()).toEqual(inteira)

  // Rua estreita com a porta das casas bem na beira dela: a jogadora chega à rua com a feira armada.
  const portas = [2.5, 9.5, 16.5, 23.5, 30.5].map((c) => c * G)
  const casas = portas.flatMap((x, i) => casa(`p${i}`, x - 2.5 * G, 3 * G, x + 3.5 * G, 8 * G)).map((w) => (w.door === null ? w : { ...w, door: { ...w.door, open: w.id !== 'p2-porta', locked: w.id === 'p2-porta' } }))
  const chega = (x: number): boolean => {
    const jogadora = { id: 'jogadora', characterId: null, name: 'Jogadora', x, y: 7.5 * G, size: 1, image: null }
    return validateTokenMove({ ...store().map, tokens: [jogadora] }, { playerId: 'p', tokenId: 'jogadora', x, y: 9.5 * G }, { p: ['jogadora'] }).ok
  }
  for (const linhas of [5, 4]) {
    store().loadMap({ ...createEmptyMap(`portas-${linhas}`, 'Portas', 40, 20, G), walls: casas })
    pintar(caixa(0, 8, 40, linhas))
    expect(bancas().length, `cabe banca na rua de ${linhas} casas`).toBeGreaterThanOrEqual(3)
    expect(bancas().filter((b) => b.y - b.height / 2 < 10 * G && portas.some((x) => Math.abs(b.x - x) < (b.width + G) / 2)), 'nem na frente da trancada').toEqual([])
    expect(portas.map(chega), 'pelas portas, menos a trancada').toEqual([true, true, false, true, true])
    expect(ruaViva(store().map, 'rua-1')?.saidas.filter((s) => s.onde === 'porta')).toHaveLength(portas.length - 1)
  }
  // Nem tapa o beco de duas casas que desemboca nela.
  store().loadMap({ ...createEmptyMap('beco', 'Beco', 40, 20, G), walls: [parede('b1', 0, 8 * G, 16 * G, 8 * G), parede('b2', 18 * G, 8 * G, 40 * G, 8 * G)] })
  pintar(caixa(0, 8, 40, 5))
  expect(bancas()).toHaveLength(6)
  expect([16.5, 17.5].some((c) => chega(c * G))).toBe(true)

  // O mapa de antes de a rua ganhar mais fileiras (sem o tamanho dela na anotação) abre como estava; só a pintura nova traz mais bancas.
  store().loadMap(createEmptyMap('antes', 'Antes', 60, 40, G))
  pintar(caixa(4, 4, 45, 8))
  const { map: deAgora } = store()
  const deAntes = (quantas: number): MapData => {
    const ficam = deAgora.props.slice(0, quantas)
    return { ...deAgora, id: `antes-${quantas}`, props: ficam, bancasDaFeira: [{ sala: 'rua-1', pedidas: 3, ids: ficam.map((b) => b.id) }] }
  }
  store().loadMap(deAntes(3))
  const { map: aberto } = store()
  vi.advanceTimersByTime(10)
  expect(store().map).toBe(aberto)
  pintar(caixa(4, 20, 45, 8))
  expect(bancas().length).toBeGreaterThan(3)
  store().undo()
  vi.advanceTimersByTime(10)
  expect(bancas()).toEqual(aberto.props)
  // A que não tinha posto nenhuma tenta de novo ao abrir.
  store().loadMap(deAntes(0))
  vi.advanceTimersByTime(1)
  expect(bancas().length).toBeGreaterThanOrEqual(3)

  evento('feira', false)
  vi.advanceTimersByTime(1)
  expect(bancas()).toHaveLength(0)
})

it('a feira arrumada volta igual no Ctrl+Z: a rua ou a Sala tirada, solta da zona ou virada casa leva as bancas, e desfazer devolve as mesmas nos mesmos lugares', () => {
  const store = useMapStore.getState
  const G = 50
  const tique = () => vi.advanceTimersByTime(1)
  const daFeira = () => {
    const { props, bancasDaFeira } = store().map
    return structuredClone({ props, bancasDaFeira })
  }
  /** Move uma banca, apaga outra, faz `mudar` e confere que desfazer (e refazer, e desfazer de novo) devolve a arrumação. */
  const arrumarEMudar = (nome: string, mudar: () => void): void => {
    const [movida, apagada] = (store().map.bancasDaFeira ?? []).flatMap((b) => b.ids)
    const peca = store().map.props.find((p) => p.id === movida)
    if (peca === undefined || apagada === undefined) throw new Error(`${nome}: sem bancas para mexer`)
    store().moveProp(peca.id, peca.x + G / 2, peca.y)
    store().removeProp(apagada)
    tique()
    const arrumada = daFeira()
    mudar()
    tique()
    expect(store().map.bancasDaFeira, `${nome}: as bancas saem`).toBeUndefined()
    for (const volta of ['desfazer', 'desfazer de novo']) {
      store().undo()
      tique()
      expect(daFeira(), `${nome}: ${volta}`).toEqual(arrumada)
      store().redo()
      tique()
      expect(store().map.bancasDaFeira, `${nome}: refazer`).toBeUndefined()
    }
    store().undo()
    tique()
    // As duas mexidas saem do caminho, para a próxima volta arrumar outra vez.
    store().undo()
    store().undo()
    tique()
  }

  evento('feira', true)
  tique()
  arrumarEMudar('Sala tirada', () => store().tirarAGente('g1'))
  arrumarEMudar('Sala com outra zona', () => store().pintarZonaNasSalas(['mercado'], 'z-praca'))

  store().loadMap(createEmptyMap('rua', 'Rua', 60, 40, G))
  store().pintarRua('z-mercado', { casas: Array.from({ length: 48 * 8 }, (_, i) => [4 + (i % 48), 10 + Math.floor(i / 48)] as const), piso: 0 }, false)
  tique()
  const rua = store().map.gente?.[0]?.id ?? ''
  expect(store().map.props.length).toBeGreaterThanOrEqual(5)
  arrumarEMudar('rua tirada', () => store().tirarAGente(rua))
  arrumarEMudar('rua solta da zona', () => store().soltarDaZona(rua))
  // A feira desligada é outra coisa: leva as bancas de todos os passos do Ctrl+Z.
  arrumarEMudar('rua tirada, antes de desligar', () => store().tirarAGente(rua))
  evento('feira', false)
  tique()
  expect([store().map, ...store().past, ...store().future].filter((m) => m.bancasDaFeira !== undefined || m.props.length > 0)).toEqual([])

  // A Sala que virou casa perde as bancas, e a casa desfeita as devolve.
  evento('feira', true)
  store().loadMap({ ...createEmptyMap('patio', 'Pátio', 30, 20, G), regions: [sala('patio', 'Pátio', 100, 100, 1400, 900)], props: [movel('cama', 'catre', 150, 200, 50, 100)], gente: [{ id: 'g', sala: 'patio', quantidade: 12, zona: 'z-mercado' }] })
  tique()
  arrumarEMudar('Sala que virou casa', () => store().porMoradores([{ lugar: { sala: 'patio' }, moradores: 1 }]))

  // Dois traços soltos são duas ruas, cada uma com o seu nome. O traço que encosta nas duas faz uma só, com as bancas e a gente das duas.
  store().loadMap(createEmptyMap('ruas', 'Ruas', 60, 40, G))
  const faixa = (c0: number, colunas: number) => ({ casas: Array.from({ length: colunas * 8 }, (_, i) => [c0 + (i % colunas), 10 + Math.floor(i / colunas)] as const), piso: 0 })
  const nomes = () => (store().map.gente ?? []).map((a) => nomeDoLugar(store().map, a.sala))
  store().pintarRua('z-mercado', faixa(2, 24), false)
  store().pintarRua('z-mercado', faixa(34, 20), false)
  expect(nomes()).toEqual(['Rua', 'Rua 2'])
  store().mudarAreaDeGente(store().map.gente?.[1]?.id ?? '', { nome: 'Cais' }, 'nome')
  andar(4, 'dia')
  const [doCais] = (store().map.bancasDaFeira ?? []).filter((b) => b.sala === store().map.gente?.[1]?.sala)
  const [mexida, foraDoCais] = doCais?.ids ?? []
  const peca = store().map.props.find((p) => p.id === mexida)
  if (doCais === undefined || peca === undefined || foraDoCais === undefined) throw new Error('sem bancas no Cais')
  store().moveProp(peca.id, peca.x + G / 2, peca.y)
  store().removeProp(foraDoCais)
  tique()
  const [duasRuas, quemEstava] = [daFeira(), gente()]
  expect(new Set(quemEstava.map((f) => f.area)).size).toBe(2)
  /** Ninguém sumiu, ninguém saiu do lugar, e cada um é da rua que tem a casa dele. */
  const mesmaGente = (nome: string) => {
    expect(gente().map(({ id, x, y }) => ({ id, x, y })), nome).toEqual(quemEstava.map(({ id, x, y }) => ({ id, x, y })))
    expect(gente().filter((f) => ruaViva(store().map, f.area)?.dentro(f) !== true), `${nome}: cada um na rua dele`).toEqual([])
  }
  store().pintarRua('z-mercado', faixa(26, 8), false)
  expect(nomes()).toEqual(['Cais'])
  mesmaGente('juntar')
  tique()
  expect(store().map.props).toEqual(expect.arrayContaining(duasRuas.props))
  expect(store().map.props.some((p) => p.id === foraDoCais)).toBe(false)
  store().undo()
  mesmaGente('desfazer a junção')
  tique()
  expect(nomes()).toEqual(['Rua', 'Cais'])
  expect(daFeira()).toEqual(duasRuas)
  store().redo()
  // A borracha no meio faz duas outra vez: a maior fica com o nome, e cada uma com as bancas que estão nela.
  const juntas = store().map.props.filter((p) => p.x < 26 * G || p.x > 34 * G)
  store().apagarDaZona(faixa(26, 8), [])
  expect(nomes()).toEqual(['Cais', 'Rua'])
  mesmaGente('cortar')
  tique()
  expect(store().map.props).toEqual(expect.arrayContaining(juntas))
  const naRuaCerta = (store().map.bancasDaFeira ?? []).flatMap((b) => b.ids.flatMap((id) => store().map.props.filter((p) => p.id === id).map((p) => ruaViva(store().map, b.sala)?.dentro(p))))
  expect(new Set(naRuaCerta)).toEqual(new Set([true]))
})
