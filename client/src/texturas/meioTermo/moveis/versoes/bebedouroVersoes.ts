/** As versões do BEBEDOURO (28/12/2026): a 1ª, com garrafão, é o desenho de `../bebedouro.ts`. */
import { CROMADO, corpoInteiro, GRAFITE, naFrente, RENTE, SOB_A_COISA } from '../apoioDaDelegacia'
import { INOX, texEscovado } from '../apoioDoNecroterio'
import { liso } from '../apoioDosLivrosEPapeis'
import { ALTURA_DO_BEBEDOURO, comBebedouro, MEIO_DO_GARRAFAO, porCorpo } from '../bebedouro'
import { anel, cadeia, caixa, elipse } from '../formas'
import type { VersoesDesenhadas } from '.'

export const versoesDoBebedouro = {
  // O de corredor de escola: a cuba rasa de aço, o bico curvo e o botão na frente.
  deInox: comBebedouro((c, cena, a, b) => {
    const P = c.peca
    const corpo = caixa(-a, -b, a, b - 1, 1.6)
    corpoInteiro(cena, corpo, ALTURA_DO_BEBEDOURO)
    cena.partes.push(
      P(corpo, INOX, { tabua: 0, bisel: 1.5, contorno: 0.32, metal: 0.4, textura: texEscovado, semente: 1 }),
      P(caixa(-a + 2.4, -b + 4.6, a - 2.4, b - 3.6, 4.4), INOX, { tabua: 0, bisel: 0, contorno: 0.24, recesso: { k: 3.4, forca: 0.44 }, tom: 0.92, semente: 2 }),
      P(elipse(0.6, 2.6, 1.7, 1.6), liso(GRAFITE), { ...RENTE, contorno: 0.24, semente: 3 }),
      P(cadeia([[-a + 4.4, -b + 2.6], [-a + 5.2, -b + 6], [-a + 8, -b + 8]], 1), CROMADO, { tabua: 0, bisel: 0.8, contorno: 0.34, metal: 0.7, semente: 4, projeta: SOB_A_COISA }),
      P(elipse(-a + 4.4, -b + 2.6, 1.6, 1.5), CROMADO, { tabua: 0, bisel: 0.8, contorno: 0.3, semente: 5 }),
    )
    naFrente(c, cena, [-2.4, 2.4], b - 0.9, 0.9, ALTURA_DO_BEBEDOURO * 0.84, liso(GRAFITE), 6)
  }),
  // Acabou a água: sobrou a boca onde o garrafão encaixa.
  vazio: comBebedouro((c, cena, a, b) => {
    porCorpo(c, cena, a, b)
    const y = MEIO_DO_GARRAFAO
    cena.partes.push(
      c.peca(anel(0, y, 7.4, 7.4, 5.2, 5.2), liso([0xc2, 0xc6, 0xc4]), { tabua: 0, bisel: 1, contorno: 0.28, semente: 20 }),
      c.peca(elipse(0, y, 5.2, 5.2), liso([0x6e, 0x74, 0x78]), { tabua: 0, bisel: 0, contorno: 0.2, recesso: { k: 2.6, forca: 0.5 }, semente: 21 }),
      c.peca(elipse(0, y, 1.7, 1.7), liso([0xb8, 0xc4, 0xc8]), { tabua: 0, bisel: 0.9, contorno: 0.26, semente: 22 }),
    )
  }),
} as const satisfies VersoesDesenhadas
