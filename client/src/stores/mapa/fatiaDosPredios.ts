/** Fatia da store do mapa: o PRÉDIO de cada sala e os efeitos dos prédios da cena (`types/mapa/predios.ts`), com desfazer. */
import { definirEfeitosDosPredios, definirPredioDaSala } from '../../lib/fabricaDoMapa/predios'
import type { EfeitosDosPredios, PredioDaSala } from '../../types/mapa/predios'
import type { ContextoDaStore } from './contexto'

export interface AcoesDosPredios {
  /** Liga (com o teto junto), muda ou tira (`null`) o prédio. Um passo do Ctrl+Z; `juntar` une o arrasto do controle num só. */
  mudarPredioDaSala: (id: string, predio: PredioDaSala | null, juntar?: string) => void
  mudarPrediosDaCena: (efeitos: EfeitosDosPredios | null, juntar?: string) => void
}

export function criarFatiaDosPredios({ passoSeMudou }: ContextoDaStore): AcoesDosPredios {
  return {
    mudarPredioDaSala: (id, predio, juntar) => passoSeMudou((m) => definirPredioDaSala(m, id, predio), juntar),
    mudarPrediosDaCena: (efeitos, juntar) => passoSeMudou((m) => definirEfeitosDosPredios(m, efeitos), juntar),
  }
}
