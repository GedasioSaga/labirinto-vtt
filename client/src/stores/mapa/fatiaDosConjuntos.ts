/** Fatia da store do mapa: pôr um CONJUNTO de peças (`conjuntos/conjuntosSalvos.ts`), com desfazer. */
import type { ConjuntoSalvo } from '../../conjuntos/conjuntosSalvos'
import { porNoMapa, type OpcoesDoPor } from '../../regras/conjuntos/porNoMapa'
import type { RegionPoint } from '../../types/map'
import { camadaRecusa } from './ajudantes'
import type { ContextoDaStore } from './contexto'

export interface AcoesDosConjuntos {
  /** Quantas peças entraram. A pincelada inteira é um passo do Ctrl+Z. Camada Objetos travada ou oculta: avisa e não põe. */
  porConjunto: (conjunto: ConjuntoSalvo, pontos: readonly RegionPoint[], opcoes: OpcoesDoPor) => number
}

export function criarFatiaDosConjuntos({ get, withHistory }: ContextoDaStore): AcoesDosConjuntos {
  return {
    porConjunto: (conjunto, pontos, opcoes) => {
      const { map } = get()
      if (camadaRecusa(map, ['objetos'])) return 0
      const posto = porNoMapa(map, conjunto, pontos, opcoes, () => crypto.randomUUID())
      if (posto.map !== map) withHistory(() => posto.map)
      return posto.pecas
    },
  }
}
