/** O MOVIMENTO DO PINO: a pose dele a cada instante. Cravar é uma queda curta e um balanço que assenta; os outros gestos são menores ainda. */
export type Gesto =
  | { tipo: 'crava' | 'surge' | 'brisa'; t0: number }
  | { tipo: 'abana'; t0: number; graus?: number }
  /** Sai do meio do monte e vai ao seu lugar: `dx` e `dy` em unidades do mundo. */
  | { tipo: 'desliza'; t0: number; dx: number; dy: number }

/** O que o instante faz com o pino. Ausente = como ele fica parado. */
export interface Pose {
  /** Pixels acima do lugar dele. */
  cai?: number
  giro?: number
  aperta?: number
  op?: number
  /** Milissegundos desde que bateu no chão. */
  poeira?: number
  dx?: number
  dy?: number
}

export const QUEDA_MS = 130
const ASSENTA_MS = 640
const DURA: Readonly<Record<Gesto['tipo'], number>> = { crava: QUEDA_MS + ASSENTA_MS, surge: 200, abana: 900, brisa: 1500, desliza: 200 }
export const LEQUE_MS = 190
export const ONDA_MS = 900
export const POEIRA_MS = 260
/** De quanto em quanto tempo um pino respira. */
export const VEZ_DA_BRISA_MS = 2300
export const suave = (k: number): number => 1 - (1 - Math.min(1, Math.max(0, k))) ** 3
const VOLTA = Math.PI * 2

/** `null` = o gesto acabou. */
export function poseDe(gesto: Gesto, agora: number): Pose | null {
  const v = agora - gesto.t0
  if (v < 0) return { op: 0 }
  if (v > DURA[gesto.tipo]) return null
  switch (gesto.tipo) {
    case 'desliza': {
      const k = 1 - suave(v / DURA.desliza)
      return { dx: gesto.dx * k, dy: gesto.dy * k }
    }
    case 'surge':
      return { op: v / DURA.surge }
    case 'abana':
      return { giro: (gesto.graus ?? 8) * Math.exp(-v / 230) * Math.sin((v / 260) * VOLTA) }
    case 'brisa':
      return { giro: 2.4 * Math.sin((v / DURA.brisa) * VOLTA) * Math.sin((v / DURA.brisa) * Math.PI) }
    case 'crava': {
      if (v < QUEDA_MS) {
        const k = v / QUEDA_MS
        return { cai: (1 - k * k) * 58, op: Math.min(1, k * 2.4) }
      }
      const w = v - QUEDA_MS
      return { giro: 8.5 * Math.exp(-w / 145) * Math.sin((w / 185) * VOLTA), aperta: 0.07 * Math.exp(-w / 55), poeira: w }
    }
  }
}
