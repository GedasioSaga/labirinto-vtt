/**
 * A LANTERNA DO VEÍCULO (30/12/2026): a peça que clareia, andando. A luz é a do objeto parado (`luzDoFogo.ts`: a mesma tabela, a chave e a força do
 * efeito, a cor e o alcance da ficha), no lugar e no tamanho em que ele está agora, e presa à ficha: anda com ela e some com ela do recorte.
 * Nunca se grava no mapa: nasce na leitura, com a dos itens (`luzDoItem.ts`). Pura.
 */
import type { Light } from '../types/map'
import { objetoNoLugar, type FichaComCorpo } from '../regras/veiculo/corpo'
import { luzDoObjeto, raioDaLuzDoObjeto } from './luzDoFogo'

const emTexto = (cor: number): string => `#${cor.toString(16).padStart(6, '0')}`

/** A luz do corpo desta ficha, sem o id; `null` = a peça não clareia, ou está apagada. */
export function luzDaLanterna(token: FichaComCorpo & { id: string }, grid: number): Omit<Light, 'id'> | null {
  const objeto = objetoNoLugar(token, grid)
  const luz = luzDoObjeto(objeto)
  return luz === null ? null : { x: token.x, y: token.y, radius: raioDaLuzDoObjeto(objeto, luz, grid), color: emTexto(luz.cor), intensity: luz.forca, attachedTokenId: token.id }
}
