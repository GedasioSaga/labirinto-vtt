/** Onde o ponteiro está em relação à barra de atalhos (22/12/2026, item 45). */
import type { AlvoDoGesto } from '../../stores/barraDoMestreStore'

/** A altura do pé da tela em que a barra desligada aparece para receber o que se arrasta. */
const PE_DA_TELA_PX = 200

export function alvoNoElemento(elemento: Element | null): AlvoDoGesto | null {
  const barra = elemento?.closest('.bm-barra') ?? null
  if (elemento === null || barra === null) return null
  const passo = elemento.closest<HTMLElement>('[data-passo]')?.dataset.passo
  if (passo !== undefined) return { tipo: 'pagina', passo: passo === '-1' ? -1 : 1 }
  const casa = elemento.closest<HTMLElement>('[data-casa-da-barra]')?.dataset.casaDaBarra
  return casa === undefined ? { tipo: 'livre' } : { tipo: 'casa', casa: Number(casa) }
}

/** No pé do mapa, entre os dois livros: arrastar uma cena no fim da lista do livro não chama a barra. */
export function chegouPerto(x: number, y: number): boolean {
  if (y < window.innerHeight - PE_DA_TELA_PX) return false
  const vao = document.querySelector('.bm-ancora')?.getBoundingClientRect()
  return vao !== undefined && x >= vao.left && x <= vao.right
}
