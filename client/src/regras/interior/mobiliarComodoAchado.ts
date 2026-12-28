import type { MapData, Prop, Region } from '../../types/map'
import { mobiliarSala, type PedidoDoInterior, type ResultadoDoInterior } from './aplicar'
import { objetosDoComodo } from './citados'
import type { ComodoAchado } from './planta/comodosAchados'

/*
 * MOBILIAR UM CÔMODO QUE A CASA JÁ TEM (27/12/2026): as Salas emprestadas da casa entram no mapa só durante a conta, e
 * quem arruma é o `mobiliarSala` de sempre, com a régua de sempre. Volta só a lista de objetos: nenhuma região nova é
 * gravada, e o id emprestado não sai daqui. Pura.
 */

/** O pedido de um cômodo da casa: o do Mobiliar, com o cômodo no lugar da Sala. */
export interface PedidoDoComodo extends Omit<PedidoDoInterior, 'salaId'> {
  readonly comodo: ComodoAchado
  /** Os cômodos da casa inteira: a passagem aberta de um dá para o outro. */
  readonly daCasa: readonly ComodoAchado[]
}

/** As regiões que a casa pede emprestadas: um cômodo cada, e os buracos dele como sub-salas (é assim que a grade os tira). */
const emprestadas = (daCasa: readonly ComodoAchado[]): Region[] =>
  daCasa.filter((c) => c.emprestada).flatMap((c) => [c.regiao, ...c.buracos.map((points, n): Region => ({ ...c.regiao, id: `${c.id}:buraco${n}`, points: [...points], parentId: c.id }))])

/** Os objetos que estão no chão do cômodo; os de um cômodo no meio dele (o buraco) são do outro. */
export const objetosDoComodoAchado = (map: Pick<MapData, 'regions' | 'props'>, c: ComodoAchado): Prop[] =>
  objetosDoComodo({ regions: [...map.regions, ...emprestadas([c])], props: map.props }, c.regiao)

/** Mobilia o cômodo. Recusa = o mesmo mapa. As regiões do mapa são sempre as mesmas de antes. */
export function mobiliarComodoAchado<M extends MapData>(map: M, { comodo, daCasa, ...pedido }: PedidoDoComodo, novoId: () => string): ResultadoDoInterior<M> {
  if (!comodo.emprestada) return mobiliarSala(map, { ...pedido, salaId: comodo.id }, novoId)
  const comEmprestadas: M = { ...map, regions: [...map.regions, ...emprestadas(daCasa)] }
  const resultado = mobiliarSala(comEmprestadas, { ...pedido, salaId: comodo.id }, novoId)
  return { ...resultado, map: resultado.map === comEmprestadas ? map : { ...resultado.map, regions: map.regions } }
}
