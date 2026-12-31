import { expect, it } from 'vitest'
import { pontoNaAgua } from '../../lib/agua/forma'
import { cidadeDoMapa } from '../../pixi/cidade/cenaDaCidade'
import { terrenoDeFabrica } from '../../regras/cidade/emVolta/escolhasDoTerreno'
import { FABRICA_DO_IMPERIO } from '../../regras/cidade/imperio/estilos'
import { partesDePe } from '../../regras/cidade/imperio/obrasDePe'
import { COSTEIRA, GRADE as G, cidadeErguida } from '../../regras/cidade/mar/mar.testkit'
import { TRECHO } from '../../regras/cidade/modelos'
import { escolhasLidas } from '../../regras/cidade/pronta/escolhas'
import { casasDaComum, casasNaCidade } from '../../regras/cidade/pronta/planta'
import type { MapData } from '../../types/map'
import type { TerrenoDaCidade } from '../../types/mapa/terrenoDaCidade'
import { cenaEmTexto } from './azulejosNoWorker'
import { LADO_DO_AZULEJO as S, criarPintor, ladoEmCasas, type AndarDaCidade, type CenaDoPintor } from './pintor'

/** O TERRENO EM VOLTA NO PINTOR: a areia respeita o mar, a ferrugem escorre no muro, e o que está de pé na arena é do chão. */
const noTerreno = (map: MapData, terreno: TerrenoDaCidade | undefined): MapData => (map.cidade === undefined ? map : { ...map, cidade: { ...map.cidade, terreno } })
/** A opacidade (e a cor) de cada ponto pedido, em casas, neste andar. */
function lerPontos(map: MapData, andar: AndarDaCidade, nivel: number, pontos: readonly (readonly [number, number])[]): readonly (readonly number[])[] {
  const cidade = cidadeDoMapa(map)
  if (cidade === null) throw new Error('sem cidade')
  const [pintor, lado, feitos] = [criarPintor(), ladoEmCasas(nivel), new Map<string, Uint8Array | null>()]
  // Pelo mesmo texto que leva a cena ao worker: o que se perde nele não chega à tela.
  const cena: CenaDoPintor = JSON.parse(cenaEmTexto(cidade))
  pintor.trocarCena(cena)
  return pontos.map(([x, y]) => {
    const [i, j] = [Math.floor(x / lado), Math.floor(y / lado)]
    const chave = `${i}|${j}`
    if (!feitos.has(chave)) feitos.set(chave, pintor.pintarAzulejo(andar, nivel, i, j))
    const [px, o] = [feitos.get(chave) ?? null, (Math.floor(((y - j * lado) / lado) * S) * S + Math.floor(((x - i * lado) / lado) * S)) * 4]
    return px === null ? [0, 0, 0, 0] : [...px.subarray(o, o + 4)]
  })
}

/** O mar a uma casa da beira: nela, a praia molhada é das duas. */
const AO_REDOR = [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]] as const // as const: pares de números

const capitalEm = (estilo: 'classico' | 'deserto', terreno: 'deserto' | 'ferro'): MapData => {
  const escolhas = escolhasLidas({ tipo: 'imperio', imperio: { ...FABRICA_DO_IMPERIO, estilo }, terreno: terrenoDeFabrica(terreno) })
  return cidadeErguida({ ...escolhas, tamanhoDaPronta: casasNaCidade(escolhas, casasDaComum(escolhas), 7) }, 7)
}

it.each([
  ['a costeira', () => cidadeErguida({ ...COSTEIRA, terreno: terrenoDeFabrica('deserto') }, 7)],
  ['o canal da capital', () => capitalEm('deserto', 'deserto')],
])('%s no deserto: a areia não pinta nem um ponto da água que a grama deixa limpa', (_, erguer) => {
  const map = erguer()
  expect(cidadeDoMapa(map)?.terreno?.qual).toBe('deserto')
  const [mar] = map.aguas ?? []
  const pontos: [number, number][] = []
  for (let y = 0.5; y < map.height; y += 1) for (let x = 0.5; x < map.width; x += 1) if (AO_REDOR.every(([a, b]) => pontoNaAgua(mar, map.grid, (x + a) * G, (y + b) * G))) pontos.push([x, y])
  expect(pontos.length).toBeGreaterThan(500)
  for (const andar of ['quintal', 'telhado'] as const) { // as const: os dois andares por cima da água
    const [grama, areia] = [noTerreno(map, undefined), map].map((m) => lerPontos(m, andar, 3, pontos))
    expect(pontos.filter((_, k) => areia[k][3] > grama[k][3] + 12), andar).toEqual([])
  }
}, 240_000)

