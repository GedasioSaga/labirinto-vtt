/**
 * A CIDADE PRONTA EM MUITAS SEMENTES (P35): nos três traçados, por cima de uma sala, de uma parede, de um lago, de uma caverna e de uma
 * ficha do mestre, e a de 10.000 casas. As faltas saem de contas à parte das que erguem a cidade.
 */
import { describe, expect, it } from 'vitest'
import { createEmptyMap } from '../../../lib/mapFactory'
import { deserializeMap, serializeMap } from '../../../lib/mapFile'
import type { MapData, RegionPoint } from '../../../types/map'
import type { CidadePronta, EscolhasDaCidade } from '../../../types/mapa/cidade'
import { porTunel } from '../../caverna/gestos'
import { SEM, celulaEm, lerBlocos } from '../../caverna/malha'
import { aparenciaNova, cenaDaCaverna, comOGesto } from '../../caverna/noMapa'
import { conferir } from '../conferir.testkit'
import { areaDoContorno, cruzamentoDosTrechos, distanciaDoRetangulo, type Ponto } from '../contas'
import { BAIRRO, cantosDaCasa, PORTAO } from '../modelos'
import { cenaDoMapa } from '../noMapa'
import { cenaDaObra } from './caverna'
import { ESCOLHAS_DA_CIDADE, TRACADOS } from './escolhas'
import { aindaEComoNasceu, lugarDaCidade, marcaDaCidade, terrenoDaObra } from './lugar'
import { comALeva, comecarAObra } from './obra'
import { plantaDaCidade } from './planta'

const G = 64
const SEMENTES_POR_TRACADO = 8

/** Um mapa com as coisas do mestre bem no caminho das ruas, do muro e das casas. */
function doMestre(): MapData {
  const quadro = (x: number, y: number, w: number, h: number): RegionPoint[] => [{ x: x * G, y: y * G }, { x: (x + w) * G, y: y * G }, { x: (x + w) * G, y: (y + h) * G }, { x: x * G, y: (y + h) * G }]
  const map: MapData = {
    ...createEmptyMap('mestre', 'Do mestre', 210, 190, G),
    walls: [{ id: 'muro', x1: 60 * G, y1: 92 * G, x2: 75 * G, y2: 80 * G, blocksLight: true, blocksMove: true, door: null }],
    regions: [{ id: 'sala', points: quadro(96, 86, 18, 12), tag: 'Sala', fillColor: '#888888', fillPattern: 'solid', data: {} }],
    aguas: [{ id: 'lago', tipo: 'lago', pontos: quadro(90, 8, 24, 16), cor: '#3377aa' }],
    tokens: [{ id: 'heroi', characterId: null, name: 'Herói', x: 80.5 * G, y: 120.5 * G, size: 1, image: null }],
  }
  const tunel = porTunel(cenaDaCaverna(map, 0, { casca: 3, irregular: 1 }), [[128, 120], [146, 132], [150, 150]], 8)
  return comOGesto(map, 0, tunel, { grao: 1, aparencia: aparenciaNova() })
}

/** As casas, as ruas e as praças que pisam na caverna do mestre, no chão dela ou na rocha, ou na sala dele. */
function emCimaDoMestre(map: MapData): number {
  const blocos = lerBlocos(map.cavernas?.[0].blocos ?? [])
  const [canto, , oposto] = map.regions[0].points
  const naSala = (x: number, y: number): boolean => x * G > canto.x && x * G < oposto.x && y * G > canto.y && y * G < oposto.y
  const pisa = (pontos: readonly Ponto[]): boolean => pontos.some(([x, y]) => naSala(x, y) || celulaEm(blocos, Math.floor(x * 2), Math.floor(y * 2)) !== SEM)
  return (map.cidade?.casas ?? []).filter((c) => pisa(cantosDaCasa(c))).length + cenaDoMapa(map).ruas.filter((r) => !r.beco && pisa(r.linha)).length
}

/** Ergue a cidade com `passosPorLeva` bairros em cada leva. */
function erguer(map: MapData, casas: number, escolhas: EscolhasDaCidade, semente: number, passosPorLeva: number): MapData {
  const lugar = lugarDaCidade(map, casas, escolhas)
  if (lugar.tipo !== 'nasce') throw new Error(lugar.tipo)
  let agora = terrenoDaObra(map, lugar, 'chao-novo').map
  const obra = comecarAObra(cenaDaObra(agora), plantaDaCidade(lugar.casas, escolhas, semente, lugar.lados), lugar.origem)
  for (let anda = true; anda;) {
    for (let k = 0; k < passosPorLeva && anda; k += 1) anda = obra.passo()
    agora = comALeva(agora, structuredClone(obra.leva()), G)
  }
  return agora
}

