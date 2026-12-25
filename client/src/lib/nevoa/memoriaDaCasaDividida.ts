import type { Region, RegionPoint } from '../../types/map'
import { type Exploration, forgetInside } from '../exploration'
import { signedArea } from '../floorContour'
import { pisoDe } from '../pisoDaEntidade'
import { roomIsComodo } from '../roomOps'

/*
 * A MEMÓRIA DA CASA DIVIDIDA (segundo conselho dos cômodos, 24/12/2026, item 1). Enquanto era um cômodo só (a chave
 * "Cômodo: aparece só depois de visto" ligada antes de dividir) ou numa versão de antes, quem viu um pedaço da casa ficou
 * com ela INTEIRA no explorado: o contorno dela virou contorno lembrado e todas as células de dentro foram marcadas. Com a
 * planta posta, essa lembrança levantava a névoa do quarto trancado e entregava as paredes dele. O sinal dela é o contorno
 * lembrado do tamanho da casa: dentro da casa já dividida, visão nenhuma desenha um.
 */

/** O contorno lembrado é o da casa com até tantos px de diferença (a memória arredonda a meio px)... */
const FOLGA = 1
/** ...e cobre pelo menos esta parte dela. */
const PARTE_DA_CASA = 0.98

/** As casas deste piso que a planta dividiu com a chave de cômodo ligada. */
const divididasComChave = (regions: readonly Region[], piso: number): readonly RegionPoint[][] =>
  regions.filter((r) => r.planta !== undefined && roomIsComodo(r.room) && pisoDe(r) === piso).map((r) => r.points)

function lembradaInteira(exp: Exploration, casa: readonly RegionPoint[]): boolean {
  const [xs, ys] = [casa.map((p) => p.x), casa.map((p) => p.y)]
  const caixa = { minX: Math.min(...xs), minY: Math.min(...ys), maxX: Math.max(...xs), maxY: Math.max(...ys) }
  const area = Math.abs(signedArea([...casa]))
  const perto = (a: number, b: number): boolean => Math.abs(a - b) <= FOLGA
  return exp.rings.some(
    (r) => perto(r.minX, caixa.minX) && perto(r.minY, caixa.minY) && perto(r.maxX, caixa.maxX) && perto(r.maxY, caixa.maxY) && Math.abs(signedArea(r.points)) >= PARTE_DA_CASA * area,
  )
}

/**
 * Apaga do explorado o que está dentro da casa dividida que ele lembrava inteira; o que se vê agora volta no recorte
 * seguinte, parede por parede. Uma vez só: sem o contorno da casa, não há o que apagar. Devolve se apagou.
 */
export function esquecerACasaInteira(exp: Exploration, regions: readonly Region[], piso: number): boolean {
  const casas = divididasComChave(regions, piso).filter((casa) => lembradaInteira(exp, casa))
  if (casas.length === 0) return false
  forgetInside(exp, casas)
  return true
}
