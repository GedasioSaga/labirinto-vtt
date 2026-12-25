import { moveCrossesWall } from '../lib/collision'
import { distanciaAoObjeto, pontoDoObjetoNoMapa, pontoMaisPertoDoObjeto } from '../lib/itemNoMapa'
import { distanciaAoTrecho } from '../lib/linhaDeVisao'
import { pisoDe } from '../lib/pisoDaEntidade'
import type { MapData, Prop, Wall } from '../types/map'
import { culatraDoCanhao } from './bocaDoCanhao'
import { canhaoLigado, type FichaNoChao, type Ponto } from './canhao'
import { paredesComVaoDasPortas } from './vaoDaPorta'

/**
 * DE ONDE SE PEGA O CANHÃO (25/12/2026): a mesma conta no pedido (o mestre) e no botão (a página). A distância vai da ficha
 * à BEIRA da peça, girada e no tamanho em que ela está no mapa: medida até o meio, a peça comprida não se pegava pela
 * culatra. E a mão não atravessa parede: o que barra o passo barra a pega, a janela e a grade também.
 *
 * NA MURALHA, só pega quem está do lado da CULATRA. A ficha tem de alcançar um ponto da beira da peça e, dali, por dentro
 * dela, chegar à culatra, sem parede em nenhum dos dois trechos. Vale qualquer ponto ao alcance, e não só o mais perto: no
 * canhão torto, o mais perto de quem está dentro, junto da parede, já pode estar do lado de fora.
 */

/** Da beira da ficha à beira da peça, em casas: o 1,7 do protótipo (`regras.js:122`) sai do meio de uma ficha de tamanho 1. */
const PEGA_DE_PERTO_CASAS = 1.2
/** A ficha menor que uma casa alcança como a de uma casa. */
const RAIO_MINIMO_CASAS = 0.5
/** Quem já está com o canhão na mão vai este tanto além da pega sem largar, em casas: na beirada ele não pisca. */
export const FOLGA_DE_QUEM_SEGURA_CASAS = 0.25
/** A beira da peça é olhada de tanto em tanto, em casas. */
const PASSO_DA_BEIRA_CASAS = 0.1
/** A culatra é olhada este tanto para dentro da peça, em casas: em cima da linha da parede, vale o lado do meio dela. */
const CULATRA_PARA_DENTRO_CASAS = 0.15
/** Mais perto que isto da linha, em casas, o ponto está em cima da parede. */
const EM_CIMA_DA_PAREDE_CASAS = 0.01

export type RecusaDoPegar = 'Desligado' | 'Só o mestre usa este' | 'Chegue mais perto'
type PecaNoChao = Pick<Prop, 'x' | 'y' | 'width' | 'height' | 'rotation' | 'piso' | 'mobilia'>
type FichaAoLado = Ponto & Pick<FichaNoChao, 'size'>
type MapaDaPega = Pick<MapData, 'grid' | 'walls'>

/** Esta parede segura a mão? A barreira invisível não: ninguém a vê, e a recusa contaria que ela existe. */
const seguraAMao = (w: Wall): boolean => w.blocksLight || w.hidden !== true || w.naImagem === true

/** A volta da peça, em pontos do mapa. */
function beiraDaPeca(peca: PecaNoChao, passo: number): Ponto[] {
  const [mw, mh] = [peca.width / 2, peca.height / 2]
  const aoLongo = (lado: number, ponto: (d: number) => readonly Ponto[]) => {
    const partes = Math.max(1, Math.ceil(lado / passo))
    return Array.from({ length: partes + 1 }, (_, i) => ponto((i / partes - 0.5) * lado)).flat()
  }
  return [...aoLongo(peca.width, (d) => [{ x: d, y: -mh }, { x: d, y: mh }]), ...aoLongo(peca.height, (d) => [{ x: -mw, y: d }, { x: mw, y: d }])].map((p) => pontoDoObjetoNoMapa(peca, p))
}

/** A ficha está encostada no canhão, do lado de quem o usa? O piso da ficha quem confere é quem chama. */
export function encostadaNoCanhao(peca: PecaNoChao, ficha: FichaAoLado, map: MapaDaPega, folgaCasas = 0): boolean {
  const alcance = (Math.max(RAIO_MINIMO_CASAS, (ficha.size ?? 1) / 2) + PEGA_DE_PERTO_CASAS + folgaCasas) * map.grid
  if (distanciaAoObjeto(peca, ficha) > alcance) return false
  const piso = pisoDe(peca)
  const ateOnde = Math.hypot(peca.width, peca.height) / 2 + alcance
  const paredes = paredesComVaoDasPortas(map.walls).filter((w) => pisoDe(w) === piso && seguraAMao(w) && distanciaAoTrecho(peca.x, peca.y, w) <= ateOnde)
  if (paredes.length === 0) return true
  const culatra = culatraDoCanhao(peca, CULATRA_PARA_DENTRO_CASAS * map.grid)
  // A parede que passa por baixo da culatra (a peça ao comprido em cima da muralha) não tem lado de fora.
  const noMeio = paredes.filter((w) => distanciaAoTrecho(culatra.x, culatra.y, w) > EM_CIMA_DA_PAREDE_CASAS * map.grid)
  const livre = (de: Ponto, ate: Ponto, quais: readonly Wall[]) => !quais.some((w) => moveCrossesWall(de, ate, w))
  return [pontoMaisPertoDoObjeto(peca, ficha), ...beiraDaPeca(peca, PASSO_DA_BEIRA_CASAS * map.grid)]
    .some((ponto) => Math.hypot(ponto.x - ficha.x, ponto.y - ficha.y) <= alcance && livre(ficha, ponto, paredes) && livre(ponto, culatra, noMeio))
}

/** Quem pode pegar: o mestre sempre (ligado); a jogadora só no canhão do grupo, com "todos", e encostada. */
export function podePegar(peca: PecaNoChao & Pick<Prop, 'canhao'>, quem: 'mestre' | FichaAoLado, map: MapaDaPega): RecusaDoPegar | null {
  if (!canhaoLigado(peca)) return 'Desligado'
  if (quem === 'mestre') return null
  if (peca.canhao.quem !== 'todos' || peca.canhao.lado !== 'grupo') return 'Só o mestre usa este'
  return encostadaNoCanhao(peca, quem, map) ? null : 'Chegue mais perto'
}
