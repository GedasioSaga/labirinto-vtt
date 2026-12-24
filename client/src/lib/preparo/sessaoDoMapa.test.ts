/**
 * A SESSÃO DO MAPA (24/12/2026): "uma vez que eu linkar um mapa ele salva e não
 * volta até que eu troque". O índice guarda, a sessão gravada vence a que está
 * em jogo e a mais recente, e o arquivo de antes abre e salva sem perder nada.
 * Dados inventados (o repositório é público).
 */
import { expect, it } from 'vitest'
import { verbeteNovo } from './enciclopedia'
import { comSessaoDoMapa, sessaoDoMapa, sessoesDosMapasDe } from './sessaoDoMapa'
import { INDICE_DO_PREPARO, type Verbete } from './tipos'

const sessao = (id: string): Verbete => verbeteNovo('sessao', id, { campanhas: [] }, () => id)
const SESSOES = [sessao('s1'), sessao('s2'), sessao('s3')]

it('a sessão gravada volta com o mapa e vence a em jogo; sem ela, vale a em jogo e depois a mais recente; se sumiu, volta ao padrão e diz', () => {
  const da = (gravada: string | null, emJogo: string | null) => {
    const { sessao: qual, porque, sumiu } = sessaoDoMapa({ sessoes: SESSOES, gravada, emJogo })
    return [qual?.id, porque, sumiu]
  }
  expect(da('s1', 's2')).toEqual(['s1', 'do-mapa', false])
  expect(da(null, 's2')).toEqual(['s2', 'em-jogo', false])
  expect(da(null, null)).toEqual(['s3', 'mais-recente', false])
  expect(da('apagada', null)).toEqual(['s3', 'mais-recente', true])
  expect(sessaoDoMapa({ sessoes: [], gravada: null, emJogo: null }).sessao).toBeUndefined()
})

it('o índice de antes abre sem o campo e o que o app não conhece volta igual; cada mapa tem a sua, e tirar a última devolve o arquivo como era', () => {
  const deAntes = { formato: 1, campanhas: [{ id: 'c1', nome: 'Campanha', coisaNova: [1] }], emJogo: 's2', chaveDoFuturo: { a: 1 } }
  const lido = INDICE_DO_PREPARO.ler(deAntes, 'indice')
  if (!lido.ok) throw new Error(lido.motivo)
  expect([...sessoesDosMapasDe(lido.valor)]).toEqual([])

  const com = comSessaoDoMapa(comSessaoDoMapa(comSessaoDoMapa(lido.valor, 'map_a', 's1'), 'map_b', 's2'), 'map_a', 's3')
  const gravado: unknown = JSON.parse(JSON.stringify(INDICE_DO_PREPARO.gravar(com)))
  expect(gravado).toEqual({ ...deAntes, sessoesDosMapas: [{ chave: 'map_a', sessaoId: 's3' }, { chave: 'map_b', sessaoId: 's2' }] })

  const devolta = INDICE_DO_PREPARO.ler(gravado, 'indice')
  if (!devolta.ok) throw new Error(devolta.motivo)
  expect(sessoesDosMapasDe(devolta.valor).get('map_a')).toBe('s3')
  expect(INDICE_DO_PREPARO.gravar(comSessaoDoMapa(comSessaoDoMapa(devolta.valor, 'map_a', null), 'map_b', null))).toEqual(deAntes)
})
