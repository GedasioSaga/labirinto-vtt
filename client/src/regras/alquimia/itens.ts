import { pecasGuardadas } from '../../lib/itens/leitura'
import type { ItemDoCatalogo } from '../../lib/itens/modelo'
import { INGREDIENTES, RECEITAS, type ReceitaDaAlquimia } from './tabela'

/**
 * OS ITENS DA ALQUIMIA (docs/design/alquimia/ENCAIXE.md): os ingredientes e os frascos da tabela como coisas do Acervo, com id
 * fixo. O id é o que liga a mochila à tabela: o mestre pode mudar nome, imagem e preço no Acervo, e a mesa continua achando.
 *
 * O frasco que a mesa entrega copia o item do Acervo do mestre; o mestre apagou, vale este de fábrica.
 */

/** A categoria e a pasta que os itens ganham no Acervo. */
export const CATEGORIA_DA_ALQUIMIA = 'Alquimia'

/** O item sem o que é de cada um. `imagem` começa vazia: quem desenha é o app do mestre, ao abrir o Acervo. */
const VAZIO = { imagem: null, categoria: CATEGORIA_DA_ALQUIMIA, preco: null, empilhavel: true } as const

/** O frasco de fábrica: um consumível que gasta um por uso, na batalha e fora dela. */
export function frascoDeFabrica(receita: ReceitaDaAlquimia): ItemDoCatalogo {
  const mecanica = pecasGuardadas(receita.mecanica)
  return {
    ...VAZIO,
    id: receita.itemId,
    nome: receita.nome,
    descricao: receita.descricao,
    tipo: 'consumivel',
    // O mesmo uso que o editor dá ao consumível novo (`editorDoItem.ts`): sem ele a carta dizia "sem alcance definido ()".
    uso: { acao: 'Ação Simples', alcance: { tipo: 'si' }, onde: { batalha: true, fora: true } },
    ...(mecanica === undefined ? {} : { efeito: { mecanica, gasta: 'um', onde: 'sempre' }, aoUsar: mecanica }),
  }
}

export const ITENS_DE_FABRICA: readonly ItemDoCatalogo[] = [
  ...INGREDIENTES.map((planta): ItemDoCatalogo => ({ ...VAZIO, id: planta.itemId, nome: planta.nome, descricao: `${planta.tema}. ${planta.textura} Nasce: ${planta.nasce.charAt(0).toLowerCase()}${planta.nasce.slice(1)} Ingrediente de alquimia.`, tipo: 'outros' })),
  ...RECEITAS.map(frascoDeFabrica),
]
