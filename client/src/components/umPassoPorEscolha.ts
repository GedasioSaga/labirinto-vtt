import { useMapStore } from '../stores/mapStore'

let escolhas = 0

/** A próxima cor abre outro passo do Ctrl+Z, mesmo vindo do mesmo campo. */
export function fecharAEscolhaDeCor(): void {
  escolhas += 1
  useMapStore.getState().encerrarEdicaoContinua()
}

/** O número da escolha de agora: quem tem desfazer próprio (o editor de puzzle) o põe na chave que junta o arrasto. */
export function escolhaDeCorDeAgora(): number {
  return escolhas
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
