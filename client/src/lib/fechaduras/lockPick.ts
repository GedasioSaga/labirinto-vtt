import type { ItemDoCatalogo } from '../acervoDeItens'
import { cleanItemName, quantidadeDe } from '../items'
import { PASTAS_MAX, pastasPorPai, type PastaDeItens } from '../pastasDosItens'
import type { CarriedItem } from '../../types/map'
import type { Fechadura } from './tipos'

/**
 * O LOCK PICK (pedido de 30/11/2026: "para fazer o minigame tem que ter o item
 * lock pick ae você adiciona"). É um item como outro qualquer: o mestre o dá
 * como dá uma chave. Desde 01/12/2026 ("Sozinho + desenho") ele entra sozinho
 * no Acervo, com desenho, na pasta Ferramentas, quando a porta é de Lock pick
 * (`lockPickNoAcervo`). A mochila o reconhece pelo NOME, como o "Abre com" da
 * porta (`lib/doorKey.ts`): aparado e sem diferença de maiúscula.
 */

export const NOME_DO_LOCK_PICK = 'Lock pick'

/** Id fixo no Acervo: pôr de novo depois de apagar devolve o mesmo item. */
export const ID_DO_ITEM_LOCK_PICK = 'item_lock_pick'

export const CATEGORIA_DO_LOCK_PICK = 'Ferramenta'

/** A pasta onde o Lock pick mora no Acervo: a de cima chamada "Ferramentas" (ou "Ferramenta"), ou esta, criada com o id fixo. */
export const NOME_DA_PASTA_DAS_FERRAMENTAS = 'Ferramentas'
export const ID_DA_PASTA_DAS_FERRAMENTAS = 'pasta_ferramentas'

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

/** O Lock pick que já está no Acervo: o do id fixo, ou um item com o mesmo nome. */
export function lockPickDoAcervo(itens: readonly ItemDoCatalogo[]): ItemDoCatalogo | undefined {
  const nome = comparavel(NOME_DO_LOCK_PICK)
  return itens.find((item) => item.id === ID_DO_ITEM_LOCK_PICK) ?? itens.find((item) => comparavel(item.nome) === nome)
}

function pastaDasFerramentas(pastas: readonly PastaDeItens[]): PastaDeItens | undefined {
  const nomes = new Set([comparavel(NOME_DA_PASTA_DAS_FERRAMENTAS), comparavel(CATEGORIA_DO_LOCK_PICK)])
  return pastas.find((pasta) => pasta.id === ID_DA_PASTA_DAS_FERRAMENTAS) ?? (pastasPorPai(pastas).get(null) ?? []).find((pasta) => nomes.has(comparavel(pasta.nome)))
}

/**
 * O que gravar no Acervo para o Lock pick estar lá com o desenho (`imagem` =
 * `midia:<id>` já gravada): o item novo na pasta Ferramentas (criada com id
 * fixo se não houver e couber no teto); ou o que já está lá SEM imagem, só
 * ganhando a imagem (nome, descrição, preço e pasta que o mestre mexeu ficam).
 * `null` = já está, com imagem: nada a gravar.
 */
export function lockPickNoAcervo(itens: readonly ItemDoCatalogo[], pastas: readonly PastaDeItens[], imagem: string): { item: ItemDoCatalogo; pastas: PastaDeItens[] } | null {
  const existente = lockPickDoAcervo(itens)
  if (existente !== undefined) return existente.imagem === null ? { item: { ...existente, imagem }, pastas: [...pastas] } : null
  const item = { ...itemDoLockPick(), imagem }
  const achada = pastaDasFerramentas(pastas)
  if (achada !== undefined) return { item: { ...item, pasta: achada.id }, pastas: [...pastas] }
  if (pastas.length >= PASTAS_MAX) return { item, pastas: [...pastas] }
  return { item: { ...item, pasta: ID_DA_PASTA_DAS_FERRAMENTAS }, pastas: [...pastas, { id: ID_DA_PASTA_DAS_FERRAMENTAS, nome: NOME_DA_PASTA_DAS_FERRAMENTAS }] }
}

/** O Lock pick já está no Acervo com o desenho (nada a fazer). */
export function lockPickProntoNoAcervo(itens: readonly ItemDoCatalogo[]): boolean {
  const existente = lockPickDoAcervo(itens)
  return existente !== undefined && existente.imagem !== null
}

/** A vaga da mochila que tem um item de nome `nome`; `undefined` = não tem. */
export function vagaDoItem(mochila: readonly CarriedItem[], nome: string): CarriedItem | undefined {
  const procurado = comparavel(nome)
  if (procurado === '') return undefined
  return mochila.find((vaga) => comparavel(vaga.nome) === procurado && quantidadeDe(vaga) > 0)
}

/**
 * A vaga com a peça que falta no Mecanismo: pelo item do Acervo
 * (`pecaItemId`, a peça escolhida na lista, como o encaixe do puzzle) ou,
 * na porta de antes da lista, pelo nome. `undefined` = não tem, ou não falta peça.
 */
export function vagaDaPeca(mochila: readonly CarriedItem[], fechadura: Pick<Fechadura, 'peca' | 'pecaItemId'>): CarriedItem | undefined {
  if (fechadura.peca === undefined) return undefined
  const itemId = fechadura.pecaItemId
  if (itemId === undefined) return vagaDoItem(mochila, fechadura.peca)
  return mochila.find((vaga) => (vaga.itemId ?? vaga.doVerbete?.solto?.peca) === itemId && quantidadeDe(vaga) > 0)
}

export function temLockPick(mochila: readonly CarriedItem[]): boolean {
  return vagaDoItem(mochila, NOME_DO_LOCK_PICK) !== undefined
}

/**
 * A mochila com UM item da vaga `vaga` a menos (a peça que entrou no
 * mecanismo): a pilha desce um; a última unidade tira a vaga. Sem a vaga, a
 * mesma mochila.
 */
export function mochilaSemUmDaVaga(mochila: readonly CarriedItem[], vaga: CarriedItem | undefined): CarriedItem[] {
  if (vaga === undefined) return [...mochila]
  const resta = quantidadeDe(vaga) - 1
  if (resta <= 0) return mochila.filter((outra) => outra !== vaga)
  return mochila.map((outra) => (outra === vaga ? { ...outra, quantidade: resta } : outra))
}

/** A mochila com UM item de nome `nome` a menos (o lock pick que quebrou). */
export function mochilaSemUm(mochila: readonly CarriedItem[], nome: string): CarriedItem[] {
  return mochilaSemUmDaVaga(mochila, vagaDoItem(mochila, nome))
}
