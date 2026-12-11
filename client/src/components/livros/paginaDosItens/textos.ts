import type { TipoDoCatalogo } from '../../../lib/livros/catalogo'
import type { PaginaDaBiblioteca } from '../../../lib/livros/paginasDaBiblioteca'

/* Os textos fixos das páginas Itens e Habilidades. Saíram do `PaginaItens.tsx` (Fase 3 da arrumação). */

export const NADA_NA_PAGINA: Readonly<Record<PaginaDaBiblioteca, { titulo: string; frase: string }>> = {
  itens: { titulo: 'O livro desta pasta ainda não tem itens', frase: 'Junte o que as fichas da pasta já têm, crie um item, ou ponha coisas no Acervo.' },
  habilidades: { titulo: 'O livro desta pasta ainda não tem habilidades', frase: 'Traga as que já estão nas fichas dos jogadores, ou crie a primeira do zero.' },
}
export const NOVA_DO_TIPO: Readonly<Record<TipoDoCatalogo, string>> = { arma: 'Nova arma', habilidade: 'Nova habilidade', item: 'Novo item' }
export const NOME_DA_PAGINA: Readonly<Record<PaginaDaBiblioteca, { um: string; varios: string; todas: string }>> = {
  habilidades: { um: 'habilidade', varios: 'habilidades', todas: 'Todas' },
  itens: { um: 'item', varios: 'itens', todas: 'Todos' },
}
