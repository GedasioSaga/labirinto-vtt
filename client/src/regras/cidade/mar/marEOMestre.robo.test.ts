/**
 * A CIDADE COM MAR E O QUE É DO MESTRE (P46): ela nasce ao lado do que ele já pôs, e nunca por cima; o laço e o arrasto não levam o mar
 * debaixo dela; a casa que ele apagou de uma ponte não volta; e o farol fica na ponta de fora do quebra-mar.
 */
import { describe, expect, it } from 'vitest'
import { EMPTY_AREA_SELECTION, moveAreaSelection, selectEntitiesInArea } from '../../../lib/areaSelection'
import { createEmptyMap, MAP_SIDE_MAX } from '../../../lib/mapFactory'
import type { MapData, Prop, Wall } from '../../../types/map'
import type { EscolhasDaCidade } from '../../../types/mapa/cidade'
import { lerBlocoDoQuintal } from '../blocoDoQuintal'
import { comprimento, type Ponto } from '../contas'
import { ESCOLHAS_PADRAO, type GestoDaCidade } from '../gestos'
import { N, X, Y, naPonte } from '../modelos'
import { cenaDoMapa, comACidade, contaDoGesto } from '../noMapa'
import { casasDaComum } from '../pronta/planta'
import { ficaNoLugarDela, lugarDaCidade, marcaDaCidade, ruasDaObra } from '../pronta/lugar'
import { aguaEm } from './campo'
import { campoDaCena } from './campoDaCena'
import { TAMANHO_DAS_OUTRAS, TAMANHO_DA_PRINCIPAL, MAR_ENTRE_ELAS, QUANTAS_ILHAS } from './escolhas'
import { terrasDaTela } from './ilhas/noMapa'
import { COSTEIRA, GRADE as G, cidadeErguida, comIlhas } from './mar.testkit'

const fazer = (map: MapData, gesto: GestoDaCidade): MapData => comACidade(map, contaDoGesto(cenaDoMapa(map), gesto))
const vazio = (): MapData => createEmptyMap('daqui', 'Daqui', 60, 60, G)
const PAREDE: Wall = { id: 'w', x1: 20 * G, y1: 20 * G, x2: 30 * G, y2: 20 * G, blocksLight: true, blocksMove: true, door: null }
const OBJETO: Prop = { id: 'mesa', src: '', x: 40 * G, y: 40 * G, width: G, height: G, linkedMapPath: null, mobilia: 'mesa' }

const ondeNasce = (map: MapData, escolhas: EscolhasDaCidade, semente = 5) => {
  const lugar = lugarDaCidade(map, casasDaComum(escolhas), escolhas, false, semente)
  if (lugar.tipo !== 'nasce') throw new Error(`${escolhas.tipo}: ${lugar.tipo}`)
  return lugar
}

/** A cidade do botão, em que ele não mexeu. `antes` = o mapa em que ela nasceu. */
function comACidadeDoBotao(escolhas: EscolhasDaCidade, semente: number, antes = vazio()): MapData {
  const map = cidadeErguida(escolhas, semente, antes)
  const { cidade } = map
  if (cidade === undefined) throw new Error('sem cidade')
  const eram = new Set(antes.props.map((p) => p.id))
  const objetos = [...map.props, ...map.lights].map((p) => p.id).filter((id) => !eram.has(id))
  const { origem, lados } = ondeNasce(antes, escolhas, semente)
  return { ...map, cidade: { ...cidade, pronta: { semente, escolhas, botao: 'pronta', casas: 300, origem, lados, ruas: ruasDaObra(map, new Set()), grama: 'grama', objetos, marca: marcaDaCidade(map, objetos) } } }
}

