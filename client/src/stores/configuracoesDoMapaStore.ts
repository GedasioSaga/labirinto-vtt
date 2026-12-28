import { create } from 'zustand'

/**
 * A janela "Configurações do mapa" (`components/MapSettingsDialog.tsx`): aberta ou não, e em que seção. Mora aqui para a
 * frase que manda o mestre até lá ter um botão que leva (27/12/2026), em vez de só o endereço.
 */

/** As seções a que algum botão de fora leva; o id é o da navegação da janela. */
export type SecaoDasConfiguracoes = 'armadilhas' | 'sistema' | 'medicao'

interface ConfiguracoesDoMapaState {
  aberta: boolean
  /** Ausente = abre no começo, como pela engrenagem. */
  secao?: SecaoDasConfiguracoes
  abrir: (secao?: SecaoDasConfiguracoes) => void
  fechar: () => void
}

export const useConfiguracoesDoMapaStore = create<ConfiguracoesDoMapaState>((set) => ({
  aberta: false,
  secao: undefined,
  abrir: (secao) => set({ aberta: true, secao }),
  fechar: () => set({ aberta: false, secao: undefined }),
}))
