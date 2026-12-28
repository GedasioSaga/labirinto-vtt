/** As versões da MESA DE ESCRITÓRIO (28/12/2026): a 1ª, arrumada, é o desenho de `../mesaDeEscritorio.ts`. */
import { ALTURA_DA_MESA, CINZA_CLARO, naMedida, PAPEL_BRANCO, PASTA_AZUL, PASTA_PARDA, PASTA_VERDE, PASTA_VERMELHA, porCaneca, porCaneta, porFolha, porLuminaria, porPasta, porTelefone, SOB_A_COISA, sobreOsPes, GRAFITE } from '../apoioDaDelegacia'
import { ESCURO_NEUTRO } from '../apoioDaPericia'
import { liso } from '../apoioDosLivrosEPapeis'
import { G, type ContextoDoMovel } from '../contexto'
import { caixa, elipse, poligono } from '../formas'
import { comMesa, CUPULA, LOUCA_AZUL, porBandeja, porCalendario } from '../mesaDeEscritorio'
import type { Cena } from '../motor'
import type { VersoesDesenhadas } from '.'

/** A folha amassada: a bola de papel com as dobras. */
function porBolinha(c: ContextoDoMovel, cena: Cena, x: number, y: number, sem: number): void {
  const bola = poligono(Array.from({ length: 9 }, (_, i) => {
    const r = 2.1 + 0.5 * Math.sin(i * 2.3 + sem)
    return [x + Math.cos((i / 9) * Math.PI * 2) * r, y + Math.sin((i / 9) * Math.PI * 2) * r] as const
  }))
  cena.partes.push(c.peca(bola, liso(PAPEL_BRANCO), { tabua: 0, bisel: 1, ruga: 2.2, contorno: 0.26, semente: sem, projeta: SOB_A_COISA }))
}

/** As pastas empilhadas, cada uma um pouco torta. */
function porMonte(c: ContextoDoMovel, cena: Cena, x: number, y: number, giro: number, sem: number): void {
  const cores = [PASTA_PARDA, PASTA_VERDE, PASTA_PARDA, PASTA_AZUL, PASTA_PARDA]
  cores.forEach((cor, i) => porPasta(c, cena, { x: x + Math.sin(i * 2.1 + sem) * 0.9 - i * 0.35, y: y + Math.cos(i * 1.7 + sem) * 0.8 - i * 0.35, ang: giro + Math.sin(i * 3.1 + sem) * 0.1, a: 7.4, b: 5.6, cor, sem: sem + i * 5 }))
}

/** A mesa em L: a parte de trás e o braço da esquerda, com o canto de dentro para quem senta. */
const EM_L = [1.8 * G, 1.6 * G] as const
/** Passa do meio da pegada: é no meio da caixa do tampo que a 3/4 vê com quem ele sobe. */
const FUNDO_DO_L = 0.84 * G
const BRACO_DO_L = 0.68 * G

export const versoesDaMesaDeEscritorio = {
  // Caso aberto há semanas: dois montes de pastas, folhas por todo lado, o café e as bolinhas de papel.
  cheiaDePapel: comMesa((c, cena, a, b) => {
    porTelefone(c, cena, { x: -a + 11, y: b - 10, ang: 0.14 })
    for (const [i, [x, y, ang]] of ([[-6, 8, 0.3], [9, 10.5, -0.22], [2, 3, 0.08], [-15, -1, -0.4], [19, 3, 0.5]] as const).entries()) porFolha(c, cena, { x, y, ang, a: 5.2, b: 7, sem: 20 + i, linhas: 8 })
    porMonte(c, cena, -a + 12, -b + 10, 0.06, 30)
    porMonte(c, cena, a - 12, -b + 10.5, -0.08, 60)
    porPasta(c, cena, { x: a - 12, y: b - 9, ang: 0.3, a: 7.4, b: 5.6, cor: PASTA_VERMELHA, sem: 90 })
    porCaneca(c, cena, { x: 6.6, y: -b + 7, ang: -0.6 }, LOUCA_AZUL)
    porCaneta(c, cena, { x: 4.4, y: 5, ang: -0.9 }, PASTA_AZUL)
    porBolinha(c, cena, -3, -b + 8, 3)
    porBolinha(c, cena, 15.5, b - 4.6, 8)
  }),
  // Só o tampo, com o passa-cabo no canto.
  vazia: comMesa((c, cena, a, b) => {
    const x = -a + 9
    const y = -b + 7
    cena.partes.push(c.peca(elipse(x, y, 2.6, 2.6), liso(GRAFITE), { tabua: 0, bisel: 0.7, contorno: 0.24, semente: 10 }), c.peca(elipse(x, y, 1.5, 1.5), liso([0x4a, 0x4c, 0x50]), { tabua: 0, bisel: 0, contorno: 0.2, semente: 11 }))
  }),
  emL: (c, cena) => {
    cena.corDoPiso = ESCURO_NEUTRO
    naMedida(c, cena, EM_L, (daqui, a, b) => {
      const canto = 6
      const tampo = poligono([[-a, -b], [a, -b], [a, -b + FUNDO_DO_L], [-a + BRACO_DO_L + canto, -b + FUNDO_DO_L], [-a + BRACO_DO_L, -b + FUNDO_DO_L + canto], [-a + BRACO_DO_L, b], [-a, b]])
      sobreOsPes(daqui, tampo, ALTURA_DA_MESA, [caixa(a - 3.5, -b + 3, a - 1.5, -b + FUNDO_DO_L - 2), caixa(-a + 3, b - 3.5, -a + BRACO_DO_L - 3, b - 1.5), caixa(-a + 2, -b + 2, -a + 6, -b + 6)])
      daqui.partes.push(
        c.peca(tampo, liso(GRAFITE), { tabua: 0, bisel: 0.8, contorno: 0.3, semente: 1 }),
        c.peca({ b: tampo.b, d: (x, y) => tampo.d(x, y) + 1.2 }, c.m.tampo, { tabua: 0, bisel: 0.7, contorno: 0.14, semente: 2 }),
      )
      porCalendario(c, daqui, { x: a - 24, y: -b + FUNDO_DO_L - 11.6, ang: 0 })
      porTelefone(c, daqui, { x: -a + 11, y: -b + 11, ang: -0.3 })
      porLuminaria(c, daqui, { x: -a + 27, y: -b + 6, ang: 0 }, [8, 7], CUPULA)
      porCaneca(c, daqui, { x: a - 7, y: -b + 7, ang: 0 }, CINZA_CLARO, true)
      porBandeja(c, daqui, { x: -a + BRACO_DO_L / 2, y: 6, ang: Math.PI / 2 })
      porPasta(c, daqui, { x: -a + BRACO_DO_L / 2 - 1, y: b - 13, ang: 0.12, a: 7.4, b: 5.6, cor: PASTA_PARDA, sem: 90 })
      porFolha(c, daqui, { x: -a + BRACO_DO_L / 2 + 4, y: b - 9, ang: -0.2, a: 5, b: 6.4, sem: 96, linhas: 7 })
    })
  },
} as const satisfies VersoesDesenhadas
