/** Fatia da store do mapa: a ÉPOCA DA CENA (`types/mapa/epoca.ts`), com desfazer. */
import { definirEpocaDaCena } from '../../lib/fabricaDoMapa/epoca'
import type { Epoca } from '../../types/mapa/epoca'
import type { ContextoDaStore } from './contexto'

export interface AcoesDaEpoca {
  /** `null` = sem escolha. Um passo do Ctrl+Z. */
  mudarEpocaDaCena: (epoca: Epoca | null) => void
}

export function criarFatiaDaEpoca({ passoSeMudou }: ContextoDaStore): AcoesDaEpoca {
  return {
    mudarEpocaDaCena: (epoca) => passoSeMudou((m) => definirEpocaDaCena(m, epoca)),
  }
}
