import type { Editor } from '@tiptap/core'
import { juntarMudancas } from '../../lib/preparo/juntarMudancas'
import type { TextoRico } from '../../lib/preparo/tipos'

/**
 * O TEXTO MUDOU FORA DESTE EDITOR (a outra janela gravou, ou outra parte da
 * tela). Só o trecho que mudou é trocado: o cursor e o desfazer continuam
 * valendo, e o desfazer daqui não tira o que veio de lá.
 */

interface Chegada {
  /** O texto de quando o editor e a memória concordavam, como o editor o escreve. */
  readonly base: TextoRico
  readonly deFora: TextoRico
  /** Há letra digitada que ainda não foi à memória: as duas mudanças se juntam. */
  readonly digitando: boolean
}

interface Posto {
  /** O que veio de fora, como o editor o escreve. */
  readonly deFora: TextoRico
  /** O mesmo parágrafo mudou nos dois: as duas versões ficaram no texto. */
  readonly bateu: boolean
}

/** Põe no editor o que chegou, junto com o que se digitava. `null` = o esquema não entende o que veio (quem chama passa a só leitura). */
export function porOQueVeioDeFora(editor: Editor, { base, deFora, digitando }: Chegada): Posto | null {
  const { state } = editor
  try {
    const comoOEditorEscreve = (texto: TextoRico) => {
      const no = state.schema.nodeFromJSON(texto)
      no.check()
      return no
    }
    const chegou = comoOEditorEscreve(deFora).toJSON() as TextoRico
    let bateu = false
    const junto = digitando
      ? (juntarMudancas(base, editor.getJSON(), chegou, () => {
          bateu = true
        }) as TextoRico)
      : chegou
    const novo = comoOEditorEscreve(junto)
    const de = state.doc.content.findDiffStart(novo.content)
    const ate = state.doc.content.findDiffEnd(novo.content)
    if (de !== null && ate !== null) {
      // As duas buscas podem se cruzar num trecho repetido ("aa" virou "aaa"): a sobra vai para o fim das duas.
      const sobra = Math.max(0, de - Math.min(ate.a, ate.b))
      // `preventUpdate`: chegar de fora não é edição, e não volta à memória.
      editor.view.dispatch(state.tr.replace(de, ate.a + sobra, novo.slice(de, ate.b + sobra)).setMeta('addToHistory', false).setMeta('preventUpdate', true))
    }
    return { deFora: chegou, bateu }
  } catch {
    return null
  }
}
