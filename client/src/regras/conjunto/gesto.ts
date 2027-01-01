/** As contas da mão ao girar e ao crescer o conjunto: o giro que encaixa no quarto de volta e o tamanho que encaixa na grade. Puro. */
import type { PecaDeFora } from '../../lib/foraDoMapa/fora'

/** Tão perto assim de um quarto de volta, em graus, o giro encaixa nele: casa torta por um grau ninguém quer. */
const IMA = 5
export function grausDaMao(radianos: number): number {
  const graus = Math.round((radianos * 180) / Math.PI)
  const reto = Math.round(graus / 90) * 90
  return Math.abs(graus - reto) <= IMA ? reto : graus
}

/** O lado maior cresce de meia em meia casa. O conjunto menor que isto, em casas, cresce sem encaixe. */
const MEIA = 0.5
const SEM_ENCAIXE = 2
const ladoMaior = ({ minX, minY, maxX, maxY }: PecaDeFora['caixa'], grade: number): number => Math.max(maxX - minX, maxY - minY) / grade

/** Quantas vezes maior, com o lado maior na grade. */
export function escalaNaGrade(caixa: PecaDeFora['caixa'], k: number, grade: number): number {
  const lado = ladoMaior(caixa, grade)
  return lado < SEM_ENCAIXE ? k : Math.max(MEIA, Math.round((lado * k) / MEIA) * MEIA) / lado
}

/** Um clique no Maior ou no Menor: um décimo, e nunca menos que meia casa. */
const DECIMO = 0.1
export function escalaDoClique(caixa: PecaDeFora['caixa'], sentido: 1 | -1, grade: number): number {
  const lado = ladoMaior(caixa, grade)
  if (lado < SEM_ENCAIXE) return 1 + sentido * DECIMO
  const passo = Math.max(MEIA, Math.round((lado * DECIMO) / MEIA) * MEIA)
  return Math.max(MEIA, lado + sentido * passo) / lado
}
