/** A cor das plantas e das pedras soltas do relevo: a mesma no azulejo (`pintor.ts`) e na que o mestre pegou (`carimbos/pintados/soltas.ts`). */
import type { Rgb } from './medidas'

/** As copas do programa puxam para o azul; um pouco de cinza e de amarelo as põe no mesmo ar da pedra e da grama. */
export const OLIVA: Rgb = [1.02, 0.86, 0.62]
/** O ar da pedra solta em chão de vulcão: o cinza arroxeado da rocha vulcânica. */
export const QUEIMADA: Rgb = [1, 0.93, 1]
/** Quanto do verde vira cinza. */
export const CALMA_DO_VERDE = 0.4
/** Quanto escurece a pedra solta em chão de vulcão: a do programa é clara e tem musgo. */
export const LUZ_DA_PEDRA_QUEIMADA = 0.5
/** As famílias de peça que perdem um pouco do verde. */
export const VERDES: readonly string[] = ['copa', 'pinheiro', 'moita', 'tufo']
