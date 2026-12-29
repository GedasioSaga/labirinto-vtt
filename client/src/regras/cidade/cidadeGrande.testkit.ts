/**
 * MAPAS DE CIDADE para os testes e as medidas (P30): a cidade grande, de umas 3.000 casas em 520 x 520, feita com os
 * mesmos gestos do mestre, e a pequena, de um bairro só. Nunca entra no programa.
 */
import { createEmptyMap } from '../../lib/mapFactory'
import { buildCaminhoShape, comTerreno } from '../../lib/terrenoDoChao'
import type { FloorPiece, MapData } from '../../types/map'
import type { EscolhasDoBairro, PaletaDoBairro } from '../../types/mapa/cidade'
import { mistura, sorte, type Ponto } from './contas'
import { ESCOLHAS_PADRAO } from './gestos'
import { cenaDoMapa, comACidade, contaDoGesto } from './noMapa'

const LADO = 520
const VOLTA = Math.PI * 2
/** Até onde vai cada coroa de bairros, do meio para fora, em fração do raio. */
const COROAS = [0.34, 0.67, 1]
const AVENIDAS = 8

/** O Caminho que o mestre puxaria com a ferramenta de hoje. Pontos em casas. */
export function caminho(id: string, pontos: readonly Ponto[], larguraEmCasas: number, grid: number, material = 'calcamento'): FloorPiece {
  const shape = buildCaminhoShape(pontos.map(([x, y]) => ({ x: x * grid, y: y * grid })), larguraEmCasas * grid, grid)
  if (shape === null) throw new Error(`caminho ${id} curto demais`)
  return comTerreno({ id, shape, op: 'add', modifiers: {} }, { material, larguraEmCasas, borda: 0.6, contaComoChao: false })
}

export function comBairro(map: MapData, contorno: readonly Ponto[], semente: number, escolhas: Partial<EscolhasDoBairro> = {}, paleta: PaletaDoBairro = 'barro'): MapData {
  return comACidade(map, contaDoGesto(cenaDoMapa(map), { tipo: 'contornar', contorno, semente, escolhas: { ...ESCOLHAS_PADRAO, ...escolhas }, paleta }))
}

/** Um mapa quadrado só de capim: é onde o campo em volta nasce. */
export function mapaDeCapim(lado: number, grid = 64): MapData {
  const capim: FloorPiece = { id: 'capim', shape: { kind: 'rect', cx: (lado / 2) * grid, cy: (lado / 2) * grid, w: lado * grid, h: lado * grid }, op: 'add', modifiers: {} }
  return { ...createEmptyMap('capim', 'Capim', lado, lado, grid), floor: [comTerreno(capim, { material: 'grama-calma', larguraEmCasas: 1, borda: 0, contaComoChao: false })] }
}

/** Um bairro de 46 x 40 com duas ruas do mestre se cruzando dentro dele. */
export function mapaDeUmBairro(semente: number, escolhas: Partial<EscolhasDoBairro> = {}, grid = 64): MapData {
  const vazio = createEmptyMap('bairro', 'Bairro', 64, 60, grid)
  const q = (k: number): number => sorte(semente, 7, k)
  const floor = [
    caminho('rua-a', [[2, 28 + q(0) * 6], [30, 26 + q(1) * 8], [62, 28 + q(2) * 6]], 3, grid),
    caminho('rua-b', [[28 + q(3) * 8, 2], [30 + q(4) * 6, 30], [28 + q(5) * 8, 58]], 2, grid, 'cascalho'),
  ]
  return comBairro({ ...vazio, floor }, [[8, 10], [54, 9], [55, 50], [9, 51]], semente, escolhas)
}

export function mapaDaCidadeGrande(semente = 1, grid = 64): MapData {
  const q = (k: number): number => sorte(semente, 9, k) - 0.5
  const meio = LADO / 2
  /** Ponto na direção `a`, na fração `f` do raio: um quadrado bem arredondado, com ondas. */
  const em = (a: number, f: number): Ponto => {
    const onda = 1 + q(1) * 0.08 * Math.sin(2 * a + q(2) * VOLTA) + q(3) * 0.08 * Math.sin(3 * a + q(4) * VOLTA)
    const r = 241 * f * onda * (Math.abs(Math.cos(a)) ** 3.2 + Math.abs(Math.sin(a)) ** 3.2) ** (-1 / 3.2)
    return [meio + Math.cos(a) * r, meio + Math.sin(a) * r]
  }
  const volta = (f: number, n: number, treme = 0): Ponto[] => {
    const p = Array.from({ length: n }, (_, k) => em((k / n) * VOLTA, f + q(100 + k) * treme))
    return [...p, p[0]]
  }
  const floor: FloorPiece[] = []
  const giro = q(5) * 0.5
  for (let k = 0; k < AVENIDAS; k += 1) {
    const a = giro + (k / AVENIDAS) * VOLTA + q(60 + k) * 0.16
    const larga = k % 2 === 0
    floor.push(caminho(`avenida-${k}`, [em(a, larga ? 0.07 : COROAS[0]), em(a + q(70 + k) * 0.14, 0.5), em(a, larga ? 1.02 : 0.95)], larga ? 4 : 3, grid))
  }
  COROAS.slice(0, 2).forEach((f, k) => floor.push(caminho(`coroa-${k}`, volta(f, 18, 0.03), 3.5, grid)))
  ;[0.19, 0.51, 0.84].forEach((f, k) => floor.push(caminho(`volta-${k}`, volta(f, 22, 0.05), 2.5, grid, 'cascalho')))

  const arco = (a0: number, a1: number, f: number): Ponto[] => Array.from({ length: 15 }, (_, k) => em(mistura(a0, a1, k / 14), f))
  const paletas: PaletaDoBairro[] = ['vinho', 'barro', 'palha', 'barro', 'ardosia', 'barro', 'musgo', 'barro', 'vinho', 'ardosia', 'palha', 'barro', 'vinho']
  const bairros: Ponto[][] = [volta(COROAS[0], 24).slice(0, -1)]
  for (const [coroa, quantos] of [[1, 4], [2, 8]]) {
    for (let k = 0; k < quantos; k += 1) {
      const a0 = giro + (k / quantos) * VOLTA
      const a1 = giro + ((k + 1) / quantos) * VOLTA
      bairros.push([...arco(a0, a1, COROAS[coroa]), ...arco(a1, a0, COROAS[coroa - 1])])
    }
  }
  const vazio: MapData = { ...createEmptyMap('cidade-grande', 'Cidade grande', LADO, LADO, grid), floor }
  return bairros.reduce((map, contorno, k) => comBairro(map, contorno, semente + k, { tamanho: k > 0 ? 0.1 : 0.5, aperto: 1 }, paletas[k % paletas.length]), vazio)
}
