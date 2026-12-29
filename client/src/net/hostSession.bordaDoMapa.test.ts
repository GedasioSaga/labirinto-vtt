/**
 * O MAPA ACABA NA BORDA (29/12/2026, `regras/bordaDoMapa.ts`): duas mesas iguais, uma com peças do lado de fora e a outra sem nada
 * ali, mandam as mesmas mensagens a cada jogadora e à TV. A ficha de quem joga continua com ela onde estiver, e ela volta andando.
 */
import { describe, expect, it } from 'vitest'
import { documentoNovo } from '../documentos/biblioteca'
import { buildLineDrawing, buildRoomFromDraft } from '../lib/drawingFactory'
import { decodeExploration } from '../lib/exploration'
import { pointInRing } from '../lib/floorContour'
import { createEmptyMap, setMapSize } from '../lib/mapFactory'
import { mapForImageExport } from '../lib/mapImageExport'
import { arrivalSpot } from '../lib/pinTravel'
import { MINIGAME_BOLHA_PADRAO } from '../minigames/bolha/tipos'
import { ESCOLHAS_PADRAO } from '../regras/cidade/gestos'
import { posicionar } from '../regras/ferrovia/composicao'
import { comAParteAVista, type TremNaCena } from '../regras/ferrovia/naCena'
import { percursoDoTrem } from '../regras/ferrovia/percurso'
import { bytesDe, gravarBits, porBit } from '../regras/gas'
import { objetoViraVeiculo } from '../regras/veiculo/conversao'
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
  'chão, textura, neblina, penhasco e abismo': (_, x) => ({
    floor: [{ id: 'piso', shape: { kind: 'rect', cx: x, cy: 325, w: 160, h: 120 }, op: 'add', fillColor: '#222222', modifiers: {} }],
    texturas: [{ id: 'terra', tipo: 'pincel', textura: 'terra', forca: 1, raio: 20, pontos: [{ x: x - 60, y: 325 }, { x: x + 60, y: 325 }] }],
    neblinaPintada: [{ id: 'neblina', tipo: 'pincel', forca: 1, raio: 20, pontos: [{ x: x - 60, y: 325 }, { x: x + 60, y: 325 }] }],
    penhascos: [{ id: 'penhasco', modo: 'riscar', raio: 20, pontos: [{ x: x - 60, y: 325 }, { x: x + 60, y: 325 }] }],
    abismos: [{ id: 'abismo', pontos: caixa(x - 50, 300, x + 50, 350) }],
  }),
}
/** Na imagem estes saem cortados pelo papel, que tem o tamanho do mapa: o que passa dele não é pintado. */
const CORTADOS_PELO_PAPEL = ['aguas', 'pocas', 'gas', 'trilhos', 'neblinaPintada', 'penhascos', 'abismos', 'texturas'] as const

