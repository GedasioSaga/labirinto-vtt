/**
 * Ids fixos para o montador do esgoto grande (T1 do 08-plano-da-expansao.md).
 *
 * As funções da fábrica do mapa usam `crypto.randomUUID()` nos pedaços de parede cortada.
 * Durante a montagem trocamos essa função por um contador com prefixo do setor, e devolvemos
 * a original no fim (receita do 09-sondagem-de-pecas.md). A mesma ordem de chamadas dá sempre
 * os mesmos ids, então montar duas vezes dá o mesmo arquivo byte a byte.
 */

let prefixo = 'x'
let contador = 0

/** Muda o prefixo dos próximos ids (um por setor) e zera o contador dele. */
export function prefixoDosIds(novo: string): void {
  prefixo = novo
  contador = 0
}

/** O próximo id fixo do setor atual. */
export function proximoId(): string {
  contador += 1
  return `${prefixo}-${String(contador).padStart(3, '0')}`
}

/** Roda `montar` com o `crypto.randomUUID` trocado pelo contador; devolve o original no `finally`. */
export function comIdsFixos<T>(montar: () => T): T {
  const cripto = globalThis.crypto
  const original = Object.getOwnPropertyDescriptor(cripto, 'randomUUID')
  Object.defineProperty(cripto, 'randomUUID', { configurable: true, writable: true, value: proximoId })
  try {
    prefixoDosIds('x')
    return montar()
  } finally {
    if (original) Object.defineProperty(cripto, 'randomUUID', original)
    else Reflect.deleteProperty(cripto, 'randomUUID')
  }
}
