/**
 * AS CÉLULAS DO RELEVO em texto: a pincelada e o patamar (que células, em corridas) e o bloco do que a jogadora já viu (o que há
 * em cada uma). Meio quadrado cada. Pura.
 */
import type { BlocoDoRelevo, ManchaDeCelulas } from '../../types/mapa/relevo'
import { LADO_DO_BLOCO, lugarDoBloco } from '../caverna/malha'
import { gravarBits } from '../gas'

/** Um lugar do mapa em células: a coluna e a linha, num número só. Cabe mapa de 8192 quadrados. */
export const LINHA = 16_384
export const celula = (i: number, j: number): number => j * LINHA + i
export const colunaDe = (q: number): number => q % LINHA
export const linhaDe = (q: number): number => Math.floor(q / LINHA)

/** Número de 7 em 7 bits, com o bit de cima dizendo "tem mais". */
function porNumero(bytes: number[], n: number): void {
  let v = n
  while (v > 127) {
    bytes.push((v & 127) | 128)
    v >>>= 7
  }
  bytes.push(v)
}

/** As células (de `celula`) viram corridas alternadas de fora e dentro. */
export function gravarMancha(celulas: Iterable<number>): ManchaDeCelulas | null {
  const ordem = [...new Set(celulas)].sort((a, b) => a - b)
  if (ordem.length === 0) return null
  let [i0, i1] = [Infinity, -Infinity]
  for (const q of ordem) {
    i0 = Math.min(i0, colunaDe(q))
    i1 = Math.max(i1, colunaDe(q))
  }
  const j0 = linhaDe(ordem[0])
  const w = i1 - i0 + 1
  const bytes: number[] = []
  let feito = 0
  for (let k = 0; k < ordem.length; ) {
    const comeco = (linhaDe(ordem[k]) - j0) * w + colunaDe(ordem[k]) - i0
    let n = 1
    while (k + n < ordem.length && (linhaDe(ordem[k + n]) - j0) * w + colunaDe(ordem[k + n]) - i0 === comeco + n) n += 1
    porNumero(bytes, comeco - feito)
    porNumero(bytes, n)
    feito = comeco + n
    k += n
  }
  return { i: i0, j: j0, w, p: gravarBits(Uint8Array.from(bytes)) }
}

const lidas = new WeakMap<ManchaDeCelulas, readonly number[] | null>()
const TETO_DA_MANCHA = 4_000_000

/** `null` = o texto não dá uma mancha. A lista é compartilhada: só leitura. */
export function lerMancha(mancha: ManchaDeCelulas): readonly number[] | null {
  const pronta = lidas.get(mancha)
  if (pronta !== undefined) return pronta
  const celulas = decifrarMancha(mancha)
  lidas.set(mancha, celulas)
  return celulas
}

/** Esta célula está na mancha? A lista sai em ordem: procurar pela metade não pesa nem na pintura do mapa inteiro. */
export function temCelula(mancha: ManchaDeCelulas, c: number): boolean {
  const lista = lerMancha(mancha) ?? []
  let [de, ate] = [0, lista.length - 1]
  while (de <= ate) {
    const meio = (de + ate) >> 1
    if (lista[meio] === c) return true
    if (lista[meio] < c) de = meio + 1
    else ate = meio - 1
  }
  return false
}

function decifrarMancha({ i, j, w, p }: ManchaDeCelulas): number[] | null {
  let texto: string
  try {
    texto = atob(p)
  } catch {
    return null
  }
  const o: number[] = []
  let [onde, k, dentro] = [0, 0, false]
  while (k < texto.length) {
    let [n, casa] = [0, 0]
    for (;;) {
      if (k >= texto.length || casa > 28) return null
      const byte = texto.charCodeAt(k)
      k += 1
      n |= (byte & 127) << casa
      casa += 7
      if (byte < 128) break
    }
    if (n < 0 || onde + n > TETO_DA_MANCHA) return null
    if (dentro) for (let q = onde; q < onde + n; q += 1) o.push(celula(i + (q % w), j + Math.floor(q / w)))
    onde += n
    dentro = !dentro
  }
  return dentro || o.length === 0 ? null : o
}

// ---------------------------------------------------------------- o que ela já viu

