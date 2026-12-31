import { describe, expect, it } from 'vitest'
import { createEmptyMap } from '../lib/mapFactory'
import type { MapData, Prop, Region, Token, Wall } from '../types/map'
import type { AtmosferaPorHora } from '../types/mapa/atmosfera'
import { createHostSession } from './hostSession'
import type { RaioNaCena } from './sessao/raiosNaSessao'

/**
 * A ATMOSFERA NA SALA (31/12/2026): a jogadora recebe só os números que a tela desenha, e o lugar do raio só chega a quem o está vendo. Cada linha
 * da tabela é um jeito de esconder o ponto: quem não o vê recebe EXATAMENTE a mesma coisa que receberia se não houvesse nada ali.
 */
const CODE = 'AB12CD'
const G = 50

const parede = (id: string, x1: number, y1: number, x2: number, y2: number, extra: Partial<Wall> = {}): Wall => ({ id, x1, y1, x2, y2, blocksLight: true, blocksMove: true, door: null, ...extra })
const ficha = (id: string, x: number, y: number, extra: Partial<Token> = {}): Token => ({ id, characterId: null, name: id, x, y, size: 1, image: null, ...extra })
const torre = (extra: Partial<Prop> = {}): Prop => ({ id: 'torre', src: '', x: 625, y: 225, width: 50, height: 50, linkedMapPath: null, mobilia: 'torreDeVigia', ...extra })
const retangulo = (x1: number, y1: number, x2: number, y2: number) => [{ x: x1, y: y1 }, { x: x2, y: y1 }, { x: x2, y: y2 }, { x: x1, y: y2 }]
const sala = (id: string, extra: Partial<Region>): Region => ({ id, points: retangulo(550, 150, 700, 300), tag: '', fillColor: '#2b2b2b', fillPattern: 'solid', data: {}, ...extra })
const mapa = (partes: Partial<MapData> = {}): MapData => ({ ...createEmptyMap('m', 'Campo', 3000, 800, G), externa: true, tokens: [ficha('bia', 400, 225), ficha('duda', 2700, 225)], ...partes })

const NOME_SECRETO = 'tempestadeRoxa'
const DA_CENA: AtmosferaPorHora = {
  sempre: { pronta: NOME_SECRETO, ajustes: { chuva: 0.3 }, onde: 'mestre', jogo: { raioFere: { dano: 37, casas: 3 } } },
  noite: { pronta: 'nevasca', ajustes: { neve: 0.123 } },
}

function abrir(map: MapData, doGrupo?: () => AtmosferaPorHora | undefined) {
  let n = 0
  const s = createHostSession({ code: CODE, visionRadius: 700, now: () => 0, randomId: () => `id-${(n += 1)}`, tableKey: 'chave', getAtmosferaDoGrupo: doGrupo })
  for (const { id } of map.tokens) {
    const entrou = s.handleMessage(id, { type: 'join', code: CODE, name: id }, map).outbound[0]?.msg
    if (entrou?.type !== 'welcome') throw new Error('esperava welcome')
    s.assignToken(entrou.playerId, id)
  }
  s.setTableScene(map.id)
  s.handleMessage('tv', { type: 'join', code: CODE, name: 'Mesa', role: 'table', tableKey: 'chave' }, map)
  const telas = (agora: MapData) => new Map(s.broadcast(agora).outbound.flatMap(({ clientId, msg }) => (msg.type === 'snapshot' ? [[clientId, msg] as const] : [])))
  const primeira = telas(map)
  const cair = (agora: MapData, raio: Partial<RaioNaCena> = {}) =>
    Object.fromEntries(s.cairRaio(agora.id, { ponto: { x: 625, y: 225 }, piso: 0, forca: 1, atraso: 0.3, ...raio }, agora).outbound.map(({ clientId, msg }) => [clientId, msg]))
  return { s, primeira, telas, cair }
}

