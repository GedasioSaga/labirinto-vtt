import type { Prop } from '../../../types/map'
import { pousaNoTampo } from './penduradas'
import { ehMovelDeApoio } from './superficies'

/** Por que uma sala não tem nada posto em cima: os móveis já vêm com coisas no desenho, ou não há móvel onde pôr. */
export type NadaEmCima = 'jaVem' | 'semMovel'

/**
 * A sala mobiliada com "Coisas em cima dos móveis" ligada saiu sem nenhuma: é o que acontece na cela quase sempre (a
 * mesinha dela traz a caneca e o livro no desenho). A tela diz, em vez de deixar o mestre mexer numa chave muda.
 */
export function nadaEmCima(postos: readonly Prop[]): NadaEmCima | null {
  const pecas = postos.flatMap((p) => (p.mobilia === undefined ? [] : [{ tipo: p.mobilia, emCima: p.emCima }]))
  if (pecas.length === 0 || pecas.some(pousaNoTampo)) return null
  return pecas.some((p) => ehMovelDeApoio(p.tipo)) ? 'jaVem' : 'semMovel'
}