describe('a cidade com mar e o que é do mestre', () => {
  it('nasce ao lado da parede, do objeto e do bairro dele, sem cobrir nada; e com as réguas no máximo cabe no maior mapa, inteira', () => {
    const bairro = fazer(vazio(), { tipo: 'contornar', contorno: [[8, 8], [50, 8], [50, 50], [8, 50]], semente: 3, escolhas: ESCOLHAS_PADRAO, paleta: 'barro' })
    expect(bairro.cidade?.casas.length).toBeGreaterThan(0)
    const refeita = comACidadeDoBotao(comIlhas({ quantas: 4 }), 5)
    // Refeita ou trocada por outra maior, ela fica no terreno que já era dela: o objeto que ele pôs na cidade continua no lugar, e o resto do mapa também.
    const doMestre: Readonly<Record<string, readonly [map: MapData, pontos: readonly Ponto[], naDela?: boolean]>> = {
      'uma parede': [{ ...vazio(), walls: [PAREDE] }, [[20, 20], [30, 20]]],
      'o bairro dele': [bairro, (bairro.cidade?.casas ?? []).map((c): Ponto => [c[X], c[Y]])],
      'refazer com um objeto dele': [{ ...refeita, props: [...refeita.props, OBJETO] }, [[40, 40]], true],
    }
    const faltas: string[] = []
    for (const [qual, [map, pontos, naDela = false]] of Object.entries(doMestre)) {
      for (const escolhas of [COSTEIRA, comIlhas({ quantas: 4 })]) {
        const { origem: [x0, y0], lados: [w, h] } = ondeNasce(map, escolhas)
        if (naDela && x0 === 0 && y0 === 0) continue
        if (pontos.some(([x, y]) => x > x0 && x < x0 + w && y > y0 && y < y0 + h)) faltas.push(`${qual}, ${escolhas.tipo}: por cima dele`)
      }
    }
    // As réguas no fim: as ilhas encolhem juntas até caber, e nenhuma casa fica fora do mapa.
    const maximo = comIlhas({ quantas: QUANTAS_ILHAS.maximo, principal: TAMANHO_DA_PRINCIPAL.maximo, outras: TAMANHO_DAS_OUTRAS.maximo, distancia: MAR_ENTRE_ELAS.maximo, arruma: 'soltas' })
    const grande = cidadeErguida(maximo, 5)
    if (Math.max(grande.width, grande.height) > MAP_SIDE_MAX) faltas.push(`o mapa foi a ${grande.width} x ${grande.height}`)
    const fora = (grande.cidade?.casas ?? []).filter((c) => c[X] < 0 || c[Y] < 0 || c[X] > grande.width || c[Y] > grande.height)
    if (fora.length > 0 || (grande.cidade?.casas.length ?? 0) < 100) faltas.push(`${fora.length} casas fora do mapa, de ${grande.cidade?.casas.length}`)
    expect(faltas).toEqual([])
  }, 240_000)

  // Uma ilha só, ao lado do que é dele: a parede fica à esquerda do mar.
  const sozinha = comIlhas({ quantas: 1 })
  const aoLadoDaParede = (): MapData => comACidadeDoBotao(sozinha, 5, { ...vazio(), walls: [PAREDE] })

  it('a outra cidade, maior, fica no lugar da que sai; se cobriria o que é do mestre, passa só dele', () => {
    const comOMestre = aoLadoDaParede()
    const daPrimeira = comOMestre.cidade?.pronta
    expect(daPrimeira?.origem).toEqual([60, 0])
    const maiores = [COSTEIRA, comIlhas({ quantas: 9 }), comIlhas({ quantas: 14 })].map((e) => ondeNasce(comOMestre, e))
    expect(maiores.map((l) => [l.origem, ficaNoLugarDela(comOMestre, l)])).toEqual([[[60, 0], true], [[60, 0], true], [[60, 0], true]])

    // Com outra parede encostada na cidade, a maior passa dela, e só dela: sem o vão de um mapa inteiro.
    const beira = 60 + (daPrimeira?.lados[0] ?? 0)
    const cercada: MapData = { ...comOMestre, width: comOMestre.width + 300, walls: [...comOMestre.walls, { ...PAREDE, id: 'w2', x1: (beira + 2) * G, y1: 20 * G, x2: (beira + 12) * G, y2: 20 * G }] }
    const passouDele = ondeNasce(cercada, comIlhas({ quantas: 14 }))
    const [x] = passouDele.origem
    expect([x > beira + 12, x < beira + 30, ficaNoLugarDela(cercada, passouDele)]).toEqual([true, true, false])
  }, 240_000)

  it('o mar vai até a borda do mapa; do lado do que é do mestre, acaba em praia', () => {
    // No mapa que já foi de um arquipélago grande, o mar da ilha sozinha é do mapa todo.
    expect(ondeNasce(createEmptyMap('daqui', 'Daqui', 500, 400, G), sozinha)).toMatchObject({ origem: [0, 0], lados: [500, 400], largura: 500, altura: 400 })

    // Entre o que é dele e o mar há uma praia torta, e não o corte reto do contorno da água.
    const comOMestre = aoLadoDaParede()
    const { origem: [x0, y0], lados: [w, h] } = comOMestre.cidade?.pronta ?? { origem: [0, 0], lados: [0, 0] }
    expect([x0, y0, x0 + w, y0 + h]).toEqual([60, 0, comOMestre.width, comOMestre.height])
    const campo = campoDaCena(cenaDoMapa(comOMestre))
    if (campo === null) throw new Error('sem mar')
    const margem = Array.from({ length: 12 }, (_, k) => 10 + k * 9).map((y) => Array.from({ length: 80 }, (_, i) => 60 + i / 4).find((px) => aguaEm(campo, px, y) > 0) ?? 0)
    expect(Math.min(...margem)).toBeGreaterThan(62)
    expect(Math.max(...margem) - Math.min(...margem)).toBeGreaterThan(1)
  }, 240_000)

  it('a praia do lado do que é do mestre é continente, e nenhuma ilha cabe para lá dela', () => {
    const comOMestre = aoLadoDaParede()
    const terras = terrasDaTela(comOMestre)
    if (terras === null) throw new Error('sem mar')
    // A praia começa em 60; a parede dele fica entre 20 e 30, em chão que não é mar.
    expect([terras.donoDe(62, 60)?.ehIlha, terras.todas.filter((t) => t.ehIlha).length]).toEqual([false, 1])
    const redonda = (x: number, y: number): Ponto[] => Array.from({ length: 12 }, (_, k) => [x + 6 * Math.cos((k * Math.PI) / 6), y + 6 * Math.sin((k * Math.PI) / 6)])
    const ondeCabe = Array.from({ length: Math.floor(comOMestre.width / 5) }, (_, k) => k * 5).filter((x) => terras.cabeAli(null, redonda(x, 12)))
    expect(ondeCabe.length).toBeGreaterThan(0)
    expect(Math.min(...ondeCabe)).toBeGreaterThan(62)
  }, 240_000)

  it('o laço e o arrasto deixam o mar no lugar, a casa apagada da ponte não volta sozinha, e o quebra-mar tem o farol na ponta', () => {
    const map = cidadeErguida(comIlhas({ quantas: 4, ligacao: 'pontes' }), 5)
    const mar = map.aguas?.[0]
    if (mar === undefined || map.cidade?.mar?.agua !== mar.id) throw new Error('sem mar')
    expect(selectEntitiesInArea(map, { x1: -G, y1: -G, x2: (map.width + 1) * G, y2: (map.height + 1) * G }).aguas ?? []).toEqual([])
    const levado = moveAreaSelection(map, { ...EMPTY_AREA_SELECTION, aguas: [mar.id] }, G, 0)
    expect(levado.aguas).toEqual(map.aguas)
    // O mar que não é de cidade nenhuma anda inteiro, com a terra dele.
    const { cidade: _semCidade, ...solto } = map
    const andou = moveAreaSelection(solto, { ...EMPTY_AREA_SELECTION, aguas: [mar.id] }, G, 0).aguas?.[0]
    expect([andou?.pontos[0].x, andou?.ilhas?.[0][0]]).toEqual([mar.pontos[0].x + G, (mar.ilhas?.[0][0] ?? 0) + G])

    // As casas da ponte.
    const ponte = map.floor.find((f) => f.obra?.trechos.some(([tipo]) => tipo === 'pedra' || tipo === 'madeira'))
    if (ponte === undefined) throw new Error('sem ponte')
    const trocar = (m: MapData, travessia: 'casas' | 'pedra'): MapData => fazer(m, { tipo: 'mudarRua', id: ponte.id, peca: m.floor.find((f) => f.id === ponte.id) ?? ponte, travessia })
    const emCima = (m: MapData): string[] => (m.cidade?.casas ?? []).filter(naPonte).map((c) => `${c[X]}|${c[Y]}`).sort()
    const comCasas = trocar(map, 'casas')
    const apagada = comCasas.cidade?.casas.find(naPonte)
    if (apagada === undefined) throw new Error('sem casa na ponte')
    const semEla = fazer(comCasas, { tipo: 'apagarCasas', casas: [apagada[N]] })
    const asOutras = emCima(comCasas).filter((onde) => onde !== `${apagada[X]}|${apagada[Y]}`)
    expect(emCima(semEla)).toEqual(asOutras)
    expect(emCima(trocar(trocar(semEla, 'pedra'), 'casas')), 'outro gesto não a traz').toEqual(asOutras)
    const bairro = semEla.cidade?.bairros.find((b) => b.vazios.length > 0)?.id ?? -1
    expect(emCima(fazer(semEla, { tipo: 'encher', bairro })), 'encher os vazios a traz').toEqual(emCima(comCasas))

    // O farol do quebra-mar, nas casas de telha também.
    for (const semente of [5, 11, 42]) {
      const costeira = cidadeErguida(COSTEIRA, semente)
      const quebraMar = cenaDoMapa(costeira).ruas.find((r) => r.obra?.feitio === 'quebramar')
      if (quebraMar === undefined) throw new Error(`${semente}: sem quebra-mar`)
      const faroletes = (costeira.cidade?.quintal ?? []).flatMap(lerBlocoDoQuintal).flatMap((p) => (p.tipo === 'objeto' && p.peca === 'farolete' ? [p] : []))
      const pontas = [quebraMar.linha[0], quebraMar.linha[quebraMar.linha.length - 1]]
      expect(faroletes.filter((f) => pontas.some(([x, y]) => comprimento(f.x - x, f.y - y) < 1)).length, `semente ${semente}`).toBe(1)
    }
  }, 240_000)
})
