/**
 * O ITEM DO ACERVO QUE NASCEU DE UM VERBETE do Prelúdio: o id diz de qual. À parte das regras que o usam
 * (`itemDoAcervoParaElas.ts`, `reveladoNoPino.ts`, `lib/itemParaDar.ts`), que importam umas às outras.
 */
const DO_VERBETE = 'item_verbete_'

export const idNoAcervoDoVerbete = (verbeteId: string): string => `${DO_VERBETE}${verbeteId}`
/** O verbete de que o item do Acervo nasceu; `null` = o item é do mestre. */
export const verbeteDoItemDoAcervo = (itemId: string): string | null => (itemId.startsWith(DO_VERBETE) ? itemId.slice(DO_VERBETE.length) : null)
