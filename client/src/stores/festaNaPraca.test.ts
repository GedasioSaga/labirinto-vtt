/**
 * A FESTA COM ENFEITES NA PRAÇA (30/12/2026): o botão põe o palco, a roda e os varais, a gente dança, assiste e toca, e a festa que acaba guarda a
 * arrumação do mestre para a próxima. A feira também.
 */
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import type { MapData, Periodo, Prop } from '../types/map'

vi.mock('@tauri-apps/plugin-fs', () => ({ writeTextFile: vi.fn(async () => undefined), rename: vi.fn(async () => undefined), mkdir: vi.fn(async () => undefined), exists: vi.fn(async () => false), readTextFile: vi.fn(async () => { throw new Error('sem disco neste teste') }), readDir: vi.fn(async () => []), stat: vi.fn(async () => ({ mtime: null })), remove: vi.fn(async () => undefined), copyFile: vi.fn(async () => undefined) }))
vi.mock('@tauri-apps/plugin-dialog', () => ({ save: vi.fn(async () => null), open: vi.fn(async () => null) }))
vi.mock('@tauri-apps/api/core', () => ({ invoke: vi.fn(async () => undefined) }))
vi.mock('@tauri-apps/api/path', () => ({ appDataDir: vi.fn(async () => 'C:/appdata'), join: vi.fn(async (...parts: string[]) => parts.join('/')), dirname: vi.fn(async (path: string) => path.slice(0, path.lastIndexOf('/'))) }))

const { useAdventureStore } = await import('./adventureStore')
const { useMapStore } = await import('./mapStore')
const { cenaAbertaDaVida, useVidaStore } = await import('./vidaStore')
const { arrumarDeNovo, vigiarAsBancas } = await import('./bancasDaFeira')
const { createEmptyMap } = await import('../lib/mapFactory')
const { parede, porta, sala } = await import('../lib/perigoPlanta.fixture')
const { PASSO_DA_VIDA_MS } = await import('../lib/vida/tipos')
const { sentado } = await import('../lib/vida/gente/senta')
const { festaDoLugar } = await import('../regras/populacao/enfeites/festaViva')
const { comOsDeCima } = await import('../regras/interior/oQueEstaEmCima')
const { efeitoDaFesta } = await import('../components/populacao/efeitoDosEventos')

const G = 50
const GENTE = 24

/** A praça com casas nos quatro lados e uma no meio do lado de cima, com a porta para ela; ao lado, o mercado. Uma estátua e uma ficha perto do meio. */
function vila(): MapData {
  return {
    ...createEmptyMap('vila', 'Vila', 60, 34, G),
    walls: [
      parede('n', 300, 300, 1500, 300), parede('o', 300, 300, 300, 1400), parede('l', 1500, 300, 1500, 1400), parede('s', 300, 1400, 1500, 1400),
      parede('c-o', 700, 300, 700, 650), parede('c-l', 1000, 300, 1000, 650), parede('c-s1', 700, 650, 825, 650), parede('c-porta', 825, 650, 875, 650, porta(false)), parede('c-s2', 875, 650, 1000, 650),
    ],
    regions: [{ ...sala('praca', 'Praça', 300, 300, 1500, 1400), points: [[300, 300], [700, 300], [700, 650], [1000, 650], [1000, 300], [1500, 300], [1500, 1400], [300, 1400]].map(([x = 0, y = 0]) => ({ x, y })) }, sala('mercado', 'Mercado', 1700, 300, 2700, 1200)],
    props: [{ id: 'estatua', x: 900, y: 900, width: 100, height: 100, src: '', linkedMapPath: null, mobilia: 'estatua' }],
    tokens: [{ id: 'heroi', characterId: null, name: 'Herói', x: 725, y: 975, size: 1, image: null }],
    gente: [{ id: 'g1', sala: 'praca', quantidade: GENTE, zona: 'z-praca' }, { id: 'g2', sala: 'mercado', quantidade: 6, zona: 'z-mercado' }],
  }
}
const tudoAberto = { ligada: true, dia: 100, tarde: 100, noite: 100 }
const cidade = {
  id: 'cid', nome: 'Porto', semente: 's', epoca: 'medieval' as const, moradores: 300, consultados: [], cenas: ['vila'],
  zonas: [
    { id: 'z-mercado', nome: 'Mercado', uso: 'comercio' as const, padrao: 'medio' as const, moradores: 60, porHora: tudoAberto },
    { id: 'z-praca', nome: 'Praça', uso: 'parque' as const, padrao: 'medio' as const, moradores: 60, porHora: tudoAberto },
  ],
}

