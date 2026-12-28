import { campanhaDaSessaoEm, campanhaDoEvento, SEM_CAMPANHA } from '../../lib/preparo/linhaDoTempo'
import { usePreludio } from '../estado/preludio'
import { rascunhoSeguraAPagina } from '../estado/rascunhos'
import { pedirNaLinha, type PedidoNaLinha } from './pedidoNaLinha'

/**
 * Abre a linha do tempo com um pedido. Ela mostra uma campanha por vez: a do
 * filtro só troca se o pedido é de outra. Com algo por salvar na página de
 * agora, ninguém sai dela, e o pedido não fica guardado para depois.
 */
export function irNaLinha(pedido: PedidoNaLinha): void {
  if (rascunhoSeguraAPagina()) return
  const { campanhaId, escolherCampanha, ir } = usePreludio.getState()
  if (campanhaId !== null && campanhaId !== pedido.campanha) escolherCampanha(pedido.campanha === SEM_CAMPANHA ? null : pedido.campanha)
  pedirNaLinha(pedido)
  ir({ secao: 'tempo' })
}

/** Abre a linha do tempo neste evento, na campanha em que ele está. */
export function verNaLinha(eventoId: string): void {
  const { tempo, verbetes } = usePreludio.getState()
  const evento = tempo.tempo?.eventos.find((um) => um.id === eventoId)
  if (tempo.tempo === null || evento === undefined) return
  irNaLinha({ t: 'evento', eventoId, campanha: campanhaDoEvento(evento, tempo.tempo.eras, campanhaDaSessaoEm(verbetes)) })
}
