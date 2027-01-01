/**
 * ONDE HÁ RELEVO: os blocos de 32 x 32 células em que alguma lista da malha não é zero. Quase todo mapa grande é plano, e as contas que
 * liam célula por célula (a face, a linha da beira, a cena do pintor, o que mudou) passam só pelos blocos vivos. A ordem é a de sempre,
 * fileira por fileira: em empate vale quem vem antes, e o resultado sai igual ao de ler o mapa todo. Pura.
 */
import { CELULAS, type MedidaDaMalha } from '../caverna/malha'
import type { Caixa } from '../cidade/contas'

/** Lado do bloco, em células. */
export const LADO_VIVO = 32

export interface BlocosVivos extends MedidaDaMalha {
  readonly colunas: number
  readonly linhas: number
  /** Um por bloco: 1 = há relevo nele. */
  readonly vivo: Uint8Array
}

type Lista = Uint8Array | Int8Array | Int16Array | Uint16Array

function semNenhum({ L, A }: MedidaDaMalha): BlocosVivos {
  const [colunas, linhas] = [Math.ceil(L / LADO_VIVO), Math.ceil(A / LADO_VIVO)]
  return { L, A, colunas, linhas, vivo: new Uint8Array(colunas * linhas) }
}

export function todosVivos(medida: MedidaDaMalha): BlocosVivos {
  const v = semNenhum(medida)
  v.vivo.fill(1)
  return v
}

/** Os blocos em que alguma destas listas (uma por célula da malha) tem algum valor. */
export const blocosVivos = (medida: MedidaDaMalha, ...listas: readonly Lista[]): BlocosVivos => vivosEm(null, medida, ...listas)

/** O mesmo, lendo só os blocos de `onde`: quem chama sabe que fora deles as listas são zero. */
export function vivosEm(onde: BlocosVivos | null, medida: MedidaDaMalha, ...listas: readonly Lista[]): BlocosVivos {
  const v = semNenhum(medida)
  const { L, A, colunas, vivo } = v
  for (const lista of listas) {
    const porPalavra = 8 / lista.BYTES_PER_ELEMENT
    // De oito em oito bytes quando a fileira cai certa na palavra; num mapa de largura torta, um por um. Lida como número de verdade, a
    // palavra só é zero com os oito zerados: a que daria -0 pede um byte 128 no fim, e nenhuma destas listas chega a ele.
    const emPalavras = L % 8 === 0 && (L * A) % 8 === 0 && lista.byteOffset % 8 === 0
    const valores = emPalavras ? new Float64Array(lista.buffer, lista.byteOffset, (L * A) / porPalavra) : lista
    const n = emPalavras ? porPalavra : 1
    for (let j = 0; j < A; j += 1) {
      const linha = (j >> 5) * colunas
      for (let c = 0; c < colunas; c += 1) {
        if (vivo[linha + c] === 1 || onde?.vivo[linha + c] === 0) continue
        const fim = (j * L + Math.min(L, (c + 1) * LADO_VIVO)) / n
        let q = (j * L + c * LADO_VIVO) / n
        while (q < fim && valores[q] === 0) q += 1
        if (q < fim) vivo[linha + c] = 1
      }
    }
  }
  return v
}

/** Os blocos em que alguma célula responde sim. `doBloco`: o que já se sabe do bloco inteiro; `null` = pergunte às células. */
export function blocosEm(medida: MedidaDaMalha, vale: (q: number) => boolean, doBloco: (b: number) => boolean | null): BlocosVivos {
  const v = semNenhum(medida)
  const { L, A, colunas, vivo } = v
  for (let b = 0; b < vivo.length; b += 1) {
    const [i0, j0] = [(b % colunas) * LADO_VIVO, Math.floor(b / colunas) * LADO_VIVO]
    const alguma = (): boolean => {
      for (let j = j0; j < Math.min(A, j0 + LADO_VIVO); j += 1) for (let q = j * L + i0; q < j * L + Math.min(L, i0 + LADO_VIVO); q += 1) if (vale(q)) return true
      return false
    }
    if (doBloco(b) ?? alguma()) vivo[b] = 1
  }
  return v
}

/** Marca os blocos que a caixa (em quadrados) toca. */
export function acender({ colunas, linhas, vivo }: BlocosVivos, [x0, y0, x1, y1]: Caixa): void {
  const bloco = (v: number, n: number): number => Math.max(0, Math.min(n - 1, Math.floor((v * CELULAS) / LADO_VIVO)))
  for (let l = bloco(y0, linhas); l <= bloco(y1, linhas); l += 1) for (let c = bloco(x0, colunas); c <= bloco(x1, colunas); c += 1) vivo[l * colunas + c] = 1
}

/** Os vivos e os oito encostados em cada um: o que uma célula muda não passa de um bloco. */
export function comOsVizinhos(v: BlocosVivos): BlocosVivos {
  const { colunas, linhas, vivo } = v
  const perto = new Uint8Array(vivo.length)
  for (let l = 0; l < linhas; l += 1) {
    for (let c = 0; c < colunas; c += 1) {
      if (vivo[l * colunas + c] === 0) continue
      for (let b = Math.max(0, l - 1); b <= Math.min(linhas - 1, l + 1); b += 1) for (let a = Math.max(0, c - 1); a <= Math.min(colunas - 1, c + 1); a += 1) perto[b * colunas + a] = 1
    }
  }
  return { ...v, vivo: perto }
}

/** Os blocos vivos em algum dos dois. */
export const juntos = (a: BlocosVivos, b: BlocosVivos): BlocosVivos => ({ ...a, vivo: a.vivo.map((v, k) => v | b.vivo[k]) })

export const nosDois = (a: BlocosVivos, b: BlocosVivos): BlocosVivos => ({ ...a, vivo: a.vivo.map((v, k) => v & b.vivo[k]) })

/** Chama `f(de, ate)` em cada pedaço seguido de fileira que está em bloco vivo, na ordem da malha. `ate` já fica de fora. */
export function cadaPedaco({ L, A, colunas, vivo }: BlocosVivos, f: (de: number, ate: number) => void): void {
  for (let j = 0; j < A; j += 1) {
    const linha = (j >> 5) * colunas
    for (let c = 0; c < colunas; c += 1) {
      if (vivo[linha + c] === 0) continue
      const comeco = c
      while (c + 1 < colunas && vivo[linha + c + 1] === 1) c += 1
      f(j * L + comeco * LADO_VIVO, j * L + Math.min(L, (c + 1) * LADO_VIVO))
    }
  }
}

/** Uma cópia da lista em que só os blocos vivos são lidos: no resto ela já era zero. */
export function copiaDosVivos<T extends Uint8Array | Int8Array | Int16Array | Int32Array | Float32Array>(lista: T, nova: T, vivos: BlocosVivos): T {
  cadaPedaco(vivos, (de, ate) => nova.set(lista.subarray(de, ate), de))
  return nova
}
