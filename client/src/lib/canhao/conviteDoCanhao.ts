import { canhaoPadraoDaPeca, ehPecaDeCanhao } from '../../regras/canhao'
import { useMapStore } from '../../stores/mapStore'
import { useToastStore } from '../../stores/toastStore'
import type { Prop } from '../../types/map'
import { selectionOfItem } from '../selectionModel'

/**
 * O CONVITE DO CANHÃO (25/12/2026): a peça-canhão nasce um objeto comum, e o mestre não sabia que ela atira. Ao pô-la, um
 * aviso curto traz o "Ligar", que liga o canhão com os números da peça e abre a ficha dela. Um aviso só, por mais peças que
 * ele ponha em seguida: vale para a última.
 */
export const CONVITE_DO_CANHAO = 'Este canhão pode atirar.'
export const LIGAR_O_CANHAO = 'Ligar'

export function convidarALigarOCanhao({ id, mobilia }: Pick<Prop, 'id' | 'mobilia'>): void {
  if (!ehPecaDeCanhao(mobilia)) return
  useToastStore.getState().push('info', CONVITE_DO_CANHAO, undefined, {
    chave: 'canhao-convite',
    actions: [{ label: LIGAR_O_CANHAO, run: () => ligar(id) }],
  })
}

/** O botão velho de um aviso não liga a peça que já saiu do mapa, nem refaz os números da que o mestre já ligou. */
function ligar(id: string): void {
  const { map, darCanhaoAPeca, setSelection } = useMapStore.getState()
  const peca = map.props.find((p) => p.id === id)
  if (peca === undefined) return
  if (peca.canhao === undefined) darCanhaoAPeca(id, canhaoPadraoDaPeca(peca.mobilia))
  setSelection(selectionOfItem({ kind: 'prop', id }))
}