const mapa = () => useMapStore.getState().map
const gente = () => (useVidaStore.getState().gente.get(cenaAbertaDaVida()) ?? []).filter((f) => f.area === 'g1')
const andar = (segundos: number, periodo: Periodo, olhar: () => void = () => undefined) => {
  useAdventureStore.getState().setPeriodo(periodo)
  for (let i = 0; i < (segundos * 1000) / PASSO_DA_VIDA_MS; i += 1) {
    vi.setSystemTime(Date.now() + PASSO_DA_VIDA_MS)
    vi.advanceTimersByTime(PASSO_DA_VIDA_MS)
    olhar()
  }
}
const mudar = (...[nome, mudanca]: [Parameters<ReturnType<typeof useAdventureStore.getState>['mudarEvento']>[1], Parameters<ReturnType<typeof useAdventureStore.getState>['mudarEvento']>[2]]) => {
  expect(useAdventureStore.getState().mudarEvento('cid', nome, mudanca)).toBe(true)
}
const daFesta = (papel: string): Prop[] => {
  const ids = new Set((mapa().festaNoMapa ?? []).flatMap((f) => f.pecas.filter((p) => p.papel === papel).map((p) => p.id)))
  return mapa().props.filter((p) => ids.has(p.id))
}
const soUma = (lista: readonly Prop[]): Prop => {
  if (lista[0] === undefined || lista.length > 1) throw new Error(`esperava uma peça, vieram ${lista.length}`)
  return lista[0]
}
/** O ponto está em cima da peça, com o giro dela, encolhida de `beira` px. */
const emCima = (peca: Prop, p: { x: number; y: number }, beira: number): boolean => {
  const giro = ((peca.rotation ?? 0) * Math.PI) / 180
  const [dx, dy] = [p.x - peca.x, p.y - peca.y]
  return Math.abs(Math.cos(giro) * dx + Math.sin(giro) * dy) < peca.width / 2 - beira && Math.abs(Math.cos(giro) * dy - Math.sin(giro) * dx) < peca.height / 2 - beira
}

let soltar = (): void => undefined
beforeEach(() => {
  vi.useFakeTimers()
  useMapStore.getState().loadMap(vila())
  useAdventureStore.getState().virarAventura(null)
  useAdventureStore.setState(({ adventure }) => (adventure === null ? {} : { adventure: { ...adventure, populacao: { sessao: 1, cidades: [cidade] } } }))
  soltar = vigiarAsBancas()
})
afterEach(() => {
  soltar()
  useAdventureStore.getState().reset()
  useMapStore.getState().loadMap(createEmptyMap('vazio', 'Vazio', 10, 10, G))
  useVidaStore.getState().reset()
  vi.useRealTimers()
})

it('a festa ganha palco, roda e varais onde há chão, os músicos sobem, e a gente dança e assiste sem pisar no palco nem no fogo', () => {
  mudar('festa', { ligado: true })
  andar(1, 'noite')
  const quantas = Object.fromEntries(['palco', 'tambores', 'roda', 'bandeirinhas', 'lanternas'].map((papel) => [papel, daFesta(papel).length]))
  expect(quantas).toEqual({ palco: 1, tambores: 1, roda: 1, bandeirinhas: 3, lanternas: 3 })
  const [palco, fogo] = [soUma(daFesta('palco')), soUma(daFesta('roda'))]
  // O palco livre de parede, porta, estátua e ficha: nenhum ponto delas cai nele.
  const beiras = mapa().walls.flatMap((w) => Array.from({ length: 41 }, (_, k) => ({ x: w.x1 + ((w.x2 - w.x1) * k) / 40, y: w.y1 + ((w.y2 - w.y1) * k) / 40 })))
  expect([...beiras, { x: 900, y: 900 }, { x: 850, y: 850 }, { x: 725, y: 975 }].filter((p) => emCima(palco, p, 0))).toEqual([])
  expect(Math.abs(palco.y - 700) < 60 && Math.abs(palco.x - 850) < 100, 'na frente da porta').toBe(false)
  // Nada em fileira: cada varal tem a direção dele, e a música sai do palco.
  const varais = [...daFesta('bandeirinhas'), ...daFesta('lanternas')]
  expect(new Set(varais.map((v) => Math.round((v.rotation ?? 0) / 4))).size).toBeGreaterThanOrEqual(5)
  expect({ som: palco.som, luz: daFesta('lanternas').map((l) => l.luz?.cor) }).toEqual({ som: { fonte: 'pronto:danca', volume: 0.5, alcance: 14 }, luz: ['#ffdcb0', '#ffdcb0', '#ffdcb0'] })

  const conta = { noPalco: 0, noFogo: 0, tocandoEm: Number.POSITIVE_INFINITY, naRoda: new Set<number>(), vistos: new Set<number>() }
  let agora = 0
  andar(120, 'noite', () => {
    agora += PASSO_DA_VIDA_MS
    for (const f of gente()) {
      conta.vistos.add(f.id)
      if (f.sentadoEm === undefined || f.sentadoEm.fase === 'indo') {
        if (emCima(palco, f, 5)) conta.noPalco += 1
        if (emCima(fogo, f, 3)) conta.noFogo += 1
      }
      if (Math.hypot(f.x - fogo.x, f.y - fogo.y) < 2.8 * G) conta.naRoda.add(f.id)
    }
    if (gente().filter((f) => sentado(f) && emCima(palco, f, 0)).length === 2) conta.tocandoEm = Math.min(conta.tocandoEm, agora)
  })
  expect({ noPalco: conta.noPalco, noFogo: conta.noFogo }).toEqual({ noPalco: 0, noFogo: 0 })
  expect(conta.tocandoEm).toBeLessThanOrEqual(60_000)
  expect(conta.naRoda.size / conta.vistos.size).toBeGreaterThanOrEqual(0.3)
})

