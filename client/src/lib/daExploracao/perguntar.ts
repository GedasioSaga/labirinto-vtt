/**
 * As perguntas à memória: este ponto, esta forma, esta caixa já foi vista; e os trechos vistos, linha a linha. Só olham os blocos
 * que existem: o pedaço do mapa que ela nunca viu não custa nada.
 */
import type { RegionPoint } from '../../types/map'
import { bitsNoTrecho, isCellSet } from './casas'
import { isPointInMemoryRings } from './contornos'
import { BYTES_DA_LINHA, chaveDoBloco, chavesEmOrdem, colunaDoBloco, LADO_DO_BLOCO, linhaDoBloco, type Casas, type Exploration } from './formaDaMemoria'

/**
 * Ponto já visto: célula marcada (interior, teste de um bit) ou dentro de
 * algum contorno lembrado (a faixa que as casas conservadoras perdem na borda).
 * Fora do retângulo do mapa é sempre falso, mesmo que um anel passe por lá.
 */
export function isPointExplored(exp: Exploration, point: RegionPoint): boolean {
  if (!Number.isFinite(point.x) || !Number.isFinite(point.y)) return false
  const col = Math.floor(point.x / exp.cell)
  const row = Math.floor(point.y / exp.cell)
  if (col < 0 || row < 0 || col >= exp.cols || row >= exp.rows) return false
  return isCellSet(exp, col, row) || isPointInMemoryRings(exp, point)
}

/** Alguma casa do bloco nas linhas `[r0, r1]` e colunas `[de, ate)`, contadas dentro dele. */
function temNoPedaco(bloco: Uint8Array, r0: number, r1: number, de: number, ate: number): boolean {
  for (let r = r0; r <= r1; r += 1) {
    for (let b = de >> 3; b <= (ate - 1) >> 3; b += 1) if ((bloco[r * BYTES_DA_LINHA + b] & bitsNoTrecho(b, de, ate)) !== 0) return true
  }
  return false
}

/**
 * A caixa (borda incluída) pode ter algum ponto já visto? `false` é certeza: `isPointExplored` é falso em toda ela.
 * `true` é "pergunte ponto a ponto" (célula marcada na caixa, ou a caixa de algum contorno lembrado encosta nela).
 */
export function talvezExploradoNaCaixa(exp: Exploration, minX: number, minY: number, maxX: number, maxY: number): boolean {
  if (!(minX <= maxX && minY <= maxY)) return true
  if (exp.rings.some((r) => !(r.maxX < minX || r.minX > maxX || r.maxY < minY || r.minY > maxY))) return true
  const col0 = Math.max(0, Math.floor(minX / exp.cell))
  const col1 = Math.min(exp.cols - 1, Math.floor(maxX / exp.cell))
  const row0 = Math.max(0, Math.floor(minY / exp.cell))
  const row1 = Math.min(exp.rows - 1, Math.floor(maxY / exp.cell))
  if (col0 > col1 || row0 > row1) return false
  const noBloco = (bx: number, by: number, bloco: Uint8Array): boolean => {
    const [x0, y0] = [bx * LADO_DO_BLOCO, by * LADO_DO_BLOCO]
    return temNoPedaco(bloco, Math.max(0, row0 - y0), Math.min(LADO_DO_BLOCO - 1, row1 - y0), Math.max(0, col0 - x0), Math.min(LADO_DO_BLOCO, col1 + 1 - x0))
  }
  const [bx0, bx1, by0, by1] = [col0 >> 6, col1 >> 6, row0 >> 6, row1 >> 6]
  if ((bx1 - bx0 + 1) * (by1 - by0 + 1) > exp.blocos.size) {
    for (const [chave, bloco] of exp.blocos) {
      const [bx, by] = [colunaDoBloco(chave), linhaDoBloco(chave)]
      if (bx >= bx0 && bx <= bx1 && by >= by0 && by <= by1 && noBloco(bx, by, bloco)) return true
    }
    return false
  }
  for (let by = by0; by <= by1; by += 1) {
    for (let bx = bx0; bx <= bx1; bx += 1) {
      const bloco = exp.blocos.get(chaveDoBloco(bx, by))
      if (bloco !== undefined && noBloco(bx, by, bloco)) return true
    }
  }
  return false
}

