import { distanciaEntreFichas, type PegadaNaGrade } from './area'

/**
 * Transformações (M4, D7; docs/design/transformacoes/PLANO.md): o alvo da ficha descontrolada (a forma no controle do
 * mestre ou do robô). Regra pura: o host (no começo da vez, `stores/batalha/vez.ts`) e o robô da luta de teste
 * (`lib/treino/robo.ts`) leem o mesmo alvo.
 */

/** Um candidato ao golpe do descontrolado: a ficha, se é do lado dele e onde está (`null` = sem mapa ou fora da grade). */
export interface CandidatoDoDescontrolado {
  tokenId: string
  aliado: boolean
  pegada: PegadaNaGrade | null
}

/**
 * O mais perto no mapa (empate: a ordem dada, que é a da luta). Sem mapa (quem age ou ninguém na grade), o primeiro do
 * outro lado. Com `atacaAliados`, o aliado também conta; ele mesmo nunca entra (quem chama não o passa). `null` = ninguém
 * a atacar: a vez passa.
 */
export function alvoDoDescontrolado(eu: PegadaNaGrade | null, candidatos: readonly CandidatoDoDescontrolado[], atacaAliados: boolean): string | null {
  const validos = atacaAliados ? candidatos : candidatos.filter((candidato) => !candidato.aliado)
  let maisPerto: { tokenId: string; distancia: number } | null = null
  if (eu !== null) {
    for (const candidato of validos) {
      if (candidato.pegada === null) continue
      const distancia = distanciaEntreFichas(eu, candidato.pegada)
      if (maisPerto === null || distancia < maisPerto.distancia) maisPerto = { tokenId: candidato.tokenId, distancia }
    }
  }
  if (maisPerto !== null) return maisPerto.tokenId
  return (validos.find((candidato) => !candidato.aliado) ?? validos[0])?.tokenId ?? null
}
