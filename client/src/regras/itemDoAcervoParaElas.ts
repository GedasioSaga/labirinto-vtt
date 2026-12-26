import type { ItemParaDar } from '../lib/items'
import { cleanItemName } from '../lib/leituraDoItem'
import { verbeteDoItemDoAcervo } from './idDoVerbeteNoAcervo'
import { escondido } from './nomeDoVerbete'
import { soONome, type PreludioDaMesa } from './reveladoNoPino'

/**
 * O ITEM DO ACERVO QUE NASCEU DE UM VERBETE do Prelúdio (26/12/2026). No Acervo, que é só do mestre, ele guarda o nome de
 * verdade, e o que o liga ao verbete é o id. Por isso a porta que tira um item de lá e o diz às jogadoras sem o mestre
 * entregar (o prêmio do cassino, o baú, o que se colhe, o puzzle, a banca) passa por aqui: oculto, "Item desconhecido", com
 * o de verdade guardado e a ligação para o nome abrir sozinho; revelado a todos, o título de agora. Prelúdio não lido, ou
 * verbete apagado: fechado.
 */
export { idNoAcervoDoVerbete, verbeteDoItemDoAcervo } from './idDoVerbeteNoAcervo'

/** O item como elas podem lê-lo agora. A sessão faz um só (`net/sessao/estadoNaSessao.ts`) e o dá a cada porta. */
export type ItemParaElas = (item: ItemParaDar) => ItemParaDar

export function itemDoAcervoParaElas(item: ItemParaDar, itemId: string, preludio: PreludioDaMesa | null): ItemParaDar {
  const verbeteId = verbeteDoItemDoAcervo(itemId)
  if (verbeteId === null) return item
  if (preludio?.quemLe(soONome(verbeteId)) !== 'todos') return escondido(item, verbeteId)
  const titulo = cleanItemName(preludio.reveladosPara(null).find(({ id }) => id === verbeteId)?.nome ?? '')
  return { ...item, nome: titulo || item.nome, doVerbete: { verbeteId } }
}

/** A cópia que o mestre guardou num objeto, num puzzle ou na banca. A que já está escondida fica como está. */
export function itemGuardadoParaElas(item: ItemParaDar, preludio: PreludioDaMesa | null): ItemParaDar {
  return item.itemId === undefined || item.doVerbete?.guardado !== undefined ? item : itemDoAcervoParaElas(item, item.itemId, preludio)
}
