import { describe, expect, it } from 'vitest'
import {
  accountDeviceFailedText,
  accountJoinText,
  doacaoLine,
  doorKeyLine,
  doorRequestLine,
  frozenTravelLine,
  hideRequestLine,
  itemRequestLine,
  linhaDoPedidoAoNpc,
  namedJoinText,
  namedTakenText,
  noTokenText,
  pinKeyLine,
  purchaseRequestLine,
  secretCheckAnswerText,
  tradeOfferLine,
  tradeUpdateLine,
} from './hostBridge'

// Caracterização (Fase 3): prende as linhas da Caixa do mestre antes de saírem do hostBridge.ts.
describe('textos da ponte do mestre', () => {
  it('contas e entrada pelo nome', () => {
    expect(accountDeviceFailedText('Ana')).toMatchInlineSnapshot(`"Ana entrou, mas não deu para lembrar o aparelho: da próxima vez, o PIN de novo."`)
    expect(accountJoinText('Ana', [])).toMatchInlineSnapshot(`"Ana entrou com a conta."`)
    expect(accountJoinText('Ana', ['Rufo', 'Enzo'])).toMatchInlineSnapshot(`"Ana entrou com a conta e recebeu Rufo, Enzo."`)
    expect(namedJoinText('beto', ['Bruno Ferrolho'])).toMatchInlineSnapshot(`"beto entrou com Bruno Ferrolho."`)
    expect(namedTakenText('beto', ['Bruno Ferrolho', 'Cavalo'])).toMatchInlineSnapshot(`"Outro beto já está com a ficha de Bruno Ferrolho, Cavalo."`)
    expect(noTokenText([{ personagemId: 'p1', nome: 'Bruno' }, { personagemId: 'p2', nome: 'Caio' }])).toMatchInlineSnapshot(`"Bruno, Caio entrou sem token neste mapa."`)
  })

  it('doação, loja e troca', () => {
    expect(doacaoLine({ de: 'Ana', para: 'Bruno', verbo: 'deu', oQue: 'Faca' })).toMatchInlineSnapshot(`"Ana deu Faca a Bruno"`)
    expect(doacaoLine({ de: 'Ana', para: 'Bruno', verbo: 'pagou', oQue: '3 moedas', sceneName: 'Mansão' })).toMatchInlineSnapshot(`"Ana pagou 3 moedas a Bruno em Mansão"`)
    const compra = { requestId: 'r1', playerId: 'p1', playerName: 'Ana', pinLabel: 'Botica', itemName: 'Xarope', preco: ' 50 berries ' }
    expect(purchaseRequestLine(compra)).toMatchInlineSnapshot(`"Ana quer Xarope (50 berries) em Botica"`)
    expect(purchaseRequestLine({ ...compra, preco: '  ', sceneName: 'Mercado' })).toMatchInlineSnapshot(`"Ana quer Xarope em Botica, Mercado"`)
    const troca = { offerId: 'o1', playerName: 'Bruno', de: 'Zulmira', oferta: 'Xarope', pedido: 'Faca e 3 moedas' }
    expect(tradeUpdateLine({ ...troca, kind: 'accepted' })).toMatchInlineSnapshot(`"Bruno aceitou a troca com Zulmira: deu Faca e 3 moedas por Xarope"`)
    expect(tradeUpdateLine({ ...troca, kind: 'refused' })).toMatchInlineSnapshot(`"Bruno recusou a troca com Zulmira"`)
    expect(tradeUpdateLine({ ...troca, kind: 'countered' })).toMatchInlineSnapshot(`"Bruno contrapropõe a Zulmira: Faca e 3 moedas por Xarope"`)
    expect(tradeUpdateLine({ ...troca, kind: 'failed' })).toMatchInlineSnapshot(`"A troca de Bruno com Zulmira não deu: faltou o que pagar"`)
    expect(tradeOfferLine('Bruno', 'Zulmira', 'Xarope', 'Faca e 3 moedas')).toMatchInlineSnapshot(`"Oferta a Bruno (Zulmira): Xarope por Faca e 3 moedas"`)
  })

  it('pedidos de item, NPC, esconder e porta', () => {
    expect(itemRequestLine({ requestId: 'r1', playerId: 'p1', playerName: 'Diego', itemName: 'Chave do Escudo' })).toMatchInlineSnapshot(`"Diego quer pegar Chave do Escudo"`)
    expect(itemRequestLine({ requestId: 'r1', playerId: 'p1', playerName: 'Diego', itemName: 'Flecha', quantidade: 20, sceneName: 'Mansão' })).toMatchInlineSnapshot(`"Diego quer pegar Flecha (20) em Mansão"`)
    const pedido = { requestId: 'r2', playerName: 'Bia', deNome: 'Lara', paraNome: 'Hector 2', verbo: 'dar' as const, oQue: 'Barra de Ouro ×2' } // as const: só fixa o literal 'dar' do tipo, sem cast
    expect(linhaDoPedidoAoNpc(pedido)).toMatchInlineSnapshot(`"Bia (Lara) quer dar Barra de Ouro ×2 a Hector 2"`)
    expect(linhaDoPedidoAoNpc({ ...pedido, deNome: 'Bia', verbo: 'pagar', oQue: '3 moedas', sceneName: 'Porto' })).toMatchInlineSnapshot(`"Bia quer pagar 3 moedas a Hector 2 em Porto"`)
    expect(hideRequestLine({ requestId: 'r3', playerId: 'p1', playerName: 'Duda', tokenName: '' })).toMatchInlineSnapshot(`"Duda quer se esconder"`)
    expect(hideRequestLine({ requestId: 'r3', playerId: 'p1', playerName: 'Duda', tokenName: 'Cavalo', sceneName: 'Porto' })).toMatchInlineSnapshot(`"Duda quer esconder Cavalo em Porto"`)
    const porta = { requestId: 'r4', playerId: 'p1', playerName: 'Ryoko' }
    expect(doorRequestLine({ ...porta, how: 'ask' })).toMatchInlineSnapshot(`"Ryoko quer abrir a porta"`)
    expect(doorRequestLine({ ...porta, how: 'ask', tokenName: 'Rufo', texto: 'bato três vezes', sceneName: 'Mansão' })).toMatchInlineSnapshot(`"Rufo, na porta trancada em Mansão: "bato três vezes""`)
    expect(doorRequestLine({ ...porta, how: 'force' })).toMatchInlineSnapshot(`"Ryoko tenta forçar a porta"`)
    expect(doorRequestLine({ ...porta, how: 'knock', sceneName: 'Mansão' })).toMatchInlineSnapshot(`"Ryoko bate na porta em Mansão"`)
    expect(doorRequestLine({ ...porta, how: 'key' })).toMatchInlineSnapshot(`"Ryoko tenta usar uma chave na porta"`)
  })

  it('chaves, ficha congelada e teste secreto', () => {
    expect(doorKeyLine({ playerId: 'p1', playerName: 'Diego', itemName: 'Chave do Escudo' })).toMatchInlineSnapshot(`"Diego abriu uma porta com Chave do Escudo"`)
    expect(doorKeyLine({ playerId: 'p1', playerName: 'Diego', itemName: 'Chave do Escudo', sceneName: 'Mansão' })).toMatchInlineSnapshot(`"Diego abriu uma porta com Chave do Escudo em Mansão"`)
    expect(pinKeyLine({ playerId: 'p1', playerName: 'Diego', itemName: 'Chave do Escudo', pinLabel: 'Portão do cemitério' })).toMatchInlineSnapshot(`"Diego abriu Portão do cemitério com Chave do Escudo"`)
    expect(frozenTravelLine({ requestId: 'r5', playerId: 'p1', playerName: 'Ana' })).toMatchInlineSnapshot(`"Pedido de Ana retirado: ficha congelada"`)
    expect(secretCheckAnswerText('Ana', 'Percepção', 14)).toMatchInlineSnapshot(`"Ana — Percepção: 14"`)
  })
})
