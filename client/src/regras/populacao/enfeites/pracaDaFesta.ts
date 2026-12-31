import type { MapData } from '../../../types/map'
import type { BlocoDoQuintal } from '../../../types/mapa/cidade'
import { blocoCom, idDoBloco, lerBlocoDoQuintal, lugarDoBloco, type PecaDoQuintal, type PecaPintada } from '../../cidade/blocoDoQuintal'
import { quemFicaNaPraca } from '../../cidade/pecasDaPraca'
import { pecasDaPraca } from '../../cidade/praca'
import { chaoLimpoDaFesta } from './chaoLimpo'

/*
 * A PRAÇA DURANTE A FESTA: as peças que a cidade pinta nela (`cidade.quintal`) saem do lugar do palco e da roda, e voltam quando a festa acaba.
 * Roda depois de cada mudança dos enfeites, fora do Ctrl+Z; o gesto da cidade no meio da festa faz a mesma conta (`quintalDaCidade`). Pura.
 */

/** O bloco guarda centésimos de casa. */
const MESMO_LUGAR = 0.02

const ehObjeto = (p: PecaDoQuintal): p is PecaPintada => p.tipo === 'objeto'
const mesma = (a: PecaPintada, b: PecaDoQuintal): boolean => ehObjeto(b) && a.peca === b.peca && Math.abs(a.x - b.x) < MESMO_LUGAR && Math.abs(a.y - b.y) < MESMO_LUGAR

/** O que as praças deste mapa têm quando não há festa. */
export function pecasDasPracas({ cidade }: Pick<MapData, 'cidade'>): PecaPintada[] {
  return (cidade?.bairros ?? []).flatMap(({ praca }) => (praca === undefined ? [] : pecasDaPraca(praca, cidade?.estilo)))
}

/** O mapa com as peças das praças que ficam; nada mudou: o MESMO mapa. */
export function comAsPecasDaPraca(map: MapData, fica: (p: PecaPintada) => boolean): MapData {
  const { cidade } = map
  const todas = pecasDasPracas(map)
  if (cidade === undefined || todas.length === 0) return map
  const blocos = new Map(cidade.quintal.map((b) => [b.id, b]))
  const [eram, outros] = [blocos.size, new Map<string, BlocoDoQuintal | null>()]
  for (const id of new Set(todas.map((p) => idDoBloco(p.x, p.y)))) {
    const [bloco, dela] = [blocos.get(id), todas.filter((p) => idDoBloco(p.x, p.y) === id)]
    const [tem, ficam] = [bloco === undefined ? [] : lerBlocoDoQuintal(bloco), dela.filter(fica)]
    // O bloco que já está certo não se escreve de novo: a ordem das peças nele é a de quem o fez.
    if (dela.every((d) => ficam.includes(d) === tem.some((p) => mesma(d, p)))) continue
    const pecas = [...tem.filter((p) => !dela.some((d) => mesma(d, p))), ...ficam]
    outros.set(id, pecas.length === 0 ? null : blocoCom(id, pecas))
  }
  if (outros.size === 0) return map
  for (const [id, bloco] of outros) if (bloco === null) blocos.delete(id); else blocos.set(id, bloco)
  const quintal = [...blocos.values()]
  // O bloco novo entra no lugar dele: a ordem é a do mapa, linha por linha.
  if (blocos.size > eram) quintal.sort((a, b) => { const [[ax, ay], [bx, by]] = [a, b].map((q) => lugarDoBloco(q.id) ?? [0, 0]); return ay - by || ax - bx })
  return { ...map, cidade: { ...cidade, quintal } }
}

/** O mapa com as praças como a festa de agora as deixa: abertas onde ela limpa, inteiras no resto. */
export function comAPracaDaFesta(map: MapData): MapData {
  return comAsPecasDaPraca(map, quemFicaNaPraca(chaoLimpoDaFesta(map)))
}
