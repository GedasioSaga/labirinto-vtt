/** O CAMPO EM VOLTA (P45) nunca planta em cima do que o mestre pôs, e perto de alguma coisa o bairro novo já nasce sem ele. */
import { describe, expect, it } from 'vitest'
import { geosDoBarranco } from '../../lib/barranco'
import type { MapData, RegionPoint } from '../../types/map'
import { pecasDaEstacao } from '../ferrovia/plataforma'
import { lerBlocoDoQuintal, type PecaDoQuintal } from './blocoDoQuintal'
import { comBairro, mapaDeCapim } from './cidadeGrande.testkit'
import { cantosDoRetangulo, dentroDoContorno, distanciaDaLinha, mistura, type Ponto } from './contas'

const G = 64
const CONTORNO: readonly Ponto[] = [[40, 40], [70, 40], [70, 70], [40, 70]]
/** A volta por onde o mestre pôs as coisas: 13 casas para fora do bairro, no meio das roças. */
const VOLTA: readonly Ponto[] = [[27, 27], [83, 27], [83, 83], [27, 83], [27, 27]]
const NA_VOLTA: readonly Ponto[] = VOLTA.slice(1).flatMap(([x, y], i) => [0, 1, 2, 3, 4, 5, 6].map((k): Ponto => [mistura(VOLTA[i][0], x, k / 7), mistura(VOLTA[i][1], y, k / 7)]))

const px = (pontos: readonly Ponto[]): RegionPoint[] => pontos.map(([x, y]) => ({ x: x * G, y: y * G }))
const capim = mapaDeCapim(110, G)

const doCampo = ({ cidade }: MapData): readonly PecaDoQuintal[] =>
  (cidade?.quintal ?? []).flatMap((b) => lerBlocoDoQuintal(b)).filter((p) => !dentroDoContorno(CONTORNO, p.x, p.y))

/** Pontos espalhados pela peça: a tira inteira, ou o miolo da copa. */
function pontosDaPeca(p: PecaDoQuintal): Ponto[] {
  if (p.tipo !== 'roca') return [[p.x, p.y], ...[0, 1, 2, 3, 4, 5].map((k): Ponto => [p.x + Math.cos(k), p.y + Math.sin(k)])]
  const [a, b, c, d] = cantosDoRetangulo(p.x, p.y, p.giro, p.frente, p.fundo)
  const partes = [0, 0.25, 0.5, 0.75, 1]
  return partes.flatMap((u) => partes.map((v): Ponto => [mistura(mistura(a[0], b[0], u), mistura(d[0], c[0], u), v), mistura(mistura(a[1], b[1], u), mistura(d[1], c[1], u), v)]))
}

const trilho = { id: 'linha', pontos: px([[27, 20], [27, 90]]), tipo: 'carga' as const, bitola: 1.5 } // as const: o tipo da linha é uma lista fechada
const estacao = { id: 'parada', nome: 'Parada', trilho: 'linha', pos: 0.5, lado: 1 as const, esperaS: 4 } // as const: o lado é 1 ou -1
const barranco = { quadrado: G, origem: { x: 0, y: 0 }, quadrados: [], rampas: [], riscos: VOLTA.slice(1).map((p, i) => ({ id: `b${i}`, pontos: px([VOLTA[i], p]), lado: 1 as const, altura: 'alto' as const })) } // as const: listas fechadas

const casos: readonly [nome: string, com: Partial<MapData>, emCima: (x: number, y: number) => boolean][] = [
  ['penhasco', { penhascos: [{ id: 'p', modo: 'riscar', raio: 1.5 * G, pontos: px(VOLTA) }] }, (x, y) => distanciaDaLinha(VOLTA, x, y) < 1.5],
  ['barranco', { barranco }, (x, y) => geosDoBarranco(barranco, 0, G).some((g) => distanciaDaLinha(g.lip.map((p): Ponto => [p[0] / G, p[1] / G]), x, y) < 0.2)],
  ['Caminho antigo', { drawings: [{ id: 'd', kind: 'path', points: px(VOLTA), color: '#8a6a45', width: 3 * G }] }, (x, y) => distanciaDaLinha(VOLTA, x, y) < 1.5],
  ['poça', { pocas: NA_VOLTA.map(([x, y], i) => ({ id: `a${i}`, x: x * G, y: y * G, raio: 2, liquido: 'agua' })) }, (x, y) => NA_VOLTA.some((c) => Math.hypot(c[0] - x, c[1] - y) < 2)],
  ['plataforma', { plataformas: NA_VOLTA.map(([x, y], i) => ({ id: `e${i}`, x: x * G, y: y * G, largura: 3 * G, altura: 3 * G, paradas: [0, 1], atual: 0, segundos: 3, aparencia: 'madeira' })) }, (x, y) => NA_VOLTA.some((c) => x > c[0] && x < c[0] + 3 && y > c[1] && y < c[1] + 3)],
  ['estação de trem', { trilhos: [trilho], estacoes: [estacao] }, (x, y) => (pecasDaEstacao(estacao, [trilho], G)?.pedacos ?? []).some(({ forma: f }) => dentroDoContorno([[f[0] / G, f[1] / G], [f[2] / G, f[3] / G], [f[4] / G, f[5] / G], [f[6] / G, f[7] / G]], x, y))],
]

describe('o campo em volta e o que já está no mapa', () => {
  it.each(casos)('%s no meio do campo: nenhuma roça nem copa em cima, e o bairro sem escolha nasce sem campo', (_nome, com, emCima) => {
    const map: MapData = { ...capim, ...com }
    const pecas = doCampo(comBairro(map, CONTORNO, 7, { campo: true }))
    expect(pecas.length).toBeGreaterThan(20)
    expect(pecas.filter((p) => pontosDaPeca(p).some(([x, y]) => emCima(x, y)))).toEqual([])
    const nasceComCampo = (m: MapData): boolean | undefined => comBairro(m, CONTORNO, 7).cidade?.bairros[0].escolhas.campo
    expect([nasceComCampo(capim), nasceComCampo(map)]).toEqual([true, false])
  })
})
