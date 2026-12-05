import type { CondicaoPropria } from '../../types/map'

/**
 * LC-2 (i), o E6 do laboratório (docs/design/laboratorio-de-mecanicas/PLANO.md §6 LC): as condições CRIADAS PELO MESTRE
 * que chegaram à tela do jogador da LAN, no recorte da batalha (`EstadoParaJogador.condicoesCriadas`, só as dos selos à
 * vista dele). A conexão do jogador grava a cada `batalha.estado` (`player/playerConnection.ts`); o seletor de condição do
 * editor lê daqui fora do app (`condicoesNoSeletor.ts`). No app e no site ninguém grava: a lista fica vazia.
 * Puro: sem React, sem rede.
 */

const NENHUMA: readonly CondicaoPropria[] = []

let recebidas: readonly CondicaoPropria[] = NENHUMA
/** A lista de agora em texto: a mesma lista de novo (a vez que passou, o turno) não troca a referência nem avisa ninguém. */
let assinatura = '[]'
const quemOuve = new Set<() => void>()

/** Grava a lista que chegou do host (vazia = a batalha acabou ou não há criada à vista) e avisa quem ouve, se mudou. */
export function receberCondicoesDoMestre(lista: readonly CondicaoPropria[]): void {
  const nova = JSON.stringify(lista)
  if (nova === assinatura) return
  assinatura = nova
  recebidas = lista.length === 0 ? NENHUMA : lista
  for (const aviso of quemOuve) aviso()
}

/** As recebidas agora (a mesma referência enquanto nada mudar). */
export function lerCondicoesRecebidas(): readonly CondicaoPropria[] {
  return recebidas
}

/** Ouvir quando a lista muda; devolve o "parar de ouvir". */
export function seguirCondicoesRecebidas(aviso: () => void): () => void {
  quemOuve.add(aviso)
  return () => {
    quemOuve.delete(aviso)
  }
}
