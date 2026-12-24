import type { TipoMobilia } from '../../types/map'
import { ehMovelDoChao } from '../../lib/doMobilia/catalogo'
import type { Arranjo } from './arranjo'
import type { OpcoesDaArrumacaoNova } from './arrumacoesNovas'
import type { PecaPosta } from './colocacao'
import type { GradeDaSala } from './gradeDaSala'
import { idDaPeca } from './grupoDoQuarto'
import type { VarianteDoInterior } from './modelos'
import { ESSENCIAIS } from './regua/comodos'
import { salaApertada } from './salaApertada'

/*
 * A CELA APERTADA (24/12/2026, item 17; o caso do 3x3 com portas em paredes vizinhas): a arrumação de `arrumacaoCela.ts`
 * anda de casa em casa, e ali a casa da frente de uma porta mais a da outra não deixam 2 casas inteiras juntas em parede
 * nenhuma: a cela saía só com o balde. A cama cabe se a beira dela passar um palmo para dentro da casa da porta, sem
 * entrar no vão nem no arco. Aqui a CAMA ENTRA PRIMEIRO, no mundo (`salaApertada.ts`), e o resto depois, no que sobrou:
 * com o lado comprido na parede; senão, só com a cabeceira nela. Quando nem assim (a cama tem 1 de fundo, e o
 * banco, 0,7), é o banco de pedra que serve de cama (`docs/design/referencias-casas/cela.md` §2 A). Quem chama:
 * `arrumacaoCela.ts`.
 */

/** A cama deitada no desenho: as costas dela são o lado comprido, e a cabeceira fica à direita. */
const DEITADAS: ReadonlySet<TipoMobilia> = new Set<TipoMobilia>(['catreDeFerro'])

const deDeitar = ESSENCIAIS.cela[0]
/** A sala tem onde deitar (a mesma conta da régua). */
export const temOndeDeitar = (pecas: readonly PecaPosta[]): boolean => pecas.some((p) => deDeitar.serve(p.tipo))

/** Arruma a cela em que a de sempre não acha lugar para a cama; `null` = nem o banco de deitar cabe, ou a sala não tem porta. */
export function celaApertada(g: GradeDaSala, variante: VarianteDoInterior, o: OpcoesDaArrumacaoNova, sorte: () => number): Arranjo | null {
  const sala = salaApertada(g, o.epoca, sorte)
  if (sala === null || sala.portas === 0) return null
  const { pecas, por } = sala
  const cama = idDaCama(variante)
  const camas = camasDa(variante, o)
  const deitou = camas.some((tipo) => por(cama, tipo)) || camas.some((tipo) => DEITADAS.has(tipo) && por(cama, tipo, true)) || por(cama, 'bancoDePedra')
  if (!deitou) return null
  const presa: TipoMobilia = daMasmorra(variante) ? 'grilhoesDeParede' : 'corrente'
  if (o.epoca === 'medieval') por(idDaPeca(variante, presa), presa)
  if (o.epoca === 'medieval' || !por(idDaPeca(variante, 'vasoComPiaDeAco'), 'vasoComPiaDeAco')) por(idDaPeca(variante, 'baldeDeDejetos'), 'baldeDeDejetos')
  if (!daMasmorra(variante)) por(idDaPeca(variante, 'mesinhaDeCela'), 'mesinhaDeCela')
  return pecas.some((p) => p.peca === variante.principal) ? { pecas, faltou: [], variante: variante.id } : null
}

/** Na masmorra o foco são os grilhões, e a cama é a palha. */
const daMasmorra = (v: VarianteDoInterior): boolean => v.id === 'masmorra'
const idDaCama = (v: VarianteDoInterior): string => (daMasmorra(v) ? 'palha' : v.principal)

/** As camas da variante na riqueza da cena. */
function camasDa(v: VarianteDoInterior, o: OpcoesDaArrumacaoNova): TipoMobilia[] {
  const peca = v.pecas.find((p) => p.id === idDaCama(v))
  return (peca?.candidatos ?? []).filter((c) => (c.padroes === undefined || c.padroes.includes(o.padrao)) && !ehMovelDoChao(c.tipo) && c.tipo !== 'camaDeCasal').map((c) => c.tipo)
}
