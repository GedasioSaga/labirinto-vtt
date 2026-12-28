/** As versões da PISTOLA NO CHÃO (28/12/2026): a 1ª é o desenho de `../pistolaNoChao.ts`. */
import type { Rgb } from '../../../ruido'
import { BRANCO_FOSCO, pousada, PRETO_FOSCO, VERMELHO_DO_LACRE } from '../apoioDaPericia'
import { porCarregador, porPistola, porRevolver } from '../apoioDasArmasNoChao'
import { liso, noTamanho } from '../apoioDosLivrosEPapeis'
import { caixa, capsula } from '../formas'
import { comArma } from '../pistolaNoChao'
import type { VersoesDesenhadas } from '.'

const PLASTICO: Rgb = [0xd6, 0xda, 0xd8]

export const versoesDaPistolaNoChao = {
  revolver: comArma((c, cena) => porRevolver(c, cena, { x: 0.1, y: -0.5, ang: 0.14 })),
  // A arma em cima e, embaixo dela, o carregador que alguém tirou.
  semCarregador: comArma((c, cena) => {
    porPistola(c, cena, { x: 1, y: -1.4, ang: -0.1 }, false)
    porCarregador(c, cena, { x: -4.4, y: 4.6, ang: 0.3 })
  }),
  // O saco transparente por cima da arma: a etiqueta em branco, o lacre vermelho e os vincos do plástico.
  emSacoDeProva: comArma((c, cena) => {
    const saco = caixa(-9.4, -6.6, 9.4, 6.6, 0.8)
    pousada(cena, saco, 1.2)
    cena.partes.push(c.peca(saco, liso(PLASTICO), { tabua: 0, bisel: 0, contorno: 0, alfa: 0.6, semente: 1 }))
    // `noTamanho` com o dobro da folga: a mesma arma, menor, dentro do saco.
    noTamanho({ ...c, w: 13.4, h: 9.6 }, cena, [19.6, 14], (menor) => porPistola(c, menor, { x: 0.6, y: -0.4, ang: 0.1 }, true))
    cena.partes.push(
      c.peca(saco, liso(PLASTICO), { tabua: 0, bisel: 0.7, contorno: 0.24, alfa: 0.3, semente: 2 }),
      c.peca(caixa(-9.4, -6.6, 9.4, -5, 0.6), liso(VERMELHO_DO_LACRE), { tabua: 0, bisel: 0, contorno: 0.14, alfa: 0.92, semente: 3 }),
      c.peca(caixa(-8.4, 3.2, -1.6, 5.8, 0.3), liso(BRANCO_FOSCO), { tabua: 0, bisel: 0, contorno: 0.16, semente: 4 }),
      c.peca(caixa(-7.8, 3.8, -4.6, 4.2), liso(PRETO_FOSCO), { tabua: 0, bisel: 0, contorno: 0, alfa: 0.55, semente: 5 }),
      c.peca(caixa(-7.8, 4.8, -3.2, 5.2), liso(PRETO_FOSCO), { tabua: 0, bisel: 0, contorno: 0, alfa: 0.55, semente: 6 }),
    )
    for (const [ax, ay, bx, by] of [[1.6, 5.8, 8.6, 2.2], [-8.8, -3.4, -5.6, 1.6], [5.4, -4.4, 8.8, -1.4]] as const) {
      cena.partes.push(c.peca(capsula(ax, ay, bx, by, 0.28), liso([0xf2, 0xf4, 0xf0]), { tabua: 0, bisel: 0, contorno: 0, alfa: 0.7, suave: 0.6, semente: 10 }))
    }
  }),
} as const satisfies VersoesDesenhadas
