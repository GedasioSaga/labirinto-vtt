import { usoDoObjeto } from '../../../lib/mobilia/usoDoObjeto'
import { pisoDe } from '../../../lib/pisoDaEntidade'
import { distanciaAoObjeto } from '../../../lib/retanguloDoObjeto'
import type { AlcancePeloObjeto } from '../../../lib/tipoDoAlcancePeloObjeto'
import type { MapData, Pin, Token } from '../../../types/map'
import { alcancaPino } from '../../alcance'

/**
 * ENCOSTAR NO BALCÃO (27/12/2026): o "!" da loja mora no meio do balcão, e o balcão de 4 casas é mais largo que o alcance. Com o ponto em
 * cima de um balcão, vale encostar em qualquer lado da peça, com a folga de sempre e sem parede no meio, como no desafio preso a um objeto
 * (`alcancaPino` com `objetoId`); fora dele, a distância até o ponto. O mestre e a jogadora passam o mesmo recorte dela. O balcão se procura
 * no piso da ficha porque o ponto chega à jogadora sem piso.
 */
export function alcancaOBalcao(ficha: Pick<Token, 'x' | 'y' | 'size' | 'piso'>, pin: Pin, recorte: Pick<MapData, 'grid' | 'props'>, pelosObjetos: AlcancePeloObjeto): boolean {
  const balcao = recorte.props.find((p) => p.mobilia !== undefined && usoDoObjeto(p.mobilia)?.papel === 'balcao' && pisoDe(p) === pisoDe(ficha) && distanciaAoObjeto(p, pin) === 0)
  return alcancaPino(ficha, balcao === undefined ? pin : { ...pin, objetoId: balcao.id }, recorte.grid, pelosObjetos)
}
