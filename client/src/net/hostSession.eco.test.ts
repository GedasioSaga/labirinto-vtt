import { describe, expect, it } from 'vitest'
import { createEmptyMap } from '../lib/mapFactory'
import { comPortaDoJogador } from './playerChanges'
import type { MapData, Prop, Region, Token, Wall } from '../types/map'
import type { EcoDoMecanismo } from '../types/mapa/eco'
import { createHostSession } from './hostSession'

/**
 * O ECO DO MECANISMO (27/12/2026): quem percebe a coisa pesada que a alavanca moveu. A Bia tem a porta na luz e recebe só o
 * vão; o Caio está atrás de uma parede e recebe só o lado e a frase; a Duda, longe, nada. E o VAZAMENTO: o que ela não sabe
 * que existe não faz som nenhum, nem com o alcance no máximo e a ficha encostada.
 */
const CODE = 'AB12CD'
const LONGE: EcoDoMecanismo = { alcance: 30 }

function parede(id: string, x1: number, y1: number, x2: number, y2: number, extra: Partial<Wall> = {}): Wall {
  return { id, x1, y1, x2, y2, blocksLight: true, blocksMove: true, door: null, ...extra }
}

const porta = (id: string, x1: number, y1: number, x2: number, y2: number, extra: Partial<Wall> = {}): Wall =>
  parede(id, x1, y1, x2, y2, { door: { open: false, locked: false, kind: 'normal' }, ...extra })

function sala(id: string, x1: number, y1: number, x2: number, y2: number, extra: Partial<Region>): Region {
  const points = [{ x: x1, y: y1 }, { x: x2, y: y1 }, { x: x2, y: y2 }, { x: x1, y: y2 }]
  return { id, points, tag: '', fillColor: '#2b2b2b', fillPattern: 'solid', data: {}, ...extra }
}

const ficha = (id: string, x: number, y: number, extra: Partial<Token> = {}): Token => ({ id, characterId: null, name: id, x, y, size: 1, image: null, ...extra })

function comporta(id: string, x: number, y: number): Prop {
  return { id, src: '', x, y, width: 50, height: 50, linkedMapPath: null, mobilia: 'comporta' }
}

const mapa = (partes: Partial<MapData>): MapData => ({ ...createEmptyMap('m', 'Muralha', 3000, 800, 50), ...partes })

/** A sala com uma jogadora por ficha, e a tela de cada uma já mandada. */
function abrir(map: MapData) {
  let n = 0
  const s = createHostSession({ code: CODE, visionRadius: 700, now: () => 0, randomId: () => `id-${(n += 1)}` })
  const nomes = new Map<string, string>()
  for (const { id } of map.tokens) {
    const entrou = s.handleMessage(id, { type: 'join', code: CODE, name: id }, map).outbound[0]?.msg
    if (entrou?.type !== 'welcome') throw new Error('esperava welcome')
    s.assignToken(entrou.playerId, id)
    nomes.set(entrou.playerId, id)
  }
  s.broadcast(map)
  /** O que cada jogadora recebeu do eco, por ficha, sem o id sorteado. */
  const ecoar = (antes: MapData, depois: Parameters<typeof s.ecoDoMecanismo>[1], eco: EcoDoMecanismo) => {
    const { outbound, viram, ouviram } = s.ecoDoMecanismo(antes, depois, eco)
    const recebido = Object.fromEntries(outbound.map(({ clientId, msg }) => [clientId, { ...msg, id: '' }]))
    return { recebido, viram: viram.map((id) => nomes.get(id)), ouviram: ouviram.map((id) => nomes.get(id)) }
  }
  return { s, ecoar }
}

const abrindo = (map: MapData, id: string): MapData => comPortaDoJogador(map, id, true)
const abrindoAComporta = (map: MapData): MapData => ({ ...map, props: map.props.map((p): Prop => ({ ...p, mobiliaVersao: 'aberta' })) })

/** Bia e Caio dos dois lados de uma parede; o portão está do lado da Bia, e a Duda fica do outro lado do mapa. */
const muralha = (): MapData =>
  mapa({
    walls: [parede('m1', 500, 0, 500, 200), porta('portao', 500, 200, 500, 250), parede('m2', 500, 250, 500, 800), parede('muro', 650, 0, 650, 800)],
    tokens: [ficha('bia', 400, 225), ficha('caio', 725, 225), ficha('duda', 2500, 225)],
  })

