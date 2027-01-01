/** O CONSTRUTOR NO ARQUIVO: o que ele guarda volta igual, e outra ferramenta que mexe no mapa não apaga o que só ele sabe. */
import { describe, expect, it } from 'vitest'
import { deserializeMap, serializeMap } from '../../lib/mapFile'
import type { MapData } from '../../types/map'
import type { CasaLeve } from '../../types/mapa/cidade'
import { mapaDeUmBairro } from '../cidade/cidadeGrande.testkit'
import { N, X, Y } from '../cidade/modelos'
import { crescer } from './casas'
import { abrirDoMapa, comOConstrutor } from './combinar'
import { emDados } from './dados'
import type { NoConstrutor } from './deHoje'
import { paraHoje } from './paraHoje'
import { ateOFim } from './prontas'
import { conferir } from './robo.testkit'

/** Uma cidade com um pouco do que só o Construtor sabe, guardada no mapa. Cada registro novo tem só o que é obrigatório. */
function guardada(): { readonly map: MapData; readonly aqui: NoConstrutor; readonly loja: number; readonly rua: number } {
  const map = mapaDeUmBairro(3, { praca: true })
  const aqui = ateOFim(abrirDoMapa(map))
  const { mesa } = aqui.cidade
  const [loja] = [...mesa.t.casas.keys()]
  const [rua] = [...mesa.t.ruas.keys()]
  mesa.gesto('Escrever', () => {
    mesa.troca('casas', loja, { loja: 'taverna', nome: 'O Javali', pessoas: { quantos: 3, mudou: { 0: { nome: 'Ana' } } } })
    mesa.troca('ruas', rua, { nome: 'Rua do Sino' })
    mesa.poe('zonas', { id: mesa.novoId(), tipo: 'comercio', nome: '', estilo: 'medieval', cores: 'barro', andares: null, tamanho: 0.5, aperto: 0.5, quintal: 0.5, semente: 7, gente: null })
    mesa.poe('areas', { id: mesa.novoId(), tipo: 'plantacao', p: [[2, 2], [8, 2], [8, 7]], semente: 3 })
    mesa.poe('plantas', { id: mesa.novoId(), grupo: 'arvore', peca: 'copa1', x: 3, y: 9, giro: 0, tam: 1, r: 0.8, mao: true })
  })
  const volta = paraHoje(map, aqui, aqui.cidade)
  return { map: deserializeMap(serializeMap(comOConstrutor(volta.map, volta.elo, emDados(aqui.cidade)))), aqui, loja, rua }
}

describe('o construtor no arquivo do mapa', () => {
  it('guarda tudo o que ele sabe, abre igual e não muda o mapa', () => {
    const { map, aqui } = guardada()
    const deNovo = ateOFim(abrirDoMapa(map))
    expect(emDados(deNovo.cidade)).toEqual(emDados(aqui.cidade))
    expect(paraHoje(map, deNovo, deNovo.cidade).map).toBe(map)
  })

  it('outra ferramenta mexeu depois: vale o mapa, e cada registro que sobrou mantém o que só ele sabe', () => {
    const { map, aqui, loja, rua } = guardada()
    if (map.cidade === undefined) throw new Error('a cidade sumiu do mapa')
    const [, apagada, ...casas] = map.cidade.casas
    const daLoja = map.cidade.casas.find((c) => c[N] === loja) ?? map.cidade.casas[0]
    const andou: CasaLeve = [loja, daLoja[X] + 0.4, daLoja[Y], ...daLoja.slice(3)] as unknown as CasaLeve // as unknown as: a mesma tupla com o x trocado, que o slice não sabe contar
    const mexido: MapData = { ...map, cidade: { ...map.cidade, casas: [andou, ...casas], bairros: map.cidade.bairros.map((b) => ({ ...b, nome: 'Bairro do Sino' })) } }

    const deNovo = ateOFim(abrirDoMapa(mexido))
    const { t } = deNovo.cidade.mesa
    expect(t.casas.get(loja)).toMatchObject({ x: andou[X], loja: 'taverna', nome: 'O Javali', pessoas: { quantos: 3 } })
    expect(t.casas.has(apagada[N])).toBe(false)
    expect(t.ruas.get(rua)?.nome).toBe('Rua do Sino')
    expect([...t.zonas.values()].map((z) => z.nome)).toEqual(['Bairro do Sino', ''])
    const era = aqui.cidade.mesa.t
    expect([[...t.areas.values()], [...t.plantas.values()]]).toEqual([[...era.areas.values()], [...era.plantas.values()]])
    expect(conferir(deNovo.cidade)).toEqual([])
    expect(crescer(deNovo.cidade, 200)).toEqual([])
    expect(paraHoje(mexido, deNovo, deNovo.cidade).map).toBe(mexido)
  })
})
