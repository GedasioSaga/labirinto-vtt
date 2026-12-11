/**
 * O APITO (Caminhos F4): quem assina ouve cada troca do estado do mundo que
 * manda alguém ir ao posto (`trocarEstadoDoMundo` da store da aventura). A
 * lista de quem ouve mora aqui, fora da store.
 */
import type { MovimentoDaRotina } from '../../lib/rotinaDoNpc'

/** O APITO tocado (`trocarEstadoDoMundo`): quem tem posto no valor novo, pelo `planejarRotina`. */
export interface ApitoTocado {
  estadoId: string
  valor: string
  movimentos: readonly MovimentoDaRotina[]
}

/** Quem liga a caminhada quando o apito toca (ver `subscribeToApito`). */
const apitoListeners = new Set<(apito: ApitoTocado) => void>()

/**
 * Avisa `onApito` a cada apito com alguém para ir ao posto (Caminhos F4): a
 * rotina andando (`useRotinaAndandoStore`) liga a caminhada de cada ficha. O
 * aviso sai depois de o estado e os elementos amarrados mudarem; nenhuma ficha
 * saiu do lugar ainda. Devolve o cancelamento.
 */
export function subscribeToApito(onApito: (apito: ApitoTocado) => void): () => void {
  apitoListeners.add(onApito)
  return () => {
    apitoListeners.delete(onApito)
  }
}

export function avisarApito(apito: ApitoTocado): void {
  for (const onApito of apitoListeners) onApito(apito)
}
