import { CATEGORIA_DA_ALQUIMIA, ITENS_DE_FABRICA } from '../../regras/alquimia/itens'
import { PASTAS_MAX, type PastaDeItens } from '../pastasDosItens'
import type { ItemDoCatalogo } from './modelo'

/** A pasta "Alquimia" do Acervo, com id fixo: o app dá o nome, e o mestre pode trocar. */
export const ID_DA_PASTA_DA_ALQUIMIA = 'pasta_alquimia'

/** O que a versão 7 do índice já tinha trazido: quem vem dela só ganha o que falta, e o que o mestre apagou não volta. */
const DA_VERSAO_7: ReadonlySet<string> = new Set(['alq_raiz_purifica', 'alq_lirio_amarelo', 'alq_flor_vitalis', 'alq_agua', 'alq_antidoto', 'alq_formula_de_recuperacao'])

/** O mínimo do Acervo que esta porta mexe (o `AcervoDeItens` inteiro cabe aqui). */
interface AcervoComPastas {
  itens: ItemDoCatalogo[]
  categorias: string[]
  pastas: PastaDeItens[]
}

/**
 * Os ingredientes e as poções da alquimia entram no Acervo uma vez, com a categoria e a pasta deles, cada coisa só se ainda não
 * houver uma igual e se couber no teto. O item que já está lá fica como o mestre deixou. `categoriasMax` vem de quem chama: o
 * teto mora em `lib/acervoDeItens.ts`, que importa daqui. `soAsPlantasNovas` = o índice já passou pela versão 7.
 */
export function comAAlquimia<T extends AcervoComPastas>(acervo: T, categoriasMax: number, soAsPlantasNovas = false): T {
  const chave = CATEGORIA_DA_ALQUIMIA.toLocaleLowerCase('pt-BR')
  const temCategoria = acervo.categorias.some((categoria) => categoria.toLocaleLowerCase('pt-BR') === chave)
  const categorias = temCategoria || acervo.categorias.length >= categoriasMax ? acervo.categorias : [...acervo.categorias, CATEGORIA_DA_ALQUIMIA]
  const daAlquimia = acervo.pastas.find((pasta) => pasta.id === ID_DA_PASTA_DA_ALQUIMIA || (pasta.paiId === undefined && pasta.nome.toLocaleLowerCase('pt-BR') === chave))
  const cabe = daAlquimia !== undefined || acervo.pastas.length < PASTAS_MAX
  const pastas = daAlquimia !== undefined || !cabe ? acervo.pastas : [...acervo.pastas, { id: ID_DA_PASTA_DA_ALQUIMIA, nome: CATEGORIA_DA_ALQUIMIA }]
  const pasta = daAlquimia?.id ?? ID_DA_PASTA_DA_ALQUIMIA
  const jaTem = new Set(acervo.itens.map((item) => item.id))
  const novos = ITENS_DE_FABRICA.filter((item) => !jaTem.has(item.id) && !(soAsPlantasNovas && DA_VERSAO_7.has(item.id))).map((item) => (cabe ? { ...item, pasta } : { ...item }))
  return { ...acervo, itens: [...acervo.itens, ...novos], categorias, pastas }
}
