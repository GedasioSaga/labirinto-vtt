/**
 * A CASA E A MÃO DELA, NO MAPA QUE ELA TEM (28/12/2026). O que o mestre responde a uma jogadora vale pelas paredes da tela dela: a mão
 * (soltar, colher, abrir a grade, pegar o canhão, chegar ao timão), "Enviar para perto de", e a casa de quem chega.
 *
 * Nas mãos, a Ana está no meio de uma casa e o objeto começa logo à direita dela. Entre os dois, em x de 236 a 246, passa uma sala
 * secreta fechada. As paredes dela são janelas: o objeto continua à vista, e quem seguraria a mão é só a parede.
 */
import { describe, expect, it } from 'vitest'
import { criarMovel } from '../lib/doMobilia/catalogo'
import { lugaresPertoDoAlvo } from '../lib/enviarParaPerto'
import { createEmptyMap } from '../lib/mapFactory'
import { strictlyInside } from '../lib/nevoa/salaSecreta'
import type { MapData, Pin, Prop, Region, RegionPoint, Stair, Token, Wall } from '../types/map'
import { createHostSession, type HostWorld } from './hostSession'
import type { AcoesDoCanhao } from './canhaoNoHost'

const CODE = 'MAO28A'
const G = 50
type Ponto = { x: number; y: number }
const ANA: Ponto = { x: 225, y: 225 }

const ficha = (id: string, p: Ponto, extra: Partial<Token> = {}): Token => ({ id, characterId: null, name: id, x: p.x, y: p.y, size: 1, image: null, ...extra })
const caixa = (x0: number, y0: number, x1: number, y1: number): RegionPoint[] => [{ x: x0, y: y0 }, { x: x1, y: y0 }, { x: x1, y: y1 }, { x: x0, y: y1 }]
const emVolta = ([a, b, c, d]: RegionPoint[], extra: Partial<Wall> = {}): Wall[] =>
  [[a, b], [b, c], [c, d], [d, a]].map(([p, q], i) => ({ id: `parede-${i}`, x1: p.x, y1: p.y, x2: q.x, y2: q.y, blocksLight: true, blocksMove: true, door: null, ...extra }))
const SALA = 'segredo-sala'
const secreta = (points: RegionPoint[]): Region => ({ id: SALA, points, tag: '', fillColor: '#000000', fillPattern: 'solid', data: {}, secret: true })
const JANELA: Partial<Wall> = { blocksLight: false, janela: true }

const NENHUM_CANHAO: AcoesDoCanhao = { mestreEstaCom: () => false, mudouQuemUsa: () => undefined, tiroDaJogadora: () => undefined, sorte: () => 0.5 }

function mesa(w: HostWorld) {
  let n = 0
  const s = createHostSession({ code: CODE, visionRadius: 900, now: () => 1_000_000, randomId: () => `id-${(n += 1)}`, canhao: NENHUM_CANHAO, getDiaDoMapa: () => 1 })
  const welcome = s.handleMessage('c-ana', { type: 'join', code: CODE, name: 'Ana' }, w).outbound[0]?.msg
  if (welcome?.type !== 'welcome') throw new Error('esperava welcome')
  s.assignToken(welcome.playerId, 'ana')
  const doComeco = s.broadcast(w).outbound.map(({ msg }) => msg)
  return { s, ana: welcome.playerId, doComeco, pede: (msg: Record<string, unknown>) => s.handleMessage('c-ana', JSON.stringify(msg), w) }
}

const cena = (extra: Partial<MapData>): MapData => ({ ...createEmptyMap('m', 'Cena', 20, 10, G), tokens: [ficha('ana', ANA)], ...extra })
const aberta = (map: MapData): HostWorld => ({ open: { sceneId: 's', name: 'Cena', map }, background: [] })
const objeto = (id: string, x: number, width: number, height: number, extra: Partial<Prop>): Prop => ({ id, src: '', x, y: ANA.y, width, height, rotation: 0, linkedMapPath: null, ...extra })

