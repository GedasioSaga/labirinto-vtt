import type { MapData, Prop } from '../../../types/map'
import type { Ponto } from '../../../lib/vida/tipos'
import type { Caixa } from '../vaoLivre'
import { noMundo } from './noMundo'

/*
 * O CHÃO QUE A FESTA LIMPA: o que a cidade pinta na praça (as barracas, os bancos, o chafariz) sai de onde o palco e a roda estão, enquanto a
 * festa com a chave `limpa` durar. Nada se guarda além da chave: o lugar sai de onde as duas peças estão agora, e a praça volta inteira quando
 * elas saem. Pura.
 */

/** Livre em volta da roda, para se andar em volta dela; e dos lados, atrás e na frente do palco. Em casas. */
export const LIVRE_NA_RODA_CASAS = 1.4
export const LIVRE_NO_PALCO = { lados: 0.8, atras: 0.4, frente: 3 }

/** A caixa reta em volta da peça girada, com a folga de cada lado dela. */
export function caixaComFolga(centro: Ponto, giro: number, { width, height }: Pick<Prop, 'width' | 'height'>, lados: number, atras: number, frente: number): Caixa {
  const cantos = [-1, 1].flatMap((x) => [-height / 2 - atras, height / 2 + frente].map((y) => noMundo(centro, giro, { x: x * (width / 2 + lados), y })))
  return { x1: Math.min(...cantos.map((p) => p.x)), y1: Math.min(...cantos.map((p) => p.y)), x2: Math.max(...cantos.map((p) => p.x)), y2: Math.max(...cantos.map((p) => p.y)) }
}

/** O lugar do palco e o da roda, com a folga de cada um, em px. */
export const caixaDoPalco = (centro: Ponto, giro: number, molde: Pick<Prop, 'width' | 'height'>, g: number): Caixa => caixaComFolga(centro, giro, molde, LIVRE_NO_PALCO.lados * g, LIVRE_NO_PALCO.atras * g, LIVRE_NO_PALCO.frente * g)
export const caixaDaRoda = (centro: Ponto, molde: Pick<Prop, 'width' | 'height'>, g: number): Caixa => caixaComFolga(centro, 0, molde, LIVRE_NA_RODA_CASAS * g, LIVRE_NA_RODA_CASAS * g, LIVRE_NA_RODA_CASAS * g)

/** Onde a cidade não pinta nada agora, em casas da grade dela: [x0, y0, x1, y1]. */
export function chaoLimpoDaFesta({ festaNoMapa = [], props, grid, cidade }: Pick<MapData, 'festaNoMapa' | 'props' | 'grid' | 'cidade'>): readonly (readonly [number, number, number, number])[] {
  const grade = cidade?.grade ?? grid
  return festaNoMapa.flatMap(({ limpa, pecas }) => (limpa !== true ? [] : pecas.flatMap(({ papel, id }) => {
    const peca = papel === 'palco' || papel === 'roda' ? props.find((p) => p.id === id) : undefined
    if (peca === undefined) return []
    const { x1, y1, x2, y2 } = papel === 'palco' ? caixaDoPalco(peca, peca.rotation ?? 0, peca, grid) : caixaDaRoda(peca, peca, grid)
    return [[x1 / grade, y1 / grade, x2 / grade, y2 / grade] as const] // as const: a caixa como quatro números
  })))
}
