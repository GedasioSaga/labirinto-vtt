// @vitest-environment node
/**
 * 0.6.39, A FICHA RENOMEADA NO MEIO DA LUTA: a carta guarda o nome do token na inclusão. O mestre que muda o nome da ficha
 * de um jogador com a luta aberta não a disfarçou: o colega segue com a equipe, a ficha e o lado dela na tela. O disfarce
 * é o nome da tela diferente do nome que a ficha tem AGORA no mapa. Pela ponte, nas duas batalhas, com o mundo do mestre.
 */
import { describe, expect, it, vi } from 'vitest'
import type { MesaDaBatalha } from '../lib/batalha/mesa'
import type { PonteDaBatalha } from '../lib/batalha/ponte'
import { turnosVazios } from '../lib/batalha/turnos'
import type { PonteDaBatalhaDBT } from '../lib/dbt/batalha/ponte'
import type { AutorDBT } from '../lib/dbt/batalha/tipos'
import { fichaDBTVazia } from '../lib/dbt/modelo'
import { SISTEMA_DRAGON_BALL } from '../lib/dbt/sistemaDragonBall'
import { createEmptyMap } from '../lib/mapFactory'
import { novoPersonagem, type Personagem } from '../lib/personagem'
import { SISTEMA_ONE_PIECE } from '../lib/sistemaOnePiece'
import { criarBatalhaDBTStore } from '../stores/batalhaDBTStore'
import type { Token } from '../types/map'
import { createHostBridge, type HostBridgeDeps } from './hostBridge'
import type { HostWorld } from './hostSession'

const ROOM = { code: 'AB12CD', urls: ['http://192.168.0.2:7777'], qrSvg: '<svg/>' }
const CENA = 's-arena'
const EQUIPES = [{ id: 'eq_a', nome: 'Bando do Chapéu', cor: '#3f7fbf', membros: ['p_ana', 'p_bia'] }]

const nada = (): boolean => false
/** A luta One Piece com as duas fichas, com os nomes de quando ela começou. */
const ponteDaBatalha: PonteDaBatalha = {
  cena: (sceneKey) =>
    sceneKey === CENA
      ? {
          turnos: { ...turnosVazios(), cartas: [{ id: 'c_ana', tokenId: 't_ana', personagemId: 'p_ana', nome: 'Rosa' }, { id: 'c_bia', tokenId: 't_bia', personagemId: 'p_bia', nome: 'Yume' }], vez: 'c_ana' },
          registro: [], regras: null,
        }
      : null,
  passarVez: nada, desfazer: nada, registrarAjuste: () => undefined, agir: nada, reagir: nada, darDano: nada, escolherArmas: nada, zerarCarga: nada,
}

function ponteDBT(personagens: readonly Personagem[]): PonteDaBatalhaDBT {
  const MESTRE: AutorDBT = { tipo: 'mestre' }
  const mesa: MesaDaBatalha = { personagens: () => personagens, sistema: () => SISTEMA_DRAGON_BALL, equipes: () => EQUIPES, ajustarPersonagem: nada, trocarEquipe: nada }
  const loja = criarBatalhaDBTStore(mesa, { rolar: () => 10, agora: () => 1000, posicoes: () => null })
  loja.getState().ligar(CENA, {}, { entrantes: [{ tokenId: 't_ana', personagemId: 'p_ana', nome: 'Rosa', lado: 'pj', npc: false }, { tokenId: 't_bia', personagemId: 'p_bia', nome: 'Yume', lado: 'pj', npc: false }] })
  loja.getState().comando(CENA, MESTRE, { tipo: 'rolarIniciativa', digitados: { t_ana: 19, t_bia: 2 } })
  loja.getState().comando(CENA, MESTRE, { tipo: 'comecar' })
  return {
    cena: (sceneKey) => loja.getState().cenas[sceneKey] ?? null,
    comando: (sceneKey, autor, comando) => loja.getState().comando(sceneKey, autor, comando),
    desfazer: nada,
    registrarAjuste: () => undefined,
    fichasLidas: (sceneKey) => loja.getState().fichasLidas(sceneKey),
  }
}

