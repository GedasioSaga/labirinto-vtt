import type { MapData } from '../../types/map'
import { deserializeMap, serializeMap } from '../mapFile'
import { ehRegistro, proprio } from '../nuvem/json'

/**
 * O REMENDO DE UMA CENA: o que mudou entre dois instantes do mesmo JSON, em
 * passos que se aplicam depois a OUTRA cópia dele (a do disco, do último
 * Salvar). Quem usa é o diário das trocas (`trocasNoDisco.ts`).
 *
 * O passo guarda o valor NOVO, nunca a diferença: estoque "2", e não "menos
 * 1". Aplicar a lista duas vezes dá no mesmo, e uma cena salva pela metade
 * nunca conta a mesma compra em dobro. Puro: não toca disco nem store.
 */

/** Um campo do objeto, ou o item da lista cuja `chave` vale `valor`. */
export type Degrau = string | { chave: 'id' | 'de'; valor: string }

/** Pôr `para` no lugar `em`; sem `para`, tirar o que houver ali. */
export interface Passo {
  em: Degrau[]
  para?: unknown
}

/** Vão inteiros, nunca pela metade: o progresso do puzzle só vale como um todo (peças postas, tentativas, resolvido). */
const INTEIROS: ReadonlySet<string> = new Set(['progressoDoPuzzle'])

const mesmoDegrau = (a: Degrau, b: Degrau): boolean =>
  typeof a === 'string' || typeof b === 'string' ? a === b : a.chave === b.chave && a.valor === b.valor

/** A chave que identifica cada item das DUAS listas (`id`, senão `de`); `null` = a lista vai inteira. */
function chaveDosItens(antes: readonly unknown[], depois: readonly unknown[]): 'id' | 'de' | null {
  const serve = (lista: readonly unknown[], chave: 'id' | 'de'): boolean => {
    const vistos = new Set<string>()
    for (const item of lista) {
      const valor = ehRegistro(item) ? proprio(item, chave) : undefined
      if (typeof valor !== 'string' || vistos.has(valor)) return false
      vistos.add(valor)
    }
    return true
  }
  for (const chave of ['id', 'de'] as const) {
    if (serve(antes, chave) && serve(depois, chave)) return chave
  }
  return null
}

function doValor(item: unknown, chave: 'id' | 'de'): string {
  const valor = ehRegistro(item) ? proprio(item, chave) : undefined
  return typeof valor === 'string' ? valor : ''
}

function juntar(antes: unknown, depois: unknown, em: Degrau[], passos: Passo[]): void {
  if (antes === depois) return
  if (ehRegistro(antes) && ehRegistro(depois)) {
    for (const campo of new Set([...Object.keys(antes), ...Object.keys(depois)])) {
      const velho = proprio(antes, campo)
      const novo = proprio(depois, campo)
      if (velho === novo) continue
      if (novo === undefined) passos.push({ em: [...em, campo] })
      else if (velho === undefined || INTEIROS.has(campo)) passos.push({ em: [...em, campo], para: novo })
      else juntar(velho, novo, [...em, campo], passos)
    }
    return
  }
  if (Array.isArray(antes) && Array.isArray(depois)) {
    const chave = chaveDosItens(antes, depois)
    if (chave !== null) {
      juntarItens(antes, depois, chave, em, passos)
      return
    }
  }
  passos.push({ em, para: depois })
}

/** Duas listas de itens com chave: o que sumiu, o que é novo e o que mudou por dentro. */
function juntarItens(antes: readonly unknown[], depois: readonly unknown[], chave: 'id' | 'de', em: Degrau[], passos: Passo[]): void {
  const velhos = new Map<string, unknown>(antes.map((item) => [doValor(item, chave), item]))
  for (const item of depois) {
    const valor = doValor(item, chave)
    const lugar: Degrau[] = [...em, { chave, valor }]
    if (velhos.has(valor)) juntar(velhos.get(valor), item, lugar, passos)
    else passos.push({ em: lugar, para: item })
    velhos.delete(valor)
  }
  for (const valor of velhos.keys()) passos.push({ em: [...em, { chave, valor }] })
}

