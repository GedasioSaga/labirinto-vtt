import { describe, expect, it } from 'vitest'
import { seloDaCondicao } from '../batalha/mecanica/leitura'
import { lerMecanica } from '../batalha/mecanica/modelo'
import { guardarMecanica } from '../batalha/mecanica/modelos'
import { montadaSemOriginal } from './dosJogadores'
import { condicaoDaFabrica } from './fabrica'
import { condicaoDoPedido } from './seloResultante'
import { lerCondicaoNaHabilidade } from './variacao'

/**
 * LC-2 (docs/design/laboratorio-de-mecanicas/PLANO.md, LC; PENDENCIAS das condições personalizáveis nº 5, 8 e 9): o lado
 * de lib das telas. (1) A condição criada na técnica guarda o símbolo digitado e grava na mecânica 9; (2) a condição das
 * peças aceita o "Ajustar" e o motor põe a variação; (3) a variação cuja original saiu do catálogo vira "só o nome".
 */

const ENVENENADO = condicaoDaFabrica('envenenado')
if (ENVENENADO === null) throw new Error('sem o Envenenado de fábrica')

const GOSMA = { nome: 'Gosma', cor: ENVENENADO.cor, simbolo: ENVENENADO.simbolo, tipo: ENVENENADO.tipo, pecas: ENVENENADO.pecas, prazo: ENVENENADO.prazo, saidas: ENVENENADO.saidas }

/** Uma técnica comum que põe uma condição por selo e outra pela Pergunta. */
function tecnica(versao: number, selo: Record<string, unknown>, condicaoDaResposta: Record<string, unknown>): Record<string, unknown> {
  return {
    versao,
    acao: 'simples',
    custos: [],
    limite: {},
    alvo: { quem: 'inimigos', forma: { tipo: 'um' } },
    teste: { tipo: 'reacao' },
    efeitos: [selo],
    dano: { base: { fixo: 20 } },
    pecas: [
      {
        tipo: 'pergunta',
        perguntas: [{ texto: 'Como bate?', respostas: [{ nome: 'Corta', dano: 0, condicao: condicaoDaResposta, perfuracao: 0 }, { nome: 'Fura', dano: 5, perfuracao: 0 }] }],
      },
    ],
  }
}

describe('LC-2: as telas das condições no lado de lib', () => {
  it('(9) a condição criada na técnica guarda o símbolo digitado; grava na 9 só com ele, e a 8 com ele é torta', () => {
    expect(lerCondicaoNaHabilidade({ ...GOSMA, texto: 'G!' })?.texto).toBe('G!')
    expect(lerCondicaoNaHabilidade({ ...GOSMA, texto: 7 })).toBeNull()
    expect(lerCondicaoNaHabilidade(GOSMA)).not.toHaveProperty('texto')

    const comSimbolo = lerMecanica(tecnica(9, { tipo: 'selo', nome: 'Gosma', duracao: 2, propria: { ...GOSMA, texto: 'G' } }, { nome: 'Sangrando', turnos: 3 }))
    if (comSimbolo.tipo !== 'pecas') throw new Error(`a 9 não leu: ${JSON.stringify(comSimbolo)}`)
    expect(guardarMecanica(comSimbolo.mecanica).versao).toBe(9)
    expect(lerMecanica(tecnica(8, { tipo: 'selo', nome: 'Gosma', duracao: 2, propria: { ...GOSMA, texto: 'G' } }, { nome: 'Sangrando', turnos: 3 })).tipo).toBe('invalida')

    // A técnica de antes (a própria sem símbolo) regrava na versão de antes.
    const semSimbolo = lerMecanica(tecnica(7, { tipo: 'selo', nome: 'Gosma', duracao: 2, propria: GOSMA }, { nome: 'Sangrando', turnos: 3 }))
    if (semSimbolo.tipo !== 'pecas') throw new Error('a 7 não leu')
    expect(guardarMecanica(semSimbolo.mecanica).versao).toBe(7)
  })

  it('(5) a condição da peça aceita o Ajustar: lê, grava na 9 e o motor põe a variação; com "só o nome" é torta', () => {
    const ajuste = { rotulo: 'Corte Sujo', tipo: 'positiva' }
    const lida = lerMecanica(tecnica(9, { tipo: 'selo', nome: 'Lento', duracao: 1 }, { nome: 'Envenenado', turnos: 2, ajuste }))
    if (lida.tipo !== 'pecas') throw new Error(`a 9 não leu: ${JSON.stringify(lida)}`)
    const pergunta = lida.mecanica.pecas?.[0]
    if (pergunta?.tipo !== 'pergunta') throw new Error('sem a Pergunta')
    const condicao = pergunta.perguntas[0]?.respostas[0]?.condicao
    if (condicao === undefined) throw new Error('sem a condição da resposta')
    expect(condicao.ajuste).toEqual(ajuste)
    expect(guardarMecanica(lida.mecanica).versao).toBe(9)

    const resolvida = condicaoDoPedido(seloDaCondicao(condicao), [])
    expect(resolvida?.variacao).toBe('Corte Sujo')
    expect(resolvida?.montada.tipo).toBe('positiva')

    expect(lerMecanica(tecnica(9, { tipo: 'selo', nome: 'Lento', duracao: 1 }, { nome: 'Envenenado', turnos: 2, ajuste, semRegra: true })).tipo).toBe('invalida')
    expect(lerMecanica(tecnica(8, { tipo: 'selo', nome: 'Lento', duracao: 1 }, { nome: 'Envenenado', turnos: 2, ajuste })).tipo).toBe('invalida')
  })

  it('(8) a variação cuja original saiu do catálogo vira "só o nome": sem peça nem saída, com o tipo do ajuste', () => {
    const montada = montadaSemOriginal({ tipo: 'ajuste', nomeDaBase: 'Gosma Antiga', ajuste: { rotulo: 'Punho Tóxico', tipo: 'positiva' } })
    expect(montada.nome).toBe('Gosma Antiga (Punho Tóxico)')
    expect(montada.pecas).toEqual([])
    expect(montada.saidas).toEqual([])
    expect(montada.tipo).toBe('positiva')
    expect(montadaSemOriginal({ tipo: 'ajuste', nomeDaBase: 'Gosma Antiga', ajuste: { rotulo: 'X' } }).tipo).toBe('negativa')
  })
})
