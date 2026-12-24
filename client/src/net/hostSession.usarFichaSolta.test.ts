import { beforeEach, describe, expect, it } from 'vitest'
import { SISTEMA_ONE_PIECE } from '../lib/sistemaOnePiece'
import { efeitoDoModeloDeItem, type IdDoModeloDeItem } from '../lib/batalha/mecanica/modelosDeItem'
import { createEmptyMap } from '../lib/mapFactory'
import { useMapStore } from '../stores/mapStore'
import { usarItemForaNaMesa } from '../stores/usoDoItemFora'
import type { CarriedItem, MapData, Token } from '../types/map'
import { createHostSession, type HostWorld } from './hostSession'

/**
 * A FICHA SEM PERSONAGEM (o "+ Token" atribuído à jogadora) usa o próprio item. Mestre de verdade: a sessão confere a
 * dona e a mesa grava no mapa. A jogadora nunca usa a mochila de outra ficha nem o item em ficha do mestre.
 */
const item = (id: string, nome: string, modelo: IdDoModeloDeItem, quantidade: number): CarriedItem => ({
  id,
  nome,
  tipo: 'consumivel',
  empilhavel: true,
  itemId: `acervo-${modelo}`,
  quantidade,
  efeito: efeitoDoModeloDeItem(modelo, SISTEMA_ONE_PIECE),
})
const ficha = (id: string, name: string, x: number, mochila: CarriedItem[], mais: Partial<Token> = {}): Token => ({ id, characterId: null, name, x, y: 160, size: 1, image: null, mochila, conditions: ['envenenado'], ...mais })

function mesa() {
  const map: MapData = {
    ...createEmptyMap('m-brejo', 'Brejo', 12, 8, 64),
    tokens: [
      ficha('da-bia', 'Bia', 96, [item('v-bia', 'Antídoto', 'antidoto', 2), item('v-pocao', 'Poção Pequena', 'pocaoPequena', 1)]),
      ficha('da-ana', 'Ana', 160, [item('v-ana', 'Antídoto', 'antidoto', 2)]),
      ficha('guarda', 'Guarda', 224, [item('v-guarda', 'Antídoto', 'antidoto', 1)], { npc: true }),
    ],
  }
  useMapStore.setState({ map, past: [], future: [] })
  const world = (): HostWorld => ({ open: { sceneId: null, name: 'Brejo', map: useMapStore.getState().map }, background: [] })
  let n = 0
  const s = createHostSession({ code: 'BREJO1', visionRadius: 900, now: () => 0, randomId: () => `id-${(n += 1)}`, usarItemFora: usarItemForaNaMesa })
  for (const [clientId, name, tokens] of [['c1', 'Bia', ['da-bia', 'guarda']], ['c2', 'Ana', ['da-ana']]] as const) {
    const welcome = s.handleMessage(clientId, { type: 'join', code: 'BREJO1', name }, world()).outbound.find((o) => o.clientId === clientId)?.msg
    if (welcome?.type !== 'welcome') throw new Error('esperava welcome')
    for (const token of tokens) s.assignToken(welcome.playerId, token)
  }
  s.broadcast(world())
  /** A Bia pede; volta a resposta que ela lê, e o chat que saiu. */
  const usa = (tokenId: string, vagaId: string, alvoTokenId: string) => {
    const { outbound } = s.handleMessage('c1', { type: 'item.usar', reqId: 'r1', tokenId, vagaId, alvoTokenId }, world())
    const resposta = outbound.map((o) => o.msg).find((m) => m.type === 'item.usar.result')
    return { ok: resposta?.type === 'item.usar.result' && resposta.ok, motivo: resposta?.type === 'item.usar.result' && !resposta.ok ? resposta.motivo : '', fio: JSON.stringify(outbound) }
  }
  const noMapa = (id: string) => {
    const token = useMapStore.getState().map.tokens.find((t) => t.id === id)
    return { envenenada: token?.conditions?.includes('envenenado') === true, mochila: Object.fromEntries((token?.mochila ?? []).map((v) => [v.id, v.quantidade ?? 1])) }
  }
  return { usa, noMapa }
}

describe('hostSession: a ficha sem personagem usa o item dela', () => {
  beforeEach(() => useMapStore.setState({ past: [], future: [] }))

  it('Antídoto em mim e na colega: a condição sai, a mochila gasta 1 e o chat conta', () => {
    const { usa, noMapa } = mesa()
    const emMim = usa('da-bia', 'v-bia', 'da-bia')
    expect(emMim).toMatchObject({ ok: true })
    expect(emMim.fio).toContain('Bia usou Antídoto: tirou Envenenado')
    expect(noMapa('da-bia')).toEqual({ envenenada: false, mochila: { 'v-bia': 1, 'v-pocao': 1 } })
    expect(usa('da-bia', 'v-bia', 'da-ana').ok).toBe(true)
    expect(noMapa('da-ana').envenenada).toBe(false)
    expect(noMapa('da-bia').mochila).toEqual({ 'v-pocao': 1 })
    // A Poção pede vida, e a ficha sem personagem não tem: diz por quê e não gasta.
    const pocao = usa('da-bia', 'v-pocao', 'da-bia')
    expect(pocao.ok).toBe(false)
    expect(pocao.motivo).toContain('não tem ficha de personagem')
    expect(noMapa('da-bia').mochila).toEqual({ 'v-pocao': 1 })
  })

  it('não abre brecha: a mochila da colega, a do NPC que ela segura e o item em ficha do mestre são recusados, sem gastar nada', () => {
    const { usa, noMapa } = mesa()
    expect(usa('da-ana', 'v-ana', 'da-bia')).toMatchObject({ ok: false, motivo: 'Esta ficha não é sua' })
    expect(usa('guarda', 'v-guarda', 'da-bia')).toMatchObject({ ok: false, motivo: 'Esta ficha não é sua' })
    expect(usa('da-bia', 'v-ana', 'da-bia')).toMatchObject({ ok: false, motivo: 'O item não está na mochila de quem usa' })
    expect(usa('da-bia', 'v-bia', 'guarda')).toMatchObject({ ok: false, motivo: 'Quem recebe precisa ser você ou uma ficha de jogador nesta cena' })
    expect(noMapa('da-ana').mochila).toEqual({ 'v-ana': 2 })
    expect(noMapa('guarda')).toEqual({ envenenada: true, mochila: { 'v-guarda': 1 } })
    expect(noMapa('da-bia')).toEqual({ envenenada: true, mochila: { 'v-bia': 2, 'v-pocao': 1 } })
  })
})
