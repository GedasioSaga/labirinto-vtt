/**
 * A MESMA MEMÓRIA EM OUTRA GRADE: o mapa que mudou de tamanho, a mesa gravada com casas mais grossas (`naGradeDoMapa`) e o fio
 * antigo. Nada que ela viu se perde quando as casas ficam mais finas.
 */
import type { MapData } from '../../types/map'
import { abrirCaneta, createExploration, dentroDaGrade, isCellSet } from './casas'
import { apararNaBorda } from './contornos'
import { vezesDaCasaAntiga } from './fioAntigo'
import { chaveDoBloco, colunaDoBloco, LADO_DO_BLOCO, linhaDoBloco, type Exploration } from './formaDaMemoria'
import { forEachExploredRun } from './perguntar'

type Tamanho = Pick<MapData, 'width' | 'height' | 'grid'>

function todasAcesas(exp: Exploration, colStart: number, colEnd: number, rowStart: number, rowEnd: number): boolean {
  for (let row = rowStart; row <= rowEnd; row += 1) {
    for (let col = colStart; col <= colEnd; col += 1) if (!isCellSet(exp, col, row)) return false
  }
  return true
}

/** Casas `vezes` mais finas: cada casa antiga vira todas as de dentro dela. Conta de inteiros, para nenhuma linha sumir no arredondamento. */
function repartirCasas(de: Exploration, para: Exploration, vezes: number): void {
  const caneta = abrirCaneta(para)
  forEachExploredRun(de, (row, colStart, colEnd) => {
    const fim = Math.min(para.cols, colEnd * vezes)
    for (let r = row * vezes; r < Math.min(para.rows, (row + 1) * vezes); r += 1) if (colStart * vezes < fim) caneta.acender(r, colStart * vezes, fim)
  })
  caneta.fechar()
}

/** Grades sem encaixe: a casa nova só conta quando TODAS as antigas que ela cobre contavam. Só olha em volta do que ela viu. */
function recontarCasas(de: Exploration, para: Exploration): void {
  const caneta = abrirCaneta(para)
  const lado = LADO_DO_BLOCO * de.cell
  for (const chave of de.blocos.keys()) {
    const [x0, y0] = [colunaDoBloco(chave) * lado, linhaDoBloco(chave) * lado]
    const rowEnd = Math.min(para.rows, Math.ceil((y0 + lado) / para.cell))
    const colEnd = Math.min(para.cols, Math.ceil((x0 + lado) / para.cell))
    for (let row = Math.floor(y0 / para.cell); row < rowEnd; row += 1) {
      const y = row * para.cell
      const [r0, r1] = [Math.floor(y / de.cell), Math.ceil((y + para.cell) / de.cell) - 1]
      for (let col = Math.floor(x0 / para.cell); col < colEnd; col += 1) {
        const x = col * para.cell
        if (todasAcesas(de, Math.floor(x / de.cell), Math.ceil((x + para.cell) / de.cell) - 1, r0, r1)) caneta.acender(row, col, col + 1)
      }
    }
  }
  caneta.fechar()
}

/**
 * A mesma memória numa planta de outro tamanho (o mestre aumentou ou diminuiu
 * o mapa): cada coisa fica no MESMO ponto do mundo, porque o mapa cresce a
 * partir do canto (0, 0). O que é novo nasce preto; o que saiu do mapa é
 * esquecido (se ele crescer de novo, pode haver outra planta lá).
 *
 * Com a mesma casa, os blocos são os mesmos, cortados na borda. Contorno
 * lembrado que não cabe inteiro na planta nova sai; o que cabe fica.
 * Não mexe em `exp`: devolve uma memória nova.
 */
export function resizeExploration(exp: Exploration, map: Tamanho): Exploration {
  const next = createExploration(map)
  const vezes = exp.cell / next.cell
  if (vezes === 1) {
    const blocos = new Map<number, Uint8Array>()
    for (const [chave, bloco] of exp.blocos) {
      const [bx, by] = [colunaDoBloco(chave), linhaDoBloco(chave)]
      const cortado = dentroDaGrade(bloco, bx, by, next)
      if (cortado !== null) blocos.set(chaveDoBloco(bx, by), cortado)
    }
    next.blocos = blocos
  } else if (Number.isInteger(vezes)) {
    repartirCasas(exp, next, vezes)
  } else {
    recontarCasas(exp, next)
  }
  next.rings = exp.rings
  apararNaBorda(next)
  return next
}

/**
 * A memória gravada, na grade que o mapa dela tem hoje: como está, ou com as casas grossas de antes repartidas. `null` = não é deste
 * mapa neste tamanho (ele mudou, ou o arquivo está torto): leria casas erradas.
 */
export function naGradeDoMapa(exp: Exploration, map: Tamanho): Exploration | null {
  const hoje = createExploration(map)
  const mesma = (vezes: number): boolean => exp.cell === hoje.cell * vezes && exp.cols === Math.ceil(hoje.cols / vezes) && exp.rows === Math.ceil(hoje.rows / vezes)
  if (mesma(1)) return exp
  return mesma(vezesDaCasaAntiga(hoje)) ? resizeExploration(exp, map) : null
}
