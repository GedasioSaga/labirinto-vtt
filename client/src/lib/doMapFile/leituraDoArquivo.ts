/**
 * Peças miúdas da leitura do `map.json` (saíram de `lib/mapFile.ts` na Fase 3
 * da arrumação): o valor do disco chega como `unknown` e é conferido aqui,
 * campo a campo, sem `as`.
 */

export function ehObjetoDoArquivo(valor: unknown): valor is object {
  return typeof valor === 'object' && valor !== null && !Array.isArray(valor)
}

export function campoDoArquivo(objeto: object, chave: string): unknown {
  return Reflect.get(objeto, chave)
}

export function ehNumeroFinito(valor: unknown): valor is number {
  return typeof valor === 'number' && Number.isFinite(valor)
}

/** O valor, se for um da lista; `undefined` para o resto. */
export function umDaLista<T>(lista: readonly T[], valor: unknown): T | undefined {
  return lista.find((item) => item === valor)
}

/** Texto aparado e no teto; o que não é texto volta o padrão. Em branco vale: o mestre pode apagar. */
export function textoDoArquivo(valor: unknown, teto: number, padrao: string): string {
  return typeof valor === 'string' ? valor.trim().slice(0, teto) : padrao
}
