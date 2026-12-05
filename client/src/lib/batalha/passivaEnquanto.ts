import type { Personagem } from '../personagem'
import type { SistemaDeRpg } from '../sistemaDeRpg'
import type { BonusDaBatalha, CombateDoPersonagem, ParteDoBonus } from './combate'
import { bonusDasPassivas, chavesDoDono } from './mecanicasAMao'
import { retratoDoDono } from './requisitos/montar'
import type { TurnosDaCena } from './turnos'

/**
 * Laboratório L4 (SOS 1): o bônus da batalha com o Muda atributo das passivas montadas do dono que valem AGORA (o
 * "Enquanto" conferido nesta leitura: o Limiar Sangrento soma +20 de Força só com a vida abaixo de 30%, e para de somar
 * quando ela sobe). Mora fora de `mecanicasAMao.ts` porque o retrato do dono (`requisitos/montar.ts`) lê a ficha.
 * `selos` = os nomes dos selos nele (ausente = não sei). Sem ficha = o mesmo bônus.
 */
export function comOBonusDasPassivas(bonus: BonusDaBatalha | undefined, personagem: Personagem | null | undefined, sistema: SistemaDeRpg | null, combate: CombateDoPersonagem | undefined, selos?: readonly string[], ordem?: Pick<TurnosDaCena, 'selos'>): BonusDaBatalha | undefined {
  if (personagem === null || personagem === undefined) return bonus
  const das = bonusDasPassivas(chavesDoDono(personagem), () => retratoDoDono(personagem, sistema, combate, selos, ordem))
  const alvos = Object.keys(das)
  if (alvos.length === 0) return bonus
  const somado: Record<string, readonly ParteDoBonus[]> = { ...(bonus ?? {}) }
  for (const alvo of alvos) somado[alvo] = [...(somado[alvo] ?? []), ...(das[alvo] ?? [])]
  return somado
}
