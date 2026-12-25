/**
 * A CASA DIVIDIDA COM A CHAVE DE CÔMODO LIGADA — pela rede (segundo conselho dos
 * cômodos, 24/12/2026, item 1). "Cômodo: aparece só depois de visto" entrega a sala
 * INTEIRA a quem vê um pedaço dela, e a casa dividida (`Region.planta`) é uma sala só:
 * quem estava na entrada recebia as paredes, o pino e o explorado do quarto trancado.
 * A casa com planta segue a regra da sala comum: chega o que se vê, parede por parede.
 *
 * A prova é o pacote que chega a DUAS jogadoras (uma na entrada, a outra que chega
 * depois), e a mesa retomada com a memória que a versão de antes gravou.
 */
import { describe, expect, it } from 'vitest'
import { decodeExploration, isPointExplored } from '../lib/exploration'
import { createEmptyMap } from '../lib/mapFactory'
import type { MapData, Prop, Region, RoomMeta, Token, Wall } from '../types/map'
import { createHostSession, type HostResult } from './hostSession'
import type { HostMessage } from './protocol'

const CODE = 'AB12CD'
const NO_QUARTO = { x: 800, y: 200 }
const NO_COFRE = { x: 800, y: 450 }
const NA_ENTRADA = { x: 300, y: 300 }

type Snapshot = Extract<HostMessage, { type: 'snapshot' }>

function ficha(id: string, x: number, y: number): Token {
  return { id, characterId: null, name: `ficha-${id}`, x, y, size: 1, image: null }
}

function parede(id: string, x1: number, y1: number, x2: number, y2: number, extra: Partial<Wall> = {}): Wall {
  return { id, x1, y1, x2, y2, blocksLight: true, blocksMove: true, door: null, ...extra }
}

/** A parede que a planta põe dentro da casa. */
const deDentro = (id: string, x1: number, y1: number, x2: number, y2: number, door: Wall['door'] = null): Wall =>
  parede(id, x1, y1, x2, y2, { door, wallKind: 'interior', planta: { casa: 'casa', assinatura: `a-${id}` } })

function casa(room: Partial<RoomMeta>, dividida: boolean): Region {
  return {
    id: 'casa',
    points: [{ x: 100, y: 100 }, { x: 900, y: 100 }, { x: 900, y: 500 }, { x: 100, y: 500 }],
    tag: '',
    fillColor: '#3a7ad0',
    fillPattern: 'solid',
    data: {},
    room: { shape: 'rect', name: 'Casa', ...room },
    ...(dividida ? { planta: { tipo: 'senhor', estrategia: 'e', vez: 1, comodos: [{ ancora: 0, uso: 'salaDeEstar' }] } } : {}),
  }
}

const CAMA: Prop = { id: 'cama-do-quarto', src: '', x: 750, y: 120, width: 50, height: 100, linkedMapPath: null, mobilia: 'catre', planta: { casa: 'casa' } }

/**
 * A casa de 16x8 casas. A entrada ocupa a metade oeste; a leste, o quarto de porta TRANCADA (em cima) e o cofre de
 * porta SECRETA (embaixo), cada um com uma parede que só se vê lá de dentro.
 */
function mapa(room: Partial<RoomMeta>, dividida: boolean, tokens: Token[]): MapData {
  const vinculada = { regionId: 'casa' }
  return {
    ...createEmptyMap('m-vila', 'Vila', 30, 14, 50),
    tokens,
    regions: [casa(room, dividida)],
    walls: [
      parede('casa-n', 100, 100, 900, 100, vinculada),
      parede('casa-l', 900, 100, 900, 500, vinculada),
      parede('casa-s', 100, 500, 900, 500, vinculada),
      parede('casa-o', 100, 100, 100, 500, vinculada),
      ...(dividida
        ? [
            deDentro('div-1', 500, 100, 500, 200),
            deDentro('porta-trancada', 500, 200, 500, 250, { open: false, locked: true, kind: 'normal' }),
            deDentro('div-2', 500, 250, 500, 350),
            deDentro('porta-secreta', 500, 350, 500, 400, { open: false, locked: false, kind: 'normal', secret: true }),
            deDentro('div-3', 500, 400, 500, 500),
            deDentro('armario-do-quarto', 700, 100, 700, 200),
            deDentro('estante-do-cofre', 700, 400, 700, 500),
          ]
        : []),
    ],
    props: dividida ? [CAMA] : [],
    pins: dividida ? [{ id: 'pino-do-quarto', kind: 'exclamacao', ...NO_QUARTO, description: 'o cofre do senhor', image: null }] : [],
  }
}

function entra(s: ReturnType<typeof createHostSession>, clientId: string, name: string, map: MapData): string {
  const welcome = s.handleMessage(clientId, { type: 'join', code: CODE, name }, map).outbound[0]?.msg
  if (welcome?.type !== 'welcome') throw new Error('esperava welcome')
  return welcome.playerId
}

/** A última tela inteira que ela recebeu: quem não viu nada mudar não recebe outra. */
function telaDe(rs: readonly HostResult[], clientId: string): Snapshot {
  const msg = rs.flatMap((r) => r.outbound).filter((o) => o.clientId === clientId && o.msg.type === 'snapshot').at(-1)?.msg
  if (msg?.type !== 'snapshot') throw new Error(`esperava snapshot para ${clientId}`)
  return msg
}

