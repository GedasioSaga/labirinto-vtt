/**
 * AS MOLDURAS DAS FICHAS (22/12/2026, item 33; `types/mapa/visualDasFichas.ts`): o catálogo, a leitura do arquivo e do fio,
 * e a moldura que cada ficha mostra. Pura: a mesma no mestre e no jogador.
 */
import { limitarNaFaixa, type Faixa } from '../regras/faixa'
import type { MapData, Token } from '../types/map'
import type { FichasNaCena, IdDaMoldura, MolduraDaFicha, MolduraNaTela } from '../types/mapa/visualDasFichas'
import { ehNumeroFinito, isRecord } from './fio/validar'

/** %, da largura do anel. */
export const GROSSURA_DA_MOLDURA: Faixa = { minimo: 60, maximo: 160, padrao: 100 }
/** %, de quanto o personagem sai do anel. */
export const SAIDA_DO_ANEL: Faixa = { minimo: 0, maximo: 100, padrao: 0 }

export interface MolduraDoCatalogo {
  readonly id: IdDaMoldura
  readonly nome: string
}

export const MOLDURAS: readonly MolduraDoCatalogo[] = [
  { id: 'latao', nome: 'Latão' },
  { id: 'ferro', nome: 'Ferro' },
  { id: 'ouro', nome: 'Ouro' },
  { id: 'madeira', nome: 'Madeira' },
  { id: 'osso', nome: 'Osso' },
  { id: 'corda', nome: 'Corda' },
  { id: 'pedra', nome: 'Pedra' },
  { id: 'rubi', nome: 'Rubi' },
]

export function ehMoldura(valor: unknown): valor is IdDaMoldura {
  return MOLDURAS.some((moldura) => moldura.id === valor)
}

/** A escolha de uma ficha; `null` = torta ou ausente. */
export function lerMoldura(valor: unknown): MolduraDaFicha | null {
  if (!isRecord(valor)) return null
  const naoSai = valor.sai === false ? { sai: false as const } : {}
  if (valor.id === undefined) return valor.sai === false ? { sai: false } : null
  if (valor.id !== 'nenhuma' && !ehMoldura(valor.id)) return null
  return { id: valor.id, ...naoSai }
}

/** A moldura pronta que chega pela rede; `null` = o aro liso. */
export function lerMolduraNaTela(valor: unknown): MolduraNaTela | null {
  if (!isRecord(valor) || !ehMoldura(valor.id) || !ehNumeroFinito(valor.grossura) || !ehNumeroFinito(valor.sai)) return null
  return { id: valor.id, grossura: limitarNaFaixa(valor.grossura, GROSSURA_DA_MOLDURA), sai: limitarNaFaixa(valor.sai, SAIDA_DO_ANEL) }
}

/** A ficha do arquivo: moldura torta sai, e as marcas de fio (`molduraNaTela`, `segundaBarra`) saem sempre. Sem nada disso, a MESMA ficha. */
export function fichaComMolduraDoArquivo(token: Token): Token {
  if (!Object.hasOwn(token, 'moldura') && !Object.hasOwn(token, 'molduraNaTela') && !Object.hasOwn(token, 'segundaBarra')) return token
  const { moldura: bruta, molduraNaTela: _doFio, segundaBarra: _barraDoFio, ...resto } = token
  const moldura = lerMoldura(bruta)
  return moldura === null ? resto : { ...resto, moldura }
}

/** O mapa com a escolha da ficha; `null` tira o campo (volta à da cena). Nada mudou: o MESMO mapa. */
export function mapaComMoldura(map: MapData, tokenId: string, moldura: MolduraDaFicha | null): MapData {
  const alvo = map.tokens.find((t) => t.id === tokenId)
  if (alvo === undefined || (alvo.moldura?.id === moldura?.id && alvo.moldura?.sai === moldura?.sai)) return map
  const { moldura: _antes, ...resto } = alvo
  const nova: Token = moldura === null ? resto : { ...resto, moldura }
  return { ...map, tokens: map.tokens.map((t) => (t.id === tokenId ? nova : t)) }
}

function molduraPronta(cena: FichasNaCena, id: IdDaMoldura | 'nenhuma' | undefined, sai: boolean): MolduraNaTela | null {
  if (id === undefined || id === 'nenhuma') return null
  return { id, grossura: cena.grossura ?? GROSSURA_DA_MOLDURA.padrao, sai: sai ? (cena.sai ?? SAIDA_DO_ANEL.padrao) : 0 }
}

/** A moldura que a ficha mostra; `null` = o aro liso. Cena sem o campo ou desligada: sempre `null`. */
export function molduraDaFicha(cena: FichasNaCena | undefined, token: Pick<Token, 'moldura'>): MolduraNaTela | null {
  if (cena === undefined || !cena.ligado) return null
  return molduraPronta(cena, token.moldura?.id ?? cena.moldura, token.moldura?.sai !== false)
}

/** A da cena, sem olhar a escolha da ficha (a ficha disfarçada usa esta). */
export function molduraDaCena(cena: FichasNaCena | undefined): MolduraNaTela | null {
  return molduraDaFicha(cena, {})
}

export function mesmaMoldura(a: MolduraNaTela | null, b: MolduraNaTela | null): boolean {
  return a === b || (a !== null && b !== null && a.id === b.id && a.grossura === b.grossura && a.sai === b.sai)
}
