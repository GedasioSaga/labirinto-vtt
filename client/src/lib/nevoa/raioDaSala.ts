/**
 * RAIO DA SALA: o raio de visão que a Sala impõe a quem está dentro dela.
 * Saiu do recorte do jogador (`lib/fogFilter.ts`) sem mudar comportamento
 * (Fase 3 do plano de arrumação).
 */
import type { MapData, Region, RegionPoint, Token } from '../../types/map'
import { ancestorsOf, pointInPolygonInclusive } from '../roomNesting'
import { isUsablePolygon, strictlyInside } from './salaSecreta'
import { signedArea } from '../floorContour'
import { visionRadiusAt } from '../hazards'

/** "Raio de visão aqui" que vale: número finito e positivo; o resto é ignorado. */
export function roomVisionRadiusOf(region: Region): number | null {
  const raio = region.room?.raioDeVisao
  return typeof raio === 'number' && Number.isFinite(raio) && raio > 0 ? raio : null
}

export interface RadiusRoom {
  points: RegionPoint[]
  radius: number
  area: number
}

/**
 * Raio de visão da ficha: o da Sala MAIS DE DENTRO (menor área) com "Raio de
 * visão aqui" que contém a ficha; sem nenhuma, o do jogador. Nome distinto do
 * `visionRadiusAt` de `./hazards` (a fumaça), que é aplicado por cima deste.
 */
export function roomVisionRadiusAt(point: RegionPoint, rooms: readonly RadiusRoom[], playerRadius: number): number {
  let best: RadiusRoom | null = null
  for (const room of rooms) {
    if (!pointInPolygonInclusive(point, room.points)) continue
    if (best === null || room.area < best.area) best = room
  }
  return best === null ? playerRadius : best.radius
}

/**
 * VISÃO DOS JOGADORES no editor do mestre (pedido de 25/11/2026): o raio que a
 * ficha olho enxerga AGORA, com as regras do `radiusOf` do recorte — a Sala
 * mais de dentro com "Raio de visão aqui" troca o raio, a CEGUEIRA vê a metade
 * e a ZONA DE PERIGO corta por cima (`visionRadiusAt`). `raioDoDono` é o que a
 * sessão aplica à ficha (`HostSession.tokenVisionRadii`: cena, fator, período,
 * a emprestada com o raio do dono). A Sala conta como para o jogador: a
 * escondida pelo mestre, ou dentro de uma escondida, não muda o raio; a
 * secreta só conta com a ficha dentro dela, que é quando ela abre para ele.
 */
export function raioDaFichaParaOMestre(map: MapData, token: Pick<Token, 'x' | 'y'>, raioDoDono: number, cega: boolean): number {
  const ponto = { x: token.x, y: token.y }
  const fechada = (r: Region): boolean => r.hidden === true || (r.secret === true && !strictlyInside(r.points, ponto))
  const salas: RadiusRoom[] = []
  for (const r of map.regions) {
    const raio = roomVisionRadiusOf(r)
    if (raio === null || !isUsablePolygon(r.points) || fechada(r)) continue
    if (r.parentId !== undefined && ancestorsOf(map.regions, r.id).some(fechada)) continue
    salas.push({ points: r.points, radius: raio, area: Math.abs(signedArea(r.points)) })
  }
  const normal = roomVisionRadiusAt(ponto, salas, raioDoDono)
  return visionRadiusAt(map, ponto, cega ? normal / 2 : normal)
}
