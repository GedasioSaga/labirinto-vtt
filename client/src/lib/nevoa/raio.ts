/**
 * O RAIO DE VISÃO do recorte do jogador (`lib/fogFilter.ts`): o número ou a
 * função por ficha, e as marcas que viajam nele (noite, período da cena,
 * fichas cegas). Saiu do fogFilter sem mudar comportamento (Fase 3 do plano).
 */
import type { Periodo } from '../../types/map'
import { lerPeriodo } from '../periodo'

/**
 * Raio de visão do jogador: um número vale para todas as fichas dele; a
 * função dá o raio de CADA ficha (a emprestada enxerga com o raio do dono,
 * não com o de quem a joga).
 */
export type VisionRadius = number | ((tokenId: string) => number)

/**
 * NOITE NA CENA (Luz L2): o raio de cada ficha numa cena que está à noite
 * (`periodoDaCena`). Além do raio do período, o claro das luzes na linha de
 * visão chega, como numa cena escura (`darkVision`). Viaja junto do raio
 * porque é ele que todo recorte do host recebe (`tokenRadiusIn`): snapshot,
 * porta, item, tela da mesa — nenhum esquece a noite.
 */
export interface RaioDaNoite extends RaioDoPeriodo {
  readonly noite: true
  readonly periodo: 'noite'
}

/**
 * O PERÍODO DA CENA (Luz L3) também viaja no raio, pelo mesmo motivo: a luz
 * que acende sozinha (`Light.acesaEm`) só conta no período da cena, e todo
 * recorte do host já recebe o raio. Raio sem marca = período de
 * `periodoDaCena` sem sessão (o fixo da cena, ou dia).
 */
export interface RaioDoPeriodo {
  (tokenId: string): number
  readonly periodo: Periodo
}

/** Marca o raio de cada ficha como o de uma cena à noite. */
export function raioDaNoite(raio: (tokenId: string) => number): RaioDaNoite {
  return Object.assign((tokenId: string) => raio(tokenId), { noite: true as const, periodo: 'noite' as const })
}

/** Marca o raio de cada ficha com o período da cena (`periodoDaCena`); a noite liga o escuro (`raioDaNoite`). */
export function raioDoPeriodo(raio: (tokenId: string) => number, periodo: Periodo): RaioDoPeriodo {
  if (periodo === 'noite') return raioDaNoite(raio)
  return Object.assign((tokenId: string) => raio(tokenId), { periodo })
}

export function ehRaioDaNoite(raio: VisionRadius): boolean {
  return typeof raio === 'function' && 'noite' in raio && raio.noite === true
}

/** O período marcado no raio; sem marca (ou marca torta), `undefined`. */
export function periodoDoRaio(raio: VisionRadius): Periodo | undefined {
  return typeof raio === 'function' && 'periodo' in raio ? lerPeriodo(raio.periodo) : undefined
}

/**
 * CEGUEIRA (característica da ficha, protótipo aprovado em 23/11/2026): as
 * fichas cegas viajam no raio, como o período, porque todo recorte do host já
 * o recebe (`tokenRadiusIn`). O recorte divide o raio delas por 2 (`radiusOf`)
 * e manda como onda quem está até o raio normal e não saiu (`PlayerMapView.ondas`).
 */
export interface MarcaDaCegueira {
  readonly cegas: ReadonlySet<string>
}

/** Marca no raio as fichas cegas. Muda e devolve a própria função: só para o raio recém-montado. */
export function comCegueira<F extends (tokenId: string) => number>(raio: F, cegas: ReadonlySet<string>): F & MarcaDaCegueira {
  return Object.assign(raio, { cegas })
}

/** As fichas cegas marcadas no raio; sem marca (ou marca torta), nenhuma. */
const NENHUMA_CEGA: ReadonlySet<string> = new Set()

export function cegasDoRaio(raio: VisionRadius): ReadonlySet<string> {
  if (typeof raio !== 'function' || !('cegas' in raio) || !(raio.cegas instanceof Set)) return NENHUMA_CEGA
  const cegas = new Set<string>()
  for (const id of raio.cegas.values()) if (typeof id === 'string') cegas.add(id)
  return cegas
}

/**
 * LIMITE DA VISÃO (22/12/2026, item 31): o cego por condição vê no máximo até aqui, em px, faça a Sala ou a luz o que
 * fizer. Viaja no raio, como a cegueira. Ficha sem limite não entra.
 */
export interface MarcaDoLimite {
  readonly limites: ReadonlyMap<string, number>
}

/** Marca no raio o limite de cada ficha. Muda e devolve a própria função: só para o raio recém-montado. */
export function comLimiteDaVisao<F extends (tokenId: string) => number>(raio: F, limites: ReadonlyMap<string, number>): F & MarcaDoLimite {
  return Object.assign(raio, { limites })
}

const SEM_LIMITE: ReadonlyMap<string, number> = new Map()

/** Os limites marcados no raio; sem marca (ou marca torta), nenhum. */
export function limitesDoRaio(raio: VisionRadius): ReadonlyMap<string, number> {
  if (typeof raio !== 'function' || !('limites' in raio) || !(raio.limites instanceof Map)) return SEM_LIMITE
  const limites = new Map<string, number>()
  for (const [id, limite] of raio.limites) if (typeof id === 'string' && typeof limite === 'number' && limite >= 0) limites.set(id, limite)
  return limites
}

/** O raio de cada olho de mentira é o da ficha de verdade dele, com a marca do período (a noite) e o limite da visão preservados. */
export function raioPelaFichaDeVerdade(raio: VisionRadius, deVerdade: ReadonlyMap<string, string>): VisionRadius {
  if (typeof raio === 'number') return raio
  const porFicha = (tokenId: string): number => raio(deVerdade.get(tokenId) ?? tokenId)
  const periodo = periodoDoRaio(raio)
  const comPeriodo = periodo === undefined ? porFicha : raioDoPeriodo(porFicha, periodo)
  const limites = new Map(limitesDoRaio(raio))
  if (limites.size === 0) return comPeriodo
  for (const [deMentira, id] of deVerdade) {
    const limite = limites.get(id)
    if (limite !== undefined) limites.set(deMentira, limite)
  }
  return comLimiteDaVisao(comPeriodo, limites)
}