it('o que o mestre arruma na festa e na feira volta igual quando elas voltam, na hora delas, e só a escolha que muda se refaz', () => {
  mudar('festa', { ligado: true })
  mudar('feira', { ligado: true })
  andar(1, 'dia')
  const semNada = vila().props
  const [palco, varal] = [soUma(daFesta('palco')), daFesta('bandeirinhas')[1]]
  const banca = mapa().props.find((p) => p.mobilia === 'bancaDeFrutas')
  if (varal === undefined || banca === undefined) throw new Error('faltou o varal ou a banca')
  // O mestre põe o palco noutro canto, apaga um varal e move uma banca.
  const mover = (map: MapData): MapData => ({ ...map, props: map.props.flatMap((p) => (p.id === varal.id ? [] : [p.id === palco.id ? { ...p, x: 450, y: 1200, rotation: 90 } : p.id === banca.id ? { ...p, x: p.x + 100 } : p])) })
  useMapStore.getState().arrumarOEvento(mover)
  andar(1, 'dia')
  const arrumado = structuredClone(mapa().props)
  expect(arrumado.find((p) => p.id === palco.id)).toMatchObject({ x: 450, y: 1200 })
  expect(festaDoLugar(mapa(), 'praca')?.musicos[0]?.ponto.x, 'os músicos vão atrás do palco').toBeCloseTo(438, 0)

  mudar('festa', { ligado: false })
  mudar('feira', { ligado: false })
  andar(1, 'dia')
  expect(mapa().props).toEqual(semNada)
  const porId = (props: readonly Prop[]) => [...props].sort((a, b) => (a.id < b.id ? -1 : 1))
  mudar('feira', { ligado: true })
  mudar('festa', { ligado: true })
  andar(1, 'dia')
  expect(porId(mapa().props)).toEqual(porId(arrumado))

  // Só de Noite: de Dia não há festa nenhuma, e à noite ela volta arrumada. O Ctrl+Z do mapa, de dia, não a traz de volta.
  mudar('festa', { enfeites: { horas: ['noite'] } })
  andar(1, 'dia')
  expect(mapa().festaNoMapa).toBeUndefined()
  expect(daFesta('palco')).toHaveLength(0)
  useMapStore.getState().undo()
  andar(1, 'dia')
  expect(mapa().props.some((p) => p.mobilia === 'palcoDeBardo')).toBe(false)
  useMapStore.getState().redo()
  andar(1, 'noite')
  expect(porId(mapa().props)).toEqual(porId(arrumado))

  // Mais um varal, outra cor e uma banca a menos: o resto não sai do lugar.
  mudar('festa', { enfeites: { bandeirinhas: 4, cor: '#8fc7ff' } })
  mudar('feira', { bancas: 2 })
  andar(1, 'noite')
  const parados = (props: readonly Prop[]) => porId(props).map(({ id, x, y }) => ({ id, x, y }))
  const antes = parados(arrumado)
  const agora = parados(mapa().props)
  expect({ bandeirinhas: daFesta('bandeirinhas').length, cores: daFesta('lanternas').map((l) => l.luz?.cor) }).toEqual({ bandeirinhas: 3, cores: ['#8fc7ff', '#8fc7ff', '#8fc7ff'] })
  expect(antes.filter((p) => !agora.some((q) => q.id === p.id && q.x === p.x && q.y === p.y)), 'só a última banca saiu').toHaveLength(1)

  // "Arrumar de novo" sorteia tudo, com o varal apagado de volta; um Ctrl+Z devolve a arrumação do mestre.
  const doMestre = structuredClone(mapa().props)
  arrumarDeNovo('festa')
  expect(daFesta('bandeirinhas')).toHaveLength(4)
  expect(soUma(daFesta('palco'))).not.toMatchObject({ x: 450, y: 1200 })
  useMapStore.getState().undo()
  expect(porId(mapa().props)).toEqual(porId(doMestre))
})