interface Jeito {
  mapa: (m: MapData) => MapData
  planta?: true
}
const noPrimeiroAndar = <T extends object>(lista: readonly T[] | undefined): (T & { piso: number })[] | undefined => lista?.map((peca) => ({ ...peca, piso: 1 }))
const PASSARELA: MapData['floor'][number] = { id: 'passarela', shape: { kind: 'rect', cx: 825, cy: 325, w: 200, h: 200 }, op: 'add', modifiers: {}, piso: 1 }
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
  const telaDe = (quem: string): MapData => {
    const tela = fio.flatMap(({ para, msg }) => (para === quem && msg.type === 'snapshot' ? [msg] : [])).at(-1)
    if (tela === undefined) throw new Error(`esperava a tela de ${quem}`)
    return tela.map
  }
  const visaoDe = (quem: string): RegionPoint[][] => fio.flatMap(({ para, msg }) => (para === quem && msg.type === 'snapshot' ? [msg.vision] : [])).at(-1) ?? []
  const pede = (msg: Record<string, unknown>, mundo: MapData | HostWorld): HostResult => {
    const r = s.handleMessage('ana', msg, mundo)
    guarda(r)
    return r
  }
  return { s, fio, guarda, jogadoras, telaDe, visaoDe, pede, fichasDe: (quem: string): string[] => telaDe(quem).tokens.map((t) => t.id).sort() }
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
      for (const [familia, isca] of Object.entries(ISCAS)) {
        const com = fioDaMesa(mapa({ ...vazio, ...isca(vazio, BORDA + 125) }), { planta })
        com.forEach((o, i) => expect(o, `${familia}, ${jeito}: mensagem ${i}`).toEqual(sem[i]))
        expect(com.length, `${familia}, ${jeito}`).toBe(sem.length)
        // A mesma peça do lado de dentro muda o que sai: a igualdade de cima enxerga cada família.
        if (jeito === 'na névoa') expect(fioDaMesa(mapa({ ...vazio, ...isca(vazio, BORDA - 125) })), `${familia} do lado de dentro`).not.toEqual(sem)
      }
    }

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
    const CHAO: MapData['floor'] = [{ id: 'piso', shape: { kind: 'rect', cx: 700, cy: 325, w: 600, h: 400 }, op: 'add', modifiers: {} }]
    const cenas: Record<string, MapData> = {
      livre: comAna(FORA),
      'com o Chão': comAna(FORA, { offFloor: 'blocked', floor: CHAO }),
      'com o Chão e um piso do lado de fora': comAna(FORA, { offFloor: 'blocked', floor: [...CHAO, { id: 'outro', shape: { kind: 'rect', cx: 1400, cy: 325, w: 100, h: 100 }, op: 'add', modifiers: {} }] }),
      'com um muro do lado de fora': comAna(FORA, { walls: [parede('muro', 1060, 0, 1060, 600)], props: [objeto('cama', 'catre', 1030, 325)] }),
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

    // Dirigindo: o carro vai com ela, com quem está a bordo, e entra no mapa pela mão dela.
    const naRua = objetoViraVeiculo(mapaVazio({ tokens: [ficha('ana', FORA, 6.5), ficha('bia', FORA, 6.5)], props: [{ ...objeto('carro', 'carroModerno', FORA * G, 6.5 * G), width: 150, height: 75 }] }), 'carro', 'v-carro')
    const comGente: MapData = { ...naRua, tokens: naRua.tokens.map((t) => (t.id === 'v-carro' && t.veiculo !== undefined ? { ...t, veiculo: { ...t.veiculo, passageiros: ['ana', 'bia'], motorista: 'ana' } } : t)) }
    const carona = abrirMesa(comGente)
    carona.guarda(carona.s.broadcast(comGente))
    expect(carona.fichasDe('ana')).toEqual(['ana', 'bia', 'v-carro'])
    expect(carona.fichasDe('tv')).toEqual([])
    const trilha = Array.from({ length: 30 }, (_, i) => [FORA * G - i * 12, 6.5 * G, 270])
    const [x, y] = trilha.at(-1) ?? []
    expect(carona.pede({ type: 'token.move', reqId: 'v', tokenId: 'ana', x, y, trilha }, comGente).outbound[0]?.msg).toMatchObject({ type: 'token.move.accepted', x })

    // Pelo pino cujo par está do lado de fora, ela chega dentro do mapa.
    const chegada = arrivalSpot(comAna(5.5), { id: 'par', x: BORDA + 300, y: 325, kind: 'viagem', description: '', image: null }, 1)
    expect(chegada.x).toBeLessThanOrEqual(BORDA)

    // No escuro, a luz do lado de fora ainda clareia o que alcança dentro; a fonte não vai.
    const noEscuro = (lights: MapData['lights']): MapData => comAna(12.5, { dark: true, lights })
    const claro = (lights: MapData['lights']) => {
      const mesa = abrirMesa(noEscuro(lights))
      mesa.guarda(mesa.s.broadcast(noEscuro(lights)))
      expect(JSON.stringify(mesa.fio)).not.toContain('poste')
      expect(ateOnde(mesa.fio)).toBeLessThanOrEqual(BORDA + 1)
      return mesa.visaoDe('ana').some((anel) => pointInRing({ x: BORDA - 25, y: 325 }, anel))
    }
    expect(claro([])).toBe(false)
    expect(claro([{ id: 'poste', x: BORDA + 60, y: 325, radius: 200, color: '#ffcc66', intensity: 1 }])).toBe(true)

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