/** As ruas de gente que cruzam o muro sem portão ali perto, e as casas que pisam nele. */
function faltasDoMuro(map: MapData): { readonly semPortao: number; readonly casasNoMuro: number; readonly portoes: number } {
  const falta = { semPortao: 0, casasNoMuro: 0, portoes: 0 }
  const ruas = cenaDoMapa(map).ruas.filter((r) => !r.beco)
  for (const { p, fechada, largura, pecas } of map.cidade?.muralhas ?? []) {
    const linha: readonly Ponto[] = fechada ? [...p, p[0]] : p
    const portoes = pecas.filter(([tipo]) => tipo === PORTAO)
    falta.portoes += portoes.length
    for (let i = 1; i < linha.length; i += 1) {
      for (const casa of map.cidade?.casas ?? []) if (distanciaDoRetangulo(cantosDaCasa(casa), linha[i - 1], linha[i]) < largura / 2) falta.casasNoMuro += 1
      for (const rua of ruas) {
        for (let j = 1; j < rua.linha.length; j += 1) {
          const onde = cruzamentoDosTrechos(linha[i - 1], linha[i], rua.linha[j - 1], rua.linha[j])
          if (onde !== null && !portoes.some(([, x, y]) => Math.hypot(x - onde[0], y - onde[1]) < 6)) falta.semPortao += 1
        }
      }
    }
  }
  return falta
}

