import { ingredienteDe } from './tabela'

/** A COR DA MISTURA: uma conta só, a da bancada na tela dela e a do frasco que o mestre entrega. Puro. */

const COR_DE_AGUA = '#a7c2c6'
/** Quanto a água clareia o que os outros pintaram. */
const QUANTO_A_AGUA_CLAREIA = 0.12

/** Mistura duas cores `#rrggbb`: `t` = quanto da segunda. */
export function misturarCores(a: string, b: string, t: number): string {
  const canal = (cor: string, i: number): number => parseInt(cor.slice(1 + i * 2, 3 + i * 2), 16)
  return `#${[0, 1, 2].map((i) => Math.round(canal(a, i) * (1 - t) + canal(b, i) * t).toString(16).padStart(2, '0')).join('')}`
}

/** A mistura dos ingredientes que pintam; o que dilui só clareia. */
export function corDosIngredientes(ids: readonly string[]): string {
  const todos = ids.map(ingredienteDe).filter((planta) => planta !== null)
  const cores = todos.filter((planta) => planta.dilui !== true).map((planta) => planta.cor)
  if (cores.length === 0) return todos[0]?.cor ?? COR_DE_AGUA
  const mistura = cores.reduce((a, b, i) => misturarCores(a, b, 1 / (i + 1)))
  return cores.length < todos.length ? misturarCores(mistura, COR_DE_AGUA, QUANTO_A_AGUA_CLAREIA) : mistura
}
