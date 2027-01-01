/**
 * O FIO DE ANTES DOS BLOCOS (até 01/01/2027): um bitset do mapa inteiro em base64, com a casa engrossada até caber no teto. As mesas
 * gravadas e o mestre de versão antiga ainda o mandam, e a página que não avisou que lê blocos (`view.patches`) só lê este.
 */
import { base64ToBytes, bytesToBase64 } from './base64'
import { bitsNoTrecho, casasPintadas } from './casas'
import { BYTES_DA_LINHA, LADO_DO_BLOCO, MAX_EXPLORED_CELLS, type Casas, type ExploredAntigo, type ExploredEmBlocos, type ExploredWire } from './formaDaMemoria'
import { forEachExploredRun } from './perguntar'
import { blocoDoTexto } from './textoDoBloco'

const bytesDoBitset = (cols: number, rows: number): number => Math.ceil((cols * rows) / 8)

/** O bitset lido para blocos da MESMA grade: índice `row * cols + col`, do bit menos significativo. `null` = torto. */
export function casasDoFioAntigo(bits: unknown, cols: number, rows: number): Casas | null {
  if (typeof bits !== 'string' || cols * rows > MAX_EXPLORED_CELLS) return null
  const quantos = bytesDoBitset(cols, rows)
  if (bits.length !== Math.ceil(quantos / 3) * 4) return null
  const bytes = base64ToBytes(bits, quantos)
  if (bytes === null || bytes.length !== quantos) return null
  return casasPintadas((acender) => {
    for (let row = 0; row < rows; row += 1) {
      const [comeco, fim] = [row * cols, (row + 1) * cols]
      let aceso = -1
      for (let i = comeco; i < fim; ) {
        // Quase todo o mapa é preto: oito casas de uma vez.
        if (aceso < 0 && (i & 7) === 0 && bytes[i >> 3] === 0) {
          i += 8
          continue
        }
        const acesa = (bytes[i >> 3] & (1 << (i & 7))) !== 0
        if (acesa && aceso < 0) aceso = i
        if (!acesa && aceso >= 0) {
          acender(row, aceso - comeco, i - comeco)
          aceso = -1
        }
        i += 1
      }
      if (aceso >= 0) acender(row, aceso - comeco, cols)
    }
  })
}

/** Quantas casas de agora cabem no lado da casa do fio antigo nesta grade: ela dobrava até o mapa inteiro caber no teto. */
export function vezesDaCasaAntiga({ cols, rows }: { readonly cols: number; readonly rows: number }): number {
  let vezes = 1
  while (Math.ceil(cols / vezes) * Math.ceil(rows / vezes) > MAX_EXPLORED_CELLS) vezes *= 2
  return vezes
}

function acenderNoBitset(bits: Uint8Array, de: number, ate: number): void {
  for (let i = de; i < ate; ) {
    if ((i & 7) === 0 && ate - i >= 8) {
      bits[i >> 3] = 0xff
      i += 8
      continue
    }
    bits[i >> 3] |= 1 << (i & 7)
    i += 1
  }
}

function todasNoPedaco(bloco: Uint8Array, r0: number, r1: number, de: number, ate: number): boolean {
  for (let r = r0; r < r1; r += 1) {
    for (let b = de >> 3; b <= (ate - 1) >> 3; b += 1) {
      const pede = bitsNoTrecho(b, de, ate)
      if ((bloco[r * BYTES_DA_LINHA + b] & pede) !== pede) return false
    }
  }
  return true
}

/** A casa grossa só acende quando TODAS as finas dela (as que o mapa tem) estavam acesas: nada que ela não viu aparece. */
function engrossar(bits: Uint8Array, [bx, by]: readonly [number, number], bloco: Uint8Array, vezes: number, { cols, rows }: ExploredEmBlocos): void {
  const [colunas, linhas] = [Math.min(LADO_DO_BLOCO, cols - bx * LADO_DO_BLOCO), Math.min(LADO_DO_BLOCO, rows - by * LADO_DO_BLOCO)]
  const larguraAntiga = Math.ceil(cols / vezes)
  for (let r = 0; r < linhas; r += vezes) {
    for (let c = 0; c < colunas; c += vezes) {
      if (!todasNoPedaco(bloco, r, Math.min(linhas, r + vezes), c, Math.min(colunas, c + vezes))) continue
      const i = ((by * LADO_DO_BLOCO + r) / vezes) * larguraAntiga + (bx * LADO_DO_BLOCO + c) / vezes
      bits[i >> 3] |= 1 << (i & 7)
    }
  }
}

const antigos = new WeakMap<ExploredEmBlocos, ExploredAntigo>()

/** O mesmo explorado no formato de antes, com a mesma casa que a versão antiga daria a este mapa. O que já é antigo volta como veio. */
export function noFormatoAntigo(wire: ExploredWire): ExploredAntigo {
  if ('bits' in wire) return wire
  const pronto = antigos.get(wire)
  if (pronto !== undefined) return pronto
  const { blocos, cell, cols, rows, ...contornos } = wire
  const vezes = vezesDaCasaAntiga(wire)
  const [colunas, linhas] = [Math.ceil(cols / vezes), Math.ceil(rows / vezes)]
  const bits = new Uint8Array(bytesDoBitset(colunas, linhas))
  for (const [bx, by, texto] of blocos) {
    const bloco = blocoDoTexto(texto)
    if (bloco === null) continue
    if (vezes > 1) engrossar(bits, [bx, by], bloco, vezes, wire)
    else forEachExploredRun({ blocos: new Map([[0, bloco]]) }, (r, de, ate) => {
      const comeco = (by * LADO_DO_BLOCO + r) * cols + bx * LADO_DO_BLOCO
      acenderNoBitset(bits, comeco + de, comeco + ate)
    })
  }
  const antigo: ExploredAntigo = { cell: cell * vezes, cols: colunas, rows: linhas, bits: bytesToBase64(bits), ...contornos }
  antigos.set(wire, antigo)
  return antigo
}
