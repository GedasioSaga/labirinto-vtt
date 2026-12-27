import type { MapData } from '../../types/map'
import type { LojaAberta } from '../../types/mapa/moradia'
import { comMoradia } from './mudancas'
import type { Morador } from './quemMoraOnde'

/**
 * UM MORADOR VIRA FICHA (População, fatia 3): ele sai da conta da casa e os números dos que vinham depois descem um, com a cama e a loja de
 * cada um junto. A loja de que ele cuidava passa a ser atendida pela ficha dele. Puro; morador que não existe devolve o MESMO mapa.
 */
export function semOMorador(map: MapData, morador: Morador, atende: { lojaId: string; fichaId: string } | null): MapData {
  const casas = map.moradia?.casas ?? []
  const casa = casas.find((c) => c.id === morador.casa)
  if (casa === undefined || morador.n < 0 || morador.n >= casa.moradores) return map
  const depois = casa.moradores <= 1
    ? casas.filter((c) => c.id !== casa.id)
    : casas.map((c) => (c.id !== casa.id ? c : { ...c, moradores: c.moradores - 1, ...(c.camas === undefined ? {} : { camas: c.camas.filter((_, n) => n !== morador.n) }) }))
  const daLoja = (loja: LojaAberta): LojaAberta => {
    const { dono, ...resto } = loja
    if (loja.id === atende?.lojaId) return { ...resto, ficha: atende.fichaId }
    if (dono === undefined || dono.casa !== casa.id || dono.n < morador.n) return loja
    return dono.n === morador.n ? resto : { ...resto, dono: { casa: dono.casa, n: dono.n - 1 } }
  }
  return comMoradia(map, depois, (map.moradia?.lojas ?? []).map(daLoja))
}
