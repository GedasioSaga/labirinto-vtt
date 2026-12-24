/**
 * A leitura tolerante do MATO DE UMA BEIRA SÓ (`MatoDaBeira`, 24/12/2026), na água, na peça de Chão, no caminho e nas trilhas
 * pintadas, e as partes que ela divide com as bordas da cena (`bordasDoArquivo.ts`). A escolha torta sai, e a beira volta a
 * seguir a cena.
 */
import { FORCA_DAS_BORDAS, SEMENTE_MAXIMA } from '../../regras/bordas/limites'
import { limitarNaFaixa } from '../../regras/faixa'
import type { MatoDaBeira } from '../../types/mapa/bordas'
import type { EfeitoComValor } from '../../types/mapa/pocas'
import { isRecord } from '../fio/validar'

/** Liga, força e os interruptores (só `false` conta). `ligado` torto = a parte sai inteira. */
export function lerParte<C extends string>(valor: unknown, chaves: readonly C[]): (EfeitoComValor & Partial<Record<C, false>>) | undefined {
  if (!isRecord(valor) || typeof valor.ligado !== 'boolean') return undefined
  const desligadas: Partial<Record<C, false>> = {}
  for (const chave of chaves) if (valor[chave] === false) desligadas[chave] = false
  return { ligado: valor.ligado, valor: limitarNaFaixa(typeof valor.valor === 'number' ? valor.valor : Number.NaN, FORCA_DAS_BORDAS), ...desligadas }
}

export function lerSemente(valor: unknown): { semente?: number } {
  return typeof valor === 'number' && Number.isInteger(valor) && valor >= 0 && valor <= SEMENTE_MAXIMA ? { semente: valor } : {}
}

export function lerMato(valor: unknown): MatoDaBeira | undefined {
  const parte = lerParte(valor, ['capim', 'pedras', 'folhas'])
  return parte === undefined || !isRecord(valor) ? undefined : { ...parte, ...lerSemente(valor.semente) }
}

/** O item do arquivo com a escolha já lida. Sem escolha, volta o mesmo. */
export function comMatoLido<T extends { mato?: MatoDaBeira }>(item: T): T {
  if (!('mato' in item)) return item
  const mato = lerMato(item.mato)
  const lido = { ...item, mato }
  if (mato === undefined) delete lido.mato
  return lido
}
