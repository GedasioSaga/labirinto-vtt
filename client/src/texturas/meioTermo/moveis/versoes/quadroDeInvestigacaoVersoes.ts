/** As versões do QUADRO DE INVESTIGAÇÃO (28/12/2026): a 1ª, completo, é o desenho de `../quadroDeInvestigacao.ts`. */
import { porAlfinete, porFolha, SOB_A_FOLHA, sombraNaParede } from '../apoioDaDelegacia'
import { porNoLugar } from '../apoioDosCaixotes'
import { liso } from '../apoioDosLivrosEPapeis'
import { poligono, type Ponto } from '../formas'
import { ruido } from '../motor'
import { ALFINETE_VERMELHO, comQuadro, PAPEL_DO_QUADRO, porBarbante, porBilhete, porFotoPresa, porMapa } from '../quadroDeInvestigacao'
import type { VersoesDesenhadas } from '.'

export const versoesDoQuadroDeInvestigacao = {
  // O primeiro dia: a foto da casa, o mapa e um bilhete.
  comeco: comQuadro((c, cena, a, b) => {
    porMapa(c, cena, { x: a - 18, y: -2, ang: -0.03 })
    const casa = porFotoPresa(c, cena, { x: -14, y: -6, ang: 0.05, motivo: 'casa' }, 10)
    porBilhete(c, cena, { x: -14, y: 9, ang: -0.12 }, 20)
    const noMapa: Ponto = [a - 14.2, 0.2]
    porBarbante(c, cena, casa, noMapa, 2)
    for (const [x, y] of [casa, noMapa, [-14, 6.6] as Ponto, [-a + 9, -b + 9] as Ponto]) porAlfinete(c, cena, x, y, ALFINETE_VERMELHO)
  }),
  // Levaram as fotos: sobraram os alfinetes, os cantos rasgados, um barbante caído e um papel só.
  desfeito: comQuadro((c, cena, a, b) => {
    const furos: readonly Ponto[] = [[-a + 11, -b + 8], [-20, -b + 9], [0, -9], [a - 12, -b + 12], [a - 11, b - 16], [-a + 12, b - 19]]
    for (const [i, [x, y]] of furos.entries()) {
      if (i % 2 === 1) continue
      porNoLugar(c, cena, { x, y: y + 1.2, ang: i * 0.7 })(poligono([[-2.6, -2], [2.2, -2.2], [2.8, 0.4], [0.9, 0], [-0.4, 1.8], [-1.6, 0.5]]), liso(PAPEL_DO_QUADRO), { tabua: 0, bisel: 0.2, contorno: 0.2, semente: 20 + i, projeta: SOB_A_FOLHA })
    }
    porFolha(c, cena, { x: 21, y: 3, ang: 0.5, a: 4.6, b: 6, sem: 30, linhas: 6 })
    porBarbante(c, cena, furos[2], furos[3], 7)
    porBarbante(c, cena, furos[2], [-9, 15], -3)
    for (const [x, y] of [...furos, [18.6, -1.6] as Ponto]) porAlfinete(c, cena, x, y, ALFINETE_VERMELHO)
  }),
  // O pano por cima, preso no alto: por baixo só se adivinha o quadro.
  coberto: comQuadro((c, cena, a, b) => {
    const n = 18
    const barra = Array.from({ length: n + 1 }, (_, i): Ponto => [a - 3.4 - ((2 * a - 6) * i) / n, b - 5 + Math.sin(i * 1.35) * 1.7 + (i % 5 === 0 ? 1 : 0)])
    const pano = poligono([[-a + 2.4, -b + 1.6], [-a * 0.3, -b + 2.4], [a * 0.35, -b + 2], [a - 3, -b + 1.8], ...barra])
    sombraNaParede(c, cena, pano, 1.2, 0.3)
    cena.partes.push(c.peca(pano, { classe: 'tecido', fio: 'linho', rgb: [0xba, 0xb2, 0x9e] }, {
      tabua: 0, bisel: 1, contorno: 0.28, semente: 10,
      // As pregas caem do alto e abrem embaixo.
      textura: (_u, _v, x, y, p, s) => {
        const t = (y + b) / (2 * b)
        s[3] += Math.sin(x * 0.34 + ruido(x * 0.05, p.su) * 5) * 0.13 * t + ruido(x * 0.16 + p.su, y * 0.05) * 0.16 * (0.4 + t)
      },
    }))
    for (const x of [-a + 6, 0, a - 7]) porAlfinete(c, cena, x, -b + 3.6, ALFINETE_VERMELHO)
  }),
} as const satisfies VersoesDesenhadas
