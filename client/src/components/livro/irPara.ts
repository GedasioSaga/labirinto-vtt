import type { MouseEvent } from 'react'
import { useLivroDaMesaStore, type PaginaDaMesa } from '../../stores/livroDaMesaStore'
import { useLivroDoMestreStore, type PaginaDoMestre, type ParteQueSePede } from '../../stores/livroDoMestreStore'

/*
 * O "IR PARA" DAS FRASES (27/12/2026): a frase que só dava o endereço ("no Grupo, no livro da mesa") ganha ao lado o botão
 * que leva. Aqui mora o gesto; o texto é de cada frase. A página entra animada só pelo ponteiro (`detail > 0`), como pelo
 * marcador do livro.
 */

export type AoClicar = (evento: MouseEvent<HTMLButtonElement>) => void

const LIVRO_DO_MESTRE = '.gr-livro--esq'
const LIVRO_DA_MESA = '.gr-livro--dir'

/** O link some com a página de onde saiu: pelo teclado, o foco vai ao marcador da página nova, e não ao nada. */
function focarOMarcador(evento: MouseEvent<HTMLButtonElement>, livro: string): void {
  if (evento.detail > 0) return
  requestAnimationFrame(() => document.querySelector<HTMLElement>(`${livro} .gr-marcador[aria-selected="true"]`)?.focus())
}

/** Leva a uma página do livro do mestre (à esquerda). */
export const irParaOMestre =
  (pagina: PaginaDoMestre): AoClicar =>
  (evento) => {
    useLivroDoMestreStore.getState().abrirPagina(pagina, evento.detail > 0)
    focarOMarcador(evento, LIVRO_DO_MESTRE)
  }

/** Leva a uma página do livro da mesa (à direita), abrindo-o se estava recolhido. */
export const irParaAMesa =
  (pagina: PaginaDaMesa): AoClicar =>
  (evento) => {
    useLivroDaMesaStore.getState().levarAPagina(pagina, evento.detail > 0)
    focarOMarcador(evento, LIVRO_DA_MESA)
  }

/** Leva a uma parte do Acervo: os Itens ou os Jeitos. */
export const abrirNoAcervo =
  (parte: ParteQueSePede): AoClicar =>
  (evento) => {
    useLivroDoMestreStore.getState().abrirNoAcervo(parte, evento.detail > 0)
    focarOMarcador(evento, LIVRO_DO_MESTRE)
  }
