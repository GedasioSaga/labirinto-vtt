/** F6, itens numa fonte só (ARMAS-FONTE-UNICA §9): a cópia que já segue segue sozinha; o conflito espera o mestre. */
import { describe, expect, it } from 'vitest'
import type { CarriedItem, EfeitoDoItem } from '../../types/map'
import type { ItemDoCatalogo } from '../acervoDeItens'
import type { Personagem } from '../personagem'
import { coisasQueMudamAsFichas, comAEscolhaDasCopias, comAsCopiasQueSeguem, ensaiarCopias, itensComOEfeitoMudado, itensComOsDadosMudados } from './efeitoNasCopias'

const cura = (quanto: number): EfeitoDoItem => ({ mecanica: { versao: 1, acao: 'simples', alvo: { quem: 'aliados', forma: { tipo: 'um' } }, efeitos: [{ tipo: 'cura', recurso: 'hp', quanto: { fixo: quanto }, emQuem: 'alvo' }] }, gasta: 'um', onde: 'sempre' })
const POCAO = { id: 'item_pocao', nome: 'Poção', efeito: cura(100) }
const CORDA = { id: 'item_corda', nome: 'Corda' }
const ficha = (id: string, mochila: CarriedItem[]): Personagem => ({ id, nome: id, mochila }) as unknown as Personagem // só id, nome e mochila importam aqui (fixture de teste)

describe('as cópias do item nas mochilas', () => {
  it('a vaga com efeito velho segue sozinha; a dada sem efeito, a de coisa sem efeito, a solta e a de coisa apagada ficam', () => {
    const aira = ficha('Aira', [
      { id: 'v1', nome: 'Poção', itemId: 'item_pocao', efeito: cura(50), efeitoResumo: 'velha' },
      { id: 'v2', nome: 'Poção', itemId: 'item_pocao' },
      { id: 'v3', nome: 'Corda', itemId: 'item_corda', efeito: cura(10) },
      { id: 'v4', nome: 'Poção' },
      { id: 'v5', nome: 'Mapa', itemId: 'item_apagado', efeito: cura(5) },
      // Do verbete mostrado só com o nome e o retrato: segue o Acervo, e o efeito novo continua só do mestre.
      { id: 'v6', nome: 'Poção', itemId: 'item_pocao', doVerbete: { verbeteId: 'vb', aindaOculto: { efeito: cura(50) } } },
    ])
    expect(ensaiarCopias([aira], [POCAO, CORDA]).map((copia) => [copia.vagaId, copia.caso])).toEqual([['v1', 'segue'], ['v2', 'semEfeitoNaCopia'], ['v3', 'semEfeitoNaFonte'], ['v6', 'segue']])
    const [depois] = comAsCopiasQueSeguem([aira], [POCAO, CORDA])
    expect(depois?.mochila?.map((vaga) => vaga.efeito)).toEqual([POCAO.efeito, undefined, cura(10), undefined, cura(5), undefined])
    expect(depois?.mochila?.[5]?.doVerbete?.aindaOculto?.efeito).toEqual(POCAO.efeito)
    // Segunda rodada: nada mais a seguir, a mesma ficha.
    expect(comAsCopiasQueSeguem(depois === undefined ? [] : [depois], [POCAO, CORDA])[0]).toBe(depois)
  })

  it('o mestre escolhe: Seguir o Acervo dá o efeito; Separar tira só a ligação; salvar acha só a coisa cujo efeito mudou', () => {
    const alexei = ficha('Alexei', [{ id: 'v1', nome: 'Poção', itemId: 'item_pocao', quantidade: 2 }])
    expect(comAEscolhaDasCopias([alexei], POCAO, 'acervo')[0]?.mochila?.[0]).toMatchObject({ itemId: 'item_pocao', efeito: POCAO.efeito, quantidade: 2 })
    expect(comAEscolhaDasCopias([alexei], POCAO, 'separar')[0]?.mochila?.[0]).toEqual({ id: 'v1', nome: 'Poção', quantidade: 2 })
    const novaPocao = { ...POCAO, efeito: cura(120) }
    expect(itensComOEfeitoMudado([POCAO, CORDA], [novaPocao, { ...CORDA, nome: 'Corda longa' }])).toEqual([novaPocao])
  })
})

describe('o aviso ao mestre quando o Acervo muda várias coisas de uma vez', () => {
  it('só diz o nome das coisas que a mochila tem', () => {
    const coisa = (id: string, imagem: string | null): ItemDoCatalogo => ({ id, nome: id, imagem, descricao: '', categoria: 'Alquimia', preco: null, empilhavel: true }) as unknown as ItemDoCatalogo // só o que a cópia lê (fixture de teste)
    const antes = [coisa('agua', null), coisa('flor', null)]
    const depois = [coisa('agua', 'midia:agua.png'), coisa('flor', 'midia:flor.png')]
    const dados = itensComOsDadosMudados(antes, depois)
    expect(dados.map((mudado) => mudado.itemId)).toEqual(['agua', 'flor'])
    expect([...coisasQueMudamAsFichas([ficha('Rute', [{ id: 'v1', nome: 'agua', itemId: 'agua', quantidade: 5 }])].map((quem) => ({ ...quem, abas: {} })), [], dados)]).toEqual(['agua'])
  })
})
