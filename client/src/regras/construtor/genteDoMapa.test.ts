/**
 * A POPULAÇÃO NO CONSTRUTOR: cada pessoa tem um lugar só. Abrir o mapa de antes não troca ninguém de casa, refazer o bairro não leva embora quem
 * o grupo conhece, e levar, pintar e tirar gente mudam só o que o mestre pediu.
 */
import { describe, expect, it } from 'vitest'
import type { MapData } from '../../types/map'
import type { CasaLeve } from '../../types/mapa/cidade'
import type { Cidade as CidadeDaPopulacao } from '../../types/populacao'
import { comBairro, mapaDeCapim } from '../cidade/cidadeGrande.testkit'
import type { Ponto } from '../cidade/contas'
import { N } from '../cidade/modelos'
import { comQuemMora, familiasDaZona, moradoresDaCasa } from '../cidade/quemMora'
import { mudarPessoaDaCidade } from '../populacao/mudadoNoCenso'
import { continuarRuas } from './bairro'
import { crescer, porQueNaoCabe } from './casas'
import type { Cidade } from './cidade'
import { abrirDoMapa } from './combinar'
import type { Morador } from './gente'
import { contarAGente, fichaQueVale, quemMora } from './genteDoMapa'
import type { GestoDoConstrutor } from './gestos'
import { copiarTudo } from './levar'
import { fazerNoLugar } from './noLugar'
import { paraHoje } from './paraHoje'
import { ateOFim } from './prontas'
import type { Casa, Zona } from './tipos'
import { lojaDaCasa } from './vestir'

const ZONA = 'z-cais'
const zona = (moradores: number): CidadeDaPopulacao['zonas'][number] => ({ id: ZONA, nome: 'Cais', uso: 'moradia', padrao: 'medio', moradores })
const vila = (moradores: number): CidadeDaPopulacao => ({ id: 'c1', nome: 'Vila', semente: 'maré', epoca: 'medieval', moradores, zonas: [zona(moradores)], consultados: [], cenas: [] })

/** Um bairro feito pelas ferramentas de antes: o Construtor nunca abriu este mapa. */
const deAntes = comBairro(mapaDeCapim(48), [[6, 6], [42, 6], [42, 42], [6, 42]], 7)
const BAIRRO = deAntes.cidade?.bairros[0].id ?? 0
const ligado = comQuemMora(deAntes, BAIRRO, { zona: ZONA, porCasa: 3 })

function faz(map: MapData, cidades: readonly CidadeDaPopulacao[], gesto: GestoDoConstrutor): { readonly map: MapData; readonly frase: string | null } {
  const aberto = ateOFim(abrirDoMapa(map, cidades))
  const feito = fazerNoLugar(aberto.cidade, map, gesto, null, cidades)
  if (!feito.feito.ok) return { map, frase: feito.feito.frase }
  // Como no worker: as ruas e as casas que o gesto deixou por nascer vêm logo depois dele.
  continuarRuas(aberto.cidade)
  while (crescer(aberto.cidade, 200).length > 0);
  return { map: paraHoje(feito.map, aberto, aberto.cidade).map, frase: null }
}
const fez = (map: MapData, cidades: readonly CidadeDaPopulacao[], gesto: GestoDoConstrutor): MapData => {
  const { map: depois, frase } = faz(map, cidades, gesto)
  expect(frase, gesto.tipo).toBeNull()
  return depois
}
const gente = (map: MapData, cidades: readonly CidadeDaPopulacao[], casa: number): readonly Morador[] => {
  const { cidade } = ateOFim(abrirDoMapa(map, cidades))
  return quemMora(cidade, { map, cidades }, cidade.exige('casas', casa))
}
/** O nome de quem mora na casa, como a ficha mostra. */
const nomes = (map: MapData, cidades: readonly CidadeDaPopulacao[], casa: number): readonly string[] => gente(map, cidades, casa).map((p) => p.nome)
/** O primeiro lugar onde esta casa cabe, dos que `serve` aceita. */
const ondeCabe = (cidade: Cidade, casa: Casa, serve: (x: number, y: number) => boolean): Ponto | null =>
  Array.from({ length: 96 * 96 }, (_, k): Ponto => [(k % 96) / 2, Math.floor(k / 96) / 2]).find(([x, y]) => serve(x, y) && porQueNaoCabe(cidade, { ...casa, x, y }) === null) ?? null
const foraDoBairro = (x: number, y: number): boolean => x < 6 || x > 42 || y < 6 || y > 42
const semConstrutor = ({ cidade, ...map }: MapData): unknown => ({ ...map, cidade: { ...cidade, construtor: undefined } })

