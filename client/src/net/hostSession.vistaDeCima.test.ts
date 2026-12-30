/**
 * A VISTA DE CIMA SEGUE A MESMA CONTA DO CHÃO DE CADA PISO (29/12/2026): tudo o que vai do piso de baixo a quem está em cima, uma
 * família por linha. A que o chão dela cobre por inteiro não muda nada na tela; a que aparece pela beirada ou por um buraco vai; e
 * do que ela viu fica a planta, sem fichas, luzes nem móveis. Família nova que vai na rede com lugar no mapa ganha uma linha aqui.
 */
import { describe, expect, it } from 'vitest'
import { documentoNovo } from '../documentos/biblioteca'
import { strokeCells } from '../lib/concealBrush'
import { buildLineDrawing, buildRoomFromDraft } from '../lib/drawingFactory'
import { createEmptyMap } from '../lib/mapFactory'
import { APARENCIA_PADRAO } from '../regras/caverna/aparencia'
import { cavar } from '../regras/caverna/gestos'
import { cenaDaCaverna, comOGesto } from '../regras/caverna/noMapa'
import { gravarQuintal } from '../regras/cidade/blocoDoQuintal'
import { ESCOLHAS_PADRAO } from '../regras/cidade/gestos'
import { TORRE, TRECHO } from '../regras/cidade/modelos'
import { bytesDe, gravarBits, porBit } from '../regras/gas'
import { celula, gravarMancha } from '../regras/relevo/celulas'
import { CARA_PADRAO } from '../regras/relevo/medidas'
import type { FloorPiece, MapData, Periodo, Prop, RegionPoint, RoomMeta, Token, Wall } from '../types/map'
import { createHostSession, type HostResult } from './hostSession'
import type { HostMessage } from './protocol'

const G = 40
const LADO = 30
const CODIGO = 'CIMA01'
const RAIO = 320
/** O chão do 1º piso vai até `BEIRADA`; ela fica logo atrás dela. */
const BEIRADA = 700
const NA_BEIRA = 660
/** Dali não se vê a beirada de baixo. */
const LONGE = 200
/** O meio das iscas, que nunca passam de 90 px dele: embaixo do chão dela, ou à vista do outro lado da beirada. */
const COBERTA = { x: 600, y: 450 }
const A_VISTA = { x: 600, y: 800 }
const CARTA = { ...documentoNovo(0, 'doc_carta'), titulo: 'Carta do porão' }

type Isca = (m: MapData, x: number, y: number) => Partial<MapData>
type Longe = 'vai' | 'some'

