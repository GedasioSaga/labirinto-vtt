import type { Prop } from '../../../types/map'
import { pousaNoTampo } from './penduradas'
import { ehMovelDeApoio, naPegada } from './superficies'

/** Por que uma sala não tem nada posto em cima: os móveis já vêm com coisas no desenho, ou não há móvel onde pôr. */
export type NadaEmCima = 'jaVem' | 'semMovel'

/**
 * A sala mobiliada com "Coisas em cima dos móveis" ligada saiu sem nenhuma: é o que acontece na cela quase sempre (a
 * mesinha dela traz a caneca e o livro no desenho). A tela diz, em vez de deixar o mestre mexer numa chave muda.
 * A vela que a arrumação deixou no CHÃO não conta (o templo, 23/12/2026): ela fica com a chave ligada ou desligada.
 */
export function nadaEmCima(postos: readonly Prop[]): NadaEmCima | null {
  const pecas = postos.flatMap((p) => (p.mobilia === undefined ? [] : [{ tipo: p.mobilia, emCima: p.emCima, x: p.x, y: p.y, giro: p.rotation ?? 0, largura: p.width, altura: p.height }]))
  const apoios = pecas.filter((p) => ehMovelDeApoio(p.tipo))
  if (pecas.length === 0 || pecas.some((q) => q.emCima === true || (pousaNoTampo(q) && apoios.some((m) => naPegada(m, q))))) return null
  return apoios.length > 0 ? 'jaVem' : 'semMovel'
}
