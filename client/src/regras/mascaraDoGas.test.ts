/**
 * A MÁSCARA DO GÁS PINTADO (`regras/mascaraDoGas.ts`): a mesma do protótipo da
 * "Névoa tóxica densa" (`docs/design/mecanicas/gas-fumaca/`). Em 19/12/2026 a
 * máscara daqui foi comparada byte a byte com o `mascaraDaCor` do protótipo
 * (a mancha em L, o furo de 1 casa e o furo de 3x3): 0 bytes diferentes. Os
 * números abaixo são os que os dois dão.
 */
import { describe, expect, it } from 'vitest'
import type { GasDaCena } from '../types/mapa/gas'
import { gravarBits } from './gas'
import { casaPintadaNaMascara, mascaraDoGas, mascaraDosBits, type MascaraDoGas } from './mascaraDoGas'

const COLUNAS = 40
const LINHAS = 24

function bitsDe(casas: ReadonlyArray<readonly [number, number]>): Uint8Array {
  const bits = new Uint8Array(Math.ceil((COLUNAS * LINHAS) / 8))
  for (const [x, y] of casas) {
    const i = y * COLUNAS + x
    bits[i >> 3] = (bits[i >> 3] ?? 0) | (1 << (i & 7))
  }
  return bits
}

/** As casas de um quadrado de `lado` a partir de (10, 8), menos as que `tira` recusa. */
function quadrado(lado: number, tira: (x: number, y: number) => boolean): Array<[number, number]> {
  const casas: Array<[number, number]> = []
  for (let y = 0; y < lado; y += 1) for (let x = 0; x < lado; x += 1) if (!tira(x, y)) casas.push([x + 10, y + 8])
  return casas
}

/** O texel RGBA da casa (coluna e linha da grade). */
function texel(m: MascaraDoGas, coluna: number, linha: number): number[] {
  const i = ((linha - m.linha) * m.largura + (coluna - m.coluna)) * 4
  return Array.from(m.bytes.slice(i, i + 4))
}

function mascara(casas: ReadonlyArray<readonly [number, number]>): MascaraDoGas {
  const m = mascaraDosBits(bitsDe(casas), COLUNAS, LINHAS)
  if (m === null) throw new Error('a máscara não nasceu')
  return m
}

/**
 * O teto do vazamento no meio da casa, como o shader de fumaça o calcula (passo
 * 4 do PIXEL_DA_FUMACA em `pixi/gasDoPerigo.ts`), com o vazamento da Névoa
 * tóxica densa (0,6 casa, `AJUSTE_DO_GAS.fumaca.vazamento`).
 */
function tetoNoMeio(alfa: number): number {
  const vazamento = 0.6
  const fora = Math.max((alfa / 255) * 3 - 0.5, 0)
  const t = Math.min(1, Math.max(0, (fora - vazamento * 0.6) / (vazamento - vazamento * 0.6)))
  return 1 - t * t * (3 - 2 * t)
}

describe('a máscara do gás pintado', () => {
  it('a mesma entrada dá a mesma máscara, e a mancha em L tem miolo e distância de fora certos nos cantos', () => {
    // O L: 9x9 casas sem o quadrado de 5x5 de cima à direita.
    const L = quadrado(9, (x, y) => x >= 4 && y <= 4)
    const m = mascara(L)
    expect(mascara(L).bytes).toEqual(m.bytes)
    // A caixa: as casas do gás mais 3 de folga de cada lado.
    expect([m.coluna, m.linha, m.largura, m.altura]).toEqual([7, 5, 15, 15])
    // O canto de fora do L é pintado e está na beira: miolo quase zero, distância 0.
    expect(texel(m, 10, 8)).toEqual([255, 157, 6, 0])
    // Logo fora do canto, na diagonal: raiz de 2 casas (de 3), 120.
    expect(texel(m, 9, 7)[3]).toBe(120)
    // O canto de dentro do L, do lado de fora: 1 casa (85); 2 casas (170); 3 ou mais satura (255).
    expect([texel(m, 14, 12)[3], texel(m, 15, 11)[3], texel(m, 16, 10)[3]]).toEqual([85, 170, 255])
    // O miolo cresce para dentro: a junção do L, a 2 casas da beira, é a mais densa.
    expect([texel(m, 11, 14)[2], texel(m, 12, 14)[2]]).toEqual([114, 168])
    // A ponta do braço é beira de novo, igual ao canto.
    expect(texel(m, 18, 16)).toEqual([255, 157, 6, 0])
    // Pelo gás da cena (base64 por andar) sai a mesma máscara; a casa pintada se lê no R.
    const verde = { id: 'g', cor: '#6fa452', casas: [{ bits: gravarBits(bitsDe(L)) }] }
    const gas: GasDaCena = { casa: 50, colunas: COLUNAS, linhas: LINHAS, gases: [verde] }
    expect(mascaraDoGas(gas, verde, 0)?.bytes).toEqual(m.bytes)
    expect(mascaraDoGas(gas, verde, 1)).toBeNull()
    expect([casaPintadaNaMascara(m, 10, 8), casaPintadaNaMascara(m, 16, 10), casaPintadaNaMascara(m, -50, 3)]).toEqual([true, false, false])
  })

  it('o furo de 1 casa fica mais ralo no meio (38% do corpo) e o furo de 3x3 abre a casa do meio', () => {
    // O furo de 1 casa no meio de um 5x5: o borrão quase o fecha e a distância de fora é 1 casa.
    const furo1 = mascara(quadrado(5, (x, y) => x === 2 && y === 2))
    expect(texel(furo1, 12, 10)).toEqual([0, 172, 9, 85])
    // O teto do vazamento deixa 37,6% do corpo no meio do furo (e 100% na beira dele): ralo, não aberto.
    expect(tetoNoMeio(texel(furo1, 12, 10)[3] ?? 0)).toBeCloseTo(0.376, 3)
    // O furo de 3x3 no meio de um 9x9: a casa do meio está a 2 casas do gás e fica aberta.
    const furo3 = mascara(quadrado(9, (x, y) => x >= 3 && x <= 5 && y >= 3 && y <= 5))
    expect(texel(furo3, 14, 12)).toEqual([0, 10, 0, 170])
    expect(tetoNoMeio(texel(furo3, 14, 12)[3] ?? 0)).toBe(0)
    // A beira do furo de 3x3 é como o furo de 1 casa: 1 casa de fora.
    expect(texel(furo3, 13, 12)[3]).toBe(85)
  })
})
