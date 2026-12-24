import { useSyncExternalStore } from 'react'

const CONSULTA_DO_MOVIMENTO = '(prefers-reduced-motion: reduce)'

function assinar(avisar: () => void): () => void {
  const consulta = window.matchMedia(CONSULTA_DO_MOVIMENTO)
  consulta.addEventListener('change', avisar)
  return () => consulta.removeEventListener('change', avisar)
}

/** O "reduzir movimento" do sistema, vivo. */
export function useMovimentoReduzido(): boolean {
  return useSyncExternalStore(assinar, () => window.matchMedia(CONSULTA_DO_MOVIMENTO).matches)
}