const caixa = (x: number, y: number, meiaLargura: number, meiaAltura: number): RegionPoint[] => [
  { x: x - meiaLargura, y: y - meiaAltura }, { x: x + meiaLargura, y: y - meiaAltura }, { x: x + meiaLargura, y: y + meiaAltura }, { x: x - meiaLargura, y: y + meiaAltura },
]
const chao = (id: string, x0: number, y0: number, x1: number, y1: number, extra: Partial<FloorPiece> = {}): FloorPiece => ({
  id, shape: { kind: 'rect', cx: (x0 + x1) / 2, cy: (y0 + y1) / 2, w: x1 - x0, h: y1 - y0 }, op: 'add', modifiers: {}, ...extra,
})
const ficha = (id: string, x: number, y: number, extra: Partial<Token> = {}): Token => ({ id, characterId: null, name: id, x, y, size: 1, image: null, ...extra })
const parede = (id: string, x1: number, y1: number, x2: number, y2: number, door: Wall['door'] = null): Wall => ({ id, x1, y1, x2, y2, blocksLight: true, blocksMove: true, door })
const objeto = (id: string, mobilia: Prop['mobilia'], x: number, y: number): Prop => ({ id, src: '', x, y, width: 50, height: 50, linkedMapPath: null, mobilia })
const risco = (x: number, y: number): RegionPoint[] => [{ x: x - 60, y }, { x, y }, { x: x + 60, y }]
function sala(m: MapData, x: number, y: number, room: Partial<RoomMeta>): Partial<MapData> {
  const { region, walls } = buildRoomFromDraft('sala', ['s1', 's2', 's3', 's4'], { x: x - 80, y: y - 60 }, { x: x + 80, y: y + 60 }, undefined, undefined, 'Oficina')
  return { regions: [...m.regions, { ...region, room: { shape: 'rect', name: 'Oficina', ...room } }], walls: [...m.walls, ...walls] }
}
function gas(x: number, y: number): MapData['gas'] {
  const bits = new Uint8Array(bytesDe(LADO * LADO))
  for (const coluna of [Math.floor(x / G) - 1, Math.floor(x / G)]) porBit(bits, Math.floor(y / G) * LADO + coluna, true)
  return { casa: G, colunas: LADO, linhas: LADO, gases: [{ id: 'gas', cor: '#8fa27a', casas: [{ piso: 0, bits: gravarBits(bits) }] }] }
}
/** Um degrau de 2 x 2 quadrados em volta do ponto. */
function degrau(x: number, y: number): MapData['alturas'] {
  const [i, j] = [Math.round((x / G) * 2) - 2, Math.round((y / G) * 2) - 2]
  const celulas = gravarMancha(Array.from({ length: 16 }, (_, k) => celula(i + (k % 4), j + Math.floor(k / 4))))
  return celulas === null ? [] : [{ grade: G, proximo: 2, formas: [{ id: '1', tipo: 'pincel', sobe: 2, celulas }], cara: CARA_PADRAO }]
}
const BAIRRO = { id: 1, nome: 'Bairro dos ourives', contorno: [[0, 0], [LADO, 0], [LADO, LADO], [0, LADO]] as [number, number][], semente: 77, escolhas: ESCOLHAS_PADRAO, paleta: 'barro' as const, vazios: [], ruasDele: [] }
const SEM_CASAS: MapData['cidade'] = { grade: G, proximo: 90, quintal: [], casas: [], bairros: [BAIRRO] }

/** `base`: o que a mesa já tem antes da isca. `longe`: se ela continua na tela de quem a viu e se afastou. */
interface Familia {
  isca: Isca
  longe: Longe
  base?: Partial<MapData>
  /** O bilhete não tem piso: ele está também no chão dela, e só a vista de baixo se compara. */
  emTodoPiso?: true
}
const lembrada = (isca: Isca, base?: Partial<MapData>): Familia => ({ isca, longe: 'vai', base })
const noDeBaixo = (isca: Isca, base: Partial<MapData>): Familia => ({ isca, longe: 'vai', base, emTodoPiso: true })
const some = (isca: Isca, base?: Partial<MapData>): Familia => ({ isca, longe: 'some', base })

