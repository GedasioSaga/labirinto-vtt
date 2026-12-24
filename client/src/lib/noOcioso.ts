/**
 * O QUE PODE ESPERAR: chama `fazer` quando a página folgar, ou no `prazo` se ela não folgar, e devolve quem desiste. Quem
 * tem hora (o quadro, os ladrilhos do chão que chegam) passa na frente. `sobra` = quantos ms livres ainda há; no prazo
 * estourado, 0. Sem `requestIdleCallback` (Safari), vai logo depois da tarefa de agora.
 */
export function noOcioso(fazer: (sobra: number) => void, prazo: number): () => void {
  if (typeof window.requestIdleCallback !== 'function') {
    const relogio = window.setTimeout(() => fazer(0), 0)
    return () => window.clearTimeout(relogio)
  }
  const pedido = window.requestIdleCallback((folga) => fazer(folga.timeRemaining()), { timeout: prazo })
  return () => window.cancelIdleCallback(pedido)
}
