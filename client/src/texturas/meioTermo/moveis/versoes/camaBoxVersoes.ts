/** As versões da CAMA BOX (28/12/2026): a 1ª, arrumada, é o desenho de `../camaBox.ts`. */
import type { Rgb } from '../../../ruido'
import { amassado, LENCOL_BRANCO, matelasse, naPegada, porAlmofada } from '../apoioDaCasaEDoHospital'
import { embalagem, naRepeticao, tinta, type Obra } from '../apoioDaLoja'
import { mancha } from '../apoioDosCaixotes'
import { ALTO_DO_COLCHAO, COLCHAO, PANO_DA_BASE, porBaseDaCama, porColchao, porTravesseiro } from '../camaBox'
import { caixa, elipse, type Ponto } from '../formas'
import { alturas } from '../pilhaDeFatias'
import type { VersoesDesenhadas } from '.'

const FUNDO_DO_BAU: Rgb = [0x6e, 0x5c, 0x4c]

/** Uma manta dobrada: três voltas de pano, uma em cima da outra. */
function porDobrada(o: Obra, x: number, y: number, [mx, my]: Ponto, cor: Rgb, n: number): void {
  for (const i of [0, 1, 2]) o.bloco(caixa(x - mx + i, y - my, x + mx - i * 0.4, y + my, 3), 5 + i * 3.4, 8 + i * 3.4, cor, n + i, { camada: 2, bisel: 1.8 })
}

/** O colchão e o tampo erguidos, com a dobradiça ao norte: em pé, quase, com o forro de baixo virado para quem olha. */
function porTampoErguido(o: Obra, a: number, b: number): void {
  const [de, ate] = [17, 78]
  const costura = matelasse(13)
  for (const z of alturas(de, ate, 1.6)) {
    const beira = -b + 16 + ((z - de) / (ate - de)) * 25
    o.chapa(caixa(-a + 1, beira - 13, a - 1, beira, 4), z, COLCHAO, 60, {
      camada: 5, bisel: z >= ate - 1e-6 ? 2 : 0, contorno: z >= ate - 1e-6 ? 0.32 : 0.12,
      pincel: (x, y, s, _z, topo) => { if (y > beira - 3) { tinta(s, PANO_DA_BASE); if (naRepeticao(z, 16) < 1.8 || Math.abs(x) < 1) s[3] -= 0.14 } else costura(x, z * 1.4, s, z, topo) },
    })
  }
  for (const lado of [-1, 1]) o.bloco(caixa(lado * (a - 8) - 1, -b + 22, lado * (a - 8) + 1, -b + 42, 1), 16, 44, [0x9c, 0xa0, 0xa2], 80 + lado, { camada: 4 })
}

