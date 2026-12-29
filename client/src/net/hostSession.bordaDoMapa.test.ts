/**
 * O MAPA ACABA NA BORDA (29/12/2026, `regras/bordaDoMapa.ts`): duas mesas iguais, uma com peças do lado de fora e a outra sem nada
 * ali, mandam as mesmas mensagens a cada jogadora e à TV. A ficha de quem joga continua com ela onde estiver, e ela volta andando.
 */
import { describe, expect, it } from 'vitest'
import { documentoNovo } from '../documentos/biblioteca'
import { planejarCaminhada } from '../lib/cliqueParaAndar'
import { buildLineDrawing, buildRoomFromDraft } from '../lib/drawingFactory'
import { decodeExploration } from '../lib/exploration'
import { pointInRing } from '../lib/floorContour'
import { createEmptyMap, setMapSize } from '../lib/mapFactory'
import { mapForImageExport } from '../lib/mapImageExport'
import { arrivalSpot } from '../lib/pinTravel'
import { MINIGAME_BOLHA_PADRAO } from '../minigames/bolha/tipos'
import { gravarQuintal } from '../regras/cidade/blocoDoQuintal'
import { ESCOLHAS_PADRAO } from '../regras/cidade/gestos'
import { posicionar } from '../regras/ferrovia/composicao'
import { comAParteAVista, tremDoMapa, type TremNaCena } from '../regras/ferrovia/naCena'
import { percursoDoTrem } from '../regras/ferrovia/percurso'
import { lugarNoMapa } from '../regras/ferrovia/quemVai'
import { bytesDe, gravarBits, porBit } from '../regras/gas'
import { objetoViraVeiculo } from '../regras/veiculo/conversao'
import { temCorpo } from '../regras/veiculo/corpo'
import { estradaDoVeiculo } from '../regras/veiculo/estrada'
import type { MapData, Prop, RegionPoint, Token, Wall } from '../types/map'
import type { Trem } from '../types/mapa/trens'
import { createHostSession, type HostResult, type HostWorld } from './hostSession'
import type { HostMessage } from './protocol'

const G = 50
const COLUNAS = 20
const LINHAS = 12
/** Onde o mapa acaba, em px. */
const BORDA = COLUNAS * G
const CODIGO = 'BORDA1'
const CHAVE_DA_TV = 'chave-da-tv-0123456789abcdef'
const CARTA = { ...documentoNovo(0, 'doc_carta'), titulo: 'Carta do lado de fora' }

const caixa = (x0: number, y0: number, x1: number, y1: number): RegionPoint[] => [{ x: x0, y: y0 }, { x: x1, y: y0 }, { x: x1, y: y1 }, { x: x0, y: y1 }]
const ficha = (id: string, coluna: number, linha: number, extra: Partial<Token> = {}): Token => ({ id, characterId: null, name: id, x: coluna * G, y: linha * G, size: 1, image: null, ...extra })
const parede = (id: string, x1: number, y1: number, x2: number, y2: number, door: Wall['door'] = null): Wall => ({ id, x1, y1, x2, y2, blocksLight: true, blocksMove: true, door })
const objeto = (id: string, mobilia: Prop['mobilia'], x: number, y: number): Prop => ({ id, src: '', x, y, width: 60, height: 60, linkedMapPath: null, mobilia })

const mapaVazio = (extra: Partial<MapData> = {}): MapData => ({ ...createEmptyMap('m', 'Cais', COLUNAS, LINHAS, G), offFloor: 'free', tokens: [ficha('ana', 16.5, 6.5), ficha('bia', 10.5, 6.5)], ...extra })

/** O gás pintado nas casas (coluna, linha) de uma grade larga o bastante para passar da borda. */
function gasNasCasas(casas: readonly (readonly [number, number])[]): MapData['gas'] {
  const [colunas, linhas] = [40, LINHAS]
  const bits = new Uint8Array(bytesDe(colunas * linhas))
  for (const [coluna, linha] of casas) porBit(bits, linha * colunas + coluna, true)
  return { casa: G, colunas, linhas, gases: [{ id: 'gas', cor: '#8fa27a', casas: [{ piso: 0, bits: gravarBits(bits) }] }] }
}

