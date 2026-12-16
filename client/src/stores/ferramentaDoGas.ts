import { create } from 'zustand'
import { COR_PADRAO_DO_GAS, PINCEL_DO_GAS } from '../regras/gas'
import { limitarNaFaixa } from '../regras/faixa'

/**
 * A FERRAMENTA GÁS do mestre (Perigo › Gás; `pixi/gasNoEditor.ts`, `components/GasControls.tsx`):
 * o pincel ou a borracha, o tamanho do pincel em casas e a cor do próximo gás.
 * É da mão, não do mapa: não entra no desfazer nem no arquivo.
 */
interface FerramentaDoGas {
  modo: 'pincel' | 'borracha'
  /** Em casas de lado (`PINCEL_DO_GAS`). */
  tamanho: number
  /** `#rrggbb`: pintar com outra cor é outro gás. */
  cor: string
  escolherModo: (modo: 'pincel' | 'borracha') => void
  escolherTamanho: (tamanho: number) => void
  escolherCor: (cor: string) => void
}

export const useFerramentaDoGas = create<FerramentaDoGas>((set) => ({
  modo: 'pincel',
  tamanho: PINCEL_DO_GAS.padrao,
  cor: COR_PADRAO_DO_GAS,
  escolherModo: (modo) => set({ modo }),
  escolherTamanho: (tamanho) => set({ tamanho: limitarNaFaixa(tamanho, PINCEL_DO_GAS) }),
  escolherCor: (cor) => set({ cor }),
}))
