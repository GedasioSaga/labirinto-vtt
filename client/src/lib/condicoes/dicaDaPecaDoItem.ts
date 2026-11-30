import { fraseCurta, prazoCurto, type ContextoDasFrases } from './frasesDaCondicao'
import type { AjusteDaCondicao, CondicaoMontada } from './modelo'
import { aplicarAjuste } from './variacao'

/** Sem a peça que o mestre narra: a dica diz isso no lugar da frase. */
const SEM_PECA = 'Sem peça: o mestre narra'

function semPontoFinal(frase: string): string {
  return frase.endsWith('.') ? frase.slice(0, -1) : frase
}

/**
 * A dica embaixo da peça Condição do item (LC-3c, fila nº 7c (b)): a 1ª frase da condição como o item a põe (com o
 * "Ajustar só neste item", a ajustada, não a original) e o prazo dela, com um ponto só entre as duas.
 */
export function dicaDaCondicaoDoItem(condicao: CondicaoMontada, ajuste: AjusteDaCondicao | undefined, contexto: ContextoDasFrases = {}): string {
  const posta = ajuste === undefined ? condicao : aplicarAjuste(condicao, ajuste)
  const frase = semPontoFinal(fraseCurta(posta, contexto))
  return `${frase === '' ? SEM_PECA : frase}. O prazo dela: ${prazoCurto(posta.prazo)}.`
}
