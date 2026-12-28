/**
 * QUEM VAI NO TREM (28/12/2026): estar em cima do vagão é estar a bordo. Não há lista gravada: o lugar da ficha no carro (para a frente e
 * para o lado, em casas) é conta, e com o trem andando ele vira o lugar no mapa. A ficha só leva a marca de quem vai no túnel. Pura.
 */
import type { MapData, RegionPoint, Token } from '../../types/map'
import type { PoseDoVagao } from './composicao'

export interface LugarNoVagao {
  /** A posição do carro na composição; 0 = a locomotiva. */
  vagao: number
  /** Do meio do carro, em casas: para a frente dele e para a direita dele. */
  frente: number
  lado: number
}

type Carro = Pick<PoseDoVagao, 'x' | 'y' | 'ang' | 'comprimento' | 'largura'>

/** Onde este ponto cai no carro, em casas; `null` = fora dele. `folga` (casas) estica o carro. */
export function pontoNoCarro(carro: Carro, p: RegionPoint, grid: number, folga = 0): { frente: number; lado: number } | null {
  const [dx, dy] = [p.x - carro.x, p.y - carro.y]
  const [c, s] = [Math.cos(carro.ang), Math.sin(carro.ang)]
  const [frente, lado] = [dx * c + dy * s, dy * c - dx * s]
  const sobra = folga * grid
  return Math.abs(frente) <= carro.comprimento / 2 + sobra && Math.abs(lado) <= carro.largura / 2 + sobra ? { frente: frente / grid, lado: lado / grid } : null
}

export function lugarNoTrem(poses: readonly Carro[], p: RegionPoint, grid: number): LugarNoVagao | null {
  for (let vagao = 0; vagao < poses.length; vagao += 1) {
    const dentro = pontoNoCarro(poses[vagao], p, grid)
    if (dentro !== null) return { vagao, ...dentro }
  }
  return null
}

/** O lugar no mapa de quem vai neste carro. */
export function lugarNoMapa(carro: Pick<Carro, 'x' | 'y' | 'ang'>, { frente, lado }: Pick<LugarNoVagao, 'frente' | 'lado'>, grid: number): RegionPoint {
  const [c, s] = [Math.cos(carro.ang), Math.sin(carro.ang)]
  return { x: carro.x + (c * frente - s * lado) * grid, y: carro.y + (s * frente + c * lado) * grid }
}

/**
 * O trem em que esta ficha vai por dentro do túnel. A marca (`Token.noTunel`) de um trem que a cena não tem mais (apagado, desfeito, ou a
 * ficha mudou de cena) não vale: presa a ela, a jogadora ficaria invisível e quase cega sem nada na tela que o explicasse.
 */
export const tunelDaFicha = ({ trens }: Pick<MapData, 'trens'>, { noTunel }: Pick<Token, 'noTunel'>): string | undefined =>
  noTunel !== undefined && trens?.some((t) => t.id === noTunel) === true ? noTunel : undefined

/** Há morro entre as duas fichas: uma vai no trem por dentro do túnel e a outra não vai com ela. */
export const separadasPeloMorro = (map: Pick<MapData, 'trens'>, a: Pick<Token, 'noTunel'>, b: Pick<Token, 'noTunel'>): boolean => tunelDaFicha(map, a) !== tunelDaFicha(map, b)

/** Quem vai dentro do túnel enxerga até aqui, em casas. */
const VISAO_NO_TUNEL = 3

/** Os limites da visão da cena com o de quem está no túnel. Ninguém nele: a mesma lista. */
export function noTunelVePouco(map: Pick<MapData, 'tokens' | 'grid' | 'trens'>, limites: ReadonlyMap<string, number>): ReadonlyMap<string, number> {
  const { tokens, grid } = map
  const dentro = map.trens === undefined ? [] : tokens.filter((t) => tunelDaFicha(map, t) !== undefined)
  if (dentro.length === 0) return limites
  const novos = new Map(limites)
  for (const { id } of dentro) novos.set(id, Math.min(VISAO_NO_TUNEL * grid, limites.get(id) ?? Infinity))
  return novos
}

/** Entre os centros de duas fichas de uma casa. */
const ENTRE_FICHAS = 1

/** Um lugar vago no carro, o mais perto de `p`; cheio, o mais perto mesmo assim: no vagão sempre cabe mais um. */
export function lugarLivreNoVagao(carro: Carro, ocupados: readonly RegionPoint[], p: RegionPoint, grid: number): { frente: number; lado: number } {
  const [meioC, meioL] = [Math.max(0, carro.comprimento / 2 / grid - 0.7), Math.max(0, carro.largura / 2 / grid - 0.7)]
  const vagas: { frente: number; lado: number; longe: number; vaga: boolean }[] = []
  for (let frente = -meioC; frente <= meioC + 1e-6; frente += ENTRE_FICHAS) {
    for (let lado = -meioL; lado <= meioL + 1e-6; lado += Math.max(0.5, meioL)) {
      const la = lugarNoMapa(carro, { frente, lado }, grid)
      const vaga = ocupados.every((o) => Math.hypot(o.x - la.x, o.y - la.y) >= 0.9 * ENTRE_FICHAS * grid)
      vagas.push({ frente, lado, vaga, longe: Math.hypot(p.x - la.x, p.y - la.y) })
    }
  }
  const [melhor] = vagas.sort((a, b) => Number(b.vaga) - Number(a.vaga) || a.longe - b.longe)
  return melhor === undefined ? { frente: 0, lado: 0 } : { frente: melhor.frente, lado: melhor.lado }
}
