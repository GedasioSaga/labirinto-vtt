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

/**
 * A SALA SECRETA DESENHADA POR ÚLTIMO: a porta mora na parede DELA, e não na do salão. Para quem está no salão ali é a
 * parede de sempre (a do salão, ou a da cripta com a cara da do salão); a memória dela nunca teve porta nenhuma.
 */
function casteloDeCriptaPorUltimo(comAParedeDoSalao: boolean): MapData {
  const base = castelo()
  const cripta = { regionId: 'r-cripta' }
  return {
    ...base,
    walls: [
      ...base.walls.filter((w) => w.x1 !== 500 || w.x2 !== 500),
      ...(comAParedeDoSalao ? [parede('s-leste', 500, 100, 500, 500, { regionId: 'r-salao' })] : []),
      parede('c-o1', 500, 500, 500, 300, cripta),
      parede(PASSAGEM, 500, 300, 500, 250, { ...cripta, door: { open: false, locked: false, kind: 'normal', secret: true } }),
      parede('c-o2', 500, 250, 500, 100, cripta),
    ],
    tokens: [ficha('gabi', 440, 275), ficha('nina', 150, 400), ficha('rui', 900, 620), ficha('iva', 650, 420), ficha('leo', 150, 620)],
  }
}

it.each([['com a parede do salão', true], ['sem a parede do salão', false]] satisfies [string, boolean][])(
  'a porta na parede da sala secreta, %s: de longe nada muda; quem está dentro, quem volta e quem entra depois só a têm ao ver',
  (_nome, comAParedeDoSalao) => {
    let agora = 0
    let n = 0
    let map = casteloDeCriptaPorUltimo(comAParedeDoSalao)
    const s = createHostSession({ code: 'AB12CD', visionRadius: 900, now: () => agora, randomId: () => `id-${(n += 1)}` })
    const recebido = new Map<string, Extract<HostMessage, { type: 'snapshot' }>>()
    const entra = (id: string): void => {
      const entrou = s.handleMessage(id, { type: 'join', code: 'AB12CD', name: id }, map).outbound[0]?.msg
      if (entrou?.type !== 'welcome') throw new Error('esperava welcome')
      s.assignToken(entrou.playerId, id)
    }
    const mandarATela = (): string[] => {
      const telas = s.broadcast(map).outbound.flatMap(({ clientId, msg }) => (msg.type === 'snapshot' ? [{ clientId, msg }] : []))
      for (const { clientId, msg } of telas) recebido.set(clientId, msg)
      return telas.map((t) => t.clientId).sort()
    }
    const levar = (id: string, x: number, y: number) => (map = { ...map, tokens: map.tokens.map((t) => (t.id === id ? { ...t, x, y } : t)) })
    const texto = (id: string) => JSON.stringify(recebido.get(id))
    /** O lado leste do salão, como a tela dela o recebeu: cada pedaço de parede em x = 500. */
    const ladoLeste = (id: string) => (recebido.get(id)?.map.walls ?? []).filter((w) => w.x1 === 500 && w.x2 === 500)
    const nadaDaCripta = (id: string): void => {
      for (const segredo of [PASSAGEM, 'Cripta', 'r-cripta', '"c-n"', '"c-l"', '"c-s"', 'portaLigada']) expect(texto(id), `${id}: ${segredo}`).not.toContain(segredo)
      expect(ladoLeste(id).every((w) => w.door === null), id).toBe(true)
    }

    for (const id of ['gabi', 'nina', 'rui', 'iva']) entra(id)
    mandarATela()
    levar('nina', 150, 620)
    mandarATela()
    const antes = new Map(['nina', 'rui'].map((id) => [id, texto(id)]))
    for (const id of ['gabi', 'nina', 'rui']) nadaDaCripta(id)
    expect(ladoLeste('nina').length).toBeGreaterThan(0)

    agora += DOOR_TOGGLE_MIN_INTERVAL_MS
    const troca = s.handleMessage('gabi', { type: 'pin.lever', pinId: 'alav' }, map).applyDoor
    if (troca === undefined) throw new Error('a alavanca não mexeu na porta')
    map = comPortaDoJogador(map, troca.wallId, troca.open)

    // Só quem vê a porta recebe tela nova: a de fora e a que já tinha visto a parede seguem com o que tinham.
    expect(mandarATela()).toEqual(['gabi', 'iva'])
    for (const id of ['gabi', 'iva']) expect(ladoLeste(id).find((w) => w.id === PASSAGEM)?.door, id).toMatchObject({ open: true })
    for (const [id, tela] of antes) expect(texto(id), id).toBe(tela)

    // Quem entra depois, no mesmo lugar da Nina, também não ouve falar da passagem.
    entra('leo')
    mandarATela()
    nadaDaCripta('leo')
    nadaDaCripta('nina')

    // A tela inteira pedida de novo (a volta de uma queda) sai igual, e a passagem aparece quando ela volta a ver a porta.
    levar('nina', 400, 400)
    mandarATela()
    expect(ladoLeste('nina').find((w) => w.id === PASSAGEM)?.door).toMatchObject({ open: true })
  },
)
