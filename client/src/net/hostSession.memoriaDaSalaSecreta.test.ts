import { describe, expect, it } from 'vitest'
import { decodeExploration, isPointExplored } from '../lib/exploration'
import { createEmptyMap } from '../lib/mapFactory'
import type { FloorPiece, MapData, RegionPoint, Token, Wall } from '../types/map'
import type { SavedSeatExploration } from '../lib/savedTable'
import { createHostSession, type HostResult, type HostWorld } from './hostSession'

/**
 * A MEMÓRIA QUE PASSA DE MÃO EM MÃO NÃO CONTA A SALA SECRETA (27/12/2026). A Ana entrou no cofre secreto; o Bruno nunca o
 * achou. Pelos quatro caminhos que dão a ele o que ela viu, a tela inteira dele tem de sair igual à da mesma mesa em que
 * ela nunca entrou: nem mancha, nem buraco no explorado, no formato do cofre.
 */
const CODE = 'SECR03'
const MINUTO = 60_000

interface Ponto {
  readonly x: number
  readonly y: number
}
const COM_O_BRUNO: Ponto = { x: 150, y: 300 }
const NO_SALAO: Ponto = { x: 450, y: 300 }
const NO_COFRE: Ponto = { x: 700, y: 300 }
const LONGE: Ponto = { x: 1400, y: 300 }

const parede = (id: string, x1: number, y1: number, x2: number, y2: number, regionId?: string): Wall => ({
  id, x1, y1, x2, y2, blocksLight: true, blocksMove: true, door: null, ...(regionId === undefined ? {} : { regionId }),
})
const ficha = (id: string, p: Ponto): Token => ({ id, characterId: null, name: `nome-${id}`, x: p.x, y: p.y, size: 1, image: null })

/** O quarto do Bruno, o salão com o cofre secreto solto no meio, e a sala do fundo. */
function mundo(ana: Ponto): HostWorld {
  const cofre = [{ x: 600, y: 200 }, { x: 800, y: 200 }, { x: 800, y: 400 }, { x: 600, y: 400 }]
  const map: MapData = {
    ...createEmptyMap('m-cofre', 'Cofre', 32, 12, 50),
    walls: [
      parede('divisa-1', 300, 0, 300, 600),
      parede('divisa-2', 1200, 0, 1200, 600),
      ...cofre.map((a, i) => parede(`cofre-${i}`, a.x, a.y, cofre[(i + 1) % 4].x, cofre[(i + 1) % 4].y, 'cofre')),
    ],
    regions: [{ id: 'cofre', points: cofre, tag: '', fillColor: '#333333', fillPattern: 'solid', data: {}, room: { shape: 'rect', name: 'Cofre' }, secret: true }],
    tokens: [ficha('ana', ana), ficha('bruno', COM_O_BRUNO)],
  }
  return { open: { sceneId: 's-cofre', name: 'Cofre', map }, background: [] }
}

const CAMINHOS = ['dar a ficha', 'dar o que o grupo viu', 'passar o mapa', 'névoa do grupo'] as const

/** A Ana anda por `passos` e acaba longe; o Bruno recebe por `caminho`. Devolve a tela de cada um. */
function mesa(caminho: (typeof CAMINHOS)[number], passos: readonly Ponto[]) {
  let relogio = 1_000 * MINUTO
  let n = 0
  const s = createHostSession({
    code: CODE, visionRadius: 500, now: () => relogio, randomId: () => `id-${(n += 1)}`, getNevoaDoGrupo: () => ({ quemFaltouRecebe: true }),
  })
  const entra = (nome: string, agora: HostWorld, resume?: string) => {
    const r = s.handleMessage(`c-${nome}`, { type: 'join', code: CODE, name: nome, ...(resume === undefined ? {} : { resume }) }, agora)
    const welcome = r.outbound[0]?.msg
    if (welcome?.type !== 'welcome') throw new Error('esperava welcome')
    return { ...welcome, r }
  }
  const explorado = (r: HostResult, nome: string) => {
    const tela = r.outbound.find((o) => o.clientId === `c-${nome}` && o.msg.type === 'snapshot')?.msg
    if (tela?.type !== 'snapshot') throw new Error(`esperava a tela de ${nome}`)
    const exp = decodeExploration(tela.explored)
    if (exp === null) throw new Error('explorado inválido')
    return { tela, conhece: (p: Ponto) => isPointExplored(exp, p) }
  }
  const inicio = mundo(passos[0])
  const ana = entra('Ana', inicio)
  const bruno = entra('Bruno', inicio)
  s.assignToken(ana.playerId, 'ana')
  s.assignToken(bruno.playerId, 'bruno')
  if (caminho === 'névoa do grupo') {
    s.disconnect('c-Bruno')
    relogio += MINUTO
  }
  for (const passo of passos) {
    s.broadcast(mundo(passo))
    s.savedGroupFog()
    relogio += MINUTO
  }
  const fim = mundo(LONGE)
  const daAna = explorado(s.broadcast(fim), 'Ana')
  s.savedGroupFog()
  relogio += 60 * MINUTO
  if (caminho === 'névoa do grupo') return { daAna, doBruno: explorado(entra('Bruno', fim, bruno.resumeToken).r, 'Bruno') }
  if (caminho === 'dar a ficha') {
    s.unassignToken(ana.playerId, 'ana')
    s.assignToken(bruno.playerId, 'ana')
  }
  if (caminho === 'dar o que o grupo viu') s.giveGroupView(bruno.playerId, fim)
  if (caminho === 'passar o mapa') s.handleMessage('c-Ana', { type: 'map.share', to: 'Bruno' }, fim)
  return { daAna, doBruno: explorado(s.broadcast(fim), 'Bruno') }
}

