import { expect, it } from 'vitest'
import { aplicarEstadoNoMapa } from '../lib/estadoDoMundo'
import { pullLever } from '../lib/lever'
import { buildPin, createEmptyMap } from '../lib/mapFactory'
import { aplicadorDaAutomacao } from '../regras/automacao/efeitos/indice'
import { novoMundo } from '../regras/automacao/mundo'
import type { DoorState, MapData, Region, Token, Wall } from '../types/map'
import { createHostSession, DOOR_TOGGLE_MIN_INTERVAL_MS } from './hostSession'
import { comPortaDoJogador } from './playerChanges'
import type { HostMessage } from './protocol'
import { mapaComPortaAberta } from './puzzleNoHost'

/**
 * A ALAVANCA QUE ABRE A PASSAGEM SECRETA A MOSTRA (24/12/2026). O salão (100,100)-(500,500) tem, na parede leste, uma
 * porta secreta para a cripta escondida. Gabi está ao lado da alavanca e vê a parede; Nina já viu aquela parede e foi
 * para a despensa, atrás de outra parede.
 */
const PASSAGEM = 'porta-9f3a'

function parede(id: string, x1: number, y1: number, x2: number, y2: number, extra: Partial<Wall> = {}): Wall {
  return { id, x1, y1, x2, y2, blocksLight: true, blocksMove: true, door: null, ...extra }
}

function sala(id: string, nome: string, x1: number, y1: number, x2: number, y2: number): Region {
  const points = [{ x: x1, y: y1 }, { x: x2, y: y1 }, { x: x2, y: y2 }, { x: x1, y: y2 }]
  return { id, points, tag: '', fillColor: '#2b2b2b', fillPattern: 'solid', data: {}, room: { shape: 'rect', name: nome } }
}

function ficha(id: string, x: number, y: number): Token {
  return { id, characterId: null, name: id, x, y, size: 1, image: null }
}

function castelo(porta: Partial<DoorState> = {}): MapData {
  const salao = { regionId: 'r-salao' }
  return {
    ...createEmptyMap('m', 'Castelo', 1200, 700, 50),
    walls: [
      parede('n', 100, 100, 500, 100, salao),
      parede('l1', 500, 100, 500, 250, salao),
      parede(PASSAGEM, 500, 250, 500, 300, { ...salao, door: { open: false, locked: false, kind: 'normal', secret: true, ...porta } }),
      parede('l2', 500, 300, 500, 500, salao),
      parede('s1', 500, 500, 200, 500, salao),
      parede('o', 100, 500, 100, 100, salao),
      parede('c-n', 500, 100, 800, 100, { regionId: 'r-cripta' }),
      parede('c-l', 800, 100, 800, 500, { regionId: 'r-cripta' }),
      parede('c-s', 800, 500, 500, 500, { regionId: 'r-cripta' }),
    ],
    regions: [sala('r-salao', 'Salão', 100, 100, 500, 500), { ...sala('r-cripta', 'Cripta do rei', 500, 100, 800, 500), secret: true }],
    pins: [{ ...buildPin('alav', { x: 420, y: 300 }, 'alavanca'), description: 'Alavanca', portaLigada: PASSAGEM }],
    tokens: [ficha('gabi', 440, 275), ficha('nina', 150, 400)],
  }
}

const portaDe = (map: MapData) => map.walls.find((w) => w.id === PASSAGEM)?.door

