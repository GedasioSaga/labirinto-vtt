import type { NotaDaDanca, TrilhaDanca } from './tipos'

/** Quanto da música o "Ver como é" mostra. */
export const DANCA_DO_EXEMPLO_S = 13
/** Toque curto: o dedo sai logo, e a seta seguinte da mesma trilha acha a tecla solta. */
const TOQUE_S = 0.07

export interface GestoDaDanca {
  /** Segundos de música. */
  t: number
  lane: TrilhaDanca
  aperta: boolean
}

/** A MÃO DO "VER COMO É" DA DANÇA: cada seta apertada na hora dela, e a comprida segurada até o fim. */
export function gestosDaDanca(notas: readonly NotaDaDanca[]): GestoDaDanca[] {
  return notas
    .filter((nota) => nota.t < DANCA_DO_EXEMPLO_S)
    .flatMap((nota) => [
      { t: nota.t, lane: nota.lane, aperta: true },
      { t: nota.t + Math.max(nota.len, TOQUE_S), lane: nota.lane, aperta: false },
    ])
    .sort((a, b) => a.t - b.t || Number(a.aperta) - Number(b.aperta))
}