/** O navio com a porta para o convés; é no convés que ela está, ao lado do timão. */
function noConves(extra: Partial<MapData>): HostWorld {
  const pino = (id: string, p: Ponto, destino: Pin['destino'], resto: Partial<Pin> = {}): Pin => ({ id, ...p, kind: 'viagem', description: '', image: null, passagem: 'livre', destino, ...resto })
  const porto: MapData = {
    ...createEmptyMap('m-porto', 'Porto', 30, 20, G),
    tokens: [ficha('navio', { x: 700, y: 500 }, { size: 4, veiculo: { lugares: 8, passageiros: [], entrada: 'porta' } })],
    pins: [pino('porta', { x: 800, y: 600 }, { sceneId: 'conves', pinId: 'saida' }, { presoA: 'navio' })],
  }
  const conves = cena({ props: [objeto('timao', 275, 50, 50, { mobilia: 'timao', comando: true })], pins: [pino('saida', { x: 800, y: 400 }, { sceneId: 'porto', pinId: 'porta' })], ...extra })
  return { open: { sceneId: 'porto', name: 'Porto', map: porto }, background: [{ sceneId: 'conves', name: 'Convés', map: conves }] }
}

/** Cada mão dela: o que o mestre responde com `extra` no mapa. */
const MAOS: Record<string, (extra: Partial<MapData>) => unknown> = {
  'soltar o item na casa ao lado': (extra) => {
    const map = cena({ tokens: [ficha('ana', ANA, { mochila: [{ id: 'v1', nome: 'Barra', tipo: 'outros' }] })], ...extra })
    const r = mesa(aberta(map)).pede({ type: 'mochila.soltar', reqId: 'r1', tokenId: 'ana', vagaId: 'v1', quantidade: 1, col: 5, row: 4 })
    return [r.respostaDaMochila?.msg, r.applyItems?.addProp?.x, r.applyItems?.addProp?.y]
  },
  colher: (extra) => {
    const colheita: Prop['colheita'] = { itens: [{ id: 'l1', item: { nome: 'Erva' }, quantidade: 2 }], vezes: 'dia', para: 'grupo', sai: 'tudo' }
    return mesa(aberta(cena({ props: [objeto('horta', 280, 60, 40, { mobilia: 'horta', colheita })], ...extra }))).pede({ type: 'colheita.abrir', propId: 'horta' }).outbound
  },
  'mover a grade': (extra) => {
    const cela: Prop = { ...criarMovel('celaComGrade', { x: 300, y: ANA.y }, G, 'cela'), abreEFecha: { jogador: true } }
    const r = mesa(aberta(cena({ props: [cela], ...extra }))).pede({ type: 'passagem.mover', propId: 'cela', abrir: true })
    return [r.outbound, r.applyPassagem?.abrir]
  },
  'pegar o canhão': (extra) =>
    mesa(aberta(cena({ props: [objeto('peca', 325, 150, 75, { mobilia: 'canhaoDeMuralha', canhao: { modelo: 'muralha', lado: 'grupo', quem: 'todos' } })], ...extra })))
      .pede({ type: 'canhao.pegar', propId: 'peca' })
      .outbound.map(({ msg }) => msg.type),
  'chegar ao timão': (extra) => mesa(noConves(extra)).doComeco.filter(({ type }) => type === 'volante.estado'),
}

describe('a mão dela, com uma sala secreta fechada no meio', () => {
  const FAIXA = caixa(236, 150, 246, 300)
  it.each(Object.entries(MAOS))('%s: a mesma resposta com e sem a sala; com a parede à vista, outra', (_mao, faz) => {
    const semNada = faz({})
    expect(faz({ regions: [secreta(FAIXA)], walls: emVolta(FAIXA, { ...JANELA, regionId: SALA }) })).toEqual(semNada)
    expect(faz({ walls: emVolta(FAIXA, JANELA) }), 'o controle').not.toEqual(semNada)
  })
})