/**
 * O que leva `antes` a `depois`. O que é a MESMA referência nos dois não é
 * percorrido: no mapa de um gesto quase tudo é. A ordem de uma lista não conta.
 */
export function passosEntre(antes: unknown, depois: unknown): Passo[] {
  const passos: Passo[] = []
  juntar(antes, depois, [], passos)
  // A ficha comprada vale o que valia na hora: o modo e a cotação do salão vão junto da conta, mesmo mudados antes dela.
  const cassino = ehRegistro(depois) ? proprio(depois, 'cassino') : undefined
  if (ehRegistro(cassino) && passos.some(({ em }) => em[0] === 'cassino' && em[1] === 'contas')) {
    for (const campo of ['modo', 'cotacao']) {
      const valor = proprio(cassino, campo)
      passos.push(valor === undefined ? { em: ['cassino', campo] } : { em: ['cassino', campo], para: valor })
    }
  }
  return passos
}

/** `atual` com o passo feito dentro dele; sem lugar para o passo, o MESMO valor. */
function noLugar(atual: unknown, em: readonly Degrau[], para: unknown): unknown {
  const [degrau, ...resto] = em
  if (degrau === undefined) return para
  if (typeof degrau === 'string') {
    const objeto = atual === undefined ? {} : atual
    if (!ehRegistro(objeto)) return atual
    const filho = proprio(objeto, degrau)
    const novo = noLugar(filho, resto, para)
    if (novo === filho) return atual
    const { [degrau]: _velho, ...outros } = objeto
    return novo === undefined ? outros : { ...outros, [degrau]: novo }
  }
  const lista: readonly unknown[] | null = atual === undefined ? [] : Array.isArray(atual) ? atual : null
  if (lista === null) return atual
  const indice = lista.findIndex((item) => ehRegistro(item) && proprio(item, degrau.chave) === degrau.valor)
  // O item que o passo muda por dentro já não está na cena do disco: não há o que mudar.
  if (indice === -1 && (resto.length > 0 || para === undefined)) return atual
  if (indice === -1) return [...lista, para]
  const novo = noLugar(lista[indice], resto, para)
  if (novo === undefined) return lista.filter((_, i) => i !== indice)
  return novo === lista[indice] ? atual : lista.map((item, i) => (i === indice ? novo : item))
}

/** O JSON com os passos feitos, em ordem. O passo que não acha lugar é pulado; objeto e lista que faltam no caminho nascem. */
export function comPassos(json: unknown, passos: readonly Passo[]): unknown {
  return passos.reduce<unknown>((atual, { em, para }) => (em.length === 0 ? atual : noLugar(atual, em, para)), json)
}

/** Os `velhos` sem o que os `novos` já dizem: o mesmo lugar, ou um lugar dentro dele. */
export function semOsRefeitos(velhos: readonly Passo[], novos: readonly Passo[]): Passo[] {
  const dentroDe = (fundo: Passo, raso: Passo): boolean => raso.em.length <= fundo.em.length && raso.em.every((degrau, i) => mesmoDegrau(degrau, fundo.em[i]))
  return velhos.filter((velho) => !novos.some((novo) => dentroDe(velho, novo)))
}

/** O mapa com os passos feitos, pelo mesmo caminho de um arquivo aberto. Sem passo, o MESMO mapa. */
export function mapaComPassos(map: MapData, passos: readonly Passo[]): MapData {
  if (passos.length === 0) return map
  const remendado = deserializeMap(JSON.stringify(comPassos(JSON.parse(serializeMap(map, 'copia')), passos)))
  // O modelo das camadas não mora no arquivo do mapa (`serializeMap` o tira): segue o de quem abriu.
  return map.modeloCamadas === undefined ? remendado : { ...remendado, modeloCamadas: map.modeloCamadas }
}
