// Sessão do jogador (`main.tsx`): o que a tela da mesa calcula a cada render, antes do JSX (avisos, quem anda, chat, cartões por cima, outro andar).

import type { usarFichasEInventario } from './usarFichasEInventario'
import type { usarMenusNotasECaminho } from './usarMenusNotasECaminho'
import type { usarRevelacaoECartoes } from './usarRevelacaoECartoes'
import type { EstadoNaMesa } from './tipos'
import { latestActionNotice } from '../moveNotice'
import { chatOf } from '../playerConnection'
import { tokenActionReply } from '../tokenCard'
import { floorShown } from '../PlayerFloorTabs'

type EntradaDeCalcularTelaDaMesa = Pick<ReturnType<typeof usarFichasEInventario>, 'ownTokens'> & Pick<ReturnType<typeof usarMenusNotasECaminho>, 'ultimaFichaArrastada' | 'floorTab'> & Pick<ReturnType<typeof usarRevelacaoECartoes>, 'openClue' | 'semPinoNaTela' | 'openToken'> & {
  state: EstadoNaMesa
}

/**
 * Os valores do começo do `if` da mesa no `Session`, na mesma ordem de antes.
 */
export function calcularTelaDaMesa(ctx: EntradaDeCalcularTelaDaMesa) {
  const { state, ownTokens, ultimaFichaArrastada, openClue, semPinoNaTela, openToken, floorTab } = ctx
  const actionNotice = latestActionNotice(state.doorNotice, state.moveNotice)
  // O aviso mais novo é o do movimento (o `id` dos dois sai do mesmo contador).
  const moveNoticeShown = actionNotice !== null && state.moveNotice?.id === actionNotice.id
  // ANDAR ATÉ AQUI e CLICAR PARA ANDAR: quem anda é a última ficha dele que ele
  // arrastou nesta cena (o NPC emprestado, se foi ele), senão a primeira. Sem
  // nenhuma, não há quem ande, e o menu do toque longo vem sem o item.
  const playingMap = state.map
  const fichasDele = ownTokens.flatMap((id) => playingMap.tokens.filter((t) => t.id === id))
  const walkerId = (fichasDele.find((t) => t.id === ultimaFichaArrastada.current) ?? fichasDele.at(0))?.id ?? null
  // CHAT: só de quem joga com ficha; sem ela, a aba nem aparece.
  const chatLog = chatOf(state)
  // Cartão de pista na tela: o Escape é dele, e um toque não pode fechar também o recado.
  const clueCardOpen = openClue !== null || (state.shownClue !== undefined && semPinoNaTela)
  // Cartão do pino (ou a escolha entre pinos) ou da ficha aberto: o Escape é dele, e não fecha junto os cartões de baixo.
  const noCardOnTop = semPinoNaTela && openToken === null
  // Resposta do mestre com texto: vira cartão, no lugar do aviso curto.
  const actionReply = state.tokenAction === undefined ? null : tokenActionReply(state.tokenAction)
  // Outro andar: a memória dele de lá, sem visão, sem ficha e sem toque que peça algo ao mestre.
  const otherFloor = floorTab === null ? null : floorShown(state.andares, floorTab)
  return { otherFloor, walkerId, playingMap, chatLog, noCardOnTop, clueCardOpen, actionReply, moveNoticeShown, actionNotice }
}