const FAMILIAS: Readonly<Record<string, Familia>> = {
  chão: lembrada((m, x, y) => ({ floor: [...m.floor, chao('estrado', x - 60, y - 40, x + 60, y + 40, { fillColor: '#5a4632' })] })),
  'buraco de chão': lembrada((m, x, y) => ({ floor: [...m.floor, chao('poco', x - 60, y - 40, x + 60, y + 40, { op: 'subtract' })] }), { offFloor: 'blocked' }),
  água: lembrada((_, x, y) => ({ aguas: [{ id: 'lago', tipo: 'lago', reto: true, cor: '#2f7f8f', pontos: caixa(x, y, 80, 50) }] })),
  rio: lembrada((_, x, y) => ({ aguas: [{ id: 'rio', tipo: 'rio', cor: '#2f7f8f', largura: 0.6, pontos: risco(x, y) }] })),
  textura: lembrada((_, x, y) => ({ texturas: [{ id: 'terra', tipo: 'pincel', textura: 'terra', forca: 1, raio: 20, pontos: risco(x, y) }] })),
  neblina: lembrada((_, x, y) => ({ neblinaPintada: [{ id: 'neblina', tipo: 'pincel', forca: 1, raio: 20, pontos: risco(x, y) }] })),
  'ambiente pintado': lembrada((_, x, y) => ({ ambientePintado: [{ id: 'neve', tipo: 'pincel', forca: 1, raio: 20, pontos: risco(x, y), efeito: 'neve' }] })),
  penhasco: lembrada((_, x, y) => ({ penhascos: [{ id: 'penhasco', modo: 'riscar', raio: 20, pontos: risco(x, y) }] })),
  barranco: lembrada((_, x, y) => ({ barranco: { quadrado: G, origem: { x: 0, y: 0 }, riscos: [{ id: 'risco', lado: 1, pontos: risco(x, y) }], quadrados: [], rampas: [] } })),
  abismo: lembrada((_, x, y) => ({ abismos: [{ id: 'abismo', pontos: caixa(x, y, 50, 40) }] })),
  parede: lembrada((m, x, y) => ({ walls: [...m.walls, parede('muro', x - 60, y, x + 60, y)] })),
  porta: lembrada((m, x, y) => ({ walls: [...m.walls, parede('porta', x - 20, y, x + 20, y, { open: false, locked: true, kind: 'normal' })] })),
  móvel: lembrada((m, x, y) => ({ props: [...m.props, objeto('cama', 'catre', x, y)] })),
  pino: lembrada((m, x, y) => ({ pins: [...m.pins, { id: 'pino', x, y, kind: 'exclamacao', description: 'Alçapão', image: null }] })),
  luz: some((m, x, y) => ({ lights: [...m.lights, { id: 'lampiao', x, y, radius: 60, color: '#ffcc66', intensity: 1 }] })),
  'luz que se vê de longe': lembrada((m, x, y) => ({ lights: [...m.lights, { id: 'farol', x, y, radius: 60, color: '#ffcc66', intensity: 1, vistaDeLonge: true }] })),
  'móvel que ilumina': lembrada((m, x, y) => ({ props: [...m.props, objeto('fogo', 'fogueira', x, y)] })),
  desenho: lembrada((m, x, y) => ({ drawings: [...m.drawings, buildLineDrawing('risco', { x: x - 60, y }, { x: x + 60, y }, '#886644', 6)] })),
  linha: lembrada((_, x, y) => ({ lines: [{ id: 'caminho', points: risco(x, y), closed: false, dotted: true, color: '#000000', width: 2 }] })),
  marcador: lembrada((_, x, y) => ({ markers: [{ id: 'marcador', cx: x, cy: y, w: 40, h: 40, rotation: 0, color: '#000000' }] })),
  bilhete: noDeBaixo((_, x, y) => ({ marcas: [{ id: 'bilhete', tipo: 'bilhete', x, y, texto: 'Por aqui', autor: 'Bia', em: 0 }] }), { marcas: [] }),
  escada: lembrada((_, x, y) => ({ stairs: [{ id: 'escada', shape: 'straight', direction: 'down', segments: [{ x1: x - 40, y1: y, x2: x + 40, y2: y }], stepWidth: 40 }] })),
  carimbo: lembrada((_, x, y) => ({ carimbos: [{ id: 'fogo', tipo: 'fogueira', x, y, tamanho: 60, giro: 0 }] })),
  'casa da cidade': lembrada((_, x, y) => ({ cidade: { ...SEM_CASAS, grade: G, proximo: 90, quintal: [], bairros: [BAIRRO], casas: [[1, x / G, y / G, 0, 0, 0, 1, 1, 0]] } }), { cidade: SEM_CASAS }),
  'quintal da cidade': lembrada((_, x, y) => ({
    cidade: { grade: G, proximo: 90, casas: [], bairros: [BAIRRO], quintal: gravarQuintal([{ tipo: 'roca', x: x / G, y: y / G, giro: 0, frente: 2, fundo: 1, planta: 1, metade: 1 }]) },
  }), { cidade: SEM_CASAS }),
  'muralha da cidade': lembrada((_, x, y) => ({
    cidade: {
      grade: G, proximo: 90, casas: [], quintal: [], bairros: [BAIRRO],
      muralhas: [{ id: 2, p: [[x / G - 1, y / G], [x / G + 1, y / G]], fechada: false, largura: 0.6, cadaTorre: 8, quina: 40, pecas: [[TRECHO, x / G, y / G, 0, 2, 0.6], [TORRE, x / G + 1, y / G, 0, 1.2, 1.2]], portoes: [] }],
    },
  }), { cidade: SEM_CASAS }),
  caverna: lembrada((m, x, y) => {
    const { cavernas } = comOGesto(m, 0, cavar(cenaDaCaverna(m, 0, { casca: 1, irregular: 0 }), [[x / G, y / G]], 1.5), { grao: 3, aparencia: APARENCIA_PADRAO })
    return { cavernas }
  }),
  relevo: lembrada((_, x, y) => ({ alturas: degrau(x, y) })),
  gás: lembrada((_, x, y) => ({ gas: gas(x, y) })),
  poça: lembrada((_, x, y) => ({ pocas: [{ id: 'poca', x, y, raio: 1, liquido: 'sangue' }] })),
  plataforma: lembrada((_, x, y) => ({ plataformas: [{ id: 'elevador', x: x - 40, y: y - 40, largura: 80, altura: 80, paradas: [0, 2], atual: 0, segundos: 3, aparencia: 'madeira' }] })),
  trilho: lembrada((_, x, y) => ({ trilhos: [{ id: 'linha', tipo: 'carga', bitola: 1.4, pontos: risco(x, y) }] })),
  estação: lembrada((_, x, y) => ({
    trilhos: [{ id: 'linha', tipo: 'metro', bitola: 1.1, pontos: Array.from({ length: 5 }, (_u, i) => ({ x: x + (i - 2) * 30, y })) }],
    estacoes: [{ id: 'parada', nome: 'Parada do porto', trilho: 'linha', pos: 2, lado: 1, esperaS: 4, plataforma: 2 }],
  })),
  ficha: some((m, x, y) => ({ tokens: [...m.tokens, ficha('vigia', x, y)] })),
  'sala com nome': lembrada((m, x, y) => sala(m, x, y, {})),
  'sala escura': lembrada((m, x, y) => sala(m, x, y, { dark: true })),
  'prédio de telhado': lembrada((m, x, y) => sala(m, x, y, { roof: true })),
  'trecho pintado de uma zona': lembrada((m, x, y) => ({
    ...sala(m, x, y, {}),
    lines: [{ id: 'caminho', points: risco(x, y), closed: false, dotted: true, color: '#000000', width: 2 }],
    drawings: [...m.drawings, buildLineDrawing('risco', { x: x - 60, y }, { x: x + 60, y }, '#886644', 6)],
    concealZones: [{ id: 'zona', name: 'Zona', revealed: false, points: caixa(x, y, 90, 70), unveiledCells: strokeCells(risco(x, y), 100) }],
  })),
}

