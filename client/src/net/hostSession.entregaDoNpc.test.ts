import { describe, expect, it } from 'vitest'
import { applyItemChange, carriedItemsOf, quantidadeDe } from '../lib/items'
import { moedasDe } from '../lib/troca'
import { createEmptyMap } from '../lib/mapFactory'
import type { MapData, Token } from '../types/map'
import { createHostSession, type HostResult, type HostWorld } from './hostSession'

/**
 * O NPC ENTREGA, N2 (pedido do dono de 02/12/2026, item 2: "a mecânica de npc entregar item"; resposta: "Mestre
 * manda pelo NPC"; docs/design/itens-rework/PLANO.md, "Troca com NPC e fim do Caderno (02/12)"). O mestre entrega,
 * pela Zulmira (NPC), à ficha de jogador ENCOSTADA nela: da mochila dela (sai dela), do Acervo (nasce novo) ou
 * moedas. Só o dono da ficha que recebeu lê "Zulmira 2 te entregou …", e só depois de gravar.
 */

const CODE = 'AB12CD'
const GRID = 40

function token(id: string, x: number, y: number, extra: Partial<Token> = {}): Token {
  return { id, characterId: null, name: `nome-${id}`, x, y, size: 1, image: null, ...extra }
}

function mansao(): MapData {
  return {
    ...createEmptyMap('mapa-mansao', 'Mansão', 1000, 1000, GRID),
    tokens: [
      token('diego', 180, 200),
      // A Bia está longe da Zulmira: não aparece entre as fichas encostadas.
      token('bia', 600, 600),
      token('zulmira', 140, 200, { npc: true, name: 'Zulmira 2', moedas: 9, mochila: [{ id: 'v-ouro', nome: 'Barra de Ouro', quantidade: 2, imagem: 'midia:ouro1234' }] }),
    ],
  }
}

function sequentialIds(): () => string {
  let n = 0
  return () => {
    n += 1
    return `id-${n}`
  }
}

function mesa() {
  const s = createHostSession({ code: CODE, visionRadius: 700, now: () => 0, randomId: sequentialIds() })
  let world: HostWorld = { open: { sceneId: 'cena-mansao', name: 'Mansão', map: mansao() }, background: [] }
  for (const [clientId, nome, ficha] of [
    ['c1', 'Diego', 'diego'],
    ['c2', 'Bia', 'bia'],
  ] as const) {
    const joined = s.handleMessage(clientId, { type: 'join', code: CODE, name: nome }, world).outbound[0]?.msg
    if (joined?.type !== 'welcome') throw new Error('esperava welcome')
    s.assignToken(joined.playerId, ficha)
  }
  s.broadcast(world)
  const achar = (id: string) => world.open.map.tokens.find((t) => t.id === id) ?? token(id, 0, 0)
  return {
    s,
    get world() {
      return world
    },
    aplicar(result: HostResult) {
      if (result.applyItems === undefined) throw new Error('esperava applyItems')
      world = { ...world, open: { ...world.open, map: applyItemChange(world.open.map, result.applyItems) } }
    },
    mochila: (id: string) => carriedItemsOf(achar(id)).map((item) => `${item.nome} ×${quantidadeDe(item)}`),
    moedas: (id: string) => moedasDe(achar(id)),
  }
}

describe('o NPC entrega ao jogador encostado (N2)', () => {
  it('da mochila do NPC: a Barra sai da Zulmira, entra no Diego e só o Diego lê o aviso com o desenho', () => {
    const m = mesa()
    expect(m.s.alvosDaEntregaDoNpc('zulmira', m.world)).toEqual([{ tokenId: 'diego', nome: 'nome-diego', jogador: 'Diego' }])

    const longe = m.s.entregarDoNpc({ npcTokenId: 'zulmira', paraTokenId: 'bia', origem: { de: 'mochila', vagaId: 'v-ouro', quantidade: 1 } }, m.world)
    expect(longe.recusa).toBe('Encoste a ficha do jogador em Zulmira 2 para entregar.')
    expect(longe.applyItems).toBeUndefined()

    const entregue = m.s.entregarDoNpc({ npcTokenId: 'zulmira', paraTokenId: 'diego', origem: { de: 'mochila', vagaId: 'v-ouro', quantidade: 1 } }, m.world)
    expect(entregue.recusa).toBeUndefined()
    expect(entregue.avisosDaEntrega).toEqual([{ clientId: 'c1', msg: { type: 'troca.entregue', quem: 'Zulmira 2', verbo: 'entregou', oQue: 'Barra de Ouro', imagem: 'midia:ouro1234' } }])
    m.aplicar(entregue)
    expect(m.mochila('zulmira')).toEqual(['Barra de Ouro ×1'])
    expect(m.mochila('diego')).toEqual(['Barra de Ouro ×1'])
  })

  it('do Acervo nasce novo (o NPC não perde nada); as moedas saem da bolsa dele pelo mesmo caminho', () => {
    const m = mesa()
    const doAcervo = m.s.entregarDoNpc({ npcTokenId: 'zulmira', paraTokenId: 'diego', origem: { de: 'acervo', item: { nome: 'Poção', itemId: 'acervo-pocao', empilhavel: true }, quantidade: 3 } }, m.world)
    expect(doAcervo.avisosDaEntrega).toEqual([{ clientId: 'c1', msg: { type: 'troca.entregue', quem: 'Zulmira 2', verbo: 'entregou', oQue: 'Poção ×3' } }])
    m.aplicar(doAcervo)
    expect(m.mochila('diego')).toEqual(['Poção ×3'])
    expect(m.mochila('zulmira')).toEqual(['Barra de Ouro ×2'])

    const pagou = m.s.entregarDoNpc({ npcTokenId: 'zulmira', paraTokenId: 'diego', origem: { de: 'moedas', moedas: 4 } }, m.world)
    expect(pagou.avisosDaEntrega?.[0]?.msg).toEqual({ type: 'troca.entregue', quem: 'Zulmira 2', verbo: 'pagou', oQue: '4 moedas' })
    m.aplicar(pagou)
    expect([m.moedas('zulmira'), m.moedas('diego')]).toEqual([5, 4])
  })

  it('o "Dar a…" da ficha do mestre a uma ficha de jogador avisa só o dono dela, pelo nome que a mesa mostra', () => {
    const m = mesa()
    const map = m.world.open.map
    const comFichas: HostWorld = { ...m.world, open: { ...m.world.open, map: { ...map, tokens: map.tokens.map((t) => ({ ...t, characterId: `p-${t.id}` })) } } }
    const aviso = m.s.avisarEntregaDaFicha({ dePersonagemId: 'p-zulmira', paraPersonagemId: 'p-diego', oQue: 'Faca' }, comFichas)
    expect(aviso.avisosDaEntrega).toEqual([{ clientId: 'c1', msg: { type: 'troca.entregue', quem: 'Zulmira 2', verbo: 'entregou', oQue: 'Faca' } }])
  })
})
