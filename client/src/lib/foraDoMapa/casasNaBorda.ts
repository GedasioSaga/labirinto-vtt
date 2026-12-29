/**
 * AS CASAS DE PAREDES SOLTAS NA BORDA DO MAPA: que paredes andam juntas quando a borda passa por elas.
 *
 * Módulo puro, separado de `fora.ts` de propósito: o recorte da jogadora (`lib/nevoa/mapaAteABorda.ts`) lê daqui, e o recorte vai no
 * pacote do Worker do Lobby. `fora.ts` conhece as peças do editor, e com ele iam junto o React e o zustand (`lib/nuvem/pureza.test.ts`).
 */
import { type BordaDoMapa, bordaDoMapa, type Caixa, ladoDaCaixa, type LadoDaBorda } from '../../regras/bordaDoMapa'
import type { MapData, Wall } from '../../types/map'
import { distanciaAteParede } from '../caminhamento/malha'
import { pisoDe } from '../pisoDaEntidade'
import { FOLGA, gruposQueSeTocam, juntarCaixas } from './encostadas'
import type { PecaDeFora } from './fora'

/** A parede da sala e a do desenho andam com eles: não são linha própria. */
export const paredeSegueOutra = (parede: Wall): boolean => parede.regionId !== undefined || parede.desenhoId !== undefined

export const caixaDaParede = ({ x1, y1, x2, y2 }: Wall): Caixa => ({ minX: Math.min(x1, x2), minY: Math.min(y1, y2), maxX: Math.max(x1, x2), maxY: Math.max(y1, y2) })

interface ParedeSolta extends PecaDeFora {
  readonly parede: Wall
  readonly lado: LadoDaBorda
}

/** Pelos traços, e não pelas caixas: a caixa de uma parede em diagonal cobre a casa ao lado. */
function paredesEncostam({ parede: a }: ParedeSolta, { parede: b }: ParedeSolta): boolean {
  return distanciaAteParede({ x: a.x1, y: a.y1 }, { x: a.x2, y: a.y2 }, b) <= FOLGA
}

export interface CasasNaBorda {
  /** As paredes inteiras do lado de fora da casa que a borda corta. */
  readonly daCasaCortada: readonly PecaDeFora[]
  /** As paredes em cima da borda da casa que está toda do lado de fora. */
  readonly vaoJunto: readonly PecaDeFora[]
}

const SEM_CASAS: CasasNaBorda = { daCasaCortada: [], vaoJunto: [] }

/**
 * As paredes soltas que se encostam são UMA casa, e trazer só uma parte delas a desmancharia. Na casa que a borda corta,
 * as paredes que sobraram do lado de fora contam como cortadas. Na casa inteira do lado de fora com uma parede em cima
 * da borda, essa parede vai junto com as outras.
 *
 * Só parede com parede. A sala, o chão e o desenho ao lado da casa são peças próprias, e a ficha, o pino e o móvel de
 * dentro da casa cortada continuam FORA: esses o mestre traz, se quiser.
 */
export function casasNaBorda(walls: readonly Wall[], borda: BordaDoMapa): CasasNaBorda {
  const noMiolo = (x: number, y: number): boolean => x > FOLGA && y > FOLGA && x < borda.largura - FOLGA && y < borda.altura - FOLGA
  const paredes: ParedeSolta[] = []
  for (const parede of walls) {
    // A mesma conta de `longeDaBorda` (`fora.ts`), sem montar a peça: o recorte passa por aqui a cada parede que o mestre mexe.
    if (noMiolo(parede.x1, parede.y1) && noMiolo(parede.x2, parede.y2)) continue
    if (paredeSegueOutra(parede) || !Number.isFinite(parede.x1 + parede.y1 + parede.x2 + parede.y2)) continue
    const caixa = caixaDaParede(parede)
    paredes.push({ item: { kind: 'wall', id: parede.id }, piso: pisoDe(parede), caixa, parede, lado: ladoDaCaixa(borda, caixa) })
  }
  if (!paredes.some((peca) => peca.lado === 'fora')) return SEM_CASAS
  const daCasaCortada: PecaDeFora[] = []
  const vaoJunto: PecaDeFora[] = []
  for (const casa of gruposQueSeTocam(paredes, paredesEncostam)) {
    const alem = casa.filter((peca) => peca.lado === 'fora')
    if (alem.length === 0 || alem.length === casa.length) continue
    const lado = ladoDaCaixa(borda, casa.map((peca) => peca.caixa).reduce(juntarCaixas))
    if (lado === 'fora') vaoJunto.push(...casa.filter((peca) => peca.lado !== 'fora'))
    else daCasaCortada.push(...alem)
  }
  return { daCasaCortada, vaoJunto }
}

const NENHUMA: ReadonlySet<string> = new Set()
const CASAS_DE_FORA = new WeakMap<readonly Wall[], { readonly borda: BordaDoMapa; readonly ids: ReadonlySet<string> }>()

/**
 * As paredes em cima da borda que são de uma casa toda do lado de fora: o recorte da jogadora as deixa lá, com a casa
 * (`lib/nevoa/mapaAteABorda.ts`). Guardadas pela lista: a ficha andando não refaz a conta.
 */
export function paredesDaCasaDeFora(map: Pick<MapData, 'walls' | 'width' | 'height' | 'grid'>): ReadonlySet<string> {
  const borda = bordaDoMapa(map)
  const guardada = CASAS_DE_FORA.get(map.walls)
  if (guardada !== undefined && guardada.borda.largura === borda.largura && guardada.borda.altura === borda.altura) return guardada.ids
  const { vaoJunto } = casasNaBorda(map.walls, borda)
  const ids = vaoJunto.length === 0 ? NENHUMA : new Set(vaoJunto.map((peca) => peca.item.id))
  CASAS_DE_FORA.set(map.walls, { borda, ids })
  return ids
}
