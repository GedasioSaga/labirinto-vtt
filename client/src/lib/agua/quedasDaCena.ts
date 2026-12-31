/**
 * TODAS AS QUEDAS DE UM ANDAR (31/12/2026): as do rio do relevo, onde ele cavou a garganta, e as do rio da Caverna que cai (`Agua.cai`), em cada
 * degrau que ele atravessa. O desenho, o som e o mapa parado perguntam aqui. O passo não muda: a queda é só vista e ouvida.
 *
 * A jogadora entra com o recorte dela: os trechos do rio e a caverna que ela já viu. O degrau que ela não conhece não existe aqui. Pura.
 */
import { ehAberta } from '../../regras/caverna/malha'
import { relevoDoAndar, relevosDoMapa, soORelevo, type MapaComAlturas, type RelevoDePe } from '../../regras/relevo/dePe'
import type { MalhaDoRelevo } from '../../regras/relevo/malha'
import type { Agua, MapData } from '../../types/map'
import type { Cortina } from './cachoeira'
import { quedasDoAndar, quedasDosRios } from './cachoeiraNoRelevo'

export type MapaComQuedas = MapaComAlturas & Pick<MapData, 'grid'>

const caiNaCaverna = (agua: Agua): boolean => agua.cai === true && agua.tipo === 'rio'
const feitas = new WeakMap<MalhaDoRelevo, { readonly aguas: readonly Agua[]; readonly daCaverna: readonly Cortina[]; readonly doRelevo: readonly Cortina[]; readonly todas: readonly Cortina[] }>()

function quedasNosNiveis({ malha, grade }: RelevoDePe, grid: number, aguas: readonly Agua[]): readonly Cortina[] {
  const codigo = malha.caverna?.codigo
  if (codigo === undefined) return []
  return quedasDosRios(malha, grade, grid, aguas.filter(caiNaCaverna), (q) => ehAberta(codigo[q]))
}

/** `piso` ausente = o mapa já é de um andar só. As mesmas entradas devolvem a MESMA lista. */
export function quedasDaCena(map: MapaComQuedas, aguas: readonly Agua[] | undefined, piso?: number): readonly Cortina[] {
  const doAndar = (m: MapaComAlturas): RelevoDePe | undefined => (piso === undefined ? relevosDoMapa(m).at(0) : relevoDoAndar(m, piso))
  const doRelevo = quedasDoAndar(doAndar(soORelevo(map)), map.grid, aguas)
  if (aguas?.some(caiNaCaverna) !== true) return doRelevo
  const comNiveis = doAndar(map)
  if (comNiveis?.malha.caverna === undefined) return doRelevo
  const pronta = feitas.get(comNiveis.malha)
  if (pronta !== undefined && pronta.aguas === aguas && pronta.doRelevo === doRelevo) return pronta.todas
  const daCaverna = pronta !== undefined && pronta.aguas === aguas ? pronta.daCaverna : quedasNosNiveis(comNiveis, map.grid, aguas)
  const todas = daCaverna.length === 0 ? doRelevo : [...doRelevo, ...daCaverna]
  feitas.set(comNiveis.malha, { aguas, daCaverna, doRelevo, todas })
  return todas
}
