/**
 * Gerado por scripts/dbt/gerar-dados.cjs a partir de docs/fontes/dragon-ball-tales/.
 * Não editar à mão: mude o gerador (ou a fonte) e rode `node scripts/dbt/gerar-dados.cjs`.
 *
 * Tabelas do Livro do Narrador: vida por golpe do NPC (4.0.2) e atributos de PNJ (4.0.4).
 */
import type { CategoriaDeNpcDBT, TabelaVidaPorGolpe } from '../modelo'

/** Distribuição de atributos de PNJ por categoria (Livro do Narrador 4.0.4): boa prática, não regra rígida. */
export interface AtributosDePnjDBT {
  teto: number
  segundoAtributoMax: number | null
  demaisMin: number | null
  demaisMax: number | null
  /** Passar do teto: cada ponto acima tira `reduzirPorPonto` de outro atributo. */
  excedente: { acimaDe: number; reduzirPorPonto: number } | null
  texto: string[]
}

/** PV do NPC = ND × VIDA_POR_GOLPE[categoria][rank] (Livro do Narrador 4.0.2, p. 17-18). */
export const VIDA_POR_GOLPE: TabelaVidaPorGolpe = {
  comum: {
    E: 12,
    D: 26,
    C: 34,
    B: 44,
    A: 68,
    Z: 130,
  },
  elite: {
    E: 14,
    D: 32,
    C: 42,
    B: 58,
    A: 80,
    Z: 175,
  },
  chefao: {
    E: 20,
    D: 46,
    C: 58,
    B: 80,
    A: 124,
    Z: 234,
  },
}

export const ATRIBUTOS_DE_PNJ: Record<CategoriaDeNpcDBT, AtributosDePnjDBT> = {
  comum: {
    teto: 16,
    segundoAtributoMax: null,
    demaisMin: null,
    demaisMax: 12,
    excedente: {
      acimaDe: 16,
      reduzirPorPonto: 2,
    },
    texto: [
      'Máximo de 16 em um ou dois atributos.',
      'Restante entre 12 ou menos.',
      'Para cada ponto acima de 16, reduza 2 pontos de outro atributo.',
    ],
  },
  elite: {
    teto: 20,
    segundoAtributoMax: 16,
    demaisMin: 12,
    demaisMax: 14,
    excedente: {
      acimaDe: 20,
      reduzirPorPonto: 3,
    },
    texto: [
      'Podem ter até 20 em um atributo, 16 em outro.',
      'Restante entre 14 a 12.',
      'Para passar de 20, reduza 3 pontos de outro atributo por ponto acima.',
    ],
  },
  chefao: {
    teto: 30,
    segundoAtributoMax: null,
    demaisMin: null,
    demaisMax: null,
    excedente: null,
    texto: [
      'Podem chegar até 30 em um atributo.',
      'Sem limites fixos nos demais, mas use o bom senso narrativo.',
    ],
  },
}
