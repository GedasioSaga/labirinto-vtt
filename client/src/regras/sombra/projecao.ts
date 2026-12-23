/**
 * A SOMBRA QUE A ALTURA PROJETA (22/12/2026, itens 2 e 3): o rastro que o contorno de uma peça de pé deixa no chão ao
 * andar na direção do sol. É a planta (um cômodo faz a sombra da planta dele, e não de um cubo), por isso serve para a
 * peça vista de cima. Pura. Quem pinta é `pixi/sombra/`.
 */
import type { RegionPoint } from '../../types/map'
import type { SolDaCena } from './sol'

/** Nenhuma sombra passa disto, em casas: a torre de 20 casas ao pôr do sol cobriria o mapa inteiro. */
export const MAIOR_SOMBRA = 4

/** Até onde a sombra de uma peça desta altura anda, em casas. */
export function alcanceDoSol(sol: Pick<SolDaCena, 'comprimento'>, altura: number): number {
  return Math.max(0, Math.min(MAIOR_SOMBRA, altura * sol.comprimento))
}

function area(anel: readonly RegionPoint[]): number {
  let soma = 0
  let a = anel[anel.length - 1]
  for (const b of anel) {
    soma += a.x * b.y - b.x * a.y
    a = b
  }
  return soma
}

/**
 * O contorno e, para cada lado dele virado para longe do sol, o quadrilátero que esse lado varre: a UNIÃO deles é a
 * sombra. Todos saem no mesmo sentido de giro, para quem pinta somar as voltas e não abrir costura entre dois vizinhos.
 * Sem altura (ou sem comprimento), nada.
 */
export function poligonosDaSombra(contorno: readonly RegionPoint[], sol: SolDaCena, altura: number, grid: number): readonly (readonly RegionPoint[])[] {
  const alcance = alcanceDoSol(sol, altura) * grid
  if (alcance <= 0 || contorno.length < 3) return []
  const anel = area(contorno) < 0 ? [...contorno].reverse() : contorno
  const vx = sol.x * alcance
  const vy = sol.y * alcance
  const saida: (readonly RegionPoint[])[] = [anel]
  let a = anel[anel.length - 1]
  for (const b of anel) {
    if (vx * (b.y - a.y) - vy * (b.x - a.x) > 0) saida.push([a, { x: a.x + vx, y: a.y + vy }, { x: b.x + vx, y: b.y + vy }, b])
    a = b
  }
  return saida
}