type Isca = (m: MapData, x: number) => Partial<MapData>
/** Uma peça de cada família, em volta de `x`: nenhuma passa de 100 px dele. */
const ISCAS: Readonly<Record<string, Isca>> = {
  ficha: (m, x) => ({ tokens: [...m.tokens, { ...ficha('vigia', 0, 6.5), x }] }),
  pino: (m, x) => ({ pins: [...m.pins, { id: 'pino', x, y: 325, kind: 'exclamacao', description: 'Alçapão', image: null }] }),
  'parede e porta': (m, x) => ({ walls: [...m.walls, parede('muro', x, 200, x, 300), parede('porta', x, 300, x, 350, { open: false, locked: true, kind: 'normal' })] }),
  móvel: (m, x) => ({ props: [...m.props, objeto('cama', 'catre', x, 325)] }),
  desenho: (m, x) => ({ drawings: [...m.drawings, buildLineDrawing('risco', { x: x - 80, y: 300 }, { x: x + 80, y: 340 }, '#886644', 6)] }),
  'luz que se vê de longe': (m, x) => ({ lights: [...m.lights, { id: 'farol', x, y: 325, radius: 60, color: '#ffcc66', intensity: 1, vistaDeLonge: true }] }),
  'sala com nome, som e porta aberta': (m, x) => {
    const { region, walls } = buildRoomFromDraft('sala', ['s1', 's2', 's3', 's4'], { x: x - 90, y: 250 }, { x: x + 90, y: 400 }, undefined, undefined, 'Oficina')
    return {
      regions: [...m.regions, { ...region, som: { fonte: 'pronto:maquina', volume: 1, alcance: 20, texto: 'Marteladas' } }],
      walls: [...m.walls, ...walls.map((w, i) => (i === 3 ? { ...w, door: { open: true, locked: false, kind: 'normal' as const } } : w))],
    }
  },
  água: (_, x) => ({ aguas: [{ id: 'lago', tipo: 'lago', reto: true, cor: '#2f7f8f', pontos: caixa(x - 90, 250, x + 90, 400) }] }),
  poça: (_, x) => ({ pocas: [{ id: 'poca', x, y: 325, raio: 1, liquido: 'sangue' }] }),
  gás: (_, x) => ({ gas: gasNasCasas([[Math.floor(x / G), 6], [Math.floor(x / G), 7]]) }),
  plataforma: (_, x) => ({ plataformas: [{ id: 'elevador', x: x - 50, y: 275, largura: 100, altura: 100, paradas: [0, 1], atual: 0, segundos: 3, aparencia: 'madeira' }] }),
  fogo: (_, x) => ({ carimbos: [{ id: 'fogo', tipo: 'fogueira', x, y: 325, tamanho: 60, giro: 0 }] }),
  papel: (_, x) => ({ documentos: [{ id: 'papel', docId: CARTA.id, lugar: { tipo: 'ponto', x, y: 325 }, depois: 'fica' }] }),
  'selo de jogo': (_, x) => ({ desafios: [{ id: 'selo', nome: 'Emboscada', lugar: { tipo: 'ponto', x, y: 325 }, minigame: MINIGAME_BOLHA_PADRAO }] }),
  'bilhete, marcador, caminho e escada': (_, x) => ({
    marcas: [{ id: 'bilhete', tipo: 'bilhete', x, y: 325, texto: 'Por aqui', autor: 'Bia', em: 0 }],
    markers: [{ id: 'marcador', cx: x, cy: 325, w: 40, h: 40, rotation: 0, color: '#000000' }],
    lines: [{ id: 'caminho', points: [{ x: x - 80, y: 380 }, { x: x + 80, y: 380 }], closed: false, dotted: true, color: '#000000', width: 2 }],
    stairs: [{ id: 'escada', shape: 'straight', direction: 'down', segments: [{ x1: x - 40, y1: 325, x2: x + 40, y2: 325 }], stepWidth: 40 }],
  }),
  trilho: (_, x) => ({ trilhos: [{ id: 'linha', nome: 'Rota do porto', tipo: 'carga', bitola: 1.4, pontos: [{ x: x - 60, y: 325 }, { x: x + 60, y: 325 }] }] }),
  'veículo com gente': (m, x) => ({ tokens: [...m.tokens, { ...ficha('barco', 0, 6.5, { veiculo: { lugares: 4, passageiros: ['remador'] } }), x }, { ...ficha('remador', 0, 6.5), x }] }),
  'casa da cidade': (_, x) => ({
    cidade: {
      grade: G, proximo: 90, quintal: [], casas: [[1, x / G, 6.5, 0, 0, 0, 1, 1, 0]],
      bairros: [{ id: 1, nome: 'Bairro dos ourives', contorno: [[0, 0], [30, 0], [30, 12], [0, 12]], semente: 77, escolhas: ESCOLHAS_PADRAO, paleta: 'barro', vazios: [], ruasDele: [] }],
    },
  }),
  // A roça e a copa de fora do bairro (P45): a zona oculta as deixa ficar, a borda não.
  'campo em volta do bairro': (_, x) => ({
    cidade: {
      grade: G, proximo: 90, casas: [],
      quintal: gravarQuintal([
        { tipo: 'roca', x: x / G, y: 6.5, giro: 0, frente: 2, fundo: 1, planta: 1, metade: 1 },
        { tipo: 'objeto', peca: 'copa2', x: x / G, y: 5, giro: 0, tam: 1 },
      ]),
      bairros: [{ id: 1, nome: 'Bairro dos ourives', contorno: [[0, 0], [3, 0], [3, 3], [0, 3]], semente: 77, escolhas: ESCOLHAS_PADRAO, paleta: 'barro', vazios: [], ruasDele: [] }],
    },
  }),
  'chão, textura, neblina, penhasco e abismo': (_, x) => ({
    floor: [{ id: 'piso', shape: { kind: 'rect', cx: x, cy: 325, w: 160, h: 120 }, op: 'add', fillColor: '#222222', modifiers: {} }],
    texturas: [{ id: 'terra', tipo: 'pincel', textura: 'terra', forca: 1, raio: 20, pontos: [{ x: x - 60, y: 325 }, { x: x + 60, y: 325 }] }],
    neblinaPintada: [{ id: 'neblina', tipo: 'pincel', forca: 1, raio: 20, pontos: [{ x: x - 60, y: 325 }, { x: x + 60, y: 325 }] }],
    penhascos: [{ id: 'penhasco', modo: 'riscar', raio: 20, pontos: [{ x: x - 60, y: 325 }, { x: x + 60, y: 325 }] }],
    abismos: [{ id: 'abismo', pontos: caixa(x - 50, 300, x + 50, 350) }],
  }),
}
/** Na imagem estes saem cortados pelo papel, que tem o tamanho do mapa: o que passa dele não é pintado. */
const CORTADOS_PELO_PAPEL = ['aguas', 'pocas', 'gas', 'plataformas', 'trilhos', 'neblinaPintada', 'penhascos', 'abismos', 'texturas'] as const

