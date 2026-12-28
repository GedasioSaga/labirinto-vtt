/**
 * PÓRTICO DETECTOR DE METAIS visto de cima (lote M1 da Cidade viva, 28/12/2026): os dois painéis em pé, a travessa com o visor
 * em cima deles e, no chão, o tapete de borracha com a seta de quem entra. A medida de fora de um pórtico de verdade é de 0,9 m;
 * o daqui tem 1,4 casa, para a ficha de uma casa passar entre os postes.
 *
 * Como lê de longe: dois postes claros ligados por uma barra, com o tapete escuro no meio. LIGADO, a luzinha verde acende no
 * visor e nas beiras dos postes: é por ela que os jogadores sabem que ele apita. O clarão vermelho de quando alguém passa é da
 * tela (`components/detector/`), não daqui. Material: `metal`.
 */
import type { Rgb } from '../../ruido'
import { CINZA_CLARO, GRAFITE, naMedida, RENTE, SOB_O_ALTO, VERDE_ACESO } from './apoioDaDelegacia'
import { ESCURO_NEUTRO, PRETO_FOSCO } from './apoioDaPericia'
import { soNaTresQuartos, type PecaDaTela } from './apoioDoBanheiroModerno'
import { liso } from './apoioDosLivrosEPapeis'
import { G, type MontarMovel } from './contexto'
import { caixa, poligono, type Ponto } from './formas'
import { contato } from './motor'
import { comMeioEm } from './varalDeBandeirinhas'

const PEGADA: Ponto = [1.4 * G, 0.5 * G]
const ALTURA = 1.42 * G
/** A largura do poste e da travessa (px). */
const POSTE = 8.6
const TRAVESSA = 7.4
const LUZ_APAGADA: Rgb = [0x5a, 0x66, 0x5c]

export const comPortico = (ligado: boolean): MontarMovel => (c, cena) => {
  cena.corDoPiso = ESCURO_NEUTRO
  naMedida(c, cena, PEGADA, (daqui, a, b) => {
    const P = c.peca
    const L = daqui.partes
    const luz = liso(ligado ? VERDE_ACESO : LUZ_APAGADA)
    const brilho = ligado ? { luz: 0.22, contorno: 0.16 } : { contorno: 0.16 }
    // O tapete, com a borda e a seta para o norte.
    const tapete = caixa(-a + POSTE + 1.2, -b + 0.8, a - POSTE - 1.2, b - 0.8, 1)
    // O meio da caixa fora da travessa: na 3/4 o tapete fica no chão, e não sobe com ela.
    L.push(P(comMeioEm(tapete, 0, 8), liso([0x70, 0x72, 0x74]), { tabua: 0, bisel: 0.6, contorno: 0.24, semente: 1, textura: (_u, _v, _x, y, _p, s) => { s[3] += 0.035 * Math.cos(y * 2.1) } }))
    for (const y of [-b + 3, b - 3.8]) L.push(P(caixa(-a + POSTE + 3, y, a - POSTE - 3, y + 0.8), liso([0xc4, 0xb4, 0x7c]), { ...RENTE, alfa: 0.8, semente: 2 }))
    L.push(P(poligono([[0, 2.6], [4.4, 7.4], [1.5, 7.4], [1.5, 9.4], [-1.5, 9.4], [-1.5, 7.4], [-4.4, 7.4]]), liso(CINZA_CLARO), { ...RENTE, alfa: 0.75, semente: 3 }))
    for (const lado of [-1, 1]) {
      const [x0, x1] = lado < 0 ? [-a, -a + POSTE] : [a - POSTE, a]
      const poste = caixa(x0, -b, x1, b - 0.6, 1.6)
      daqui.sombras.push(contato(poste, 0.34), { forma: poste, z: ALTURA })
      L.push(
        P(poste, c.m.metal, { tabua: 0, bisel: 1.4, contorno: 0.32, metal: 0.2, semente: 10 + lado }),
        P(caixa(x0 + 2, -b + 2, x1 - 2, b - 2.6, 0.8), liso(CINZA_CLARO), { tabua: 0, bisel: 0.5, contorno: 0.18, semente: 12 + lado }),
      )
      // A coluna de luzes na face de dentro: de cima, um fio na beira do vão.
      const xl = lado < 0 ? x1 - 1.1 : x0 + 0.1
      L.push(P(caixa(xl, -b + 2.4, xl + 1, b - 3, 0.4), luz, { tabua: 0, bisel: 0.2, ...brilho, semente: 14 + lado }))
    }
    // A travessa do alto, com o visor voltado para quem vigia.
    const travessa = caixa(-a + POSTE - 0.2, -TRAVESSA / 2 - 2, a - POSTE + 0.2, TRAVESSA / 2 - 2, 0.8)
    daqui.sombras.push({ forma: travessa, z: ALTURA + 3, solta: true, forca: 0.24 })
    L.push(
      P(travessa, c.m.metal, { tabua: 0, bisel: 1.4, contorno: 0.32, metal: 0.24, semente: 20, projeta: SOB_O_ALTO }),
      P(caixa(-14, -4.8, 14, 0.8, 0.8), liso(GRAFITE), { tabua: 0, bisel: 0.5, contorno: 0.26, semente: 21 }),
      P(caixa(-12.6, -4, 3.4, 0, 0.4), liso(PRETO_FOSCO), { ...RENTE, contorno: 0.16, semente: 22 }),
    )
    // As cinco luzinhas do visor (a primeira é a de ligado) e a barra de sinal.
    for (let i = 0; i < 5; i += 1) L.push(P(caixa(-11.4 + i * 2.8, -3, -9.6 + i * 2.8, -1, 0.3), ligado && i < 2 ? luz : liso(LUZ_APAGADA), { tabua: 0, bisel: 0.2, ...(i < 2 ? brilho : { contorno: 0.14 }), semente: 23 + i }))
    L.push(P(caixa(6, -3.6, 11.6, -0.4, 1.4), luz, { tabua: 0, bisel: 0.7, ...brilho, contorno: 0.26, semente: 30 }))
    // De frente, na 3/4: a coluna de luzes em cada poste.
    const naTela = [-1, 1].flatMap((lado) => Array.from({ length: 7 }, (_, i): PecaDaTela => {
      const [x, y] = [lado * (a - POSTE / 2), b - 0.6 - ALTURA * (0.16 + i * 0.12)]
      return { forma: caixa(x - 1.1, y - 2, x + 1.1, y + 2, 0.7), mat: luz, o: { tabua: 0, bisel: 0.4, ...brilho, semente: 40 + i } }
    }))
    soNaTresQuartos(P, daqui, 0, b + 0.4, naTela)
  })
}

export const montarPorticoDetector = comPortico(false)
