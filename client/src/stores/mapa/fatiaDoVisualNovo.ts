/** Fatia da store do mapa: o botão "Ligar o visual novo" (22/12/2026; `lib/mapaNovo.ts`), com desfazer. A tela chama `stores/visualNovo.ts`, que também liga o calendário. */
import { comVisualNovo } from '../../lib/mapaNovo'
import type { ContextoDaStore } from './contexto'

export interface AcoesDoVisualNovo {
  /** Liga no mapa aberto o visual que ele ainda não tem, num passo só do Ctrl+Z. O que o mestre desligou continua desligado. */
  ligarVisualNovo: () => void
}

export function criarFatiaDoVisualNovo({ passoSeMudou }: ContextoDaStore): AcoesDoVisualNovo {
  return { ligarVisualNovo: () => passoSeMudou(comVisualNovo) }
}
