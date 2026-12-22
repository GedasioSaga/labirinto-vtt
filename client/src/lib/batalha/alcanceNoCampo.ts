import type { Point } from '../../pixi/world'
import { aguaEVaoDoPasso, juntarAguaEVao } from '../../regras/movimento/aguaEVao'
import type { MapData } from '../../types/map'
import { paredesParaAndarDoJogador } from '../obstaculosDeObjeto'
import { pisoDe } from '../pisos'
import { casasAoAlcance, montarMapaDosBlocos, type Casa, type ParedeDoPasso } from './blocos'
import type { MuralhaDaZona } from './combate'
import { casaDoToken, pontoDaCasaDaFicha } from './movimentoEmBatalha'
import { casasDasMuralhas, paredesDaMuralha } from './zona'

/**
 * CAMPO DE BATALHA (19/11/2026): as casas ao alcance da ficha que tem a vez,
 * com as paredes do mapa que a tela tem (o mestre: todas; o jogador: as do
 * recorte dele, as mesmas da prévia do passo, `previaDoPasso.ts`). Grade
 * quadrada só (a batalha conta blocos no quadrado).
 *
 * L7 (MUR): `muralhas` são as Muralhas de pé (o mestre: as das zonas da cena;
 * o jogador: as que o host mandou), paredes como na prévia do passo e no host:
 * a casa de pedra fica fora, e o alcance dá a volta nela. A água que barra e o
 * poço da plataforma também (`regras/movimento/aguaEVao.ts`), como no passo.
 *
 * Montar o mapa dos blocos custa (todas as paredes do piso): o cálculo guarda
 * o último e só refaz quando as paredes, os objetos, a Muralha, a casa da
 * ficha ou os blocos que sobram mudam. O arrasto de OUTRA ficha não refaz nada.
 */

/** Teto de blocos para o desenho: passo de mesa nenhum chega perto, e a busca fica pequena. */
export const BLOCOS_DO_ALCANCE_MAX = 40

export type CalculoDoAlcance = (map: MapData, tokenId: string | null, sobra: number | null, muralhas?: readonly MuralhaDaZona[]) => readonly Casa[] | null

/** A Muralha na chave do cache pelo valor (as casas), não pela lista: o mestre tira uma lista nova das zonas a cada desenho. */
function chaveDaMuralha(casas: readonly Casa[]): string {
  return casas.map((casa) => `${casa.col},${casa.row}`).join(';')
}

export function criarCalculoDoAlcance(): CalculoDoAlcance {
  let chave: unknown[] | null = null
  let resultado: readonly Casa[] | null = null
  return (map, tokenId, sobra, muralhas) => {
    if (tokenId === null || sobra === null || sobra <= 0 || map.gridShape !== 'square' || map.grid <= 0) {
      chave = null
      resultado = null
      return null
    }
    const ficha = map.tokens.find((token) => token.id === tokenId)
    if (ficha === undefined) return null
    const casa = casaDoToken({ x: ficha.x, y: ficha.y }, ficha.size, map.grid)
    const blocos = Math.min(BLOCOS_DO_ALCANCE_MAX, Math.floor(sobra))
    const casasDaMuralha = casasDasMuralhas(muralhas)
    const nova = [map.walls, map.props, map.carimbos, map.aguas, map.plataformas, map.plataformasVistas, map.grid, map.width, map.height, tokenId, casa.col, casa.row, blocos, ficha.size, chaveDaMuralha(casasDaMuralha)]
    if (chave !== null && nova.every((valor, i) => valor === chave?.[i])) return resultado
    chave = nova
    const doMapa = paredesParaAndarDoJogador(map.walls, map, pisoDe(ficha), ficha)
    const paredes: readonly ParedeDoPasso[] = casasDaMuralha.length === 0 ? doMapa : [...doMapa, ...paredesDaMuralha(casasDaMuralha, map.grid)]
    const barrado = juntarAguaEVao(aguaEVaoDoPasso(map, ficha, { aguaEscondida: () => false, ponteEscondida: () => false }).noHost)
    const centro = (c: Casa): Point => pontoDaCasaDaFicha(c, ficha.size, map.grid)
    const mapa = { ...montarMapaDosBlocos(paredes, map.grid, map.width, map.height), ...(barrado === undefined ? {} : { barrado: (a: Casa, b: Casa) => barrado(centro(a), centro(b)) }) }
    resultado = casasAoAlcance(mapa, casa, blocos).map((item) => item.casa)
    return resultado
  }
}
