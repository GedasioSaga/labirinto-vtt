import { ehMovelDoChao } from '../../../lib/doMobilia/catalogo'
import type { TipoMobilia } from '../../../types/map'
import { posicaoValida, type RetanguloGirado } from '../../posicaoValida'
import { casasDoBloco, contextoDaGrade, pecaNoMundo, type PecaPosta } from '../colocacao'
import { faixaLivre } from '../faixaLivre'
import { BIT_DO_LADO, LADOS, type GradeDaSala } from '../gradeDaSala'
import { comParedeAtras, encostada } from './movelDeApoio'
import { ehMovelDeApoio, naPegada } from './superficies'

/*
 * A VARA DE PRESUNTOS (23/12/2026, item 15): a arrumação da loja a pendura por cima do balcão, e ela cobre o tampo inteiro:
 * não sobra onde pôr a balança e as moedas. Com as coisas em cima ligadas, ela vai para uma parede livre, sem cobrir nada
 * (nem o banquinho de quem vende) e fora do caminho da porta. Sem parede, ela sai: o balcão é para vender.
 */

const VARA: TipoMobilia = 'varaDePendurar'

/** As peças, com cada vara que estava sobre um móvel na parede livre mais perto dela, ou fora da sala. */
export function varasNaParede(g: GradeDaSala, pecas: readonly PecaPosta[], fixos: readonly RetanguloGirado[]): PecaPosta[] {
  const cobre = (q: PecaPosta): boolean => q.tipo === VARA && pecas.some((m) => ehMovelDeApoio(m.tipo) && naPegada(m, q))
  if (!pecas.some(cobre)) return [...pecas]
  const out = pecas.filter((q) => !cobre(q))
  for (const vara of pecas.filter(cobre)) {
    const nova = paredeMaisPerto(g, vara, [...out.filter((q) => !ehMovelDoChao(q.tipo)), ...fixos])
    if (nova !== null) out.push(nova)
  }
  return out
}

function paredeMaisPerto(g: GradeDaSala, vara: PecaPosta, outras: readonly RetanguloGirado[]): PecaPosta | null {
  const cx = contextoDaGrade(g)
  if (cx === null) return null
  const { reservada } = faixaLivre(g)
  const longe = (q: PecaPosta): number => Math.hypot(q.x - vara.x, q.y - vara.y)
  let melhor: PecaPosta | null = null
  for (let l = 0; l < g.linhas; l += 1)
    for (let c = 0; c < g.colunas; c += 1)
      for (const lado of LADOS) {
        if ((g.encosto[l * g.colunas + c] & BIT_DO_LADO[lado]) === 0) continue
        const col = { ...encostada(VARA, lado, c, l), peca: vara.peca }
        const casas = casasDoBloco(g, col.pos)
        if (casas === null || casas.some((i) => g.dentro[i] === 0 || reservada[i] === 1) || !comParedeAtras(g, col, lado)) continue
        const nova = pecaNoMundo(g, col)
        if ((melhor === null || longe(nova) < longe(melhor)) && posicaoValida(nova, { ...cx, outras: [...outras] }).ok) melhor = nova
      }
  return melhor
}
