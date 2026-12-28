/**
 * As versões das PEGADAS NO CHÃO (28/12/2026): a 1ª, de barro, é o desenho de `../pegadasNoChao.ts`.
 *
 * - POEIRA: a sola levou o pó e deixou o piso limpo, mais escuro, com o pó empurrado em volta. Lê em piso claro e em escuro.
 * - MOLHADA: o piso escurecido pela água, com o reflexo da janela e pingos.
 * - PÉ DESCALÇO: a mesma marca de barro, com o arco do pé e os cinco dedos.
 */
import type { Rgb } from '../../../ruido'
import { comBeira } from '../apoioDaPericia'
import { preso } from '../apoioDasCordas'
import { liso } from '../apoioDosLivrosEPapeis'
import { elipse } from '../formas'
import { ruido } from '../motor'
import { BOTA, deBarro, DESCALCO, montarRastro, type Pisada } from '../pegadasNoChao'
import type { VersoesDesenhadas } from '.'

const PO: Rgb = [0xd8, 0xce, 0xb8]
const PISO_LIMPO: Rgb = [0x55, 0x4b, 0x43]
const AGUA: Rgb = [0x4c, 0x54, 0x5a]
const CEU: Rgb = [0xdd, 0xe6, 0xe8]

function dePoeira({ por, pe, forca, k, i }: Pisada): void {
  // O pó empurrado: um anel mais largo que a sola, que o piso limpo cobre por dentro.
  por({ b: [pe.b[0] - 2 * k, pe.b[1] - 2 * k, pe.b[2] + 2 * k, pe.b[3] + 2 * k], d: (x, y) => pe.d(x, y) - 1.5 * k }, liso(PO), {
    tabua: 0, bisel: 0, contorno: 0, suave: 1.8, semente: 20 + i,
    textura: (_u, _v, x, y, p, s) => {
      s[5] = 0.8 * forca * preso(0.62 + ruido(x * 0.3 + p.su, y * 0.3 + p.sv) * 1.2, 0.1, 1)
    },
  })
  por(pe, liso(PISO_LIMPO), {
    tabua: 0, bisel: 0, contorno: 0, suave: 0.9, semente: 40 + i,
    textura: (_u, _v, x, y, p, s) => {
      s[5] = 0.68 * preso(0.8 + ruido(x * 0.4 + p.su, y * 0.4 + p.sv) * 0.9, 0.25, 1)
    },
  })
}

/** Os pingos ao lado do pé (px). */
const PINGOS: readonly (readonly [number, number, number])[] = [[-0.5, 4.3, 0.8], [10, -1.6, 0.6], [4, -4.8, 0.7], [-9, 1.8, 0.5]]

function molhada({ por, pe, forca, k, i }: Pisada): void {
  por(comBeira(pe, 0.6 * k, 7.7 + i, 0.4), liso(AGUA), { tabua: 0, bisel: 0, contorno: 0.16, alfa: 0.6 * (0.45 + 0.55 * forca), suave: 0.8, semente: 20 + i })
  // O reflexo: dois riscos do céu, um na sola e um no salto.
  for (const [x, y, largo] of [[3.4, -0.9, 2.3], [-5, -0.8, 1.1]] as const) {
    por(elipse(x * k, y * k, largo * k, 0.55 * k), liso(CEU), { tabua: 0, bisel: 0, contorno: 0, alfa: 0.55 * forca, suave: 0.7, semente: 40 + i })
  }
  PINGOS.forEach(([x, y, r], j) => {
    if ((i + j) % 2 === 0) por(elipse(x * k, y * k, r * k, r * k), liso(AGUA), { tabua: 0, bisel: 0, contorno: 0.16, alfa: 0.55 * forca, suave: 0.5, semente: 60 + i * 4 + j })
  })
}

export const versoesDasPegadasNoChao = {
  poeira: montarRastro(BOTA, dePoeira),
  molhada: montarRastro(BOTA, molhada),
  descalco: montarRastro(DESCALCO, deBarro),
} as const satisfies VersoesDesenhadas
