/** As versões da MESA DE CIRURGIA (28/12/2026): a 1ª, com o foco, é o desenho de `../mesaDeCirurgia.ts`. */
import { amassado, LENCOL_BRANCO, naPegada, PANO_CIRURGICO, porRodizio, porTubo, SANGUE } from '../apoioDaCasaEDoHospital'
import { ACO, ARAME, tinta, type Obra } from '../apoioDaLoja'
import { mancha } from '../apoioDosCaixotes'
import { caixa, capsula, elipse, elipseGirada, uniao, type Ponto } from '../formas'
import { ALTO_DO_COLCHONETE, porMesaDeCirurgia } from '../mesaDeCirurgia'
import type { VersoesDesenhadas } from '.'

const Z = ALTO_DO_COLCHONETE

/** A mesinha de instrumentos do lado, no alto da mesa. */
function porInstrumentos(o: Obra, x: number, y: number, n: number): void {
  o.sombra(caixa(x - 11, y - 6, x + 11, y + 6, 1), 40, 0.18, true)
  for (const lado of [-1, 1]) porRodizio(o, x + lado * 8.6, y + 3, n)
  o.bloco(elipse(x + 9, y, 1.2, 1.2), 3, 41, ARAME, n + 1)
  o.bloco(caixa(x - 11, y - 6, x + 11, y + 6, 1.4), 40, 42, ACO, n + 2, { camada: 4, contorno: 0.4 })
  o.chapa(caixa(x - 9.6, y - 4.6, x + 9.6, y + 4.6, 0.8), 42.2, PANO_CIRURGICO, n + 3, { camada: 4, contorno: 0.2 })
  // O bisturi, a tesoura e a pinça.
  o.chapa(uniao(capsula(x - 7, y - 3, x - 7, y + 1, 0.6), elipse(x - 7, y + 2.4, 0.8, 1.6)), 42.8, [0xd8, 0xdc, 0xdc], n + 4, { camada: 5 })
  o.chapa(uniao(capsula(x - 2.6, y - 3.4, x - 0.6, y + 2, 0.5), capsula(x - 0.6, y - 3.4, x - 2.6, y + 2, 0.5)), 42.8, [0xd8, 0xdc, 0xdc], n + 5, { camada: 5 })
  for (const px of [-3, -0.2]) o.chapa(elipse(x + px, y + 3, 1.1, 1.1), 42.8, [0xb0, 0xb6, 0xb8], n + 6, { camada: 5 })
  o.chapa(capsula(x + 4.4, y - 3.2, x + 5, y + 3, 0.7), 42.8, [0xd8, 0xdc, 0xdc], n + 7, { camada: 5 })
}

export const versoesDaMesaDeCirurgia = {
  // O pano verde por cima de tudo, com o vulto de quem está embaixo.
  coberta: naPegada(2, 1, (o, a) => {
    porMesaDeCirurgia(o, a)
    const rugas = amassado(0.1)
    const pano = caixa(-a + 2, -16, a - 1.4, 16, 5)
    o.bloco(pano, Z - 14, Z + 2, PANO_CIRURGICO, 30, { camada: 4, bisel: 2.6, contorno: 0.36, pincel: (x, y, s, z, topo) => { rugas(x, y, s, z, topo); if (!topo) s[3] += 0.12 * Math.sin(x * 0.9) } })
    const corpo = uniao(uniao(elipse(-41, 0, 7.4, 7), caixa(-34, -10, 6, 10, 8)), uniao(capsula(6, -5, 44, -5.6, 4.6), capsula(6, 5, 44, 5.6, 4.6)))
    for (const [i, z] of [2, 5, 8].entries()) o.bloco({ b: corpo.b, d: (x, y) => corpo.d(x, y) + i * 1.8 }, Z + z, Z + z + 2, PANO_CIRURGICO, 34 + i, { camada: 4, bisel: 4, contorno: 0.1, pincel: (x, y, s, w, topo) => { rugas(x, y, s, w, topo); s[3] += i * 0.03 } })
  }),
  // Depois da operação: o lençol torto, o sangue, as gazes e a mesinha de instrumentos.
  usada: naPegada(2, 1, (o, a, b) => {
    porMesaDeCirurgia(o, a)
    o.chapa(caixa(-24, -13.6, 24, 13.6, 3), Z + 0.6, LENCOL_BRANCO, 30, { camada: 4, bisel: 1.6, contorno: 0.32, pincel: amassado(0.12) })
    o.chapa(mancha([[-12, -4], [-2, -9], [9, -6], [13, 3], [6, 8], [-4, 6], [-11, 5]] as readonly Ponto[]), Z + 1, SANGUE, 31, { camada: 5, alfa: 0.9, bisel: 0.6, contorno: 0.26, suave: 0.8 })
    for (const [i, [x, y, r]] of ([[18, -3, 1.8], [15.6, 6, 1.2], [-17, 0, 1.4], [-15, 8, 1]] as const).entries()) o.chapa(elipse(x, y, r, r * 0.8), Z + 1, SANGUE, 32 + i, { camada: 5, contorno: 0.16 })
    for (const [i, [x, y, ang]] of ([[30, -5, 0.4], [36, 4, 1.4], [-32, 6, 0.9]] as const).entries()) o.chapa(elipseGirada(x, y, 4, 3, ang), Z + 1.4, [0xe6, 0xe0, 0xd6], 38 + i, { camada: 5, bisel: 1.6, contorno: 0.34, pincel: (px, py, s, z, topo) => { amassado(0.3)(px, py, s, z, topo); if (Math.hypot(px - x, py - y) < 1.8) tinta(s, [0xb4, 0x74, 0x6a]) } })
    porTubo(o, [[-26, 8], [-20, 13], [-8, 14], [0, 19], [10, 20]], Z + 1, 44, undefined, 5)
    porInstrumentos(o, 32, -b + 7.4, 50)
    for (const [i, [x, y]] of ([[-6, 19], [4, 23], [22, 18]] as const).entries()) o.chapa(elipse(x, y, 1.9 - i * 0.3, 1.5 - i * 0.2), 0.3, SANGUE, 70 + i, { camada: 1, contorno: 0.16 })
  }),
} as const satisfies VersoesDesenhadas
