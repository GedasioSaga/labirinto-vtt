import type { Prop } from '../types/map'
import { extintorDeCopia } from './extintor'
import { quadroDeCopia } from './quadro/mudar'

/** A CÓPIA (Ctrl+D, colar, a cena copiada) do quadro de investigação nasce toda escondida e sem bilhete das jogadoras; a do extintor, cheia. */
export function pecaDeUsoDeCopia<T extends Prop>(prop: T): T {
  const cheio = extintorDeCopia(prop)
  return cheio.quadro === undefined ? cheio : { ...cheio, quadro: quadroDeCopia(cheio.quadro) }
}
