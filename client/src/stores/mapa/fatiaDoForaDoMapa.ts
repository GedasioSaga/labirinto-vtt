/** Fatia da store do mapa: o que ficou FORA DO MAPA (E08) volta para dentro da borda, num Ctrl+Z só. */
import type { ItemDeFora } from '../../lib/foraDoMapa/semSelecao'
import { useToastStore } from '../toastStore'
import type { ContextoDaStore } from './contexto'
import { barradoPeloGesto } from './gesto'
import { trazerNoMapa } from './trazerNoMapa'

export interface AcoesDoForaDoMapa {
  /** As peças de fora voltam para dentro, com o arranjo entre elas. Devolve o que andou (vazio: nada, e nenhum passo no Ctrl+Z). */
  trazerParaDentro: (itens: readonly ItemDeFora[]) => readonly ItemDeFora[]
}

/** "2 peças travadas ficaram fora." */
export function avisarDosQueFicaramFora(travados: number): void {
  if (travados === 0) return
  const texto = travados === 1 ? '1 peça travada ficou fora. Destrave para trazer.' : `${travados} peças travadas ficaram fora. Destrave para trazer.`
  useToastStore.getState().push('info', texto, undefined, { chave: 'fora-do-mapa-travadas' })
}

export function criarFatiaDoForaDoMapa({ get, withHistory }: ContextoDaStore): AcoesDoForaDoMapa {
  return {
    trazerParaDentro: (pedidos) => {
      if (barradoPeloGesto()) return []
      const antes = get().map
      const { map, itens, travados } = trazerNoMapa(antes, pedidos)
      avisarDosQueFicaramFora(travados)
      if (map === antes) return []
      withHistory(() => map)
      return itens
    },
  }
}
