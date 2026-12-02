import { describe, expect, it } from 'vitest'
import { buildPin, createEmptyMap } from '../lib/mapFactory'
import type { MapData, Pin, Token } from '../types/map'
import {
  CONDITION_WORDS,
  INVENTORY_COLUMNS,
  INVENTORY_MIN_SLOTS,
  emptySlotCount,
  gridMove,
  inventoryCharacters,
  inventoryCondition,
  inventorySlots,
  itemGlyph,
  payerFor,
  rememberItemTexts,
  slotDescription,
  slotFallbackLine,
  stableSlotOrder,
  type ItemTexts,
} from './inventario'

/**
 * INVENTÁRIO ESTILO RESIDENT EVIL — as regras puras da tela: a condição sai
 * SÓ do que o jogador já recebe (a proporção da vida, quando o mestre mostra),
 * a grade junta itens de mesmo nome com a quantidade, e as setas andam de vaga
 * em vaga numa grade de 4 colunas.
 */

const FOTO = 'data:image/png;base64,iVBORw0KGgo='

function ficha(id: string, name: string, x: number, extra: Partial<Token> = {}): Token {
  return { id, characterId: null, name, x, y: 100, size: 1, image: null, ...extra }
}

function mapa(tokens: Token[]): MapData {
  return { ...createEmptyMap('m1', '', 12, 6, 50), tokens }
}

describe('inventoryCondition: Bem, Cuidado, Perigo, ou oculta', () => {
  it('sem vida no recorte (o mestre esconde) a condição é oculta, nunca um palpite', () => {
    expect(inventoryCondition(ficha('a', 'Jill', 100))).toEqual({ kind: 'hidden' })
    expect(inventoryCondition(ficha('a', 'Jill', 100, { health: null }))).toEqual({ kind: 'hidden' })
  })

  it('vida que chegou sem a marca de "jogadores veem" também fica oculta', () => {
    expect(inventoryCondition(ficha('a', 'Jill', 100, { health: { current: 90, max: 100, shownToPlayers: false } }))).toEqual({ kind: 'hidden' })
  })

  it('os cortes são os mesmos da barra sob a ficha: acima de 50% bem, até 50% cuidado, até 25% perigo', () => {
    const com = (current: number) => inventoryCondition(ficha('a', 'Jill', 100, { health: { current, max: 100, shownToPlayers: true } }))
    expect(com(100)).toEqual({ kind: 'known', state: 'fine' })
    expect(com(51)).toEqual({ kind: 'known', state: 'fine' })
    expect(com(50)).toEqual({ kind: 'known', state: 'caution' })
    expect(com(26)).toEqual({ kind: 'known', state: 'caution' })
    expect(com(25)).toEqual({ kind: 'known', state: 'danger' })
    expect(com(0)).toEqual({ kind: 'known', state: 'danger' })
  })

  it('as palavras são as do RE em português', () => {
    expect(CONDITION_WORDS).toEqual({ fine: 'Bem', caution: 'Cuidado', danger: 'Perigo' })
  })
})

describe('inventorySlots: a bolsa primeiro, depois os itens juntados por nome', () => {
  it('itens de mesmo nome viram uma vaga com a quantidade e os ids na ordem em que chegaram', () => {
    const slots = inventorySlots(
      ficha('a', 'Jill', 100, {
        moedas: 15,
        mochila: [
          { id: 'erva-1', nome: 'Erva verde' },
          { id: 'chave-1', nome: 'Chave do Escudo' },
          { id: 'erva-2', nome: 'Erva verde' },
        ],
      }),
    )
    expect(slots.map((s) => [s.kind, s.nome, s.quantidade, s.itemIds])).toEqual([
      ['moedas', 'Moedas', 15, []],
      ['item', 'Erva verde', 2, ['erva-1', 'erva-2']],
      ['item', 'Chave do Escudo', 1, ['chave-1']],
    ])
    expect(new Set(slots.map((s) => s.key)).size).toBe(3)
  })

  it('sem moedas não há vaga de bolsa; sem nada, a lista é vazia', () => {
    expect(inventorySlots(ficha('a', 'Jill', 100, { mochila: [{ id: 'x', nome: 'Faca' }] })).map((s) => s.kind)).toEqual(['item'])
    expect(inventorySlots(ficha('a', 'Jill', 100, { moedas: 0 }))).toEqual([])
    expect(inventorySlots(ficha('a', 'Jill', 100))).toEqual([])
  })
})

