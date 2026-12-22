/**
 * O que a ponte do mestre grava da mesa aberta: o explorado e as notas de cada jogador (uma vez,
 * `EXPLORATION_SAVE_DELAY_MS` depois da primeira mudança; fechar a sala grava o que estiver
 * pendente) e o arquivo da mesa. Saiu do `createHostBridge` (Fase 3).
 */
import { SAVED_EXPLORATION_VERSION, SAVED_MY_NOTES_VERSION, SAVED_TABLE_VERSION } from '../../lib/savedTable'
import type { HeldTokens, HostSession } from '../hostSession'
import type { HostBridgeDeps, RoomInfo } from './tiposDaPonte'
import { EXPLORATION_SAVE_DELAY_MS } from './limitesDaPonte'

/** O que as gravações leem da ponte: a sessão e a sala de agora (`let` do `createHostBridge`) e as fichas guardadas. */
export interface ContextoDasGravacoes {
  deps: HostBridgeDeps
  lerSessao: () => HostSession | null
  lerSalaAtual: () => RoomInfo | null
  heldTokenIds: () => HeldTokens
}

export function criarGravacoesNaPonte(ctx: ContextoDasGravacoes) {
  const { deps, lerSessao, lerSalaAtual, heldTokenIds } = ctx
  let pendingExplorationSave: ReturnType<typeof setTimeout> | null = null
  let pendingMyNotesSave: ReturnType<typeof setTimeout> | null = null

  const saveExplorationNow = () => {
    const currentRoom = lerSalaAtual()
    const session = lerSessao()
    if (session === null || currentRoom === null || deps.saveExploration === undefined) return
    // Mesa sem assento nenhum (sala recém-aberta, "Mesa nova" antes de alguém
    // ganhar ficha): não há de quem gravar, e gravar vazio apagaria o explorado
    // que a mesa guardada ainda pode retomar.
    const held = heldTokenIds()
    if (session.savedSeats(held).length === 0) return
    // NÉVOA DO GRUPO: vai na mesma gravação; sem nada aberto pelo grupo, o campo nem sai.
    const grupo = session.savedGroupFog()
    deps.saveExploration({ version: SAVED_EXPLORATION_VERSION, seats: session.savedExploration(held), ...(grupo === undefined ? {} : { grupo }) })
  }

  /** Grava o explorado uma vez, `EXPLORATION_SAVE_DELAY_MS` depois da primeira mudança pendente. */
  const scheduleExplorationSave = () => {
    const session = lerSessao()
    if (session === null || deps.saveExploration === undefined || pendingExplorationSave !== null) return
    pendingExplorationSave = setTimeout(() => {
      pendingExplorationSave = null
      saveExplorationNow()
    }, EXPLORATION_SAVE_DELAY_MS)
  }

  /** Fechar a sala: o último passo de cada um não pode se perder no timer. */
  const flushExplorationSave = () => {
    if (pendingExplorationSave === null) return
    clearTimeout(pendingExplorationSave)
    pendingExplorationSave = null
    saveExplorationNow()
  }

  const saveMyNotesNow = () => {
    const session = lerSessao()
    if (session === null || deps.saveMyNotes === undefined) return
    deps.saveMyNotes({ version: SAVED_MY_NOTES_VERSION, seats: session.savedMyNotes() })
  }

  /**
   * MINHAS NOTAS: grava uma vez, `EXPLORATION_SAVE_DELAY_MS` depois da primeira
   * mudança pendente — quem apaga cinco notas seguidas não regrava o disco cinco vezes.
   */
  const scheduleMyNotesSave = () => {
    const session = lerSessao()
    if (session === null || deps.saveMyNotes === undefined || pendingMyNotesSave !== null) return
    pendingMyNotesSave = setTimeout(() => {
      pendingMyNotesSave = null
      saveMyNotesNow()
    }, EXPLORATION_SAVE_DELAY_MS)
  }

  /** Fechar a sala: a última nota de cada um não pode se perder no timer. */
  const flushMyNotesSave = () => {
    if (pendingMyNotesSave === null) return
    clearTimeout(pendingMyNotesSave)
    pendingMyNotesSave = null
    saveMyNotesNow()
  }

  /**
   * O arquivo da mesa acompanha cada mudança de dono, raio ou cena (as mesmas
   * que mudam a lista de jogadores). Com a sala fechada não grava: fechar não
   * pode apagar a mesa que o mestre quer retomar.
   */
  const saveTableNow = () => {
    const currentRoom = lerSalaAtual()
    const session = lerSessao()
    if (session === null || currentRoom === null || deps.saveTable === undefined) return
    deps.saveTable({ version: SAVED_TABLE_VERSION, code: currentRoom.code, seats: session.savedSeats(heldTokenIds()) })
  }

  return { scheduleExplorationSave, flushExplorationSave, scheduleMyNotesSave, flushMyNotesSave, saveTableNow }
}
