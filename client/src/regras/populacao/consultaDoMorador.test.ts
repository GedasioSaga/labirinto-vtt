/** A MEMÓRIA DO MORADOR (População, fatia 3): a 1ª conversa cria a cidade e a zona das casas; na sessão seguinte, é a mesma pessoa e ela lembra. */
import { describe, expect, it } from 'vitest'
import { createEmptyMap } from '../../lib/mapFactory'
import { lembrancas, lembrar, lerPopulacao, pessoaDoCenso, salvar } from './censo'
import { consultarNaCena } from './consultaDoMorador'
import { zonaDasCasasNova } from './quemE'

const zona = zonaDasCasasNova(createEmptyMap('m', 'Cais', 10, 10, 50))
const pedido = { cidadeId: null, nova: { id: 'cid', nome: 'Cais' }, zona, n: 7, sceneId: 'cena' }

describe('consultar um morador da cena', () => {
  it('na campanha sem cidade: nasce a cidade com a zona, e o disco devolve a mesma pessoa, que lembra na sessão 2', () => {
    const r = consultarNaCena(undefined, pedido)
    if (!r.ok) throw new Error(r.motivo)
    expect(r.populacao.cidades.map((c) => [c.id, c.cenas, c.zonas.map((z) => z.id)])).toEqual([['cid', ['cena'], ['casas-m']]])
    const cidade = r.populacao.cidades[0]
    const comMemoria = cidade === undefined ? null : lembrar(cidade, r.endereco, 'o grupo pagou a dívida dela', 1)
    if (comMemoria === null) throw new Error('esperava a memória')
    const doDisco = lerPopulacao(JSON.parse(JSON.stringify(salvar({ sessao: 2, cidades: [comMemoria] }))))
    const depois = consultarNaCena(doDisco, { ...pedido, cidadeId: 'cid' })
    if (!depois.ok) throw new Error(depois.motivo)
    expect(depois.pessoa).toEqual(r.pessoa)
    const agora = depois.populacao.cidades[0]
    expect(agora === undefined ? [] : lembrancas(agora, depois.endereco, 2)).toEqual([{ sessao: 1, texto: 'o grupo pagou a dívida dela' }])
    expect(agora?.consultados[0]).toMatchObject({ desde: 1, vista: 2 })
  })

  it('na cidade que já existe: só a zona entra, e falar de novo na mesma sessão não muda nada', () => {
    const cidade = { id: 'vau', nome: 'Vau', semente: 's', epoca: 'medieval' as const, moradores: 20, zonas: [], consultados: [], cenas: [] }
    const r = consultarNaCena({ sessao: 3, cidades: [cidade] }, { ...pedido, cidadeId: 'vau' })
    if (!r.ok) throw new Error(r.motivo)
    expect([r.semente, r.pessoa.nome]).toEqual(['s', pessoaDoCenso(cidade, zona, 7).nome])
    const outra = consultarNaCena(r.populacao, { ...pedido, cidadeId: 'vau' })
    expect(outra.ok && outra.populacao === r.populacao).toBe(true)
  })
})
