/**
 * APONTAR UMA FICHA SEM DONO (0.6.39): o colega em vulto ou com outro nome chega à tela como ficha comum, e a tela o
 * oferece como NPC. A resposta do mestre não pode desfazer isso: a Ana aponta a MESMA ficha, no mesmo lugar, e só muda
 * quem é o dono dela (o Bruno, ou o mestre). O que volta, o que muda na mesa e quem mais é avisado têm de ser iguais.
 */
import { describe, expect, it } from 'vitest'
import type { BatalhaEmTurnos, PonteDaBatalha } from '../lib/batalha/ponte'
import type { Equipe } from '../lib/batalha/equipes'
import type { MesaDaBatalha } from '../lib/batalha/mesa'
import { turnosVazios } from '../lib/batalha/turnos'
import type { PonteDaBatalhaDBT } from '../lib/dbt/batalha/ponte'
import { SISTEMA_DRAGON_BALL } from '../lib/dbt/sistemaDragonBall'
import { createEmptyMap } from '../lib/mapFactory'
import { novoPersonagem, type Personagem } from '../lib/personagem'
import { SIGNAL_NEUTRAL_COLOR } from '../lib/signals'
import { SISTEMA_ONE_PIECE } from '../lib/sistemaOnePiece'
import { criarBatalhaDBTStore } from '../stores/batalhaDBTStore'
import type { MapData, Token } from '../types/map'
import { createHostSession, type HostResult, type HostWorld } from './hostSession'
import type { PlayerMessage } from './protocol'
import type { MochilaPlayerMessage } from './protocoloDaMochila'
import type { TrocaPlayerMessage } from './protocoloDaTroca'

const CODE = 'AB12CD'
const CENA = 'cena-mansao'
const GRID = 40
const NAO_RECEBE = 'Quem recebe precisa ser você ou uma ficha de jogador nesta cena'

type Pedido = PlayerMessage | MochilaPlayerMessage | TrocaPlayerMessage

interface Cenario {
  /** De quem é a ficha apontada: do Bruno, ou do mestre (um NPC comum). */
  dono: 'bruno' | 'mestre'
  alvo?: Partial<Token>
  mapa?: Partial<MapData>
  /** A Ana e a ficha apontada têm carta na batalha da cena. */
  luta?: boolean
  /** A luta é de Dragon Ball, e a ficha apontada entrou nela por este lado. */
  lutaDBT?: 'pj' | 'npc'
  equipes?: readonly Equipe[]
}

/** A luta Dragon Ball da Ana e do alvo, na store do app; o lado de cada um é o que o mestre escolhe em "Quem entra". */
function ponteDragonBall(ladoDoAlvo: 'pj' | 'npc'): PonteDaBatalhaDBT {
  const recusa = (): boolean => false
  const mesa: MesaDaBatalha = { personagens: () => [], sistema: () => SISTEMA_DRAGON_BALL, equipes: () => [], ajustarPersonagem: recusa, trocarEquipe: recusa }
  const loja = criarBatalhaDBTStore(mesa, { rolar: () => 10, agora: () => 1000, posicoes: () => null })
  loja.getState().ligar(CENA, {}, {
    entrantes: [
      { tokenId: 'da-ana', personagemId: 'p-ana', nome: 'Ana Pirata', lado: 'pj', npc: false },
      { tokenId: 'alvo', personagemId: 'p-alvo', nome: 'Kael', lado: ladoDoAlvo, npc: false },
    ],
  })
  return {
    cena: (chave) => loja.getState().cenas[chave] ?? null,
    comando: (chave, autor, comando) => loja.getState().comando(chave, autor, comando),
    desfazer: recusa,
    registrarAjuste: () => undefined,
    fichasLidas: (chave) => loja.getState().fichasLidas(chave),
  }
}

