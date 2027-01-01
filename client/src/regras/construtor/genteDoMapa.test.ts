/**
 * A POPULAÇÃO NO CONSTRUTOR: cada pessoa tem um lugar só. Abrir o mapa de antes não troca ninguém de casa, refazer o bairro não leva embora quem
 * o grupo conhece, e levar, pintar e tirar gente mudam só o que o mestre pediu.
 */
import { describe, expect, it } from 'vitest'
import type { MapData } from '../../types/map'
import type { CasaLeve } from '../../types/mapa/cidade'
import type { Cidade as CidadeDaPopulacao } from '../../types/populacao'
import { comBairro, mapaDeCapim } from '../cidade/cidadeGrande.testkit'
import { N } from '../cidade/modelos'
import { comQuemMora, familiasDaZona } from '../cidade/quemMora'
import { mudarPessoaDaCidade } from '../populacao/mudadoNoCenso'
import { continuarRuas } from './bairro'
import { crescer } from './casas'
import { abrirDoMapa } from './combinar'
import { contarAGente, quemMora } from './genteDoMapa'
import type { GestoDoConstrutor } from './gestos'
import { fazerNoLugar } from './noLugar'
import { paraHoje } from './paraHoje'
import { ateOFim } from './prontas'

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
/** O nome de quem mora na casa, como a ficha mostra. */
const nomes = (map: MapData, cidades: readonly CidadeDaPopulacao[], casa: number): readonly string[] => {
  const { cidade } = ateOFim(abrirDoMapa(map, cidades))
  return quemMora(cidade, { map, cidades }, cidade.exige('casas', casa)).map((p) => p.nome)
}
const semConstrutor = ({ cidade, ...map }: MapData): unknown => ({ ...map, cidade: { ...cidade, construtor: undefined } })

describe('o bairro ligado à População', () => {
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