interface Jeito {
  mapa: (m: MapData) => MapData
  planta?: true
}
const noPrimeiroAndar = (lista: readonly object[] | undefined): object[] | undefined => lista?.map((peca) => ({ ...peca, piso: 1 }))
const PASSARELA: MapData['floor'][number] = { id: 'passarela', shape: { kind: 'rect', cx: 825, cy: 325, w: 200, h: 200 }, op: 'add', modifiers: {}, piso: 1 }
const zona = (pontos: RegionPoint[], unveiledCells?: string[]): MapData['concealZones'] => [{ id: 'zona', name: 'Zona', points: pontos, revealed: false, ...(unveiledCells === undefined ? {} : { unveiledCells }) }]
/** O pincel de revelar de x 900 a 1200 e y 250 a 400, em células de 10 px. */
const PINTADAS = Array.from({ length: 30 * 15 }, (_, i) => `${90 + (i % 30)},${25 + Math.floor(i / 30)}`)
/** Tudo o que a jogadora pode ter por cima da mesma cena. */
const JEITOS: Readonly<Record<string, Jeito>> = {
  'na névoa': { mapa: (m) => m },
  'com a planta conhecida': { mapa: (m) => m, planta: true },
  'no mapa-múndi, de dia': { mapa: (m) => ({ ...m, worldMap: true }) },
  'no 1º andar': {
    mapa: (m) => ({
      ...m,
      ...Object.fromEntries((['tokens', 'pins', 'walls', 'props', 'drawings', 'lights', 'regions', 'aguas', 'pocas', 'carimbos', 'documentos', 'desafios', 'marcas', 'markers', 'lines', 'stairs', 'trilhos', 'floor', 'texturas', 'penhascos', 'abismos'] as const).map((lista) => [lista, noPrimeiroAndar(m[lista])])),
    }),
  },
  'com o pincel de revelar passando da borda': { mapa: (m) => ({ ...m, concealZones: zona(caixa(900, 250, 1300, 400), PINTADAS) }) },
  'vista de cima': { mapa: (m) => ({ ...m, floor: [...m.floor, PASSARELA], tokens: m.tokens.map((t) => (t.id === 'ana' ? { ...t, piso: 1 } : t)) }) },
}

/** Uma mesa com a Ana, a Bia e a TV. */
function abrirMesa(inicio: MapData | HostWorld, extra: Partial<Parameters<typeof createHostSession>[0]> = {}) {
  let n = 0
  let agora = 0
  const s = createHostSession({ code: CODIGO, visionRadius: 700, tableKey: CHAVE_DA_TV, now: () => (agora += 1000), randomId: () => `id-${(n += 1)}`, documentosDaBiblioteca: () => [CARTA], ...extra })
  const fio: { para: string; msg: HostMessage }[] = []
  const guarda = (r: Pick<HostResult, 'outbound'>): HostMessage[] => {
    for (const { clientId, msg } of r.outbound) fio.push({ para: clientId, msg })
    return r.outbound.filter((o) => o.clientId === 'ana').map((o) => o.msg)
  }
  const jogadoras: Record<string, string> = {}
  for (const id of ['ana', 'bia']) {
    const r = s.handleMessage(id, { type: 'join', code: CODIGO, name: id }, inicio)
    const welcome = r.outbound[0]?.msg
    if (welcome?.type !== 'welcome') throw new Error('esperava welcome')
    guarda(r)
    jogadoras[id] = welcome.playerId
    s.assignToken(welcome.playerId, id)
  }
  guarda(s.handleMessage('tv', { type: 'join', code: CODIGO, name: 'Mesa', role: 'table', tableKey: CHAVE_DA_TV }, inicio))
  s.setTableScene('m')
  const ultimaDe = (quem: string) => {
    const tela = fio.flatMap(({ para, msg }) => (para === quem && msg.type === 'snapshot' ? [msg] : [])).at(-1)
    if (tela === undefined) throw new Error(`esperava a tela de ${quem}`)
    return tela
  }
  const telaDe = (quem: string): MapData => ultimaDe(quem).map
  const visaoDe = (quem: string): RegionPoint[][] => ultimaDe(quem).vision
  const pede = (msg: Record<string, unknown>, mundo: MapData | HostWorld): HostResult => {
    const r = s.handleMessage('ana', msg, mundo)
    guarda(r)
    return r
  }
  return { s, fio, guarda, jogadoras, ultimaDe, telaDe, visaoDe, pede, fichasDe: (quem: string): string[] => telaDe(quem).tokens.map((t) => t.id).sort() }
}

