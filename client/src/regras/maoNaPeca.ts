import { moveCrossesWall } from '../lib/collision'
import { distanciaAoTrecho } from '../lib/linhaDeVisao'
import { pisoDe } from '../lib/pisoDaEntidade'
import { distanciaAoObjeto, pontoDoObjetoNoMapa, pontoMaisPertoDoObjeto } from '../lib/retanguloDoObjeto'
import type { MapData, Prop, Wall } from '../types/map'
import { comAsCasasDeParede, type MapaComCasas } from './cidade/paredes'
import { paredesComVaoDasPortas } from './vaoDaPorta'

/**
 * A MÃO NA PEÇA (25/12/2026): a ficha alcança esta peça do mapa, sem atravessar parede? Nasceu no canhão da muralha e
 * vale também para o que se colhe do objeto e para o desafio preso a ele. A mão tem de chegar a um ponto da beira da peça e, dali, por dentro dela, ao
 * `miolo` (a culatra do canhão, o meio da horta), sem parede em nenhum dos dois trechos: quem está do outro lado da
 * parede em que a estante encosta não a alcança por trás. Vale qualquer ponto ao alcance, e não só o mais perto.
 */

/** A beira da peça é olhada de tanto em tanto, em casas. */
const PASSO_DA_BEIRA_CASAS = 0.1
/** Mais perto que isto da linha, em casas, o ponto está em cima da parede. */
const EM_CIMA_DA_PAREDE_CASAS = 0.01

export interface Ponto {
  readonly x: number
  readonly y: number
}
export type PecaNoMapa = Pick<Prop, 'x' | 'y' | 'width' | 'height' | 'rotation' | 'piso'>
export type MapaDaMao = Pick<MapData, 'grid' | 'walls'> & MapaComCasas

/** Esta parede segura a mão? A barreira invisível não: ninguém a vê, e a recusa contaria que ela existe. */
const seguraAMao = (w: Wall): boolean => w.blocksLight || w.hidden !== true || w.naImagem === true

/** A volta da peça, em pontos do mapa. */
function beiraDaPeca(peca: PecaNoMapa, passo: number): Ponto[] {
  const [mw, mh] = [peca.width / 2, peca.height / 2]
  const aoLongo = (lado: number, ponto: (d: number) => readonly Ponto[]) => {
    const partes = Math.max(1, Math.ceil(lado / passo))
    return Array.from({ length: partes + 1 }, (_, i) => ponto((i / partes - 0.5) * lado)).flat()
  }
  return [...aoLongo(peca.width, (d) => [{ x: d, y: -mh }, { x: d, y: mh }]), ...aoLongo(peca.height, (d) => [{ x: -mw, y: d }, { x: mw, y: d }])].map((p) => pontoDoObjetoNoMapa(peca, p))
}

/** `alcance`, em px: do meio da ficha à beira da peça. O piso da ficha quem confere é quem chama. */
export function maoAlcancaPeca(peca: PecaNoMapa, ficha: Ponto, map: MapaDaMao, alcance: number, miolo: Ponto): boolean {
  if (distanciaAoObjeto(peca, ficha) > alcance) return false
  const piso = pisoDe(peca)
  const ateOnde = Math.hypot(peca.width, peca.height) / 2 + alcance
  const paredes = comAsCasasDeParede(paredesComVaoDasPortas(map.walls), map, piso, ficha).filter((w) => pisoDe(w) === piso && seguraAMao(w) && distanciaAoTrecho(peca.x, peca.y, w) <= ateOnde)
  if (paredes.length === 0) return true
  // A parede que passa por baixo do miolo (a peça ao comprido em cima da muralha) não tem lado de fora.
  const noMeio = paredes.filter((w) => distanciaAoTrecho(miolo.x, miolo.y, w) > EM_CIMA_DA_PAREDE_CASAS * map.grid)
  const livre = (de: Ponto, ate: Ponto, quais: readonly Wall[]) => !quais.some((w) => moveCrossesWall(de, ate, w))
  return [pontoMaisPertoDoObjeto(peca, ficha), ...beiraDaPeca(peca, PASSO_DA_BEIRA_CASAS * map.grid)]
    .some((ponto) => Math.hypot(ponto.x - ficha.x, ponto.y - ficha.y) <= alcance && livre(ficha, ponto, paredes) && livre(ponto, miolo, noMeio))
}
