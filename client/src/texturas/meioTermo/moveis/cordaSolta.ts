/**
 * CORDA SOLTA NO CHÃO de cima com volume (arte nova de 22/12/2026, item 16): um pedaço de corda de cânhamo largado no
 * convés, no cais, no porão ou na obra. Corre num S aberto, dá um laço frouxo no meio e acaba numa ponta desfiada; a
 * outra ponta tem a falcaça escura.
 *
 * O que lê a 25% de zoom é a linha clara que se cruza uma vez. De perto, a torção dos três cordões
 * (`apoioDasCordas.ts`).
 *
 * Quando o mestre aumenta a peça, o laço e a grossura ficam do mesmo tamanho e só as pernas do S crescem: corda grande é
 * corda comprida, e não corda grossa. Menor que o tamanho de partida, ela encolhe por igual, para o laço caber. Corre pelo
 * lado maior da pegada.
 *
 * Sem material no painel: o cânhamo é fixo, como o das cordas enroladas. As outras versões moram em
 * `versoes/cordaSoltaVersoes.ts`.
 */
import { criarCorda, desfiar, porCordaNoChao, porFiapos, type Corda, type PontoDaCorda } from './apoioDasCordas'
import { G, type ContextoDoMovel, type MontarMovel } from './contexto'
import type { Cena } from './motor'

/** A altura da corda deitada, em casas: é a da sombra dela. */
export const ALTURA_DA_CORDA_SOLTA = 0.05
/** O tamanho de partida, em casas. */
export const PEGADA_DA_CORDA_SOLTA = [2.2, 1.2] as const
/** A corda tem 0,096 casa de grossura; um cordão a cada 4,7 px ainda se lê a 64 px por casa. */
const RAIO = 2.7
const ESPACO = 4.7
/** A falcaça: de onde a onde ela vai, em raios desde a ponta. */
const FALCACA = [0.9, 3.6] as const

/** A pegada como a corda a vê: sempre deitada. De pé, a peça é a mesma, girada um quarto de volta. */
export interface PegadaDaCorda {
  readonly hw: number
  readonly hh: number
  /** Quanto a peça encolhe por igual abaixo do tamanho de partida (nunca aumenta a grossura). */
  readonly k: number
  /** Um ponto pela meia pegada (`fx`, `fy`: o que estica) mais um tanto em px (`dx`, `dy`: o que não estica). */
  readonly em: (fx: number, fy: number, dx?: number, dy?: number, z?: number) => PontoDaCorda
}

export function pegadaDaCorda(c: ContextoDoMovel): PegadaDaCorda {
  const deitada = c.w >= c.h
  const [hw, hh] = deitada ? [c.hw, c.hh] : [c.hh, c.hw]
  const k = Math.min(1, (2 * hw) / (PEGADA_DA_CORDA_SOLTA[0] * G), (2 * hh) / (PEGADA_DA_CORDA_SOLTA[1] * G))
  return {
    hw,
    hh,
    k,
    em: (fx, fy, dx = 0, dy = 0, z = 0) => {
      const [x, y] = [fx * hw + dx * k, fy * hh + dy * k]
      return deitada ? [x, y, z] : [-y, x, z]
    },
  }
}

/** A corda de cânhamo pelo caminho, com a falcaça no começo. */
export function cordaDoChao(c: ContextoDoMovel, k: number, pontos: readonly PontoDaCorda[], semente: number): Corda {
  return criarCorda(pontos, { raio: RAIO * k, espaco: ESPACO * k, semente, giro: c.giro, falcacas: [[FALCACA[0] * RAIO * k, FALCACA[1] * RAIO * k]] })
}

/** Põe a corda no chão com a ponta do fim desfiada. */
export function largar(c: ContextoDoMovel, cena: Cena, corda: Corda, semente: number): void {
  const { ponto, rumo } = corda.no(corda.comprimento)
  porFiapos(c, cena, corda, semente + 1)
  desfiar(c, cena, ponto, rumo, corda.raio, semente)
  porCordaNoChao(c, cena, corda, ALTURA_DA_CORDA_SOLTA)
}

export const montarCordaSolta: MontarMovel = (c, cena) => {
  const { k, em } = pegadaDaCorda(c)
  const corda = cordaDoChao(c, k, [
    em(-0.93, 0.7),
    em(-0.86, 0.1),
    em(-0.62, -0.5),
    em(-0.3, -0.62),
    // O laço: desce para a direita, dá a volta por cima e cruza o próprio caminho.
    em(0, 0, 4, -6),
    em(0, 0, 13, 8),
    em(0, 0, 26, 3),
    em(0, 0, 28, -12),
    em(0, 0, 17, -20, 0.2),
    em(0, 0, 6, -13, 1),
    em(0, 0, 2, 4, 0.3),
    em(0.12, 0.62, 2, 0),
    em(0.42, 0.78),
    em(0.7, 0.5),
    em(0.8, -0.2),
  ], 41)
  largar(c, cena, corda, 43)
}
