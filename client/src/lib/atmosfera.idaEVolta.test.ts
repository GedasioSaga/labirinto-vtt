/**
 * A ATMOSFERA NÃO DEIXA RASTRO (31/12/2026): o clique e o Ctrl+Z devolvem o MESMO mapa, o arquivo guarda tudo no formato 68, a cena sem ela grava os
 * mesmos bytes de antes, e a do grupo não entra em cena interior nem vence a da cena.
 */
import { beforeEach, describe, expect, it } from 'vitest'
import { atmosferaNaTela, atmosferaQueVale, comAtmosferaNaTela } from '../regras/atmosfera/vale'
import { comAjustes, comEscolha, comJogo, outraPronta } from '../regras/atmosfera/mudar'
import { RECEITAS } from '../regras/atmosfera/receitas'
import { useMapStore } from '../stores/mapStore'
import type { AtmosferaPorHora } from '../types/mapa/atmosfera'
import { parseAdventure, serializeAdventure, type Adventure } from './adventure'
import { createEmptyMap } from './mapFactory'
import { deserializeMap, serializeMap } from './mapFile'

const base = () => createEmptyMap('map_clima', 'Clima', 640, 640, 64)

describe('a atmosfera da cena, ida e volta', () => {
  beforeEach(() => useMapStore.setState({ map: base(), past: [], future: [] }))

  it('o clique é um passo só e o Ctrl+Z devolve o mesmo mapa; o arquivo guarda no 68 e a cena sem ela não muda um byte', () => {
    const antes = useMapStore.getState().map
    const texto = serializeMap(antes)
    const { mudarAtmosfera } = useMapStore.getState()
    mudarAtmosfera((a) => comEscolha(a, 'sempre', outraPronta(undefined, 'tempestadeRoxa')))
    expect(useMapStore.getState().map.atmosfera).toEqual({ sempre: { pronta: 'tempestadeRoxa' } })
    useMapStore.getState().undo()
    expect(useMapStore.getState().map).toBe(antes)

    // Escolher e tirar também não deixa nada no arquivo.
    mudarAtmosfera((a) => comEscolha(a, 'sempre', outraPronta(undefined, 'nevasca')))
    mudarAtmosfera((a) => comEscolha(a, 'sempre', null))
    expect(serializeMap(useMapStore.getState().map)).toBe(texto)

    const escolha = comJogo(comAjustes({ pronta: 'nevasca' }, { neve: 0.4, corDaLuz: '#8899aa', som: RECEITAS.nevasca.numeros.som }), { passo: 2, raioFere: { dano: 9, casas: 2 } })
    const atmosfera: AtmosferaPorHora = { sempre: escolha, noite: { pronta: 'aurora', onde: 'mestre' }, desde: 1_700_000_000_000, duraS: 300 }
    expect(escolha.ajustes, 'o número igual ao de fábrica não fica guardado').toEqual({ neve: 0.4, corDaLuz: '#8899aa' })
    const gravado = serializeMap({ ...antes, atmosfera })
    expect(JSON.parse(gravado)).toMatchObject({ versaoDoFormato: 68 })
    expect(deserializeMap(gravado).atmosfera).toEqual(atmosfera)
    expect(serializeMap(deserializeMap(gravado))).toBe(gravado)

    const torta = deserializeMap(JSON.stringify({ ...JSON.parse(texto), atmosfera: { sempre: { pronta: 'areia', ajustes: { areia: 7, corDaLuz: 'azul', nada: 1 }, jogo: { visao: -3 } }, noite: { pronta: 'chuvaDeSapos' } } }))
    expect(torta.atmosfera).toEqual({ sempre: { pronta: 'areia', ajustes: { areia: 1 }, jogo: { visao: 0.1 } } })
  })

  it('a do grupo só entra em cena externa sem a dela, segue a hora, e volta igual no arquivo da aventura', () => {
    const doGrupo: AtmosferaPorHora = { sempre: { pronta: 'pantano' }, noite: { pronta: 'aurora' } }
    const [interior, externa] = [base(), { ...base(), externa: true }]
    expect(atmosferaNaTela(interior, doGrupo, 'dia')).toBeNull()
    expect(comAtmosferaNaTela(interior, atmosferaNaTela(interior, doGrupo, 'dia')), 'sem atmosfera, o próprio mapa').toBe(interior)
    expect(atmosferaQueVale(externa, doGrupo, 'dia')).toEqual({ escolha: { pronta: 'pantano' }, de: 'grupo' })
    expect(atmosferaQueVale(externa, doGrupo, 'noite')?.escolha.pronta).toBe('aurora')
    const limpa = { ...externa, atmosfera: { sempre: { pronta: 'limpo' as const } } }
    expect(atmosferaQueVale(limpa, doGrupo, 'noite')).toEqual({ escolha: { pronta: 'limpo' }, de: 'cena' })

    const aventura: Adventure = { version: 1, id: 'a', name: 'A', startSceneId: 's', scenes: [{ id: 's', name: 'S', file: 'map.json' }], atmosfera: doGrupo, atmosferas: [{ id: 'm1', nome: 'Garoa do porto', escolha: { pronta: 'tempestadeRoxa', ajustes: { raiosPorMinuto: 0 } } }] }
    expect(parseAdventure(serializeAdventure(aventura))).toEqual(aventura)
  })
})
