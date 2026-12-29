/** As versões da MESA DE CENTRO DE VIDRO (28/12/2026): a 1ª, limpa, é o desenho de `../mesaDeCentroDeVidro.ts`. */
import type { Rgb } from '../../../ruido'
import { naPegada, VIDRO } from '../apoioDaCasaEDoHospital'
import { entre, naRepeticao, PRETO_DE_PLASTICO, sorteado, tinta, type Obra } from '../apoioDaLoja'
import { caixa, elipse, poligono, type Ponto } from '../formas'
import { porXicara } from '../maquinaDeCafe'
import { ALTO_DO_VIDRO, porArmacao, porVidro } from '../mesaDeCentroDeVidro'
import type { VersoesDesenhadas } from '.'

const Z = ALTO_DO_VIDRO + 1.4

/** Uma revista: a capa de uma cor, com o quadro da foto e duas chamadas em risco. */
function porRevista(o: Obra, x: number, y: number, ang: number, z: number, capa: Rgb, n: number): void {
  o.em(x, y, ang).bloco(caixa(-6.4, -8.4, 6.4, 8.4, 0.6), z, z + 1, capa, n, {
    camada: 4, contorno: 0.36,
    pincel: (px, py, s, _z, topo) => {
      if (!topo) return
      if (Math.abs(px) < 4.8 && entre(py, -3.4, 4)) tinta(s, [0xd6, 0xc8, 0xaa])
      else if (Math.abs(px) < 4.8 && (entre(py, -7, -5) || entre(py, 5.4, 6.4))) tinta(s, [0xe8, 0xe4, 0xd8])
    },
  })
}

/** Um caco: três pontas, do tamanho de `r`. */
function porCaco(o: Obra, x: number, y: number, r: number, z: number, n: number): void {
  const pontas = [0, 1, 2].map((i): Ponto => [Math.cos(n * 1.7 + i * 2.1) * r * (0.7 + 0.5 * sorteado(n * 3 + i)), Math.sin(n * 1.7 + i * 2.1) * r * (0.7 + 0.5 * sorteado(n * 5 + i))])
  o.em(x, y).chapa(poligono(pontas), z, VIDRO, n, { camada: 3, alfa: 0.82, bisel: 0.7, contorno: 0.44, pincel: (px, _py, s) => { if (px < 0) s[3] += 0.12 } })
}

export const versoesDaMesaDeCentroDeVidro = {
  comRevistas: naPegada(1.2, 0.6, (o, a, b) => {
    porArmacao(o, a, b)
    porVidro(o, a, b)
    porRevista(o, -18, 1, 0.24, Z, [0x86, 0xa4, 0xb0], 30)
    porRevista(o, -13, 0, -0.3, Z + 1.4, [0xb8, 0x74, 0x5e], 32)
    porXicara(o, 8, 5, Z, 36, [0x74, 0x50, 0x3c], 3.6)
    o.em(20, -3, 1.2).bloco(caixa(-7, -2, 7, 2, 1.2), Z, Z + 2, PRETO_DE_PLASTICO, 40, { camada: 4, pincel: (x, y, s, _z, topo) => { if (topo && Math.abs(y) < 1.1 && x > -4.6 && naRepeticao(x, 2.2) < 1.2) tinta(s, x > 4 ? [0xc8, 0x74, 0x62] : [0xb8, 0xbc, 0xbe]) } })
  }),
  // Só a armação ficou: o tampo está em cacos na prateleira e no chão.
  quebrada: naPegada(1.3, 0.8, (o, a, b) => {
    const [ma, mb] = [a - 3, b - 6]
    for (let i = 0; i < 16; i += 1) {
      const [x, y] = [(sorteado(i * 3 + 1) * 2 - 1) * (a - 4), (sorteado(i * 5 + 2) * 2 - 1) * (b - 3.4)]
      porCaco(o, x, y, 3 + sorteado(i) * 3.4, 0.6, 60 + i)
    }
    porArmacao(o, ma, mb)
    for (let i = 0; i < 9; i += 1) porCaco(o, (sorteado(i * 7 + 4) * 2 - 1) * (ma - 10), (sorteado(i * 11 + 6) * 2 - 1) * (mb - 8), 4 + sorteado(i + 40) * 4, 9.6, 90 + i)
    // As pontas que ficaram presas na armação.
    for (const [i, [x, y]] of ([[-ma + 6, -mb + 6], [ma - 7, -mb + 6], [ma - 6, mb - 6]] as const).entries()) porCaco(o, x, y, 8, ALTO_DO_VIDRO, 110 + i * 2)
    o.chapa(elipse(-6, b - 5, 2.4, 1.4), 0.4, [0x9c, 0x5a, 0x50], 120, { camada: 1, alfa: 0.8, contorno: 0.14 })
  }),
} as const satisfies VersoesDesenhadas