describe('hostSession: a memória passada adiante não conta a sala secreta', () => {
  it.each(CAMINHOS)('SEGURANÇA, %s: a tela do Bruno é a mesma, com a Ana tendo entrado no cofre ou não', (caminho) => {
    // Nasceu lá dentro, ou viu o lugar de fora antes de entrar: a memória guarda o que se veria sem o ter descoberto.
    for (const antes of [[], [NO_SALAO]]) {
      const entrou = mesa(caminho, [...antes, NO_COFRE, NO_SALAO])
      const nuncaEntrou = mesa(caminho, [...antes, NO_SALAO, NO_SALAO])
      expect(nuncaEntrou.doBruno.conhece(NO_SALAO)).toBe(true)
      expect(entrou.doBruno.tela).toEqual(nuncaEntrou.doBruno.tela)
      // A descoberta continua sendo dela.
      expect(entrou.daAna.conhece(NO_COFRE)).toBe(true)
    }
  })
})

/**
 * FORA DO CHÃO BLOQUEADO E A MESA RETOMADA (27/12/2026): conferir de novo a memória inteira na retomada, e a cada presente,
 * apagava a sala que ela tinha visto e que o mestre só cobriu com uma zona. O que ainda tem de sair é o que foi visto em
 * "Livre".
 */
const SALA_DELA: Ponto = { x: 850, y: 300 }
const DO_LADO_DE_CA: Ponto = { x: 200, y: 300 }

const retangulo = (x1: number, y1: number, x2: number, y2: number): RegionPoint[] => [{ x: x1, y: y1 }, { x: x2, y: y1 }, { x: x2, y: y2 }, { x: x1, y: y2 }]
const chao = (id: string, x1: number, y1: number, x2: number, y2: number): FloorPiece => ({ id, op: 'add', shape: { kind: 'rect', cx: (x1 + x2) / 2, cy: (y1 + y2) / 2, w: x2 - x1, h: y2 - y1 }, modifiers: {} })

/** Dois chãos com uma parede inteira entre eles; o de lá é a sala que ela viu, ou o lugar do cofre secreto. */
function doisChaos(ana: Ponto, bruno: Ponto, extra: Partial<MapData> = {}): HostWorld {
  const map: MapData = {
    ...createEmptyMap('m-chaos', 'Chãos', 24, 12, 50),
    floor: [chao('ca', 0, 0, 600, 600), chao('la', 600, 0, 1200, 600)],
    walls: [parede('divisa', 600, 0, 600, 600)],
    tokens: [ficha('ana', ana), ficha('bruno', bruno)],
    ...extra,
  }
  return { open: { sceneId: 's-chaos', name: 'Chãos', map }, background: [] }
}

