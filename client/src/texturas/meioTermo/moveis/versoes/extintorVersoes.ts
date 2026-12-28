/** As versões do EXTINTOR (28/12/2026): a 1ª, no suporte de chão, é o desenho de `../extintor.ts`. */
import type { Rgb } from '../../../ruido'
import { CROMADO, PAPEL_BRANCO, RENTE } from '../apoioDaDelegacia'
import { mancha } from '../apoioDosCaixotes'
import { liso } from '../apoioDosLivrosEPapeis'
import { G } from '../contexto'
import { comExtintor, porDeitado, porExtintor, VERMELHO_DO_EXTINTOR } from '../extintor'
import { caixa, elipse, type Ponto } from '../formas'
import { ruido } from '../motor'
import type { VersoesDesenhadas } from '.'

const PO: Rgb = [0xd8, 0xd6, 0xcc]

export const versoesDoExtintor = {
  // Pendurado: a placa rente à parede (ao norte) e a braçadeira em volta do cilindro.
  naParede: comExtintor([0.3 * G, 0.3 * G], (c, cena, a, b) => {
    cena.partes.push(
      c.peca(caixa(-a + 0.8, -b, a - 0.8, -b + 2.2, 0.3), liso(VERMELHO_DO_EXTINTOR), { tabua: 0, bisel: 0.5, contorno: 0.32, semente: 1 }),
      c.peca(caixa(-2.4, -b + 0.3, 2.4, -b + 1.8, 0.2), liso(PAPEL_BRANCO), { ...RENTE, contorno: 0.14, semente: 2 }),
      c.peca(caixa(-1.4, -b + 1.8, 1.4, 0, 0.3), CROMADO, { tabua: 0, bisel: 0.6, contorno: 0.32, semente: 3 }),
    )
    porExtintor(c, cena, { x: -0.4, y: 1.2 })
  }),
  caido: comExtintor([0.55 * G, 0.3 * G], (c, cena) => {
    porDeitado(c, cena, { x: 0.4, y: 0.6, ang: 0.06 }, [[8, 1.4], [6.6, 6.2], [0, 6.4], [-6, 5.6]])
  }),
  // Descarregado: o pó branco esparramado a partir do bico.
  usado: comExtintor([0.9 * G, 0.7 * G], (c, cena, a, b) => {
    const nuvem = mancha(Array.from({ length: 17 }, (_, i): Ponto => {
      const t = (i / 17) * Math.PI * 2
      const r = 0.84 + 0.14 * Math.sin(t * 3 + 1) + 0.06 * Math.sin(t * 7)
      return [2.4 + Math.cos(t) * (a - 3.4) * r, 2.6 + Math.sin(t) * (b - 3.6) * r]
    }))
    cena.partes.push(c.peca(nuvem, liso(PO), {
      ...RENTE, alfa: 0.86, suave: 5, semente: 1,
      textura: (_u, _v, x, y, _p, s) => {
        const grao = ruido(x * 0.16, y * 0.16) + ruido(x * 0.5, y * 0.5) * 0.6
        s[3] += grao * 0.05
        s[5] *= Math.max(0.35, Math.min(1, 0.86 + grao * 0.5))
      },
    }))
    for (const [x, y, r] of [[16, -9, 1.8], [20, 1, 1.2], [-6, 14.4, 1.4], [13, 13, 2], [-17, 9, 1]] as const) cena.partes.push(c.peca(elipse(x, y, r, r * 0.8), liso(PO), { tabua: 0, bisel: 0.8, contorno: 0.14, semente: 3 }))
    porDeitado(c, cena, { x: -5, y: -5.4, ang: 0.2 }, [[8, 1.4], [13.4, 4.6], [13.6, 10], [8.6, 12.4]])
  }),
} as const satisfies VersoesDesenhadas
