/**
 * O QUE UMA CONDIÇÃO FAZ NA FICHA (22/12/2026, item 31; `EfeitoNaFicha`): a leitura tolerante de `CondicaoPropria.naFicha` e
 * a conta de quem está com ela (visão, tamanho e luz), a mesma no recorte, no passo e no editor. Sem store nem React.
 */
import { limitarComPasso, type Faixa } from '../../regras/faixa'
import { noPassoDeMeia } from '../../regras/movimento/leitura'
import type { CondicaoPropria, Light, LuzDoItem, MapData, Token } from '../../types/map'
import type { EfeitoNaFicha } from '../../types/mapa/movimento'
import { ehNumeroFinito, isRecord } from '../fio/validar'
import { luzDoItemLida } from '../luzDoItem'
import type { Personagem } from '../personagem'
import type { PastilhasDasFichas } from './pastilhas'

/** Até onde a ficha vê, em casas. */
export const FAIXA_DA_VISAO_DA_CONDICAO: Faixa = { minimo: 0.5, maximo: 20, padrao: 3 }
/** Quantas vezes o tamanho da ficha. */
export const FAIXA_DO_TAMANHO_DA_CONDICAO: Faixa = { minimo: 0.25, maximo: 4, padrao: 1 }
export const PASSO_DO_TAMANHO_DA_CONDICAO = 0.05

/** Parte torta sai sozinha; sem parte nenhuma = `undefined` (só a pastilha, como antes). */
export function lerEfeitoNaFicha(valor: unknown): EfeitoNaFicha | undefined {
  if (!isRecord(valor)) return undefined
  const visao = noPassoDeMeia(valor.visao, FAIXA_DA_VISAO_DA_CONDICAO)
  const tamanho = ehNumeroFinito(valor.tamanho) ? limitarComPasso(valor.tamanho, FAIXA_DO_TAMANHO_DA_CONDICAO, PASSO_DO_TAMANHO_DA_CONDICAO) : undefined
  const luz = luzDoItemLida(valor.luz)
  if (visao === null && tamanho === undefined && luz === undefined) return undefined
  return { ...(visao === null ? {} : { visao }), ...(tamanho === undefined ? {} : { tamanho }), ...(luz === undefined ? {} : { luz }) }
}

/** O que as condições fazem numa ficha, já somado. */
export interface EfeitoDaFicha {
  visao?: number
  tamanho?: number
  luzes: readonly LuzDoItem[]
}

/** Por id de ficha; quem não tem efeito não entra. */
export type EfeitosDasFichas = ReadonlyMap<string, EfeitoDaFicha>

/** Até onde cada ficha vê no máximo, em px do mundo, para o raio do recorte (`comLimiteDaVisao`). Quem não tem limite não entra. */
export function limitesDaVisao(efeitos: EfeitosDasFichas | undefined, grid: number): ReadonlyMap<string, number> {
  const limites = new Map<string, number>()
  for (const [id, { visao }] of efeitos ?? []) if (visao !== undefined) limites.set(id, visao * grid)
  return limites
}

/** O efeito de uma pastilha: o da criada pelo mestre, ou o de fábrica pelo id. NEUTRO até a frente F1 ligar. */
export function efeitoDaPastilha(_pastilha: Pick<CondicaoPropria, 'id' | 'naFicha'>): EfeitoNaFicha | undefined {
  return undefined
}

/** `undefined` = nada a mudar (cena desligada ou ninguém com efeito). NEUTRO até a frente F1 ligar. */
export function efeitosDasFichasDoMapa(_map: Pick<MapData, 'tokens' | 'efeitosNasFichas'>, _pastilhas: PastilhasDasFichas | undefined): EfeitosDasFichas | undefined {
  return undefined
}

/** As fichas com o tamanho da condição. Sem efeito, a MESMA lista. NEUTRO até a frente F1 ligar. */
export function tokensComOsEfeitos(tokens: Token[], _efeitos: EfeitosDasFichas | undefined): Token[] {
  return tokens
}

/** As luzes que as condições acendem nas fichas. NEUTRO até a frente F1 ligar. */
export function luzesDosEfeitos(_tokens: readonly Token[], _efeitos: EfeitosDasFichas | undefined, _grid: number): readonly Light[] {
  return []
}

/** O mapa para o recorte, com tamanho e luzes. Sem efeito, o MESMO mapa. NEUTRO até a frente F1 ligar. */
export function mapaComOsEfeitos(map: MapData, _efeitos: EfeitosDasFichas | undefined): MapData {
  return map
}

/** Atalho do host, com o que `world.rpg` traz. NEUTRO até a frente F1 ligar. */
export function efeitosNoMundo(
  _map: MapData,
  _rpg: { personagens: readonly Personagem[]; condicoesCriadas?: readonly CondicaoPropria[] } | undefined,
): EfeitosDasFichas | undefined {
  return undefined
}
