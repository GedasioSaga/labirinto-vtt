import type { HostSessionOptions } from '../net/hostSession'
import { useVidaStore } from '../stores/vidaStore'

/**
 * A PEDRA E A LANTERNA DA JOGADORA NO APP (23/12/2026): a sessão já conferiu o pedido (`net/sessao/furtividadeNaSessao.ts`)
 * e aqui ele chega à vida da cena, que guarda a espera, faz o barulho onde a pedra cai e acende a lanterna.
 */
export const furtividadeNoApp: Required<Pick<HostSessionOptions, 'furtividade'>> = {
  furtividade: {
    jogarPedra: (tokenId, alvo, opcoes) => useVidaStore.getState().jogarPedra(tokenId, alvo, opcoes),
    acenderLanterna: (tokenId, acesa) => useVidaStore.getState().acenderLanterna(tokenId, acesa),
  },
}
