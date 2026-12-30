/**
 * O QUE ELA VÊ AO ARRASTAR É O QUE O MESTRE ACEITA AO SOLTAR (F1, 27/12/2026). O bote remava 8 casas rente à margem na tela dela
 * e, ao soltar, voltava quase tudo: o rio chega a ela com os pontos arredondados, o mestre conferia com os pontos exatos, e a
 * pose encostada na beira cabia numa conta e não na outra. Aqui a mesma mão passa pelas duas contas de verdade, com o recorte.
 */
import { describe, expect, it } from 'vitest'
import { mulberry32 } from '../../lib/dados3d/acaso'
import { filterMapForPlayer } from '../../lib/fogFilter'
import { createEmptyMap } from '../../lib/mapFactory'
import { objetoViraVeiculo } from '../../regras/veiculo/conversao'
import { temCorpo } from '../../regras/veiculo/corpo'
import { ondeBoia } from '../../regras/veiculo/naAgua'
import { veiculoQueElaDirige } from '../../regras/veiculo/naTela'
import { comNivel } from '../../regras/veiculo/noAr'
import { ateOndeATrilhaVai } from '../../regras/veiculo/trilha'
import type { Agua, FloorPiece, MapData, Prop, RegionPoint, Token, Wall } from '../../types/map'
import type { TipoDaObra } from '../../types/mapa/cidadeDoMar'
import { andarAtrasDaMao, levarAMao, soltarOVeiculo, type ArrastoDeQuemDirige, type TelaDeQuemDirige } from './volanteNaMao'

const G = 64
const QUADRO_MS = 1000 / 60
/** O combinado: o ponto em que ela viu parar e o que o mestre aceitou, em casas. */
const DIFERENCA_MAXIMA = 0.1
const casas = (pares: readonly (readonly [number, number])[]): RegionPoint[] => pares.map(([x, y]) => ({ x: x * G, y: y * G }))
const px = (pares: readonly (readonly [number, number])[]): RegionPoint[] => pares.map(([x, y]) => ({ x, y }))

/** Dois rios de mão, um por cima do outro, com a margem torta de verdade: era entre as casas 9,1 e 9,6 que o bote voltava. */
const RIOS: Agua[] = [
  { id: 'sul', tipo: 'rio', cor: '#2f7f8f', largura: 2, pontos: px([[0, 243.6], [34.2, 243.6], [76.1, 241.1], [172.3, 241.1], [204.4, 238.6], [243.8, 236.2], [278.4, 233.7], [357.3, 233.7], [507.7, 233.7], [547.1, 238.6], [586.6, 241.1], [626.1, 243.6], [668, 248.5], [709.9, 250.9], [742, 250.9], [850.5, 250.9], [885, 248.5], [917, 241.1], [949.1, 233.7], [983.6, 231.2], [1028, 231.2], [1074.9, 236.2], [1111.8, 241.1], [1143.9, 243.6], [1178.4, 248.5], [1254.9, 250.9]]) },
  { id: 'norte', tipo: 'rio', cor: '#2f7f8f', largura: 2, pontos: px([[0, 156], [78.6, 157.4], [169.8, 158.7], [251.2, 167.5], [328.3, 171.2], [425.7, 169.7], [478.2, 164.3], [530.7, 161.3], [649.2, 159], [685.9, 163.2], [793.6, 161.1], [916.1, 158.7], [989.5, 159.7], [1080.1, 165.3], [1151.5, 170.9], [1265.5, 167.4]]) },
]
const LAGO_TORTO: Agua = { id: 'lago', tipo: 'lago', cor: '#2f7f8f', pontos: casas([[4, 5.3], [8.1, 3.2], [13.3, 4.4], [16.7, 8.9], [14.2, 13.6], [9.4, 15.1], [4.6, 12.2], [2.9, 8.4]]) }
const TANQUE: Agua = { id: 'tanque', tipo: 'lago', reto: true, cor: '#2f7f8f', pontos: casas([[3, 3], [16, 3], [16, 14], [3, 14]]) }

/** A Ana dirigindo uma peça em `onde`, num mapa de 20 casas de lado. */
function mesa(mobilia: 'bote' | 'carroModerno' | 'dirigivelPequeno', [x, y]: readonly [number, number], extra: Partial<MapData>): MapData {
  const ana: Token = { id: 'ana', characterId: null, name: 'Ana', x: x * G, y: y * G, size: 1, image: null, playerCharacter: true }
  const props: Prop[] = [...(extra.props ?? []), { id: 'peca', src: '', x: x * G, y: y * G, width: 3 * G, height: 1.5 * G, linkedMapPath: null, mobilia }]
  const map = objetoViraVeiculo({ ...createEmptyMap('m', 'Beira', 20, 20, G), offFloor: 'free', ...extra, props, tokens: [ana] }, 'peca', 'v')
  return { ...map, tokens: map.tokens.map((t) => (t.veiculo === undefined ? t : { ...t, veiculo: { ...t.veiculo, passageiros: ['ana'] } })) }
}

