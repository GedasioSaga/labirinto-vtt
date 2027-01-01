/**
 * DA SETA PARA A CIDADE: a ficha do cais, do rio, da rua ou da muralha abre o Construtor já com ela escolhida. A cidade pode não estar lida
 * ainda: o pedido espera na mão, e `useCidadeAberta` o atende quando a leitura chega.
 */
import type { MapData } from '../../types/map'
import type { Escolhido } from '../../regras/construtor/tipos'
import { useMapStore } from '../mapStore'
import { useConstrutorStore } from './construtorStore'
import { dadosDoConstrutor, registroDaPeca } from './fazerNoConstrutor'
import { useMaoDoConstrutor, type PecaDaSeta } from './maoDoConstrutor'

export function abrirNoConstrutor(peca: PecaDaSeta): void {
  useMaoDoConstrutor.getState().abrir('selecionar')
  useConstrutorStore.getState().escolher([])
  useMaoDoConstrutor.setState({ daSeta: peca })
  useMapStore.getState().setActiveTool('construtor')
}

const noCatalogo = (map: MapData, id: number): Escolhido | null => {
  const tabelas = dadosDoConstrutor(map)?.tabelas
  const tabela = (['obras', 'ruas', 'aguas'] as const).find((t) => tabelas?.[t].some((r) => r.id === id)) // as const: as três tabelas em que a peça pode estar
  return tabela === undefined ? null : { tabela, id }
}
/** O registro que a peça é no Construtor; `null` = ela não entrou nele. */
export function daSetaNoConstrutor(map: MapData, peca: PecaDaSeta): Escolhido | null {
  if ('muro' in peca) return { tabela: 'muros', id: peca.muro }
  const id = registroDaPeca(map, peca.peca)
  return id === null ? null : noCatalogo(map, id)
}
