import type { CarriedItem } from '../types/map'
import { inventorySlots, type InventorySlot } from './inventario'

/**
 * "Comigo" em GRADE DE ÍCONES (pedido do dono, 01/12/2026): os quadradinhos
 * saem das MESMAS vagas do inventário (`inventorySlots`: o desenho, a
 * imagem, o texto, a luz e o pego de pino juntado pelo nome) e, por cima
 * delas, junta o que é igual de verdade — o mesmo item do Acervo, com o
 * mesmo nome e no mesmo estado. Duas Barras de Ouro viram "Barra de Ouro ×2";
 * a arma em uso, a tocha acesa, o pente carregado ou o nome que o mestre
 * mudou só nesta vaga ficam à parte, porque agir num deles não é agir no outro.
 *
 * O quadrado guarda os ids das vagas na ordem em que chegaram: o "Dar a…"
 * passa o primeiro (UM item; a pilha empilhável é uma vaga e vai inteira,
 * como sempre foi — ACERVO DE ITENS).
 */
export function quadradosDoComigo(items: readonly CarriedItem[]): InventorySlot[] {
  const porIgual = new Map<string, InventorySlot>()
  for (const vaga of inventorySlots({ mochila: [...items] })) {
    const chave = chaveDoIgual(vaga)
    const quadrado = porIgual.get(chave)
    if (quadrado === undefined) {
      porIgual.set(chave, { ...vaga, key: chave, itemIds: [...vaga.itemIds] })
      continue
    }
    quadrado.quantidade += vaga.quantidade
    quadrado.itemIds.push(...vaga.itemIds)
  }
  return [...porIgual.values()]
}

/**
 * A ordem que a grade mostra, estável entre um mapa e o próximo, pelas VAGAS
 * (não pela chave do quadrado, que muda quando o estado muda): acender a tocha
 * ou dar a primeira de duas Barras não tira ninguém do lugar. `idsAntes` são
 * os ids das vagas na ordem em que a grade já os mostrou; o quadrado fica no
 * lugar da primeira vaga dele que já estava lá, e o que chegou entra no fim.
 * (O `stableSlotOrder` do inventário segue a chave, que lá não muda com o estado.)
 */
export function emOrdemEstavel(idsAntes: readonly string[] | undefined, quadrados: readonly InventorySlot[]): InventorySlot[] {
  if (idsAntes === undefined) return [...quadrados]
  const lugar = new Map(idsAntes.map((id, at) => [id, at]))
  const lugarDe = (quadrado: InventorySlot): number => Math.min(...quadrado.itemIds.map((id) => lugar.get(id) ?? Number.POSITIVE_INFINITY))
  const conhecidos = quadrados.filter((quadrado) => Number.isFinite(lugarDe(quadrado))).sort((a, b) => lugarDe(a) - lugarDe(b))
  const novos = quadrados.filter((quadrado) => !Number.isFinite(lugarDe(quadrado)))
  return [...conhecidos, ...novos]
}

/** O que precisa bater para duas vagas serem o mesmo quadrado. O pego de pino (sem Acervo) já chega junto pelo nome. */
function chaveDoIgual(vaga: InventorySlot): string {
  const origem = vaga.acervoId === undefined ? 'pino' : `acervo:${vaga.acervoId}`
  const pente = vaga.pente === undefined ? '' : `${vaga.pente.balaId}:${vaga.pente.n}`
  return JSON.stringify([origem, vaga.nome, vaga.imagem ?? '', vaga.equipado, vaga.luz?.acesa === true, pente, vaga.notaDaVaga ?? ''])
}
