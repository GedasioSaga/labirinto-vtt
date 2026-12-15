/**
 * AS PEÇAS PEQUENAS DA LEITURA do documento vindo de fora: o leitor do
 * documento (`leitor.ts`) e o do cartaz (`cartaz/lerCartaz.ts`) leem daqui.
 * Sem nenhum import, para não fechar ciclo (o `leitor.ts` importa o
 * `lerCartaz.ts`) e para ficar leve: os dois vão até o Worker do Lobby.
 */

export function isRecord(valor: unknown): valor is Record<string, unknown> {
  return typeof valor === 'object' && valor !== null && !Array.isArray(valor)
}

/** Corta em `max` unidades UTF-16 sem deixar meio emoji no fim (como `lib/leituraDoItem.ts`). */
export function cortado(valor: string, max: number): string {
  if (valor.length <= max) return valor
  const ultima = valor.charCodeAt(max - 1)
  return valor.slice(0, ultima >= 0xd800 && ultima <= 0xdbff ? max - 1 : max)
}

/** Texto aparado no teto; o vazio vale. Não é texto: o vazio. */
export function textoAparado(valor: unknown, max: number): string {
  return typeof valor === 'string' ? cortado(valor.trim(), max) : ''
}
