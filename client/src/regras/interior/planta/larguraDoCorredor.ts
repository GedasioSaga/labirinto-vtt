import type { OpcoesResolvidas } from './limitesDaPlanta'

/*
 * O CORREDOR NA MEDIDA DA CASA (24/12/2026, item 9 do conselho): na casa grande duas pessoas se cruzam nele, então ele tem
 * 2 casas de largura; na pequena ele tem 1, e nunca é um túnel de parede a parede. Conta pura, a mesma para o gerador
 * (`faixas.ts`, `estrategias.ts`) e para a régua (`reguaDaCasa.ts`).
 */

/** A largura do corredor numa casa de `casas` por dentro (sem o quintal). */
export const larguraDoCorredorEm = (o: OpcoesResolvidas, casas: number): number => (casas >= o.corredorLargoDesde ? Math.max(2, o.larguraDoCorredor) : o.larguraDoCorredor)

/** De quantas a quantas casas por dentro a casa tem o corredor desta largura; vazio (o fim antes do começo) = nunca. */
export function casasDaLargura(o: OpcoesResolvidas, largura: number): readonly [de: number, ate: number] {
  const [estreito, largo] = [larguraDoCorredorEm(o, 0), larguraDoCorredorEm(o, o.corredorLargoDesde)]
  if (estreito === largo) return largura === largo ? [0, Number.POSITIVE_INFINITY] : [1, 0]
  return largura === estreito ? [0, o.corredorLargoDesde - 1] : largura === largo ? [o.corredorLargoDesde, Number.POSITIVE_INFINITY] : [1, 0]
}

/** O corredor de 1 casa até tantas em linha reta; o largo, sem limite. */
export const corredorAte = (o: OpcoesResolvidas, largura: number): number => (largura > 1 ? Number.POSITIVE_INFINITY : o.corredorEmLinha)

/** A maior reta do corredor, em casas, para os dois lados. */
export function maiorReta(casas: readonly number[], colunas: number): number {
  const tem = new Set(casas)
  const andar = (i: number, passo: number): number => {
    // Na horizontal, a casa seguinte tem de estar na mesma linha.
    const segue = (j: number): boolean => tem.has(j) && (passo !== 1 || j % colunas !== 0)
    let n = 1
    for (let j = i + passo; segue(j); j += passo) n += 1
    return n
  }
  return Math.max(0, ...casas.map((i) => Math.max(andar(i, 1), andar(i, colunas))))
}

/** Quantas casas do corredor não têm outra do lado: onde duas pessoas não se cruzam. `passagem` = o corredor e a entrada. */
export function casasEstreitas(casas: readonly number[], passagem: ReadonlySet<number>, colunas: number): number {
  const quadrado = (i: number, dx: number, dy: number): boolean => {
    const x = (i % colunas) + dx
    return x >= 0 && x < colunas && passagem.has(i + dx) && passagem.has(i + dy * colunas) && passagem.has(i + dx + dy * colunas)
  }
  return casas.filter((i) => ![-1, 1].some((dx) => [-1, 1].some((dy) => quadrado(i, dx, dy)))).length
}
