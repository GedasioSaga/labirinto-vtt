/**
 * A VIAGEM DOS TRENS (28/12/2026): o que a cena de dentro de cada metrô sente agora, na mesma régua do navio (`regras/veiculo/viagem.ts`). O
 * ritmo sai da velocidade do trem, e não dos passos: para na estação, o fundo para com ele. Quem junta às dos veículos é
 * `doApp/vigiaDaViagem.tsx`.
 */
import { viagemDaCena, type ViagemDaCena } from '../../regras/veiculo/viagem'
import { useTrensStore } from '../trensStore'

/** Casas por segundo: daqui para cima ele corre. */
const CORRE = 4

export function viagemDosTrens(): ReadonlyMap<string, ViagemDaCena> {
  const porCena = new Map<string, ViagemDaCena>()
  for (const { trem, estado } of useTrensStore.getState().trens.values()) {
    if (trem.dentro === undefined) continue
    // De ré, a frente do trem é a parte de trás da viagem: o fundo corre para o outro lado.
    const sente = viagemDaCena({ ...trem.viagem, ...(estado.dir === 1 ? {} : { frente: 'esquerda' as const }) }, estado.v === 0 ? 0 : estado.v < CORRE ? 1 : 2)
    if (sente !== null) porCena.set(trem.dentro, sente)
  }
  return porCena
}