/** O mapa com este número no bairro e esta gente guardada pelo Construtor. */
function comoFoiGravado(map: MapData, porCasa: number, gente: Zona['gente']): MapData {
  const { cidade } = map
  if (cidade?.construtor === undefined) throw new Error('esperava o Construtor no mapa')
  const { dados } = cidade.construtor
  const zonas = dados.tabelas.zonas.map((z) => (z.id === BAIRRO ? { ...z, gente } : z))
  return { ...map, cidade: { ...cidade, bairros: cidade.bairros.map((b) => (b.id === BAIRRO ? { ...b, quemMora: { zona: ZONA, porCasa } } : b)), construtor: { ...cidade.construtor, dados: { ...dados, tabelas: { ...dados.tabelas, zonas } } } } }
}

describe('o bairro ligado à População', () => {
  it('o número por casa que o mapa de antes guardou não manda em ninguém, e o pedido dele vale até a zona contar outro', () => {
    const cidades = [vila(900)]
    const gravado = fez(ligado, cidades, { tipo: 'mudarGente', id: BAIRRO, partes: { perigo: 0.9 } })
    const comSeis = familiasDaZona(comQuemMora(deAntes, BAIRRO, { zona: ZONA, porCasa: 6 }), zona(900))
    for (const deAntigamente of [{ porCasa: [4, 4] as const }, null]) { // as const: o par [menos, mais]
      const velho = comoFoiGravado(gravado, 6, deAntigamente)
      expect(familiasDaZona(velho, zona(900))).toEqual(comSeis)
      expect(fichaQueVale({ map: velho, cidades }, { id: BAIRRO, tipo: 'simples', gente: deAntigamente }).porCasa).toEqual([6, 6])
    }
    const pediu = fez(ligado, cidades, { tipo: 'mudarGente', id: BAIRRO, partes: { porCasa: [2, 2] } })
    const guardada = pediu.cidade?.construtor?.dados.tabelas.zonas.find((z) => z.id === BAIRRO)?.gente ?? null
    expect(fichaQueVale({ map: pediu, cidades }, { id: BAIRRO, tipo: 'simples', gente: guardada }).porCasa).toEqual([2, 2])
    expect(familiasDaZona(comoFoiGravado(pediu, 6, guardada), zona(900))).toEqual(comSeis)
  })

  it('a casa levada para fora do bairro leva junto quem o grupo conhece, e a ferraria posta numa casa ganha o ferreiro', () => {
    const { cidade } = ateOFim(abrirDoMapa(ligado))
    const familias = [...familiasDaZona(ligado, zona(900))].filter(([, f]) => f.length === 3)
    const [{ casa, familia, em }] = familias.flatMap(([id, f]) => {
      const lugar = ondeCabe(cidade, { ...cidade.exige('casas', id), giro: 0 }, foraDoBairro)
      return lugar === null ? [] : [{ casa: id, familia: f, em: lugar }]
    })
    const cidades: readonly CidadeDaPopulacao[] = [{ ...vila(900), consultados: [{ zona: ZONA, n: familia[1], oficio: 'lavadeira', memorias: [], desde: 1, vista: 1 }] }]
    const [outra] = familias.map(([id]) => id).filter((id) => id !== casa && quemMora(cidade, { map: ligado, cidades }, cidade.exige('casas', id)).some((p) => p.idade > 20))
    const levada = fez(ligado, cidades, { tipo: 'moverCasa', id: casa, em, giro: 0, solta: true })
    expect(ateOFim(abrirDoMapa(levada, cidades)).cidade.exige('casas', casa).zona).not.toBe(BAIRRO)
    for (const map of [levada, fez(levada, cidades, { tipo: 'refazerBairro', id: BAIRRO })]) {
      expect(familiasDaZona(map, zona(900)).get(casa)).toEqual(familia)
      expect(nomes(map, cidades, casa)).toEqual(nomes(ligado, cidades, casa))
    }

    const conta = (map: MapData) => contarAGente(ateOFim(abrirDoMapa(map, cidades)).cidade, { map, cidades })
    const ferreiros = (map: MapData): number => new Map(conta(map).faltam).get('ferreiro') ?? 0
    const comFerraria = fez(ligado, cidades, { tipo: 'mudarCasa', id: outra, partes: { loja: 'ferraria' } })
    expect(ferreiros(ligado)).toBeGreaterThan(0)
    expect(ferreiros(comFerraria)).toBe(ferreiros(ligado) - 1)
    expect(gente(comFerraria, cidades, outra).map((p) => p.nome)).toEqual(nomes(ligado, cidades, outra))
    const leve = comFerraria.cidade?.casas.find((c) => c[N] === outra)
    if (leve === undefined) throw new Error('esperava a casa no mapa')
    const naPopulacao = moradoresDaCasa(comFerraria, { sessao: 1, cidades: [...cidades] }, leve)
    expect(naPopulacao.tipo === 'familia' && naPopulacao.pessoas.map((p) => p.oficio).filter((oficio) => /^ferreir[oa]$/.test(oficio))).toHaveLength(1)
    // O ofício que o catálogo não conhece também é trabalho: na vista Ofício, casa com gente nunca fica sem ninguém.
    expect(conta(ligado).porCasa.filter(([, quantos, onde]) => quantos > 0 && onde === null)).toEqual([])
  })

  it('abrir não troca ninguém de casa, e refazer o bairro deixa quem o grupo conhece onde mora, com o nome e a memória', () => {
    const antes = familiasDaZona(ligado, zona(900))
    const casas = [...antes].filter(([, familia]) => familia.length === 3)
    expect(casas.length).toBeGreaterThan(10)
    const [casa, familia] = casas[Math.floor(casas.length / 2)]
    const conhecida = familia[1]
    const limpa = vila(900)
    const falou: CidadeDaPopulacao = { ...limpa, consultados: [{ zona: ZONA, n: conhecida, oficio: 'ferreiro', memorias: [{ sessao: 1, texto: 'Viu o navio.' }], desde: 1, vista: 1 }] }
    const cidades = [mudarPessoaDaCidade(falou, { zona: ZONA, n: conhecida }, { nome: 'Rosa do Cais', nota: 'deve dinheiro' })]

    const aberto = ateOFim(abrirDoMapa(ligado, cidades))
    const semMexer = paraHoje(ligado, aberto, aberto.cidade).map
    expect(semConstrutor(semMexer)).toEqual(semConstrutor(ligado))
    expect(familiasDaZona(semMexer, zona(900))).toEqual(antes)

    const refeito = fez(ligado, cidades, { tipo: 'refazerBairro', id: BAIRRO })
    expect(refeito.cidade?.casas.length).toBeGreaterThan(10)
    expect(familiasDaZona(refeito, zona(900)).get(casa)).toEqual(familia)
    expect(nomes(refeito, cidades, casa)[1]).toBe('Rosa do Cais')
    expect(cidades[0].consultados).toEqual(falou.consultados)
  })

  it('mudar quantos por casa, pintar, tirar e levar mexem só em quem ele pediu, e a recusa diz por quê', () => {
    const cidades = [vila(900)]
    const antes = familiasDaZona(ligado, zona(900))
    const [a, b] = [...antes.keys()]
    const menos = fez(ligado, cidades, { tipo: 'mudarGente', id: BAIRRO, partes: { porCasa: [2, 2] } })
    expect([...familiasDaZona(menos, zona(900))]).toEqual([...antes].map(([n, f]) => [n, f.slice(0, 2)]))

    const [primeira, segunda] = [antes.get(a) ?? [], antes.get(b) ?? []]
    const levada = fez(menos, cidades, { tipo: 'levarMorador', casa: a, chave: `z${primeira[0]}`, para: b })
    const depois = familiasDaZona(levada, zona(900))
    expect([depois.get(a), depois.get(b)]).toEqual([[primeira[1]], [segunda[0], segunda[1], primeira[0]]])
    for (const [n, familia] of familiasDaZona(menos, zona(900))) if (n !== a && n !== b) expect(depois.get(n)).toEqual(familia)

    const tudo = { como: 'forma' as const, contorno: [[0, 0], [48, 0], [48, 48], [0, 48]] as const } // as const: o nome da forma, e pares de números
    const pintada = fez(levada, cidades, { tipo: 'pintarGente', onde: tudo, quanto: 2 })
    const cheias = familiasDaZona(pintada, zona(900))
    expect([...cheias].every(([n, f]) => f.length === (depois.get(n)?.length ?? 0) + 2)).toBe(true)
    expect(new Set([...cheias.values()].flat()).size).toBe([...cheias.values()].flat().length)

    const poucos = antes.size * 3
    expect(faz(ligado, [vila(poucos)], { tipo: 'pintarGente', onde: tudo, quanto: 1 }).frase).toBe(`Todos os ${poucos.toLocaleString('pt-BR')} moradores da zona Cais já têm casa.`)
  })

  it('3.000 casas contam na hora, sem repetir ninguém', () => {
    const [modelo] = ligado.cidade?.casas ?? []
    const casas = Array.from({ length: 3000 }, (_, k) => modelo.map((v, i) => (i === N ? k + 1 : v)) as unknown as CasaLeve) // as unknown as CasaLeve: a mesma tupla, com outro número
    const cheio: MapData = { ...ligado, cidade: ligado.cidade === undefined ? undefined : { ...ligado.cidade, casas } }
    const comecou = performance.now()
    const familias = [...familiasDaZona(cheio, zona(14_000)).values()]
    expect(performance.now() - comecou).toBeLessThan(500)
    expect(familias.length).toBe(3000)
    expect(new Set(familias.flat()).size).toBe(9000)
  })
})

