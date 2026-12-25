/**
 * O CANHÃO NA BATALHA (25/12/2026), com a store de verdade por baixo: fora da vez a jogadora lê por quê e nada sai; na vez,
 * o tiro gasta a ação Simples dela, uma vez só; ela não desfaz a linha para atirar de novo, e o mestre devolve a ação. No
 * Dragon Ball, que não tem ação Simples, é um tiro por turno.
 */
import { describe, expect, it } from 'vitest'
import { createEmptyMap } from '../lib/mapFactory'
import { cartaDaVez, combatentesIniciais } from '../lib/batalha/turnos'
import { LIA, lutadoresDe, MARINHEIRO, SISTEMA_DO_TESTE, ze } from '../lib/treino/fichasDeTreino.testkit'
import { criarMesaEmMemoria } from '../lib/treino/mesaEmMemoria'
import { criarBatalhaStore } from '../stores/batalhaFabrica'
import { criarBatalhaDBTStore } from '../stores/batalhaDBTStore'
import type { MapData, Prop, Token } from '../types/map'
import { createHostSession, type HostSessionOptions, type HostWorld } from './hostSession'
import type { TiroDaJogadora } from './canhaoNoHost'

const G = 50
const CENA = 's-patio'
const CANHAO = 'p-canhao'
const ATIRA = { type: 'canhao.atirar', propId: CANHAO, x: 17 * G, y: 5 * G, firmeza: 1 }

const ficha = (id: string, name: string, col: number, lin: number): Token => ({ id, characterId: null, name, x: col * G, y: lin * G, size: 1, image: null })
function patio(tokens: Token[]): MapData {
  const canhao: Prop = { id: CANHAO, src: '', x: 5 * G, y: 5 * G, width: 3 * G, height: 1.5 * G, rotation: 0, linkedMapPath: null, mobilia: 'canhaoDeMuralha', canhao: { modelo: 'muralha', lado: 'grupo', quem: 'todos' } }
  return { ...createEmptyMap('m-patio', 'Patio', 30, 10, G), floor: [{ id: 'chao', shape: { kind: 'rect', cx: 15 * G, cy: 5 * G, w: 30 * G - 20, h: 10 * G - 20 }, op: 'add', modifiers: {} }], props: [canhao], tokens }
}

/** A Bia, com a ficha `dela`, encostada no canhão já na mão. */
function noCanhao(map: MapData, dela: string, pontes: Pick<HostSessionOptions, 'ponteDaBatalha' | 'ponteDaBatalhaDBT'>) {
  let n = 0
  const relogio = { agora: 0 }
  const tiros: TiroDaJogadora[] = []
  const canhao = { mestreEstaCom: () => false, mudouQuemUsa: () => undefined, tiroDaJogadora: (tiro: TiroDaJogadora) => { tiros.push(tiro) }, sorte: () => 0.5 }
  const s = createHostSession({ code: 'CN12AB', visionRadius: 1400, now: () => relogio.agora, randomId: () => `id-${(n += 1)}`, canhao, ...pontes })
  const mundo: HostWorld = { open: { sceneId: CENA, name: 'Patio', map }, background: [] }
  const welcome = s.handleMessage('c-bia', { type: 'join', code: 'CN12AB', name: 'Bia' }, mundo).outbound[0]?.msg
  if (welcome?.type !== 'welcome') throw new Error('esperava welcome')
  s.assignToken(welcome.playerId, dela)
  s.broadcast(mundo)
  const pede = (msg: Record<string, unknown>) => s.handleMessage('c-bia', msg, mundo).outbound.filter((o) => o.msg.type.startsWith('canhao.')).map((o) => ('porque' in o.msg ? o.msg.porque : o.msg.type))
  expect(pede({ type: 'canhao.pegar', propId: CANHAO }), 'pegar vale fora da vez: ela já vai mirando').toEqual(['canhao.naMao'])
  /** Atira com o canhão pronto: só a batalha pode segurar. */
  const atira = () => {
    relogio.agora += 20_000
    return pede(ATIRA)
  }
  return { atira, tiros }
}