/** Mesma regra de amostragem da visão: basta um ponto amostrado explorado. */
export function isShapeExplored(exp: Exploration, points: readonly RegionPoint[]): boolean {
  return points.some((p) => isPointExplored(exp, p))
}

/**
 * Alguma célula EXPLORADA com o centro DENTRO do polígono `ring` e aceita por
 * `counts`. É o explorado "por dentro" de uma forma grande (o cais pintado, a
 * área fechada por paredes), onde as amostras do contorno não chegam.
 *
 * Varredura por linha de células: os cruzamentos do polígono com a linha do
 * centro dão os trechos de dentro (par-ímpar, como `pointInRing`), e só as
 * células desses trechos são lidas, nos blocos que existem. Para na primeira
 * que conta.
 */
export function exploredCellInside(exp: Exploration, ring: readonly RegionPoint[], counts: (p: RegionPoint) => boolean): boolean {
  if (ring.length < 3 || !ring.every((p) => Number.isFinite(p.x) && Number.isFinite(p.y))) return false
  const { cell, blocos } = exp
  let [minX, minY, maxX, maxY] = [Infinity, Infinity, -Infinity, -Infinity]
  for (const p of ring) {
    minX = Math.min(minX, p.x)
    maxX = Math.max(maxX, p.x)
    minY = Math.min(minY, p.y)
    maxY = Math.max(maxY, p.y)
  }
  const bx0 = Math.max(0, Math.floor(minX / cell)) >> 6
  const bx1 = Math.min(exp.cols - 1, Math.floor(maxX / cell)) >> 6
  const lastRow = Math.min(exp.rows - 1, Math.floor(maxY / cell))
  const crossings: number[] = []
  for (let row = Math.max(0, Math.floor(minY / cell)); row <= lastRow; row += 1) {
    const by = row >> 6
    let temBloco = false
    for (let bx = bx0; bx <= bx1 && !temBloco; bx += 1) temBloco = blocos.has(chaveDoBloco(bx, by))
    if (!temBloco) {
      // Nada visto nesta faixa de blocos: pula para a primeira linha da de baixo.
      row = (by + 1) * LADO_DO_BLOCO - 1
      continue
    }
    const y = (row + 0.5) * cell
    crossings.length = 0
    for (let i = 0, j = ring.length - 1; i < ring.length; j = i, i += 1) {
      const a = ring[j]
      const b = ring[i]
      if (a.y > y !== b.y > y) crossings.push(a.x + ((y - a.y) * (b.x - a.x)) / (b.y - a.y))
    }
    crossings.sort((m, n) => m - n)
    for (let k = 0; k + 1 < crossings.length; k += 2) {
      const lastCol = Math.min(exp.cols - 1, Math.floor(crossings[k + 1] / cell - 0.5))
      for (let col = Math.max(0, Math.ceil(crossings[k] / cell - 0.5)); col <= lastCol; col += 1) {
        if (!blocos.has(chaveDoBloco(col >> 6, by))) col |= LADO_DO_BLOCO - 1
        else if (isCellSet(exp, col, row) && counts({ x: (col + 0.5) * cell, y })) return true
      }
    }
  }
  return false
}

/** Os trechos acesos de cada byte possível: `[de, ate, de, ate...]`, em casas. */
const TRECHOS_DO_BYTE: readonly (readonly number[])[] = Array.from({ length: 256 }, (_, byte) => {
  const trechos: number[] = []
  for (let bit = 0; bit < 8; bit += 1) {
    if ((byte & (1 << bit)) === 0) continue
    if (trechos[trechos.length - 1] === bit) trechos[trechos.length - 1] = bit + 1
    else trechos.push(bit, bit + 1)
  }
  return trechos
})

