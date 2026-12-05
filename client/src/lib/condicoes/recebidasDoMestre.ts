import type { CondicaoPropria } from '../../types/map'

/**
 * LC-2 (i), o E6 do laboratório (docs/design/laboratorio-de-mecanicas/PLANO.md §6 LC): as condições CRIADAS PELO MESTRE
 * que chegaram à tela do jogador da LAN, de duas fontes, juntas numa lista só:
 * - a da batalha (`EstadoParaJogador.condicoesCriadas`: as dos selos à vista dele e as que as fichas dele nomeiam), que a
 *   conexão grava a cada `batalha.estado` e zera quando a batalha acaba (`receberCondicoesDoMestre`);
 * - a das fichas (linha 6 da fila, bloco 19: a (g) da LC-3c fora da batalha), que o host manda na mensagem
 *   `condicoes.criadas` na entrada, quando a lista do mestre muda e quando a ficha dele muda (`receberCriadasDasFichas`).
 *   O fim da batalha não a zera; o `welcome` sim (o host conta o que mandou por conexão).
 * A mochila (`player/PlayerInventory.tsx`) e o seletor de condição do editor fora do app (`condicoesNoSeletor.ts`) leem
 * daqui. No app e no site ninguém grava: a lista fica vazia. Puro: sem React, sem rede.
 */

const NENHUMA: readonly CondicaoPropria[] = []

let daBatalha: readonly CondicaoPropria[] = NENHUMA
let dasFichas: readonly CondicaoPropria[] = NENHUMA
let recebidas: readonly CondicaoPropria[] = NENHUMA
/** Cada lista em texto: a mesma lista de novo (a vez que passou, o turno) não troca a referência nem avisa ninguém. */
let assinaturaDaBatalha = '[]'
let assinaturaDasFichas = '[]'
const quemOuve = new Set<() => void>()

/** Grava a lista da batalha (vazia = a batalha acabou ou não há criada à vista) e avisa quem ouve, se mudou. */
export function receberCondicoesDoMestre(lista: readonly CondicaoPropria[]): void {
  const nova = JSON.stringify(lista)
  if (nova === assinaturaDaBatalha) return
  assinaturaDaBatalha = nova
  daBatalha = lista
  juntarEAvisar()
}

/** Grava a lista das fichas dele (`condicoes.criadas`; vazia = nenhuma criada nomeada) e avisa quem ouve, se mudou. */
export function receberCriadasDasFichas(lista: readonly CondicaoPropria[]): void {
  const nova = JSON.stringify(lista)
  if (nova === assinaturaDasFichas) return
  assinaturaDasFichas = nova
  dasFichas = lista
  juntarEAvisar()
}

/** A da batalha primeiro; da das fichas, só a que a batalha não trouxe (o mesmo id é a mesma criada). */
function juntarEAvisar(): void {
  const naBatalha = new Set(daBatalha.map((criada) => criada.id))
  const juntas = [...daBatalha, ...dasFichas.filter((criada) => !naBatalha.has(criada.id))]
  recebidas = juntas.length === 0 ? NENHUMA : juntas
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
