/**
 * AS CONTAS DO PASSO COM CUSTO (22/12/2026, item 22): quanto custa um trecho, até onde o passo máximo deixa ir e o contorno
 * do alcance. Pura. O trecho é andado de casa em casa pela régua da cena (`measureCells`): cada casa pesa o terreno do
 * ponto em que a ficha entra, e o pedaço que sobra pesa a fração dele. É a conta de mesa: entrar numa casa de água custa
 * 2. Terreno neutro devolve exatamente as contas de sempre (`lib/movementRules.ts`).
 */
import type { Point } from '../../lib/curveMath'
import { measureCells } from '../../lib/measurement'
import { clampToMaxStep, reachOutline, STEP_EPSILON_CELLS, type StepMap } from '../../lib/movementRules'
import type { CustoDaCasa } from './caminhoComCusto'
import type { TerrenoDaCena } from './terreno'

/** Acima disto a conta não anda casa a casa (coordenada hostil): o trecho custa a distância. */
const CASAS_MAX = 1000
/** Busca do ponto em que o passo acaba, dentro de uma casa: 2^-20 dela é bem abaixo de 1 px. */
const VOLTAS_DA_BUSCA = 20

function casasEntre(map: StepMap, de: Point, ate: Point): number {
  return measureCells(de, ate, map.grid, map.gridShape, map.measurementMode)
}

function noTrecho(de: Point, ate: Point, t: number): Point {
  return { x: de.x + (ate.x - de.x) * t, y: de.y + (ate.y - de.y) * t }
}

/** Anda o trecho de casa em casa: `passar` recebe a fração andada e o custo até ali, e devolve `false` para parar. */
function andarOTrecho(terreno: TerrenoDaCena, de: Point, ate: Point, casas: number, passar: (t: number, custo: number) => boolean): void {
  let custo = 0
  let anterior = de
  for (let k = 1; k < casas + 1; k += 1) {
    const t = Math.min(1, k / casas)
    const ponto = t === 1 ? ate : noTrecho(de, ate, t)
    custo += terreno.fator(anterior, ponto) * Math.min(1, casas - k + 1)
    if (!passar(t, custo)) return
    anterior = ponto
  }
}

export function custoDoTrecho(map: StepMap, terreno: TerrenoDaCena, de: Point, ate: Point): number {
  const casas = casasEntre(map, de, ate)
  if (terreno.neutro || !(casas > 0) || casas > CASAS_MAX) return casas
  let total = 0
  andarOTrecho(terreno, de, ate, casas, (_t, custo) => {
    total = custo
    return true
  })
  return total
}

/** Até que fração do trecho o `max` de casas paga. `casas` = a medida do trecho inteiro. */
function fracaoPaga(terreno: TerrenoDaCena, de: Point, ate: Point, casas: number, max: number): number {
  const teto = max + STEP_EPSILON_CELLS
  let paga = 0
  let pago = 0
  let estoura = false
  andarOTrecho(terreno, de, ate, casas, (t, custo) => {
    estoura = custo > teto
    if (estoura) return false
    paga = t
    pago = custo
    return true
  })
  if (!estoura) return 1
  // Dentro da casa que não coube inteira: o pedaço dela que ainda cabe, com o terreno do ponto em que ele acaba.
  const saida = noTrecho(de, ate, paga)
  let dentro = paga
  let fora = Math.min(1, paga + 1 / casas)
  for (let i = 0; i < VOLTAS_DA_BUSCA; i += 1) {
    const meio = (dentro + fora) / 2
    if (pago + terreno.fator(saida, noTrecho(de, ate, meio)) * (meio - paga) * casas <= teto) dentro = meio
    else fora = meio
  }
  return dentro
}

/** Onde a ficha para: o próprio pedido se o passo paga, senão o último ponto do trecho que ele paga, em px inteiros. */
export function ateOndeOCustoDeixa(map: StepMap, terreno: TerrenoDaCena, de: Point, para: Point, max: number | null): Point {
  if (terreno.neutro || max === null) return clampToMaxStep(map, de, para, max)
  // O custo nunca é menor que a distância: o que passa do alcance sem terreno nem se pergunta.
  const perto = clampToMaxStep(map, de, para, max)
  const cabe = (p: Point): boolean => custoDoTrecho(map, terreno, de, p) <= max + STEP_EPSILON_CELLS
  if (cabe(perto)) return perto
  const casas = casasEntre(map, de, perto)
  const exato = noTrecho(de, perto, fracaoPaga(terreno, de, perto, casas, max))
  const arredondado = { x: Math.round(exato.x), y: Math.round(exato.y) }
  if (cabe(arredondado)) return arredondado
  // O arredondamento passou para a casa cara: trunca em direção à origem.
  const truncado = { x: de.x + Math.trunc(exato.x - de.x), y: de.y + Math.trunc(exato.y - de.y) }
  return cabe(truncado) ? truncado : { x: Math.round(de.x), y: Math.round(de.y) }
}

/** O contorno de até onde a ficha chega de `de`, com o que o terreno come do passo. */
export function contornoDoAlcance(map: StepMap, terreno: TerrenoDaCena, de: Point, max: number | null): Point[] | null {
  const semTerreno = reachOutline(map, de, max)
  if (terreno.neutro || max === null || semTerreno === null) return semTerreno
  return semTerreno.map((ponta) => {
    const casas = casasEntre(map, de, ponta)
    return casas > 0 ? noTrecho(de, ponta, fracaoPaga(terreno, de, ponta, casas, max)) : ponta
  })
}

/** O custo de casa a casa na batalha, medido no centro da ficha de `tamanho` casas. `undefined` = nada pesa. */
export function custoEntreCasas(terreno: TerrenoDaCena, grid: number, tamanho: number): CustoDaCasa | undefined {
  if (terreno.neutro) return undefined
  const meio = Math.max(1, Math.round(tamanho)) / 2
  const centro = (casa: { readonly col: number; readonly row: number }): Point => ({ x: (casa.col + meio) * grid, y: (casa.row + meio) * grid })
  return (de, para) => terreno.fator(centro(de), centro(para))
}
