import type { MapData } from '../../types/map'
import { mapForImageExport } from '../mapImageExport'
import { pisoDe } from '../pisoDaEntidade'

/**
 * OS PINOS QUE OS JOGADORES JÁ LIAM neste mapa (24/12/2026): os que o mestre não
 * esconde (oculto, secreto, sala secreta, zona oculta, camada só dele: a mesma
 * conta da imagem dos jogadores) e que alguém da mesa já encontrou. O que ainda
 * está na névoa ninguém leu. O "Quem vê" continua valendo no próprio pino.
 */
export function pinosQueLiam(map: MapData, foiExplorado: (piso: number, ponto: { x: number; y: number }) => boolean): ReadonlySet<string> {
  const liam = new Set<string>()
  for (const piso of new Set(map.pins.map(pisoDe))) {
    const doPiso: MapData = { ...map, pins: map.pins.filter((pin) => pisoDe(pin) === piso) }
    for (const pin of mapForImageExport(doPiso, { grid: false, masterOnly: false }, piso).pins) {
      if (pin.marco === true || foiExplorado(piso, pin)) liam.add(pin.id)
    }
  }
  return liam
}
