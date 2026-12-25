import { moveCrossesWall } from '../lib/collision'
import { distanciaAoObjeto, pontoMaisPertoDoObjeto } from '../lib/itemNoMapa'
import { pisoDe } from '../lib/pisoDaEntidade'
import type { MapData, Prop, Wall } from '../types/map'
import { canhaoLigado, type FichaNoChao, type Ponto } from './canhao'
import { paredesComVaoDasPortas } from './vaoDaPorta'

/**
 * DE ONDE SE PEGA O CANHÃO (25/12/2026): a mesma conta no pedido (o mestre) e no botão (a página). A distância vai da ficha
 * à BEIRA da peça, girada e no tamanho em que ela está no mapa: medida até o meio, a peça comprida não se pegava pela
 * culatra. E a mão não atravessa parede: o que barra o passo entre a ficha e a peça barra a pega; a janela e a grade também.
 */

/** Da beira da ficha à beira da peça, em casas: o 1,7 do protótipo (`regras.js:122`) sai do meio de uma ficha de tamanho 1. */
const PEGA_DE_PERTO_CASAS = 1.2
/** A ficha menor que uma casa alcança como a de uma casa. */
const RAIO_MINIMO_CASAS = 0.5

export type RecusaDoPegar = 'Desligado' | 'Só o mestre usa este' | 'Chegue mais perto'
type PecaNoChao = Pick<Prop, 'x' | 'y' | 'width' | 'height' | 'rotation' | 'piso'>
type FichaAoLado = Ponto & Pick<FichaNoChao, 'size'>
type MapaDaPega = Pick<MapData, 'grid' | 'walls'>

/** Esta parede segura a mão? A barreira invisível não: ninguém a vê, e a recusa contaria que ela existe. */
const seguraAMao = (w: Wall): boolean => w.blocksLight || w.hidden !== true || w.naImagem === true

/** A ficha está encostada no canhão? O piso quem confere é quem chama. */
export function encostadaNoCanhao(peca: PecaNoChao, ficha: FichaAoLado, map: MapaDaPega): boolean {
  if (distanciaAoObjeto(peca, ficha) > (Math.max(RAIO_MINIMO_CASAS, (ficha.size ?? 1) / 2) + PEGA_DE_PERTO_CASAS) * map.grid) return false
  const piso = pisoDe(peca)
  const paredes = paredesComVaoDasPortas(map.walls).filter((w) => pisoDe(w) === piso && seguraAMao(w))
  // No canhão torto da seteira a beira mais perto já pode estar do outro lado: o meio dele do lado da ficha também vale.
  return [pontoMaisPertoDoObjeto(peca, ficha), peca].some((ate) => !paredes.some((w) => moveCrossesWall(ficha, ate, w)))
}

/** Quem pode pegar: o mestre sempre (ligado); a jogadora só no canhão do grupo, com "todos", e encostada. */
export function podePegar(peca: PecaNoChao & Pick<Prop, 'canhao'>, quem: 'mestre' | FichaAoLado, map: MapaDaPega): RecusaDoPegar | null {
  if (!canhaoLigado(peca)) return 'Desligado'
  if (quem === 'mestre') return null
  if (peca.canhao.quem !== 'todos' || peca.canhao.lado !== 'grupo') return 'Só o mestre usa este'
  return encostadaNoCanhao(peca, quem, map) ? null : 'Chegue mais perto'
}
