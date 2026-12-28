import { EPOCA_PADRAO, PADRAO_PADRAO } from '../../regras/interior/arranjo'
import { AJUSTES_PADRAO, mesmosAjustes, type AjustesDoArranjo } from '../../regras/interior/meusArranjos'
import { chaveDaEpoca } from '../../regras/epocaDaCena'
import { useMapStore } from '../../stores/mapStore'
import type { Epoca, PadraoDaZona } from '../../types/mapa/epoca'

/*
 * A ESCOLHA LEMBRADA (interiores prontos, I3): a época, o padrão e os ajustes do arranjo valem para a próxima escolha
 * da sessão (PARTE-4, "Efeitos e opções": ficam na escolha, lembrados na sessão). A escolha não vai ao mapa nem ao
 * arquivo; o arranjo que o mestre guarda com a estrela, sim ("Meus arranjos", na aventura). Os ajustes e o
 * `opcoesDaSaida` moram na regra (`regras/interior/meusArranjos.ts` e `receita.ts`, que refazem o arranjo guardado);
 * daqui só reexporta.
 *
 * A ÉPOCA nasce na da cena (`MapData.epoca`): a que o mestre troca aqui vale até ele mudar de cena ou de época da cena; na cena
 * sem escolha, é a última da sessão.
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
  /** Os cômodos que a casa já tem: nenhum móvel na frente das janelas. */
  readonly janelasLivres: boolean
  /** Os cômodos que a casa já tem: a passagem sem porta separa dois cômodos. */
  readonly vaoSepara: boolean
}

let lembrada: EscolhaLembrada = { epoca: EPOCA_PADRAO, padrao: PADRAO_PADRAO, ajustes: AJUSTES_PADRAO, portasAbertas: true, portao: true, chaoPorComodo: true, janelasLivres: true, vaoSepara: true }

/** A época que o mestre trocou num painel do Interior, e onde ela vale (`chaveDaEpoca`). */
let trocada: { readonly chave: string; readonly epoca: Epoca } | null = null

/** A escolha da última vez (nesta sessão do app), com a época que vale na cena aberta. */
export function escolhaLembrada(): EscolhaLembrada {
  const { map } = useMapStore.getState()
  const epoca = trocada?.chave === chaveDaEpoca(map) ? trocada.epoca : (map.epoca ?? lembrada.epoca)
  return { ...lembrada, epoca }
}

/** Guarda o que mudou: a próxima escolha abre com isto. */
export function lembrarEscolha(mudanca: Partial<EscolhaLembrada>): void {
  lembrada = { ...lembrada, ...mudanca }
  if (mudanca.epoca !== undefined) trocada = { chave: chaveDaEpoca(useMapStore.getState().map), epoca: mudanca.epoca }
}

/** Os ajustes iguais aos de fábrica: o resumo da seção fechada diz "como vem". */
export function ajustesDeFabrica(a: AjustesDoArranjo): boolean {
  return mesmosAjustes(a, AJUSTES_PADRAO)
}
