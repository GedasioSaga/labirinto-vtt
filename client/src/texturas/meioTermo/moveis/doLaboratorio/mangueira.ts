/**
 * A MANGUEIRA (14/12/2026): borracha grossa cor de vinho, com o arame enrolado que se adivinha por baixo dela. A forma e a
 * luz são as do cano fino (`doFeixe/canoFino.ts`); aqui mora a pele de borracha e a sombra que ela faz no chão.
 */
import { cadeia, type Ponto } from '../formas'
import { ruido, SOMBRA_X, SOMBRA_Y, type MaterialDaPeca, type Sombra } from '../motor'
import type { Olhar, PecaNaVista } from '../tubosEmDuasVistas'
import { assentar, clarear, degrau, faixaClara, pintarTom, puxar, type TonsDoMetal } from '../doTubulao/chapa'
import { novoVistoNoCano, tuboNaTela } from '../doFeixe/canoFino'
import { quina } from '../doCorpoEmPe/chapaEmPe'
import type { Ponto3 } from '../doCorpoEmPe/corpo'

/** A borracha velha: vinho escuro, com o lombo rosado e fosco. */
export const BORRACHA: TonsDoMetal = {
  sombra: [0x4c, 0x38, 0x45],
  meio: [0x64, 0x44, 0x50],
  luz: [0x86, 0x60, 0x68],
  faixa: [0xa8, 0x86, 0x88],
}
const POEIRA = [0x74, 0x66, 0x6c] as const

export interface PedidoDaMangueira {
  readonly caminho: readonly Ponto3[]
  readonly raio: number
  readonly olhar: Olhar
  readonly mat: MaterialDaPeca
  readonly semente: number
  readonly k: number
  /** A sombra que ela faz no que está embaixo: quantos px está afastada. */
  readonly afastada?: number
}

export function mangueira(p: PedidoDaMangueira): PecaNaVista {
  const { raio, k } = p
  const kd = Math.sqrt(k)
  const tubo = tuboNaTela(p.caminho, raio, p.olhar)
  const v = novoVistoNoCano()
  const passo = 3.6 * kd
  return {
    forma: tubo.forma,
    mat: p.mat,
    o: {
      bisel: 0,
      contorno: 0.32,
      metal: 0,
      semente: p.semente,
      projeta: p.afastada === undefined ? undefined : { dist: p.afastada, forca: 0.36, suave: 1.6 * k },
      textura: (_u, _v, X, Y, peca, s) => {
        tubo.ler(X, Y, v)
        pintarTom(BORRACHA, v.direta, s)
        puxar(s, BORRACHA.faixa, 0.7 * faixaClara(Math.max(0, 1 - v.lombo), 1.7) * v.ganho)
        // O arame em espiral levanta a borracha só onde ela dobra: um fio fraco, de passo desigual, nunca anel atrás de anel.
        const volta = v.s / passo + (v.a / raio) * 0.22 + ruido(v.s * 0.04 + peca.sv, 1.3) * 2.4
        clarear(s, 1 - 0.08 * quina((volta - Math.round(volta)) * passo, 1.1 * kd) * degrau(-0.1, 0.4, ruido(v.s * 0.05, peca.su)))
        const suja = ruido(v.s * 0.06 + peca.su, v.a * 0.16)
        puxar(s, POEIRA, 0.4 * degrau(0.06, 0.4, suja) * degrau(-0.2, 0.5, v.direta))
        clarear(s, 1 + suja * 0.12)
        assentar(s)
      },
    },
  }
}

/** A sombra dela no chão, junto do corpo: `alto` = a que altura ela anda. */
export function sombraDaMangueira(caminho: readonly Ponto3[], raio: number, forca: number): Sombra {
  const pontos = caminho.map((p): Ponto => [p[0] + SOMBRA_X * (p[2] + raio), p[1] + SOMBRA_Y * (p[2] + raio)])
  return { forma: cadeia(pontos, raio), z: 0, suave: raio * 0.8, forca }
}
