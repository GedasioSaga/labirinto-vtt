/**
 * MARCA DE ARRASTO (lote M7 da Cidade viva, 28/12/2026): duas faixas de pó raspado, lado a lado, de algo pesado puxado pelo
 * chão. É a pista de que o corpo foi movido. SEM SANGUE: quem o quer põe o Sangue no chão por cima.
 *
 * Cada faixa é o piso limpo pelo peso (mais escuro), com riscos finos no sentido do puxão e o pó empurrado nas duas beiras. Na
 * saída (o lado direito da peça sem giro), o monte do que veio junto.
 *
 * REGRA DO TAMANHO: corre pelo lado maior e, esticada, ganha mais trecho, nunca faixa mais larga. RENTE AO CHÃO: sem altura e sem
 * sombra. Sem material no painel. As outras versões moram em `versoes/marcaDeArrastoVersoes.ts`.
 */
import { hash, type Rgb } from '../../ruido'
import { corredor, ESCURO_NEUTRO, faixa, type Corredor } from './apoioDaPericia'
import { macio, preso } from './apoioDasCordas'
import { liso } from './apoioDosLivrosEPapeis'
import type { ContextoDoMovel, MontarMovel } from './contexto'
import { elipseGirada } from './formas'
import { ruido, type Cena } from './motor'

/** O lado menor de partida, em casas. */
const GROSSURA = 0.6

/** O jeito da marca: as cores, onde estão as duas faixas e o quanto elas marcam. */
export interface Arrasto {
  readonly fundo: Rgb
  readonly beira: Rgb
  /** A cor dos torrões claros do monte. */
  readonly torrao: Rgb
  readonly forca: number
  /** Do meio da peça ao meio de cada faixa, e a meia largura delas (px). */
  readonly desvio: number
  readonly largura: number
  /** O quanto a faixa serpenteia (px). */
  readonly serpente: number
  /** Onde o puxão parou para descansar, de 0 a 1; vazio = de uma vez só. */
  readonly paradas: readonly number[]
  /** Quantos torrões ficam no monte da saída. */
  readonly monte: number
}

export const NA_POEIRA: Arrasto = { fundo: [0x55, 0x4b, 0x43], beira: [0xd6, 0xcb, 0xb4], torrao: [0x9c, 0x8e, 0x7a], forca: 0.6, desvio: 6.6, largura: 3.8, serpente: 0.9, paradas: [], monte: 9 }

/** Meio vão de cada parada, em px: o trecho em que o chão ficou como estava. */
const DESCANSO = 6.5

/** Quanto a faixa marca ali: entra aos poucos, e some onde o puxão parou. */
function presenca(q: Corredor, a: number, paradas: readonly number[]): number {
  const entrada = macio((a + q.meia) / (16 * q.k)) * macio((q.meia - a) / (5 * q.k))
  return paradas.reduce((v, p) => v * macio((Math.abs(a - (p * 2 - 1) * q.meia) - DESCANSO * q.k * 0.55) / (5 * q.k)), entrada)
}

/** O monte empurrado na ponta: torrões pequenos, mais juntos no meio da faixa. */
function porMonte(c: ContextoDoMovel, cena: Cena, q: Corredor, j: Arrasto, em: number, quantos: number, semente: number): void {
  for (const lado of [-1, 1]) {
    for (let i = 0; i < quantos; i += 1) {
      const h = (n: number): number => hash(i, n, semente + lado)
      const [x, y] = q.ponto(em - h(1) * 5.5 * q.k, lado * j.desvio * q.k + (h(2) - 0.5) * 2.2 * j.largura * q.k)
      const r = (0.45 + h(3) * 0.75) * q.k
      cena.partes.push(c.peca(elipseGirada(x, y, r * 1.35, r, h(4) * 3), liso(i % 3 === 0 ? j.torrao : j.fundo), { tabua: 0, bisel: 0.6 * r, contorno: 0.2, alfa: 0.92, luz: i % 3 === 0 ? 0 : 0.14, semente: semente + i }))
    }
  }
}

export function montarArrasto(j: Arrasto): MontarMovel {
  return (c, cena) => {
    cena.corDoPiso = ESCURO_NEUTRO
    const q = corredor(c, GROSSURA)
    const folga = (GROSSURA * c.g * q.k) / 2
    for (const lado of [-1, 1]) {
      const semente = 5 + lado
      const meio = (a: number): number => (lado * j.desvio + (ruido(a * 0.022 + semente, 1.7) + Math.sin(a * 0.05) * 0.3) * 2 * j.serpente) * q.k
      const largura = (sobra: number) => (a: number): number => (j.largura + sobra + ruido(a * 0.11 + semente * 3, sobra) * 1.5) * q.k
      const naBeira = faixa(q, -q.meia, q.meia, folga, meio, largura(1.5))
      const noFundo = faixa(q, -q.meia, q.meia, folga, meio, largura(0))
      cena.partes.push(
        c.peca(naBeira, liso(j.beira), {
          tabua: 0, bisel: 0, contorno: 0, suave: 1.6, semente: 10 + lado,
          textura: (_u, _v, x, y, p, s) => {
            const [a] = q.daqui(x, y)
            s[5] = 0.8 * j.forca * 1.2 * presenca(q, a, j.paradas) * preso(0.62 + ruido(x * 0.24 + p.su, y * 0.24 + p.sv) * 1.3, 0.05, 1)
          },
        }),
        c.peca(noFundo, liso(j.fundo), {
          tabua: 0, bisel: 0, contorno: 0, suave: 1.2, semente: 20 + lado,
          textura: (_u, _v, x, y, p, s) => {
            const [a, t] = q.daqui(x, y)
            // Os riscos correm com o puxão: finos de través, compridos ao longo.
            const risco = ruido(a * 0.02 + p.su, (t / q.k) * 1.25) + ruido(a * 0.05 + p.sv, (t / q.k) * 2.6) * 0.6
            s[3] += risco * 0.3
            s[5] = j.forca * presenca(q, a, j.paradas) * preso(0.86 + risco * 0.75, 0.2, 1.3)
          },
        }),
      )
    }
    for (const [i, p] of [...j.paradas, 1].entries()) porMonte(c, cena, q, j, (p * 2 - 1) * q.meia - (p === 1 ? 1.4 : DESCANSO * 0.7) * q.k, p === 1 ? j.monte : Math.ceil(j.monte / 2), 40 + i * 30)
  }
}

export const montarMarcaDeArrasto = montarArrasto(NA_POEIRA)
