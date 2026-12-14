import { haGravacaoEsperando } from '../lib/pontos/portaDasGravacoes'
import { hasUnsavedWork, useAdventureStore } from '../stores/adventureStore'
import { useBatalhaDBTStore } from '../stores/batalhaDBTStore'
import { useBatalhaStore } from '../stores/batalhaStore'
import { useMapStore } from '../stores/mapStore'

/**
 * A VIGIA DA MESA durante a volta no tempo: entre a resposta do mestre e o reinício
 * passam segundos, e nesse meio a janela da batalha ou um link do Prelúdio ainda mudam
 * a memória. O que mudar ali não está no guardado e some quando o app reinicia.
 */

export interface PerguntasDaVigia {
  salaAberta: () => Promise<boolean>
  /** O Prelúdio tem algo que não chegou ao disco. */
  preludioDeve: () => Promise<boolean>
}

/** O trabalho do editor, por referência: as stores trocam o objeto a cada mudança. */
function doEditor(): readonly unknown[] {
  const { adventure, cache, dirty, pasta, structureDirty } = useAdventureStore.getState()
  return [useMapStore.getState().map, adventure, cache, dirty, pasta, structureDirty]
}

function dasBatalhas(): readonly unknown[] {
  return [useBatalhaStore.getState().cenas, useBatalhaDBTStore.getState().cenas]
}

function iguais(antes: readonly unknown[], agora: readonly unknown[]): boolean {
  return antes.every((valor, i) => valor === agora[i])
}

/** Guarda como a mesa está agora; a função devolvida diz se, desde então, algo mudou que o reinício perderia. */
export function vigiarAMesa({ salaAberta, preludioDeve }: PerguntasDaVigia): () => Promise<boolean> {
  const editor = doEditor()
  const batalhas = dasBatalhas()
  /** "Descartar e voltar": já havia trabalho por salvar, e o mestre aceitou perder esse. Só conta o que veio depois. */
  const jaDevia = hasUnsavedWork()
  return async () => {
    // O que espera resposta vem antes: a memória é lida por último, colada no passo seguinte de quem chama.
    if (await salaAberta()) return true
    if (await preludioDeve()) return true
    if (haGravacaoEsperando()) return true
    // A batalha não conta como trabalho por salvar: ela se grava sozinha, 1 s depois de cada ação.
    if (!iguais(batalhas, dasBatalhas())) return true
    // O último ciclo do Lobby também troca a ficha na memória, mas já gravada: sem nada por salvar, não é perda.
    return hasUnsavedWork() && !(jaDevia && iguais(editor, doEditor()))
  }
}
