/**
 * O CORPO INTEIRO FORA DA PAREDE (29/12/2026): a ficha de 2 casas ou mais, e o veículo, sentavam ao chegar com o corpo por cima de
 * uma parede, porque a conferência usava sempre meia casa. Aqui mora a conta do corpo de verdade, para quem escolhe a casa
 * (`lib/gatherParty.ts`, `lib/pinTravel.ts`) e para o aviso do mestre (`stores/avisoDoCorpoNaParede.ts`).
 *
 * A ficha de até 1 casa não muda: a conta dela é a de sempre.
 */
import { wallBlocksToken } from '../lib/collision'
import { mapaDoPiso, pisoDe } from '../lib/pisos'
import { tokenSizeInSquares } from '../lib/tokenSize'
import type { MapData, RegionPoint, Token, Wall } from '../types/map'
import { comAsCasasDeParede } from './cidade/paredes'
import { paredesComVaoDasPortas } from './vaoDaPorta'
import { temCorpo, type FichaComCorpo } from './veiculo/corpo'
import { corpoCabe, semParedeNoCorpo } from './veiculo/passoDoCorpo'

/** Quem vai sentar: o lado em casas, de quem é redondo, ou a própria ficha, de quem tem corpo comprido (o veículo). */
export type QuemSenta = number | (Token & FichaComCorpo)

/** Folga, em px de mundo, para a parede "passar por dentro" da casa: parede na linha da grade não conta. */
export const WALL_INSIDE_EPSILON = 1

/** A `ficha` como quem senta, com `lado` casas (o que ela terá na cena em que chega). */
export function quemSenta(ficha: Token, lado: number = tokenSizeInSquares(ficha)): QuemSenta {
  return temCorpo(ficha) ? { ...ficha, size: lado } : lado
}

/** O lado de quem senta, em casas. */
export const ladoDeQuemSenta = (quem: QuemSenta): number => (typeof quem === 'number' ? quem : tokenSizeInSquares(quem))

/** Só o corpo de mais de uma casa, ou comprido, tem o que conferir além da meia casa de sempre. */
export const passaDeUmaCasa = (quem: QuemSenta): boolean => typeof quem !== 'number' || quem > 1

/** Distância do ponto ao SEGMENTO da parede. */
export function distanceToSegment(p: RegionPoint, wall: Pick<Wall, 'x1' | 'y1' | 'x2' | 'y2'>): number {
  const dx = wall.x2 - wall.x1
  const dy = wall.y2 - wall.y1
  const lengthSquared = dx * dx + dy * dy
  if (lengthSquared === 0) return Math.hypot(p.x - wall.x1, p.y - wall.y1)
  const t = Math.max(0, Math.min(1, ((p.x - wall.x1) * dx + (p.y - wall.y1) * dy) / lengthSquared))
  return Math.hypot(p.x - (wall.x1 + dx * t), p.y - (wall.y1 + dy * t))
}

const redondoBateNaParede = (lado: number, casa: RegionPoint, grid: number, paredes: readonly Wall[]): boolean =>
  paredes.some((wall) => distanceToSegment(casa, wall) < (Math.max(1, lado) * grid) / 2 - WALL_INSIDE_EPSILON)

/** O corpo inteiro de `quem`, com o centro em `casa`, fica fora das `paredes`? O veículo também não sai do mapa. */
export function corpoLivreDeParede(quem: QuemSenta, casa: RegionPoint, map: Pick<MapData, 'width' | 'height' | 'grid'>, paredes: readonly Wall[]): boolean {
  return typeof quem === 'number' ? !redondoBateNaParede(quem, casa, map.grid, paredes) : corpoCabe({ ...quem, x: casa.x, y: casa.y }, map, paredes)
}

/**
 * A ficha, onde está agora, ficou com o corpo por cima de uma parede do andar dela? Só conta parede que barra de verdade: porta aberta
 * não. De até 1 casa, nunca: ela senta como sempre sentou.
 */
export function corpoNaParede(map: MapData, token: Token): boolean {
  const quem = quemSenta(token)
  if (!passaDeUmaCasa(quem)) return false
  const andar = mapaDoPiso(map, pisoDe(token))
  const paredes = comAsCasasDeParede(paredesComVaoDasPortas(andar.walls), andar, pisoDe(token), token).filter(wallBlocksToken)
  return typeof quem === 'number' ? redondoBateNaParede(quem, token, map.grid, paredes) : !semParedeNoCorpo(quem, map, paredes)
}
