/** O QUE UMA CONDIÇÃO FAZ NA FICHA (22/12/2026, item 31; `EfeitoNaFicha`): a leitura tolerante de `CondicaoPropria.naFicha`. Pura. */
import { limitarComPasso, type Faixa } from '../../regras/faixa'
import { noPassoDeMeia } from '../../regras/movimento/leitura'
import type { EfeitoNaFicha } from '../../types/mapa/movimento'
import { ehNumeroFinito, isRecord } from '../fio/validar'
import { luzDoItemLida } from '../luzDoItem'

/** Até onde a ficha vê, em casas. */
export const FAIXA_DA_VISAO_DA_CONDICAO: Faixa = { minimo: 0.5, maximo: 20, padrao: 3 }
/** Quantas vezes o tamanho da ficha. */
export const FAIXA_DO_TAMANHO_DA_CONDICAO: Faixa = { minimo: 0.25, maximo: 4, padrao: 1 }
export const PASSO_DO_TAMANHO_DA_CONDICAO = 0.05

/** Parte torta sai sozinha; sem parte nenhuma = `undefined` (só a pastilha, como antes). */
export function lerEfeitoNaFicha(valor: unknown): EfeitoNaFicha | undefined {
  if (!isRecord(valor)) return undefined
  const visao = noPassoDeMeia(valor.visao, FAIXA_DA_VISAO_DA_CONDICAO)
  const tamanho = ehNumeroFinito(valor.tamanho) ? limitarComPasso(valor.tamanho, FAIXA_DO_TAMANHO_DA_CONDICAO, PASSO_DO_TAMANHO_DA_CONDICAO) : undefined
  const luz = luzDoItemLida(valor.luz)
  if (visao === null && tamanho === undefined && luz === undefined) return undefined
  return { ...(visao === null ? {} : { visao }), ...(tamanho === undefined ? {} : { tamanho }), ...(luz === undefined ? {} : { luz }) }
}
