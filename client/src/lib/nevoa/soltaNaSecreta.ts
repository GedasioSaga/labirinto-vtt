/**
 * A PAREDE SOLTA NA SALA SECRETA FECHADA: a de dentro dela sem o `regionId`, como a do cômodo feito só com paredes e coberto por uma
 * Área secreta. O lugar é a única pista de que ela é da sala. A mesma régua para o recorte (`faseDasParedesTetosEVisao.ts`) e para o
 * que o mestre responde ao lado dele (`escondidoDela.ts`).
 */
import type { Wall } from '../../types/map'
import { pointInPolygonInclusive, pointOnPolygonBorder } from '../roomNesting'
import { wallSamples } from './amostras'
import type { BoxedRing } from './caixas'
import { dentroDaReta } from './paredesDaPortaSecreta'
import { wallStepSamples } from './pincelNoChao'

/** A parede inteira dentro ou na borda de uma das salas, com algum trecho estritamente dentro: a que só corre na borda não conta. */
export function dentroDaSecretaFechada(aneis: readonly BoxedRing[], w: Wall): boolean {
  if (aneis.length === 0) return false
  const minX = Math.min(w.x1, w.x2)
  const maxX = Math.max(w.x1, w.x2)
  const minY = Math.min(w.y1, w.y2)
  const maxY = Math.max(w.y1, w.y2)
  return aneis.some((b) => {
    if (minX < b.minX || maxX > b.maxX || minY < b.minY || maxY > b.maxY) return false
    const samples = wallStepSamples(w) ?? wallSamples(w)
    return samples.every((p) => pointInPolygonInclusive(p, b.ring)) && samples.some((p) => !pointOnPolygonBorder(p, b.ring))
  })
}

const NENHUMA: ReadonlySet<Wall> = new Set()

/**
 * As de `conhecidas` (`paredesComoElaConhece`) que são o lado solto em que ela esbarrou: estão na tela dela, e o lugar não as esconde
 * mais. Pela referência, porque a parede do mestre, com a porta e a cara de verdade, continua escondida.
 */
export function soltasNaTelaDela(walls: readonly Wall[], conhecidas: readonly Wall[], esbarradas: ReadonlySet<string> | undefined, soltaLaDentro: (w: Wall) => boolean): ReadonlySet<Wall> {
  if (esbarradas === undefined || conhecidas === walls) return NENHUMA
  const segurou = walls.filter((w) => esbarradas.has(w.id) && soltaLaDentro(w))
  if (segurou.length === 0) return NENHUMA
  const doMestre = new Set(walls)
  return new Set(conhecidas.filter((c) => !doMestre.has(c) && segurou.some((w) => dentroDaReta(w, c) || dentroDaReta(c, w))))
}