/** `dela`: a altura dela no mapa. `furo`: um buraco no chão do 1º piso, em volta da isca coberta. */
function cena(dela: number, { furo = false, extra = {} }: { furo?: boolean; extra?: Partial<MapData> } = {}): MapData {
  const vazia = createEmptyMap('patio', 'Pátio', LADO, LADO, G)
  return {
    ...vazia,
    offFloor: 'free',
    floor: [chao('praca', 0, 0, LADO * G, LADO * G), chao('laje', 0, 100, LADO * G, BEIRADA, { piso: 1 }), ...(furo ? [chao('furo', 470, 320, 730, 580, { piso: 1, op: 'subtract' })] : [])],
    tokens: [ficha('ana', COBERTA.x, dela, { piso: 1 })],
    ...extra,
  }
}
const comIsca = (m: MapData, { isca }: Familia, { x, y }: RegionPoint): MapData => ({ ...m, ...isca(m, x, y) })

function mesa(inicio: MapData, periodo: Periodo) {
  let n = 0
  const s = createHostSession({ code: CODIGO, visionRadius: RAIO, now: () => 0, randomId: () => `id-${(n += 1)}`, getPeriodo: () => periodo, documentosDaBiblioteca: () => [CARTA] })
  const entrou = s.handleMessage('ana', { type: 'join', code: CODIGO, name: 'Ana' }, inicio).outbound[0]?.msg
  if (entrou?.type !== 'welcome') throw new Error('esperava welcome')
  s.assignToken(entrou.playerId, 'ana')
  return (map: MapData): HostMessage[] => (s.broadcast(map) satisfies HostResult).outbound.map((o) => o.msg)
}
/** O que ela recebe parada num lugar: as mensagens inteiras, e não só a vista de baixo. */
const fio = (m: MapData, periodo: Periodo = 'dia'): HostMessage[] => mesa(m, periodo)(m)

