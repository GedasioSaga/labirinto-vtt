/**
 * AS AÇÕES DO MESTRE NO MAPA DE CADA JOGADORA (28/12/2026). Mandar para, Desfazer, Trazer, Reunir, Viajar junto e Desembarcar
 * procuram a casa no chão que ela tem na tela, como a passagem por um pino (`lib/nevoa/chegadaDela.ts`). O que está à vista
 * dela continua valendo. Perto de uma sala secreta fechada, cada ficha ainda ganha uma casa só dela, também quando vão várias seguidas.
 *
 * Geometria (px, grade 50, cena de 40 x 12): o pino par em (1025, 325), no meio de uma casa; o centro da cena em (1000, 300),
 * na quina de quatro. Os quatro braços de parede saem de perto do ponto da chegada e deixam só as diagonais.
 */
import { describe, expect, it } from 'vitest'
import { ondeSeReune, planGather } from '../lib/gatherParty'
import { createEmptyMap } from '../lib/mapFactory'
import { strictlyInside } from '../lib/nevoa/salaSecreta'
import { partyMembers } from '../lib/party'
import type { MapData, Pin, Region, RegionPoint, Token, Wall } from '../types/map'
import { createHostSession, type AppliedTransfer, type HostScene, type HostWorld } from './hostSession'

const CODE = 'TELA28'
const G = 50
const SALAO = 'cena-salao'
const PORAO = 'cena-porao'
const MUNDO = 'cena-mundo'
type Ponto = { x: number; y: number }
const PAR: Ponto = { x: 1025, y: 325 }
const CENTRO: Ponto = { x: 1000, y: 300 }
const ESCADA: Ponto = { x: 900, y: 440 }

const ficha = (id: string, p: Ponto, extra: Partial<Token> = {}): Token => ({ id, characterId: null, name: id, x: p.x, y: p.y, size: 1, image: null, ...extra })
const viagem = (id: string, p: Ponto, sceneId: string, pinId: string): Pin => ({ id, x: p.x, y: p.y, kind: 'viagem', description: id, image: null, destino: { sceneId, pinId } })
const caixa = (x0: number, y0: number, x1: number, y1: number): RegionPoint[] => [{ x: x0, y: y0 }, { x: x1, y: y0 }, { x: x1, y: y1 }, { x: x0, y: y1 }]
const parede = (id: string, x1: number, y1: number, x2: number, y2: number): Wall => ({ id, x1, y1, x2, y2, blocksLight: true, blocksMove: true, door: null })
const LADOS = [[1, 0], [-1, 0], [0, 1], [0, -1]] as const

/** Os braços em volta de `p`, de 5 px a três casas dele, e a zona oculta de cada um. */
const bracos = (p: Ponto): Wall[] => LADOS.map(([dx, dy]) => parede(`segredo-${dx}-${dy}`, p.x + dx * 5, p.y + dy * 5, p.x + dx * 3 * G, p.y + dy * 3 * G))
const zonasDosBracos = (p: Ponto): MapData['concealZones'] =>
  LADOS.map(([dx, dy]) => {
    const [ate, lado] = [3 * G + 10, 10]
    const [a, b] = [{ x: p.x + dx * 2 - Math.abs(dy) * lado, y: p.y + dy * 2 - Math.abs(dx) * lado }, { x: p.x + dx * ate + Math.abs(dy) * lado, y: p.y + dy * ate + Math.abs(dx) * lado }]
    return { id: `segredo-zona-${dx}-${dy}`, name: 'segredo', revealed: false, points: caixa(Math.min(a.x, b.x), Math.min(a.y, b.y), Math.max(a.x, b.x), Math.max(a.y, b.y)) }
  })

interface Cena {
  /** O que há no Porão, onde todos chegam. */
  porao: Partial<MapData>
  /** De onde o grupo sai. */
  de?: typeof SALAO | typeof MUNDO
  /** A cena aberta no editor. */
  aberta?: string
  noSalao?: Token[]
  /** Até onde cada uma enxerga, em px. */
  visao?: number
}

