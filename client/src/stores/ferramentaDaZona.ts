import { create } from 'zustand'
import { type Faixa, limitarNaFaixa } from '../regras/faixa'
import type { ModoDoPincelDaRua } from '../regras/populacao/rua/traco'

/**
 * A FERRAMENTA ZONA do mestre (Cidade viva, B4 e B5; `pixi/canvas/ponteiro/pincelDaZona.ts`,
 * `components/gente/ZonaControls.tsx`): a zona da campanha que a PRÓXIMA pincelada leva às salas e às ruas, se ela pinta ou
 * apaga, o tamanho do pincel e, numa Sala, se ela vai toda ou só onde se pinta. É preferência da ferramenta, fora do mapa e do arquivo; a lista das zonas vem da
 * aventura (`Adventure.populacao`). `zonaId` `null` = nenhuma escolhida (a pincelada só avisa).
 */

/** O lado do pincel na rua e no pedaço da Sala, em casas. Em "A sala toda" um toque leva ela inteira. */
export const PINCEL_DA_ZONA: Faixa = { minimo: 1, maximo: 8, padrao: 3 }

/** Numa Sala, a pincelada leva "A sala toda" ou "Só onde eu pintar". */
export type NaSala = 'toda' | 'pedaco'

interface FerramentaDaZona {
  zonaId: string | null
  modo: ModoDoPincelDaRua
  tamanho: number
  naSala: NaSala
  escolherZona: (zonaId: string | null) => void
  escolherModo: (modo: ModoDoPincelDaRua) => void
  escolherTamanho: (tamanho: number) => void
  escolherNaSala: (naSala: NaSala) => void
}

export const useFerramentaDaZona = create<FerramentaDaZona>((set) => ({
  zonaId: null,
  modo: 'pintar',
  tamanho: PINCEL_DA_ZONA.padrao,
  naSala: 'toda',
  escolherZona: (zonaId) => set({ zonaId }),
  escolherModo: (modo) => set({ modo }),
  escolherTamanho: (tamanho) => set({ tamanho: limitarNaFaixa(tamanho, PINCEL_DA_ZONA) }),
  escolherNaSala: (naSala) => set({ naSala }),
}))