/** O escuro é onde a luz de baixo aparece: um poste do outro lado da beirada deixa algo à vista. */
const POSTE: MapData['lights'] = [{ id: 'poste', x: 600, y: 760, radius: 150, color: '#ffcc66', intensity: 1 }]
const HORAS: Readonly<Record<string, { extra: Partial<MapData>; periodo: Periodo }>> = {
  'de dia': { extra: {}, periodo: 'dia' },
  'à noite': { extra: { externa: true, lights: POSTE }, periodo: 'noite' },
  'na cena escura': { extra: { dark: true, lights: POSTE }, periodo: 'dia' },
}
/** O que mudaria a vista sem aparecer nela: o claro que passa da beirada, o papel e a sala em que ela não está, um andar abaixo. */
const SO_COBERTAS: Readonly<Record<string, Familia>> = {
  'claro grande': some((m, x, y) => ({ lights: [...m.lights, { id: 'holofote', x, y, radius: 420, color: '#ffcc66', intensity: 1 }] })),
  'farol que se vê de longe': some((m) => ({ lights: [...m.lights, { id: 'farol', x: 600, y: 690, radius: 200, color: '#ffcc66', intensity: 1, vistaDeLonge: true }] })),
  'farolete virado para fora': some((m) => ({ lights: [...m.lights, { id: 'farolete', x: 600, y: 697, radius: 200, color: '#ffcc66', intensity: 1, forma: { cone: 60, direcao: 180 } }] })),
  'fogueira encostada na beirada': some((m) => ({ props: [...m.props, objeto('fogo', 'fogueira', 600, 665)] })),
  'carimbo de fogo encostado na beirada': some(() => ({ carimbos: [{ id: 'brasa', tipo: 'fenda-em-brasa', x: 600, y: 665, tamanho: 60, giro: 0 }] })),
  papel: some((_, x, y) => ({ documentos: [{ id: 'papel', docId: CARTA.id, lugar: { tipo: 'ponto', x, y }, depois: 'fica' }] })),
  'sala com visão própria embaixo dela': some((m) => sala(m, 600, 620, { raioDeVisao: 2 * G })),
  'sala com fumaça embaixo dela': some((m) => ({ ...sala(m, 600, 620, {}), hazards: [{ id: 'h', kind: 'fumaca', roomIds: ['sala'] }] }), { props: [objeto('acampamento', 'fogueira', 600, 900)] }),
}

describe('hostSession: a vista de cima segue a mesma conta do chão de cada piso', () => {
  it.each(Object.entries({ ...FAMILIAS, ...SO_COBERTAS }))('%s: o que o chão dela cobre não muda a tela, de dia, à noite e no escuro', (_, familia) => {
    for (const [hora, { extra, periodo }] of Object.entries(HORAS)) {
      const vazia = cena(NA_BEIRA, { extra: { ...familia.base, ...extra } })
      const [com, sem] = [comIsca(vazia, familia, COBERTA), vazia].map((m) => fio(m, periodo).map((msg) => (familia.emTodoPiso === true && msg.type === 'snapshot' ? msg.alto : msg)))
      expect(com, hora).toEqual(sem)
    }
  })

  it.each(Object.entries(FAMILIAS))('%s: pela beirada e pelo buraco vai; de longe, só o que é planta', (_, familia) => {
    const extra = familia.base
    for (const [lugar, vazia] of [[A_VISTA, cena(NA_BEIRA, { extra })], [COBERTA, cena(NA_BEIRA, { extra, furo: true })]] as const) expect(fio(comIsca(vazia, familia, lugar))).not.toEqual(fio(vazia))

    const passeio = (isca: boolean): HostMessage[] => {
      const em = (dela: number): MapData => (isca ? comIsca(cena(dela, { extra }), familia, A_VISTA) : cena(dela, { extra }))
      const anda = mesa(em(NA_BEIRA), 'dia')
      anda(em(NA_BEIRA))
      return anda(em(LONGE))
    }
    if (familia.longe === 'some') expect(passeio(true)).toEqual(passeio(false))
    else expect(passeio(true)).not.toEqual(passeio(false))
  })
})