function mesa({ porao, de = SALAO, aberta = SALAO, noSalao, visao = 900 }: Cena) {
  const grupo = [ficha('lanterna', { x: 850, y: 440 }), ficha('machado', { x: 900, y: 390 })]
  const cenas: HostScene[] = [
    { sceneId: SALAO, name: 'Salao', map: { ...createEmptyMap('m-salao', 'Salao', 40, 12, G), tokens: noSalao ?? (de === SALAO ? grupo : []), pins: [viagem('escada-a', ESCADA, PORAO, 'escada-b')] } },
    { sceneId: MUNDO, name: 'Mundo', map: { ...createEmptyMap('m-mundo', 'Mundo', 40, 12, G), worldMap: true, tokens: de === MUNDO ? grupo.map((t) => ({ ...t, ...ESCADA })) : [], pins: [viagem('cidade', ESCADA, PORAO, 'escada-b')] } },
    { sceneId: PORAO, name: 'Porao', map: { ...createEmptyMap('m-porao', 'Porao', 40, 12, G), pins: [viagem('escada-b', PAR, de, de === MUNDO ? 'cidade' : 'escada-a')], ...porao } },
  ]
  const open = cenas.find((c) => c.sceneId === aberta)
  if (open === undefined) throw new Error('sem a cena aberta')
  const w: HostWorld = { open, background: cenas.filter((c) => c !== open) }
  let n = 0
  const s = createHostSession({ code: CODE, visionRadius: visao, now: () => 1_000_000, randomId: () => `id-${(n += 1)}` })
  const entra = (clientId: string, name: string, ...fichas: string[]): string => {
    const welcome = s.handleMessage(clientId, { type: 'join', code: CODE, name }, w).outbound[0]?.msg
    if (welcome?.type !== 'welcome') throw new Error('esperava welcome')
    for (const id of fichas) s.assignToken(welcome.playerId, id)
    return welcome.playerId
  }
  const ana = entra('c1', 'Ana', 'lanterna', 'tocha')
  const todos = [ana, entra('c2', 'Bruno', 'machado'), entra('c3', 'Carla', 'corda'), entra('c4', 'Davi', 'balde')]
  s.broadcast(w)
  return { s, w, ana, todos }
}

/** As quatro mandadas ao Porão uma atrás da outra, cada uma já no mapa antes da próxima: a casa de cada uma. */
function umaPorUma(porao: Partial<MapData>, pinId: string | null, visao?: number): Ponto[] {
  const { s, w, todos } = mesa({ porao, visao, noSalao: ['lanterna', 'machado', 'corda', 'balde'].map((id, i) => ficha(id, { x: 700 + i * G, y: 440 })) })
  const la = w.background.find((c) => c.sceneId === PORAO)
  if (la === undefined) throw new Error('sem o Porao')
  return todos.map((playerId) => {
    const ida = s.sendPlayer(playerId, PORAO, pinId, w).applyTransfer
    if (ida === undefined) throw new Error('a ficha deveria ir')
    w.open.map = { ...w.open.map, tokens: w.open.map.tokens.filter((t) => t.id !== ida.tokenId) }
    la.map = { ...la.map, tokens: [...la.map.tokens, ficha(ida.tokenId, { x: ida.x, y: ida.y })] }
    s.broadcast(w)
    return { x: ida.x, y: ida.y }
  })
}

const semRepetir = (casas: readonly Ponto[]): number => new Set(casas.map(({ x, y }) => `${x},${y}`)).size

type Casas = Record<string, Ponto>
const casasDe = (idas: readonly (AppliedTransfer | undefined)[]): Casas =>
  Object.fromEntries(idas.flatMap((t) => (t === undefined ? [] : [[t.tokenId, { x: t.x, y: t.y }]])))

