/**
 * O LOBBY RECUSOU A FICHA (28/12/2026): o baú se grava ANTES da resposta. A
 * jogadora que venceu não pode ler que levou a Poção se a ficha dela não a
 * guardou: ela lê por quê, o baú segue fechado, e a tentativa seguinte, com a
 * ficha aceita, entrega tudo uma vez só.
 */
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { armadilhaPadrao } from '../lib/conteudoDoObjeto'
import { createEmptyMap } from '../lib/mapFactory'
import { novoPersonagem, type Personagem } from '../lib/personagem'
import { SISTEMA_ONE_PIECE } from '../lib/sistemaOnePiece'
import { useToastStore } from '../stores/toastStore'
import type { MapData, Prop, Token } from '../types/map'
import { createHostBridge } from './hostBridge'
import type { HostWorld } from './hostSession'
import type { AppliedObjetoAberto } from './objetoNoHost'
import { parseObjetoHostMessage, type ObjetoHostMessage } from './protocoloDoObjeto'

const SALA = { code: 'AB12CD', urls: ['http://192.168.0.2:7777'], qrSvg: '<svg/>' }
const ANA: Personagem = { ...novoPersonagem(SISTEMA_ONE_PIECE, 'jogador', 'Ana'), id: 'p_ana', recursos: { hp: 60 } }
const BONECA: Token = { id: 't_ana', characterId: ANA.id, name: 'Ana', x: 180, y: 200, size: 1, image: null }
const BAU: Prop = {
  id: 'o_bau',
  src: '',
  x: 220,
  y: 180,
  width: 40,
  height: 40,
  linkedMapPath: null,
  mobilia: 'bau',
  conteudo: { itens: [{ item: { nome: 'Poção de cura', itemId: 'item_pocao' }, quantidade: 1 }], moedas: 35, armadilha: armadilhaPadrao('cobra') },
}

async function mesa() {
  const mapa: MapData = { ...createEmptyMap('m_armazem', 'Armazém', 1000, 1000, 40), props: [BAU], tokens: [BONECA] }
  const mundo = (): HostWorld => ({ open: { sceneId: 's_armazem', name: 'Armazém', map: mapa }, background: [], rpg: { sistema: SISTEMA_ONE_PIECE, personagens: [ANA] } })
  const ouvintes = new Map<string, (evento: { payload: unknown }) => void>()
  const invoke = vi.fn(async (comando: string, _args?: unknown) => (comando === 'net_start_room' ? SALA : undefined))
  const applyObjetoAberto = vi.fn((_aberto: AppliedObjetoAberto): boolean => true)
  const ponte = createHostBridge({
    invoke,
    listen: vi.fn(async (nome: string, ouvinte: (evento: { payload: unknown }) => void) => {
      ouvintes.set(nome, ouvinte)
      return vi.fn()
    }),
    getMap: () => mapa,
    getWorld: mundo,
    applyMove: vi.fn(),
    applyDoor: vi.fn(),
    applyObjetoAberto,
    onPlayersChange: vi.fn(),
    now: () => 0,
  })
  const manda = (msg: unknown) => {
    const ouvinte = ouvintes.get('net:message')
    if (ouvinte === undefined) throw new Error('a sala não abriu')
    ouvinte({ payload: { clientId: 'c1', msg } })
  }
  await ponte.start()
  manda({ type: 'join', code: SALA.code, name: 'Ana' })
  const jogadora = ponte.players().find(({ name }) => name === 'Ana')
  if (jogadora === undefined) throw new Error('a Ana não entrou')
  ponte.assignToken(jogadora.playerId, BONECA.id)
  /** As respostas do baú que ela leu, na ordem. */
  const respostas = (): ObjetoHostMessage[] =>
    invoke.mock.calls.flatMap(([comando, args]) => {
      if (comando !== 'net_send' || typeof args !== 'object' || args === null || !('msg' in args)) return []
      const lida = parseObjetoHostMessage(args.msg)
      return lida === null ? [] : [lida]
    })
  return { manda, respostas, applyObjetoAberto }
}

describe('hostBridge: a ficha recusada pelo Lobby', () => {
  beforeEach(() => {
    useToastStore.setState({ toasts: [] })
  })

  it('o baú vencido com a ficha recusada: ela lê por quê e nunca o que havia dentro; tentando de novo com a ficha aceita, leva tudo uma vez', async () => {
    const m = await mesa()
    m.manda({ type: 'objeto.abrir', propId: BAU.id })
    const jogo = m.respostas().at(-1)
    if (jogo?.type !== 'objeto.jogo') throw new Error('o baú não abriu o jogo')
    const venceu = { type: 'objeto.venceu', sessao: jogo.sessao, propId: BAU.id }

    m.applyObjetoAberto.mockReturnValueOnce(false)
    m.manda(venceu)
    expect(m.respostas().slice(1)).toEqual([{ type: 'objeto.recusado', propId: BAU.id, motivo: 'indisponivel', texto: 'O Lobby não aceitou guardar isto na sua ficha, então nada mudou. Avise o mestre e tente de novo.' }])
    expect(useToastStore.getState().toasts.map(({ text }) => text).join(' '), 'o mestre não lê que ela abriu').not.toContain('abriu o Baú')

    m.manda(venceu)
    const desfecho = m.respostas().at(-1)
    expect(desfecho?.type === 'objeto.desfecho' ? [desfecho.desfecho.moedas, desfecho.desfecho.itens] : desfecho).toEqual([35, [{ nome: 'Poção de cura', quantidade: 1 }]])
    expect(m.applyObjetoAberto).toHaveBeenCalledTimes(2)

    // A mesma vitória de novo (a página que voltou de uma queda): a mesma resposta, sem gravar outra vez.
    m.manda(venceu)
    expect(m.respostas().at(-1)).toEqual(desfecho)
    expect(m.applyObjetoAberto).toHaveBeenCalledTimes(2)
  })
})
