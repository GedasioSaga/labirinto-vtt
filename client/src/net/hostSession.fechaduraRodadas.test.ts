import { describe, expect, it } from 'vitest'
import type { BatalhaEmTurnos, PonteDaBatalha } from '../lib/batalha/ponte'
import { turnosVazios } from '../lib/batalha/turnos'
import { seloDaFechadura } from '../lib/fechaduras/fechadura'
import type { Fechadura } from '../lib/fechaduras/tipos'
import { createEmptyMap } from '../lib/mapFactory'
import type { MapData, Wall } from '../types/map'
import { createHostSession, type HostResult, type HostWorld } from './hostSession'
import { parsePlayerMessage } from './protocol'

/**
 * G4 das fechaduras (docs/design/fechaduras/PLANO.md): a trava da Senha por
 * rodadas lê a rodada da batalha da cena pela ponte da batalha, na sessão de
 * verdade. Sem a costura, o host não sabe a rodada e a trava fica até o mestre.
 */

const CODE = 'AB12CD'
const CENA = 'cena-cripta'
const SENHA: Fechadura = { tipo: 'senha', dificuldade: 'normal', senha: '0451', travaApos: 1, travaRodadas: 2 }
const PORTA: Wall = { id: 'porta', x1: 500, y1: 180, x2: 500, y2: 220, blocksLight: false, blocksMove: true, door: { open: false, locked: true, kind: 'normal', fechadura: SENHA } }

function cripta(): MapData {
  return {
    ...createEmptyMap('mapa-cripta', 'Cripta', 1000, 1000, 40),
    walls: [{ id: 'acima', x1: 500, y1: 0, x2: 500, y2: 180, blocksLight: true, blocksMove: true, door: null }, PORTA, { id: 'abaixo', x1: 500, y1: 220, x2: 500, y2: 1000, blocksLight: true, blocksMove: true, door: null }],
    tokens: [{ id: 'lara', characterId: null, name: 'Lara', x: 460, y: 200, size: 1, image: null }],
  }
}

function mesa(rodada: { atual: number | null }) {
  const cena = (sceneKey: string): BatalhaEmTurnos | null => (sceneKey === CENA && rodada.atual !== null ? { turnos: { ...turnosVazios('d20'), rodada: rodada.atual }, registro: [], regras: null } : null)
  const nada = (): boolean => false
  const ponte: PonteDaBatalha = { cena, passarVez: nada, desfazer: nada, registrarAjuste: () => undefined, agir: nada, reagir: nada, darDano: nada, escolherArmas: nada, zerarCarga: nada }
  let ids = 0
  const s = createHostSession({ code: CODE, visionRadius: 700, now: () => 1_000, randomId: () => `id-${++ids}`, ponteDaBatalha: ponte })
  const world: HostWorld = { open: { sceneId: CENA, name: 'Cripta', map: cripta() }, background: [] }
  const joined = s.handleMessage('c1', { type: 'join', code: CODE, name: 'Bia' }, world).outbound[0]?.msg
  if (joined?.type !== 'welcome') throw new Error('esperava welcome')
  s.assignToken(joined.playerId, 'lara')
  s.broadcast(world)
  return { s, world }
}

function tentarSenha(t: ReturnType<typeof mesa>, senha: string): HostResult {
  const msg = parsePlayerMessage({ type: 'puzzle.acao', desafioId: seloDaFechadura('porta'), rev: 0, acao: { tipo: 'fechadura', jogada: { resultado: 'senha', senha } } })
  if (msg === null) throw new Error('a jogada da senha não passou no fio')
  return t.s.handleMessage('c1', msg, t.world)
}

/** Erra a senha e devolve o mundo com a porta como o mestre a gravou (travada). */
function errarETravar(t: ReturnType<typeof mesa>): { travada: Fechadura; comTrava: HostWorld } {
  const travada = tentarSenha(t, '1111').applyPuzzle?.fechadura?.fechadura
  if (travada === undefined) throw new Error('sem fechadura gravada')
  const comTrava: HostWorld = { ...t.world, open: { sceneId: CENA, name: 'Cripta', map: { ...cripta(), walls: cripta().walls.map((w) => (w.id === 'porta' && w.door !== null ? { ...w, door: { ...w.door, fechadura: travada } } : w)) } } }
  return { travada, comTrava }
}

describe('hostSession: a trava da Senha por rodadas lê a rodada da batalha', () => {
  it('o erro na rodada 3 grava a rodada da trava; o host recusa por rodadas', () => {
    const t = mesa({ atual: 3 })
    const { travada, comTrava } = errarETravar(t)
    expect(travada.travadaNaRodada).toBe(3)
    const recusa = t.s.handleMessage('c1', { type: 'puzzle.entrar', desafioId: seloDaFechadura('porta') }, comTrava).outbound[0]?.msg
    expect(recusa).toEqual({ type: 'puzzle.recusado', desafioId: seloDaFechadura('porta'), motivo: 'fechadura_travada_por_rodadas' })
  })

  it('G5: a batalha que acaba leva a trava; a outra que chega à mesma rodada antes de alguém tentar não a herda', () => {
    const rodada: { atual: number | null } = { atual: 3 }
    const t = mesa(rodada)
    const { comTrava } = errarETravar(t)
    // O mestre encerra a batalha (o envio do host a vê acabar) e inicia outra, que chega à rodada 3.
    rodada.atual = null
    t.s.broadcast(comTrava)
    rodada.atual = 1
    t.s.broadcast(comTrava)
    rodada.atual = 3
    t.s.broadcast(comTrava)
    expect(t.s.handleMessage('c1', { type: 'puzzle.entrar', desafioId: seloDaFechadura('porta') }, comTrava).outbound).toEqual([])
  })
})