function oVeiculo(map: MapData) {
  const v = map.tokens.find((t) => t.id === 'v')
  if (v === undefined || !temCorpo(v)) throw new Error('sem veículo')
  return v
}

/** O que chega à tela dela, pelo fio. `visao`, em casas: a curta corta o barranco e a margem no meio. */
function telaDela(map: MapData, visao = 30): TelaDeQuemDirige {
  const { map: recorte, vision, concealed } = filterMapForPlayer(map, 'p1', { p1: ['ana'] }, visao * G)
  return { map: JSON.parse(JSON.stringify(recorte)) as MapData, vision, concealed } // as: é o próprio recorte, de volta do JSON do fio
}

/** Um gesto: a mão passa pelos pontos com o tremor de gente e solta. Onde ela viu parar, e onde o mestre pôs. */
function arrasta(map: MapData, mao: readonly RegionPoint[], vel: number, sorte: () => number, visao?: number): { dela: RegionPoint; doMestre: RegionPoint & { rotation?: number }; andou: number } | null {
  const tela = telaDela(map, visao)
  const veiculo = oVeiculo(map)
  const de = { x: veiculo.x, y: veiculo.y }
  const drag: ArrastoDeQuemDirige = { tokenId: 'ana', ...de, origin: de, label: null, caminho: null }
  let ultimo: RegionPoint = de
  for (const p of mao) {
    const quadros = Math.max(2, Math.ceil((Math.hypot(p.x - ultimo.x, p.y - ultimo.y) / G / vel) * 60))
    for (let k = 1; k <= quadros; k += 1) {
      const t = k / quadros
      expect(levarAMao(drag, tela, { x: ultimo.x + (p.x - ultimo.x) * t + (sorte() - 0.5) * 3, y: ultimo.y + (p.y - ultimo.y) * t + (sorte() - 0.5) * 3 })).toBe(true)
      andarAtrasDaMao(drag, tela, QUADRO_MS)
    }
    ultimo = p
  }
  const trilha = soltarOVeiculo(drag)
  if (trilha === undefined) return null
  const fim = ateOndeATrilhaVai(map, veiculo, trilha.map(([x, y, rotation]) => ({ x, y, rotation })), () => null)
  const dela = { x: drag.x, y: drag.y }
  return { dela, doMestre: fim?.ok === true ? fim.pose : de, andou: Math.hypot(dela.x - de.x, dela.y - de.y) / G }
}

const comOVeiculoEm = (map: MapData, { x, y, rotation }: RegionPoint & { rotation?: number }): MapData => ({ ...map, tokens: map.tokens.map((t) => (t.id === 'v' ? { ...t, x, y, ...(rotation === undefined ? {} : { rotation }) } : { ...t, x, y })) })

/** `gestos` gestos seguidos, cada um de onde o mestre deixou o de antes. `alvo` sorteia por onde a mão vai. */
function sorteio(inicio: MapData, gestos: number, semente: number, alvo: (sorte: () => number, veiculo: RegionPoint) => RegionPoint[], visao?: number): { discordam: string[]; andou: number } {
  const sorte = mulberry32(semente)
  let map = inicio
  let andou = 0
  const discordam: string[] = []
  for (let n = 0; n < gestos; n += 1) {
    const foi = arrasta(map, alvo(sorte, oVeiculo(map)), 3 + 6 * sorte(), sorte, visao)
    if (foi === null) continue
    andou += foi.andou
    const diferenca = Math.hypot(foi.dela.x - foi.doMestre.x, foi.dela.y - foi.doMestre.y) / G
    if (diferenca > DIFERENCA_MAXIMA) discordam.push(`gesto ${n}: ela viu ${(foi.dela.x / G).toFixed(2)}, ${(foi.dela.y / G).toFixed(2)} e o mestre pôs a ${diferenca.toFixed(2)} casa dali`)
    map = comOVeiculoEm(map, foi.doMestre)
  }
  return { discordam, andou }
}

const emVoltaDe = (cx: number, cy: number, raio: number) => (sorte: () => number): RegionPoint[] => {
  const a = sorte() * 2 * Math.PI
  const b = a + (sorte() - 0.5) * 3
  return casas([a, b].map((g) => [cx + Math.cos(g) * raio * (0.8 + 0.5 * sorte()), cy + Math.sin(g) * raio * (0.8 + 0.5 * sorte())] as const))
}

