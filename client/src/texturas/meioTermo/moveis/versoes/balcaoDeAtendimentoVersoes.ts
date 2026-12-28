/** As versões do BALCÃO DE ATENDIMENTO (28/12/2026): a 1ª, com vidro, é o desenho de `../balcaoDeAtendimento.ts`. */
import { ALTURA_DO_BALCAO, CINZA_CLARO, CROMADO, GRAFITE, PAPEL_BRANCO, PASTA_AZUL, porFolha, porTelefone, RENTE, SOB_A_COISA, TINTA_AZULADA } from '../apoioDaDelegacia'
import { soNaTresQuartos, type PecaDaTela } from '../apoioDoBanheiroModerno'
import { porNoLugar } from '../apoioDosCaixotes'
import { liso } from '../apoioDosLivrosEPapeis'
import { ALTURA_DO_VIDRO, comBalcao, CORES_DO_BALCAO, montantes, porBancada } from '../balcaoDeAtendimento'
import { caixa, capsula, elipse } from '../formas'
import type { VersoesDesenhadas } from '.'

const LAMINA = 2.4

export const versoesDoBalcaoDeAtendimento = {
  // Sem vidro: a campainha, o livro de registro aberto e os folhetos do lado do público.
  aberto: comBalcao((c, cena, m) => {
    porBancada(c, cena, m)
    const y = m.degrau + 6
    const campainha = porNoLugar(c, cena, { x: 12, y, ang: 0 })
    campainha(elipse(0, 0, 3.2, 3), CORES_DO_BALCAO.escuro, { tabua: 0, bisel: 0.7, contorno: 0.28, semente: 40, projeta: SOB_A_COISA })
    campainha(elipse(0, 0, 2.5, 2.3), CROMADO, { tabua: 0, bisel: 2, contorno: 0.28, metal: 0.7, semente: 41 })
    campainha(elipse(0, 0, 0.6, 0.6), CROMADO, { tabua: 0, bisel: 0.4, contorno: 0.24, semente: 42 })
    porFolha(c, cena, { x: -14.2, y, ang: 0, a: 6.6, b: 4.8, sem: 44, linhas: 5 })
    porFolha(c, cena, { x: -0.8, y, ang: 0, a: 6.6, b: 4.8, sem: 46, linhas: 4 })
    cena.partes.push(c.peca(caixa(-8.1, y - 4.8, -6.9, y + 4.8, 0.4), liso(GRAFITE), { ...RENTE, alfa: 0.4, semente: 48 }))
    for (let i = 0; i < 3; i += 1) porNoLugar(c, cena, { x: m.a - 24 + i * 6.2, y, ang: 0 })(caixa(-2.6, -4.2, 2.6, 4.2, 0.3), liso(i === 1 ? PASTA_AZUL : i === 0 ? PAPEL_BRANCO : CINZA_CLARO), { tabua: 0, bisel: 0.4, contorno: 0.24, semente: 50 + i, projeta: SOB_A_COISA })
  }),
  // Fim do expediente: a persiana de aço desce até a testeira e na bancada só fica o telefone.
  fechado: comBalcao((c, cena, m) => {
    const { a, b, degrau } = m
    porTelefone(c, cena, { x: -a + 14, y: -b + 12, ang: 0.05 })
    const y0 = b - 6.4
    const y1 = b - 0.9
    cena.partes.push(c.peca(caixa(-a + 1, y0, a - 1, y1, 0.8), CORES_DO_BALCAO.persiana, {
      tabua: 0, bisel: 1.4, contorno: 0.34, semente: 40, projeta: { dist: 2, forca: 0.3, suave: 1.4 },
      textura: (_u, _v, _x, y, _p, s) => {
        s[3] += 0.07 * Math.cos(((y - y0) / 1.5) * Math.PI * 2)
      },
    }))
    const placa = porNoLugar(c, cena, { x: 0, y: degrau + 3.6, ang: 0 })
    placa(caixa(-9, -2.6, 9, 2.6, 0.5), liso(PAPEL_BRANCO), { tabua: 0, bisel: 0.4, contorno: 0.28, semente: 44, projeta: SOB_A_COISA })
    placa(capsula(-6, 0, 6, 0, 0.7), liso(TINTA_AZULADA), { ...RENTE, alfa: 0.8, semente: 45 })
    const xs = montantes(c, cena, m, ALTURA_DO_BALCAO + ALTURA_DO_VIDRO)
    const [pe, alto] = [b - 1.75 - ALTURA_DO_BALCAO, b - 1.75 - ALTURA_DO_BALCAO - ALTURA_DO_VIDRO]
    const naTela: PecaDaTela[] = [{
      forma: caixa(xs[0] + 1, alto, xs[xs.length - 1] - 1, pe + 1, 0.3), mat: CORES_DO_BALCAO.persiana,
      o: {
        tabua: 0, bisel: 0.4, contorno: 0.28, tom: 0.92, semente: 60,
        textura: (_u, _v, _x, y, _p, s) => {
          const t = (y - alto) / LAMINA
          s[3] += 0.1 * (0.5 - (t - Math.floor(t)))
        },
      },
    }, { forma: caixa(xs[0] - 1, alto - 3, xs[xs.length - 1] + 1, alto + 0.6, 0.8), mat: liso(GRAFITE), o: { tabua: 0, bisel: 0.8, contorno: 0.28, semente: 62 } }]
    soNaTresQuartos(c.peca, cena, 0.6, b + 0.6, naTela)
  }),
} as const satisfies VersoesDesenhadas
