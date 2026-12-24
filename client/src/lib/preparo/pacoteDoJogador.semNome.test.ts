import { expect, it } from 'vitest'
import { montarPacoteDoJogador, nomesSemLink, textoDoPacoteEmLinhas } from './pacoteDoJogador'
import { montarPreludioDaMesa } from './preludioDaMesa'
import { alvoDaForma, alvoDaSecao, alvoDoVerbete, comRevelacoes, reveladoVazio } from './revelado'
import type { TextoRico, TipoDeVerbete, Verbete } from './tipos'

/** S4 (24/12/2026): num texto revelado, quem os jogadores não conhecem sai sem o nome, até o mestre mandar mostrar. */
const C = 'c1'
const mencao = (verbeteId: string) => ({ type: 'mencao', attrs: { verbeteId, rotulo: `ISCA ${verbeteId}` } })
const texto = (...ids: string[]): TextoRico => ({ type: 'doc', content: ids.map((id) => ({ type: 'paragraph', content: [{ type: 'text', text: 'Fala de ' }, mencao(id)] })) })
const verbete = (id: string, tipo: TipoDeVerbete, doc: TextoRico = texto(), nomesMostrados?: string[]): Verbete => ({
  formato: 1, id, tipo, titulo: id === 'carta' ? 'Carta' : `ISCA ${id}`, apelidos: [], campanhas: [C], formaAtivaId: 'f',
  formas: [{ id: 'f', nome: '', resumo: '', imagens: [], secoes: [{ id: 's', titulo: '', segredo: false, texto: doc, ...(nomesMostrados === undefined ? {} : { nomesMostrados }) }] }],
})
const OCULTOS = [verbete('bruxo', 'personagem'), verbete('torre', 'lugar'), verbete('chave', 'item'), verbete('seita', 'faccao'), verbete('diario', 'pagina')]
const REVELADO = comRevelacoes(reveladoVazio(), [alvoDoVerbete('carta'), alvoDaForma('carta', 'f'), alvoDaSecao('carta', 'f', 's')].map((alvo) => ({ alvo, para: 'todos' as const })), 'x')

function dela(carta: Verbete) {
  const entrada = { campanhaId: C, contaId: null, verbetes: [carta, ...OCULTOS], revelado: REVELADO }
  const secao = montarPacoteDoJogador(entrada).verbetes[0]?.formas[0]?.secoes[0]
  const verbetes = new Map(entrada.verbetes.map((um) => [um.id, um]))
  const mesa = montarPreludioDaMesa({ campanhaId: C, verbetes, revelados: new Map([[C, { revelado: REVELADO }]]), imagemDe: () => null })
  return {
    pacote: secao === undefined ? '' : textoDoPacoteEmLinhas(secao.texto),
    // O pino ligado à mesma seção, e o cartão do verbete.
    noPino: mesa.leitorDe(null)({ verbeteId: 'carta', formaId: 'f', secaoId: 's' }).textoDela,
    cartao: mesa.reveladosPara(null)[0]?.texto,
    semLink: nomesSemLink(entrada).map((nome) => [nome.mencionadoId, nome.mostrado]),
  }
}

it('cada tipo de oculto citado sai com a palavra dele, no pacote, no pino e no cartão; o apagado também', () => {
  const lida = dela(verbete('carta', 'pagina', texto('bruxo', 'torre', 'chave', 'seita', 'diario', 'sumido')))
  const esperado = ['alguém', 'um lugar', 'algo', 'um grupo', 'algo', 'algo'].map((um) => `Fala de ${um}`).join('\n')
  expect([lida.pacote, lida.noPino, lida.cartao]).toEqual([esperado, esperado, esperado])
  expect(lida.semLink).toContainEqual(['bruxo', false])
})

it('"Mostrar os nomes" vale para aquele texto e para quem ele citava: a menção escrita depois volta a sair sem o nome', () => {
  const lida = dela(verbete('carta', 'pagina', texto('bruxo', 'torre'), ['bruxo']))
  expect(lida.pacote).toBe('Fala de ISCA bruxo\nFala de um lugar')
  expect(lida.noPino).toBe(lida.pacote)
  expect(lida.semLink).toEqual([['bruxo', true], ['torre', false]])
})