/** A água que barra quem anda a pé, com um caminho atravessado no meio dela, na altura das casas 9 a 11. */
const BAIA: Agua = { id: 'baia', tipo: 'lago', reto: true, barra: true, cor: '#2f7f8f', pontos: casas([[2, 2], [18, 2], [18, 18], [2, 18]]) }
const comPonte = (mobilia: Prop['mobilia'], largura = 18): Partial<MapData> => ({ aguas: [BAIA], props: [{ id: 'ponte', src: '', x: 10 * G, y: 10 * G, width: largura * G, height: 2 * G, linkedMapPath: null, mobilia }] })
const comObra = (tipo: TipoDaObra): Partial<MapData> => {
  const obra: FloorPiece = { id: 'rua', op: 'add', modifiers: {}, material: 'pedra', soPintura: true, rua: true, shape: { kind: 'corridor', points: [{ x: G, y: 10 * G, width: 2 * G }, { x: 19 * G, y: 10 * G, width: 2 * G }] }, obra: { trechos: [[tipo, G, 17 * G]] } }
  return { aguas: [BAIA], floor: [obra] }
}
/** A Bia sentada com ela, no banco de trás. */
const comABia = (map: MapData): MapData => {
  const bia: Token = { id: 'bia', characterId: null, name: 'Bia', x: oVeiculo(map).x - 0.7 * G, y: oVeiculo(map).y, size: 1, image: null, playerCharacter: true }
  return { ...map, tokens: [...map.tokens.map((t) => (t.veiculo === undefined ? t : { ...t, veiculo: { ...t.veiculo, passageiros: ['ana', 'bia'] } })), bia] }
}

