/**
 * AJUDANTE DA FAMÍLIA "PERÍCIA" (lote M7 da Cidade viva, 28/12/2026): o que as dez peças da cena do crime dividem. As cores,
 * o CORREDOR das peças que esticam (a fita, as pegadas e a marca de arrasto correm pelo lado maior da pegada e ganham mais
 * trecho, nunca trecho maior) e as beiras irregulares do que é rente ao chão.
 *
 * O preto de perto (a borracha, a arma, a tinta do número) é um cinza escuro: o motor levanta o que passa do piso de luz, e com
 * o escuro da nogueira ele sairia marrom. Por isso cada cena daqui escreve `corDoPiso` com `ESCURO_NEUTRO`.
 *
 * Medidas e referências em `docs/planos/cidade-viva/lote-M7/LISTA.md`.
 */
import type { Rgb } from '../../ruido'
import { preso } from './apoioDasCordas'
import { G, type ContextoDoMovel } from './contexto'
import type { Forma, Ponto } from './formas'
import { contato, ruido, type Cena } from './motor'

export const AMARELO_DA_PERICIA: Rgb = [0xd8, 0xb4, 0x5a]
export const PRETO_FOSCO: Rgb = [0x45, 0x43, 0x41]
export const BRANCO_FOSCO: Rgb = [0xe4, 0xde, 0xd0]
export const VERMELHO_DO_LACRE: Rgb = [0xae, 0x54, 0x48]
export const ESCURO_NEUTRO: Rgb = [0x42, 0x40, 0x40]

/** O lugar das peças compridas: `a` anda pelo lado maior, a partir do meio, e `t` atravessa. */
export interface Corredor {
  readonly meia: number
  /** O tamanho das coisas do corredor: segue o lado MENOR, nunca o comprimento. */
  readonly k: number
  /** O giro de quem anda por ele. */
  readonly ang: number
  readonly ponto: (a: number, t: number) => Ponto
  readonly daqui: (x: number, y: number) => Ponto
}

const MENOR_ESCALA = 0.45
const MAIOR_ESCALA = 2.4

/** `grossura` = o lado menor de partida, em casas. */
export function corredor(c: Pick<ContextoDoMovel, 'w' | 'h' | 'hw' | 'hh'>, grossura: number): Corredor {
  const deitado = c.w >= c.h
  return {
    meia: deitado ? c.hw : c.hh,
    k: preso((deitado ? c.h : c.w) / (grossura * G), MENOR_ESCALA, MAIOR_ESCALA),
    ang: deitado ? 0 : Math.PI / 2,
    ponto: (a, t) => (deitado ? [a, t] : [-t, a]),
    daqui: (x, y) => (deitado ? [x, y] : [y, -x]),
  }
}

/** Uma faixa do corredor, de `de` a `ate`, com o meio e a meia largura mudando ao longo dele. `folga` = o quanto o meio e a largura passam da linha. */
export function faixa(q: Corredor, de: number, ate: number, folga: number, meio: (a: number) => number, meiaLargura: (a: number) => number): Forma {
  const cantos = [q.ponto(de, -folga), q.ponto(ate, folga)]
  return {
    b: [Math.min(cantos[0][0], cantos[1][0]), Math.min(cantos[0][1], cantos[1][1]), Math.max(cantos[0][0], cantos[1][0]), Math.max(cantos[0][1], cantos[1][1])],
    d(x, y) {
      const [a, t] = q.daqui(x, y)
      const lado = Math.abs(t - meio(preso(a, de, ate))) - meiaLargura(preso(a, de, ate))
      return Math.max(lado, de - a, a - ate)
    },
  }
}

/** A beira que não é de compasso: `amplitude` px para dentro e para fora. */
export function comBeira(f: Forma, amplitude: number, semente: number, escala = 0.21): Forma {
  const b = f.b
  return {
    b: [b[0] - amplitude, b[1] - amplitude, b[2] + amplitude, b[3] + amplitude],
    d: (x, y) => f.d(x, y) + ruido(x * escala + semente, y * escala - semente) * 2 * amplitude,
  }
}

/** A sombra do que está pousado no chão, com `altura` px. */
export function pousada(cena: Cena, forma: Forma, altura: number): void {
  cena.sombras.push(contato(forma, 0.3), { forma, z: altura })
}
