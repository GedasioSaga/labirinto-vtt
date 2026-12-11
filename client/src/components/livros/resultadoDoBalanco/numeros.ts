import { formatarNumero } from '../comum'

/* Os números do resultado do balanceador e do cartão da proposta. Saíram do `ResultadoDoBalanco.tsx` (Fase 3 da arrumação). */

export function pct(fracao: number): string {
  return `${Math.round(fracao * 100)}%`
}

export function umaCasa(valor: number): string {
  return formatarNumero(Math.round(valor * 10) / 10)
}
