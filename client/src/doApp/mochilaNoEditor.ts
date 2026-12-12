import type { AppliedItems } from '../net/hostSession'
import type { HostBridge } from '../net/hostBridge'
import { carriedItemsOf } from '../lib/items'
import { mochilaComAVagaAcesa } from '../lib/luzDoItem'
import { fichaComMochila } from '../lib/mochila/juncao'
import type { Personagem } from '../lib/personagem'
import { moedasDe } from '../lib/troca'
import { applyItemsInScene, mochilaMoraNaFicha, personagensAtivos, useAdventureStore } from '../stores/adventureStore'
import { useMapStore } from '../stores/mapStore'
import { useToastStore } from '../stores/toastStore'
import type { Token } from '../types/map'

/** O que a mochila do editor lê do App: o aviso às pontes que servem telas de jogador. */
export interface ContextoDaMochila {
  notificarPontes: (avisar: (ponte: HostBridge) => void) => void
}

/** A MOCHILA no editor: gravar itens do mestre e o "Acender"/"Apagar" do cartão Luzes. Saiu do App como estava. */
export function acoesDaMochila({ notificarPontes }: ContextoDaMochila) {
  /**
   * INVENTÁRIO (acervo de itens, ficha do personagem): a mochila nova gravada
   * na cena do token, fora do desfazer como todo passo de item do mestre, e as
   * telas dos jogadores avisadas. `false` = a cena não está carregada.
   */
  const aplicarItensDoMestre = (change: AppliedItems): boolean => {
    if (!applyItemsInScene(change)) return false
    notificarPontes((ponte) => ponte.notifyMapChanged())
    return true
  }
  /**
   * A ficha dona da mochila do boneco, ou `undefined` quando a dona é o boneco
   * (NPC sem ficha, aventura antes da migração). UM CAMINHO SÓ para o "Acender"
   * (Nº 14 do levantamento de 25/11/2026): é a mesma escolha do "Acender" da
   * ficha do personagem (`inventarioDoMestre` em `components/RpgDialogs.tsx`).
   * O cartão Luzes lia o boneco, a ficha lia a ficha, e dois bonecos da mesma
   * ficha podiam acender vagas de mochilas diferentes.
   */
  const fichaQueGuardaAMochila = (token: Token): Personagem | undefined => {
    const aventura = useAdventureStore.getState()
    if (token.characterId === null || !mochilaMoraNaFicha(aventura)) return undefined
    return personagensAtivos(aventura).find((personagem) => personagem.id === token.characterId)
  }
  /** A mochila que o cartão Luzes mostra: a da dona (ficha vazia = nada, nunca a cópia velha do boneco). */
  const mochilaQueAcende = (token: Token) => {
    const ficha = fichaQueGuardaAMochila(token)
    return ficha === undefined ? carriedItemsOf(token) : (ficha.mochila ?? [])
  }
  /**
   * ITEM QUE ILUMINA: "Acender"/"Apagar" um item da mochila de uma ficha do
   * mapa aberto, pelo cartão Luzes do painel dela — o NPC sem ficha de
   * personagem não tinha onde. Fora do Ctrl+Z, e a luz chega aos jogadores na
   * hora: com a mochila na ficha, pelo funil da aventura (`ajustarPersonagem`,
   * que espelha em todo boneco dela), como a ficha do personagem; sem, pelo
   * caminho dos itens do boneco.
   */
  const acenderItemDaFicha = (tokenId: string, itemId: string, acesa: boolean) => {
    const token = useMapStore.getState().map.tokens.find((t) => t.id === tokenId)
    if (token === undefined) return
    const ficha = fichaQueGuardaAMochila(token)
    // Nada a gravar: a vaga saiu, já não ilumina, ou já está como pedido.
    const mochila = mochilaComAVagaAcesa(mochilaQueAcende(token), itemId, acesa)
    if (mochila === null) return
    const gravou =
      ficha === undefined
        ? aplicarItensDoMestre({ mochilas: [{ tokenId, mochila }] })
        : useAdventureStore.getState().ajustarPersonagem(ficha.id, (atual) => {
            // Lida de novo na ficha de agora: o que mudou desde a leitura acima fica.
            const nova = mochilaComAVagaAcesa(atual.mochila ?? [], itemId, acesa)
            return nova === null ? atual : fichaComMochila(atual, nova, moedasDe(atual))
          })
    if (!gravou) useToastStore.getState().push('error', `Não deu para ${acesa ? 'acender' : 'apagar'} o item.`)
  }
  return { aplicarItensDoMestre, mochilaQueAcende, acenderItemDaFicha }
}
