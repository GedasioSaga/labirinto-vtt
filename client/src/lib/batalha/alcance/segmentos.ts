/**
 * ALCANCE: AS PAREDES DA CONTA (plano docs/design/habilidades/ALCANCE.md §4). Os obstáculos são os
 * da visão (`visionSegments`, a porta única de toda conta de olhar) no piso de quem usa, do mapa
 * que a tela tem: o mestre e o host, o mapa inteiro; o jogador (e o host medindo por ele), o
 * recorte que saiu para ele, para a conta nunca contar que existe parede escondida.
 *
 * Na grade hexagonal as casas não acendem: só a distância conta, sem parede (§7.2).
 *
 * Puro: sem store, sem rede, sem Pixi.
 */

import type { MapData, NoPiso } from '../../../types/map'
import { relevosDoMapa } from '../../../regras/relevo/dePe'
import { mapaComVaoDasPortas } from '../../../regras/vaoDaPorta'
import { mapaDoPiso, pisoDe } from '../../pisos'
import { visionSegments } from '../../visibility'
import type { MuralhaDaZona } from '../combate'
import { mapaComAsMuralhas } from '../zona'
import type { MapaDoAlcance } from './quemEntra'

/** Pelo recorte do piso (`mapaDoPiso` devolve o mesmo objeto enquanto o mapa não muda): refaz só quando o mapa muda. */
const guardados = new WeakMap<MapData, MapaDoAlcance>()

const doRelevo = (map: MapData, piso: number): Pick<MapaDoAlcance, 'relevo'> =>
  relevosDoMapa(map).length === 0 ? {} : { relevo: { alturas: map.alturas, alturasVistas: map.alturasVistas, caraDasAlturas: map.caraDasAlturas, cavernas: map.cavernas, cavernaVista: map.cavernaVista, caraDaCaverna: map.caraDaCaverna, regions: map.regions, width: map.width, height: map.height, grid: map.grid, piso } }

/** O mapa da conta das casas no piso `piso`. `map.width` e `map.height` são as casas da grade. */
export function mapaDoAlcance(map: MapData, piso: number): MapaDoAlcance {
  const doPiso = mapaDoPiso(map, piso)
  const guardado = guardados.get(doPiso)
  if (guardado !== undefined) return guardado
  const novo: MapaDoAlcance = { segmentos: map.gridShape === 'hex' ? [] : visionSegments(mapaComVaoDasPortas(doPiso)), colunas: map.width, linhas: map.height, grade: map.grid, ...doRelevo(doPiso, piso) }
  guardados.set(doPiso, novo)
  return novo
}

/**
 * L7 (MUR): a conta das casas da mira da `ficha` no mapa da aventura: as paredes do piso dela e, na batalha, a Muralha
 * "passagem e visão" (`mapaComAsMuralhas` em `lib/batalha/zona.ts`, a mesma do host e da Arena). Um lugar só para a mira
 * do mestre (`components/batalha/mesaDoMestre.ts`), a do jogador (`BatalhaDoJogador.tsx`) e a dos outros no chão
 * (`stores/batalha/miraNaMesa.ts`). Sem Muralha = o `mapaDoAlcance` guardado de sempre.
 */
export function mapaDaMiraDaFicha(map: MapData, ficha: NoPiso, muralhas: readonly MuralhaDaZona[] | undefined): MapaDoAlcance {
  const doPiso = mapaDoAlcance(map, pisoDe(ficha))
  return mapaComAsMuralhas(doPiso, muralhas) ?? doPiso
}

/** Pelo mapa da conta: o mesmo objeto enquanto ele não muda, senão a mira se refaria a cada quadro. */
const parciais = new WeakMap<MapaDoAlcance, MapaDoAlcance>()

/** O mapa da mira na tela de uma jogadora (`MapaDoAlcance.parcial`). */
export function comoATelaDela(mapa: MapaDoAlcance): MapaDoAlcance {
  const guardado = parciais.get(mapa)
  if (guardado !== undefined) return guardado
  const novo: MapaDoAlcance = { ...mapa, parcial: true }
  parciais.set(mapa, novo)
  return novo
}