/** Os blocos que existem, por linha de blocos, na ordem do mapa. */
function faixasDeBlocos(casas: Casas): { by: number; blocos: { bx: number; bloco: Uint8Array }[] }[] {
  const faixas: { by: number; blocos: { bx: number; bloco: Uint8Array }[] }[] = []
  for (const chave of chavesEmOrdem(casas)) {
    const bloco = casas.get(chave)
    if (bloco === undefined) continue
    const by = linhaDoBloco(chave)
    const ultima = faixas[faixas.length - 1]
    const item = { bx: colunaDoBloco(chave), bloco }
    if (ultima?.by === by) ultima.blocos.push(item)
    else faixas.push({ by, blocos: [item] })
  }
  return faixas
}

/**
 * Chama `visit` para cada trecho contínuo de células exploradas de uma linha.
 * `colEnd` é exclusivo: o retângulo do trecho é
 * `x = colStart * cell`, `largura = (colEnd - colStart) * cell`.
 * Linhas de cima para baixo, e o trecho que atravessa blocos sai inteiro.
 */
export function forEachExploredRun(exp: Pick<Exploration, 'blocos'>, visit: (row: number, colStart: number, colEnd: number) => void): void {
  for (const { by, blocos } of faixasDeBlocos(exp.blocos)) {
    for (let r = 0; r < LADO_DO_BLOCO; r += 1) {
      const row = by * LADO_DO_BLOCO + r
      let [start, end] = [-1, -1]
      for (const { bx, bloco } of blocos) {
        for (let b = 0; b < BYTES_DA_LINHA; b += 1) {
          const byte = bloco[r * BYTES_DA_LINHA + b]
          if (byte === 0) continue
          const base = bx * LADO_DO_BLOCO + b * 8
          const trechos = TRECHOS_DO_BYTE[byte]
          for (let k = 0; k < trechos.length; k += 2) {
            const de = base + trechos[k]
            if (de !== end) {
              if (start >= 0) visit(row, start, end)
              start = de
            }
            end = base + trechos[k + 1]
          }
        }
      }
      if (start >= 0) visit(row, start, end)
    }
  }
}

/**
 * As mesmas casas em menos retângulos: o trecho igual ao da linha de cima continua o retângulo dela. `rowEnd` e `colEnd`
 * exclusivos. Para quem desenha ou soma caixas: numa sala vista inteira é um retângulo em vez de um por linha.
 */
export function forEachExploredRect(exp: Pick<Exploration, 'blocos'>, visit: (rowStart: number, rowEnd: number, colStart: number, colEnd: number) => void): void {
  let abertos: { desde: number; de: number; ate: number }[] = []
  let desta: typeof abertos = []
  let linha = -1
  let proximo = 0
  const virarALinha = (): void => {
    for (; proximo < abertos.length; proximo += 1) visit(abertos[proximo].desde, linha, abertos[proximo].de, abertos[proximo].ate)
    abertos = desta
    desta = []
    proximo = 0
  }
  forEachExploredRun(exp, (row, de, ate) => {
    if (row !== linha) {
      if (linha >= 0) virarALinha()
      // Linha pulada: o que estava aberto acabou na anterior.
      if (row !== linha + 1) {
        linha += 1
        virarALinha()
      }
      linha = row
    }
    // Os dois lados estão na ordem das colunas: o de cima que ficou para trás não continua.
    while (proximo < abertos.length && abertos[proximo].de < de) {
      visit(abertos[proximo].desde, row, abertos[proximo].de, abertos[proximo].ate)
      proximo += 1
    }
    const acima = abertos[proximo]
    if (acima !== undefined && acima.de === de) {
      proximo += 1
      if (acima.ate === ate) {
        desta.push(acima)
        return
      }
      visit(acima.desde, row, acima.de, acima.ate)
    }
    desta.push({ desde: row, de, ate })
  })
  if (linha < 0) return
  virarALinha()
  linha += 1
  virarALinha()
}

/** Quantidade de células exploradas (para `data-explored-cells` e testes). */
export function countExploredCells(exp: Pick<Exploration, 'blocos'>): number {
  let total = 0
  forEachExploredRun(exp, (_row, colStart, colEnd) => {
    total += colEnd - colStart
  })
  return total
}