describe('stableSlotOrder: quem já está na grade não sai do lugar', () => {
  const ERVA_1 = { id: 'erva-1', nome: 'Erva verde' }
  const ERVA_2 = { id: 'erva-2', nome: 'Erva verde' }
  const CHAVE = { id: 'chave-1', nome: 'Chave do Escudo' }
  const FACA = { id: 'faca-1', nome: 'Faca' }

  const vagas = (extra: Partial<Token>) => inventorySlots(ficha('a', 'Jill', 100, extra))
  const nomes = (slots: { nome: string }[]) => slots.map((s) => s.nome)
  const chaves = (slots: { key: string }[]) => slots.map((s) => s.key)

  it('sem ordem lembrada (a primeira vez), vale a ordem natural', () => {
    const agora = vagas({ moedas: 15, mochila: [ERVA_1, CHAVE] })
    expect(stableSlotOrder(undefined, agora)).toEqual(agora)
  })

  it('moedas que chegam entram no fim, sem empurrar os itens para a direita', () => {
    const antes = vagas({ mochila: [ERVA_1, CHAVE] })
    const agora = vagas({ moedas: 5, mochila: [ERVA_1, CHAVE] })
    expect(nomes(agora)).toEqual(['Moedas', 'Erva verde', 'Chave do Escudo'])
    expect(nomes(stableSlotOrder(chaves(antes), agora))).toEqual(['Erva verde', 'Chave do Escudo', 'Moedas'])
  })

  it('dar a primeira de duas Ervas não manda a Erva para depois da Chave; a vaga traz a quantidade nova', () => {
    const antes = vagas({ mochila: [ERVA_1, CHAVE, ERVA_2] })
    const agora = vagas({ mochila: [CHAVE, ERVA_2] })
    expect(nomes(agora)).toEqual(['Chave do Escudo', 'Erva verde'])
    const mostrada = stableSlotOrder(chaves(antes), agora)
    expect(mostrada.map((s) => [s.nome, s.quantidade, s.itemIds])).toEqual([
      ['Erva verde', 1, ['erva-2']],
      ['Chave do Escudo', 1, ['chave-1']],
    ])
  })

  it('quem saiu libera o lugar: a grade fecha o vão e os outros seguem na mesma ordem', () => {
    const lembrada = ['item:Chave do Escudo', 'item:Erva verde', 'item:Faca']
    const agora = vagas({ mochila: [FACA, ERVA_2] })
    expect(nomes(stableSlotOrder(lembrada, agora))).toEqual(['Erva verde', 'Faca'])
  })

  it('a bolsa gasta até zero sai; moedas que voltam entram no fim, como item novo', () => {
    const antes = vagas({ moedas: 3, mochila: [CHAVE, FACA] })
    const semMoedas = stableSlotOrder(chaves(antes), vagas({ mochila: [CHAVE, FACA] }))
    expect(nomes(semMoedas)).toEqual(['Chave do Escudo', 'Faca'])
    const deVolta = stableSlotOrder(chaves(semMoedas), vagas({ moedas: 2, mochila: [CHAVE, FACA] }))
    expect(nomes(deVolta)).toEqual(['Chave do Escudo', 'Faca', 'Moedas'])
  })

  it('vários novos de uma vez entram no fim, na ordem natural entre eles', () => {
    const antes = vagas({ mochila: [CHAVE] })
    const agora = vagas({ moedas: 4, mochila: [CHAVE, FACA, ERVA_1] })
    expect(nomes(stableSlotOrder(chaves(antes), agora))).toEqual(['Chave do Escudo', 'Moedas', 'Faca', 'Erva verde'])
  })

  it('aplicar de novo com a própria ordem não muda nada', () => {
    const antes = vagas({ mochila: [ERVA_1, CHAVE] })
    const mostrada = stableSlotOrder(chaves(antes), vagas({ moedas: 5, mochila: [CHAVE, ERVA_2, FACA] }))
    expect(stableSlotOrder(chaves(mostrada), mostrada)).toEqual(mostrada)
  })
})

describe('itemGlyph: o desenho da vaga sai do nome', () => {
  it.each([
    ['Chave do Escudo', 'chave'],
    ['Erva verde', 'erva'],
    ['Poção de cura', 'frasco'],
    ['Carta da mãe', 'papel'],
    ['Mapa do esgoto', 'papel'],
    ['Faca de combate', 'arma'],
    // Desenhos de valor e de luz (01/12/2026, Comigo em grade): o anel deixou de ser a caixa genérica.
    ['Anel de prata', 'joia'],
    ['Tocha', 'tocha'],
    ['Barra de Ouro', 'barra'],
    ['Barraca de lona', 'item'],
    ['Escudo de madeira', 'armadura'],
    ['Corda', 'item'],
  ])('%s → %s', (nome, glifo) => {
    expect(itemGlyph(nome)).toBe(glifo)
  })
})