describe('a cidade pronta', () => {
  it('em nenhuma semente a muralha passa da beira do mapa, nem a cidade encolhe para caber nele', () => {
    const passam: string[] = []
    for (const casas of [150, 300, 700, 1000, 3000, 10_000]) {
      for (const { id } of TRACADOS) {
        const tamanhos = Array.from({ length: 20 }, (_, k) => (k + 1) * 7919).map((semente) => {
          const { largura, altura, muralhas: [muro] } = plantaDaCidade(casas, { ...ESCOLHAS_DA_CIDADE, tracado: id }, semente)
          if (Math.max(largura, altura) > 1000 || muro.traco.some(([x, y]) => x < 3 || y < 3 || x > largura - 3 || y > altura - 3)) passam.push(`${casas} ${id} ${semente}`)
          return muro.traco.reduce((soma, [x, y]) => soma + Math.hypot(x - largura / 2, y - altura / 2), 0) / muro.traco.length
        })
        // As ondas da beira mudam a forma, e não o tamanho; a pequena tem poucas quinas, e a média delas dança mais.
        if (Math.max(...tamanhos) / Math.min(...tamanhos) > (casas < 1000 ? 1.08 : 1.03)) passam.push(`${casas} ${id} encolhe`)
      }
    }
    expect(passam).toEqual([])
  })

  it('nos três traçados: nada em cima de nada, portão em toda rua que cruza o muro, e o que era do mestre no lugar', () => {
    const soma = { sobrepostas: 0, naRua: 0, noBarrado: 0, semPortao: 0, casasNoMuro: 0, emCimaDoMestre: 0, vazias: 0, semPortoes: 0 }
    let [casas, longe] = [0, 0]
    const antes = doMestre()
    for (const { id: tracado } of TRACADOS.filter((t) => t.id !== 'sorteado')) {
      for (let semente = 1; semente <= SEMENTES_POR_TRACADO; semente += 1) {
        const map = erguer(antes, 300, { ...ESCOLHAS_DA_CIDADE, tracado, muralhas: semente % 3 === 0 ? 2 : 1, juntas: semente % 2 }, semente, semente)
        const [f, muro] = [conferir(cenaDoMapa(map)), faltasDoMuro(map)]
        casas += f.casas
        longe += f.longeDaRua
        soma.sobrepostas += f.sobrepostas
        soma.naRua += f.naRua
        soma.noBarrado += f.noBarrado
        soma.semPortao += muro.semPortao
        soma.casasNoMuro += muro.casasNoMuro
        soma.emCimaDoMestre += emCimaDoMestre(map)
        if (f.casas < 150) soma.vazias += 1
        if (muro.portoes < 3) soma.semPortoes += 1
        expect([map.regions, map.aguas, map.cavernas, map.tokens, map.walls[0], map.width >= antes.width, map.height >= antes.height]).toEqual([antes.regions, antes.aguas, antes.cavernas, antes.tokens, antes.walls[0], true, true])
      }
    }
    expect(soma).toEqual({ sobrepostas: 0, naRua: 0, noBarrado: 0, semPortao: 0, casasNoMuro: 0, emCimaDoMestre: 0, vazias: 0, semPortoes: 0 })
    expect(longe / casas).toBeLessThanOrEqual(0.05)
  }, 240_000)

  it('torta e em grade com 10.000 casas: nenhum bairro nasce vazio nem pela metade', () => {
    const vazio = createEmptyMap('vazio', 'Vazio', 60, 40, G)
    const piores = ([['torta', 6, 172467], ['grade', null, 7]] as const).map(([tracado, bairros, semente]) => { // as const: o traçado e a semente de cada uma
      const { cidade } = erguer(vazio, 10_000, { ...ESCOLHAS_DA_CIDADE, tracado, bairros }, semente, 5)
      if (cidade === undefined) throw new Error('sem cidade')
      const media = cidade.casas.length / cidade.bairros.reduce((soma, b) => soma + areaDoContorno(b.contorno), 0)
      const cheio = cidade.bairros.map((b) => cidade.casas.filter((c) => c[BAIRRO] === b.id).length / areaDoContorno(b.contorno) / media)
      return [cidade.casas.length > 9_500 && cidade.casas.length <= 10_000, Math.min(...cheio) > 0.6]
    })
    expect(piores).toEqual([[true, true], [true, true]])
  }, 240_000)

  it('espaçadas: nascem as casas pedidas, e no máximo 5% a mais', () => {
    const vazio = createEmptyMap('vazio', 'Vazio', 60, 40, G)
    for (const [casas, tracado] of [[300, 'sorteado'], [900, 'torta'], [2000, 'redonda']] as const) { // as const: o traçado de cada tamanho
      const nasceram = erguer(vazio, casas, { ...ESCOLHAS_DA_CIDADE, tracado, juntas: 0 }, 7, 5).cidade?.casas.length ?? 0
      expect([casas, nasceram >= casas * 0.95 && nasceram <= casas * 1.05], String(nasceram)).toEqual([casas, true])
    }
  }, 240_000)

  it('a mesma semente dá a mesma cidade em qualquer divisão de levas, e a de 10.000 casas volta igual do arquivo', () => {
    const vazio = createEmptyMap('vazio', 'Vazio', 60, 40, G)
    const duas = [1, 3].map((passos) => erguer(vazio, 1000, ESCOLHAS_DA_CIDADE, 5, passos))
    expect(marcaDaCidade(duas[0])).toBe(marcaDaCidade(duas[1]))
    expect(duas[0].cidade?.quintal).toEqual(duas[1].cidade?.quintal)

    const grande = erguer(vazio, 10_000, ESCOLHAS_DA_CIDADE, 7, 5)
    const { cidade } = grande
    if (cidade === undefined) throw new Error('sem cidade')
    expect(cidade.casas.length).toBeGreaterThan(9_500)
    expect([grande.width, grande.height]).toEqual([1000, 1000])
    const f = conferir(cenaDoMapa(grande))
    expect([f.sobrepostas, f.naRua, f.noBarrado]).toEqual([0, 0, 0])
    const pronta: CidadePronta = { semente: 7, escolhas: ESCOLHAS_DA_CIDADE, botao: 'encher', casas: 10_000, origem: [0, 0], lados: [1000, 1000], ruas: ['uma-rua'], grama: 'chao-novo', marca: marcaDaCidade(grande) }
    const marcada: MapData = { ...grande, cidade: { ...cidade, pronta } }
    const volta = deserializeMap(serializeMap(marcada))
    expect(volta.cidade?.casas).toEqual(cidade.casas)
    expect(volta.cidade).toEqual(marcada.cidade)
    expect(volta.floor[0]).toEqual(grande.floor[0])
    expect(aindaEComoNasceu(volta)).toBe(true)
    const [portao] = volta.walls
    const trancado = { ...portao, door: portao.door === null ? null : { ...portao.door, locked: true } }
    expect(aindaEComoNasceu({ ...volta, walls: volta.walls.map((w) => (w === portao ? trancado : w)) }), 'portão trancado é cidade mexida').toBe(false)
  }, 240_000)
})