/** Tudo o que sai para as jogadoras e para a TV: a entrada, a Ana andando pela beira e o som das salas. */
function fioDaMesa(map: MapData, { planta }: Pick<Jeito, 'planta'> = {}) {
  const mesa = abrirMesa(map)
  mesa.guarda(mesa.s.handleMessage('ana', { type: 'view.patches' }, map))
  if (planta === true) for (const id of Object.values(mesa.jogadoras)) mesa.s.revealPlan(id, map)
  for (const coluna of [16.5, 18.5, 12.5]) mesa.guarda(mesa.s.broadcast({ ...map, tokens: map.tokens.map((t) => (t.id === 'ana' ? { ...t, x: coluna * G } : t)) }))
  mesa.guarda(mesa.s.somPelaPorta(map))
  return mesa.fio
}

/** O maior `x` escrito em qualquer lugar destas mensagens, com a memória aberta. */
function ateOnde(valor: unknown, chave = ''): number {
  if (typeof valor === 'number') return ['x', 'x1', 'x2', 'cx'].includes(chave) ? valor : 0
  if (typeof valor !== 'object' || valor === null) return 0
  return Math.max(0, ...Object.entries(valor).map(([nome, dentro]) => (nome === 'explored' ? ateOnde(decodeExploration(dentro)?.rings ?? []) : ateOnde(dentro, nome))))
}

const TREM: Trem = { id: 'trem', nome: 'Expresso da mina', trilho: 'linha', pos: 0, sentido: 1, velocidade: 6, vagoes: [{ id: 'v_loco', tipo: 'diesel' }, { id: 'v_fechado', tipo: 'fechado' }] }
/** O mapa com a linha que sai dele, e o trem com o truque da frente na casa `casa`; `null` = sem trem. */
function comTrem(map: MapData, casa: number | null): HostWorld {
  const percurso = percursoDoTrem(map.trilhos, TREM.trilho, G)
  if (percurso === null) throw new Error('sem percurso')
  if (casa === null) return { open: { sceneId: null, name: 'Cais', map }, background: [] }
  const carros = comAParteAVista(percurso, posicionar(percurso, TREM.vagoes, casa * G, 1, G))
  const trem: TremNaCena = { trem: TREM, piso: 0, andando: true, quando: 0, carros, bordo: [], portas: 0 }
  return { open: { sceneId: null, name: 'Cais', map: { ...map, trens: [{ ...TREM, pos: casa }] }, trens: [trem] }, background: [] }
}

