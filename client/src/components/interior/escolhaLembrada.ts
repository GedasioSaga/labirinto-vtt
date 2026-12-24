import { EPOCA_PADRAO, PADRAO_PADRAO } from '../../regras/interior/arranjo'
import { AJUSTES_PADRAO, mesmosAjustes, type AjustesDoArranjo } from '../../regras/interior/meusArranjos'
import type { Epoca, PadraoDaZona } from '../../types/mapa/epoca'

/*
 * A ESCOLHA LEMBRADA (interiores prontos, I3): a época, o padrão e os ajustes do arranjo valem para a próxima escolha
 * da sessão (PARTE-4, "Efeitos e opções": ficam na escolha, lembrados na sessão). A escolha não vai ao mapa nem ao
 * arquivo; o arranjo que o mestre guarda com a estrela, sim ("Meus arranjos", na aventura). Os ajustes e o
 * `opcoesDaSaida` moram na regra (`regras/interior/meusArranjos.ts` e `receita.ts`, que refazem o arranjo guardado);
 * daqui só reexporta.
 */

export { AJUSTES_PADRAO, type AjustesDoArranjo } from '../../regras/interior/meusArranjos'
export { opcoesDaSaida } from '../../regras/interior/receita'

export interface EscolhaLembrada {
  readonly epoca: Epoca
  readonly padrao: PadraoDaZona
  readonly ajustes: AjustesDoArranjo
  /** A planta da casa: as portas entre a entrada, o corredor, a sala e a cozinha nascem abertas. */
  readonly portasAbertas: boolean
  /** O muro do quintal da planta tem portão. */
  readonly portao: boolean
  /** A cozinha e o banheiro da planta nascem com o chão deles. */
  readonly chaoPorComodo: boolean
}

let lembrada: EscolhaLembrada = { epoca: EPOCA_PADRAO, padrao: PADRAO_PADRAO, ajustes: AJUSTES_PADRAO, portasAbertas: true, portao: true, chaoPorComodo: true }

/** A escolha da última vez (nesta sessão do app). */
export function escolhaLembrada(): EscolhaLembrada {
  return lembrada
}

/** Guarda o que mudou: a próxima escolha abre com isto. */
export function lembrarEscolha(mudanca: Partial<EscolhaLembrada>): void {
  lembrada = { ...lembrada, ...mudanca }
}

/** Os ajustes iguais aos de fábrica: o resumo da seção fechada diz "como vem". */
export function ajustesDeFabrica(a: AjustesDoArranjo): boolean {
  return mesmosAjustes(a, AJUSTES_PADRAO)
}
