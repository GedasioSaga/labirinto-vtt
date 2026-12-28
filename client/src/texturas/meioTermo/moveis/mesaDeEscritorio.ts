/**
 * MESA DE ESCRITÓRIO vista de cima (lote M1 da Cidade viva, 28/12/2026): a mesa de quem investiga. O tampo de laminado com a
 * fita de borda escura, o risque-rabisque no lugar de quem senta (embaixo), o telefone de gancho, a bandeja de papéis, a
 * luminária de braço e o copo de canetas. Sem computador: essa é a `mesaComComputador`.
 *
 * Como lê de longe: um retângulo de madeira clara com a folha branca no meio e a cúpula verde da luminária. Esticada, o tampo
 * cresce e as coisas guardam o tamanho. Material: `tampo`. As outras versões moram em `versoes/mesaDeEscritorioVersoes.ts`.
 */
import type { Rgb } from '../../ruido'
import {
  ALTURA_DA_MESA, CINZA_CLARO, CROMADO, GRAFITE, naFrente, naMedida, PAPEL_BRANCO, PASTA_AZUL, porCaneca, porCaneta, porFolha, porLuminaria, porTelefone, RENTE, SOB_A_COISA, SOB_A_FOLHA,
  sobreOsPes, TINTA_AZULADA,
} from './apoioDaDelegacia'
import { ESCURO_NEUTRO } from './apoioDaPericia'
import { porNoLugar, type Lugar } from './apoioDosCaixotes'
import { liso, noLugar, tingir, traco } from './apoioDosLivrosEPapeis'
import { G, type ContextoDoMovel, type MontarMovel } from './contexto'
import { caixa, menos, type Forma, type Ponto } from './formas'
import type { Cena } from './motor'

export const PEGADA_DA_MESA: Ponto = [1.6 * G, 0.8 * G]
export const CUPULA: Rgb = [0x6c, 0x8a, 0x78]
export const LOUCA_AZUL: Rgb = [0x7a, 0x90, 0xa0]

/** O tampo com a fita de borda, os dois pés de painel e as três gavetas à direita, que só a 3/4 mostra inteiras. */
export function porTampo(c: ContextoDoMovel, cena: Cena, tampo: Forma, a: number, b: number): void {
  sobreOsPes(cena, tampo, ALTURA_DA_MESA, [caixa(-a + 1.5, -b + 3, -a + 3.5, b - 2), caixa(a - 25, -b + 3, a - 1.5, b - 1.5)])
  cena.partes.push(
    c.peca(tampo, liso(GRAFITE), { tabua: 0, bisel: 0.8, contorno: 0.3, semente: 1 }),
    c.peca({ b: tampo.b, d: (x, y) => tampo.d(x, y) + 1.2 }, c.m.tampo, { tabua: 0, bisel: 0.7, contorno: 0.14, semente: 2 }),
  )
  for (const [i, z] of [0.82, 0.55, 0.28].entries()) naFrente(c, cena, [a - 17, a - 9], b - 0.4, 1.3, ALTURA_DA_MESA * z, CROMADO, 5 + i)
}

/** O risque-rabisque: o mês em quadradinhos, sem número, e dois dias riscados. */
export function porCalendario(c: ContextoDoMovel, cena: Cena, lugar: Lugar): void {
  const [a, b] = [14, 8.6]
  const por = porNoLugar(c, cena, lugar)
  por(caixa(-a - 1.3, -b - 1.3, a + 1.3, b + 1.3, 0.8), liso([0x66, 0x5e, 0x58]), { tabua: 0, bisel: 0.5, contorno: 0.24, semente: 10, projeta: SOB_A_FOLHA })
  por(caixa(-a, -b, a, b, 0.2), liso(PAPEL_BRANCO), {
    ...RENTE, contorno: 0.12, semente: 11,
    textura: noLugar(lugar, (px, py, s, escala) => {
      if (py < -b + 3.4) {
        if (Math.abs(px + a - 6) < 4) tingir(s, TINTA_AZULADA, traco(py + b - 1.9, 0.6, escala) * 0.7)
        return
      }
      const [col, lin] = [(px + a) / 4, (py + b - 3.4) / 2.76]
      tingir(s, TINTA_AZULADA, Math.max(traco((col - Math.round(col)) * 4, 0.2, escala), traco((lin - Math.round(lin)) * 2.76, 0.2, escala)) * 0.42)
      const dia = Math.floor(col) + Math.floor(lin) * 7
      if (dia === 9 || dia === 17) tingir(s, [0xa8, 0x62, 0x56], traco(Math.abs(px + a - (Math.floor(col) + 0.5) * 4) - Math.abs(py + b - 3.4 - (Math.floor(lin) + 0.5) * 2.76), 0.34, escala) * 0.8)
    }),
  })
}

/** A bandeja de dois lados, com papéis empilhados fora do esquadro. */
export function porBandeja(c: ContextoDoMovel, cena: Cena, lugar: Lugar): void {
  const por = porNoLugar(c, cena, lugar)
  por(caixa(-8.4, -6.4, 8.4, 6.4, 1.1), liso(GRAFITE), { tabua: 0, bisel: 0.8, contorno: 0.28, semente: 20, projeta: SOB_A_COISA })
  por(caixa(-7.4, -5.4, 7.4, 6.4, 0.7), liso([0x4e, 0x52, 0x56]), { ...RENTE, contorno: 0.16, semente: 21 })
  porFolha(c, cena, { x: lugar.x - 0.6, y: lugar.y + 0.2, ang: lugar.ang + 0.05, a: 6.2, b: 4.6, sem: 22 })
  porFolha(c, cena, { x: lugar.x + 0.5, y: lugar.y + 0.5, ang: lugar.ang - 0.03, a: 6.2, b: 4.6, sem: 23, linhas: 5 })
  por(menos(caixa(-8.4, -6.4, 8.4, 6.4, 1.1), caixa(-7.2, -5.2, 7.2, 9, 0.8)), liso(GRAFITE), { tabua: 0, bisel: 0.5, contorno: 0.2, semente: 25 })
}

export const comMesa = (desenhar: (c: ContextoDoMovel, cena: Cena, a: number, b: number) => void): MontarMovel => (c, cena) => {
  cena.corDoPiso = ESCURO_NEUTRO
  naMedida(c, cena, PEGADA_DA_MESA, (daqui, a, b) => {
    porTampo(c, daqui, caixa(-a, -b, a, b, 1.6), a, b)
    desenhar(c, daqui, a, b)
  })
}

export const montarMesaDeEscritorio = comMesa((c, cena, a, b) => {
  porTelefone(c, cena, { x: -a + 11.5, y: -b + 11, ang: -0.06 })
  porCalendario(c, cena, { x: 0, y: b - 11.6, ang: 0 })
  porCaneta(c, cena, { x: 7.6, y: b - 8.6, ang: -0.5 }, PASTA_AZUL)
  porBandeja(c, cena, { x: a - 11.5, y: -b + 9.6, ang: 0 })
  porCaneca(c, cena, { x: -a + 25.4, y: -b + 6.6, ang: 0 }, CINZA_CLARO, true)
  porLuminaria(c, cena, { x: 13.5, y: -b + 5.6, ang: 0 }, [-9.5, 4], CUPULA)
  porCaneca(c, cena, { x: a - 9.4, y: b - 9, ang: 0.5 }, LOUCA_AZUL)
})