describe('o mapa acaba na borda', () => {
  it('para todos: a mesa com uma peça de cada família do lado de fora manda o mesmo que a mesa sem ela', () => {
    for (const [jeito, { mapa, planta }] of Object.entries(JEITOS)) {
      const vazio = mapaVazio()
      const sem = fioDaMesa(mapa(vazio), { planta })
      expect(ateOnde(sem), jeito).toBeLessThanOrEqual(BORDA + 1)
      for (const [familia, isca] of Object.entries(ISCAS)) {
        const com = fioDaMesa(mapa({ ...vazio, ...isca(vazio, BORDA + 125) }), { planta })
        com.forEach((o, i) => expect(o, `${familia}, ${jeito}: mensagem ${i}`).toEqual(sem[i]))
        expect(com.length, `${familia}, ${jeito}`).toBe(sem.length)
        // A mesma peça do lado de dentro muda o que sai: a igualdade de cima enxerga cada família.
        if (jeito === 'na névoa') expect(fioDaMesa(mapa({ ...vazio, ...isca(vazio, BORDA - 125) })), `${familia} do lado de dentro`).not.toEqual(sem)
      }
    }

    // No escuro: a luz que a jogadora não recebe não clareia, e a que vem de fora só faz a sombra do que está na tela dela.
    const POSTE: MapData['lights'][number] = { id: 'poste', x: BORDA + 60, y: 325, radius: 200, color: '#ffcc66', intensity: 1 }
    const cofre = buildRoomFromDraft('cofre', ['c1', 'c2', 'c3', 'c4'], { x: 850, y: 250 }, { x: 920, y: 400 })
    const muro = [parede('muro', 950, 250, 950, 400)]
    const comPoste = { lights: [POSTE] }
    const braseiro = { carimbos: [{ id: 'fogo', tipo: 'fenda-em-brasa', x: BORDA + 20, y: 325, tamanho: 60, giro: 0 }] } satisfies Partial<MapData>
    const semAsParedes = { ...comPoste, versaoDasCamadas: 2, ocultasDoJogador: ['paredes'] } satisfies Partial<MapData>
    const iguais: Readonly<Record<string, readonly [Partial<MapData>, Partial<MapData>]>> = {
      'fogueira em zona oculta': [{ props: [objeto('fogueira', 'fogueira', 700, 500)], concealZones: zona(caixa(640, 440, 760, 560)) }, { concealZones: zona(caixa(640, 440, 760, 560)) }],
      'poste de fora em zona oculta': [{ ...comPoste, concealZones: zona(caixa(1020, 280, 1100, 370)) }, { concealZones: zona(caixa(1020, 280, 1100, 370)) }],
      'fogueira de fora em zona oculta': [{ props: [objeto('fogueira', 'fogueira', BORDA + 60, 325)], concealZones: zona(caixa(1010, 270, 1110, 380)) }, { concealZones: zona(caixa(1010, 270, 1110, 380)) }],
      'carimbo de fogo de fora em zona oculta': [{ ...braseiro, concealZones: zona(caixa(1005, 270, 1110, 380)) }, { concealZones: zona(caixa(1005, 270, 1110, 380)) }],
      'sala secreta fechada na frente do poste': [{ ...comPoste, regions: [{ ...cofre.region, secret: true }], walls: cofre.walls }, comPoste],
      'parede em zona oculta na frente do poste': [{ ...comPoste, walls: muro, concealZones: zona(caixa(930, 240, 970, 410)) }, { ...comPoste, concealZones: zona(caixa(930, 240, 970, 410)) }],
      'parede de camada escondida na frente do poste': [{ ...semAsParedes, walls: muro }, semAsParedes],
      'muro de fora entre o poste e o mapa': [{ ...comPoste, walls: [parede('muro', 1030, 50, 1030, 600)] }, {}],
    }
    for (const [caso, [com, sem]] of Object.entries(iguais)) expect(fioDaMesa(mapaVazio({ dark: true, ...com })), `${caso}, no escuro`).toEqual(fioDaMesa(mapaVazio({ dark: true, ...sem })))
    for (const luz of [comPoste, braseiro]) expect(fioDaMesa(mapaVazio({ dark: true, ...luz }))).not.toEqual(fioDaMesa(mapaVazio({ dark: true })))

    // A imagem para os jogadores.
    const imagem = (map: MapData): Partial<MapData> => ({ ...mapForImageExport(map, { grid: true, masterOnly: false }), ...Object.fromEntries(CORTADOS_PELO_PAPEL.map((lista) => [lista, undefined])) })
    const vazio = mapaVazio()
    for (const [familia, isca] of Object.entries(ISCAS)) {
      const semVazias = (map: Partial<MapData>) => Object.fromEntries(Object.entries(map).filter(([, valor]) => !Array.isArray(valor) || valor.length > 0))
      const { cidade: _cidade, ...com } = semVazias(imagem({ ...vazio, ...isca(vazio, BORDA + 125) }))
      expect(com, `${familia}, na imagem`).toEqual(semVazias(imagem(vazio)))
    }

    // O que a borda corta: só a parte de dentro vai, e não importa até onde a peça segue do lado de fora.
    const cortado = (ate: number): MapData => {
      const { region, walls } = buildRoomFromDraft('salao', ['a', 'b', 'c', 'd'], { x: 900, y: 100 }, { x: ate, y: 500 }, undefined, undefined, 'Salão')
      return mapaVazio({
        regions: [region],
        walls: [...walls.map((w, i) => (i === 3 ? { ...w, door: { open: true, locked: false, kind: 'normal' as const } } : w)), parede('muro', 700, 550, ate, 550)],
        drawings: [buildLineDrawing('risco', { x: 700, y: 40 }, { x: ate, y: 40 }, '#886644', 6)],
        lines: [{ id: 'caminho', points: [{ x: 700, y: 60 }, { x: ate, y: 60 }], closed: false, dotted: true, color: '#000000', width: 2 }],
        trilhos: [{ id: 'linha', tipo: 'carga', bitola: 1.4, pontos: [{ x: 700, y: 325 }, { x: 900, y: 325 }, { x: ate, y: 325 }] }],
      })
    }
    for (const planta of [undefined, true] as const) {
      const perto = fioDaMesa(cortado(BORDA + 200), { planta })
      expect(fioDaMesa(cortado(BORDA + 700), { planta })).toEqual(perto)
      expect(ateOnde(perto)).toBeLessThanOrEqual(BORDA + 1)
      expect(JSON.stringify(perto)).toContain('Salão')
    }

    // O trem que segue a linha para fora do mapa.
    const linha = mapaVazio({ trilhos: [{ id: 'linha', tipo: 'carga', bitola: 1.4, pontos: Array.from({ length: 40 }, (_, i) => ({ x: (i + 1) * G, y: 6 * G })) }] })
    const passeio = (casas: readonly (number | null)[]) => {
      const mesa = abrirMesa(comTrem(linha, casas[0] ?? null))
      mesa.guarda(mesa.s.broadcast(comTrem(linha, casas[0] ?? null)))
      for (const casa of casas) mesa.guarda(mesa.s.tremAndou(comTrem(linha, casa)))
      return mesa.fio
    }
    expect(passeio([37, 38, 39])).toEqual(passeio([null, null, null]))
    // Com a locomotiva já do lado de fora, só o vagão que ainda está no mapa vai.
    const saindo = JSON.stringify(passeio([30, 31, 32]))
    expect(saindo).toContain('"fechado"')
    expect(saindo).not.toContain('"diesel"')
    expect(passeio([15, 16, 17])).not.toEqual(passeio([null, null, null]))
  })

  it('a ficha de quem joga segue com ela além da borda, e volta andando, em batalha e dirigindo', () => {
    const FORA = 22.5
    const comAna = (coluna: number, extra: Partial<MapData> = {}): MapData => mapaVazio({ tokens: [ficha('ana', coluna, 6.5), ficha('bia', 10.5, 6.5)], ...extra })

    // Ela se vê onde está; a colega e a TV não a veem.
    const fora = abrirMesa(comAna(FORA))
    fora.guarda(fora.s.broadcast(comAna(FORA)))
    expect(fora.telaDe('ana').tokens.find((t) => t.id === 'ana')).toMatchObject({ x: FORA * G, y: 6.5 * G })
    expect(fora.fichasDe('bia')).toEqual(['bia'])
    expect(fora.fichasDe('tv')).toEqual(['bia'])

    // O mestre arrasta uma ficha para fora com ela olhando: some sem deixar o contorno de quem acabou de sair da visão.
    const vigia = (coluna: number): MapData => mapaVazio({ tokens: [...mapaVazio().tokens, ficha('vigia', coluna, 8.5)] })
    const olhando = abrirMesa(vigia(18.5))
    olhando.guarda(olhando.s.broadcast(vigia(18.5)))
    expect(olhando.fichasDe('ana')).toContain('vigia')
    expect(olhando.guarda(olhando.s.broadcast(vigia(FORA)))[0]).toEqual({ type: 'ficha.semMarca', tokenIds: ['vigia'] })
    expect(olhando.fichasDe('ana')).toEqual(['ana', 'bia'])

    // Ela volta: em cena livre, com o Chão barrando, com o que ficou do lado de fora no caminho e em batalha.
    const lago: MapData['aguas'] = [{ id: 'lago', tipo: 'lago', reto: true, cor: '#2f7f8f', barra: true, pontos: caixa(1020, 0, 1100, 600) }]
    const abismos: MapData['abismos'] = [{ id: 'abismo', pontos: caixa(1020, 0, 1100, 600) }]
    const barranco: MapData['barranco'] = { quadrado: G, origem: { x: 0, y: 0 }, riscos: [{ id: 'risco', lado: 1, pontos: [{ x: 1060, y: 0 }, { x: 1060, y: 600 }] }], quadrados: [], rampas: [] }
    const plataformas: MapData['plataformas'] = [{ id: 'elevador', x: 1020, y: 0, largura: 80, altura: 600, paradas: [0, 1], atual: 1, segundos: 3, aparencia: 'madeira' }]
    const CHAO: MapData['floor'] = [{ id: 'piso', shape: { kind: 'rect', cx: 700, cy: 325, w: 600, h: 400 }, op: 'add', modifiers: {} }]
    const cenas: Record<string, MapData> = {
      livre: comAna(FORA),
      'com o Chão': comAna(FORA, { offFloor: 'blocked', floor: CHAO }),
      'com o Chão e um piso do lado de fora': comAna(FORA, { offFloor: 'blocked', floor: [...CHAO, { id: 'outro', shape: { kind: 'rect', cx: 1400, cy: 325, w: 100, h: 100 }, op: 'add', modifiers: {} }] }),
      'com um muro do lado de fora': comAna(FORA, { walls: [parede('muro', 1060, 0, 1060, 600)], props: [objeto('cama', 'catre', 1030, 325)] }),
      'com um lago do lado de fora': comAna(FORA, { aguas: lago }),
      'com um abismo do lado de fora': comAna(FORA, { abismos }),
      'com um barranco do lado de fora': comAna(FORA, { barranco }),
      'com o vão de um elevador do lado de fora': comAna(FORA, { plataformas }),
    }
    for (const [nome, map] of Object.entries(cenas)) {
      for (const batalha of [false, true]) {
        const mesa = abrirMesa(map, { getBatalha: () => batalha })
        mesa.guarda(mesa.s.broadcast(map))
        const { applyMove } = mesa.pede({ type: 'token.move', reqId: 'm', tokenId: 'ana', x: 18.5 * G, y: 6.5 * G }, map)
        expect(applyMove, `${nome}, ${batalha ? 'em batalha' : 'livre'}`).toMatchObject({ tokenId: 'ana' })
        expect(applyMove?.x, `${nome}, ${batalha ? 'em batalha' : 'livre'}`).toBeLessThan(BORDA)
      }
    }

    // O clique para andar também a traz de volta, direto ou dando a volta na parede, e o mestre aceita cada trecho.
    for (const walls of [[], [parede('muro', 960, 200, 960, 450)]]) {
      let map = comAna(FORA, { walls })
      const mesa = abrirMesa(map)
      for (const id of Object.values(mesa.jogadoras)) mesa.s.revealPlan(id, map)
      mesa.guarda(mesa.s.broadcast(map))
      const { map: tela, vision, explored } = mesa.ultimaDe('ana')
      const plano = planejarCaminhada(tela, ficha('ana', FORA, 6.5), { x: 900, y: 325 }, { explored: decodeExploration(explored) ?? undefined, vision, concealed: [] })
      if (plano.tipo !== 'andar') throw new Error(`esperava andar, veio ${plano.motivo}`)
      for (const [i, { x, y }] of plano.trechos.entries()) {
        const { applyMove } = mesa.pede({ type: 'token.move', reqId: `c${i}`, tokenId: 'ana', x, y, caminhada: true }, map)
        expect(applyMove, `trecho ${i}, ${walls.length} parede`).toMatchObject({ tokenId: 'ana', x, y })
        map = { ...map, tokens: map.tokens.map((t) => (t.id === 'ana' ? { ...t, x, y } : t)) }
      }
      expect(map.tokens[0]).toMatchObject({ x: 900, y: 325 })
    }

    // No trem que passou da borda, quem vai no mesmo vagão continua se vendo. A mesa não vê ninguém lá.
    const noTrem = mapaVazio({ trilhos: [{ id: 'linha', tipo: 'carga', bitola: 1.4, pontos: Array.from({ length: 40 }, (_, i) => ({ x: (i + 1) * G, y: 6 * G })) }], trens: [{ ...TREM, pos: 36 }] })
    const vagoes = tremDoMapa(noTrem, { ...TREM, pos: 36 })?.carros ?? []
    const naLocomotiva = vagoes[0]
    const noFechado = vagoes[1]
    if (naLocomotiva === undefined || noFechado === undefined) throw new Error('esperava dois vagões')
    const viagem: MapData = {
      ...noTrem,
      tokens: [
        { ...ficha('ana', 0, 0), ...lugarNoMapa(noFechado, { frente: -0.5, lado: 0 }, G) },
        { ...ficha('bia', 0, 0), ...lugarNoMapa(noFechado, { frente: 0.5, lado: 0 }, G) },
        { ...ficha('maquinista', 0, 0), ...lugarNoMapa(naLocomotiva, { frente: 0, lado: 0 }, G) },
      ],
    }
    expect(Math.min(...viagem.tokens.map((t) => t.x))).toBeGreaterThan(BORDA)
    const passageiras = abrirMesa(viagem)
    passageiras.guarda(passageiras.s.broadcast(viagem))
    expect(passageiras.fichasDe('ana')).toEqual(['ana', 'bia'])
    expect(passageiras.fichasDe('bia')).toEqual(['ana', 'bia'])
    expect(passageiras.fichasDe('tv')).toEqual([])

    // Dirigindo: o carro vai com ela, com quem está a bordo, e entra no mapa pela mão dela, com o que há do lado de fora no caminho.
    const naRua = objetoViraVeiculo(mapaVazio({ aguas: lago, abismos, barranco, plataformas, tokens: [ficha('ana', FORA, 6.5), ficha('bia', FORA, 6.5)], props: [{ ...objeto('carro', 'carroModerno', FORA * G, 6.5 * G), width: 150, height: 75 }] }), 'carro', 'v-carro')
    const comGente: MapData = { ...naRua, tokens: naRua.tokens.map((t) => (t.id === 'v-carro' && t.veiculo !== undefined ? { ...t, veiculo: { ...t.veiculo, passageiros: ['ana', 'bia'], motorista: 'ana' } } : t)) }
    const carona = abrirMesa(comGente)
    carona.guarda(carona.s.broadcast(comGente))
    expect(carona.fichasDe('ana')).toEqual(['ana', 'bia', 'v-carro'])
    expect(carona.fichasDe('tv')).toEqual([])
    const trilha = Array.from({ length: 30 }, (_, i) => [FORA * G - i * 12, 6.5 * G, 270])
    const [x, y] = trilha.at(-1) ?? []
    expect(carona.pede({ type: 'token.move', reqId: 'v', tokenId: 'ana', x, y, trilha }, comGente).outbound[0]?.msg).toMatchObject({ type: 'token.move.accepted', x })

    // Parado de lado para a borda, ele vira no lugar e entra; para mais longe do mapa continua sem andar.
    const deLado: MapData = { ...comGente, tokens: comGente.tokens.map((t) => (t.id === 'v-carro' ? { ...t, rotation: 0 } : t)) }
    const estacionado = abrirMesa(deLado)
    estacionado.guarda(estacionado.s.broadcast(deLado))
    const telaDela = estacionado.ultimaDe('ana').map
    const carro = telaDela.tokens.find((t) => t.id === 'v-carro')
    if (carro === undefined || !temCorpo(carro)) throw new Error('esperava o carro na tela dela')
    const [estrada, virado] = [estradaDoVeiculo(telaDela, carro), { x: carro.x, y: carro.y, rotation: 330 }]
    expect(estrada({ ...virado, rotation: 0 }, virado)).toBeNull()
    expect(estrada(virado, { ...virado, x: carro.x + 5 })).toBe('outside_map')
    const virando = [0, 330, 300].map((rumo) => [FORA * G, 6.5 * G, rumo])
    expect(estacionado.pede({ type: 'token.move', reqId: 'l', tokenId: 'ana', x, y, trilha: [...virando, ...trilha] }, deLado).outbound[0]?.msg).toMatchObject({ type: 'token.move.accepted', x })

    // Pelo pino cujo par está do lado de fora, ela chega dentro do mapa.
    const chegada = arrivalSpot(comAna(5.5), { id: 'par', x: BORDA + 300, y: 325, kind: 'viagem', description: '', image: null }, 1)
    expect(chegada.x).toBeLessThanOrEqual(BORDA)

    // No escuro, a luz do lado de fora ainda clareia o que alcança dentro; a fonte não vai.
    const claro = (lights: MapData['lights'], extra: Partial<MapData> = {}) => {
      const noEscuro = comAna(12.5, { dark: true, lights, ...extra })
      const mesa = abrirMesa(noEscuro)
      mesa.guarda(mesa.s.broadcast(noEscuro))
      expect(JSON.stringify(mesa.fio)).not.toContain('poste')
      expect(ateOnde(mesa.fio)).toBeLessThanOrEqual(BORDA + 1)
      return mesa.visaoDe('ana').some((anel) => pointInRing({ x: BORDA - 25, y: 325 }, anel))
    }
    const poste: MapData['lights'] = [{ id: 'poste', x: BORDA + 60, y: 325, radius: 200, color: '#ffcc66', intensity: 1 }]
    expect(claro([])).toBe(false)
    expect(claro(poste)).toBe(true)
    // O Chão e a Sala que passam da borda não fecham nela: a luz da parte de fora entra.
    expect(claro(poste, { offFloor: 'blocked', floor: [{ id: 'piso', shape: { kind: 'rect', cx: 900, cy: 325, w: 1000, h: 400 }, op: 'add', modifiers: {} }] })).toBe(true)
    const galpao = buildRoomFromDraft('galpao', ['g1', 'g2', 'g3', 'g4'], { x: 600, y: 200 }, { x: 1200, y: 450 })
    expect(claro(poste, { regions: [galpao.region], walls: galpao.walls })).toBe(true)

    // O mapa diminui e cresce de novo: o que ficou do lado de fora ela esquece até ver outra vez.
    const cozinha = buildRoomFromDraft('cozinha', ['a', 'b', 'c', 'd'], { x: 1100, y: 200 }, { x: 1300, y: 450 }, undefined, undefined, 'Cozinha')
    const grande = (coluna: number): MapData => ({ ...setMapSize(comAna(coluna), 30, LINHAS), regions: [cozinha.region], walls: cozinha.walls.slice(0, 1) })
    const memoria = abrirMesa(grande(18.5))
    memoria.guarda(memoria.s.broadcast(grande(18.5)))
    expect(JSON.stringify(memoria.telaDe('ana'))).toContain('Cozinha')
    memoria.guarda(memoria.s.broadcast(setMapSize(grande(2.5), COLUNAS, LINHAS)))
    memoria.guarda(memoria.s.broadcast(grande(2.5)))
    expect(memoria.telaDe('ana').width).toBe(30)
    expect(JSON.stringify(memoria.telaDe('ana'))).not.toContain('Cozinha')
  })
})
