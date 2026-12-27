import { create } from 'zustand'

/**
 * O MESMO PARÁGRAFO MUDOU EM DOIS LUGARES antes de um saber do outro. Nenhuma
 * das versões se apaga: as duas ficam no texto, uma embaixo da outra, e o
 * Prelúdio avisa até o mestre dizer que viu (`AvisoDasDuasVersoes.tsx`).
 */
interface DuasVersoes {
  /** Onde aconteceu (o nome do verbete, ou o do campo); `null` = nada a avisar. */
  readonly onde: string | null
}

export const useDuasVersoes = create<DuasVersoes>()(() => ({ onde: null }))

export function avisarDuasVersoes(onde: string): void {
  useDuasVersoes.setState({ onde })
}

export function dispensarDuasVersoes(): void {
  useDuasVersoes.setState({ onde: null })
}
