import { alturaDaFicha } from '../regras/movimento/altura'
import { fichasNoAr, veiculoNoArDe } from '../regras/veiculo/noAr'
import type { MapData } from '../types/map'

/**
 * A QUEDA, NA TELA DE QUEM CAIU (30/12/2026): sai da comparação da tela de antes com a de agora, sem mensagem própria do mestre. Assim vale tanto
 * para quem pulou quanto para quem o mestre tirou da nave.
 */

/** Quanto tempo "Você caiu de N casas" fica: traz um número, e a ficha acabou de mudar de lugar. */
export const QUEDA_TTL_MS = 6000

/** De quantas casas a ficha dela caiu agora; `null` = nenhuma caiu. */
export function caiuAgora(antes: MapData | undefined, depois: MapData, minhas: readonly string[]): number | null {
  if (antes === undefined || antes.id !== depois.id) return null
  for (const ficha of depois.tokens) {
    if (!minhas.includes(ficha.id) || ficha.conditions?.includes('caido') !== true || fichasNoAr(depois).has(ficha.id)) continue
    const era = antes.tokens.find((t) => t.id === ficha.id)
    const veiculo = era === undefined || era.conditions?.includes('caido') === true ? null : veiculoNoArDe(antes, era)
    if (veiculo !== null) return alturaDaFicha(veiculo)
  }
  return null
}

export const textoDaQueda = (casas: number): string => `Você caiu de ${casas} ${casas === 1 ? 'casa' : 'casas'}`
