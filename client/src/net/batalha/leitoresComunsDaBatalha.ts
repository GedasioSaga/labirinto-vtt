/**
 * Os validadores pequenos que todos os leitores de batalha do fio dividem: inteiro e id nos
 * tetos, lista item a item e os leitores curtos do `leitorTolerante`. Fase 3: saíram do
 * `protocoloDaBatalha.ts`.
 */

import { ehTextoAte as textoAte } from '../../lib/fio/validar'
import { ID_DA_BATALHA_MAX } from './mensagensDaBatalha'

export function inteiroAte(value: unknown, minimo: number, maximo: number): value is number {
  return typeof value === 'number' && Number.isInteger(value) && value >= minimo && value <= maximo
}

export function idOuNulo(value: unknown): value is string | null {
  return value === null || textoAte(value, 1, ID_DA_BATALHA_MAX)
}

/** Lista do fio, item a item; um item torto ou lista acima do teto recusa tudo. */
export function lerLista<T>(value: unknown, maximo: number, ler: (item: unknown) => T | null): T[] | null {
  if (!Array.isArray(value) || value.length > maximo) return null
  const lidos: T[] = []
  for (const item of value) {
    const lido = ler(item)
    if (lido === null) return null
    lidos.push(lido)
  }
  return lidos
}

/** Lista do fio em que o item torto sai sozinho (`torto` avisa); não ser lista, ou passar do teto, recusa tudo. */
export function lerListaSemOsTortos<T>(value: unknown, maximo: number, ler: (item: unknown) => T | null, torto: () => void): T[] | null {
  if (!Array.isArray(value) || value.length > maximo) return null
  const lidos: T[] = []
  for (const item of value) {
    const lido = ler(item)
    if (lido === null) torto()
    else lidos.push(lido)
  }
  return lidos
}

/** A lista vazia como torta (campo que, quando vem, traz ao menos um item). */
export function cheia<T>(lista: T[] | null): T[] | null {
  return lista === null || lista.length === 0 ? null : lista
}

/** Leitores curtos para o `leitorTolerante`: texto e inteiro nos tetos do fio (`null` = torto). */
export function lerTexto(minimo: number, maximo: number): (item: unknown) => string | null {
  return (item) => (textoAte(item, minimo, maximo) ? item : null)
}

export function lerInteiro(minimo: number, maximo: number): (item: unknown) => number | null {
  return (item) => (inteiroAte(item, minimo, maximo) ? item : null)
}
