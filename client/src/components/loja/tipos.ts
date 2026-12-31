import type { ItemDoCatalogo } from '../../lib/acervoDeItens'
import { mercadoriaDeAgora } from '../../lib/loja'
import type { CoisaNoPalco } from '../../loja/palco/pedidos'
import { desenhoDaCategoria } from '../../regras/loja/desenhoDaCategoria'
import type { LojaItem } from '../../types/map'

/** Uma opção de um grupo de botões. */
export interface ComoGuarda<T extends string> {
  id: T
  texto: string
  parado?: boolean
}
/** O que vai na mão do mestre. */
export type Carga = { tipo: 'acervo'; coisas: readonly ItemDoCatalogo[]; pasta?: string } | { tipo: 'vitrine'; ids: readonly string[] } | { tipo: 'prateleira'; id: string }

export type Avisar = (texto: string, ruim?: boolean) => void

const noPalco = (nome: string, categoria: string | undefined, imagem: string | null | undefined): CoisaNoPalco => ({ nome, desenho: desenhoDaCategoria(categoria), ...(imagem ? { imagem } : {}) })
export const coisaDoAcervo = ({ nome, categoria, imagem }: ItemDoCatalogo): CoisaNoPalco => noPalco(nome, categoria, imagem)
export function coisaDaLoja(item: LojaItem): CoisaNoPalco {
  const { acervo } = mercadoriaDeAgora(item)
  return noPalco(item.nome, acervo?.categoria, acervo?.imagem)
}
export const SO_MOEDAS_INTEIRAS = 'Escreva o preço em moedas inteiras.'
export const porQue = (erro: unknown): string => (erro instanceof Error ? erro.message : String(erro))
