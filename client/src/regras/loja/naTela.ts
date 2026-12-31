import { lojaParaJogador } from '../../lib/loja'
import type { MapData, Pin } from '../../types/map'

/** O pino que abre na vitrine: um "!" ou "?" em que o mestre montou loja, ou que tem mercadoria à vista. A que só tem o escondido abre igual à vazia. */
export const temVitrine = (pin: Pick<Pin, 'kind' | 'loja' | 'vitrine'>): boolean => (pin.kind === 'exclamacao' || pin.kind === 'interrogacao') && (pin.vitrine !== undefined || lojaParaJogador(pin) !== null)

/** Os pinos do recorte dela, com a marca nos que abrem na vitrine. Só nos que ela vê agora e lê daqui: o lembrado fica como ela o viu, e o "só de perto" espera ela chegar. A TV da mesa não passa por aqui. */
export function comVitrineNaTela(pins: readonly Pin[], map: Pick<MapData, 'pins'>, aVista: ReadonlySet<string>): Pin[] {
  const lojas = new Set(map.pins.filter(temVitrine).map((pin) => pin.id))
  return lojas.size === 0 ? [...pins] : pins.map((pin) => (lojas.has(pin.id) && aVista.has(pin.id) && pin.longe !== true ? { ...pin, vitrineNaTela: true } : pin))
}
