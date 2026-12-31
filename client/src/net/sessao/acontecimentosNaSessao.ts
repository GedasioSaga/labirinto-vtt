/**
 * O QUE ACONTECE NA CENA e cada jogadora percebe do seu jeito: o eco do que é pesado (`ecoNaSessao.ts`) e o raio da atmosfera
 * (`raiosNaSessao.ts`). Uma porta só para a sessão e o contrato dela.
 */
import { type ContextoDoEco, criarEcoNaSessao, type SessaoDoEco } from './ecoNaSessao'
import { type ContextoDosRaios, criarRaiosNaSessao, type SessaoDosRaios } from './raiosNaSessao'

export interface SessaoDosAcontecimentos extends SessaoDoEco, SessaoDosRaios {}

export function criarAcontecimentosNaSessao(ctx: ContextoDoEco & ContextoDosRaios): { metodosDosAcontecimentos: SessaoDosAcontecimentos } {
  return { metodosDosAcontecimentos: { ...criarEcoNaSessao(ctx).metodosDoEco, ...criarRaiosNaSessao(ctx).metodosDosRaios } }
}