describe('a atmosfera na sala', () => {
  it('a tela dela leva só os números, a do grupo chega sem o mapa mudar, e o que muda no jogo encurta a visão', () => {
    const { primeira } = abrir(mapa({ atmosfera: DA_CENA }))
    for (const quem of ['bia', 'tv']) {
      const tela = primeira.get(quem)
      const texto = JSON.stringify(tela)
      expect(tela?.map.atmosferaNaTela?.n, quem).toMatchObject({ chuva: 0.3, raiosPorMinuto: 7 })
      for (const segredo of [NOME_SECRETO, 'nevasca', '0.123', '"dano"', 'raioFere', '"onde"', '"atmosfera"']) expect(texto, `${quem}: ${segredo}`).not.toContain(segredo)
    }

    let doGrupo: AtmosferaPorHora | undefined
    const semNada = mapa()
    const sala = abrir(semNada, () => doGrupo)
    expect(sala.primeira.get('bia')?.map).not.toHaveProperty('atmosferaNaTela')
    const alcance = (tela: ReturnType<typeof sala.telas>) => Math.max(...(tela.get('bia')?.vision ?? []).flat().map((p) => p.x)) - 400
    const inteiro = alcance(sala.primeira)
    doGrupo = { sempre: { pronta: 'nevasca', jogo: { visao: 0.4 } } }
    const comNeve = sala.telas(semNada)
    expect(comNeve.get('bia')?.map.atmosferaNaTela?.n.neve).toBeGreaterThan(0.9)
    expect(alcance(comNeve) / inteiro).toBeCloseTo(0.4, 1)
  })

  const zona = { id: 'zona', name: 'Zona', points: retangulo(550, 150, 700, 300), revealed: false }
  const muro = [parede('m', 500, 0, 500, 800)]
  const semLugar = { type: 'raio', forca: 0.9, atraso: 0.4 }
  const casos: [string, Partial<MapData>, Partial<MapData>][] = [
    ['atrás da parede', { walls: muro, props: [torre()] }, { walls: muro }],
    ['a torre na zona oculta', { concealZones: [zona], props: [torre()] }, { concealZones: [zona] }],
    ['a torre que o mestre escondeu', { props: [torre({ hidden: true })] }, {}],
    ['a sala secreta fechada', { regions: [sala('cripta', { secret: true, room: { shape: 'rect', name: 'Cripta' } })], props: [torre()] }, { regions: [sala('cripta', { secret: true, room: { shape: 'rect', name: 'Cripta' } })] }],
    ['a torre de outro andar', { props: [torre({ piso: 1 })] }, {}],
  ]
  it.each(casos)('%s: o raio não conta o lugar, nem que há algo ali', (_nome, comTorre, semTorre) => {
    const [com, sem] = [mapa(comTorre), mapa(semTorre)]
    const aqui = abrir(com)
    const alvo = { alvo: 'torre', piso: com.props[0].piso ?? 0 }
    // O do relógio: nada a ninguém, como se a torre não existisse. O do mestre: só o clarão e o trovão, com a distância em degraus.
    expect(aqui.cair(com, { numero: 7, ...alvo })).toEqual({})
    const doMestre = aqui.cair(com, alvo)
    expect(doMestre).toEqual({ bia: semLugar, duda: { type: 'raio', forca: 0.55, atraso: 2.2 }, tv: expect.not.objectContaining({ x: expect.anything() }) })
    expect(JSON.stringify([...aqui.primeira.get('bia')?.map.props ?? []])).toBe(JSON.stringify([...abrir(sem).primeira.get('bia')?.map.props ?? []]))
    // A mesma torre, às claras: quem vê recebe o ponto, e quem está longe não.
    const asClaras = mapa({ props: [torre()] })
    const claro = abrir(asClaras).cair(asClaras, { numero: 7, alvo: 'torre' })
    expect(claro).toEqual({ bia: { type: 'raio', numero: 7, forca: 1, atraso: 0.3, x: 625, y: 225 }, tv: expect.objectContaining({ x: 625, y: 225 }) })
  })
})
