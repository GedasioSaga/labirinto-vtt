/**
 * A IMAGEM DE FUNDO na ponte do mestre (22/12/2026, item 27b): pergunta à sessão quais casas da imagem cada jogadora pode
 * receber (`sessao/fundoNaSessao.ts`), corta (`lib/fundo/cortadorDoFundo.ts`) e manda, uma folha por vez.
 * NEUTRO até a frente E2 encher: nenhum relógio liga e nada sai.
 */
import type { HostResult, HostSession, HostWorld } from '../hostSession'

/** De quanto em quanto confere, com imagem na cena aberta. */
export const PASSO_DO_FUNDO_MS = 250

export interface ContextoDoFundoNaPonte {
  lerSessao: () => HostSession | null
  world: () => HostWorld
  dispatch: (result: HostResult) => Promise<void>
  reportError: (context: string, error: unknown) => void
}

export interface FundoNaPonte {
  /** Sala fechada: nada fica agendado. */
  esquecerFundo: () => void
}

export function criarFundoNaPonte(_ctx: ContextoDoFundoNaPonte): FundoNaPonte {
  return { esquecerFundo: () => undefined }
}
