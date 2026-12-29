/**
 * CAÇAMBA DE ENTULHO vista de cima (lote M10 da Cidade viva, 28/12/2026): a caixa de chapa mais estreita no fundo que na boca, com a
 * beira dobrada, as nervuras, os quatro ganchos do caminhão e as faixas que refletem nas quinas. Dentro, o entulho da reforma. Como
 * lê de longe: uma caixa grande de cor, cheia de cacos.
 *
 * Material: `pintura`, a chapa. Substitui a versão Caçamba da Lixeira de rua, que ainda abre em mapa salvo. A vazia e a coberta moram
 * em `versoes/cacambaDeEntulhoVersoes.ts`.
 */
import type { Rgb } from '../../ruido'
import { naPegada } from './apoioDaCasaEDoHospital'
import { ACO, entre, naRepeticao, tinta, type Obra } from './apoioDaLoja'
import { acaso, CIMENTO, corDoTijolo, MADEIRA_DE_OBRA, porMacio, porTijolo, veio } from './apoioDoLaboratorioEDaObra'
import { mancha } from './apoioDosCaixotes'
import { caixa, capsula, type Forma, type Ponto } from './formas'
import { ruido, type MaterialDaPeca } from './motor'
import { alturas } from './pilhaDeFatias'

export const ALTO_DA_CACAMBA = 52
/** A beira de dentro, a partir da de fora. */
const CHAPA = 4
const NERVURAS = 26

/** A caixa, sem nada dentro: as chapas inclinadas, as nervuras, a beira, os ganchos e o fundo escuro. */
export function porCacamba(o: Obra, a: number, b: number, pintura: MaterialDaPeca): void {
  const [mx, my] = [a - 2.4, b - 2.4]
  o.sombra(caixa(-mx + 8, -my + 3, mx - 8, my - 3, 2), ALTO_DA_CACAMBA * 0.7)
  for (const z of alturas(0.6, ALTO_DA_CACAMBA - 4, 1.4)) {
    const t = z / (ALTO_DA_CACAMBA - 4)
    const [dx, dy] = [(1 - t) * 11, (1 - t) * 3]
    const fora = caixa(-mx + 2 + dx, -my + 2 + dy, mx - 2 - dx, my - 2 - dy, 2)
    const oca: Forma = { b: fora.b, d: (x, y) => { const d = fora.d(x, y); return Math.max(d, -(d + 5)) } }
    o.chapa(oca, z, pintura, 2, {
      camada: 1, bisel: 0, contorno: 0.03,
      pincel: (x, y, s) => {
        s[3] -= 0.12
        const naNervura = naRepeticao(x + NERVURAS / 2, NERVURAS)
        if (y > 0 && naNervura < 4) s[3] += naNervura < 1.4 ? 0.14 : naNervura > 3 ? -0.16 : 0.05
        // A ferrugem come a tinta de baixo para cima; as quinas levam a faixa que reflete.
        if (ruido(x * 0.12, z * 0.2 + 3) > 0.62 + t * 0.1) tinta(s, [0x8e, 0x66, 0x52])
        if (y > 0 && Math.abs(x) > mx - 14 - dx && entre(z, 30, 37)) tinta(s, naRepeticao(x + z, 6) < 3 ? [0xdc, 0xd8, 0xca] : [0xb0, 0x62, 0x54])
      },
    })
  }
  const boca = caixa(-mx + CHAPA, -my + CHAPA, mx - CHAPA, my - CHAPA, 1.6)
  o.chapa(boca, ALTO_DA_CACAMBA - 4, [0x74, 0x6e, 0x68], 4, { camada: 2, bisel: 0, contorno: 0.3, pincel: (x, y, s) => { s[3] -= 0.1 + 0.16 * Math.max(0, 1 - Math.min(x + mx, y + my) / 16) + ruido(x * 0.2, y * 0.2) * 0.08 } })
  o.bloco(beiraDaBoca(mx, my), ALTO_DA_CACAMBA - 4, ALTO_DA_CACAMBA, pintura, 6, { camada: 5, bisel: 1.4, contorno: 0.44, pincel: (x, y, s) => { if (ruido(x * 0.3 + 7, y * 0.3) > 0.72) tinta(s, [0x8e, 0x66, 0x52]) } })
  for (const lado of [-1, 1]) for (const y of [-my * 0.62, my * 0.62]) o.bloco(capsula(lado * (mx - 0.4), y, lado * (mx + 2), y, 2.6), ALTO_DA_CACAMBA - 15, ALTO_DA_CACAMBA - 8, ACO, 8, { camada: 4, contorno: 0.42 })
}

