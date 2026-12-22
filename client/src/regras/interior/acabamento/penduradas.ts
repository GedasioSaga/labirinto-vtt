import { ehMovelDeCimaDaMesa } from '../../../lib/doMobilia/catalogo'
import type { TipoMobilia } from '../../../types/map'
import type { PecaPosta } from '../colocacao'
import type { GradeDaSala } from '../gradeDaSala'
import { conferirNoMundo } from '../naFace'
import { doTampoAoMundo, naPegada, tampoNoMundo } from './superficies'

/*
 * AS PENDURADAS (22/12/2026, item 15): o catálogo marca como "de cima" também o que pende do teto ou da parede (a vara, o
 * aro de caça, o espelho). Elas não pousam no tampo: o móvel só com uma delas está vazio, e elas ocupam lugar.
 */

const PENDEM: ReadonlySet<TipoMobilia> = new Set<TipoMobilia>(['varaDePendurar', 'aroDeCaca', 'suporteDeFunis', 'espetoDaLareira', 'espelhoRedondo', 'espelhoRetangular'])
const VARA: TipoMobilia = 'varaDePendurar'
/** Quanto a vara ainda cobre da beira do dono, em casas: pendurada rente, sem um vão que a solte do balcão. */
const VARA_SOBRE_A_BEIRA = 0.03

export const pende = (peca: Pick<PecaPosta, 'tipo'>): boolean => PENDEM.has(peca.tipo)

/** A peça está POSTA num tampo: a do acabamento e as que a arrumação põe na mesa (o prato, a balança). */
export const pousaNoTampo = (peca: Pick<PecaPosta, 'tipo' | 'emCima'>): boolean => peca.emCima === true || (ehMovelDeCimaDaMesa(peca.tipo) && !pende(peca))

/**
 * A vara cobre o tampo inteiro do balcão: não sobra onde pôr a balança e as moedas. Ela vai para a beira do dono (o norte
 * do desenho), em cima de onde ele fica. Sem lugar ali (a parede logo atrás), ela sai: o balcão é para vender.
 */
export function varasNaBeiraDoDono(g: GradeDaSala, pecas: readonly PecaPosta[]): PecaPosta[] {
  return pecas.flatMap((q) => {
    if (q.tipo !== VARA) return [q]
    const balcao = pecas.find((m) => m !== q && tampoNoMundo(m) !== null && naPegada(m, q))
    if (balcao === undefined) return [q]
    const recuo = balcao.altura / 2 + q.altura / 2 - VARA_SOBRE_A_BEIRA * g.lado
    const nova = { ...q, ...doTampoAoMundo(balcao, { x: 0, y: -recuo }) }
    const conferida = conferirNoMundo(g, [nova], [false], []).pecas[0]
    return conferida !== undefined && conferida.x === nova.x && conferida.y === nova.y ? [nova] : []
  })
}