describe('grade de 4 colunas', () => {
  // A mochila do jogador tem 16 vagas desde a E5a dos itens (92dddb9e3, 26/11/2026, docs/design/itens-rework/PLANO.md:
  // "grade de 16 vagas"); o teste ainda dizia 8, o mínimo de antes.
  it('vagas vazias completam a fileira e a grade nunca tem menos de 16', () => {
    expect(INVENTORY_COLUMNS).toBe(4)
    expect(INVENTORY_MIN_SLOTS).toBe(16)
    expect(emptySlotCount(0)).toBe(16)
    expect(emptySlotCount(3)).toBe(13)
    expect(emptySlotCount(16)).toBe(0)
    expect(emptySlotCount(17)).toBe(3)
  })

  it('setas andam de vaga em vaga; sem vaga embaixo, fica onde está', () => {
    expect(gridMove(0, 'ArrowRight', 6, false)).toBe(1)
    expect(gridMove(3, 'ArrowRight', 6, false)).toBe(4)
    expect(gridMove(5, 'ArrowRight', 6, false)).toBe(5)
    expect(gridMove(4, 'ArrowLeft', 6, false)).toBe(3)
    expect(gridMove(0, 'ArrowLeft', 6, false)).toBe(0)
    expect(gridMove(1, 'ArrowDown', 6, false)).toBe(5)
    expect(gridMove(2, 'ArrowDown', 6, false)).toBe(2)
    expect(gridMove(5, 'ArrowUp', 6, false)).toBe(1)
    expect(gridMove(1, 'ArrowUp', 6, false)).toBe(1)
  })

  it('Home e End vão às pontas da fileira; com Ctrl, às pontas da grade', () => {
    expect(gridMove(6, 'Home', 7, false)).toBe(4)
    expect(gridMove(4, 'End', 6, false)).toBe(5)
    expect(gridMove(1, 'End', 6, false)).toBe(3)
    expect(gridMove(5, 'Home', 6, true)).toBe(0)
    expect(gridMove(0, 'End', 6, true)).toBe(5)
  })

  it('outra tecla não é da grade', () => {
    expect(gridMove(0, 'a', 6, false)).toBeNull()
    expect(gridMove(0, 'Enter', 6, false)).toBeNull()
  })
})

/**
 * O VISOR DO ITEM: o texto que o mestre escreveu no pino. O "Pegar" põe na
 * mochila um item com o MESMO id do pino (e tira o pino do mapa), e a mochila
 * que chega ao jogador é só `{ id, nome }` — então a descrição fica na memória
 * do cliente, lida enquanto o pino estava à vista, e volta pelo id do item.
 */
