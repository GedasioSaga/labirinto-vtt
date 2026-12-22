/**
 * A NÉVOA DO GRUPO (22/12/2026, item 25): quem faltou à sessão recebe a névoa que o grupo abriu na ausência. O que o
 * mestre deixa (`Adventure.nevoaDoGrupo`) e a conta de quem faltou. Pura.
 */
import { isRecord } from '../lib/fio/validar'

/** Ausente = ninguém recebe nada sozinho, como antes. */
export interface NevoaDoGrupo {
  quemFaltouRecebe: true
}

/** De quem reiniciar a névoa. */
export type AlvoDaNevoa = 'todos' | { readonly playerId: string }
/** Reiniciar só esta cena ou a campanha toda. */
export type EscopoDaNevoa = 'cena' | 'tudo'

export interface ResultadoDoReinicio {
  /** De quantos a névoa foi reiniciada (quem ainda não voltou à mesa conta). */
  readonly jogadores: number
  /** A cena tem "planta conhecida por todos": a planta volta na hora. */
  readonly plantaConhecida: boolean
}

/** Queda de sinal não é falta: menos que isto fora da mesa não conta. */
export const AUSENCIA_QUE_CONTA_MS = 10 * 60_000

export function lerNevoaDoGrupo(valor: unknown): NevoaDoGrupo | undefined {
  return isRecord(valor) && valor.quemFaltouRecebe === true ? { quemFaltouRecebe: true } : undefined
}

/** Quem saiu em `saiuEm` (`null` = nunca esteve na mesa) perdeu o que o grupo abriu na cena até `mexidaEm`? */
export function faltouNaCena(saiuEm: number | null, mexidaEm: number, agora: number): boolean {
  if (saiuEm === null) return true
  return mexidaEm > saiuEm && agora - saiuEm >= AUSENCIA_QUE_CONTA_MS
}