/** A beira dobrada da boca: a caixa de fora menos a de dentro. */
function beiraDaBoca(mx: number, my: number): Forma {
  const [fora, dentro] = [caixa(-mx, -my, mx, my, 2.4), caixa(-mx + CHAPA, -my + CHAPA, mx - CHAPA, my - CHAPA, 1.6)]
  return { b: fora.b, d: (x, y) => Math.max(fora.d(x, y), -dentro.d(x, y)) }
}

const PEDACOS = 96
const REBOCO: Rgb = [0xc6, 0xbe, 0xb0]
const PO: Rgb = [0xae, 0xa4, 0x96]

/** Um pedaço de concreto, de cantos quebrados. */
export function porPedaco(o: Obra, r: number, z: number, alto: number, cor: Rgb, n: number, camada = 3): void {
  const forma = mancha(Array.from({ length: 6 }, (_, i): Ponto => [Math.cos(i * 1.05) * r * (0.72 + acaso(n * 3 + i * 5) * 0.5), Math.sin(i * 1.05) * r * (0.6 + acaso(n * 5 + i * 3) * 0.5)]))
  o.bloco(forma, z, z + alto, cor, n, { camada, bisel: 1.4, contorno: 0.36, pincel: (x, y, s) => { s[3] += ruido(x * 0.6 + n, y * 0.6) * 0.14 } })
}

/** O entulho até a boca, mais alto no meio: concreto, tijolo quebrado, reboco, ripas e um vergalhão torto. */
export function porEntulho(o: Obra, mx: number, my: number, base: number): void {
  const monte = caixa(-mx, -my, mx, my, 3)
  porMacio(o, monte, [base, base + 9], PO, 10, { encolhe: 26, curva: 1, camada: 3, pincel: (x, y, s) => { s[3] += ruido(x * 0.45, y * 0.45) * 0.2 + ruido(x * 0.12, y * 0.12) * 0.12 - 0.08 } })
  for (let i = 0; i < PEDACOS; i += 1) {
    const [x, y] = [(acaso(i * 3) * 2 - 1) * (mx - 6), (acaso(i * 5 + 9) * 2 - 1) * (my - 6)]
    const alto = base + 1 + 7 * (1 - Math.max(Math.abs(x) / mx, Math.abs(y) / my))
    const p = o.em(x, y, acaso(i * 9) * 6.3)
    const camada = 4
    if (i % 3 === 0) porTijolo(p, alto, 30 + i, camada)
    else porPedaco(p, i % 7 === 0 ? 8 : 3.6 + acaso(i * 11) * 3, alto, 2.6 + acaso(i * 13) * 2.4, i % 5 === 1 ? corDoTijolo(i) : i % 2 === 0 ? CIMENTO : REBOCO, 30 + i, camada)
  }
  for (const [i, [x, y, ang, meia]] of ([[-28, -8, 0.5, 26], [26, 12, -0.35, 22], [6, -20, 0.1, 18]] as const).entries()) {
    const desenho = veio(i)
    o.em(x, y, ang).bloco(caixa(-meia, -2.6, meia, 2.6, 0.4), base + 8 + i, base + 10 + i, MADEIRA_DE_OBRA, 120 + i, { camada: 5, contorno: 0.4, pincel: desenho })
  }
  for (const [i, [de, ate]] of ([[[36, -24], [50, -4]], [[50, -4], [47, 14]], [[-56, 18], [-38, 26]]] as readonly (readonly [Ponto, Ponto])[]).entries()) o.bloco(capsula(de[0], de[1], ate[0], ate[1], 0.9), base + 9, base + 10.8, [0x8e, 0x70, 0x60], 126 + i, { camada: 5, contorno: 0.4 })
}

export const montarCacambaDeEntulho = naPegada(2.8, 1.7, (o, a, b, c) => {
  porCacamba(o, a, b, c.m.pintura)
  porEntulho(o, a - 8, b - 8, ALTO_DA_CACAMBA - 6)
})
