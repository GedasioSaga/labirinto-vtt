import type { IngredienteNaMesa } from '../regras/alquimia/bancadaLivre'
import { TEXTO_DA_FICHA_RECUSADA, type FichaRecusada } from '../net/protocolo/fichaRecusada'
import type { AlquimiaFrascoMessage, AlquimiaHostMessage, AlquimiaMesaMessage, AlquimiaMotivoDaRecusa } from '../net/protocoloDaAlquimia'

/**
 * MESA DE ALQUIMIA no cliente do jogador: o que chegou do mestre e o que este jogador já mandou, como estado puro. A tela joga o
 * preparo em cima disto; a conexão só guarda o resultado em `PlayerState.alquimia` e manda o que ele faz.
 */

export interface AlquimiaDoJogador {
  sessao: string
  /** A bancada que o mestre abriu: as receitas, a dificuldade e a ficha que mexe nela. */
  convite: Omit<AlquimiaMesaMessage, 'type'>
  /** Quantos "Preparar" este jogador já mandou nesta bancada: vai com o pedido, e o repetido não vale por dois. */
  vez: number
  /** O número que o mestre deu ao preparo de agora. Ausente = nenhum, ou o de antes já se resolveu. */
  preparo?: { id: string; receita?: string; mistura?: IngredienteNaMesa[] }
  /** As notas deste preparo já saíram: não vão duas vezes. */
  fimEnviado: boolean
  /** O que saiu do último preparo. */
  frasco?: Omit<AlquimiaFrascoMessage, 'type'>
  /** O mestre recusou com a bancada aberta; `id` novo a cada recusa. */
  recusa?: { id: number; motivo: AlquimiaMotivoDaRecusa | FichaRecusada }
  /** Quantas vezes a conexão voltou: o preparo do meio se perdeu, sem gastar. */
  quedas: number
}

/** Quanto o aviso da recusa fica na tela, quando a bancada nem abriu. */
export const ALQUIMIA_RECUSA_AVISO_MS = 4000

/** O que o mestre recusou, na voz da mesa. Nada foi gasto em nenhum dos casos. */
export function textoDaRecusaDaAlquimia(motivo: AlquimiaMotivoDaRecusa | FichaRecusada): string {
  switch (motivo) {
    case 'longe':
      return 'Chegue mais perto da mesa de alquimia.'
    case 'batalha':
      return 'Não dá para preparar poções no meio da batalha.'
    case 'falta':
      return 'Falta ingrediente na mochila. Nada foi gasto.'
    case 'cheia':
      return 'A mochila já está cheia deste frasco. Nada foi gasto.'
    case 'cedo':
      return 'O mestre não reconheceu este preparo. Nada foi gasto.'
    case 'indisponivel':
      return 'Não dá para usar esta mesa agora.'
    case 'ficha_recusada':
      return TEXTO_DA_FICHA_RECUSADA
  }
}

/** A mensagem da alquimia aplicada ao estado. O que não é da bancada que está na tela é atrasado, e cai. */
export function receberAlquimia(atual: AlquimiaDoJogador | undefined, msg: AlquimiaHostMessage): AlquimiaDoJogador | undefined {
  if (msg.type === 'alquimia.mesa') {
    const { type: _type, ...convite } = msg
    if (msg.volta === true && atual?.sessao === msg.sessao) {
      const { preparo: _preparo, ...resto } = atual
      return { ...resto, convite, fimEnviado: false, quedas: atual.quedas + 1 }
    }
    return { sessao: msg.sessao, convite, vez: 0, fimEnviado: false, quedas: 0 }
  }
  if (msg.type === 'alquimia.recusado') {
    if (atual?.convite.pinId !== msg.pinId) return atual
    const { preparo, ...resto } = atual
    const id = (atual.recusa?.id ?? 0) + 1
    // A ficha recusada não perde o preparo jogado: o mestre o guardou com o mesmo número, e as notas podem ir de novo.
    if (msg.fichaRecusada === true) return { ...resto, ...(preparo === undefined ? {} : { preparo }), fimEnviado: false, recusa: { id, motivo: 'ficha_recusada' } }
    return { ...resto, fimEnviado: false, recusa: { id, motivo: msg.motivo } }
  }
  if (atual === undefined || atual.sessao !== msg.sessao) return atual
  if (msg.type === 'alquimia.caderno') return { ...atual, convite: { ...atual.convite, caderno: msg.caderno } }
  if (msg.type === 'alquimia.preparo') {
    const { preparo: id, receita, mistura } = msg
    return { ...atual, preparo: { id, ...(receita === undefined ? {} : { receita }), ...(mistura === undefined ? {} : { mistura }) }, fimEnviado: false }
  }
  // O mesmo desfecho outra vez (a volta de uma queda): já está na tela.
  if (atual.frasco?.preparo === msg.preparo) return atual
  const { type: _type, ...frasco } = msg
  const { preparo: _preparo, ...resto } = atual
  return { ...resto, frasco, fimEnviado: false }
}
