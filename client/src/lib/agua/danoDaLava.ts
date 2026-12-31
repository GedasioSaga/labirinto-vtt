/** As medidas e a leitura da LAVA QUE FERE (`Agua.dano`). A regra é `regras/lavaQueFere.ts`. Pura. */
import type { DanoDaLava } from '../../types/map'

export const DANO_DA_LAVA = { quanto: { min: 1, max: 20 }, aCadaS: { min: 5, max: 60 } } as const

export const DANO_DA_LAVA_DE_FABRICA: DanoDaLava = { ligado: false, quanto: 5, aCadaS: 10 }

const inteiroEntre = (valor: unknown, { min, max }: { readonly min: number; readonly max: number }, padrao: number): number =>
  typeof valor === 'number' && Number.isFinite(valor) ? Math.round(Math.min(max, Math.max(min, valor))) : padrao

/** O campo do arquivo; torto = ausente. */
export function lerDanoDaLava(raw: unknown): DanoDaLava | undefined {
  if (typeof raw !== 'object' || raw === null) return undefined
  const { ligado, quanto, aCadaS }: { ligado?: unknown; quanto?: unknown; aCadaS?: unknown } = raw
  if (typeof ligado !== 'boolean') return undefined
  return { ligado, quanto: inteiroEntre(quanto, DANO_DA_LAVA.quanto, DANO_DA_LAVA_DE_FABRICA.quanto), aCadaS: inteiroEntre(aCadaS, DANO_DA_LAVA.aCadaS, DANO_DA_LAVA_DE_FABRICA.aCadaS) }
}
