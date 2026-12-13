/**
 * A LUTA PELA PONTE (0.6.39): a sala de verdade (`createHostBridge`) com a luta aberta, nas duas batalhas, para o teste ler
 * o que SAI para a Ana. A Rosa (Ana) e a Yume (Bia) são da mesma equipe; o Zeca (Caio) é de outra e luta do outro lado.
 * `mudar` troca uma ficha do mapa como o mestre troca.
 */
import { vi } from 'vitest'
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
import type { SistemaDeRpg } from '../lib/sistemaDeRpg'
import { criarBatalhaDBTStore } from '../stores/batalhaDBTStore'
import type { MapData, Token } from '../types/map'
import { createHostBridge, type HostBridgeDeps } from './hostBridge'
import type { HostWorld } from './hostSession'

const ROOM = { code: 'AB12CD', urls: ['http://192.168.0.2:7777'], qrSvg: '<svg/>' }
const CENA = 's-arena'
const CASA = 50

export const RETRATO = { p_ana: `midia:${'a'.repeat(64)}.png`, p_bia: `midia:${'b'.repeat(64)}.png`, p_caio: `midia:${'c'.repeat(64)}.png` }
export const ESCUDO_DA_YUME = 40
export const EQUIPES = [
  { id: 'eq_a', nome: 'Bando do Chapéu', cor: '#3f7fbf', membros: ['p_ana', 'p_bia'] },
  { id: 'eq_b', nome: 'Caçadores', cor: '#bf3f3f', membros: ['p_caio'] },
]
const QUEM_LUTA = [
  { tokenId: 't_ana', personagemId: 'p_ana', nome: 'Rosa', lado: 'pj' },
  { tokenId: 't_bia', personagemId: 'p_bia', nome: 'Yume', lado: 'pj' },
  { tokenId: 't_caio', personagemId: 'p_caio', nome: 'Zeca', lado: 'npc' },
] as const

export interface LutaAberta {
  /** Troca a ficha no mapa do mestre e avisa a sala. */
  mudar: (tokenId: string, novo: Partial<Token>) => void
  /** Tudo o que saiu para a Ana com este `type`, na ordem. */
  saidas: (tipo: string) => unknown[]
}
export interface ComecoDaLuta {
  mapa?: Partial<MapData>
  fichas?: Partial<Record<'t_ana' | 't_bia' | 't_caio', Partial<Token>>>
}

/** A coordenada do meio da casa. */
export const naCasa = (casa: number): number => casa * CASA + CASA / 2

