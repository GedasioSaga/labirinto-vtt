/**
 * PEGADAS NO CHÃO (lote M7 da Cidade viva, 28/12/2026): o rastro de passos que entra ou sai da cena, esquerda e direita. Sola
 * LISA de bota, sem desenho de tênis: serve à cidade de hoje e à medieval.
 *
 * REGRA DO TAMANHO: corre pelo lado maior da pegada e, esticada, ganha MAIS PASSOS, nunca passos maiores. O tamanho do pé e o vão
 * entre os dois seguem o lado menor. No barro, a sola vai se limpando: cada passo marca um pouco menos que o anterior.
 *
 * RENTE AO CHÃO: sem altura e sem sombra. Sem material no painel. As outras versões moram em `versoes/pegadasNoChaoVersoes.ts`.
 */
import type { Rgb } from '../../ruido'
import { comBeira, corredor, ESCURO_NEUTRO } from './apoioDaPericia'
import { preso } from './apoioDasCordas'
import { levada, porNoLugar, type Lugar, type Por } from './apoioDosCaixotes'
import { liso } from './apoioDosLivrosEPapeis'
import { G, type MontarMovel } from './contexto'
import { elipse, elipseGirada, poligono, uniao, type Forma } from './formas'
import { ruido } from './motor'

/** O lado menor de partida, em casas; o passo e o desvio do pé, em px. */
const GROSSURA = 0.5
const PASSO = 0.5 * G
const DESVIO = 4.9
const PARA_FORA = 0.13

/** A sola de bota do pé direito, com o calcanhar para trás (-x): a frente larga e o salto, separados pelo vão do arco. */
const SOLA = poligono([[-0.6, -2.1], [2, -3], [4.8, -3], [7, -2], [7.9, -0.2], [7.2, 1.7], [4.8, 2.8], [2, 2.5], [-0.8, 1.9]])
const SALTO = uniao(elipse(-5.2, 0, 2.5, 2.35), poligono([[-5, -2.3], [-2.8, -2.1], [-2.8, 2], [-5, 2.3]]))
export const BOTA: Forma = uniao(SOLA, SALTO)

/** O pé descalço direito: o calcanhar, a beira de fora, a almofada e os cinco dedos. */
export const DESCALCO: Forma = [
  elipse(-5, 0.1, 2.5, 2.1),
  elipseGirada(-0.8, 1.3, 4, 1.25, 0.05),
  elipseGirada(3, -0.1, 2.3, 2.9, 0.25),
  elipse(6.8, -2.1, 1.35, 1.15),
  elipse(7.1, -0.2, 0.85, 0.75),
  elipse(6.7, 1.15, 0.78, 0.7),
  elipse(6, 2.25, 0.7, 0.64),
  elipse(5, 3.05, 0.64, 0.6),
].reduce(uniao)

/** O que uma pegada recebe: onde pôr as peças, a forma já do lado certo e quanto ela marca (1 = o primeiro passo). */
export interface Pisada {
  readonly por: Por
  readonly pe: Forma
  readonly lugar: Lugar
  readonly forca: number
  readonly k: number
  readonly i: number
}

const espelhada = (f: Forma): Forma => ({ b: [f.b[0], -f.b[3], f.b[2], -f.b[1]], d: (x, y) => f.d(x, -y) })
const maior = (f: Forma, k: number): Forma => ({ b: [f.b[0] * k, f.b[1] * k, f.b[2] * k, f.b[3] * k], d: (x, y) => f.d(x / k, y / k) * k })

export function montarRastro(pe: Forma, pisar: (p: Pisada) => void): MontarMovel {
  return (c, cena) => {
    cena.corDoPiso = ESCURO_NEUTRO
    const q = corredor(c, GROSSURA)
    const passos = Math.max(1, Math.round((2 * q.meia) / (PASSO * q.k)))
    for (let i = 0; i < passos; i += 1) {
      const lado = i % 2 === 0 ? 1 : -1
      const [x, y] = q.ponto(-q.meia + ((i + 0.5) * 2 * q.meia) / passos, lado * DESVIO * q.k)
      const lugar: Lugar = { x, y, ang: q.ang + lado * PARA_FORA }
      pisar({ por: porNoLugar(c, cena, lugar), pe: maior(lado === 1 ? pe : espelhada(pe), q.k), lugar, forca: 1 - (0.32 * i) / Math.max(4, passos - 1), k: q.k, i })
    }
  }
}

const BARRO: Rgb = [0x54, 0x3f, 0x33]
const BARRO_SECO: Rgb = [0x7d, 0x63, 0x4e]
/** A beira que já secou, clara: sem ela, o barro tem o mesmo escuro do calçamento e do asfalto, e a pegada some. */
const BEIRA_SECA: Rgb = [0xb7, 0x97, 0x72]
/** Os torrões que caem da sola, em volta do pé (px). */
const TORROES: readonly (readonly [number, number, number])[] = [[-1.7, 3.6, 0.75], [9.4, 1.9, 0.6], [2.2, -4.4, 0.65], [-8.6, -1.2, 0.55]]

/** O barro que a sola larga: a beira já seca e clara, cheio por dentro dela, falhado no meio, com torrões em volta. */
export function deBarro({ por, pe, lugar, forca, k, i }: Pisada): void {
  const forma = comBeira(pe, 0.34 * k, 3.3 + i, 0.6)
  const noChao = levada(forma, lugar)
  // 29/12/2026: por baixo, a beira de barro seco, um pouco mais larga que a sola (o anel da pegada de poeira é o molde).
  por({ b: [pe.b[0] - 1.6 * k, pe.b[1] - 1.6 * k, pe.b[2] + 1.6 * k, pe.b[3] + 1.6 * k], d: (x, y) => pe.d(x, y) - 1.15 * k }, liso(BEIRA_SECA), {
    tabua: 0, bisel: 0, contorno: 0, suave: 1.3, semente: 80 + i,
    textura: (_u, _v, x, y, p, s) => {
      s[5] = 0.72 * forca * preso(0.6 + ruido(x * 0.32 + p.su, y * 0.32 + p.sv) * 1.3, 0.12, 1)
    },
  })
  por(forma, liso(BARRO), {
    tabua: 0, bisel: 0, contorno: 0, suave: 0.8, semente: 20 + i,
    textura: (_u, _v, x, y, p, s) => {
      const falha = ruido(x * 0.34 + p.su, y * 0.34 + p.sv)
      const beira = preso(1 + noChao.d(x, y) / (1.3 * k), 0, 1)
      s[3] += falha * 0.16 + beira * 0.05
      s[5] = 0.94 * forca * preso(0.84 + falha * 1.1 + beira * 0.4, 0.34, 1)
    },
  })
  TORROES.forEach(([x, y, r], j) => {
    if ((i + j) % 2 === 0) por(elipse(x * k, y * k, r * k * 1.2, r * k), liso(BARRO_SECO), { tabua: 0, bisel: 0.4 * k, contorno: 0.2, alfa: 0.9 * forca, semente: 60 + i * 4 + j })
  })
}

export const montarPegadasNoChao = montarRastro(BOTA, deBarro)