describe('o bairro sem zona', () => {
  it('quem foi levado não nasce de novo na casa de origem, e outra aparência ou uma cópia da casa não repete nem troca as pessoas', () => {
    const aberto = ateOFim(abrirDoMapa(deAntes))
    const [a, b] = [...aberto.cidade.mesa.t.casas.values()].filter((c) => quemMora(aberto.cidade, { map: deAntes, cidades: [] }, c).length > 2).map((c) => c.id)
    const quantos = gente(deAntes, [], a).length
    const foi = fez(deAntes, [], { tipo: 'levarMorador', casa: a, chave: String(quantos - 1), para: b })
    const mexida = fez(fez(foi, [], { tipo: 'porMorador', casa: a, quanto: -1 }), [], { tipo: 'porMorador', casa: a, quanto: 2 })
    const voltou = fez(mexida, [], { tipo: 'levarMorador', casa: b, chave: `${a}.${quantos - 1}`, para: a })
    for (const [map, em] of [[mexida, quantos], [voltou, quantos + 1]] as const) { // as const: o mapa e quantos moram
      expect(gente(map, [], a)).toHaveLength(em)
      const todos = [a, b].flatMap((casa) => gente(map, [], casa).map((p) => p.chave ?? `${casa}.${p.k}`))
      expect(new Set(todos).size).toBe(todos.length)
    }

    const casa = aberto.cidade.exige('casas', a)
    const outraCara = fez(deAntes, [], { tipo: 'mudarCasa', id: a, partes: { semente: casa.semente + 1, pessoas: { semente: casa.semente } } })
    expect(nomes(outraCara, [], a)).toEqual(nomes(deAntes, [], a))

    const em = ondeCabe(aberto.cidade, { ...casa, id: 0 }, (x, y) => Math.hypot(x - casa.x, y - casa.y) > 8)
    if (em === null) throw new Error('esperava um lugar para a cópia')
    const colada = fazerNoLugar(aberto.cidade, deAntes, { tipo: 'colar', em }, copiarTudo(aberto.cidade, [{ tabela: 'casas', id: a }])).feito
    if (!colada.ok) throw new Error(colada.frase)
    const copia = aberto.cidade.exige('casas', colada.valor[0].id)
    expect(lojaDaCasa(copia)).toBe(lojaDaCasa(casa))
    expect(quemMora(aberto.cidade, { map: deAntes, cidades: [] }, copia).map((p) => p.nome)).not.toEqual(nomes(deAntes, [], a))
  })

  it('a pessoa mudada continua a mesma depois de levar e de trazer de volta, e o placar soma igual', () => {
    const aberto = ateOFim(abrirDoMapa(deAntes))
    const [a, b] = [...aberto.cidade.mesa.t.casas.values()].filter((c) => quemMora(aberto.cidade, { map: deAntes, cidades: [] }, c).length > 1).map((c) => c.id)
    const conta = (map: MapData): number => contarAGente(ateOFim(abrirDoMapa(map)).cidade, { map, cidades: [] }).moradores
    const todos = conta(deAntes)
    const [dono, outro] = nomes(deAntes, [], a)
    const nome = fez(deAntes, [], { tipo: 'mudarPessoa', casa: a, chave: '0', partes: { nome: 'Bento Maré', idade: 51, nota: 'guarda a chave' } })
    expect(nomes(nome, [], a)).toEqual(['Bento Maré', ...nomes(deAntes, [], a).slice(1)])
    const foi = fez(nome, [], { tipo: 'levarMorador', casa: a, chave: '0', para: b })
    expect(nomes(foi, [], a)[0]).toBe(outro)
    expect(nomes(foi, [], b).at(-1)).toBe('Bento Maré')
    const voltou = fez(foi, [], { tipo: 'levarMorador', casa: b, chave: `${a}.0`, para: a })
    expect(nomes(voltou, [], a)[0]).toBe('Bento Maré')
    expect([conta(foi), conta(voltou)]).toEqual([todos, todos])
    const deFabrica = fez(voltou, [], { tipo: 'mudarPessoa', casa: a, chave: '0', partes: { nome: null } })
    expect(nomes(deFabrica, [], a)[0]).toBe(dono)
  })
})