function mesaDosChaos(inicio: HostWorld, restoreExploration?: readonly SavedSeatExploration[], restoreSeats?: ReturnType<ReturnType<typeof createHostSession>['savedSeats']>) {
  let n = 0
  const s = createHostSession({ code: CODE, visionRadius: 900, now: () => 1_000_000 + n, randomId: () => `id-${(n += 1)}`, restoreSeats, restoreExploration })
  const [ana, bruno] = ['Ana', 'Bruno'].map((name) => {
    const welcome = s.handleMessage(`c-${name}`, { type: 'join', code: CODE, name }, inicio).outbound[0]?.msg
    if (welcome?.type !== 'welcome') throw new Error('esperava welcome')
    if (restoreSeats === undefined) s.assignToken(welcome.playerId, name.toLowerCase())
    return welcome.playerId
  })
  /** O que a Ana lembra depois de um envio. */
  const anaLembra = (mundoDeAgora: HostWorld, p: Ponto): boolean => {
    s.broadcast(mundoDeAgora)
    const exp = decodeExploration(s.savedExploration().find((seat) => seat.name === 'Ana')?.scenes[0]?.explored)
    if (exp === null) throw new Error('explorado inválido')
    return isPointExplored(exp, p)
  }
  return { s, ana, bruno, anaLembra }
}

describe('hostSession: a memória conferida em Bloqueado não é conferida de novo', () => {
  const zona = { id: 'z', name: 'Emboscada', revealed: false, points: retangulo(620, 10, 1190, 590) }

  it('com a zona fora, a sala que ela viu volta à lembrança, na mesa retomada e depois de um colega passar o mapa', () => {
    const viu = doisChaos(SALA_DELA, DO_LADO_DE_CA)
    const comZona = doisChaos(DO_LADO_DE_CA, DO_LADO_DE_CA, { concealZones: [zona] })
    const semZona = doisChaos(DO_LADO_DE_CA, DO_LADO_DE_CA)

    const hoje = mesaDosChaos(viu)
    hoje.s.broadcast(viu)
    hoje.s.broadcast(comZona)
    const [assentos, gravada] = [hoje.s.savedSeats(), hoje.s.savedExploration()]
    const retomada = mesaDosChaos(comZona, gravada, assentos)
    retomada.s.broadcast(comZona)
    expect(retomada.anaLembra(semZona, SALA_DELA), 'na mesa retomada').toBe(true)

    // Na retomada a ficha dela não lembra nada: só a memória dela segura a sala quando o mapa do colega chega.
    const comPresente = mesaDosChaos(comZona, gravada, assentos)
    comPresente.s.broadcast(comZona)
    const pedido = comPresente.s.handleMessage('c-Bruno', { type: 'map.share', to: 'Ana' }, comZona)
    expect(pedido.outbound.at(-1)?.msg).toEqual({ type: 'map.share.result', to: 'Ana', ok: true })
    comPresente.s.broadcast(comZona)
    expect(comPresente.anaLembra(semZona, SALA_DELA), 'depois do mapa do colega').toBe(true)
  })

  it('SEGURANÇA: o que foi visto em Livre no lugar da sala secreta sai na retomada em Bloqueado, e não chega pelo colega', () => {
    const cofre = { id: 'cofre', points: retangulo(700, 200, 1000, 400), tag: '', fillColor: '#333333', fillPattern: 'solid' as const, data: {}, secret: true }
    const secreta: Partial<MapData> = { regions: [cofre], floor: [chao('ca', 0, 0, 600, 600), chao('la', 700, 200, 1000, 400)], walls: [] }
    const livre = doisChaos(DO_LADO_DE_CA, { x: 400, y: 300 }, { ...secreta, offFloor: 'free' })
    const bloqueada = doisChaos(DO_LADO_DE_CA, { x: 400, y: 300 }, secreta)

    const hoje = mesaDosChaos(livre)
    hoje.s.broadcast(livre)
    expect(hoje.anaLembra(livre, SALA_DELA), 'controle: em Livre é chão comum').toBe(true)
    const amanha = mesaDosChaos(bloqueada, hoje.s.savedExploration(), hoje.s.savedSeats())
    amanha.s.broadcast(bloqueada)
    expect(amanha.anaLembra(bloqueada, SALA_DELA), 'na mesa retomada').toBe(false)

    // O Bruno caiu antes da troca: o que ele viu em Livre ainda não foi conferido quando chega a ela.
    hoje.s.disconnect('c-Bruno')
    hoje.s.broadcast(bloqueada)
    expect(hoje.anaLembra(bloqueada, SALA_DELA)).toBe(false)
    expect(hoje.s.giveGroupView(hoje.ana, bloqueada)).toBe(1)
    expect(hoje.anaLembra(bloqueada, SALA_DELA), 'pelo que o grupo viu').toBe(false)
  })
})
