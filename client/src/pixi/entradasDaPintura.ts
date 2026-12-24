import { visibleDrawings, visibleRegions } from '../lib/layers'
import { regioesDaTerra } from '../lib/relevo'
import type { MapData } from '../types/map'
import type { EntradaDoRelevo } from './drawRelevo'
import type { EntradaDasTexturas } from './drawTexturas'

/**
 * De um mapa ao que o relevo e as texturas pintam: a mesma conta para o palco do mestre, a imagem exportada e o andar de
 * baixo (`andarDeBaixo/`). `map` é o de um piso só (`mapaDoPiso`).
 */

/** O que o relevo desenha deste mapa: as salas e os desenhos à vista, e os riscos de penhasco. */
export function entradaDoRelevo(map: MapData): EntradaDoRelevo {
  return {
    cena: map.id,
    mapa: map,
    // ÁGUA: fora do continente, região de água não é terra (`regioesDaTerra`).
    regioes: regioesDaTerra(map, visibleRegions(map.regions, map.hiddenLayers)),
    desenhos: visibleDrawings(map.drawings, map),
    // PENHASCO: os riscos do mestre; a parede nasce na costa debaixo deles.
    penhascos: map.penhascos,
    // TEXTURAS: o chão do alto da borda do penhasco Desenhado (só a malha; a textura do relevo não muda).
    texturas: map.texturas,
  }
}

/**
 * O que a camada das texturas pinta deste mapa: os passos e as formas que o balde enche.
 *
 * PISOS: cada `piso` é uma pintura própria. Trocar de piso cai em "cena nova" e a pintura do piso anterior sai NA HORA,
 * em vez de ficar ~250 ms por cima da planta do outro (a espera é da edição, não da troca).
 */
export function entradaDasTexturas(map: MapData, piso: number): EntradaDasTexturas {
  return {
    cena: `${map.id}|${piso}`,
    mapa: map,
    passos: map.texturas,
    importadas: map.texturasImportadas,
    regioes: visibleRegions(map.regions, map.hiddenLayers),
    desenhos: visibleDrawings(map.drawings, map),
  }
}
