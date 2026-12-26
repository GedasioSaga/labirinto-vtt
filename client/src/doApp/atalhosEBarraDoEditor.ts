import { useEffect, type RefObject } from 'react'
import { isEditableTarget } from '../lib/keymap'
import { isFindObjectShortcut } from '../lib/mapObjects'
import type { Screen } from '../types/screen'

/** O que os atalhos e a medida da barra leem do App. */
export interface ContextoDosAtalhos {
  screen: Screen
  /** Ctrl+S: o mesmo Salvar do livro do mestre. */
  handleSave: () => Promise<void>
  /** Ctrl+O: o mesmo "Abrir…" do menu Arquivo. */
  handleOpen: () => void
  /** Ctrl+K: abre "Objetos do mapa" com o cursor na busca. */
  procurarNoMapa: () => void
  editorTopRef: RefObject<HTMLDivElement | null>
  editorBaseRef: RefObject<HTMLDivElement | null>
  editorRootRef: RefObject<HTMLDivElement | null>
}

/**
 * Os ATALHOS DO EDITOR (Ctrl+S, Ctrl+O e Ctrl+K) e a medida da barra de
 * ferramentas na raiz (`--lb-topo-altura`, `--lb-base-altura`), na mesma ordem
 * em que o App declarava os efeitos.
 */
export function useAtalhosEBarraDoEditor(ctx: ContextoDosAtalhos): void {
  const { screen, handleSave, handleOpen, procurarNoMapa, editorTopRef, editorBaseRef, editorRootRef } = ctx
  /**
   * Onda 2, item 11 (Frente D) — Ctrl+S salva sem diálogo, só no editor; Ctrl+O
   * faz o mesmo que o botão "Abrir..." da barra. Fica DEPOIS de `handleOpen`:
   * as deps são lidas no render e um `const` ainda não declarado quebraria.
   * `handleSave`/`handleOpen` entram nas deps (não memoizados) de propósito: eles
   * fecham sobre `currentMapPath`/`map` via `persistMap`, então uma dep
   * desatualizada salvaria no caminho ou conteúdo ERRADO — o mesmo cuidado que
   * o app já toma em `pixi/PixiCanvas.tsx` lendo `useMapStore.getState()` fresco
   * a cada gesto. Em campo de texto o Ctrl+O fica com o comportamento nativo.
   * "Campo de texto" é o de `isEditableTarget` (onde a tecla vira texto).
   * O Ctrl+S salva com o cursor em qualquer lugar (26/12/2026): com ele no chat,
   * a campanha não salvava e abria o salvar do navegador. O campo que só grava o
   * que foi escrito ao perder o foco recebe antes o mesmo aviso (`focusout`),
   * sem perder o cursor: senão o Salvar deixaria o texto de fora.
   */
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (screen !== 'editor') return
      const ctrlOrCmd = event.ctrlKey || event.metaKey
      if (!ctrlOrCmd || event.shiftKey || event.altKey) return
      const key = event.key.toLowerCase()
      if (key !== 's' && key !== 'o') return
      const alvo = event.target instanceof HTMLElement ? event.target : null
      const noCampo = alvo !== null && isEditableTarget(alvo.tagName, alvo instanceof HTMLInputElement ? alvo.type : undefined, alvo.isContentEditable)
      if (noCampo && key === 'o') return
      event.preventDefault()
      if (noCampo) alvo.dispatchEvent(new FocusEvent('focusout', { bubbles: true, relatedTarget: alvo }))
      void (key === 's' ? handleSave() : handleOpen())
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [screen, handleSave, handleOpen])

  // Altura da barra de ferramentas na raiz do editor (`--lb-topo-altura`): com
  // o livro da mesa aberto, os avisos descem para logo abaixo dela
  // (Toast.css). Ela quebra em mais linhas na janela estreita, daí medir.
  useEffect(() => {
    if (screen !== 'editor') return
    const top = editorTopRef.current
    const base = editorBaseRef.current
    const root = editorRootRef.current
    if (top === null || root === null || typeof ResizeObserver === 'undefined') return
    // A barra de ferramentas mora no pé (fatia 6): o zoom e os dados sobem acima
    // dela por `--lb-base-altura`, que também cresce quando a barra quebra.
    const observer = new ResizeObserver(() => {
      root.style.setProperty('--lb-topo-altura', `${top.offsetHeight}px`)
      if (base !== null) root.style.setProperty('--lb-base-altura', `${base.offsetHeight}px`)
    })
    observer.observe(top)
    if (base !== null) observer.observe(base)
    return () => observer.disconnect()
  }, [screen])

  // Ctrl+K — "Objetos do mapa" com o cursor na busca, de qualquer ponto do
  // editor: abre a seção e foca o campo. Num campo de texto
  // a tecla fica com o campo (`isFindObjectShortcut`).
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (screen !== 'editor') return
      const target = event.target instanceof HTMLElement ? event.target : null
      const pressed = isFindObjectShortcut({
        key: event.key,
        ctrlKey: event.ctrlKey,
        metaKey: event.metaKey,
        shiftKey: event.shiftKey,
        altKey: event.altKey,
        targetTagName: target?.tagName ?? '',
        targetInputType: target instanceof HTMLInputElement ? target.type : undefined,
        targetContentEditable: target?.isContentEditable ?? false,
      })
      if (!pressed) return
      event.preventDefault()
      procurarNoMapa()
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [screen])
}
