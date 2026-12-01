/**
 * EMPURRAR ESTÁTUAS NO MAPA (pedido de 19/11, feito em 01/12): quais objetos do
 * mapa são estátuas que andam agora. Fica separado de `noMapa.ts` porque o
 * recorte do jogador (`lib/fogFilter.ts`) o lê, e `noMapa.ts` puxa a colisão
 * (`lib/moveValidation.ts`), que já puxa o recorte: o import daria volta.
 */
import type { Desafio, MapData } from '../../types/map'
import type { EstatuasDoPuzzle, EstatuasNoMapa } from '../tipos'
import { estatuasDoPuzzle } from './estatuas'

/** O selo do fio pelo qual a jogadora empurra uma estátua do mapa (como o `fechadura:<wallId>` das portas). */
export const PREFIXO_DO_SELO_DA_ESTATUA = 'estatuas:'

export function seloDaEstatua(propId: string): string {
  return `${PREFIXO_DO_SELO_DA_ESTATUA}${propId}`
}

/** O objeto da estátua pelo selo; `null` = não é selo de estátua. */
export function estatuaDoSelo(desafioId: string): string | null {
  if (!desafioId.startsWith(PREFIXO_DO_SELO_DA_ESTATUA)) return null
  const propId = desafioId.slice(PREFIXO_DO_SELO_DA_ESTATUA.length)
  return propId === '' ? null : propId
}

/** As estátuas do catálogo de objetos (`lib/mobilia/pecasNovas.ts`): a ficha do puzzle as lista primeiro. */
export const TIPOS_DE_ESTATUA: readonly string[] = ['estatua', 'estatuaEquestre', 'estatuaDeCavalo', 'estatuaDeCavaloSemPedestal', 'estatuaDeBesta', 'estatuaEncapuzada']

/** A placa de pressão do catálogo: a ficha a lista primeiro entre as marcas. */
export const TIPOS_DE_MARCA: readonly string[] = ['placaDePressao']

export type EstatuasNoMapaLidas = EstatuasDoPuzzle & { noMapa: EstatuasNoMapa }

export interface GaleriaNoMapa {
  desafio: Desafio
  estatuas: EstatuasNoMapaLidas
}

/** As galerias no mapa deste mapa: desafios de puzzle com as estátuas no mapa ligadas. */
export function galeriasNoMapa(map: Pick<MapData, 'desafios'>): GaleriaNoMapa[] {
  const galerias: GaleriaNoMapa[] = []
  for (const desafio of map.desafios ?? []) {
    if (desafio.minigame.jogo !== 'puzzle') continue
    const estatuas = estatuasDoPuzzle(desafio.minigame.puzzle)
    if (estatuas === null || estatuas.noMapa === undefined) continue
    galerias.push({ desafio, estatuas: { ...estatuas, noMapa: estatuas.noMapa } })
  }
  return galerias
}

/** A galeria NÃO RESOLVIDA que tem a estátua `propId`; `null` = a estátua não anda (nenhuma, ou já resolvida). */
export function galeriaDaEstatua(map: Pick<MapData, 'desafios'>, propId: string): GaleriaNoMapa | null {
  for (const galeria of galeriasNoMapa(map)) {
    if (galeria.desafio.progressoDoPuzzle?.resolvido != null) continue
    if (galeria.estatuas.noMapa.estatuas.some((e) => e.propId === propId)) return galeria
  }
  return null
}

/** Todas as estátuas das galerias no mapa, andando ou já paradas (resolvida): o editor acompanha o deslize delas. */
export function idsDasEstatuasNoMapa(map: Pick<MapData, 'desafios'>): ReadonlySet<string> {
  const ids = new Set<string>()
  for (const galeria of galeriasNoMapa(map)) for (const estatua of galeria.estatuas.noMapa.estatuas) ids.add(estatua.propId)
  return ids
}

/**
 * As estátuas que andam agora, para o recorte do jogador (`Prop.empurravel`):
 * `'puxar'` quando a galeria também deixa puxar. A galeria resolvida para de andar.
 */
export function estatuasQueAndam(map: Pick<MapData, 'desafios'>): ReadonlyMap<string, 'empurrar' | 'puxar'> {
  const andam = new Map<string, 'empurrar' | 'puxar'>()
  for (const galeria of galeriasNoMapa(map)) {
    if (galeria.desafio.progressoDoPuzzle?.resolvido != null) continue
    for (const estatua of galeria.estatuas.noMapa.estatuas) if (!andam.has(estatua.propId)) andam.set(estatua.propId, galeria.estatuas.puxar ? 'puxar' : 'empurrar')
  }
  return andam
}
