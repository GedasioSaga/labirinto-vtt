// BATALHA DBT na página do jogador (`main.tsx`): os textos da recusa e o hook que guarda a última até o próximo recorte.

import type { PlayerState } from '../playerConnection'
import { useState, useEffect } from 'react'

/** BATALHA DBT: o host recusou sem dizer por quê (a conferência dele não ensina ids nem vezes). */
const RECUSA_DBT_SEM_MOTIVO = 'O mestre recusou o pedido.'

/** BATALHA DBT: o pedido nem saiu daqui (fora da vez que a tela mostra, conexão fechada, pedido torto). */
export const PEDIDO_DBT_NAO_SAIU = 'O pedido não saiu. Confira a conexão e tente de novo.'

/**
 * BATALHA DBT: a última recusa do host (`batalhaDBT.resultado` com `ok: false`)
 * até o próximo recorte. Pedido aceito muda o recorte e a recusa velha sai;
 * recusado, o recorte não muda e o aviso fica. Os dois no mesmo quadro: fica a recusa.
 */
export function useRecusaDaBatalhaDBT(recusa: PlayerState['batalhaDBTRecusa'], vista: PlayerState['batalhaDBTEstado']): string | null {
  const [mostrada, setMostrada] = useState<PlayerState['batalhaDBTRecusa']>(undefined)
  useEffect(() => setMostrada(undefined), [vista])
  useEffect(() => setMostrada(recusa), [recusa])
  return mostrada === undefined ? null : (mostrada.motivo ?? RECUSA_DBT_SEM_MOTIVO)
}
