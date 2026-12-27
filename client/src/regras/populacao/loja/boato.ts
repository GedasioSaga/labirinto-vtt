import type { MapData } from '../../../types/map'
import type { LojaAberta } from '../../../types/mapa/moradia'

/*
 * O BOATO DO LOJISTA (População, fatia 2): o texto que ele conta a quem fala com ele, e o nome de quem já ouviu. Só do mestre até a jogadora
 * perguntar. Arquivo à parte do balcão porque o `applyItemChange` (`lib/items.ts`) grava daqui, e a página do jogador importa aquele.
 */

/** O boato cabe numa fala do cartão. */
export const LETRAS_DO_BOATO = 240
/** Quantos nomes de quem já ouviu a loja guarda (os mais novos). */
export const OUVIRAM_MAX = 40

/** O texto do boato como vai ao arquivo; `null` = apagou. */
export function textoDoBoato(texto: string): string | null {
  const limpo = texto.slice(0, LETRAS_DO_BOATO)
  return limpo.trim() === '' ? null : limpo
}

/** A loja com o nome de quem ouviu o boato; já estava na lista (ou não há boato): a MESMA loja. */
export function comQuemOuviu(loja: LojaAberta, quem: string): LojaAberta {
  if (loja.boato === undefined || loja.boato.ouviram?.includes(quem) === true) return loja
  return { ...loja, boato: { ...loja.boato, ouviram: [...(loja.boato.ouviram ?? []), quem].slice(-OUVIRAM_MAX) } }
}

/** O mapa com a marca de quem ouviu o boato da loja; nada a marcar: o MESMO mapa (entra nos passos do desfazer pelo `applyItemChange`). */
export function mapaComBoatoOuvido(map: MapData, ouvido: { lojaId: string; quem: string }): MapData {
  const lojas = map.moradia?.lojas
  if (map.moradia === undefined || lojas === undefined) return map
  const novas = lojas.map((l) => (l.id === ouvido.lojaId ? comQuemOuviu(l, ouvido.quem) : l))
  return novas.every((l, i) => l === lojas[i]) ? map : { ...map, moradia: { ...map.moradia, lojas: novas } }
}