async function abrir(sistema: SistemaDeRpg, personagens: readonly Personagem[], batalha: Partial<HostBridgeDeps>, { mapa = {}, fichas = {} }: ComecoDaLuta): Promise<LutaAberta> {
  const ficha = (tokenId: 't_ana' | 't_bia' | 't_caio', characterId: string, name: string, x: number, y: number): Token => ({ id: tokenId, characterId, name, x: naCasa(x), y: naCasa(y), size: 1, image: null, ...fichas[tokenId] })
  let tokens: Token[] = [ficha('t_ana', 'p_ana', 'Rosa', 2, 2), ficha('t_bia', 'p_bia', 'Yume', 3, 2), ficha('t_caio', 'p_caio', 'Zeca', 2, 3)]
  const mundo = (): HostWorld => ({
    open: { sceneId: CENA, name: 'Arena', map: { ...createEmptyMap('m1', 'Arena', 30, 20, CASA), ...mapa, tokens } },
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
  // A Ana por último: a ficha que ainda não é de ninguém não vira vulto, e o primeiro recorte dela sairia com o rosto do Zeca.
  for (const [clientId, name, tokenId] of [['c_bia', 'Bia', 't_bia'], ['c_caio', 'Caio', 't_caio'], ['c_ana', 'Ana', 't_ana']] as const) {
    handlers.get('net:message')?.({ payload: { clientId, msg: { type: 'join', code: ROOM.code, name } } })
    const jogador = bridge.players().find((candidato) => candidato.name === name)
    if (jogador === undefined) throw new Error(`${name} não entrou`)
    bridge.assignToken(jogador.playerId, tokenId)
  }
  bridge.notifyBatalhaChanged()
  return {
    mudar: (tokenId, novo) => {
      tokens = tokens.map((token) => (token.id === tokenId ? { ...token, ...novo } : token))
      bridge.notifyMapChanged()
      bridge.notifyBatalhaChanged()
    },
    saidas: (tipo) =>
      invoke.mock.calls
        .flatMap(([cmd, args]) => (cmd === 'net_send' && typeof args === 'object' && args !== null && 'clientId' in args && args.clientId === 'c_ana' && 'msg' in args ? [args.msg] : []))
        .filter((msg) => typeof msg === 'object' && msg !== null && 'type' in msg && msg.type === tipo),
  }
}

const nada = (): boolean => false

function ponteOnePiece(): PonteDaBatalha {
  const cartas = QUEM_LUTA.map(({ tokenId, personagemId, nome }) => ({ id: `carta_${tokenId}`, tokenId, personagemId, nome }))
  const cena = { turnos: { ...turnosVazios(), cartas, vez: 'carta_t_ana' }, registro: [], regras: null }
  return {
    cena: (sceneKey) => (sceneKey === CENA ? cena : null),
    passarVez: nada, desfazer: nada, registrarAjuste: () => undefined, agir: nada, reagir: nada, darDano: nada, escolherArmas: nada, zerarCarga: nada,
  }
}

function ponteDragonBall(personagens: readonly Personagem[]): PonteDaBatalhaDBT {
  const MESTRE: AutorDBT = { tipo: 'mestre' }
  const mesa: MesaDaBatalha = { personagens: () => personagens, sistema: () => SISTEMA_DRAGON_BALL, equipes: () => EQUIPES, ajustarPersonagem: nada, trocarEquipe: nada }
  const loja = criarBatalhaDBTStore(mesa, { rolar: () => 10, agora: () => 1000, posicoes: () => null })
  loja.getState().ligar(CENA, {}, { entrantes: QUEM_LUTA.map((quem) => ({ ...quem, npc: false })) })
  loja.getState().comando(CENA, MESTRE, { tipo: 'rolarIniciativa', digitados: { t_ana: 19, t_bia: 10, t_caio: 2 } })
  loja.getState().comando(CENA, MESTRE, { tipo: 'comecar' })
  return {
    cena: (sceneKey) => loja.getState().cenas[sceneKey] ?? null,
    comando: (sceneKey, autor, comando) => loja.getState().comando(sceneKey, autor, comando),
    desfazer: nada,
    registrarAjuste: () => undefined,
    fichasLidas: (sceneKey) => loja.getState().fichasLidas(sceneKey),
  }
}

/** As três fichas do sistema, cada uma com o retrato dela, e a Yume com o Escudo. */
function fichasDe(sistema: SistemaDeRpg): Personagem[] {
  const ficha = (id: keyof typeof RETRATO, nome: string, recursos: Record<string, number> = {}): Personagem => {
    const novo = novoPersonagem(sistema, 'jogador', nome)
    return { ...novo, id, retrato: RETRATO[id], recursos: { ...novo.recursos, ...recursos }, ...(sistema === SISTEMA_DRAGON_BALL ? { dbt: novo.dbt ?? fichaDBTVazia() } : {}) }
  }
  return [ficha('p_ana', 'Rosa'), ficha('p_bia', 'Yume', sistema === SISTEMA_ONE_PIECE ? { escudo: ESCUDO_DA_YUME } : {}), ficha('p_caio', 'Zeca')]
}

export const lutaOnePiece = (comeco: ComecoDaLuta = {}): Promise<LutaAberta> => abrir(SISTEMA_ONE_PIECE, fichasDe(SISTEMA_ONE_PIECE), { ponteDaBatalha: ponteOnePiece() }, comeco)

export const lutaDragonBall = (comeco: ComecoDaLuta = {}): Promise<LutaAberta> => {
  const personagens = fichasDe(SISTEMA_DRAGON_BALL)
  return abrir(SISTEMA_DRAGON_BALL, personagens, { ponteDaBatalhaDBT: ponteDragonBall(personagens) }, comeco)
}