describe('o eco do mecanismo', () => {
  it('quem vê recebe só o vão, quem está atrás da parede só o lado e a frase, e quem está longe nada', () => {
    const antes = muralha()
    const depois = abrindo(antes, 'portao')
    const { s, ecoar } = abrir(antes)
    expect(ecoar(antes, depois, {})).toEqual({
      recebido: {
        bia: { type: 'eco.lugar', id: '', vaos: [[500, 200, 500, 250]] },
        caio: { type: 'noise', id: '', dir: 'w', oQue: 'Algo pesado se moveu' },
      },
      viram: ['bia'],
      ouviram: ['caio'],
    })
    // As escolhas do mestre: a frase dele, a força, e cada parte desligada à parte. Quem viu nunca lê "a oeste".
    expect(ecoar(antes, depois, { oQue: 'Correntes rangem', som: 0.5, poeira: 0, semLugar: true }).recebido).toEqual({
      caio: { type: 'noise', id: '', dir: 'w', oQue: 'Correntes rangem', som: 0.5 },
    })
    expect(ecoar(antes, depois, { poeira: 0, semPerto: true }).recebido).toEqual({ bia: { type: 'eco.lugar', id: '', vaos: [[500, 200, 500, 250]], poeira: 0 } })
    // Nada se moveu, nada ecoa. E na cena pausada também não.
    expect(ecoar(antes, antes, {}).recebido).toEqual({})
    const mundo = (map: MapData) => ({ open: { sceneId: 's', name: 'Muralha', map }, background: [] })
    s.broadcast(mundo(antes))
    expect(ecoar(antes, mundo(depois), {}).viram).toEqual(['bia'])
    s.setScenePaused('s', true, mundo(antes))
    expect(ecoar(antes, mundo(depois), {})).toEqual({ recebido: {}, viram: [], ouviram: [] })
  })

  /** Eva encostada na parede do corredor, com a coisa logo do outro lado. A mesma coisa, às claras, ela ouve. */
  const corredor = (partes: Partial<MapData>): MapData =>
    mapa({ tokens: [ficha('eva', 100, 225)], ...partes, walls: [parede('corredor', 200, 0, 200, 800), ...(partes.walls ?? [])] })
  const secreta = { door: { open: false, locked: false, kind: 'normal', secret: true } } satisfies Partial<Wall>
  const cripta = sala('cripta', 300, 100, 600, 400, { room: { shape: 'rect', name: 'Cripta' }, secret: true })
  const casos: [string, MapData, MapData, (map: MapData) => MapData][] = [
    ['a porta secreta', corredor({ walls: [porta('p', 300, 200, 300, 250, secreta)] }), corredor({ walls: [porta('p', 300, 200, 300, 250)] }), (m) => abrindo(m, 'p')],
    [
      'a porta dentro da sala secreta',
      corredor({ regions: [cripta], walls: [porta('p', 400, 200, 400, 250)] }),
      corredor({ regions: [{ ...cripta, secret: undefined }], walls: [porta('p', 400, 200, 400, 250)] }),
      (m) => abrindo(m, 'p'),
    ],
    [
      'a comporta na zona oculta',
      corredor({ concealZones: [{ id: 'zona', name: 'Zona', points: cripta.points, revealed: false }], props: [comporta('c', 400, 225)] }),
      corredor({ props: [comporta('c', 400, 225)] }),
      abrindoAComporta,
    ],
    ['a porta de outro andar', corredor({ walls: [porta('p', 300, 200, 300, 250, { piso: 1 })] }), corredor({ walls: [porta('p', 300, 200, 300, 250)] }), (m) => abrindo(m, 'p')],
  ]
  it.each(casos)('%s não faz som para quem não a conhece, nem com o alcance no máximo', (_nome, escondida, asClaras, mover) => {
    expect(abrir(escondida).ecoar(escondida, mover(escondida), LONGE)).toEqual({ recebido: {}, viram: [], ouviram: [] })
    expect(abrir(asClaras).ecoar(asClaras, mover(asClaras), LONGE).ouviram).toEqual(['eva'])
  })

  it('a passagem que a primeira puxada revelou segue calada na segunda, para quem ainda não a achou', () => {
    const antes = corredor({ walls: [parede('c1', 300, 0, 300, 200), porta('p', 300, 200, 300, 250, secreta), parede('c2', 300, 250, 300, 800)], tokens: [ficha('eva', 250, 225)] })
    const { s, ecoar } = abrir(antes)
    // Ela viu a parede do salão, onde a porta mora, e saiu para o corredor.
    const longe = { ...antes, tokens: [ficha('eva', 100, 225)] }
    s.broadcast(longe)
    const aberta = abrindo(longe, 'p')
    expect(ecoar(longe, aberta, LONGE).recebido).toEqual({})
    s.broadcast(aberta)
    const fechada = comPortaDoJogador(aberta, 'p', false)
    expect(ecoar(aberta, fechada, LONGE).recebido).toEqual({})
    // Achou: daí em diante ela ouve.
    s.broadcast({ ...aberta, tokens: [ficha('eva', 250, 225)] })
    s.broadcast(aberta)
    expect(ecoar(aberta, fechada, LONGE).ouviram).toEqual(['eva'])
  })

  /** A cripta de verdade, com a passagem, uma porta e uma comporta lá dentro. Eva anda pelo salão, do lado de fora dela. */
  const comCripta = (frente: Wall[], passagem: Wall): MapData =>
    corredor({ regions: [cripta], walls: [...frente, passagem, porta('q', 500, 200, 500, 250)], props: [comporta('c', 400, 225)], tokens: [ficha('eva', 250, 225)] })
  const eva = (map: MapData, x: number): MapData => ({ ...map, tokens: [ficha('eva', x, 225)] })
  const tudoAberto = (map: MapData): MapData => abrindoAComporta(abrindo(abrindo(map, 'p'), 'q'))
  const soLaDentroFecha = (aberta: MapData): MapData => comPortaDoJogador({ ...aberta, props: [comporta('c', 400, 225)] }, 'q', false)

  it('a sala que a passagem liga segue calada junto com ela, com tudo o que tem dentro, até ela achar', () => {
    const antes = comCripta([parede('c1', 300, 0, 300, 200), parede('c2', 300, 250, 300, 800)], porta('p', 300, 200, 300, 250, secreta))
    const { s, ecoar } = abrir(antes)
    const longe = eva(antes, 100)
    s.broadcast(longe)
    const aberta = tudoAberto(longe)
    expect(ecoar(longe, aberta, LONGE).recebido).toEqual({})
    s.broadcast(aberta)
    const segundas = [comPortaDoJogador(soLaDentroFecha(aberta), 'p', false), soLaDentroFecha(aberta)]
    for (const depois of segundas) expect(ecoar(aberta, depois, LONGE)).toEqual({ recebido: {}, viram: [], ouviram: [] })
    // Achou a passagem aberta: daí em diante ela ouve o que se mexe lá dentro.
    s.broadcast(eva(aberta, 250))
    s.broadcast(aberta)
    for (const depois of segundas) expect(ecoar(aberta, depois, LONGE).ouviram).toEqual(['eva'])
  })

  it('a luz que entra na sala que ela não achou não mostra o que se mexe lá dentro', () => {
    // A luz entra por uma fresta na frente, e a passagem fica ao lado, fora do facho dela.
    const frente = [parede('c1', 300, 0, 300, 200), parede('fresta', 300, 200, 300, 250, { blocksLight: false }), parede('c2', 300, 250, 300, 800)]
    const antes = comCripta(frente, porta('p', 325, 400, 375, 400, secreta))
    const { s, ecoar } = abrir(antes)
    const aberta = tudoAberto(antes)
    expect(ecoar(antes, aberta, LONGE).recebido).toEqual({})
    s.broadcast(aberta)
    expect(ecoar(aberta, soLaDentroFecha(aberta), LONGE)).toEqual({ recebido: {}, viram: [], ouviram: [] })
    const asClaras = { ...antes, regions: [] }
    expect(abrir(asClaras).ecoar(asClaras, abrindoAComporta(asClaras), LONGE).viram).toEqual(['eva'])
  })
})