function mesa({ dono, alvo = {}, mapa = {}, luta = false, lutaDBT, equipes }: Cenario) {
  const personagem = (id: string, tipo: 'jogador' | 'npc', nome: string): Personagem => ({ ...novoPersonagem(SISTEMA_ONE_PIECE, tipo, nome), id })
  const doBruno = dono === 'bruno'
  const map: MapData = {
    ...createEmptyMap('mapa-mansao', 'Mansão', 50, 25, GRID),
    tokens: [
      { id: 'da-ana', characterId: 'p-ana', name: 'Ana Pirata', x: 180, y: 200, size: 1, image: null, moedas: 10, mochila: [{ id: 'v-ouro', nome: 'Barra de Ouro' }] },
      { id: 'alvo', characterId: 'p-alvo', name: 'Kael', x: 220, y: 200, size: 1, image: null, ...alvo },
      // Longe de tudo: é a ficha do Bruno quando a apontada é do mestre.
      { id: 'outra', characterId: null, name: 'Outra', x: 1900, y: 900, size: 1, image: null },
    ],
    ...mapa,
  }
  const world: HostWorld = {
    open: { sceneId: CENA, name: 'Mansão', map },
    background: [],
    rpg: {
      sistema: SISTEMA_ONE_PIECE,
      personagens: [personagem('p-ana', 'jogador', 'Ana Pirata'), personagem('p-alvo', doBruno ? 'jogador' : 'npc', 'Kael')],
      ...(equipes === undefined ? {} : { equipes }),
    },
  }
  const cartas = [
    { id: 'c-ana', tokenId: 'da-ana', personagemId: 'p-ana' },
    { id: 'c-alvo', tokenId: 'alvo', personagemId: 'p-alvo' },
  ]
  const naLuta: BatalhaEmTurnos = { turnos: { ...turnosVazios('d20'), cartas, vez: 'c-ana' }, registro: [], regras: null }
  const nada = (): boolean => false
  const ponteDaBatalha: PonteDaBatalha = {
    cena: (chave) => (luta && chave === CENA ? naLuta : null),
    passarVez: nada,
    desfazer: nada,
    registrarAjuste: () => undefined,
    agir: nada,
    reagir: nada,
    darDano: nada,
    escolherArmas: nada,
    zerarCarga: nada,
  }
  let n = 0
  const s = createHostSession({
    code: CODE,
    visionRadius: 700,
    now: () => 0,
    randomId: () => `id-${(n += 1)}`,
    ponteDaBatalha,
    ...(lutaDBT === undefined ? {} : { ponteDaBatalhaDBT: ponteDragonBall(lutaDBT) }),
    // As duas respostas da mesa do mestre, como as stores as dão: o NPC nunca recebe o "Usar" e, sem equipe, é o outro lado.
    usarItemFora: (pedido) => (doBruno && pedido.alvoPersonagemId === 'p-alvo' ? { ok: true, texto: 'Ana Pirata usou Poção em Kael' } : { ok: false, motivo: NAO_RECEBE }),
    motivoDoDarNaLuta: () => (luta && !doBruno && equipes === undefined ? 'Na batalha, item só vai para aliado: Kael está do outro lado' : null),
  })
  const entra = (clientId: string, name: string, tokenId: string): void => {
    const welcome = s.handleMessage(clientId, { type: 'join', code: CODE, name }, world).outbound.find((o) => o.clientId === clientId)?.msg
    if (welcome?.type !== 'welcome') throw new Error('esperava welcome')
    s.assignToken(welcome.playerId, tokenId)
  }
  entra('c1', 'Ana', 'da-ana')
  entra('c2', 'Bruno', doBruno ? 'alvo' : 'outra')
  s.broadcast(world)
  return { s, world, pedir: (msg: Pedido): HostResult => s.handleMessage('c1', msg, world) }
}

const TROCA_DAR: Pedido = { type: 'troca.dar', reqId: 'r1', tokenId: 'da-ana', vagaId: 'v-ouro', quantidade: 1, paraTokenId: 'alvo' }

const PEDIDOS: Pedido[] = [
  TROCA_DAR,
  { type: 'troca.pagar', reqId: 'r1', paraTokenId: 'alvo', moedas: 2 },
  { type: 'item.give', itemId: 'v-ouro', toTokenId: 'alvo' },
  { type: 'coins.give', toTokenId: 'alvo', moedas: 2 },
  { type: 'mochila.dar', reqId: 'r1', tokenId: 'da-ana', vagaId: 'v-ouro', quantidade: 1, paraTokenId: 'alvo' },
  { type: 'item.usar', reqId: 'r1', tokenId: 'da-ana', vagaId: 'v-ouro', alvoTokenId: 'alvo' },
  { type: 'token.action', reqId: 'r1', tokenId: 'alvo', action: 'falar', text: 'Quem é você?' },
]

/** Como a ficha do colega chega sem dizer de quem é, e o lugar dela. */
const SEM_DONO: [string, Omit<Cenario, 'dono'>][] = [
  ['encostada, com outro nome', { alvo: { publicName: 'Mercador' } }],
  ['encostada, sem nome', { alvo: { publicName: '' } }],
  ['em vulto, longe demais para o rosto', { alvo: { x: 420 }, mapa: { faceRangeCells: 3 } }],
]

