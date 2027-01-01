/**
 * UM BLOCO EM TEXTO, para o fio e para a mesa gravada. Linha por linha: quantos trechos acesos ela tem e, de cada um, a primeira e a
 * última casa; a linha igual à de cima só se conta. Uma sala vista inteira dá uma dezena de letras, e a borda de uma visão redonda,
 * umas duzentas. O bloco muito picotado vai com os bytes crus, que têm tamanho fixo.
 */
import { BYTES_DA_LINHA, BYTES_DO_BLOCO, LADO_DO_BLOCO } from './formaDaMemoria'
import { forEachExploredRun } from './perguntar'

/** Uma letra por número de 0 a 63: cabe a coluna de uma casa. */
const LETRAS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_'
const NUMERO_DA_LETRA: ReadonlyMap<string, number> = new Map([...LETRAS].map((letra, n) => [letra, n]))
/** De 0 a 32, a letra conta os trechos da linha; daí em diante, quantas vezes a linha de cima se repete. */
const MAIS_TRECHOS = LADO_DO_BLOCO / 2
const MAIS_REPETIDAS = LETRAS.length - 1 - MAIS_TRECHOS
/** Começo do bloco com os bytes crus, em base64. */
const CRU = '!'
const LETRAS_DO_CRU = Math.ceil(BYTES_DO_BLOCO / 3) * 4
const PADRAO_DO_BASE64 = /^[A-Za-z0-9+/]+={0,2}$/

/** Os blocos não mudam no lugar: o texto de cada um é feito uma vez só. */
const textos = new WeakMap<Uint8Array, string>()

function escrever(bloco: Uint8Array): string {
  const linhas: string[] = Array.from({ length: LADO_DO_BLOCO }, () => '')
  forEachExploredRun({ blocos: new Map([[0, bloco]]) }, (row, de, ate) => {
    linhas[row] += LETRAS[de] + LETRAS[ate - 1]
  })
  let texto = ''
  let repetidas = 0
  let acima = ''
  const fecharRepetidas = (): void => {
    while (repetidas > 0) {
      const destaVez = Math.min(repetidas, MAIS_REPETIDAS)
      texto += LETRAS[MAIS_TRECHOS + destaVez]
      repetidas -= destaVez
    }
  }
  for (const linha of linhas) {
    if (linha === acima) {
      repetidas += 1
      continue
    }
    fecharRepetidas()
    texto += LETRAS[linha.length / 2] + linha
    acima = linha
  }
  fecharRepetidas()
  return texto.length <= LETRAS_DO_CRU ? texto : CRU + btoa(String.fromCharCode(...bloco))
}

export function textoDoBloco(bloco: Uint8Array): string {
  const pronto = textos.get(bloco)
  if (pronto !== undefined) return pronto
  const texto = escrever(bloco)
  textos.set(bloco, texto)
  return texto
}

function lerCru(texto: string): Uint8Array | null {
  const base64 = texto.slice(CRU.length)
  if (base64.length !== LETRAS_DO_CRU || !PADRAO_DO_BASE64.test(base64)) return null
  let binario: string
  try {
    binario = atob(base64)
  } catch {
    return null
  }
  if (binario.length !== BYTES_DO_BLOCO) return null
  return Uint8Array.from(binario, (letra) => letra.charCodeAt(0))
}

/** Vem pela rede: texto fora do formato devolve `null`, nunca lança. */
export function blocoDoTexto(texto: string): Uint8Array | null {
  if (texto.startsWith(CRU)) return lerCru(texto)
  if (texto.length > LETRAS_DO_CRU) return null
  const bloco = new Uint8Array(BYTES_DO_BLOCO)
  let row = 0
  let em = 0
  const proximo = (): number => NUMERO_DA_LETRA.get(texto[em++] ?? '') ?? -1
  while (em < texto.length) {
    const n = proximo()
    if (n < 0) return null
    if (n > MAIS_TRECHOS) {
      const fim = row + n - MAIS_TRECHOS
      if (fim > LADO_DO_BLOCO) return null
      for (; row < fim; row += 1) if (row > 0) bloco.copyWithin(row * BYTES_DA_LINHA, (row - 1) * BYTES_DA_LINHA, row * BYTES_DA_LINHA)
      continue
    }
    if (row >= LADO_DO_BLOCO) return null
    for (let k = 0; k < n; k += 1) {
      const [de, ultima] = [proximo(), proximo()]
      if (de < 0 || ultima < de) return null
      for (let col = de; col <= ultima; col += 1) bloco[row * BYTES_DA_LINHA + (col >> 3)] |= 1 << (col & 7)
    }
    row += 1
  }
  return row === LADO_DO_BLOCO ? bloco : null
}
