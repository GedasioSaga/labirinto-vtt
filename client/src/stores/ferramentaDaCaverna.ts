import { create } from 'zustand'
import { APARENCIA_PADRAO } from '../regras/caverna/aparencia'
import { LARGURAS_DO_TUNEL, LARGURA_LIVRE_DO_TUNEL, PINCEL_DA_CAVERNA, ROCHA_EM_VOLTA, type ColunasDoSalao } from '../regras/caverna/gestos'
import type { RochaEmVolta } from '../regras/caverna/noMapa'
import type { AparenciaDaCaverna } from '../types/mapa/caverna'

/** O modo da ferramenta Caverna, o que a próxima pincelada, salão e túnel vão ter, e o recado do cartão. Preferência da mão, fora do mapa e do desfazer. */

export type ModoDaCaverna = 'mover' | 'cavar' | 'encher' | 'salao' | 'tunel'

/** A tecla de cada modo, com a ferramenta na mão. De 6 a 9, o L e o X esperam os andares, o abismo, a ponte, a água, a luz e o Apagar. */
export const TECLA_DO_MODO_DA_CAVERNA: Readonly<Record<ModoDaCaverna, number>> = { mover: 1, cavar: 2, encher: 3, salao: 4, tunel: 5 }

interface FerramentaDaCaverna {
  modo: ModoDaCaverna
  /** Diâmetro do pincel, em quadrados. */
  pincel: number
  colunas: ColunasDoSalao
  tunel: number
  /** Onde nasce rocha na primeira vez que se cava num andar; `null` = o mestre não escolheu, e quem diz é o mapa (`comoNasce`). */
  emVolta: RochaEmVolta | null
  /** Quadrados de rocha em volta do que se cava. */
  casca: number
  /** Quanto a beira do traço treme, de 0 (reta) a 1. */
  irregular: number
  /** A cara da caverna que ainda não existe. */
  aparencia: AparenciaDaCaverna
  /** O que o último gesto tem a dizer; vazio = nada. */
  recado: string
  /** Um traço ponto a ponto está aberto. */
  riscando: boolean
  /** A caverna do andar está escolhida com a Selecionar. */
  escolhida: boolean
  setModo: (modo: ModoDaCaverna) => void
  setPincel: (pincel: number) => void
  setColunas: (colunas: ColunasDoSalao) => void
  setTunel: (tunel: number) => void
  setEmVolta: (emVolta: RochaEmVolta | null) => void
  setCasca: (casca: number) => void
  setIrregular: (irregular: number) => void
  setAparencia: (muda: Partial<AparenciaDaCaverna>) => void
  dizer: (recado: string) => void
  setRiscando: (riscando: boolean) => void
  escolher: (escolhida: boolean) => void
}

const noPasso = (valor: number, { min, max, passo }: { readonly min: number; readonly max: number; readonly passo: number }): number =>
  Math.min(max, Math.max(min, Math.round(valor / passo) * passo))

export const useFerramentaDaCaverna = create<FerramentaDaCaverna>((set) => ({
  modo: 'cavar',
  pincel: 3,
  colunas: 'poucas',
  tunel: LARGURAS_DO_TUNEL[1],
  emVolta: null,
  casca: 3,
  irregular: 1,
  aparencia: { ...APARENCIA_PADRAO },
  recado: '',
  riscando: false,
  escolhida: false,
  setModo: (modo) => set({ modo, recado: '' }),
  setPincel: (pincel) => set({ pincel: noPasso(pincel, PINCEL_DA_CAVERNA) }),
  setColunas: (colunas) => set({ colunas }),
  setTunel: (tunel) => set({ tunel: noPasso(tunel, LARGURA_LIVRE_DO_TUNEL) }),
  setEmVolta: (emVolta) => set({ emVolta }),
  setCasca: (casca) => set({ casca: noPasso(casca, ROCHA_EM_VOLTA) }),
  setIrregular: (irregular) => set({ irregular: Math.min(1, Math.max(0, irregular)) }),
  setAparencia: (muda) => set((s) => ({ aparencia: { ...s.aparencia, ...muda } })),
  dizer: (recado) => set({ recado }),
  setRiscando: (riscando) => set({ riscando }),
  escolher: (escolhida) => set({ escolhida }),
}))
