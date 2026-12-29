/**
 * CAMA BOX vista de cima (lote M4 da Cidade viva, 28/12/2026): a cama de casal de hoje, sem pé nem guarda. O colchão alto de
 * cantos redondos em cima da base de pano, dois travesseiros ao norte, o lençol dobrado e a colcha lisa caindo dos lados.
 *
 * Como lê de longe: a mancha de cor da colcha com os dois travesseiros claros, sem moldura de madeira. Material: `colcha`. As
 * outras três moram em `versoes/camaBoxVersoes.ts`.
 */
import type { Rgb } from '../../ruido'
import { amassado, LENCOL_BRANCO, matelasse, naPegada, porAlmofada } from './apoioDaCasaEDoHospital'
import { entre, tinta, type Obra } from './apoioDaLoja'
import { caixa, menos, type Forma } from './formas'

export const COLCHAO: Rgb = [0xd8, 0xd4, 0xc8]
export const PANO_DA_BASE: Rgb = [0x8a, 0x84, 0x7c]
export const ALTO_DO_COLCHAO = 30

/** A base de pano, com a emenda do meio e os pés que mal aparecem. `boca` = o vão do baú, na cama aberta. */
export function porBaseDaCama(o: Obra, a: number, b: number, boca?: Forma): void {
  const inteira = caixa(-a + 2, -b + 2, a - 2, b - 2, 4)
  o.sombra(caixa(-a + 2, -b + 2, a - 2, b - 2, 4), ALTO_DO_COLCHAO)
  o.bloco(caixa(-a + 3, -b + 3, a - 3, b - 3, 4), 0, 3, [0x5c, 0x56, 0x50], 1)
  o.bloco(boca === undefined ? inteira : menos(inteira, boca), 3, 15, PANO_DA_BASE, 2, { pincel: (x, _y, s, z, topo) => { if (!topo && (Math.abs(x) < 0.6 || z < 4.4)) s[3] -= 0.2 } })
}

export function porColchao(o: Obra, a: number, b: number): void {
  const costura = matelasse(13)
  porAlmofada(o, caixa(-a + 1, -b + 1, a - 1, b - 1, 8), 15, ALTO_DO_COLCHAO, COLCHAO, 5, {
    frente: 0.92, pincel: (x, y, s, z, topo) => { costura(x, y, s, z, topo); if (!topo && (entre(z, 16.4, 18) || entre(z, 27, 28.6))) tinta(s, [0xa8, 0xa4, 0x98]) },
  })
}

export function porTravesseiro(o: Obra, x: number, y: number, ang: number, n: number, z = ALTO_DO_COLCHAO): void {
  porAlmofada(o.em(x, y, ang), caixa(-22, -11, 22, 11, 8), z, z + 7, LENCOL_BRANCO, n, {
    camada: 4, bisel: 5, pincel: (px, py, s, _z, topo) => { if (topo) s[3] += 0.07 * Math.cos(px * 0.24) * Math.sin(py * 0.3) - (Math.abs(py) < 1.2 && Math.abs(px) < 11 ? 0.06 : 0) },
  })
}

export const montarCamaBox = naPegada(2, 2, (o, a, b, c) => {
  porBaseDaCama(o, a, b)
  porColchao(o, a, b)
  porTravesseiro(o, -26, -b + 15, 0.02, 20)
  porTravesseiro(o, 26, -b + 15, -0.02, 24)
  // A colcha cai dos três lados: por isso ela é um volume, e não uma folha no alto.
  const dobras = amassado(0.05)
  o.bloco(caixa(-a + 0.4, -b + 30, a - 0.4, b - 0.4, 8), 9, ALTO_DO_COLCHAO + 3, c.m.colcha, 30, {
    camada: 3, bisel: 3.6, frente: 0.84,
    pincel: (x, y, s, z, topo) => {
      dobras(x, y, s, z, topo)
      if (topo && (Math.abs(Math.abs(x) - (a - 7)) < 0.6 || Math.abs(y - (b - 7)) < 0.6)) s[3] -= 0.12
      if (!topo) s[3] += 0.06 * Math.sin(x * 0.5)
    },
  })
  o.chapa(caixa(-a + 1, -b + 28, a - 1, -b + 40, 4), ALTO_DO_COLCHAO + 3.6, LENCOL_BRANCO, 34, { camada: 4, bisel: 2, contorno: 0.3 })
  // A peseira, a faixa mais escura no pé da cama.
  o.chapa(caixa(-a + 0.8, b - 32, a - 0.8, b - 12, 1), ALTO_DO_COLCHAO + 3.6, c.m.colcha, 36, { camada: 4, bisel: 1.6, contorno: 0.3, pincel: (x, _y, s) => { s[3] -= 0.2 - 0.05 * Math.sin(x * 1.3) } })
})
