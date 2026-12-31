/**
 * O FORMATO 71 DO MAPA (31/12/2026): os lugares do frostpunk, com a neve e a força do calor; os objetos do frostpunk e as versões geladas que os
 * de antes ganharam, no mapa ou no corpo de um pino; as cinco paredes dele; e a neve no telhado da Sala. O app de antes jogaria fora o que não
 * conhece, sem aviso. Com o 71 ele abre só para leitura e avisa.
 */
import type { MapData } from '../../types/map'
import { ehDoFrostpunk } from '../../types/mapa/lugares'
import type { MaterialDaParede } from '../../types/mapa/paredes'
import { ehPecaDoFrostpunk } from '../mobilia/doMovelDaArteNova/ids'
import type { TipoMobilia } from '../mobilia/tipos'

export type MapaDoFormato71 = Pick<MapData, 'lugares' | 'props' | 'tokens'> & Partial<Pick<MapData, 'walls' | 'regions'>>

/** As versões que entraram com o frostpunk nas peças que já existiam. */
export const VERSOES_DO_FORMATO_71: Readonly<Partial<Record<TipoMobilia, readonly string[]>>> = {
  arvoreSeca: ['comGelo'],
  balaoDeCesto: ['deExploracao'],
  carroBatido: ['soterrado'],
  esteiraDeCarga: ['congelada'],
  estatua: ['congelada'],
  estufaDeVidro: ['comHorta', 'congelada'],
  lampiao: ['gasComNeve', 'gasApagado'],
  pilhaDeMinerio: ['carvaoComNeve'],
  posteDeAltoFalantes: ['comGelo'],
  tendaMilitar: ['comNeve', 'enfermaria'],
  torreDeVigia: ['comNeve', 'caida'],
  treno: ['deCacadores'],
}

const PAREDES_NOVAS: ReadonlySet<MaterialDaParede> = new Set<MaterialDaParede>(['ferro-com-gelo', 'madeira-com-neve', 'tijolo-congelado', 'vidro-embacado', 'muralha-de-gelo'])

const ehObjetoNovo = ({ mobilia, mobiliaVersao }: MapData['props'][number]): boolean =>
  ehPecaDoFrostpunk(mobilia) || (mobilia !== undefined && mobiliaVersao !== undefined && VERSOES_DO_FORMATO_71[mobilia]?.includes(mobiliaVersao) === true)

export const usaCampoDoFormato71 = ({ lugares, props, tokens, walls, regions }: MapaDoFormato71): boolean =>
  (lugares ?? []).some((l) => ehDoFrostpunk(l.tipo)) ||
  [...props, ...tokens.flatMap(({ corpo }) => corpo?.objeto ?? [])].some(ehObjetoNovo) ||
  (walls ?? []).some((w) => w.material !== undefined && PAREDES_NOVAS.has(w.material)) ||
  (regions ?? []).some((r) => r.room?.telhado?.neve !== undefined)
