import type { ItemParaDar } from '../lib/items'
import { cleanItemName } from '../lib/leituraDoItem'
import { escondido } from './nomeDoVerbete'
import { soONome, type PreludioDaMesa } from './reveladoNoPino'

/**
 * O ITEM DO ACERVO QUE NASCEU DE UM VERBETE do Prelúdio (26/12/2026). No Acervo, que é só do mestre, ele guarda o nome de
 * verdade, e o que o liga ao verbete é o id. Por isso a porta que tira um item de lá e o diz às jogadoras sem o mestre
 * entregar (o prêmio do cassino) passa por aqui: oculto, "Item desconhecido", com o de verdade guardado e a ligação para
 * o nome abrir sozinho; revelado a todos, o título de agora. Prelúdio não lido, ou verbete apagado: fechado.
 */
const DO_VERBETE = 'item_verbete_'

export const idNoAcervoDoVerbete = (verbeteId: string): string => `${DO_VERBETE}${verbeteId}`
/** O verbete de que o item do Acervo nasceu; `null` = o item é do mestre. */
export const verbeteDoItemDoAcervo = (itemId: string): string | null => (itemId.startsWith(DO_VERBETE) ? itemId.slice(DO_VERBETE.length) : null)

export function itemDoAcervoParaElas(item: ItemParaDar, itemId: string, preludio: PreludioDaMesa | null): ItemParaDar {
  const verbeteId = verbeteDoItemDoAcervo(itemId)
  if (verbeteId === null) return item
  if (preludio?.quemLe(soONome(verbeteId)) !== 'todos') return escondido(item, verbeteId)
  const titulo = cleanItemName(preludio.reveladosPara(null).find(({ id }) => id === verbeteId)?.nome ?? '')
  return { ...item, nome: titulo || item.nome, doVerbete: { verbeteId } }
}
