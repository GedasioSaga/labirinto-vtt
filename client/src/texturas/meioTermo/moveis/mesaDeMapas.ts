/**
 * MESA DE MAPAS vista de cima (29/12/2026): a mesa grande do meio da sala, com o mapa aberto no tampo, a bússola, a régua, os rolos num canto e
 * os livros no outro. Embaixo do tampo ela tem a prateleira onde moram os baús, que só a vista 3/4 mostra.
 *
 * ESTICA pelo comprimento: o mapa cresce, e as coisas em cima dele ficam na beira, do tamanho delas. Material: `madeira`. A só com o mapa e a
 * de metal moram em `versoes/mesaDeMapasVersoes.ts`.
 */
import type { Rgb } from '../../ruido'
import { naPegada } from './apoioDaCasaEDoHospital'
import { GRAFITE, PAPEL_BRANCO } from './apoioDaDelegacia'
import { naRepeticao, tinta, type Obra } from './apoioDaLoja'
import { COURO_AZUL, COURO_PARDO, dentro, DO_PONTEIRO, FUNDO_DO_MOSTRADOR, LATAO, MAPA_DOS_MARES, PAPEL_VELHO, pintarMapa, porCantoneiras, porHaste, porLivro, porRoloDePapel, puxar } from './apoioDaTransmissao'
import { caixa, elipse } from './formas'
import type { MaterialDaPeca } from './motor'

/** O alto do tampo, em px de 56 por casa. */
export const ALTO = 32

/** A mesa com o mapa aberto, segura nos cantos por pesos de latão. */
export function porMesaComMapa(o: Obra, a: number, b: number, tampo: Rgb | MaterialDaPeca, metal: Rgb): void {
  const forma = caixa(-a + 1, -b + 1, a - 1, b - 1.4, 3)
  o.sombra(forma, ALTO)
  // A prateleira de baixo, com os baús, e os pés.
  o.bloco(caixa(-a + 10, -b + 10, a - 10, b - 12, 2), 2, 18, COURO_PARDO, 1, {
    camada: 1, frente: 0.86,
    pincel: (x, _y, s, z, topo) => { if (topo) return; const u = naRepeticao(x + a, 34); if (u < 3) s[3] -= 0.4; else if (Math.abs(u - 10) < 1.4 || Math.abs(u - 28) < 1.4 || Math.abs(z - 12) < 0.8) tinta(s, LATAO) },
  })
  for (const [i, [sx, sy]] of ([[-1, -1], [1, -1], [1, 1], [-1, 1]] as const).entries()) o.bloco(caixa(sx * (a - 8) - 4, sy * (b - 8) - 4, sx * (a - 8) + 4, sy * (b - 8) + 4, 1.4), 0, ALTO - 4, tampo, 4 + i, { camada: 1 })
  o.bloco(forma, ALTO - 5, ALTO, tampo, 10, { camada: 2, bisel: 2, contorno: 0.42 })
  porCantoneiras(o, a - 1.4, b - 1.8, ALTO + 0.2, 12, 10, metal)
  o.chapa(caixa(-a + 14, -b + 13, a - 14, b - 13.4, 0.8), ALTO + 0.4, MAPA_DOS_MARES.mar, 20, { camada: 3, contorno: 0.3, bisel: 0.3, pincel: pintarMapa({ ...MAPA_DOS_MARES, rosa: [-a + 36, b - 34, 14], semente: 5 }) })
  for (const [i, [sx, sy]] of ([[-1, -1], [1, -1], [1, 1], [-1, 1]] as const).entries()) o.bloco(caixa(sx * (a - 17) - 2.8, sy * (b - 16) - 2.8, sx * (a - 17) + 2.8, sy * (b - 16) + 2.8, 1), ALTO, ALTO + 3, metal, 24 + i, { camada: 4 })
}

/** A bússola aberta: a caixa de latão, a rosa e a agulha de duas cores. */
export function porBussola(o: Obra, x: number, y: number, r: number, z: number, n: number, rumo: number): void {
  const [co, si] = [Math.cos(rumo), Math.sin(rumo)]
  o.bloco(elipse(x, y, r, r), z, z + 3.4, LATAO, n, { camada: 5, bisel: 1.4, contorno: 0.44 })
  o.chapa(elipse(x, y, r - 1.8, r - 1.8), z + 3.6, FUNDO_DO_MOSTRADOR, n + 1, {
    camada: 5, contorno: 0.26,
    pincel: (px, py, s) => {
      const [dx, dy] = [px - x, py - y]
      const [d, ao, fora] = [Math.hypot(dx, dy), dx * co + dy * si, Math.abs(dy * co - dx * si)]
      puxar(s, GRAFITE, dentro(Math.abs(naRepeticao(Math.atan2(dy, dx) + Math.PI / 8, Math.PI / 4) - Math.PI / 8) * d - 0.4) * dentro(Math.abs(d - r * 0.66) - 0.9))
      puxar(s, ao > 0 ? DO_PONTEIRO : GRAFITE, dentro(fora - 1.3 * Math.max(0, 1 - Math.abs(ao) / (r * 0.6))) * dentro(Math.abs(ao) - r * 0.6))
    },
  })
}

/** O que está em cima do mapa: a bússola, a régua com o compasso, os rolos e os livros. */
export function porCoisasDeQuemPlaneja(o: Obra, a: number, b: number): void {
  porBussola(o, a - 40, -b + 32, 10.4, ALTO + 0.6, 40, -1.1)
  // A régua de duas hastes e o compasso de pontas, no meio.
  for (const [i, y] of [4, 10.6].entries()) o.em(-14, y, -0.24).bloco(caixa(-25, -2, 25, 2, 0.6), ALTO + 0.6, ALTO + 2, LATAO, 44 + i, { camada: 4, contorno: 0.4, pincel: (x, py, s, _z, topo) => { if (topo && py > 0.2 && naRepeticao(x, 3) < 0.7) s[3] -= 0.28 } })
  porHaste(o, [22, -8], [35, 13], 0.95, ALTO + 1, 48, LATAO, 5)
  porHaste(o, [22, -8], [18, 17], 0.95, ALTO + 1, 49, LATAO, 5)
  o.bloco(elipse(22, -8, 2.6, 2.6), ALTO + 1, ALTO + 4, LATAO, 50, { camada: 6 })
  for (const [i, [x, y, ang]] of ([[-a + 30, -b + 21, 0.06], [-a + 33, -b + 28.6, -0.08], [-a + 29, -b + 35, 0.16]] as const).entries()) porRoloDePapel(o, x, y, ang, 21, 3.4, ALTO + 0.6, i === 1 ? PAPEL_VELHO : PAPEL_BRANCO, 54 + i, i === 2 ? DO_PONTEIRO : COURO_AZUL)
  porLivro(o, a - 27, b - 27, [9, 7], 0.18, ALTO + 0.6, COURO_AZUL, 60)
  porLivro(o, a - 28.6, b - 28.4, [8, 6.2], -0.12, ALTO + 3.4, [0x9a, 0x5e, 0x50], 62, 5)
  porLivro(o, a - 49, b - 24, [7.6, 6], -0.3, ALTO + 0.6, [0x7c, 0x86, 0x62], 64)
}

export const montarMesaDeMapas = naPegada(3.6, 2, (o, a, b, c) => {
  porMesaComMapa(o, a, b, c.m.madeira, LATAO)
  porCoisasDeQuemPlaneja(o, a, b)
})
export const montarMesaSoComOMapa = naPegada(3.6, 2, (o, a, b, c) => porMesaComMapa(o, a, b, c.m.madeira, LATAO))