describe('o que ela vê ao arrastar é o que o mestre aceita ao soltar', () => {
  it('entre as casas 9,1 e 9,6 da margem, a beira é a mesma na tela dela e no mestre, a cada décimo de px', () => {
    const map = mesa('bote', [5, 3], { aguas: RIOS })
    const tela = telaDela(map)
    const dirige = veiculoQueElaDirige(tela.map, 'ana')
    const noMestre = ondeBoia(map, oVeiculo(map))
    const naTela = dirige === null ? null : ondeBoia(tela.map, dirige.veiculo, {}, dirige.soNaAgua)
    if (noMestre === null || naTela === null) throw new Error('o bote não está preso à água')
    const discordam: string[] = []
    let naBeira = 0
    for (let x = 5824; x <= 6144; x += 1) {
      for (let y = 3100; y <= 3500; y += 1) {
        const p = { x: x / 10, y: y / 10 }
        if (noMestre(p) !== naTela(p)) discordam.push(`${p.x}, ${p.y}`)
        if (noMestre(p) && !noMestre({ x: p.x, y: (y + 1) / 10 })) naBeira += 1
      }
    }
    expect(naBeira).toBeGreaterThanOrEqual(321)
    expect(discordam).toEqual([])
  })

  it.each([
    ['o bote rente à margem do rio, com a mão em terra', mesa('bote', [5, 3], { aguas: RIOS }), 60, (sorte: () => number, v: RegionPoint) => {
      const x = Math.min(18, Math.max(1.5, v.x / G + (sorte() < 0.5 ? -1 : 1) * (2 + 8 * sorte())))
      const y = sorte() < 0.7 ? 4.6 + 2.5 * sorte() : 1.2 - sorte()
      return casas([[v.x / G, y], [x, y + sorte() - 0.5]])
    }],
    ['o bote na beira torta do lago', mesa('bote', [10, 9], { aguas: [LAGO_TORTO] }), 40, emVoltaDe(10, 9, 8)],
    ['o bote na beira reta do tanque', mesa('bote', [10, 9], { aguas: [TANQUE] }), 40, emVoltaDe(9.5, 8.5, 8)],
    ['o carro em volta do lago que barra', mesa('carroModerno', [2, 16.5], { aguas: [{ ...LAGO_TORTO, barra: true }] }), 40, emVoltaDe(10, 9, 6)],
    ['o carro em volta do tanque que barra', mesa('carroModerno', [2, 17], { aguas: [{ ...TANQUE, barra: true }] }), 40, emVoltaDe(9.5, 8.5, 7)],
    ['o carro rente a paredes tortas', mesa('carroModerno', [10, 10], { walls: ([[3, 3, 9.3, 2.1], [9.3, 2.1, 17.2, 4.7], [17.2, 4.7, 16.1, 16.3], [16.1, 16.3, 4.4, 17.2], [4.4, 17.2, 3, 3], [8, 7, 12.3, 6.1]] as const).map(([x1, y1, x2, y2], i): Wall => ({ id: `p${i}`, x1: x1 * G, y1: y1 * G, x2: x2 * G, y2: y2 * G, blocksMove: true, blocksLight: true, door: null })) }), 40, emVoltaDe(10, 10, 7)],
    ['o carro rente ao barranco', mesa('carroModerno', [3, 16], { barranco: { quadrado: G, origem: { x: 0, y: 0 }, quadrados: [], rampas: [], riscos: [{ id: 'r', lado: 1, pontos: casas([[2, 13], [4.2, 11.6], [6.9, 11.1], [9.4, 9.2], [10.8, 6.9], [13.1, 5.2], [16, 4.8], [18.5, 5.1]]) }] } }), 60, (sorte: () => number, v: RegionPoint) => casas([[v.x / G + (sorte() - 0.5) * 6, v.y / G + (sorte() - 0.7) * 8], [v.x / G + (sorte() - 0.5) * 9, v.y / G + (sorte() - 0.7) * 9]]), 10],
  ])('%s', (_nome, mapa, gestos, alvo, visao?: number) => {
    const { discordam, andou } = sorteio(mapa, gestos, 20261227, alvo, visao)
    expect(discordam).toEqual([])
    expect(andou, 'andou de verdade').toBeGreaterThan(gestos)
  })

  it('por baixo da ponte o bote passa, para, vira e sai dos dois lados; o cais de pedra o para, e o carro não ganha a água', () => {
    /** Cada parada da mão. `fica`: onde ele tem de acabar; ausente = na mão. */
    type Parada = readonly [mao: readonly [number, number], fica?: (y: number) => boolean]
    const porBaixo: readonly Parada[] = [[[10, 5]], [[10, 10]], [[10, 15]], [[10, 10]], [[6, 10]], [[6, 5]], [[14, 10]], [[14, 15]]]
    const naBeiraDeBaixo: readonly Parada[] = [[[10, 5], (y) => y > 10.5]]
    const casos: Readonly<Record<string, readonly [map: MapData, paradas: readonly Parada[]]>> = {
      'bote, ponte de objeto': [mesa('bote', [10, 15], comPonte('ponte')), porBaixo],
      'bote, píer de objeto': [mesa('bote', [10, 15], comPonte('pier')), porBaixo],
      'bote, ponte da cidade': [mesa('bote', [10, 15], comObra('pedra')), porBaixo],
      'bote, píer da cidade': [mesa('bote', [10, 15], comObra('pier')), porBaixo],
      'bote que já está debaixo dela': [mesa('bote', [10, 10], comPonte('ponte')), [[[10, 15]], [[10, 10]], [[10, 5]]]],
      'duas no bote': [comABia(mesa('bote', [10, 15], comPonte('ponte'))), porBaixo],
      'bote, cais de pedra': [mesa('bote', [10, 15], comObra('cais')), naBeiraDeBaixo],
      // O carro na ponte anda nela e não cai na água; o dirigível no ar passa por cima de tudo.
      'carro em cima da ponte': [mesa('carroModerno', [6, 10], comPonte('ponte')), [[[14, 10]], [[14, 16], (y) => y < 11.2]]],
      dirigivel: [comNivel(mesa('dirigivelPequeno', [10, 15], comPonte('ponte')), 'v', 'baixo'), porBaixo],
    }
    const faltas: string[] = []
    for (const [nome, [inicio, paradas]] of Object.entries(casos)) {
      const sorte = mulberry32(7)
      let map = inicio
      paradas.forEach(([mao, fica = (y: number) => Math.abs(y - mao[1]) < 1], n) => {
        const foi = arrasta(map, casas([mao]), 5, sorte)
        const fim = foi ?? { dela: oVeiculo(map), doMestre: oVeiculo(map) }
        const [dela, mestre] = [fim.dela, fim.doMestre].map((p) => ({ x: p.x / G, y: p.y / G }))
        if (Math.hypot(dela.x - mestre.x, dela.y - mestre.y) > DIFERENCA_MAXIMA || !fica(dela.y)) faltas.push(`${nome}, parada ${n + 1}: ela viu ${dela.x.toFixed(1)}, ${dela.y.toFixed(1)}; o mestre pôs ${mestre.x.toFixed(1)}, ${mestre.y.toFixed(1)}`)
        map = comOVeiculoEm(map, fim.doMestre)
      })
    }
    expect(faltas).toEqual([])
  })
})
