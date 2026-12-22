import { create } from 'zustand'
import { limitarNaFaixa, type Faixa } from '../regras/faixa'

/** Casas somadas ao tamanho do conjunto entre uma cópia e a seguinte da pincelada. */
export const ESPACAMENTO_DO_CONJUNTO: Faixa = { minimo: 1, maximo: 10, padrao: 2 }
const QUARTO_DE_VOLTA = 90
const VOLTA = 360

/** A FERRAMENTA CONJUNTO (22/12/2026, item 18): o que o próximo clique põe. Só da sessão do editor: não vai ao arquivo. */
interface FerramentaDoConjunto {
  /** O conjunto escolhido ("Meus conjuntos"); `null` = nenhum. */
  conjuntoId: string | null
  /** Graus, de 90 em 90. */
  giro: number
  espacamento: number
  /** Cada cópia sai um pouco diferente da outra. */
  variar: boolean
}

interface FerramentaDoConjuntoState extends FerramentaDoConjunto {
  mudar: (parte: Partial<FerramentaDoConjunto>) => void
}

const giroDeQuartos = (graus: number): number => (((Math.round(graus / QUARTO_DE_VOLTA) * QUARTO_DE_VOLTA) % VOLTA) + VOLTA) % VOLTA

export const useFerramentaDoConjunto = create<FerramentaDoConjuntoState>()((set) => ({
  conjuntoId: null,
  giro: 0,
  espacamento: ESPACAMENTO_DO_CONJUNTO.padrao,
  variar: false,
  mudar: (parte) =>
    set((antes) => ({
      ...parte,
      giro: parte.giro === undefined || !Number.isFinite(parte.giro) ? antes.giro : giroDeQuartos(parte.giro),
      espacamento: parte.espacamento === undefined ? antes.espacamento : limitarNaFaixa(parte.espacamento, ESPACAMENTO_DO_CONJUNTO),
    })),
}))