/** Cada ação do mestre, com o ponto em volta do qual a ficha chega: a casa de cada uma. */
const ACOES: Record<string, readonly [em: Ponto, faz: (porao: Partial<MapData>) => Casas, quantas: number]> = {
  'Mandar para, com pino': [PAR, (porao) => { const { s, w, ana } = mesa({ porao }); return casasDe([s.sendPlayer(ana, PORAO, 'escada-b', w).applyTransfer]) }, 1],
  'Mandar para, sem pino': [CENTRO, (porao) => { const { s, w, ana } = mesa({ porao }); return casasDe([s.sendPlayer(ana, PORAO, null, w).applyTransfer]) }, 1],
  // A casa de antes tem outra ficha: a volta é ao lado dela.
  Desfazer: [PAR, (porao) => { const { s, w, ana } = mesa({ porao: { ...porao, tokens: [ficha('machado', PAR)] }, noSalao: [ficha('lanterna', { x: 850, y: 440 })] }); return casasDe([s.returnPlayer(ana, 'lanterna', { sceneId: PORAO, ...PAR }, w).applyTransfer]) }, 1],
  // Sem o pino, que já guardaria a casa de cima.
  Trazer: [PAR, (porao) => { const { s, w, ana } = mesa({ porao: { ...porao, pins: [], tokens: [ficha('lanterna', PAR)] }, noSalao: [ficha('tocha', { x: 200, y: 200 })], aberta: PORAO }); return casasDe([s.bringToken(ana, 'tocha', w).applyTransfer]) }, 1],
  Reunir: [PAR, (porao) => {
    const { s, w } = mesa({ porao, aberta: PORAO })
    const plano = planGather(partyMembers(s.listPlayers(w), w), w, PAR, (token, viaja) => s.chaoDaDona(token.id, w.open.map, ondeSeReune(PAR, token, viaja), true))
    return Object.fromEntries(plano.moves.map((m) => [m.tokenId, { x: m.x, y: m.y }]))
  }, 2],
  'Viajar junto': [PAR, (porao) => {
    const { s, w } = mesa({ porao })
    const pedido = s.handleMessage('c1', { type: 'pin.travel.request', pinId: 'escada-a' }, w).travelRequest
    if (pedido === undefined) throw new Error('o pedido deveria chegar ao mestre')
    return casasDe(s.approveTravelTogether(pedido.requestId, w).map((r) => r.applyTransfer))
  }, 2],
  Desembarcar: [PAR, (porao) => { const { s, w } = mesa({ porao, de: MUNDO }); return casasDe(s.disembarkCaravan(MUNDO, w).map((c) => c.transfer)) }, 2],
}

