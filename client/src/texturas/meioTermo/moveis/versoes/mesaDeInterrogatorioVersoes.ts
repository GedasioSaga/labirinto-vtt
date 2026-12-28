/** As versões da MESA DE INTERROGATÓRIO (28/12/2026): a 1ª, com gravador, é o desenho de `../mesaDeInterrogatorio.ts`. */
import { PASTA_AZUL, PASTA_PARDA, porAlgemas, porCaneca, porCaneta, porFolha, porFoto, porPasta, RENTE, SOB_A_COISA } from '../apoioDaDelegacia'
import { porNoLugar } from '../apoioDosCaixotes'
import { liso } from '../apoioDosLivrosEPapeis'
import { caixa } from '../formas'
import { BARRA_DE_ALGEMA, comMesaDeAco, porCopo } from '../mesaDeInterrogatorio'
import type { VersoesDesenhadas } from '.'

export const versoesDaMesaDeInterrogatorio = {
  vazia: comMesaDeAco(() => undefined),
  // A pasta do caso aberta, virada para quem pergunta: a foto, o depoimento e mais fotos jogadas para o outro lado.
  comPasta: comMesaDeAco((c, cena, a, b) => {
    const lugar = { x: -5, y: b - 11.4, ang: -0.05 }
    const por = porNoLugar(c, cena, lugar)
    por(caixa(-15, -8, 15, 8, 0.7), liso(PASTA_PARDA), { tabua: 0, bisel: 0.4, contorno: 0.28, semente: 20, projeta: SOB_A_COISA })
    por(caixa(-0.4, -8, 0.4, 8), liso([0x9c, 0x80, 0x58]), { ...RENTE, alfa: 0.7, semente: 21 })
    porFolha(c, cena, { x: lugar.x + 7.6, y: lugar.y - 0.4, ang: -0.02, a: 6, b: 7, sem: 22, linhas: 8 })
    porFolha(c, cena, { x: lugar.x - 7.8, y: lugar.y + 0.6, ang: -0.09, a: 6, b: 6.8, sem: 24, linhas: 7 })
    porFoto(c, cena, { x: lugar.x - 7, y: lugar.y - 1.6, ang: 0.1, a: 3.8, b: 4.6, motivo: 'pessoa', sem: 26 })
    porFoto(c, cena, { x: a - 16, y: 3, ang: 2.9, a: 5, b: 4, motivo: 'casa', sem: 30 })
    porFoto(c, cena, { x: a - 24, y: 7.4, ang: 3.4, a: 5, b: 4, motivo: 'carro', sem: 34 })
    porCaneta(c, cena, { x: 13.4, y: b - 6, ang: -1.1 }, PASTA_AZUL)
    porCaneca(c, cena, { x: -a + 9, y: b - 9, ang: 0.4 }, PASTA_AZUL)
  }),
  // As algemas presas no varão, à espera de quem vai sentar.
  comAlgemas: comMesaDeAco((c, cena, a, b) => {
    porAlgemas(c, cena, { x: 0.6, y: BARRA_DE_ALGEMA.y + 3, ang: 0.24 })
    porPasta(c, cena, { x: a - 19, y: b - 11, ang: 0.12, a: 8.4, b: 6.2, cor: PASTA_AZUL, sem: 40 })
    porCopo(c, cena, -a + 17, -b + 9)
  }),
} as const satisfies VersoesDesenhadas
