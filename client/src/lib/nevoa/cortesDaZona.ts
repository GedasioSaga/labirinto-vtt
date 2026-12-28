/**
 * OS CORTES DA ZONA OCULTA, guardados: a ficha andando não muda as listas do mapa nem as zonas, e a lista cortada tem de voltar a
 * MESMA. Módulo sem import de valor (saiu de `zonaComoChao.ts` em 27/12/2026): o juiz do passo também corta, e aqui não há ciclo.
 */
import type { ConcealZone } from '../../types/map'

/** Recortes guardados por lista; passou disso, descarta o mais antigo (zona nova a cada edição, então é raro). */
const MAX_CORTES_POR_LISTA = 8

/**
 * O corte de uma lista do mapa (ou outra conta sobre ela), guardado pela referência dela e pelas zonas: a ficha andando não muda
 * nenhuma das duas, e a lista cortada tem de voltar a MESMA, senão o contorno do chão e o "só o que mudou" refazem tudo a cada passo.
 */
export function cortesPorLista<T, R = T[]>(): (lista: T[], chave: string, cortar: (lista: T[]) => R) => R {
  const guardados = new WeakMap<T[], Map<string, R>>()
  return (lista, chave, cortar) => {
    let cortes = guardados.get(lista)
    const guardado = cortes?.get(chave)
    if (guardado !== undefined) return guardado
    const cortada = cortar(lista)
    if (cortes === undefined) {
      cortes = new Map()
      guardados.set(lista, cortes)
    }
    if (cortes.size >= MAX_CORTES_POR_LISTA) {
      const maisAntigo = cortes.keys().next()
      if (maisAntigo.done !== true) cortes.delete(maisAntigo.value)
    }
    cortes.set(chave, cortada)
    return cortada
  }
}

const numeros = new WeakMap<object, number>()
let ultimoNumero = 0
/** Os objetos do mapa numa chave curta: a store é imutável, então o que foi mexido é objeto novo e ganha outro número. */
export function chaveDosObjetos(objetos: readonly object[]): string {
  return objetos
    .map((objeto) => {
      let numero = numeros.get(objeto)
      if (numero === undefined) {
        ultimoNumero += 1
        numero = ultimoNumero
        numeros.set(objeto, numero)
      }
      return numero
    })
    .join(',')
}

/** As zonas numa chave curta: a pintada pelo pincel também é objeto novo. */
export function chaveDasZonas(zonas: readonly ConcealZone[]): string {
  return chaveDosObjetos(zonas)
}