it('quem vê a passagem a vê abrir na hora; quem está longe só quando chega; fechar de novo não a esconde', () => {
  let agora = 0
  let n = 0
  let map = castelo()
  const s = createHostSession({ code: 'AB12CD', visionRadius: 900, now: () => agora, randomId: () => `id-${(n += 1)}` })
  for (const [cliente, id] of [['c1', 'gabi'], ['c2', 'nina']] satisfies [string, string][]) {
    const entrou = s.handleMessage(cliente, { type: 'join', code: 'AB12CD', name: id }, map).outbound[0]?.msg
    if (entrou?.type !== 'welcome') throw new Error('esperava welcome')
    s.assignToken(entrou.playerId, id)
  }
  const recebido = new Map<string, Extract<HostMessage, { type: 'snapshot' }>>()
  /** A quem a tela mudou (o broadcast só manda a quem muda). */
  const mandarATela = (): string[] => {
    const telas = s.broadcast(map).outbound.flatMap(({ clientId, msg }) => (msg.type === 'snapshot' ? [{ clientId, msg }] : []))
    for (const { clientId, msg } of telas) recebido.set(clientId, msg)
    return telas.map((t) => t.clientId)
  }
  const portaNaTela = (cliente: string) => recebido.get(cliente)?.map.walls.find((w) => w.id === PASSAGEM)?.door
  const texto = (cliente: string) => JSON.stringify(recebido.get(cliente))
  const levar = (id: string, x: number, y: number) => (map = { ...map, tokens: map.tokens.map((t) => (t.id === id ? { ...t, x, y } : t)) })
  const puxar = (): string[] => {
    agora += DOOR_TOGGLE_MIN_INTERVAL_MS
    const troca = s.handleMessage('c1', { type: 'pin.lever', pinId: 'alav' }, map).applyDoor
    if (troca === undefined) throw new Error('a alavanca não mexeu na porta')
    map = comPortaDoJogador(map, troca.wallId, troca.open)
    return mandarATela()
  }

  mandarATela()
  levar('nina', 150, 620) // sai pela abertura do sul: a parede do salão fica entre ela e a passagem
  mandarATela()
  for (const cliente of ['c1', 'c2']) {
    expect(texto(cliente)).not.toContain(PASSAGEM)
    expect(texto(cliente)).not.toContain('Cripta')
    expect(texto(cliente)).not.toContain('portaLigada')
  }

  // A tela da Nina nem muda: nada conta a ela, de longe, que uma passagem se abriu.
  expect(puxar()).toEqual(['c1'])
  expect(portaNaTela('c1')).toMatchObject({ open: true })
  const passo = s.handleMessage('c1', { type: 'token.move', reqId: 'm1', tokenId: 'gabi', x: 575, y: 275 }, map)
  expect(passo.outbound).toContainEqual({ clientId: 'c1', msg: expect.objectContaining({ type: 'token.move.accepted' }) })

  expect(puxar()).toEqual(['c1'])
  expect(portaNaTela('c1')).toMatchObject({ open: false })

  levar('nina', 400, 400)
  mandarATela()
  expect(portaNaTela('c2')).toMatchObject({ open: false })
})

it('toda automação que abre a passagem a revela, com a sala ligada; destrancar, trancar e fechar não', () => {
  const pelaLista = (valor: 'abrir' | 'fechar' | 'trancar' | 'destrancar', map: MapData): MapData =>
    aplicadorDaAutomacao.aplicar({ indice: 0, sentido: 'ida', atrasoS: 0, efeito: { ligado: true, tipo: 'porta', alvo: PASSAGEM, valor } }, novoMundo(map, 0)).mapa
  const peloEstado = (map: MapData) => aplicarEstadoNoMapa(map, 'mare', 'baixa')
  const comEstado = castelo({ porEstado: { estadoId: 'mare', efeitos: [{ valor: 'baixa', efeito: 'aberta' }] } })
  const abertos: [string, MapData][] = [
    ['a alavanca pelo mestre', pullLever(castelo(), 'alav')],
    ['a alavanca pela jogadora e o minigame', comPortaDoJogador(castelo(), PASSAGEM, true)],
    ['a lista Ao acionar', pelaLista('abrir', castelo({ locked: true }))],
    ['Muda o mundo', peloEstado(comEstado)],
    ['o puzzle', mapaComPortaAberta(castelo({ locked: true }), PASSAGEM)],
  ]
  for (const [como, map] of abertos) {
    expect(portaDe(map), como).toMatchObject({ open: true, locked: false })
    expect(portaDe(map)?.secret, como).toBeUndefined()
    expect(map.regions.find((r) => r.id === 'r-cripta')?.secret, como).toBe(false)
  }
  for (const valor of ['fechar', 'trancar', 'destrancar'] as const) expect(portaDe(pelaLista(valor, castelo()))?.secret, valor).toBe(true) // literal: os três verbos que não abrem
})
