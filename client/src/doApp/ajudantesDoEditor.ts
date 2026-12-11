import { chaveDaSelecao, type AlvoDaFicha } from '../components/livro/useFichaAFrente'
import { ensinaOQueFazer } from '../lib/erroQueEnsina'
import { motivoDaFalhaDeArquivo, temPonteDoApp } from '../lib/foraDoApp'
import type { MasterChatState } from '../net/hostSession'
import { useAdventureStore } from '../stores/adventureStore'
import { useMapStore } from '../stores/mapStore'
import { useToastStore, type ToastKind } from '../stores/toastStore'
import type { ParedesDoDesenho } from '../types/map'

/**
 * Onda 2, item 12 (Frente A) — empurra um toast de erro padronizado pros
 * handlers de arquivo (abrir/salvar/importar/exportar). `action` é a
 * descrição no infinitivo do que falhou ("salvar o mapa", "importar a
 * imagem") — vira `Não foi possível <action>: <mensagem>`. Módulo-escopo
 * (não precisa de hook) porque só chama `useToastStore.getState().push`,
 * mesmo padrão que o próprio CONTRATO da Frente A já usa fora de componente.
 *
 * DOIS TIPOS DE AVISO, UM CAMINHO SÓ (21/09/2026): se o erro veio marcado
 * como `ErroQueEnsina`, a mensagem pede uma AÇÃO da pessoa e o aviso fica na
 * tela até ela dispensar (`kind: 'instrucao'`); qualquer outro erro só relata
 * o que falhou e continua sumindo sozinho aos 7 s. A marca viaja no erro
 * porque só quem o lançou sabe se a frase termina numa tarefa — a fronteira
 * inteira está em `lib/erroQueEnsina.ts`.
 */
export function reportFileError(action: string, err: unknown): void {
  // Fora do app desktop o erro é sempre a ponte do Tauri ausente, e a frase
  // explica isso em vez de mostrar o `TypeError` cru (`lib/foraDoApp.ts`).
  const message = motivoDaFalhaDeArquivo(err, temPonteDoApp())
  const kind: ToastKind = ensinaOQueFazer(err) ? 'instrucao' : 'error'
  useToastStore.getState().push(kind, `Não foi possível ${action}: ${message}`)
}

/**
 * Cancela um listener do Tauri sem poder derrubar a tela.
 *
 * `unlisten` do `@tauri-apps/api/event` fala com
 * `window.__TAURI_EVENT_PLUGIN_INTERNALS__`, uma ponte SEPARADA de
 * `__TAURI_INTERNALS__` (que é a que `isTauri()` enxerga): onde só a segunda
 * existe, a chamada estoura `TypeError: Cannot read properties of undefined`
 * dentro da limpeza de um `useEffect` — o lugar onde o React não tem quem
 * pegue o erro, e a tela inteira cai. Fechar a janela já derruba o listener de
 * qualquer jeito, então falhar aqui não custa nada e não merece aviso.
 */
export function pararDeOuvir(unlisten: (() => void) | undefined): void {
  if (unlisten === undefined) return
  try {
    // O `unlisten` do Tauri é ASSÍNCRONO por dentro (`_unlisten` em
    // `@tauri-apps/api/event`), mesmo declarado como `() => void`: o erro não
    // chega ao `catch` abaixo, ele vira promessa rejeitada sem dono — que é
    // exatamente como este defeito apareceu. Por isso os DOIS caminhos.
    void Promise.resolve(unlisten() as unknown).catch(() => undefined)
  } catch {
    // Ponte de eventos ausente ou pela metade: nada a fazer e nada a dizer.
  }
}

/**
 * Timeout de segurança do aviso ao fechar: se o diálogo nativo nunca resolver,
 * fecha mesmo assim — travar a janela do usuário é pior que perguntar de novo.
 */
export const CLOSE_DIALOG_MAX_WAIT_MS = 10_000

/** "X foi apagada." com o "Desfazer" (caça 12/11, E3): o dobro do `info` (4 s), como o aviso de apagar camada. */
export const AVISO_DE_CENA_APAGADA_MS = 8_000

/** Aviso de sucesso de Salvar (botão, Ctrl+S) e de sair por Início. */
export const MAP_SAVED_TEXT = 'Mapa salvo'
/** Sala sem conversa: o chat do mestre antes da primeira linha e depois de fechar a sala. */
export const NO_MASTER_CHAT: MasterChatState = { global: [], scenes: [] }
/** Sala sem ninguém: o chat do mestre sem foto nenhuma, o mesmo mapa vazio a cada render. */
export const NO_CHAT_FACES: ReadonlyMap<string, string> = new Map()

/** O que os controles de "Paredes ao redor" fazem na store (lidos na hora do clique). */
export const ACOES_DAS_PAREDES_AO_REDOR = {
  setParedesDoDesenho: (id: string, patch: Partial<ParedesDoDesenho>) => useMapStore.getState().setParedesDoDesenho(id, patch),
  soltarParedesDoDesenho: (id: string) => useMapStore.getState().soltarParedesDoDesenho(id),
  selecionarDesenho: (id: string) => useMapStore.getState().setSelection([{ kind: 'drawing', id }]),
}

/** Ferramentas que criam Sala (piso em `roomFillColor`); Região usa `regionFillColor`. */
export function isRoomTool(tool: string): boolean {
  return tool === 'room' || tool === 'roomCircle' || tool === 'roomPolygon' || tool === 'roomFree'
}

/** BATALHA F3: onde o Judge fica lembrado por mapa neste aparelho; `null` quando o acesso lança (dado bloqueado). */
export function armazemDoJudge(): Storage | null {
  try {
    return window.localStorage
  } catch {
    return null
  }
}

/** A mesa é da aventura aberta (ou do mapa solto): outra aventura não herda os donos desta. */
export function currentTableId(): string {
  return useAdventureStore.getState().adventure?.id ?? useMapStore.getState().map.id
}

/** A ferramenta e a seleção de agora, lidas da store fora do render (o gesto do ponteiro). */
export function lerAlvoDaFicha(): AlvoDaFicha {
  const estado = useMapStore.getState()
  return { ferramenta: estado.activeTool, selecao: chaveDaSelecao(estado.selection, estado.selectedPinId, estado.selectedConcealZoneId) }
}