describe('o texto do item no visor: o do mestre, ou um útil pelo tipo', () => {
  const NADA: ItemTexts = new Map()
  const pino = (id: string, extra: Partial<Pin> = {}): Pin => ({ ...buildPin(id, { x: 100, y: 100 }, 'exclamacao'), ...extra })
  const chaveLida = pino('chave-1', { description: 'Uma chave pesada, com um escudo gravado.', item: { nome: 'Chave do Escudo' } })

  it('guarda a descrição dos pinos de ITEM pelo id do pino, aparada; pino que só se lê e passagem ficam de fora', () => {
    const memoria = rememberItemTexts(NADA, [
      { ...chaveLida, description: '  Uma chave pesada, com um escudo gravado.\n' },
      pino('placa', { description: 'Bem-vindo à vila.' }),
      pino('porta', { kind: 'viagem', description: 'Uma porta de ferro.', item: { nome: 'Porta' } }),
      pino('balde', { description: '   ', item: { nome: 'Balde' } }),
    ])
    expect([...memoria]).toEqual([['chave-1', 'Uma chave pesada, com um escudo gravado.']])
  })

  it('o que o jogador já leu fica: o pino visto de longe (sem texto) e o devolvido ao chão sem texto não apagam', () => {
    const lida = rememberItemTexts(NADA, [chaveLida])
    const deLonge = rememberItemTexts(lida, [{ ...chaveLida, description: '', longe: true }])
    expect(deLonge).toBe(lida)
    expect(deLonge.get('chave-1')).toBe('Uma chave pesada, com um escudo gravado.')
  })

  it('o mestre reescreveu: o texto novo vale, sem mexer na memória antiga', () => {
    const lida = rememberItemTexts(NADA, [chaveLida])
    const nova = rememberItemTexts(lida, [{ ...chaveLida, description: 'A chave, agora enferrujada.' }])
    expect(nova.get('chave-1')).toBe('A chave, agora enferrujada.')
    expect(lida.get('chave-1')).toBe('Uma chave pesada, com um escudo gravado.')
  })

  it('nada novo: a MESMA memória, para a tela não redesenhar à toa', () => {
    const lida = rememberItemTexts(NADA, [chaveLida])
    expect(rememberItemTexts(lida, [chaveLida])).toBe(lida)
    expect(rememberItemTexts(lida, [])).toBe(lida)
  })

  it('slotDescription: o texto do mestre de qualquer item da vaga; a bolsa e o item sem texto não têm', () => {
    const [bolsa, erva, chave] = inventorySlots(
      ficha('a', 'Jill', 100, {
        moedas: 3,
        mochila: [
          { id: 'e1', nome: 'Erva verde' },
          { id: 'e2', nome: 'Erva verde' },
          { id: 'c1', nome: 'Chave' },
        ],
      }),
    )
    const memoria = rememberItemTexts(NADA, [pino('e2', { description: 'Cura um ferimento leve.', item: { nome: 'Erva verde' } })])
    expect(slotDescription(erva, memoria)).toBe('Cura um ferimento leve.')
    expect(slotDescription(chave, memoria)).toBeNull()
    expect(slotDescription(bolsa, memoria)).toBeNull()
  })

  it('slotFallbackLine: sem o texto do mestre, o que dá para fazer com o item — pelo tipo e pela quantidade', () => {
    const vagas = inventorySlots(
      ficha('a', 'Jill', 100, {
        moedas: 15,
        mochila: [
          { id: 'e1', nome: 'Erva verde' },
          { id: 'e2', nome: 'Erva verde' },
          { id: 'c1', nome: 'Chave do Escudo' },
          { id: 'm1', nome: 'Mapa do esgoto' },
          { id: 'f1', nome: 'Faca de combate' },
          { id: 'p1', nome: 'Poção de cura' },
          { id: 'i1', nome: 'Isqueiro' },
        ],
      }),
    )
    const linha = (nome: string) => {
      const vaga = vagas.find((v) => v.nome === nome)
      if (vaga === undefined) throw new Error(`sem a vaga ${nome}`)
      return slotFallbackLine(vaga)
    }
    expect(linha('Moedas')).toBe('15 moedas para pagar um colega ou oferecer numa troca.')
    expect(linha('Erva verde')).toBe('2 unidades. Para usar, avise o mestre: o efeito é com ele.')
    expect(linha('Chave do Escudo')).toBe('Se for a chave certa, abre uma passagem trancada: encoste a ficha nela e use pelo cartão da passagem.')
    expect(linha('Mapa do esgoto')).toBe('Para ler o que está escrito, peça ao mestre.')
    expect(linha('Faca de combate')).toBe('Para atacar, avise o mestre: o dano é com ele.')
    expect(linha('Poção de cura')).toBe('Para usar, avise o mestre: o efeito é com ele.')
    expect(linha('Isqueiro')).toBe('Para usar, diga ao mestre o que quer fazer com ele.')
  })

  it('nunca a linha genérica "na sua mochila": o retrato já diz de quem é', () => {
    const vagas = inventorySlots(ficha('a', 'Jill', 100, { moedas: 1, mochila: [{ id: 'x', nome: 'Coisa' }, { id: 'y', nome: 'Coisa' }] }))
    for (const vaga of vagas) expect(slotFallbackLine(vaga)).not.toMatch(/mochila|bolsa/i)
    expect(slotFallbackLine(vagas[0])).toBe('1 moeda para pagar um colega ou oferecer numa troca.')
  })
})

