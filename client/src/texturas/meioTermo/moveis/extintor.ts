/**
 * EXTINTOR visto de cima (lote M1 da Cidade viva, 28/12/2026): o cilindro vermelho em pé no suporte de chão, com a válvula, o
 * gatilho, o relógio de pressão e a mangueira dobrada do lado.
 *
 * Como lê de longe: uma bolinha vermelha com o ferro em cima. O vermelho é apagado, da mesma família do lacre. Material:
 * nenhum. As outras versões (na parede, caído, usado) moram em `versoes/extintorVersoes.ts`.
 */
import type { Rgb } from '../../ruido'
import { CROMADO, GRAFITE, naMedida, PAPEL_BRANCO, RENTE, SOB_A_COISA, VERDE_ACESO } from './apoioDaDelegacia'
import { ESCURO_NEUTRO, PRETO_FOSCO } from './apoioDaPericia'
import { levada, porNoLugar, type Lugar } from './apoioDosCaixotes'
import { soNaTresQuartos } from './apoioDoBanheiroModerno'
import { liso } from './apoioDosLivrosEPapeis'
import { G, type ContextoDoMovel, type MontarMovel } from './contexto'
import { cadeia, caixa, capsula, elipse, type Ponto } from './formas'
import { contato, type Cena } from './motor'
import { comMeioEm } from './varalDeBandeirinhas'

export const VERMELHO_DO_EXTINTOR: Rgb = [0xb2, 0x58, 0x4c]
const ALTURA = 0.46 * G

/** O extintor em pé, com o meio em `lugar`: o cilindro, a mangueira, a válvula, o gatilho e o relógio. */
export function porExtintor(c: ContextoDoMovel, cena: Cena, { x, y }: { readonly x: number; readonly y: number }): void {
  const P = c.peca
  const L = cena.partes
  const corpo = elipse(x, y, 5.4, 5.4)
  cena.sombras.push(contato(corpo, 0.34), { forma: corpo, z: ALTURA })
  L.push(
    P(cadeia([[x + 1, y - 1], [x + 4.6, y - 4], [x + 6.6, y - 0.6], [x + 6.2, y + 3.4]], 0.95), liso(PRETO_FOSCO), { tabua: 0, bisel: 0.7, contorno: 0.26, semente: 10, projeta: SOB_A_COISA }),
    P(corpo, liso(VERMELHO_DO_EXTINTOR), { tabua: 0, bisel: 3.4, contorno: 0.34, semente: 11 }),
    P(elipse(x, y, 2.4, 2.4), CROMADO, { tabua: 0, bisel: 0.9, contorno: 0.3, semente: 12 }),
    P(capsula(x - 0.6, y + 0.4, x - 5, y + 2.6, 0.95), liso(PRETO_FOSCO), { tabua: 0, bisel: 0.7, contorno: 0.28, semente: 13, projeta: SOB_A_COISA }),
    P(capsula(x - 0.4, y - 0.6, x - 5.2, y + 0.6, 0.6), CROMADO, { tabua: 0, bisel: 0.5, contorno: 0.32, semente: 14, projeta: SOB_A_COISA }),
    P(elipse(x + 1.2, y + 1.8, 1.25, 1.25), liso(PAPEL_BRANCO), { tabua: 0, bisel: 0.3, contorno: 0.34, semente: 15 }),
    P(elipse(x + 1.2, y + 1.6, 0.5, 0.5), liso(VERDE_ACESO), { ...RENTE, semente: 16 }),
  )
  // O rótulo, que só a 3/4 mostra.
  soNaTresQuartos(P, cena, x + 0.3, y + 5.6, [
    { forma: caixa(x - 3.4, y + 5.4 - ALTURA * 0.62, x + 3.4, y + 5.4 - ALTURA * 0.24, 0.4), mat: liso(PAPEL_BRANCO), o: { ...RENTE, contorno: 0.2, tom: 0.9, semente: 17 } },
    { forma: caixa(x - 2.2, y + 5.4 - ALTURA * 0.52, x + 2.2, y + 5.4 - ALTURA * 0.46, 0.2), mat: liso(VERMELHO_DO_EXTINTOR), o: { ...RENTE, semente: 18 } },
  ])
}

/** O extintor deitado, com o fundo à esquerda e a válvula à direita, no lugar dado. */
export function porDeitado(c: ContextoDoMovel, cena: Cena, lugar: Lugar, mangueira: readonly Ponto[]): void {
  const por = porNoLugar(c, cena, lugar)
  por(cadeia(mangueira, 0.85), liso(PRETO_FOSCO), { tabua: 0, bisel: 0.6, contorno: 0.26, semente: 20, projeta: SOB_A_COISA })
  const bico = mangueira[mangueira.length - 1]
  por(elipse(bico[0], bico[1], 1.5, 1.5), liso(GRAFITE), { tabua: 0, bisel: 0.7, contorno: 0.28, semente: 21 })
  const corpo = caixa(-12.6, -4.9, 6.4, 4.9, 4.2)
  cena.sombras.push({ forma: levada(corpo, lugar), z: 7, forca: 0.2 })
  por(corpo, liso(VERMELHO_DO_EXTINTOR), { tabua: 0, bisel: 3.6, contorno: 0.34, semente: 22, projeta: { dist: 3, forca: 0.4, suave: 1.8 } })
  por(caixa(-5.6, -3.2, 2, 2.8, 0.4), liso(PAPEL_BRANCO), { ...RENTE, contorno: 0.16, semente: 23 })
  for (let i = 0; i < 3; i += 1) por(capsula(-4.4, -1.8 + i * 1.7, i === 2 ? -1 : 0.8, -1.8 + i * 1.7, 0.3), liso([0x7c, 0x76, 0x72]), { ...RENTE, semente: 24 })
  por(caixa(6, -1.9, 9.4, 1.9, 0.6), CROMADO, { tabua: 0, bisel: 0.9, contorno: 0.32, semente: 25 })
  por(capsula(8.6, -1.2, 13, -3.6, 0.8), liso(PRETO_FOSCO), { tabua: 0, bisel: 0.6, contorno: 0.28, semente: 26, projeta: SOB_A_COISA })
  por(capsula(8.8, 0.6, 13.2, -0.8, 0.6), CROMADO, { tabua: 0, bisel: 0.5, contorno: 0.32, semente: 27, projeta: SOB_A_COISA })
}

export const comExtintor = (pegada: Ponto, desenhar: (c: ContextoDoMovel, cena: Cena, a: number, b: number) => void): MontarMovel => (c, cena) => {
  cena.corDoPiso = ESCURO_NEUTRO
  naMedida(c, cena, pegada, (daqui, a, b) => desenhar(c, daqui, a, b))
}

export const montarExtintor = comExtintor([0.3 * G, 0.3 * G], (c, cena, a, b) => {
  const base = caixa(-a + 0.6, -b + 0.6, a - 0.6, b - 0.6, 2.4)
  cena.sombras.push(contato(base, 0.3))
  // O meio da caixa fora do cilindro: na 3/4 o suporte fica no chão, e a frente sai vermelha.
  cena.partes.push(c.peca(comMeioEm(base, a - 1, b - 1), liso(GRAFITE), { tabua: 0, bisel: 0.9, contorno: 0.32, semente: 1 }))
  porExtintor(c, cena, { x: -0.2, y: -0.4 })
})
