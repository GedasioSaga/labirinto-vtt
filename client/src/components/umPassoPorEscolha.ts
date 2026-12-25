import { useMapStore } from '../stores/mapStore'

/** A próxima cor abre outro passo do Ctrl+Z, mesmo vindo do mesmo campo. */
export function fecharAEscolhaDeCor(): void {
  useMapStore.getState().encerrarEdicaoContinua()
}

/**
 * O `ref` de um `<input type="color">` que muda o mapa: cada abertura do seletor é um passo do Ctrl+Z. O `onChange` do
 * React é o `input` nativo, um por movimento do arrasto, e a loja os junta. O `change` nativo chega uma vez, quando o
 * seletor fecha: sem ouvi-lo, a segunda escolha entra no passo da primeira, e a primeira se perde.
 */
export function umPassoPorEscolha(campo: HTMLInputElement | null): (() => void) | undefined {
  if (campo === null) return undefined
  campo.addEventListener('change', fecharAEscolhaDeCor)
  return () => campo.removeEventListener('change', fecharAEscolhaDeCor)
}
