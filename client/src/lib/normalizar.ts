/**
 * O texto como a fórmula, os nomes e as buscas comparam: minúsculas, sem acento, espaços juntados. Morava em
 * lib/batalha/formula.ts; L4 (FOR) o trouxe para cá para a vida da ficha (`recursoDoEscudo`) usá-lo sem importar a
 * fórmula (o laço de imports quebrava o catálogo das condições na carga). Puro.
 */

/** O cache de `normalizar` (função pura do texto). Teto para não crescer sem fim com o texto livre do mestre. */
const NORMALIZADOS = new Map<string, string>()
const NORMALIZADOS_MAX = 4_096

/** Minúsculas, sem acento, espaços juntados. */
export function normalizar(texto: string): string {
  // B1 do balanceador: os mesmos poucos textos (nomes e abreviações dos atributos, as fórmulas) voltam a cada golpe
  // das lutas do treino; o `normalize` + `toLocaleLowerCase` era o 2º maior custo próprio das 100 lutas 6x6.
  const guardado = NORMALIZADOS.get(texto)
  if (guardado !== undefined) return guardado
  const feito = texto
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLocaleLowerCase('pt-BR')
    .replace(/\s+/g, ' ')
    .trim()
  if (NORMALIZADOS.size >= NORMALIZADOS_MAX) NORMALIZADOS.clear()
  NORMALIZADOS.set(texto, feito)
  return feito
}