export const versoesDaCamaBox = {
  desarrumada: naPegada(2, 2, (o, a, b, c) => {
    porBaseDaCama(o, a, b)
    porColchao(o, a, b)
    const rugas = amassado(0.12)
    o.chapa(caixa(-a + 1.6, -b + 1.6, a - 1.6, b - 1.6, 8), ALTO_DO_COLCHAO + 0.6, LENCOL_BRANCO, 10, { camada: 2, bisel: 1, contorno: 0.16, pincel: rugas })
    porTravesseiro(o, -25, -b + 17, 0.24, 20)
    porTravesseiro(o, 22, -b + 25, -0.62, 24)
    // A colcha empurrada para um lado e caindo pela beira.
    const monte = mancha([[-52, 2], [-30, -8], [-6, -2], [14, 10], [38, 4], [54, 16], [55, 46], [40, 55], [6, 50], [-18, 55], [-44, 50], [-55, 28]] as readonly Ponto[])
    const dobras = amassado(0.3)
    for (const [i, z] of [0.8, 3.4, 6].entries()) o.bloco({ b: monte.b, d: (x, y) => monte.d(x, y) + i * 4 }, ALTO_DO_COLCHAO + z, ALTO_DO_COLCHAO + z + 2.6, c.m.colcha, 30 + i, { camada: 3, bisel: 5, contorno: i === 0 ? 0.34 : 0.12, pincel: dobras })
    o.chapa(mancha([[-50, 3], [-30, -7], [-6, -1], [12, 10], [8, 15], [-8, 6], [-30, 0], [-48, 10]] as readonly Ponto[]), ALTO_DO_COLCHAO + 9, LENCOL_BRANCO, 40, { camada: 4, bisel: 2, pincel: rugas })
  }),
  // O colchão nu: a costura, a etiqueta e a mancha de quem usou.
  soOColchao: naPegada(2, 2, (o, a, b) => {
    porBaseDaCama(o, a, b)
    porColchao(o, a, b)
    o.chapa(mancha([[-14, -6], [4, -14], [22, -6], [24, 10], [8, 20], [-12, 12]] as readonly Ponto[]), ALTO_DO_COLCHAO + 0.4, [0xb4, 0x9c, 0x70], 20, { camada: 2, alfa: 0.34, bisel: 0, contorno: 0.3, suave: 2 })
    o.chapa(elipse(-26, 26, 9, 7), ALTO_DO_COLCHAO + 0.4, [0xa8, 0x90, 0x68], 21, { camada: 2, alfa: 0.26, bisel: 0, contorno: 0.24, suave: 2 })
    o.chapa(caixa(a - 14, b - 12, a - 4, b - 6, 0.8), ALTO_DO_COLCHAO + 0.6, [0xe8, 0xe6, 0xdc], 22, { camada: 3, pincel: (x, y, s) => { if (naRepeticao(y, 1.7) < 0.6 && x < a - 6) tinta(s, [0x8c, 0x94, 0x9c]) } })
  }),
  // A cama com baú: o tampo erguido e o que se guarda embaixo.
  bauAberto: naPegada(2, 2, (o, a, b) => {
    const boca = caixa(-a + 6, -b + 6, a - 6, b - 6, 2)
    porBaseDaCama(o, a, b, boca)
    o.chapa(boca, 4, FUNDO_DO_BAU, 6, { camada: 1, bisel: 0, contorno: 0.44, pincel: (x, y, s) => { s[3] -= 0.14 + (y > b - 11 || x < -a + 10 ? 0.12 : 0) } })
    porDobrada(o, -30, 14, [16, 12], [0x74, 0x92, 0xa8], 20)
    porDobrada(o, -30, 40, [15, 8], [0xb4, 0x7a, 0x5e], 26)
    // A mala deitada, com a alça e os fechos, e as caixas de sapato.
    o.bloco(caixa(-8, 4, 26, 28, 3), 5, 13, [0x8c, 0x6a, 0x4e], 32, { camada: 2, bisel: 1.6, pincel: (x, y, s, _z, topo) => { if (topo && (Math.abs(x - 0) < 1.2 || Math.abs(x - 18) < 1.2)) s[3] -= 0.22; if (topo && Math.abs(y - 26) < 1 && Math.abs(x - 9) < 5) tinta(s, [0x54, 0x46, 0x3a]) } })
    for (const [i, [x, y]] of ([[36, 10], [36, 24], [8, 40], [30, 41]] as const).entries()) o.bloco(caixa(x - 8, y - 5.4, x + 8, y + 5.4, 0.8), 5, 13 + (i % 2) * 3, embalagem(i * 5 + 2), 40 + i, { camada: 2, pincel: (_px, py, s, _z, topo) => { if (topo && py - y > 3) s[3] -= 0.14 } })
    porTampoErguido(o, a, b)
    porAlmofada(o, caixa(-a + 2, b - 5, a - 2, b - 2, 1.4), 12, 16, PANO_DA_BASE, 90, { camada: 2, bisel: 1 })
  }),
} as const satisfies VersoesDesenhadas
