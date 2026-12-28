import { dentroOuNaBorda } from '../faixasDoPoligono'
import { pisoDe } from '../pisoDaEntidade'
import type { MapData, Region } from '../../types/map'

/*
 * A ÁGUA FEITA DE REGIÃO (28/12/2026): o lago ou o rio que o mestre desenhou como Região e marcou com "É água"
 * (`Region.agua`). O passo das fichas não muda com ela; quem pergunta aqui é a gente de fundo, que não anda na água.
 *
 * A última Região da lista que contém o ponto decide, como no desenho: a terra por cima da água é ilha, e o fundo da Sala por
 * cima dela é chão. A Sala marcada com "É água" não conta (é lugar de gente, com a regra dela), nem a Região que só tem contorno,
 * a secreta e a escondida: a gente desviando do nada contaria à jogadora que ela existe.
 */

interface NaLista {
  readonly points: Region['points']
  readonly agua: boolean
  readonly x0: number
  readonly y0: number
  readonly x1: number
  readonly y1: number
}

function decide(r: Region, piso: number): boolean {
  return (r.room === undefined || r.agua !== true) && r.points.length >= 3 && r.secret !== true && r.hidden !== true && (r.agua === true || r.filled !== false) && pisoDe(r) === piso
}

/** O ponto (px de mundo) está na água de uma Região deste piso? `null` = o piso não tem nenhuma. */
export function aguaDasRegioes(regions: MapData['regions'], piso: number): ((x: number, y: number) => boolean) | null {
  const primeira = regions.findIndex((r) => r.agua === true && decide(r, piso))
  if (primeira < 0) return null
  // A terra que está por baixo de toda água não muda resposta nenhuma.
  const deCima = regions.slice(primeira).filter((r) => decide(r, piso)).reverse().map((r): NaLista => {
    const [xs, ys] = [r.points.map((p) => p.x), r.points.map((p) => p.y)]
    return { points: r.points, agua: r.agua === true, x0: Math.min(...xs), y0: Math.min(...ys), x1: Math.max(...xs), y1: Math.max(...ys) }
  })
  return (x, y) => deCima.find((r) => x >= r.x0 && x <= r.x1 && y >= r.y0 && y <= r.y1 && dentroOuNaBorda({ x, y }, r.points))?.agua === true
}
