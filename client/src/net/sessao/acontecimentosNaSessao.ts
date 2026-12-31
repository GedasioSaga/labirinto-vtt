/**
 * O QUE ACONTECE NA CENA e cada jogadora percebe do seu jeito: o eco do que é pesado (`ecoNaSessao.ts`) e o raio da atmosfera
 * (`raiosNaSessao.ts`). E quem está num mapa do mundo (`mundoNaSessao.ts`). Uma porta só para a sessão e o contrato dela.
 */
import { type ContextoDoEco, criarEcoNaSessao, type SessaoDoEco } from './ecoNaSessao'
import { type ContextoDoMundoNaSessao, criarMundoNaSessao, type SessaoDoMundo } from './mundoNaSessao'
import { type ContextoDosRaios, criarRaiosNaSessao, type SessaoDosRaios } from './raiosNaSessao'

export interface SessaoDosAcontecimentos extends SessaoDoEco, SessaoDosRaios, SessaoDoMundo {}

export function criarAcontecimentosNaSessao(ctx: ContextoDoEco & ContextoDosRaios & ContextoDoMundoNaSessao): { metodosDosAcontecimentos: SessaoDosAcontecimentos } {
  return { metodosDosAcontecimentos: { ...criarEcoNaSessao(ctx).metodosDoEco, ...criarRaiosNaSessao(ctx).metodosDosRaios, ...criarMundoNaSessao(ctx).metodosDoMundo } }
}