it('na areia de ferro a ferrugem escorre no muro da capital, e a bandeira da arena se pinta com o chão, sob a máscara do que ela conhece', () => {
  const map = capitalEm('classico', 'ferro')
  // Três pontos de través em cada pedaço de muro reto: o fio nasce na beira.
  const noMuro = (map.cidade?.muralhas ?? []).flatMap((m) => m.pecas).filter(([tipo]) => tipo === TRECHO).slice(0, 60)
    .flatMap(([, x, y, giro, , largura]) => [-0.4, 0, 0.4].map((v) => [x - Math.sin(giro) * largura * v, y + Math.cos(giro) * largura * v] as const)) // as const: o ponto
  const laranja = (ferrugem: number): number => lerPontos(noTerreno(map, { ...terrenoDeFabrica('ferro'), ferrugem } as TerrenoDaCidade), 'telhado', 1, noMuro).reduce((n, [r, , b]) => n + r - b, 0) / noMuro.length // as: a de ferro com outra ferrugem
  expect(laranja(1) - laranja(0)).toBeGreaterThan(8)

  const arena = map.cidade?.obras?.find((pilha) => pilha.length > 1 && pilha[0][4] === 39) ?? []
  const bandeiras = arena.slice(1).map(([, x, y]) => [x, y] as const) // as const: o ponto
  expect(bandeiras.length).toBeGreaterThan(0)
  expect(lerPontos(map, 'telhado', 1, bandeiras).map((c) => c[3])).toEqual(bandeiras.map(() => 0))
}, 240_000)

it('a areia do vento não entra no piso do palácio nem no da sala, nem para quem só conhece aquele pedaço da cidade', () => {
  const inteiro = capitalEm('classico', 'ferro')
  const palacio = inteiro.cidade?.monumentos?.find((m) => m.tipo === 'palacio')
  if (inteiro.cidade === undefined || palacio === undefined) throw new Error('sem palácio')
  const perto = ([, x, y]: readonly [unknown, number, number, ...unknown[]]): boolean => Math.hypot(x - palacio.x, y - palacio.y) < 45
  // Com pouco da cidade conhecido tudo é beira, e a areia vai até o meio dela.
  const map: MapData = {
    ...inteiro, floor: inteiro.floor.filter((p) => p.shape.kind !== 'corridor'),
    cidade: { ...inteiro.cidade, casas: [], muralhas: undefined, obras: inteiro.cidade.obras?.filter(([corpo]) => perto(corpo)) },
  }
  const dentro = partesDePe(map.cidade?.obras ?? [], []).flatMap(({ feitio, contorno: P }) => (feitio === 'predio' ? [[P.reduce((n, [x]) => n + x, 0) / P.length, P.reduce((n, [, y]) => n + y, 0) / P.length] as const] : [])) // as const: o ponto
  expect(dentro.length).toBeGreaterThan(3)
  const [x, y] = [palacio.x - 60, palacio.y]
  const sala: MapData['regions'][number] = { id: 's', points: [[-6, -6], [6, -6], [6, 6], [-6, 6]].map(([dx, dy]) => ({ x: (x + dx) * G, y: (y + dy) * G })), tag: '', fillColor: '#888888', fillPattern: 'solid', data: {} }
  const naSala = [-4, -2, 0, 2, 4].flatMap((dx) => [-4, 0, 4].map((dy) => [x + dx, y + dy] as const)) // as const: o ponto
  const comSala = { ...map, regions: [sala] }
  const pontos = [...dentro, ...naSala]
  expect(lerPontos(comSala, 'quintal', 1, pontos)).toEqual(lerPontos(noTerreno(comSala, { ...terrenoDeFabrica('ferro'), invade: 0 } as TerrenoDaCidade), 'quintal', 1, pontos)) // as: a de ferro sem vento
}, 240_000)
