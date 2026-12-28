/** A MEMÓRIA DO MORADOR (População, fatia 3): a 1ª conversa cria a cidade e a zona das casas; na sessão seguinte, é a mesma pessoa e ela lembra. */
import { describe, expect, it } from 'vitest'
import { createEmptyMap } from '../../lib/mapFactory'
import { parede, sala } from '../../lib/perigoPlanta.fixture'
import type { MapData } from '../../types/map'
import type { Cidade, PopulacaoDaCampanha } from '../../types/populacao'
import { lembrancas, lembrar, lerPopulacao, pessoaDoCenso, salvar } from './censo'
import { consultarNaCena } from './consultaDoMorador'
import { cidadeDosEventos } from './eventosNaCena'
import { censoDasCasas, pessoaDaCasa, zonaDasCasasNova } from './quemE'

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

  it('duas cenas de épocas diferentes: conversar numa não troca o nome nem o ofício de ninguém da outra, em qualquer ordem', () => {
    const vila = cenaComCasa('vila', {})
    const centro = cenaComCasa('centro', { epoca: 'moderno' })
    const aldeia = cenaComCasa('aldeia', { epoca: 'medieval' })
    const cenas = [vila, centro, aldeia]
    const antes = cenas.map((c) => quemMora(c, undefined))
    expect(antes.flat()).not.toContain(null)
    for (const [primeira, segunda] of [[vila, centro], [centro, vila]] as const) {
      const uma = conversar(primeira, undefined)
      expect(cenas.map((c) => quemMora(c, uma))).toEqual(antes)
      // Nem os eventos dela (feira, festa, toque) pegam na cena da outra época, mesmo sendo a única da campanha.
      expect(cidadeDosEventos(uma, segunda.id, segunda)).toBeNull()
      const duas = conversar(segunda, uma)
      expect(cenas.map((c) => quemMora(c, duas))).toEqual(antes)
      // Cada época ganha a cidade dela, com semente própria: é pela semente que a ficha acha a cidade em que ela nasceu.
      expect(duas.cidades.map((c) => [c.epoca, c.cenas])).toEqual([primeira, segunda].map((c) => [c.epoca ?? 'medieval', [c.id]]))
      expect(new Set(duas.cidades.map((c) => c.semente)).size).toBe(2)
      // A aldeia, sem conversa nenhuma, é contada na cidade da época dela.
      expect(censoDasCasas(aldeia, aldeia.id, duas).cidade?.cenas).toEqual(['vila'])
    }
    // Pintada com uma zona da vila, a cena moderna é dela: os nomes e os eventos vêm da mesma cidade.
    const daVila = conversar(vila, undefined)
    const pintada: MapData = { ...centro, gente: [{ id: 'g', sala: 'c', quantidade: 1, zona: daVila.cidades[0]?.zonas[0]?.id }] }
    expect([censoDasCasas(pintada, pintada.id, daVila).cidade?.id, cidadeDosEventos(daVila, pintada.id, pintada)?.id]).toEqual(['cid-vila', 'cid-vila'])
    // A cidade que o mestre fez continua valendo em toda cena da campanha, de qualquer época.
    const porto: Cidade = { id: 'porto', nome: 'Porto', semente: 'porto', epoca: 'moderno', moradores: 20, zonas: [], consultados: [], cenas: [] }
    const doMestre = { sessao: 1, cidades: [porto] }
    expect(cenas.map((c) => [censoDasCasas(c, c.id, doMestre).cidade?.id, cidadeDosEventos(doMestre, c.id, c)?.id])).toEqual(cenas.map(() => ['porto', 'porto']))
  })
})

/** Uma casa de dois, cada um com a sua cama. */
function cenaComCasa(id: string, extra: Pick<MapData, 'epoca'>): MapData {
  const cama = (n: string, x: number) => ({ id: n, x, y: 200, width: 50, height: 100, src: '', linkedMapPath: null, mobilia: 'catre' as const })
  return {
    ...createEmptyMap(id, id, 40, 40, 50),
    walls: [parede('n', 100, 100, 500, 100), parede('s', 100, 500, 500, 500), parede('o', 100, 100, 100, 500), parede('l', 500, 100, 500, 500)],
    regions: [sala('c', 'Casa', 100, 100, 500, 500)],
    props: [cama('a', 150), cama('b', 220)],
    moradia: { casas: [{ id: 'casa-1', lugar: { sala: 'c' }, moradores: 2 }] },
    ...extra,
  }
}

/** O nome e o ofício dos dois da casa, como o cartão mostra. */
function quemMora(map: MapData, populacao: PopulacaoDaCampanha | undefined): (string | null)[] {
  const censo = censoDasCasas(map, map.id, populacao)
  return [0, 1].map((n) => {
    const pessoa = pessoaDaCasa(censo, { casa: 'casa-1', n })
    return pessoa === null ? null : `${pessoa.nome}, ${pessoa.oficio}`
  })
}

/** O "Falo com aquele ali" com o primeiro da casa, como `faloComAqueleAli.ts` pede. */
function conversar(map: MapData, populacao: PopulacaoDaCampanha | undefined): PopulacaoDaCampanha {
  const censo = censoDasCasas(map, map.id, populacao)
  const r = consultarNaCena(populacao, {
    cidadeId: censo.cidade?.id ?? null, nova: { id: `cid-${map.id}`, nome: map.name }, epoca: censo.epoca, zona: censo.zona, n: censo.numeros.get('casa-1#0') ?? -1, sceneId: map.id,
  })
  if (!r.ok) throw new Error(r.motivo)
  return r.populacao
}