describe('apontar a ficha de um colega sem rosto responde como apontar um NPC', () => {
  for (const [caso, cenario] of SEM_DONO) {
    it.each(PEDIDOS.map((msg) => [msg.type, msg] as const))(`${caso}: %s`, (_tipo, msg) => {
      const doColega = mesa({ ...cenario, dono: 'bruno' }).pedir(msg)
      expect(doColega).toEqual(mesa({ ...cenario, dono: 'mestre' }).pedir(msg))
      // Nada muda na mesa sem o mestre, e o Bruno não fica sabendo que foi apontado.
      expect(doColega.applyItems).toBeUndefined()
      expect(doColega.doacao).toBeUndefined()
      expect(doColega.outbound.filter((o) => o.clientId !== 'c1')).toEqual([])
    })
  }

  it('o "Aceitar" do mestre também: a mesma resposta e a mesma mudança, sem aviso ao colega', () => {
    const aceitar = (dono: Cenario['dono']): HostResult => {
      const m = mesa({ dono, alvo: { publicName: 'Mercador' } })
      return m.s.aprovarPedidoAoNpc(m.pedir(TROCA_DAR).pedidoAoNpc?.requestId ?? '', m.world)
    }
    const doColega = aceitar('bruno')
    expect(doColega).toEqual(aceitar('mestre'))
    expect(doColega.respostaDaTroca).toEqual({ clientId: 'c1', msg: { type: 'troca.resultado', reqId: 'r1', estado: 'aceito', oQue: 'Barra de Ouro', quem: 'Mercador' } })
    expect(doColega.doacao).toBeUndefined()
  })

  it('na batalha sem equipes, o colega é recusado como o NPC do outro lado, pelo nome que a tela mostra', () => {
    const naLuta: Omit<Cenario, 'dono'> = { luta: true, alvo: { publicName: 'Mercador' } }
    const doColega = mesa({ ...naLuta, dono: 'bruno' }).pedir(TROCA_DAR)
    expect(doColega).toEqual(mesa({ ...naLuta, dono: 'mestre' }).pedir(TROCA_DAR))
    expect(doColega.respostaDaTroca?.msg.motivo).toBe('Na batalha, item só vai para aliado: Mercador está do outro lado')
  })

  it('na batalha com os dois na mesma equipe, o colega e o NPC vão à Caixa do mestre', () => {
    const naEquipe: Omit<Cenario, 'dono'> = { luta: true, alvo: { publicName: 'Mercador' }, equipes: [{ id: 'e1', nome: 'Azul', cor: '#3366cc', membros: ['p-ana', 'p-alvo'] }] }
    const doColega = mesa({ ...naEquipe, dono: 'bruno' }).pedir(TROCA_DAR)
    expect(doColega).toEqual(mesa({ ...naEquipe, dono: 'mestre' }).pedir(TROCA_DAR))
    expect(doColega.respostaDaTroca?.msg.estado).toBe('aguarda')
  })
})

describe('o colega de rosto à mostra segue recebendo', () => {
  it('o "Dar a…" move e avisa os dois, e o "Usar" vale nele', () => {
    const dado = mesa({ dono: 'bruno' }).pedir({ type: 'item.give', itemId: 'v-ouro', toTokenId: 'alvo' })
    expect(dado.applyItems).toBeDefined()
    expect(dado.doacao?.avisos.map((o) => o.clientId)).toEqual(['c1', 'c2'])
    const usado = mesa({ dono: 'bruno' }).pedir({ type: 'item.usar', reqId: 'r1', tokenId: 'da-ana', vagaId: 'v-ouro', alvoTokenId: 'alvo' })
    expect(usado.outbound.find((o) => o.msg.type === 'item.usar.result')?.msg).toEqual({ type: 'item.usar.result', reqId: 'r1', ok: true })
  })
})

describe('vulto é só distância: na luta, o aliado do mesmo lado recebe o "Usar" como antes', () => {
  const VULTO: Omit<Cenario, 'dono'> = { alvo: { x: 420 }, mapa: { faceRangeCells: 3 } }
  const naEquipe = (...membros: string[]): Equipe[] => [{ id: 'e1', nome: 'Azul', cor: '#3366cc', membros }]
  const usarEm = (cenario: Cenario): unknown =>
    mesa(cenario)
      .pedir({ type: 'item.usar', reqId: 'r1', tokenId: 'da-ana', vagaId: 'v-ouro', alvoTokenId: 'alvo' })
      .outbound.find((o) => o.msg.type === 'item.usar.result')?.msg

  it('do mesmo lado, com ou sem equipes, vale', () => {
    expect(usarEm({ ...VULTO, dono: 'bruno', luta: true })).toMatchObject({ ok: true })
    expect(usarEm({ ...VULTO, dono: 'bruno', luta: true, equipes: naEquipe('p-ana', 'p-alvo') })).toMatchObject({ ok: true })
  })

  it('do outro lado, o NPC, a ficha com outro nome e fora da luta seguem recusados', () => {
    const recusado = { ok: false, motivo: NAO_RECEBE }
    expect(usarEm({ ...VULTO, dono: 'bruno', luta: true, equipes: naEquipe('p-ana') })).toMatchObject(recusado)
    expect(usarEm({ ...VULTO, dono: 'mestre', luta: true })).toMatchObject(recusado)
    expect(usarEm({ dono: 'bruno', luta: true, alvo: { publicName: 'Mercador' }, equipes: naEquipe('p-ana', 'p-alvo') })).toMatchObject(recusado)
    expect(usarEm({ ...VULTO, dono: 'bruno' })).toMatchObject(recusado)
  })

  it('no Dragon Ball também: o lado é o da luta, e o outro nome segue recusado', () => {
    const recusado = { ok: false, motivo: NAO_RECEBE }
    expect(usarEm({ ...VULTO, dono: 'bruno', lutaDBT: 'pj' })).toMatchObject({ ok: true })
    expect(usarEm({ ...VULTO, dono: 'bruno', lutaDBT: 'npc' })).toMatchObject(recusado)
    expect(usarEm({ dono: 'bruno', lutaDBT: 'pj', alvo: { publicName: 'Mercador' } })).toMatchObject(recusado)
  })
})

