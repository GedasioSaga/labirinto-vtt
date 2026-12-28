/**
 * ESTANTE MODERNA vista de cima (lote M4 da Cidade viva, 28/12/2026): a estante larga de nichos, de madeira clara e ferro preto. O
 * tampo recua um pouco, e na beira da frente aparece a fila de cima do que está guardado, como na `estanteDeLivros`.
 *
 * Na 3/4 a frente mostra os nichos: três colunas por quatro prateleiras. Material: `madeira`. As outras três moram em
 * `versoes/estanteModernaVersoes.ts`.
 */
import type { Rgb } from '../../ruido'
import { lombada, naPegada } from './apoioDaCasaEDoHospital'
import { entre, naRepeticao, sorteado, tinta, type Obra } from './apoioDaLoja'
import { caixa } from './formas'
import type { MaterialDaPeca } from './motor'

export const ALTO_DA_ESTANTE = 76
/** Quanto o tampo recua, e o alto de cada nicho. */
export const RECUO = 7
export const NICHO = 19
const FERRO: Rgb = [0x4e, 0x50, 0x52]
const FUNDO: Rgb = [0x74, 0x66, 0x54]

/** O que há no nicho (`coluna`, `linha`) no ponto `x` (a partir do meio dele) e `z` (do pé dele). `null` = o fundo. */
export type Guardado = (coluna: number, linha: number, x: number, z: number) => Rgb | null

/** Livros em quase todos, e no resto uma caixa de pano, um vaso ou um porta-retrato. */
export const deLivros: Guardado = (coluna, linha, x, z) => {
  const qual = Math.floor(sorteado(coluna * 5 + linha * 11) * 5)
  if (qual === 1) return Math.abs(x) < 11 && z < 12.6 ? (Math.abs(x) < 2.4 && entre(z, 8, 9.8) ? [0x7c, 0x70, 0x60] : [0xb4, 0xa8, 0x92]) : null
  if (qual === 2 && x > 2) return Math.abs(x - 9) < 4.4 - Math.abs(z - 5) * 0.34 && z < 11 ? [0x7e, 0x9c, 0x98] : null
  if (qual === 3 && x < -3) return Math.abs(x + 9.6) < 5.4 && z < 11.6 ? (Math.abs(x + 9.6) < 4 && entre(z, 1.6, 10) ? [0xa8, 0xb8, 0xb8] : [0x6a, 0x5a, 0x4a]) : null
  return lombada(x + coluna * 40, linha * 3 + coluna, z, 14.6)
}

/** A estante com o que `guarda` põe nos nichos. `meia` = a meia largura; o meio dela fica em `o`. */
export function porEstante(o: Obra, a: number, b: number, madeira: MaterialDaPeca, guarda: Guardado, alto = 14.6): void {
  const larg = (2 * a - 2) / 3
  const nicho = (x: number, z: number, s: Float32Array): void => {
    const deCasa = x + a - 1
    const coluna = Math.min(2, Math.max(0, Math.floor(deCasa / larg)))
    const noNicho = deCasa - coluna * larg
    const noAlto = naRepeticao(z, NICHO)
    if (noNicho < 1.3 || noNicho > larg - 1.3) { tinta(s, FERRO); return }
    if (noAlto < 2) return
    const cor = guarda(coluna, Math.floor(z / NICHO), noNicho - larg / 2, noAlto - 2)
    tinta(s, cor ?? FUNDO)
    if (cor === null && noAlto > NICHO - 4) s[3] -= 0.16
  }
  const daFila = ALTO_DA_ESTANTE - NICHO
  o.sombra(caixa(-a + 0.6, -b + 0.6, a - 0.6, b - 0.6, 1), ALTO_DA_ESTANTE)
  o.bloco(caixa(-a + 0.6, -b + 0.6, a - 0.6, b - 0.6, 0.8), 0, daFila, madeira, 1, { pincel: (x, _y, s, z, topo) => { if (!topo) nicho(x, z, s) } })
  o.bloco(caixa(-a + 0.6, -b + 0.6, a - 0.6, b - RECUO, 0.8), daFila, ALTO_DA_ESTANTE, madeira, 3, { camada: 2, contorno: 0.38, tabua: 0, pincel: (x, _y, s, z, topo) => { if (!topo) nicho(x, z, s) } })
  // A fila de cima, em volume, na frente do tampo: é o que se vê do alto.
  o.bloco(caixa(-a + 1.6, b - RECUO, a - 1.6, b - 1.6, 0.6), daFila, daFila + 2 + alto * 0.72, madeira, 5, { camada: 3, contorno: 0.24, pincel: (x, _y, s, z) => nicho(x, Math.min(z, daFila + 2 + alto * 0.44), s) })
}

export const montarEstanteModerna = naPegada(2, 0.4, (o, a, b, c) => porEstante(o, a, b, c.m.madeira, deLivros))