describe('o canhão na batalha', () => {
  it('One Piece: fora da vez diz por quê; na vez gasta a Simples; só o mestre devolve', () => {
    const mesa = criarMesaEmMemoria(SISTEMA_DO_TESTE, lutadoresDe([{ ficha: ze(60), lado: 'a' }, { ficha: LIA, lado: 'a' }, { ficha: MARINHEIRO, lado: 'b' }]))
    const loja = criarBatalhaStore(mesa, { rolarD20: () => 10, outraBatalhaLigada: () => false })
    const naLuta = mesa.tokens()
    loja.getState().ligar(CENA, {}, { combatentes: combatentesIniciais(naLuta, mesa.personagens(), mesa.sistema(), new Set(naLuta.map((t) => t.id))), regras: null, desempate: 'd20' })
    const cena = () => {
      const c = loja.getState().cenas[CENA]
      if (c === undefined) throw new Error('a batalha não ligou')
      return c
    }
    const [, segunda] = cena().turnos.cartas
    if (segunda === undefined) throw new Error('sem a segunda carta')
    const map = patio([ficha(segunda.tokenId, 'Corsária', 3.5, 5), ...naLuta.filter((t) => t.id !== segunda.tokenId).map((t, i) => ficha(t.id, 'Outro', 20 + i, 8))])
    const ponteDaBatalha = { ...loja.getState(), cena: (chave: string) => loja.getState().cenas[chave] ?? null, agirComInvocado: () => false }
    const t = noCanhao(map, segunda.tokenId, { ponteDaBatalha })

    expect(t.atira()).toEqual(['naoESuaVez'])
    expect(t.tiros).toHaveLength(0)
    loja.getState().passarVez(CENA)
    expect(cartaDaVez(cena().turnos)?.tokenId).toBe(segunda.tokenId)
    expect(t.atira()).toEqual(['canhao.foi', 'canhao.tiro'])
    expect(cena().turnos.gastos[segunda.id]?.simples).toBe(1)
    expect(t.atira()).toEqual(['semAcao'])
    expect(t.tiros).toHaveLength(1)

    const acao = t.tiros[0]?.acao
    if (acao === undefined) throw new Error('o tiro não trouxe a ação que gastou')
    expect(cena().registro.find((l) => l.id === acao.linha)?.texto).toMatch(/ atirou do canhão$/)
    expect(loja.getState().desfazer(acao.cena, acao.linha, { tipo: 'jogador', playerId: 'c-bia', nome: 'Bia' }), 'a bala já caiu').toBe(false)
    expect(loja.getState().desfazer(acao.cena, acao.linha, { tipo: 'mestre' })).toBe(true)
    expect(t.atira()).toEqual(['canhao.foi', 'canhao.tiro'])

    // A ficha que não entrou na luta lê outra coisa: a vez dela não vai chegar.
    const deFora = noCanhao(patio([ficha('tok-fora', 'De fora', 3.5, 5)]), 'tok-fora', { ponteDaBatalha })
    expect(deFora.atira()).toEqual(['foraDaBatalha'])
  })

  it('Dragon Ball: um tiro por turno, só na vez', () => {
    const loja = criarBatalhaDBTStore({ personagens: () => [], sistema: () => null, equipes: () => [], ajustarPersonagem: () => false, trocarEquipe: () => false }, { rolar: () => 10, agora: () => 0, posicoes: () => null })
    loja.getState().ligar(CENA, {}, { entrantes: [{ tokenId: 't-npc', personagemId: null, nome: 'Raditz', lado: 'npc', npc: true }, { tokenId: 't-bia', personagemId: null, nome: 'Goku', lado: 'pj', npc: false }] })
    loja.getState().comando(CENA, { tipo: 'mestre' }, { tipo: 'rolarIniciativa', digitados: { 't-npc': 19, 't-bia': 2 } })
    loja.getState().comando(CENA, { tipo: 'mestre' }, { tipo: 'comecar' })
    const ponteDaBatalhaDBT = { ...loja.getState(), cena: (chave: string) => loja.getState().cenas[chave] ?? null }
    const t = noCanhao(patio([ficha('t-bia', 'Goku', 3.5, 5), ficha('t-npc', 'Raditz', 20, 8)]), 't-bia', { ponteDaBatalhaDBT })
    expect(t.atira()).toEqual(['naoESuaVez'])
    loja.getState().comando(CENA, { tipo: 'mestre' }, { tipo: 'mestre', acao: { tipo: 'darAVez', combatenteId: 't-bia' } })
    expect(t.atira()).toEqual(['canhao.foi', 'canhao.tiro'])
    expect(t.atira()).toEqual(['semAcao'])
    expect(loja.getState().desfazer(CENA, t.tiros[0]?.acao?.linha ?? '', { tipo: 'mestre' })).toBe(true)
    expect(t.atira()).toEqual(['canhao.foi', 'canhao.tiro'])
  })
})