describe('o sinal e o laser não contam que a ficha sem dono é de um jogador', () => {
  it.each(SEM_DONO)('%s: o eco da Ana é o mesmo se o dono é o Bruno ou o mestre', (_caso, cenario) => {
    const eco = (dono: Cenario['dono']): unknown => mesa({ ...cenario, dono }).pedir({ type: 'signal', x: 260, y: 260 }).outbound.filter((o) => o.clientId === 'c1')
    expect(eco('mestre')).toEqual([{ clientId: 'c1', msg: expect.objectContaining({ type: 'signal', unheard: true }) }])
    expect(eco('bruno')).toEqual(eco('mestre'))
  })

  it.each(SEM_DONO)('%s: o que o Bruno aponta chega à Ana sem nome e no cinza, nunca como a ficha', (_caso, cenario) => {
    const m = mesa({ ...cenario, dono: 'bruno', alvo: { color: '#c0392b', ...cenario.alvo } })
    const semOrigem = { from: '', color: SIGNAL_NEUTRAL_COLOR }
    const aAna = (msg: PlayerMessage) => m.s.handleMessage('c2', msg, m.world).outbound.filter((o) => o.clientId === 'c1').map((o) => o.msg)
    expect(aAna({ type: 'signal', x: 260, y: 260 })).toEqual([expect.objectContaining(semOrigem)])
    expect(aAna({ type: 'laser', points: [{ x: 260, y: 260 }] })).toEqual([expect.objectContaining(semOrigem)])
  })
})

describe('o encontro marcado não aponta o colega sem rosto', () => {
  /** O que a Ana lê da espera quando a ficha do Bruno, que o mestre escondia, aparece. */
  const avisosDaChegada = (alvo: Partial<Token>) => {
    const m = mesa({ dono: 'bruno', alvo: { ...alvo, hidden: true } })
    m.pedir({ type: 'wait.set', minutes: 5, who: 'Bruno' })
    m.s.broadcast(m.world)
    const { open } = m.world
    const chegou: HostWorld = { ...m.world, open: { ...open, map: { ...open.map, tokens: open.map.tokens.map((t) => (t.id === 'alvo' ? { ...t, hidden: false } : t)) } } }
    return m.s.broadcast(chegou).outbound.filter((o) => o.clientId === 'c1' && o.msg.type === 'wait.ended').map((o) => o.msg)
  }

  it('"Bruno chegou" só quando ele chega com o próprio nome', () => {
    expect(avisosDaChegada({ publicName: 'Mercador' })).toEqual([])
    expect(avisosDaChegada({})).toEqual([{ type: 'wait.ended', reason: 'met', who: 'Bruno' }])
  })

  /** Só jogador marca encontro: a marca numa ficha diz que ela é de um. */
  const marcadas = (alvo: Partial<Token>): string[] => {
    const m = mesa({ dono: 'bruno', alvo })
    m.s.handleMessage('c2', { type: 'wait.set', minutes: 5 }, m.world)
    const snapshot = m.s.handleMessage('c1', { type: 'view.resync' }, m.world).outbound.find((o) => o.clientId === 'c1' && o.msg.type === 'snapshot')?.msg
    if (snapshot?.type !== 'snapshot') throw new Error('esperava snapshot')
    expect(snapshot.map.tokens.some((t) => t.id === 'alvo')).toBe(true)
    return snapshot.waiting ?? []
  }

  it('a ficha com outro nome não sai marcada; com o próprio nome, sai', () => {
    expect(marcadas({ publicName: 'Mercador' })).toEqual([])
    expect(marcadas({})).toEqual(['alvo'])
  })
})
