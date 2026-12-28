/**
 * O jeito de cada robô: um apelido e uma mania. A mania muda quantas mãos ele joga e como aposta, nunca o que ele sabe
 * das cartas. Ela não vai na visão: quem quiser descobrir, observa.
 */

export interface Jeito {
  /** Quantas mãos ele joga: 1 = o normal. */
  entrada: number
  /** Com que gosto ele aposta e aumenta. */
  aposta: number
  blefe: number
  /** Quanto ele paga a mais do que devia (positivo) ou a menos. */
  paga: number
}

const PEDRA: Jeito = { entrada: 0.78, aposta: 0.95, blefe: 0.4, paga: -0.02 }
const SOLTO: Jeito = { entrada: 1.3, aposta: 0.95, blefe: 0.9, paga: 0.025 }
const AGRESSIVO: Jeito = { entrada: 1.18, aposta: 1.2, blefe: 1.6, paga: 0 }
export const PROFISSIONAL: Jeito = { entrada: 1, aposta: 1, blefe: 1, paga: 0 }

const JEITOS: Readonly<Record<string, Jeito>> = {
  Pedra: PEDRA,
  Coruja: PEDRA,
  Maré: SOLTO,
  Cigarra: SOLTO,
  Faísca: AGRESSIVO,
  Trovão: AGRESSIVO,
  Raposa: PROFISSIONAL,
  Navalha: PROFISSIONAL,
}

export const NOMES_DOS_ROBOS_DO_POQUER: readonly string[] = Object.keys(JEITOS)

export const jeitoDe = (nome: string | undefined): Jeito => (nome === undefined ? undefined : JEITOS[nome]) ?? PROFISSIONAL