describe('a casa dela', () => {
  /** A mesa com a Ana longe, e a casa que "Enviar para perto de" dá em volta do alvo a cada uma de `vao`. */
  const perto = (alvo: Ponto, extra: Partial<MapData>, vao: readonly string[] = ['ana'], doAlvo: Partial<Token> = {}): Map<string, Ponto> => {
    const map = cena({ ...extra, tokens: [...(extra.tokens ?? []), ficha('ana', { x: 75, y: 75 }), ficha('alvo', alvo, doAlvo)] })
    const { s } = mesa(aberta(map))
    const plano = lugaresPertoDoAlvo(map, 'alvo', vao, (token) => s.chaoDaDona(token.id, map, alvo))
    return new Map((plano?.lugares ?? []).map(({ id, x, y }) => [id, { x, y }]))
  }
  const pertoDo = (alvo: Ponto, extra: Partial<MapData>): Ponto | undefined => perto(alvo, extra).get('ana')

  it('"Enviar para perto de": a parede e a ficha que ela não vê não mudam a casa, e ninguém cai na sala secreta; à vista, mudam', () => {
    const alvo = { x: 525, y: 225 }
    const vazia = pertoDo(alvo, {})
    if (vazia === undefined) throw new Error('perto do alvo há casa livre')
    const naCasa = caixa(vazia.x - 25, vazia.y - 25, vazia.x + 25, vazia.y + 25)
    // Uma parede atravessada entre o alvo e a primeira casa.
    const meio = { x: (alvo.x + vazia.x) / 2, y: (alvo.y + vazia.y) / 2 }
    const [dx, dy] = [vazia.y - alvo.y, alvo.x - vazia.x]
    const atravessada: Wall = { id: 'parede-meio', x1: meio.x - dx, y1: meio.y - dy, x2: meio.x + dx, y2: meio.y + dy, blocksLight: true, blocksMove: true, door: null }
    const zona = { id: 'segredo-zona', name: 'segredo', revealed: false, points: caixa(meio.x - 60, meio.y - 60, meio.x + 60, meio.y + 60) }

    expect(pertoDo(alvo, { walls: [atravessada] }), 'o controle, com a parede à vista').not.toEqual(vazia)
    expect(pertoDo(alvo, { walls: [atravessada], concealZones: [zona] }), 'na zona oculta').toEqual(vazia)
    expect(pertoDo(alvo, { tokens: [ficha('outra', vazia)] }), 'o controle, com a ficha à vista').not.toEqual(vazia)
    expect(pertoDo(alvo, { tokens: [ficha('outra', vazia, { hidden: true })] }), 'com a ficha que o mestre escondeu').toEqual(vazia)
    const naSala = pertoDo(alvo, { regions: [secreta(naCasa)], walls: emVolta(naCasa, { regionId: SALA }) })
    expect(naSala !== undefined && !strictlyInside(naCasa, naSala), 'fora da sala secreta').toBe(true)

    // Ninguém fica em cima de ninguém: quem ela não vê e vai no mesmo envio desvia dela, e o corpo do alvo conta mesmo escondido.
    const juntos = perto(alvo, { tokens: [ficha('capanga', { x: 125, y: 425 }, { hidden: true })] }, ['capanga', 'ana'])
    expect(juntos.get('ana'), 'com um escondido no mesmo envio').toEqual(vazia)
    expect(juntos.get('capanga'), 'o escondido, noutra casa').not.toEqual(vazia)
    const doGrande = perto(alvo, {}, ['ana'], { hidden: true, size: 3 }).get('ana')
    if (doGrande === undefined) throw new Error('perto do alvo grande há casa livre')
    expect(Math.max(Math.abs(doGrande.x - alvo.x), Math.abs(doGrande.y - alvo.y)), 'fora do corpo do alvo').toBeGreaterThanOrEqual(2 * G)
  })

  it('largar o volante: a parede, o objeto e a ficha que ela não vê não mudam a casa a que ela volta, junto do timão ou pela porta; à vista, mudam', () => {
    const timao = objeto('timao', 275, 50, 50, { mobilia: 'timao', comando: true })
    const saida: Ponto = { x: 800, y: 400 }
    const lugares = { 'junto do timão': { de: { x: timao.x, y: timao.y }, veioDe: 'timao', props: [timao] }, 'pela porta': { de: saida, veioDe: 'saida', props: [] } }
    for (const [como, { de, veioDe, props }] of Object.entries(lugares)) {
      /** A casa em que ela volta para dentro, e tudo o que a mesa manda a ela por isso. */
      const larga = (extra: Partial<MapData>): { casa: Ponto; fio: string } => {
        const w = noConves({ tokens: [], ...extra, props: [...props, ...(extra.props ?? [])] })
        const [conves] = w.background
        const aBordo = { lugares: 8, passageiros: ['ana'], motorista: 'ana', motoristaVeioDe: veioDe, entrada: 'porta' }
        const porto: MapData = { ...w.open.map, tokens: [ficha('navio', { x: 700, y: 500 }, { size: 4, veiculo: aBordo }), ficha('ana', { x: 700, y: 500 })] }
        const { s, pede } = mesa({ ...w, open: { ...w.open, map: porto } })
        const r = pede({ type: 'volante.largar' })
        const ida = r.volante?.find((passo) => passo.tipo === 'travessia')
        if (ida?.tipo !== 'travessia' || conves === undefined) throw new Error(`${como}: ela deveria voltar para dentro`)
        const casa = { x: ida.transfer.x, y: ida.transfer.y }
        const depois: HostWorld = {
          open: { ...w.open, map: { ...porto, tokens: [ficha('navio', { x: 700, y: 500 }, { size: 4, veiculo: { lugares: 8, passageiros: [], entrada: 'porta' } })] } },
          background: [{ ...conves, map: { ...conves.map, tokens: [...conves.map.tokens, ficha('ana', casa)] } }],
        }
        return { casa, fio: JSON.stringify([r.outbound, s.broadcast(depois).outbound]) }
      }
      const vazia = larga({}).casa
      const meio = { x: (de.x + vazia.x) / 2, y: (de.y + vazia.y) / 2 }
      const [dx, dy] = [vazia.y - de.y, de.x - vazia.x]
      const parede: Wall = { id: 'segredo-parede', x1: meio.x - dx, y1: meio.y - dy, x2: meio.x + dx, y2: meio.y + dy, blocksLight: false, blocksMove: true, door: null }
      const zona = { id: 'segredo-zona', name: 'segredo', revealed: false, points: caixa(vazia.x - 70, vazia.y - 70, vazia.x + 70, vazia.y + 70) }
      const noCaminho: Record<string, Partial<MapData>> = {
        parede: { walls: [parede] },
        ficha: { tokens: [ficha('segredo-npc', vazia)] },
        ...(props.length === 0 ? {} : { objeto: { props: [{ ...objeto('segredo-movel', vazia.x, 40, 40, { barraPassagem: true }), y: vazia.y }] } }),
      }
      const soZona = larga({ concealZones: [zona] })
      expect.soft(soZona.casa, `${como}: só a zona`).toEqual(vazia)
      for (const [oque, extra] of Object.entries(noCaminho)) {
        expect.soft(larga(extra).casa, `${como}, ${oque}: o controle, à vista`).not.toEqual(vazia)
        const { casa, fio } = larga({ ...extra, concealZones: [zona] })
        expect.soft(casa, `${como}, ${oque}: na zona oculta`).toEqual(vazia)
        expect.soft(fio, `${como}, ${oque}: no fio`).toBe(soZona.fio)
        expect.soft(fio, `${como}, ${oque}: a isca`).not.toContain('segredo')
      }
    }
  })

  it('a coluna fechada na zona oculta: quem chega, com pino ou sem ele, não fica preso dentro dela; com uma porta, a casa é a de sempre', () => {
    const pino = (id: string, p: Ponto, sceneId: string, pinId: string): Pin => ({ id, ...p, kind: 'viagem', description: id, image: null, destino: { sceneId, pinId } })
    const mundo = (porao: Partial<MapData>): HostWorld => ({
      open: { sceneId: 's', name: 'Cena', map: cena({ pins: [pino('desce', { x: 500, y: 225 }, 'porao', 'sobe')] }) },
      background: [{ sceneId: 'porao', name: 'Porao', map: { ...createEmptyMap('m-porao', 'Porao', 41, 13, G), pins: [pino('sobe', { x: 525, y: 325 }, 's', 'desce')], ...porao } }],
    })
    const chega = (pinId: string | null, porao: Partial<MapData>): Ponto => {
      const w = mundo(porao)
      const { s, ana } = mesa(w)
      const ida = s.sendPlayer(ana, 'porao', pinId, w).applyTransfer
      if (ida === undefined) throw new Error('a ficha deveria ir')
      return { x: ida.x, y: ida.y }
    }
    for (const pinId of ['sobe', null]) {
      const vazia = chega(pinId, {})
      const coluna = caixa(vazia.x - 25, vazia.y - 25, vazia.x + 25, vazia.y + 25)
      const zona = { id: 'segredo-zona', name: 'segredo', revealed: false, points: caixa(vazia.x - 35, vazia.y - 35, vazia.x + 35, vazia.y + 35) }
      const fechada = emVolta(coluna)
      const como = pinId === null ? 'sem pino' : 'com pino'
      const casa = chega(pinId, { walls: fechada, concealZones: [zona] })
      expect.soft(strictlyInside(coluna, casa), `${como}: dentro da coluna`).toBe(false)
      const [primeira, ...resto] = fechada
      const comPorta: Wall[] = [{ ...primeira, door: { open: false, locked: true, kind: 'normal' } }, ...resto]
      expect.soft(chega(pinId, { walls: comPorta, concealZones: [zona] }), `${como}: o cômodo com porta`).toEqual(vazia)
    }

    // A casa só de paredes no meio da cena, toda na zona: sem pino, é nela que o mestre manda a ficha.
    const centro = chega(null, {})
    const noMeio = (lado: number, extra: Partial<MapData> = {}): boolean => {
      const casa = caixa(centro.x - lado, centro.y - lado, centro.x + lado, centro.y + lado)
      const zona = { id: 'segredo-zona', name: 'segredo', revealed: false, points: caixa(centro.x - lado - 10, centro.y - lado - 10, centro.x + lado + 10, centro.y + lado + 10) }
      return strictlyInside(casa, chega(null, { walls: emVolta(casa), concealZones: [zona], ...extra }))
    }
    const canto = { x: centro.x - G, y: centro.y - G }
    expect.soft(noMeio(4.5 * G), 'a casa grande, sem porta').toBe(true)
    expect.soft(noMeio(1.5 * G), 'o controle: a pequena, sem saída').toBe(false)
    expect.soft(noMeio(1.5 * G, { pins: [pino('alcapao', canto, 's', 'desce')] }), 'a pequena com um pino que sai').toBe(true)
    const escada: Stair = { id: 'escada', shape: 'straight', direction: 'up', stepWidth: G, segments: [{ x1: canto.x, y1: canto.y, x2: canto.x, y2: canto.y + G }], levaAoPiso: 1 }
    expect.soft(noMeio(1.5 * G, { stairs: [escada] }), 'a pequena com escada para outro piso').toBe(true)
  })
})
