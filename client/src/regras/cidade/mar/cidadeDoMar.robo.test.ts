/**
 * A CIDADE COM MAR EM 24 SEMENTES (P46): a costeira e o arquipélago erguidos como o worker ergue, no mapa em branco. As faltas saem de
 * contas à parte: a casa na água se mede nos anéis do mapa, e o caminho entre as ilhas, andando pelas ruas.
 */
import { describe, expect, it } from 'vitest'
import { pontoNaAgua } from '../../../lib/agua/forma'
import { areaComSinal } from '../../../lib/agua/aneis'
import { deserializeMap, serializeMap } from '../../../lib/mapFile'
import type { Agua, MapData } from '../../../types/map'
import type { LigacaoDasIlhas, TipoDaObra } from '../../../types/mapa/cidadeDoMar'
import { conferir } from '../conferir.testkit'
import { distanciaDoRetangulo, comprimento, dentroDoContorno, distanciaAoTrecho, type Ponto } from '../contas'
import { ESTILO_DE_FABRICA } from '../estilo'
import type { GestoDaCidade } from '../gestos'
import { MARCAS, MARCA_DA_PONTE, X, Y, cantosDaCasa } from '../modelos'
import { cenaDoMapa, comACidade, contaDoGesto } from '../noMapa'
import { RAIO_DO_MOINHO, linhaDaMuralha } from '../terreno'
import { ESCOLHAS_DA_CIDADE } from '../pronta/escolhas'
import { aindaEComoNasceu, lugarDaCidade, marcaDaCidade, ruasDaObra, terrenoDaObra } from '../pronta/lugar'
import { FABRICA_DAS_ILHAS, planoDasIlhas } from './ilhas/plano'
import { branca, cidadeErguida, comIlhas, COSTEIRA, GRADE } from './mar.testkit'
import { obraNoPonto } from './pisoDasObras'

const G = GRADE

function oMar(map: MapData): Agua {
  const agua = map.aguas?.[0]
  if (agua === undefined) throw new Error('sem mar')
  return agua
}
const terras = (map: MapData): Ponto[][] => (oMar(map).ilhas ?? []).filter((xy) => areaComSinal(xy) > 0).map((xy) => xy.flatMap((x, i): Ponto[] => (i % 2 === 0 ? [[x / G, xy[i + 1] / G]] : [])))

/** As casas com um canto na água. A casa da ponte fica por cima dela, e não conta. */
function naAgua(map: MapData): number {
  const agua = oMar(map)
  return (map.cidade?.casas ?? []).filter((c) => (c[MARCAS] & MARCA_DA_PONTE) === 0 && cantosDaCasa(c).some(([x, y]) => pontoNaAgua(agua, G, x * G, y * G))).length
}

/** As casas em cima da ponte com um canto fora do tabuleiro dela: ficariam boiando. */
function foraDaPonte(map: MapData): number {
  const obra = obraNoPonto(map.floor, 0, G)
  return (map.cidade?.casas ?? []).filter((c) => (c[MARCAS] & MARCA_DA_PONTE) !== 0 && cantosDaCasa(c).some(([x, y]) => obra?.({ x: x * G, y: y * G }) !== 'casas')).length
}

const DE_PONTE: readonly TipoDaObra[] = ['madeira', 'pedra', 'casas']

/** Até onde se vai a pé e de barco a partir da ilha com mais casas. */
function caminhos(map: MapData): { readonly comCasa: number; readonly aPe: number; readonly comBarco: number; readonly pontes: number } {
  const daTerra = terras(map)
  const ilhaDe = ([x, y]: Ponto): number => daTerra.findIndex((p) => dentroDoContorno(p, x, y))
  const casas = daTerra.map(() => 0)
  for (const c of map.cidade?.casas ?? []) {
    const i = (c[MARCAS] & MARCA_DA_PONTE) === 0 ? ilhaDe([c[X], c[Y]]) : -1
    if (i >= 0) casas[i] += 1
  }
  const ruas = cenaDoMapa(map).ruas.map((r) => ({
    ilhas: [...new Set(r.linha.map(ilhaDe).filter((i) => i >= 0))], pontes: (r.obra?.trechos ?? []).filter(([t]) => DE_PONTE.includes(t)).length, barco: (r.obra?.trechos ?? []).some(([t]) => t === 'balsa' || t === 'barco'),
  }))
  const alcance = (comBarco: boolean): number => {
    const vistas = new Set([casas.indexOf(Math.max(...casas))])
    for (let cresceu = true; cresceu;) {
      cresceu = false
      for (const r of ruas) {
        if ((r.barco && !comBarco) || !r.ilhas.some((i) => vistas.has(i)) || r.ilhas.every((i) => vistas.has(i))) continue
        for (const i of r.ilhas) vistas.add(i)
        cresceu = true
      }
    }
    return casas.filter((n, i) => n > 0 && vistas.has(i)).length
  }
  return { comCasa: casas.filter((n) => n > 0).length, aPe: alcance(false), comBarco: alcance(true), pontes: ruas.reduce((s, r) => s + r.pontes, 0) }
}

