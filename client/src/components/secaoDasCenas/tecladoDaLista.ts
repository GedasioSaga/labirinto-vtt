import type { KeyboardEvent, RefObject } from 'react'
import type { SceneTreeRow } from '../../lib/adventure'
import type { SceneListItem } from '../../stores/adventureStore'

/** O que as teclas do filtro e da lista de cenas leem da seção. */
export interface TecladoDaLista {
  /** Os nomes que as setas alcançam (cena sem arquivo fica de fora). */
  nameButtons(): HTMLButtonElement[]
  nameButtonOf(sceneId: string): HTMLButtonElement | undefined
  /** Tecla usada não segue para o mapa. */
  consume(event: KeyboardEvent<HTMLElement>): void
  rowOf(sceneId: string): SceneTreeRow<SceneListItem> | undefined
  filtering: boolean
  collapsed: ReadonlySet<string>
  toggleFolder(folderId: string): void
  filterRef: RefObject<HTMLInputElement | null>
  /** Com filtro digitado, a cena que o Enter do campo abre. */
  enterTarget: SceneTreeRow<SceneListItem> | null
  onSelect(sceneId: string): void
  query: string
  setQuery(query: string): void
}

/** Teclas no "Filtrar cenas": seta para baixo desce à lista, Enter abre a primeira achada, Esc apaga e depois sai. */
export function teclaNoFiltro(
  event: KeyboardEvent<HTMLInputElement>,
  teclado: Pick<TecladoDaLista, 'nameButtons' | 'consume' | 'enterTarget' | 'onSelect' | 'query' | 'setQuery'>,
): void {
  const { nameButtons, consume, enterTarget, onSelect, query, setQuery } = teclado
  if (event.key === 'ArrowDown') {
    const first = nameButtons()[0]
    if (first === undefined) return
    consume(event)
    first.focus()
    return
  }
  if (event.key === 'Enter') {
    // Sem nada digitado o Enter não escolhe por ninguém.
    if (event.nativeEvent.isComposing || enterTarget === null) return
    consume(event)
    onSelect(enterTarget.entry.id)
    return
  }
  if (event.key === 'Escape') {
    consume(event)
    // Primeiro Esc apaga o filtro; o segundo, com o campo vazio, sai dele.
    if (query !== '') setQuery('')
    else event.currentTarget.blur()
  }
}

/**
 * Setas no nome (ou na seta) de uma cena, como numa árvore de pastas: para
 * cima e para baixo andam pelas linhas à vista; direita abre a pasta e,
 * aberta, entra nela; esquerda fecha a pasta aberta e, fechada, volta à de
 * fora. Letra não é atalho aqui: com o foco no painel ela continua sendo a
 * ferramenta do mapa.
 */
export function teclaNaLista(
  event: KeyboardEvent<HTMLUListElement>,
  teclado: Pick<TecladoDaLista, 'nameButtons' | 'nameButtonOf' | 'consume' | 'rowOf' | 'filtering' | 'collapsed' | 'toggleFolder' | 'filterRef'>,
): void {
  const { nameButtons, nameButtonOf, consume, rowOf, filtering, collapsed, toggleFolder, filterRef } = teclado
  if (!(event.target instanceof HTMLElement)) return
  const sceneId = event.target.dataset.cenaNome ?? event.target.dataset.cenaPasta
  if (sceneId === undefined) return
  const buttons = nameButtons()
  const index = buttons.findIndex((button) => button.dataset.cenaNome === sceneId)
  const row = rowOf(sceneId)
  const isFolder = !filtering && row !== undefined && row.childIds.length > 0
  let next: HTMLElement | null | undefined
  switch (event.key) {
    case 'ArrowDown':
      next = buttons[Math.min(index + 1, buttons.length - 1)]
      break
    case 'ArrowUp':
      next = index > 0 ? buttons[index - 1] : filterRef.current
      break
    case 'Home':
      next = buttons[0]
      break
    case 'End':
      next = buttons[buttons.length - 1]
      break
    case 'ArrowRight':
      if (isFolder && collapsed.has(sceneId)) toggleFolder(sceneId)
      else if (isFolder) next = nameButtonOf(row.childIds[0])
      break
    case 'ArrowLeft':
      if (isFolder && !collapsed.has(sceneId)) toggleFolder(sceneId)
      else if (!filtering && row !== undefined && row.parentId !== null) next = nameButtonOf(row.parentId)
      break
    default:
      return
  }
  consume(event)
  next?.focus()
}