describe('as ações do mestre, no mapa de cada jogadora', () => {
  it('a casa é a da cena vazia quando a parede não está na tela dela, e ninguém cai na sala secreta fechada; à vista, a parede vale', () => {
    const semVerParedes = { versaoDasCamadas: 2, ocultasDoJogador: ['paredes'] } satisfies Partial<MapData>
    const secreta = (points: RegionPoint[]): Region => ({ id: 'segredo-sala', points, tag: '', fillColor: '#000000', fillPattern: 'solid', data: {}, secret: true })
    const [noCentro, aoLado, aoNorte] = [caixa(950, 200, 1050, 300), caixa(1050, 150, 1250, 350), caixa(900, 100, 1100, 300)]
    const emVolta = ([a, b, c, d]: RegionPoint[]): Wall[] => [[a, b], [b, c], [c, d], [d, a]].map(([p, q], i) => ({ ...parede(`segredo-${i}`, p.x, p.y, q.x, q.y), regionId: 'segredo-sala' }))
    const secretas: Record<string, readonly [RegionPoint[], Partial<MapData>]> = {
      'a sala no centro': [noCentro, { regions: [secreta(noCentro)], walls: emVolta(noCentro) }],
      'a sala ao lado do pino': [aoLado, { regions: [secreta(aoLado)], walls: emVolta(aoLado) }],
      'a sala ao lado do pino, sem parede': [aoLado, { regions: [secreta(aoLado)] }],
      'a sala ao norte do pino': [aoNorte, { regions: [secreta(aoNorte)], walls: emVolta(aoNorte) }],
    }
    for (const [acao, [em, faz, quantas]] of Object.entries(ACOES)) {
      const vazia = faz({})
      expect.soft(Object.keys(vazia), `${acao}: quem chega`).toHaveLength(quantas)
      const walls = bracos(em)
      expect.soft(faz({ walls }), `${acao}: o controle, com a parede à vista`).not.toEqual(vazia)
      expect.soft(faz({ walls, concealZones: zonasDosBracos(em) }), `${acao}: na zona oculta`).toEqual(vazia)
      expect.soft(faz({ walls, ...semVerParedes }), `${acao}: na camada escondida`).toEqual(faz(semVerParedes))
      expect.soft(faz({ walls: walls.map((parede) => ({ ...parede, piso: 1 })) }), `${acao}: no andar de cima`).toEqual(vazia)
      for (const [caso, [points, porao]] of Object.entries(secretas)) {
        const casas = faz(porao)
        expect.soft(Object.keys(casas), `${acao}, com ${caso}: quem chega`).toHaveLength(quantas)
        expect.soft(Object.values(casas).filter((casa) => strictlyInside(points, casa)), `${acao}, com ${caso}: lá dentro`).toEqual([])
        // Com chão livre dos outros lados, ninguém fica em cima do pino nem de outra ficha.
        const doPonto = em === PAR ? [PAR] : []
        expect.soft(semRepetir([...Object.values(casas), ...doPonto]), `${acao}, com ${caso}: cada uma na sua casa`).toBe(quantas + doPonto.length)
      }
    }

    const [grande, maiorQueAProcura] = [caixa(850, 150, 1150, 450), caixa(650, 400, 1350, 1100)]
    const seguidas: Record<string, readonly [string | null, RegionPoint[], Partial<MapData>, visao?: number]> = {
      'com pino, a sala ao lado': ['escada-b', aoLado, {}],
      'com pino, a sala ao norte': ['escada-b', aoNorte, {}],
      'sem pino, a sala no centro': [null, grande, {}],
      // A quarta só descobre a terceira quando a procura já deu a volta na sala.
      'sem pino, a sala no centro, no escuro': [null, grande, {}, 120],
      'sem pino, a sala maior que a procura em volta do centro': [null, maiorQueAProcura, { height: 30 }],
    }
    for (const [caso, [pinId, points, resto, visao]] of Object.entries(seguidas)) {
      const casas = umaPorUma({ regions: [secreta(points)], walls: emVolta(points), ...resto }, pinId, visao)
      expect.soft(semRepetir(casas), `uma por uma, ${caso}: ${JSON.stringify(casas)}`).toBe(4)
      expect.soft(casas.filter((casa) => strictlyInside(points, casa)), `uma por uma, ${caso}: lá dentro`).toEqual([])
    }
  })

  it('Reunir o grupo aqui: só ocupa casa a ficha que está na tela de quem chega, e a mesa recebe o mesmo', () => {
    /** O grupo todo reunido em volta do pino: as casas e tudo o que sai para as telas dele. */
    const reunir = (porao: Partial<MapData>): { casas: Casas; fio: string } => {
      const { s, w } = mesa({ porao, aberta: PORAO })
      const plano = planGather(partyMembers(s.listPlayers(w), w).filter((m) => m.token?.id !== 'corda'), w, PAR, (token, viaja) => s.chaoDaDona(token.id, w.open.map, ondeSeReune(PAR, token, viaja), true))
      const fio = plano.moves.map((m) => {
        const ida = s.sendPlayer(m.playerId, PORAO, null, w, { x: m.x, y: m.y, hold: plano.hold })
        w.background = w.background.map((c) => ({ ...c, map: { ...c.map, tokens: c.map.tokens.filter((t) => t.id !== m.tokenId) } }))
        w.open.map = { ...w.open.map, tokens: [...w.open.map.tokens, ficha(m.tokenId, m)] }
        return [ida.outbound, s.broadcast(w).outbound]
      })
      return { casas: Object.fromEntries(plano.moves.map((m) => [m.tokenId, { x: m.x, y: m.y }])), fio: JSON.stringify(fio) }
    }
    const vazia = reunir({})
    const [perto, seguinte] = [vazia.casas.lanterna, vazia.casas.machado]
    if (perto === undefined || seguinte === undefined) throw new Error('as duas deveriam ter casa')
    const npcs = (extra: Partial<Token>): Token[] => [ficha('segredo-npc', perto, extra), ficha('segredo-outro', seguinte, extra)]
    const zona = { concealZones: [{ id: 'segredo-zona', name: 'segredo', revealed: false, points: caixa(PAR.x - 175, PAR.y - 175, PAR.x + 175, PAR.y + 175) }] }
    const foraDaTela: Record<string, readonly [Partial<Token>, Partial<MapData>]> = { 'escondido pelo mestre': [{ hidden: true }, {}], secreto: [{ secret: true }, {}], 'na zona oculta': [{}, zona] }
    for (const [caso, [extra, porao]] of Object.entries(foraDaTela)) {
      const { casas, fio } = reunir({ ...porao, tokens: npcs(extra) })
      expect.soft(casas, caso).toEqual(vazia.casas)
      expect.soft(fio, `${caso}: no fio`).toBe(reunir(porao).fio)
      expect.soft(fio, `${caso}: a isca`).not.toContain('segredo')
    }
    // A de outro andar aparece na tela dela (`alto`), mas não ocupa a casa deste.
    expect.soft(reunir({ tokens: npcs({ piso: 1 }) }).casas, 'noutro andar').toEqual(vazia.casas)
    const naTela: Record<string, Partial<MapData>> = {
      'o NPC à vista': { tokens: [ficha('npc', perto)] },
      'a colega à vista': { tokens: [ficha('corda', perto)] },
      'a colega dentro da zona': { tokens: [ficha('corda', perto)], ...zona },
    }
    for (const [caso, porao] of Object.entries(naTela)) {
      const { casas } = reunir(porao)
      expect.soft(casas.lanterna, `o controle, com ${caso}`).not.toEqual(perto)
      expect.soft(semRepetir([perto, ...Object.values(casas)]), `${caso}: cada uma na sua casa`).toBe(3)
    }
    // O pônei dela também: a ficha escondida de outra jogadora, marcada na mesma reunião, senta depois dele.
    // Os guardas à vista deixam a quina do pino como a casa mais perto, para o pônei e para ela.
    const guardas = [[1025, 225], [975, 325], [1075, 325], [1025, 375]].map(([x, y], i) => ficha(`guarda-${i}`, { x, y }))
    const doPonei = (machado: Partial<Token> | null): Ponto | undefined => {
      const { s, w } = mesa({ aberta: PORAO, porao: { tokens: guardas }, noSalao: [ficha('lanterna', { x: 850, y: 440 }), ficha('tocha', { x: 850, y: 390 }), ...(machado === null ? [] : [ficha('machado', { x: 900, y: 390 }, machado)])] })
      const plano = planGather(partyMembers(s.listPlayers(w), w), w, PAR, (token, viaja) => s.chaoDaDona(token.id, w.open.map, ondeSeReune(PAR, token, viaja), true))
      const casa = plano.moves.find((m) => m.tokenId === 'lanterna')?.entourage?.[0]
      return casa === undefined ? undefined : { x: casa.x, y: casa.y }
    }
    const sozinho = doPonei(null)
    expect.soft(sozinho, 'o pônei vem junto').toBeDefined()
    expect.soft(doPonei({ hidden: true }), 'o pônei, com a escondida na reunião').toEqual(sozinho)
    expect.soft(doPonei({}), 'o controle, com a colega à vista').not.toEqual(sozinho)
  })
})
