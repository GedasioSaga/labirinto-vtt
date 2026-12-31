/**
 * A AREIA EM VOLTA DA CIDADE (P57): o deserto e a areia de ferro, lisos. É a peça de chão da cidade; as dunas, as poças e a margem são
 * pintadas por cima dela (`texturas/cidade/terreno`), no mesmo tom. Fora do painel: quem a põe é o cartão da cidade.
 */
import type { DefinicaoDeTextura } from '../embutidas'
import { empacotar, fbm, misturar, rgb, type Rgb } from '../ruido'

/** Quantas manchas largas e quantos grãos cabem no lado do ladrilho. */
const [MANCHAS, GRAOS] = [5, 64]

function areiaLisa([funda, media, clara]: readonly [Rgb, Rgb, Rgb], semente: number): (u: number, v: number) => number {
  return (u, v) => {
    const mancha = fbm(u, v, MANCHAS, 3, semente)
    const grao = fbm(u, v, GRAOS, 2, semente + 1)
    const t = mancha * 0.7 + grao * 0.3
    return empacotar(t < 0.5 ? misturar(funda, media, t * 2) : misturar(media, clara, t * 2 - 1))
  }
}

export const deserto: DefinicaoDeTextura = { id: 'areia-do-deserto', nome: 'Areia do deserto', escala: 24, cor: areiaLisa([rgb('#c4a078'), rgb('#d6b282'), rgb('#e6c898')], 571), aposentada: true }
export const deFerro: DefinicaoDeTextura = { id: 'areia-de-ferro', nome: 'Areia de ferro', escala: 24, cor: areiaLisa([rgb('#393639'), rgb('#46454b'), rgb('#5a5b62')], 577), aposentada: true }
