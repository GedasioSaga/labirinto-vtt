/**
 * A memória do jogador no fio (`ExploredWire`): os blocos onde ela viu algo, em texto, e os contornos lembrados em base64. Lê os
 * dois formatos, o de blocos e o de antes (`fioAntigo.ts`); escreve só o de blocos.
 */
import { dentroDaGrade } from './casas'
import { contornosDoFio, contornosParaOFio } from './contornosNoFio'
import { casasDoFioAntigo } from './fioAntigo'
import { chaveDoBloco, chavesEmOrdem, colunaDoBloco, LADO_DO_BLOCO, linhaDoBloco, MAX_CASAS_NO_LADO, type BlocoNoFio, type Casas, type Exploration, type ExploredEmBlocos } from './formaDaMemoria'
import { blocoDoTexto, textoDoBloco } from './textoDoBloco'

export function blocosParaOFio(casas: Casas): BlocoNoFio[] {
  return chavesEmOrdem(casas).flatMap((chave): BlocoNoFio[] => {
    const bloco = casas.get(chave)
    return bloco === undefined ? [] : [[colunaDoBloco(chave), linhaDoBloco(chave), textoDoBloco(bloco)]]
  })
}

export function encodeExploration(exp: Exploration): ExploredEmBlocos {
  return { cell: exp.cell, cols: exp.cols, rows: exp.rows, blocos: blocosParaOFio(exp.blocos), ...contornosParaOFio(exp.rings) }
}

/** O mesmo explorado, comparado pelo que vai no fio: o texto do bloco que não mudou é o mesmo objeto, e sai de graça. */
export function mesmoFio(a: ExploredEmBlocos, b: ExploredEmBlocos): boolean {
  if (a === b) return true
  if (a.cell !== b.cell || a.cols !== b.cols || a.rows !== b.rows || a.rings !== b.rings || a.ringsFar !== b.ringsFar || a.blocos.length !== b.blocos.length) return false
  return a.blocos.every(([bx, by, casas], i) => bx === b.blocos[i][0] && by === b.blocos[i][1] && casas === b.blocos[i][2])
}

function isPositiveInteger(value: unknown): value is number {
  return typeof value === 'number' && Number.isInteger(value) && value > 0
}

/** O bloco que não mudou de uma tela para a outra é o mesmo objeto no fio: lido uma vez só. */
const lidos = new WeakMap<object, Uint8Array>()

function lerBloco(valor: unknown): { bx: number; by: number; bloco: Uint8Array } | null {
  if (!Array.isArray(valor) || valor.length !== 3) return null
  const [bx, by, texto]: readonly unknown[] = valor
  if (typeof bx !== 'number' || typeof by !== 'number' || typeof texto !== 'string' || !Number.isInteger(bx) || !Number.isInteger(by) || bx < 0 || by < 0) return null
  const bloco = lidos.get(valor) ?? blocoDoTexto(texto)
  if (bloco === null) return null
  lidos.set(valor, bloco)
  return { bx, by, bloco }
}

/** Blocos fora da grade, repetidos, fora de ordem ou vazios: o fio está torto. */
function casasDosBlocos(valor: unknown, cols: number, rows: number): Casas | null {
  if (!Array.isArray(valor) || Math.max(cols, rows) > MAX_CASAS_NO_LADO) return null
  const casas = new Map<number, Uint8Array>()
  let ultima = -1
  for (const bruto of valor) {
    const lido = lerBloco(bruto)
    if (lido === null || lido.bx * LADO_DO_BLOCO >= cols) return null
    const chave = chaveDoBloco(lido.bx, lido.by)
    const bloco = dentroDaGrade(lido.bloco, lido.bx, lido.by, { cols, rows })
    if (bloco === null || chave <= ultima) return null
    casas.set(chave, bloco)
    ultima = chave
  }
  return casas
}

/** Vem pela rede: qualquer campo fora do formato devolve `null`, nunca lança. */
export function decodeExploration(wire: unknown): Exploration | null {
  if (typeof wire !== 'object' || wire === null || Array.isArray(wire)) return null
  const { cell, cols, rows, bits, blocos, rings, ringsFar } = wire as Record<string, unknown> // objeto não nulo e não lista, conferido acima; cada campo é checado abaixo
  if (typeof cell !== 'number' || !Number.isFinite(cell) || cell <= 0) return null
  if (!isPositiveInteger(cols) || !isPositiveInteger(rows)) return null
  const casas = blocos === undefined ? casasDoFioAntigo(bits, cols, rows) : casasDosBlocos(blocos, cols, rows)
  if (casas === null) return null
  const memory = contornosDoFio(rings, ringsFar)
  return memory === null ? null : { cell, cols, rows, blocos: casas, rings: memory.rings, ringVertices: memory.vertices }
}
