import type { ItemDoCatalogo } from '../acervoDeItens'
import { cleanItemName, quantidadeDe } from '../items'
import type { CarriedItem } from '../../types/map'

/**
 * O LOCK PICK (pedido de 30/11/2026: "para fazer o minigame tem que ter o item
 * lock pick ae você adiciona"). É um item como outro qualquer: o mestre o põe
 * no Acervo pelo editor da fechadura e o dá como dá uma chave. A mochila o
 * reconhece pelo NOME, como o "Abre com" da porta (`lib/doorKey.ts`): aparado
 * e sem diferença de maiúscula.
 */

export const NOME_DO_LOCK_PICK = 'Lock pick'

/** Id fixo no Acervo: pôr de novo depois de apagar devolve o mesmo item. */
export const ID_DO_ITEM_LOCK_PICK = 'item_lock_pick'

export const CATEGORIA_DO_LOCK_PICK = 'Ferramenta'

export function itemDoLockPick(): ItemDoCatalogo {
  return {
    id: ID_DO_ITEM_LOCK_PICK,
    nome: NOME_DO_LOCK_PICK,
    imagem: null,
    descricao: 'Gazua de ladrão. Abre fechadura simples de porta de madeira; pode quebrar quando a tentativa falha.',
    categoria: CATEGORIA_DO_LOCK_PICK,
    preco: null,
    empilhavel: true,
  }
}

function comparavel(nome: string): string {
  return cleanItemName(nome).normalize('NFC').toLocaleLowerCase('pt-BR')
}

/** A vaga da mochila que tem um item de nome `nome`; `undefined` = não tem. */
export function vagaDoItem(mochila: readonly CarriedItem[], nome: string): CarriedItem | undefined {
  const procurado = comparavel(nome)
  if (procurado === '') return undefined
  return mochila.find((vaga) => comparavel(vaga.nome) === procurado && quantidadeDe(vaga) > 0)
}

export function temLockPick(mochila: readonly CarriedItem[]): boolean {
  return vagaDoItem(mochila, NOME_DO_LOCK_PICK) !== undefined
}

/**
 * A mochila com UM item de nome `nome` a menos (o lock pick que quebrou, a
 * peça que entrou no mecanismo): a pilha desce um; a última unidade tira a
 * vaga. Sem o item, a mesma mochila.
 */
export function mochilaSemUm(mochila: readonly CarriedItem[], nome: string): CarriedItem[] {
  const vaga = vagaDoItem(mochila, nome)
  if (vaga === undefined) return [...mochila]
  const resta = quantidadeDe(vaga) - 1
  if (resta <= 0) return mochila.filter((outra) => outra !== vaga)
  return mochila.map((outra) => (outra === vaga ? { ...outra, quantidade: resta } : outra))
}