describe('inventoryCharacters: só as fichas do próprio jogador, com o que ele já recebe', () => {
  const jill = ficha('jill', 'Jill', 100, {
    imageData: FOTO,
    color: '#ff8800',
    health: { current: 40, max: 100, shownToPlayers: true },
    conditions: ['envenenado'],
    moedas: 15,
    mochila: [{ id: 'chave-1', nome: 'Chave do Escudo' }],
  })
  const diego = ficha('diego', 'Diego', 150)
  const npc = ficha('guarda', 'Guarda', 150, { y: 150 })
  const longe = ficha('bruno', 'Bruno', 500)
  const carlos = ficha('carlos', 'Carlos', 600, { emprestada: true })

  it('uma entrada por ficha dele que está no mapa, a própria primeiro', () => {
    const lista = inventoryCharacters(mapa([carlos, jill, diego, npc, longe]), ['carlos', 'jill', 'sumida'], ['diego', 'bruno'], '#4ea1ff')
    expect(lista.map((c) => [c.tokenId, c.editable])).toEqual([
      ['jill', true],
      ['carlos', false],
    ])
  })

  it('foto, cor, condição, condições de mesa, vagas e bolsa vêm da ficha que chegou', () => {
    const [eu] = inventoryCharacters(mapa([jill, diego]), ['jill'], ['diego'], '#4ea1ff')
    expect(eu.name).toBe('Jill')
    expect(eu.photo).toBe(FOTO)
    expect(eu.color).toBe('#ff8800')
    expect(eu.condition).toEqual({ kind: 'known', state: 'caution' })
    expect(eu.conditions).toEqual(['envenenado'])
    expect(eu.moedas).toBe(15)
    expect(eu.slots.map((s) => s.nome)).toEqual(['Moedas', 'Chave do Escudo'])
  })

  it('sem foto nem cor: foto nula e a cor de "este é o seu"', () => {
    const [eu] = inventoryCharacters(mapa([ficha('jill', 'Jill', 100)]), ['jill'], [], '#4ea1ff')
    expect(eu.photo).toBeNull()
    expect(eu.color).toBe('#4ea1ff')
    expect(eu.condition).toEqual({ kind: 'hidden' })
  })

  // N1 da troca com NPC (pedido do dono de 02/12, revoga a "decisão 2"): o NPC encostado entra depois dos colegas.
  it('colegas são fichas de OUTROS jogadores encostadas NESTA ficha, e depois os NPCs encostados; colega longe fica de fora', () => {
    const [eu] = inventoryCharacters(mapa([jill, diego, npc, longe]), ['jill'], ['diego', 'bruno'], '#4ea1ff')
    const perto = eu.colleagues.map((c) => c.tokenId)
    expect(perto[0]).toBe('diego')
    expect(perto).not.toContain('bruno')
    expect(eu.colleagues.every((c) => (c.tokenId === 'diego' ? c.npc === undefined : c.npc === true))).toBe(true)
  })

  it('SEGURANÇA: nada de pontos de vida sai daqui — só o estado', () => {
    const [eu] = inventoryCharacters(mapa([jill]), ['jill'], [], '#4ea1ff')
    expect(eu).not.toHaveProperty('health')
    expect(JSON.stringify(eu)).not.toMatch(/"current"|"max"|shownToPlayers/)
  })
})

describe('quem paga o "Pagar a…": a mesma escolha do host', () => {
  // O host (`handleCoinsGive`, net/hostSession.ts) cobra da PRIMEIRA ficha do
  // jogador, na ordem do mapa, encostada no colega e com moedas bastantes — o
  // `coins.give` não diz de qual ficha sai. Aqui: o ajudante Carlos (20)
  // vem ANTES da Jill (5) no mapa, e os dois encostam no Diego.
  const carlos = ficha('carlos', 'Carlos', 100, { y: 150, emprestada: true, moedas: 20 })
  const jill = ficha('jill', 'Jill', 100, { moedas: 5 })
  const diego = ficha('diego', 'Diego', 150, { y: 125 })

  function colegaDaJill(tokens: Token[]) {
    const eu = inventoryCharacters(mapa(tokens), ['jill', 'carlos'], ['diego'], '#4ea1ff').find((c) => c.tokenId === 'jill')
    const colega = eu?.colleagues[0]
    if (colega === undefined) throw new Error('a Jill deveria ter o Diego como colega')
    return colega
  }

  it('cada colega traz as fichas DELE que o pagam, na ordem do mapa — também as que não são a aberta', () => {
    expect(colegaDaJill([carlos, jill, diego]).payers).toEqual([
      { tokenId: 'carlos', name: 'Carlos', editable: false, moedas: 20 },
      { tokenId: 'jill', name: 'Jill', editable: true, moedas: 5 },
    ])
  })

  it('paga a primeira com o bastante; sem ninguém com o bastante, ninguém paga', () => {
    expect(payerFor(colegaDaJill([carlos, jill, diego]), 3)?.tokenId).toBe('carlos')
    expect(payerFor(colegaDaJill([carlos, jill, diego]), 21)).toBeUndefined()
    expect(payerFor(colegaDaJill([{ ...carlos, moedas: 2 }, jill, diego]), 3)?.tokenId).toBe('jill')
  })
})
