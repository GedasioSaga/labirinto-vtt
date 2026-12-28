/** O MESTRE EDITA A MOCHILA (pedido de 16/11/2026): o "Editar" da vaga e o Desfazer dele, sobre a mochila de agora. */
import { describe, expect, it } from 'vitest'
import type { CarriedItem } from '../../types/map'
import { escondido, ITEM_DESCONHECIDO } from '../../regras/nomeDoVerbete'
import { ITEM_QUANTIDADE_MAX } from '../items'
import { mochilaComAVagaEditada, mochilaSemAMudanca } from './editarVaga'

const POCAO: CarriedItem = { id: 'vaga_pocao', nome: 'Poção', itemId: 'item_pocao', imagem: 'midia:abc', categoria: 'Consumível', empilhavel: true, quantidade: 2 }
const CORDA: CarriedItem = { id: 'vaga_corda', nome: 'Corda' }

describe('o Editar da vaga', () => {
  it('troca quantidade, nome, preço e descrição (o item do Acervo e a imagem ficam); o Desfazer volta a vaga no lugar, sem mexer no resto', () => {
    const editada = mochilaComAVagaEditada([CORDA, POCAO], POCAO.id, { nome: '  Poção grande ', descricao: 'Cura 50.', categoria: 'Consumível', preco: 120, quantidade: 5 })
    expect(editada).toEqual([CORDA, { id: 'vaga_pocao', nome: 'Poção grande', itemId: 'item_pocao', imagem: 'midia:abc', descricao: 'Cura 50.', categoria: 'Consumível', preco: 120, quantidade: 5, empilhavel: true }])
    // Outra vaga entrou depois do Editar: o Desfazer só devolve a Poção.
    const depois = [...(editada ?? []), { id: 'vaga_nova', nome: 'Mapa' }]
    expect(mochilaSemAMudanca(depois, POCAO.id, POCAO)).toEqual([CORDA, POCAO, { id: 'vaga_nova', nome: 'Mapa' }])

    // Do verbete mostrado só com o nome e o retrato: o que o mestre escreve continua só dele, e outro nome não leva o texto junto.
    const LUNETA: CarriedItem = { id: 'vaga_luneta', nome: 'Luneta', imagem: 'midia:abc', doVerbete: { verbeteId: 'vb', aindaOculto: { descricao: 'Mostra o fundo do mar.', categoria: 'Relíquia' } } }
    const mudanca = { nome: 'Luneta', descricao: 'Mostra o porto.', categoria: 'Relíquia', preco: 90, quantidade: 1 }
    expect(mochilaComAVagaEditada([LUNETA], LUNETA.id, mudanca)).toEqual([{ ...LUNETA, doVerbete: { verbeteId: 'vb', aindaOculto: { descricao: 'Mostra o porto.', categoria: 'Relíquia', preco: 90 } } }])
    expect(mochilaComAVagaEditada([LUNETA], LUNETA.id, { ...mudanca, nome: 'Tubo velho', descricao: 'Mostra o fundo do mar.' })).toEqual([{ id: 'vaga_luneta', nome: 'Tubo velho', imagem: 'midia:abc', preco: 90, doVerbete: { verbeteId: 'vb', solto: {} } }])
  })

  it('mudar só a quantidade não tira nada da poção; do verbete oculto, outro nome não leva o que o item é', () => {
    const COMPLETA: CarriedItem = {
      ...POCAO,
      descricao: 'Vermelha.',
      preco: 100,
      efeito: { mecanica: { v: 1, pecas: [] }, gasta: 'um', onde: 'sempre' },
      efeitoResumo: 'Cura 50 de vida.',
      requisitos: { v: 1, requisitos: [{ atributo: 'forca', minimo: 2 }] },
      armaPadrao: true,
    }
    const mudanca = { nome: 'Poção', descricao: 'Vermelha.', categoria: 'Consumível', preco: 100, quantidade: 5 }
    expect(mochilaComAVagaEditada([COMPLETA], COMPLETA.id, mudanca)).toEqual([{ ...COMPLETA, quantidade: 5 }])

    // Oculto: ficam a pilha e a luz; o texto, o efeito e a imagem não vão com o nome novo, e o Acervo não os devolve depois.
    const { id, ...dela } = COMPLETA
    const luz = { cor: '#ffcc88', alcanceEmCasas: 3, forca: 0.5 }
    const oculta: CarriedItem = { id, ...escondido({ ...dela, itemId: 'item_verbete_vb', luz }, 'vb') }
    const emBranco = { ...mudanca, descricao: '', categoria: '', preco: null }
    const frasco: CarriedItem = { id, nome: 'Frasco sujo', quantidade: 5, empilhavel: true, luz, armaPadrao: true, doVerbete: { verbeteId: 'vb', solto: { peca: 'item_verbete_vb' } } }
    expect(mochilaComAVagaEditada([oculta], id, { ...emBranco, nome: 'Frasco sujo' })).toEqual([frasco])
    // Outro nome depois, e o texto que o mestre escreveu nele: é dele, e o puzzle continua sabendo que peça é.
    expect(mochilaComAVagaEditada([frasco], id, { ...emBranco, nome: 'Frasco limpo', descricao: 'Lavado.' })).toEqual([{ ...frasco, nome: 'Frasco limpo', descricao: 'Lavado.' }])
    expect(mochilaComAVagaEditada([oculta], id, { ...emBranco, nome: ITEM_DESCONHECIDO })).toEqual([{ ...oculta, quantidade: 5, empilhavel: true }])
  })

  it('recusa nome vazio e quantidade fora de 1 a 9999; a Corda que passa de 1 vira empilhável', () => {
    const base = { descricao: '', categoria: '', preco: null }
    expect([mochilaComAVagaEditada([CORDA], CORDA.id, { ...base, nome: ' ', quantidade: 1 }), mochilaComAVagaEditada([CORDA], CORDA.id, { ...base, nome: 'Corda', quantidade: ITEM_QUANTIDADE_MAX + 1 })]).toEqual([null, null])
    expect(mochilaComAVagaEditada([CORDA], CORDA.id, { ...base, nome: 'Corda', quantidade: 3 })).toEqual([{ id: 'vaga_corda', nome: 'Corda', quantidade: 3, empilhavel: true }])
  })
})
