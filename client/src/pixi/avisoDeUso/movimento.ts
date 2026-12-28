/**
 * O MOVIMENTO DO AVISO DE USO (23/12/2026): o contorno respira devagar e a seta balança pouco, cada peça no seu tempo
 * (`fase`), para a sala não pulsar em coro. Pura, em ms. Com movimento reduzido vale só a `poseQuieta`.
 */

const TAU = Math.PI * 2
/** Uma respiração do contorno. */
export const RESPIRO_MS = 2600
/** Um vaivém da seta. */
export const BALANCO_MS = 1700
/** O contorno nunca some no meio da respiração. */
const ALFA_MINIMO = 0.5
/** Quanto a seta sobe, em casas. */
const BALANCO_EM_CASAS = 0.07
/** De onde a seta chega, em casas acima do lugar dela. */
const CHEGADA_EM_CASAS = 0.14
export const ENTRADA_MS = 220
export const SAIDA_MS = 160

export interface PoseDoAviso {
  /** Alfa do contorno (0 a 1). */
  contorno: number
  /** Alfa da seta (0 a 1). */
  seta: number
  /** Quanto a seta está acima do lugar dela, em casas. */
  alto: number
}

const POSE_PARADA: Readonly<PoseDoAviso> = { contorno: 0.9, seta: 1, alto: 0 }

/** A luz que fica acesa sem respirar: só entra e sai. */
export const poseQuieta = (presenca: number): PoseDoAviso => ({ contorno: POSE_PARADA.contorno * presenca, seta: presenca, alto: 0 })

/** Sai rápido e pousa macio (a mesma família da curva da casa, `cubic-bezier(0.23, 1, 0.32, 1)`). */
const pousar = (p: number): number => 1 - (1 - p) ** 4

/** 0 no fundo da respiração, 1 no cheio: um seno, sem quina. */
const onda = (ms: number, periodo: number, fase: number): number => 0.5 - 0.5 * Math.cos(TAU * (ms / periodo + fase))

/** A entrada ou a saída em curso: de quanto estava na tela (0 a 1) quando começou. Virar no meio parte de onde está. */
export interface Passagem {
  entrando: boolean
  de: number
  desde: number
}

/** Quanto do aviso está na tela agora: 0 = nada, 1 = inteiro. */
export function presencaDoAviso(agora: number, { entrando, de, desde }: Passagem): number {
  const andado = pousar(Math.min(1, Math.max(0, (agora - desde) / (entrando ? ENTRADA_MS : SAIDA_MS))))
  return de + ((entrando ? 1 : 0) - de) * andado
}

export function poseDoAviso(agora: number, fase: number, presenca: number): PoseDoAviso {
  return {
    contorno: presenca * (ALFA_MINIMO + (1 - ALFA_MINIMO) * onda(agora, RESPIRO_MS, fase)),
    seta: presenca,
    alto: BALANCO_EM_CASAS * onda(agora, BALANCO_MS, fase) + CHEGADA_EM_CASAS * (1 - presenca),
  }
}