it('a festa da Noite e a gente da rua seguem a hora da cena presa, com o Grupo de Dia; a cena solta volta a seguir o Grupo', () => {
  // De Noite o mercado esvazia.
  const zonas = cidade.zonas.map((z) => (z.id === 'z-mercado' ? { ...z, porHora: { ...tudoAberto, noite: 0 } } : z))
  useAdventureStore.setState(({ adventure }) => (adventure === null ? {} : { adventure: { ...adventure, populacao: { sessao: 1, cidades: [{ ...cidade, zonas }] } } }))
  mudar('festa', { ligado: true })
  mudar('festa', { enfeites: { horas: ['noite'] } })
  const agora = () => ({ palcos: daFesta('palco').length, noMercado: (useVidaStore.getState().gente.get(cenaAbertaDaVida()) ?? []).filter((f) => f.area === 'g2').length })
  andar(30, 'dia')
  expect(agora()).toEqual({ palcos: 0, noMercado: 6 })
  useMapStore.getState().setPeriodoFixo('noite')
  andar(60, 'dia')
  expect(agora()).toEqual({ palcos: 1, noMercado: 0 })
  useMapStore.getState().setPeriodoFixo(undefined)
  andar(60, 'dia')
  expect(agora()).toEqual({ palcos: 0, noMercado: 6 })
})

it('os tambores vão com o palco; sem ele a música passa para a fogueira, e a ficha da festa diz o que falta', () => {
  mudar('festa', { ligado: true })
  andar(1, 'noite')
  const [palco, tambores, fogo] = [soUma(daFesta('palco')), soUma(daFesta('tambores')), soUma(daFesta('roda'))]
  const { updateProp, setPropSom, removeProp, undo } = useMapStore.getState()
  const aviso = () => {
    const { adventure } = useAdventureStore.getState()
    const daqui = adventure?.populacao?.cidades[0]
    if (daqui === undefined) throw new Error('faltou a cidade')
    return efeitoDaFesta({ sceneId: cenaAbertaDaVida(), map: mapa(), periodo: 'noite', populacao: adventure?.populacao }, daqui).musicaSemPeca
  }
  const som = (id: string) => mapa().props.find((p) => p.id === id)?.som

  // O que anda com ele no arrasto, e o giro pela ficha.
  expect(comOsDeCima(mapa(), [palco.id])).toEqual([palco.id, tambores.id])
  updateProp(palco.id, { rotation: ((palco.rotation ?? 0) + 90) % 360 })
  const giradas = [soUma(daFesta('palco')), soUma(daFesta('tambores'))]
  expect(((giradas[1]?.rotation ?? 0) - (tambores.rotation ?? 0) + 360) % 360).toBeCloseTo(90)
  expect(giradas[0] !== undefined && giradas[1] !== undefined && emCima(giradas[0], giradas[1], 0), 'continuam em cima').toBe(true)

  // A música do palco, com o volume que o mestre pôs, sai da fogueira quando ele apaga o palco.
  const dele = { fonte: 'pronto:danca', volume: 0.2, alcance: 9 }
  setPropSom(palco.id, dele)
  expect(aviso()).toBeNull()
  removeProp(palco.id)
  andar(1, 'noite')
  expect({ palco: daFesta('palco'), tambores: daFesta('tambores'), fogo: som(fogo.id), aviso: aviso() }).toEqual({ palco: [], tambores: [], fogo: dele, aviso: null })
  // Desligada e ligada de novo, sem o palco, ela volta como estava.
  mudar('festa', { ligado: false })
  andar(1, 'noite')
  mudar('festa', { ligado: true })
  andar(1, 'noite')
  expect({ palco: daFesta('palco'), fogo: som(fogo.id) }).toEqual({ palco: [], fogo: dele })

  removeProp(fogo.id)
  andar(1, 'noite')
  expect(aviso(), 'pedidos no cartão e fora do mapa').toBe('arrume')
  undo()
  expect(som(fogo.id)).toEqual(dele)
  arrumarDeNovo('festa')
  expect([daFesta('palco').length, daFesta('tambores').length, aviso()]).toEqual([1, 1, null])
  expect(som(soUma(daFesta('roda')).id), 'só uma toca').toBeUndefined()
})

it('um Ctrl+Z devolve o palco apagado, com os tambores e a música nele', () => {
  mudar('festa', { ligado: true })
  andar(1, 'noite')
  const antes = structuredClone(mapa().props)
  useMapStore.getState().removeProp(soUma(daFesta('palco')).id)
  expect(mapa().props).not.toEqual(antes)
  useMapStore.getState().undo()
  andar(1, 'noite')
  expect(mapa().props).toEqual(antes)
})