/** A sala com a Ana (Rosa) e a Bia (Yume), as duas na luta; `mudar` troca a ficha da Bia no mapa, como o mestre. */
async function sala(sistema: typeof SISTEMA_ONE_PIECE, personagens: readonly Personagem[], batalha: Partial<HostBridgeDeps>) {
  const ficha = (id: string, characterId: string, name: string, x: number): Token => ({ id, characterId, name, x, y: 125, size: 1, image: null })
  let tokens: Token[] = [ficha('t_ana', 'p_ana', 'Rosa', 125), ficha('t_bia', 'p_bia', 'Yume', 175)]
  const mundo = (): HostWorld => ({
    open: { sceneId: CENA, name: 'Arena', map: { ...createEmptyMap('m1', 'Arena', 20, 20, 50), tokens } },
    background: [],
    rpg: { sistema, personagens, equipes: EQUIPES },
  })
  const handlers = new Map<string, (event: { payload: unknown }) => void>()
  const invoke = vi.fn(async (cmd: string, _args?: unknown) => (cmd === 'net_start_room' ? ROOM : undefined))
  const bridge = createHostBridge({
    invoke,
    listen: async (name, handler) => {
      handlers.set(name, handler)
      return () => {}
    },
    getMap: () => mundo().open.map,
    getWorld: mundo,
    getBatalha: () => true,
    applyMove: () => {},
    applyDoor: () => {},
    now: () => 0,
    ...batalha,
  })
  await bridge.start()
  for (const [clientId, name, tokenId] of [['c_ana', 'Ana', 't_ana'], ['c_bia', 'Bia', 't_bia']] as const) {
    handlers.get('net:message')?.({ payload: { clientId, msg: { type: 'join', code: ROOM.code, name } } })
    const jogador = bridge.players().find((candidato) => candidato.name === name)
    if (jogador === undefined) throw new Error(`${name} não entrou`)
    bridge.assignToken(jogador.playerId, tokenId)
  }
  bridge.notifyBatalhaChanged()
  const mudar = (novo: Partial<Token>): void => {
    tokens = tokens.map((token) => (token.id === 't_bia' ? { ...token, ...novo } : token))
    bridge.notifyMapChanged()
    bridge.notifyBatalhaChanged()
  }
  /** A última mensagem `tipo` que saiu para a Ana, como o fio a leva. */
  const ultima = (tipo: string): unknown =>
    invoke.mock.calls
      .flatMap(([cmd, args]) => (cmd === 'net_send' && typeof args === 'object' && args !== null && 'clientId' in args && args.clientId === 'c_ana' && 'msg' in args ? [args.msg] : []))
      .filter((msg) => typeof msg === 'object' && msg !== null && 'type' in msg && msg.type === tipo)
      .at(-1)
  return { mudar, ultima }
}

const daBia = (carta: object) => expect.objectContaining({ tokenId: 't_bia', ...carta })
const comCarta = (carta: object) => ({ estado: { cartas: expect.arrayContaining([daBia(carta)]) } })
const comAliados = (ids: string[]) => ({ personagens: ids.map((id) => expect.objectContaining({ id })) })

const onePiece = (id: string, nome: string): Personagem => ({ ...novoPersonagem(SISTEMA_ONE_PIECE, 'jogador', nome), id })
function dragonBall(id: string, nome: string): Personagem {
  const novo = novoPersonagem(SISTEMA_DRAGON_BALL, 'jogador', nome)
  return { ...novo, id, dbt: novo.dbt ?? fichaDBTVazia() }
}
const salaOnePiece = () => sala(SISTEMA_ONE_PIECE, [onePiece('p_ana', 'Rosa'), onePiece('p_bia', 'Yume')], { ponteDaBatalha })
const salaDragonBall = () => {
  const personagens = [dragonBall('p_ana', 'Rosa'), dragonBall('p_bia', 'Yume')]
  return sala(SISTEMA_DRAGON_BALL, personagens, { ponteDaBatalhaDBT: ponteDBT(personagens) })
}

describe.each([['One Piece', 'batalha', salaOnePiece], ['Dragon Ball', 'batalhaDBT', salaDragonBall]] as const)('a ficha renomeada com a luta aberta, %s', (_sistema, rota, abrir) => {
  it('o colega continua colega: o lado e a ficha dele ficam, com o nome novo', async () => {
    const { mudar, ultima } = await abrir()
    expect(ultima(`${rota}.estado`)).toMatchObject(comCarta({ nome: 'Yume', lado: 'aliado' }))
    mudar({ name: 'Yume, a Alada' })
    expect(ultima(`${rota}.estado`)).toMatchObject(comCarta({ nome: 'Yume, a Alada', lado: 'aliado', personagemId: 'p_bia' }))
    expect(ultima(`${rota}.aliados`)).toMatchObject(comAliados(['p_bia']))
  })

  it('o disfarce posto com a luta aberta vale, e o nome novo não o desfaz', async () => {
    const { mudar, ultima } = await abrir()
    mudar({ name: 'Yume, a Alada', publicName: 'Mercador' })
    expect(ultima(`${rota}.estado`)).toMatchObject(comCarta({ nome: 'Mercador', lado: 'outro' }))
    expect(ultima(`${rota}.aliados`)).toMatchObject(comAliados([]))
    expect(JSON.stringify([ultima(`${rota}.estado`), ultima(`${rota}.aliados`)])).not.toMatch(/Yume|p_bia/)
  })
})
