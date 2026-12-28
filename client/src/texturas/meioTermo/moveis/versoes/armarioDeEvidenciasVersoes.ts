/** As versões do ARMÁRIO DE EVIDÊNCIAS (28/12/2026): a 1ª, trancado, é o desenho de `../armarioDeEvidencias.ts`. */
import { ALTURA_DO_ARMARIO, naMedida, PAPEL_BRANCO, RENTE, SOB_A_FOLHA } from '../apoioDaDelegacia'
import { AMARELO_DA_PERICIA, ESCURO_NEUTRO, VERMELHO_DO_LACRE } from '../apoioDaPericia'
import { comArmario, doInterior, porTeto, texLacre } from '../armarioDeEvidencias'
import { soNaTresQuartos } from '../apoioDoBanheiroModerno'
import { liso } from '../apoioDosLivrosEPapeis'
import { G } from '../contexto'
import { barra, caixa, elipse } from '../formas'
import type { VersoesDesenhadas } from '.'

/** O corpo do armário, igual com a porta aberta (px). */
const FUNDO = 0.5 * G - 1.4

export const versoesDoArmarioDeEvidencias = {
  // As duas portas escancaradas para a frente: a pegada cresce até a ponta delas.
  aberto: (c, cena) => {
    cena.corDoPiso = ESCURO_NEUTRO
    naMedida(c, cena, [1.2 * G, G], (daqui, a, b) => {
      const frente = -b + FUNDO
      porTeto(c, daqui, [-a, -b, a, frente], true)
      for (const lado of [-1, 1]) {
        const porta = barra(lado * (a - 1.4), frente - 0.6, lado * (a - 3.4), b - 1.2, 2)
        daqui.sombras.push({ forma: porta, z: ALTURA_DO_ARMARIO - 2, forca: 0.2 })
        daqui.partes.push(c.peca(porta, c.m.metal, { tabua: 0, bisel: 0.8, contorno: 0.34, semente: 50 + lado }))
      }
      soNaTresQuartos(c.peca, daqui, 0, frente + 0.9, doInterior(a, frente, true))
    })
  },
  // A fita da perícia cruzada no teto e nas portas, com o selo no meio.
  lacrado: comArmario(true, (c, cena, a, b) => {
    const fita = { tabua: 0, bisel: 0.3, contorno: 0.24, textura: texLacre } as const
    cena.partes.push(
      c.peca(barra(-a + 4, -b + 1.4, a - 4, b - 2.6, 3.4), liso(AMARELO_DA_PERICIA), { ...fita, eixo: Math.atan2(2 * b - 4, 2 * a - 8), semente: 54, projeta: SOB_A_FOLHA }),
      c.peca(barra(-a + 4, b - 2.6, a - 4, -b + 1.4, 3.4), liso(AMARELO_DA_PERICIA), { ...fita, eixo: -Math.atan2(2 * b - 4, 2 * a - 8), semente: 55, projeta: SOB_A_FOLHA }),
      c.peca(elipse(0, -0.6, 4.4, 4), liso(PAPEL_BRANCO), { tabua: 0, bisel: 0.3, contorno: 0.26, semente: 56, projeta: SOB_A_FOLHA }),
      c.peca(elipse(0, -0.6, 2.4, 2.1), liso(VERMELHO_DO_LACRE), { ...RENTE, contorno: 0.16, semente: 57 }),
    )
    const [topo, chao] = [b - 1.4 - ALTURA_DO_ARMARIO, b - 1.4]
    const inclinada = Math.atan2(chao - topo - 20, 2 * a - 6)
    const meio = (topo + chao) / 2
    return [
      { forma: barra(-a + 3, topo + 10, a - 3, chao - 10, 4), mat: liso(AMARELO_DA_PERICIA), o: { ...fita, eixo: inclinada, tom: 0.94, semente: 94 } },
      { forma: barra(-a + 3, chao - 10, a - 3, topo + 10, 4), mat: liso(AMARELO_DA_PERICIA), o: { ...fita, eixo: -inclinada, tom: 0.94, semente: 95 } },
      { forma: caixa(-7, meio - 5, 7, meio + 5, 0.4), mat: liso(PAPEL_BRANCO), o: { tabua: 0, bisel: 0.3, contorno: 0.28, semente: 96 } },
      { forma: elipse(0, meio, 3, 3), mat: liso(VERMELHO_DO_LACRE), o: { ...RENTE, contorno: 0.16, semente: 97 } },
    ]
  }),
  vazio: comArmario(false),
} as const satisfies VersoesDesenhadas
