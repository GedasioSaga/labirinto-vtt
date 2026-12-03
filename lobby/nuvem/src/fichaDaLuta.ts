import { converterFicha, novoContexto } from '../../../client/src/lib/itens/conversao/ficha'
import type { Personagem } from '../../../client/src/lib/personagem'

/**
 * A FICHA COMO A LUTA DO SITE A LÊ (W1 do bloco 13; pendência da B10d-Worker-duelo no plano do balanceador).
 *
 * Desde a E6a dos itens (`f0924b71c`, 26/11) o Atacar lista só a arma EQUIPADA da mochila (`armasDe`). O app passa os
 * cartões das abas Armas e Itens para a mochila ao abrir o mapa (`stores/conversaoDosItens.ts`) e leva as fichas
 * convertidas ao Lobby; a campanha publicada antes disso e não aberta de novo guarda na nuvem a ficha com a arma só no
 * cartão, e o Atacar dela voltava "A arma não está equipada". O Worker não abre mapa: converte aqui, na leitura, sem
 * gravar (a ficha guardada não muda; quando o mestre abrir o app, a conversão de lá a substitui).
 *
 * Sem o Acervo (ele não vai para a nuvem): a vaga nasce do próprio cartão, como `converterFichas([], ...)` faz no app
 * com o Acervo vazio (o dano do cartão, a Força somada, as N primeiras do "Armas por batalha" equipadas). A ficha já
 * convertida volta a MESMA (idempotente), então as campanhas publicadas depois de 26/11 não mudam.
 */
export function fichaDaLuta(doc: Personagem): Personagem {
  return converterFicha(novoContexto([]), doc).personagem
}