function exploradoEm(snap: Snapshot, ponto: { x: number; y: number }): boolean {
  const exp = decodeExploration(snap.explored)
  if (exp === null) throw new Error('explorado inválido')
  return isPointExplored(exp, ponto)
}

/** Nada do quarto trancado nem do cofre: nem parede, nem pino, nem cama, nem o chão levantado, nem que a porta é trancada ou secreta. */
function nadaDoQuarto(snap: Snapshot): void {
  const fio = JSON.stringify(snap.map)
  for (const segredo of ['armario-do-quarto', 'estante-do-cofre', 'pino-do-quarto', 'cama-do-quarto', '"locked":true', '"secret":true']) expect(fio).not.toContain(segredo)
  expect([exploradoEm(snap, NO_QUARTO), exploradoEm(snap, NO_COFRE)]).toEqual([false, false])
}

const SENTADA = ficha('ana', 200, 300)
const CHEGANDO = ficha('bia', 200, 150)

/** A mesa com a Ana na entrada e a Bia que chega depois: a última tela de cada uma. `revelar`: "Revelar planta" para a Ana. */
function duasTelas(room: Partial<RoomMeta>, ana: Token = SENTADA, revelar = false): { ana: Snapshot; bia: Snapshot } {
  let n = 0
  const s = createHostSession({ code: CODE, visionRadius: 900, now: () => 0, randomId: () => `id-${(n += 1)}` })
  const so = mapa(room, true, [ana])
  const idDaAna = entra(s, 'c-ana', 'Ana', so)
  s.assignToken(idDaAna, 'ana')
  if (revelar) s.revealPlan(idDaAna, so)
  const antes = s.broadcast(so)
  const asDuas = mapa(room, true, [ana, CHEGANDO])
  s.assignToken(entra(s, 'c-bia', 'Bia', asDuas), 'bia')
  const depois = s.broadcast(asDuas)
  return { ana: telaDe([antes, depois], 'c-ana'), bia: telaDe([depois], 'c-bia') }
}

/** A tela sem a lista de salas secas (`salasSecas`): a chave ligada segue abrigando da chuva, e isso não conta nada da planta. */
function semOAbrigo({ map: { salasSecas: _seca, ...map }, ...tela }: Snapshot): unknown {
  return { ...tela, map }
}

describe('hostSession: a casa dividida com "Cômodo: aparece só depois de visto" ligada', () => {
  it('quem está na entrada e quem chega depois recebem só o que veem, igual à chave desligada: porta trancada, secreta, teto e planta revelada', () => {
    const ligada = duasTelas({ comodo: true })
    // Controle: a entrada chega às duas, com a porta trancada como porta comum; a secreta some na parede vizinha.
    for (const tela of [ligada.ana, ligada.bia]) {
      expect(tela.map.walls.map((w) => w.id)).toEqual(expect.arrayContaining(['div-1', 'porta-trancada']))
      expect(exploradoEm(tela, NA_ENTRADA)).toBe(true)
      nadaDoQuarto(tela)
    }
    const casos: { room: Partial<RoomMeta>; ana?: Token; revelar?: boolean }[] = [{ room: {} }, { room: {}, revelar: true }, { room: { roof: true }, ana: ficha('ana', 1200, 300) }]
    for (const { room, ana, revelar } of casos) {
      const [com, sem] = [duasTelas({ ...room, comodo: true }, ana, revelar), duasTelas(room, ana, revelar)]
      expect([semOAbrigo(com.ana), semOAbrigo(com.bia)]).toEqual([semOAbrigo(sem.ana), semOAbrigo(sem.bia)])
    }
  })

  it('a memória de quando a casa era um cômodo só (chave ligada antes de dividir, ou mesa gravada pela versão de antes) não conta o quarto trancado', () => {
    let n = 0
    const nova = (extra: Partial<Parameters<typeof createHostSession>[0]> = {}) => createHostSession({ code: CODE, visionRadius: 900, now: () => 1_000 + n, randomId: () => `id-${(n += 1)}`, ...extra })
    const s = nova()
    const inteira = mapa({ comodo: true }, false, [SENTADA])
    const ana = entra(s, 'c-ana', 'Ana', inteira)
    s.assignToken(ana, 'ana')
    // Controle: sem planta, o cômodo visto continua levantando inteiro.
    expect(exploradoEm(telaDe([s.broadcast(inteira)], 'c-ana'), NO_QUARTO)).toBe(true)
    const ontem = { restoreSeats: s.savedSeats(), restoreExploration: s.savedExploration() }

    const dividida = mapa({ comodo: true }, true, [SENTADA, CHEGANDO])
    nadaDoQuarto(telaDe([s.broadcast(dividida)], 'c-ana'))
    // O que ela já andou DEPOIS da divisão fica: a limpeza é uma vez só.
    const saiu = mapa({ comodo: true }, true, [ficha('ana', 1200, 300), CHEGANDO])
    const deFora = telaDe([s.broadcast(saiu)], 'c-ana')
    expect(exploradoEm(deFora, NA_ENTRADA)).toBe(true)
    nadaDoQuarto(deFora)

    const hoje = nova(ontem)
    nadaDoQuarto(telaDe([hoje.handleMessage('c-ana', { type: 'join', code: CODE, name: 'Ana' }, dividida)], 'c-ana'))
  })
})
