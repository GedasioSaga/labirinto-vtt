import { escondidoPeloMestre } from '../../regras/itemEscondido'
import { verbeteDoItemDoAcervo } from '../../regras/idDoVerbeteNoAcervo'
import type { CarriedItem } from '../../types/map'

/**
 * QUE PEÇA É ESTA VAGA (26/12/2026): o puzzle compara pelo item do acervo. A que nasceu de um verbete oculto responde pelo item
 * guardado dentro dela: a peça certa serve mesmo sem ela saber o que é, e tanto a folha do puzzle quanto a mochila dizem "Item
 * desconhecido" (`net/puzzleNoHost.ts`, `comMateriaisParaElas`). Qualquer outra escondida não responde: a folha diz o nome do que pede, e
 * servir ali contaria o que ela é. A que o mestre passou a chamar de outro jeito (`solto`) lembra de que peça era.
 */
export function idDaPeca(vaga: Pick<CarriedItem, 'itemId' | 'doVerbete'>): string | undefined {
  const guardado = vaga.doVerbete?.guardado
  if (guardado === undefined) return vaga.itemId ?? vaga.doVerbete?.solto?.peca
  // Uma mesa de antes pode ter posto um `itemId` à vista na escondida (a conversão a ligava pelo nome): quem responde é o guardado.
  const peca = guardado.itemId
  return peca === undefined || escondidoPeloMestre(vaga) || verbeteDoItemDoAcervo(peca) === null ? undefined : peca
}

/** Ela não sabe o que é, e o puzzle não pode dizer: só depois de o mestre revelar. */
export const pecaSemNome = (vaga: Pick<CarriedItem, 'itemId' | 'doVerbete'>): boolean => vaga.doVerbete?.guardado !== undefined && idDaPeca(vaga) === undefined
