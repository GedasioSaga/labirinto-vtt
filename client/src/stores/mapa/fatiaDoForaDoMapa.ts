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

/** O gás que não achou lugar livre no mapa: diz que ficou por cima, e que as casas dos dois seguem lá. */
export function avisarDosGasesJuntos(quantos: number): void {
  if (quantos === 0) return
  const texto = quantos === 1 ? '1 gás ficou por cima de outro' : `${quantos} gases ficaram por cima de outros`
  useToastStore.getState().push('info', `Não havia lugar livre: ${texto}. Nada se perdeu.`, undefined, { chave: 'fora-do-mapa-gases-juntos' })
}

export function criarFatiaDoForaDoMapa({ get, withHistory }: ContextoDaStore): AcoesDoForaDoMapa {
  return {
    trazerParaDentro: (pedidos) => {
      if (barradoPeloGesto()) return []
      const antes = get().map
      const { map, itens, travados, gasesJuntos } = trazerNoMapa(antes, pedidos)
      avisarDosQueFicaramFora(travados)
      avisarDosGasesJuntos(gasesJuntos)
      if (map === antes) return []
      withHistory(() => map)
      return itens
    },
  }
}
