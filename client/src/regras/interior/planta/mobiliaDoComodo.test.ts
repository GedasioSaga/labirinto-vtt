import { expect, it } from 'vitest'
import { mulberry32 } from '../../../lib/dados3d/acaso'
import type { Epoca, PadraoDaZona } from '../../../types/mapa/epoca'
import { casaPlanejada, type CasaPlanejada, type PortaDaRua } from './casaPlanejada.fixture'
import { casasComMovel, REGUA_DA_DENSIDADE } from './mobiliaDoComodo'

/*
 * A RÉGUA DO CÔMODO COM AS ARRUMAÇÕES (20/12/2026). As arrumações das referências (`arrumacoes.ts`: a sala, o quarto,
 * a cozinha...) não leem as peças de apoio nem a quantidade Pouca que `mobiliarOComodo` usa para trazer o cômodo à
 * régua de densidade, e o robô dos móveis da planta (`planta.moveis.robo.test.ts`, 200 sementes) caiu de 96,6% para
 * 92,3% dos cômodos na régua (894 de 11.567 fora; 209 quartos `catreNoCanto` medievais pobres de 8x5 e 9x5 com 18% a
 * 20%, 101 cozinhas `fogoLargo` ricas e 82 jantares `conversa` modernos acima de 45%). Aqui, as casas das 8 primeiras
 * sementes do robô (a mesma porta, as 10 casas de cada): sala, quarto, cozinha e jantar na régua em 95% ou mais.
 */

const USOS = new Set<string>(['quarto', 'salaDeEstar', 'jantar', 'cozinha'])
const RIQUEZAS: readonly PadraoDaZona[] = ['pobre', 'medio', 'rico']
const SEMENTES = 8
/** A meta do robô (P5.1). */
const DENTRO_DA_REGUA = 0.95

/** As 10 casas do robô dos móveis na semente `s` (a mesma ordem de sorteio da porta). */
function casasDoRobo(s: number): (CasaPlanejada | null)[] {
  const sorte = mulberry32(s * 3571)
  const epoca: Epoca = s % 2 === 0 ? 'medieval' : 'moderno'
  const porta = (W: number, H: number): PortaDaRua => {
    const aresta = Math.floor(sorte() * 4)
    const comprimento = aresta % 2 === 0 ? W : H
    return { aresta, casa: 1 + Math.floor(sorte() * (comprimento - 2)) }
  }
  const casas: (CasaPlanejada | null)[] = []
  for (const p of RIQUEZAS) {
    casas.push(casaPlanejada('10x8', 10, 8, porta(10, 8), epoca, p, s))
    casas.push(casaPlanejada('18x12', 18, 12, porta(18, 12), epoca, p, s))
    casas.push(casaPlanejada('31x15', 31, 15, { aresta: 2, casa: 15 }, 'medieval', p, s))
  }
  casas.push(casaPlanejada('31x15 pobre moderno', 31, 15, { aresta: 2, casa: 15 }, 'moderno', 'pobre', s))
  return casas
}

/** Os cômodos medidos e os fora da régua (a conta do robô: as casas com móvel que barra ÷ as casas do cômodo). */
function medir(casa: CasaPlanejada, fora: string[]): number {
  const R = REGUA_DA_DENSIDADE
  let n = 0
  for (const cm of casa.aplicada.comodos) {
    const c = casa.planta.comodos[cm.indice]
    if (!USOS.has(c.comodo.uso)) continue
    n += 1
    const d = casasComMovel(cm.recorte, cm.arranjo.pecas).size / c.casas.length
    if (d < R.minima || (d > R.maxima && c.casas.length > R.pequenoAte)) fora.push(`${casa.nome} ${c.comodo.uso}/${cm.arranjo.variante ?? ''}/${cm.arranjo.arrumacao ?? 'peca a peca'} ${c.casas.length} casas ${(d * 100).toFixed(0)}%`)
  }
  return n
}

it(`as casas das ${SEMENTES} primeiras sementes do robô dos móveis: sala, quarto, cozinha e jantar na régua em 95% ou mais`, () => {
  const fora: string[] = []
  let n = 0
  for (let s = 1; s <= SEMENTES; s += 1) for (const casa of casasDoRobo(s)) if (casa !== null) n += medir(casa, fora)
  expect(1 - fora.length / Math.max(1, n), `${fora.length} de ${n} fora: ${fora.slice(0, 12).join(' | ')}`).toBeGreaterThanOrEqual(DENTRO_DA_REGUA)
}, 120_000)
