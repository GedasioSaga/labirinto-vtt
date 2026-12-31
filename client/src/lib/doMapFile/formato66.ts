/**
 * O FORMATO 66 DO MAPA (31/12/2026): os lugares do dieselpunk, com o estado, a hora e as chaminés; as peças novas de um lugar pronto (escada,
 * elevador, trilho e trem); os objetos do dieselpunk e as versões que os de antes ganharam, no mapa ou no corpo de um pino; e as cinco paredes
 * dele. O app de antes jogaria fora o lugar, o objeto, a versão ou o material que não conhece, sem aviso. Com o 66 ele abre só para leitura e avisa.
 */
import type { MapData } from '../../types/map'
import { ehDoDieselpunk, type TipoDePecaDoLugar } from '../../types/mapa/lugares'
import type { MaterialDaParede } from '../../types/mapa/paredes'
import { ehPecaDoDieselpunk } from '../mobilia/doMovelDaArteNova/ids'
import type { TipoMobilia } from '../mobilia/tipos'

export type MapaDoFormato66 = Pick<MapData, 'lugares' | 'props' | 'tokens'> & Partial<Pick<MapData, 'walls'>>

const PECAS_NOVAS: ReadonlySet<TipoDePecaDoLugar> = new Set<TipoDePecaDoLugar>(['escada', 'plataforma', 'trilho', 'trem'])

/** As versões que entraram com o dieselpunk nas peças que já existiam. */
export const VERSOES_DO_FORMATO_66: Readonly<Partial<Record<TipoMobilia, readonly string[]>>> = {
  arameFarpado: ['enferrujado', 'cortado'],
  armarioDeFerro: ['enferrujado', 'arrombado'],
  barreiraDeConcreto: ['dentes', 'lascada', 'partida'],
  bunkerDeConcreto: ['comSeteiras', 'arrombado'],
  cadinhoDeFundicao: ['rachado'],
  canoGrosso: ['vazandoOleo'],
  elevadorDeGrade: ['deCarga'],
  estatua: ['deco'],
  gerador: ['gasto', 'queimado'],
  guindasteDeTorre: ['enferrujado'],
  holofoteDeVigia: ['deBusca'],
  lampiao: ['posteApagado'],
  mesaDeComando: ['deUsina'],
  moto: ['comCarroLateral'],
  ouricoAntitanque: ['enferrujado', 'partido'],
  siloDeGraos: ['deAco', 'bateria'],
  tanqueDeCombustivel: ['rebitado', 'estourado'],
  torreDeResfriamento: ['deConcreto', 'rachada'],
}

const PAREDES_NOVAS: ReadonlySet<MaterialDaParede> = new Set<MaterialDaParede>(['concreto-rebitado', 'aco-rebitado', 'tijolo-com-fuligem', 'vidro-aramado', 'fachada-deco'])

const ehObjetoNovo = ({ mobilia, mobiliaVersao }: MapData['props'][number]): boolean =>
  ehPecaDoDieselpunk(mobilia) || (mobilia !== undefined && mobiliaVersao !== undefined && VERSOES_DO_FORMATO_66[mobilia]?.includes(mobiliaVersao) === true)

export const usaCampoDoFormato66 = ({ lugares, props, tokens, walls }: MapaDoFormato66): boolean =>
  (lugares ?? []).some((l) => ehDoDieselpunk(l.tipo) || l.pecas.some((p) => PECAS_NOVAS.has(p.tipo))) ||
  [...props, ...tokens.flatMap(({ corpo }) => corpo?.objeto ?? [])].some(ehObjetoNovo) ||
  (walls ?? []).some((w) => w.material !== undefined && PAREDES_NOVAS.has(w.material))
