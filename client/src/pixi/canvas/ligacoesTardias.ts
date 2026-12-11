import type { criarAlvoDoClique } from './ponteiro/alvoDoClique'
import type { criarApoioDoGesto } from './ponteiro/apoioDoGesto'
import type { criarCursorERascunho } from './ponteiro/cursorERascunho'
import type { criarGuiasDoArrasto } from './ponteiro/guiasDoArrasto'
import type { criarRascunhosDoTracado } from './ponteiro/rascunhosDoTracado'
import type { criarTecladoDoCanvas } from './teclado'

/**
 * AS LIGAÇÕES TARDIAS do editor (`PixiCanvas.tsx`, Fase 3 da arrumação): os
 * nomes do gesto (`gestoDoEditor.ts`) que a montagem da cena
 * (`montagemDoEditor.ts`) cita ANTES de eles existirem. No `setup` de antes
 * eram `const` declarados mais abaixo e lidos só depois (dentro de getters e
 * de funções chamadas mais tarde); agora a montagem lê `tardias.nome`, e o
 * gesto grava cada um logo depois de criá-lo.
 *
 * Antes de o gesto gravar, cada campo lança o mesmo `ReferenceError` que o
 * `const` lançava antes de nascer: quem chamasse cedo demais quebraria igual.
 */
export interface LigacoesTardias {
  clearDrafts: ReturnType<typeof criarRascunhosDoTracado>['clearDrafts']
  clickSelectMap: ReturnType<typeof criarAlvoDoClique>['clickSelectMap']
  pinAt: ReturnType<typeof criarAlvoDoClique>['pinAt']
  runShortcut: ReturnType<typeof criarTecladoDoCanvas>['runShortcut']
  hideAltMeasure: ReturnType<typeof criarGuiasDoArrasto>['hideAltMeasure']
  applySnap: ReturnType<typeof criarApoioDoGesto>['applySnap']
  updateCursor: ReturnType<typeof criarCursorERascunho>['updateCursor']
  redrawHover: () => void
}

/** A função no lugar de um nome que ainda não nasceu: lança como o `const` antes da linha dele. */
function aindaNaoExiste(nome: string): () => never {
  return () => {
    throw new ReferenceError(`Cannot access '${nome}' before initialization`)
  }
}

/** As ligações de uma montagem nova, todas ainda por gravar. */
export function criarLigacoesTardias(): LigacoesTardias {
  return {
    clearDrafts: aindaNaoExiste('clearDrafts'),
    clickSelectMap: aindaNaoExiste('clickSelectMap'),
    pinAt: aindaNaoExiste('pinAt'),
    runShortcut: aindaNaoExiste('runShortcut'),
    hideAltMeasure: aindaNaoExiste('hideAltMeasure'),
    applySnap: aindaNaoExiste('applySnap'),
    updateCursor: aindaNaoExiste('updateCursor'),
    redrawHover: aindaNaoExiste('redrawHover'),
  }
}