/** O que há numa célula conhecida: a altura e o resto (`material & 7 | beira << 3 | face << 5 | passagem << 6 | sob a ponte << 7`). */
export interface CelulasVistas {
  /** Altura + 6, com `DA_AGUA` onde há rio ou lago do relevo e `DO_OITAVO_MATERIAL` onde o material não coube no resto; 0 = ela não conhece. */
  readonly alturas: Uint8Array
  readonly resto: Uint8Array
  /** O código de `plantasNaMalha.ts`. Ausente = todas seguem o andar. */
  readonly plantas?: Uint16Array
}

const NO_BLOCO = LADO_DO_BLOCO * LADO_DO_BLOCO
export const SOMA_DA_ALTURA = 6
/** A altura somada vai até 26 e cabe em 5 bits: o seguinte diz que ali há água. */
export const DA_AGUA = 32
/** O material tem 3 bits no resto, e a cinza é o oitavo: o quarto bit dela mora aqui. */
export const DO_OITAVO_MATERIAL = 64
export const semAAgua = (byte: number): number => byte & (DA_AGUA - 1)

const blocosLidos = new WeakMap<BlocoDoRelevo, CelulasVistas>()

/** Em corridas de três bytes: quantas células, e o código delas em dois. */
function gravarPlantas(plantas: Uint16Array): string {
  const bytes: number[] = []
  for (let q = 0; q < NO_BLOCO; ) {
    let n = 1
    while (n < 256 && q + n < NO_BLOCO && plantas[q + n] === plantas[q]) n += 1
    bytes.push(n - 1, plantas[q] & 255, plantas[q] >> 8)
    q += n
  }
  return gravarBits(Uint8Array.from(bytes))
}

/** `undefined` = o texto não dá um bloco: vale a régua do andar. */
function lerPlantas(p: string): Uint16Array | undefined {
  const plantas = new Uint16Array(NO_BLOCO)
  let q = 0
  try {
    const texto = atob(p)
    for (let k = 0; k + 2 < texto.length; k += 3) {
      const n = texto.charCodeAt(k) + 1
      if (q + n > NO_BLOCO) return undefined
      plantas.fill(texto.charCodeAt(k + 1) | (texto.charCodeAt(k + 2) << 8), q, q + n)
      q += n
    }
  } catch {
    return undefined
  }
  return q === NO_BLOCO ? plantas : undefined
}

export function gravarBlocoVisto(id: string, { alturas, resto, plantas }: CelulasVistas): BlocoDoRelevo {
  const bytes: number[] = []
  for (let q = 0; q < NO_BLOCO; ) {
    let n = 1
    while (n < 256 && q + n < NO_BLOCO && alturas[q + n] === alturas[q] && resto[q + n] === resto[q]) n += 1
    bytes.push(n - 1, alturas[q], resto[q])
    q += n
  }
  const proprias = plantas?.some((v) => v !== 0) === true ? plantas : undefined
  const bloco: BlocoDoRelevo = { id, p: gravarBits(Uint8Array.from(bytes)), ...(proprias === undefined ? {} : { v: gravarPlantas(proprias) }) }
  blocosLidos.set(bloco, { alturas, resto, ...(proprias === undefined ? {} : { plantas: proprias }) })
  return bloco
}

export function lerBlocoVisto(bloco: BlocoDoRelevo): CelulasVistas | null {
  const pronto = blocosLidos.get(bloco)
  if (pronto !== undefined) return pronto
  if (lugarDoBloco(bloco.id) === null) return null
  let texto: string
  try {
    texto = atob(bloco.p)
  } catch {
    return null
  }
  const lido = { alturas: new Uint8Array(NO_BLOCO), resto: new Uint8Array(NO_BLOCO) }
  let q = 0
  for (let k = 0; k + 2 < texto.length; k += 3) {
    const n = texto.charCodeAt(k) + 1
    if (q + n > NO_BLOCO) return null
    lido.alturas.fill(texto.charCodeAt(k + 1), q, q + n)
    lido.resto.fill(texto.charCodeAt(k + 2), q, q + n)
    q += n
  }
  if (q !== NO_BLOCO) return null
  const plantas = bloco.v === undefined ? undefined : lerPlantas(bloco.v)
  const inteiro: CelulasVistas = plantas === undefined ? lido : { ...lido, plantas }
  blocosLidos.set(bloco, inteiro)
  return inteiro
}
