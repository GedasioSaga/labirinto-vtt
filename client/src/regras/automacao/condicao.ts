/**
 * A AUTOMAÇÃO DOS ACIONÁVEIS: as condições. "Só se" (o estado X vale Y) e "emperrada quando" (o estado X vale Y, ou
 * falta o item Z na mochila de quem tocou). Puro. Estado que não existe (apagado) não vale nada: o "só se" não roda e
 * a emperrada por estado não emperra.
 */
import { cleanItemName } from '../../lib/leituraDoItem'
import type { EmperradaQuando, EstadoNoValor } from '../../types/map'

/** O que a regra lê de um estado da aventura (`EstadoDoMundo` de `lib/estadoDoMundo.ts`). */
export interface EstadoAgora {
  readonly id: string
  readonly atual: string
}

/** O estado vale este valor agora. */
export function estadoVale(condicao: EstadoNoValor, estados: readonly EstadoAgora[]): boolean {
  return estados.some((estado) => estado.id === condicao.estadoId && estado.atual === condicao.valor)
}

/** O nome do item como o mestre e a mochila se comparam: aparado, sem diferença de maiúscula (o de `lib/doorKey.ts`). */
function nomeComparavel(nome: string): string {
  return cleanItemName(nome).normalize('NFC').toLocaleLowerCase('pt-BR')
}

/** A mochila de quem tocou tem o item. */
export function temItem(item: string, mochila: readonly string[]): boolean {
  const procurado = nomeComparavel(item)
  return procurado !== '' && mochila.some((nome) => nomeComparavel(nome) === procurado)
}

/** O acionável está emperrado agora (a emperrada desligada nunca emperra). */
export function emperraAgora(emperrada: EmperradaQuando | undefined, estados: readonly EstadoAgora[], mochila: readonly string[]): boolean {
  if (emperrada === undefined || !emperrada.ligada) return false
  const { quando } = emperrada
  return quando.tipo === 'estado' ? estadoVale(quando, estados) : !temItem(quando.item, mochila)
}