/** `casas`: o piso de cada pedido, uns 20% abaixo do que o protótipo põe. */
interface Pedido {
  readonly quantas: number
  readonly ligacao: LigacaoDasIlhas
  readonly casas: number
}
const PEDIDOS: readonly Pedido[] = [{ quantas: 9, ligacao: 'pontes', casas: 105 }, { quantas: 1, ligacao: 'algumas', casas: 60 }, { quantas: 24, ligacao: 'barco', casas: 190 }]
const CASAS_DA_COSTEIRA = 105

describe('a cidade com mar', () => {
  it('em 24 sementes: nenhuma casa na água, na rua ou em cima de outra, as ilhas pedidas, e a ligação leva a toda ilha com casa', () => {
    const faltas: string[] = []
    for (let k = 0; k < 24; k += 1) {
      const semente = (k + 1) * 7919
      const costeira = k % 2 === 0
      const { quantas, ligacao, casas: piso } = PEDIDOS[Math.floor(k / 2) % 3]
      const map = cidadeErguida(costeira ? COSTEIRA : comIlhas({ quantas, ligacao }), semente)
      const qual = `${costeira ? 'costeira' : `${quantas} ${ligacao}`} ${semente}`
      const { casas, sobrepostas, naRua } = conferir(cenaDoMapa(map))
      if (sobrepostas + naRua > 0 || casas < (costeira ? CASAS_DA_COSTEIRA : piso)) faltas.push(`${qual}: ${casas} casas, ${sobrepostas} sobrepostas, ${naRua} na rua`)
      if (naAgua(map) > 0) faltas.push(`${qual}: ${naAgua(map)} casas na água`)
      if (foraDaPonte(map) > 0) faltas.push(`${qual}: ${foraDaPonte(map)} casas boiando ao lado da ponte`)
      const { comCasa, aPe, comBarco, pontes } = caminhos(map)

      if (costeira) continue
      if (terras(map).length !== quantas) faltas.push(`${qual}: ${terras(map).length} ilhas`)
      if (ligacao === 'pontes' ? aPe !== comCasa : comBarco !== comCasa) faltas.push(`${qual}: chega a ${aPe} a pé e ${comBarco} de barco, de ${comCasa}`)
      if (ligacao === 'barco' && pontes > 0) faltas.push(`${qual}: ${pontes} pontes`)
    }

    expect(faltas).toEqual([])
  }, 240_000)

  it('as ilhas são as do protótipo na mesma semente, e a cidade salva e reaberta ainda é a que nasceu', () => {
    // Medidos em `docs/design/cidades/fonte/ilhas/planoDasIlhas.js`: o meio e o raio de cada ilha.
    const DO_PROTOTIPO: Readonly<Record<number, readonly (readonly number[])[]>> = {
      1: [[139.68, 111.14, 54.15], [75.24, 30.23, 20.8], [69.59, 188.28, 22.25], [170.58, 203.53, 20.87], [225.84, 185.63, 17.69], [236.94, 123.55, 14.7], [35.04, 142.2, 12.06], [222.33, 67.28, 11.48], [228.71, 22.37, 9.38]],
      7: [[138.8, 122.06, 58.84], [168.31, 32.34, 24.24], [57.36, 40.76, 18.96], [235.76, 110.06, 19.15], [238.99, 44.53, 17.09], [48.58, 144.85, 15.33], [249.01, 163.42, 11.6], [208.8, 191.74, 11.03], [108.9, 18.85, 9.62]],
      42: [[131.93, 126.46, 57.5], [203.52, 31.96, 24.13], [215.24, 198.97, 20.93], [49.09, 202.78, 18.89], [124.82, 29.22, 15.62], [26.6, 114.28, 15.8], [162.04, 213.07, 12.31], [40.13, 62.96, 10.89], [232.45, 82.83, 8.18]],
    }
    for (const [semente, doPrototipo] of Object.entries(DO_PROTOTIPO)) {
      expect(planoDasIlhas(Number(semente), FABRICA_DAS_ILHAS, null).ilhas.map((i) => [i.x, i.y, i.r].map((v) => Math.round(v * 100) / 100))).toEqual(doPrototipo)
    }
    const escolhas = comIlhas({})
    const nasceu = cidadeErguida(escolhas, 7)
    const { cidade } = nasceu
    if (cidade === undefined) throw new Error('sem cidade')
    const objetos = [...nasceu.props, ...nasceu.lights].map((p) => p.id)
    const pronta = { semente: 7, escolhas, botao: 'pronta', casas: 300, origem: [0, 0], lados: [270, 235], ruas: ruasDaObra(nasceu, new Set()), grama: 'grama', objetos, marca: marcaDaCidade(nasceu, objetos) } as const // as const: os pares e o botão
    const map: MapData = { ...nasceu, cidade: { ...cidade, pronta } }
    const lido = deserializeMap(serializeMap(map))
    expect(aindaEComoNasceu(lido)).toBe(true)
    // A outra cidade do botão toma o lugar dela, e nada do mar antigo fica.
    const outra = lugarDaCidade(lido, 300, ESCOLHAS_DA_CIDADE)
    if (outra.tipo !== 'nasce') throw new Error(outra.tipo)
    const limpo = terrenoDaObra(lido, outra, 'x').map
    expect([limpo.aguas, limpo.props.length, limpo.lights.length, limpo.floor.map((p) => p.id)]).toEqual([undefined, 0, 0, ['grama']])
  })

  it('branca e azul: os mesmos lotes, os moinhos pedidos em chão livre, e trocar a cara não faz da cidade uma do mestre', () => {
    const faltas: string[] = []
    const brancas = [0, 1, 2, 3].map((k) => {
      const semente = (k + 1) * 7919
      const [base, quantos] = k % 2 === 0 ? [COSTEIRA, 3] : [comIlhas({}), 6]
      if (k < 2) {
        const [telhas, sem] = [base, branca(base, 0)].map((e) => cidadeErguida(e, semente))
        if (JSON.stringify(sem.cidade?.casas) !== JSON.stringify(telhas.cidade?.casas)) faltas.push(`${semente}: o estilo mexeu nos lotes`)
        if (JSON.stringify(sem.cidade?.quintal) === JSON.stringify(telhas.cidade?.quintal)) faltas.push(`${semente}: o quintal é o de telhas`)
      }
      return { semente, quantos, com: cidadeErguida(branca(base, quantos, k < 2 ? 1 : 1.6), semente) }
    })
    for (const { semente, quantos, com } of brancas) {
      const cena = cenaDoMapa(com)
      const lugares = cena.moinhos?.lugares ?? []
      if (lugares.length !== quantos) faltas.push(`${semente}: ${lugares.length} moinhos de ${quantos}`)
      const { sobrepostas, naRua } = conferir(cena)
      if (sobrepostas + naRua > 0) faltas.push(`${semente}: ${sobrepostas} sobrepostas, ${naRua} na rua`)
      // O quebra-mar não conta, como no protótipo: a varanda pode ficar por cima do começo dele, na areia.
      const riscos = [...cena.ruas.filter((r) => r.obra?.feitio !== 'quebramar').map((r) => ({ p: r.linha, r: r.largura / 2 })), ...(cena.muralhas ?? []).map((m) => ({ p: linhaDaMuralha(m), r: m.largura / 2 }))]
      for (const [id, x, y, tam] of lugares) {
        const raio = RAIO_DO_MOINHO * tam
        if (pontoNaAgua(oMar(com), G, x * G, y * G)) faltas.push(`${semente}: moinho ${id} na água`)
        if (cena.casas.some((c) => distanciaDoRetangulo(cantosDaCasa(c), [x, y], [x, y]) < raio - 0.02)) faltas.push(`${semente}: casa embaixo do moinho ${id}`)
        if (riscos.some(({ p, r }) => p.slice(1).some((b, i) => distanciaAoTrecho(x, y, ...p[i], ...b) < raio + r - 0.02))) faltas.push(`${semente}: rua embaixo do moinho ${id}`)
        if (lugares.some(([outro, ox, oy, ot]) => outro !== id && comprimento(ox - x, oy - y) < 14 * (tam + ot))) faltas.push(`${semente}: as pás do moinho ${id} batem`)
      }
    }
    expect(faltas).toEqual([])

    // O cartão: tirar os moinhos devolve o chão, e voltar às telhas traz o quintal de antes. A cidade segue sendo a do botão.
    const escolhas = branca(COSTEIRA, 3)
    const nasceu = brancas[0].com
    const { cidade } = nasceu
    if (cidade === undefined) throw new Error('sem cidade')
    const pronta = { semente: 7919, escolhas, botao: 'pronta', casas: 300, origem: [0, 0], lados: [270, 235], ruas: ruasDaObra(nasceu, new Set()), grama: 'grama', objetos: [], marca: marcaDaCidade(nasceu, []) } as const // as const: os pares e o botão
    const fazer = (map: MapData, gesto: GestoDaCidade): MapData => comACidade(map, contaDoGesto(cenaDoMapa(map), gesto))
    let map: MapData = deserializeMap(serializeMap({ ...nasceu, cidade: { ...cidade, pronta } }))
    expect([map.cidade?.moinhos, map.cidade?.estilo]).toEqual([cidade.moinhos, ESTILO_DE_FABRICA])
    map = fazer(map, { tipo: 'mudarMoinhos', muda: { quantos: 0 } })
    expect([map.cidade?.moinhos, map.cidade?.pronta?.escolhas.moinhos, aindaEComoNasceu(map)]).toEqual([undefined, undefined, true])
    expect(conferir(cenaDoMapa(map)).sobrepostas).toBe(0)
    const [casas, quintal] = [map.cidade?.casas, map.cidade?.quintal]
    map = fazer(map, { tipo: 'mudarEstilo', estilo: null })
    expect([map.cidade?.casas, map.cidade?.estilo, aindaEComoNasceu(map)]).toEqual([casas, undefined, true])
    expect(map.cidade?.quintal).not.toEqual(quintal)
    expect(fazer(map, { tipo: 'mudarEstilo', estilo: ESTILO_DE_FABRICA }).cidade?.quintal).toEqual(quintal)
  }, 240_000)
})
