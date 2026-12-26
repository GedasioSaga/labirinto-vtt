import { escondidoPeloMestre } from '../../regras/itemEscondido'
import { verbeteDoItemDoAcervo } from '../../regras/idDoVerbeteNoAcervo'
import type { CarriedItem } from '../../types/map'

/**
 * QUE PEÇA É ESTA VAGA (26/12/2026): o puzzle compara pelo item do acervo. A que nasceu de um verbete oculto responde pelo item
 * guardado dentro dela: a peça certa serve mesmo sem ela saber o que é, e tanto a folha do puzzle quanto a mochila dizem "Item
 * desconhecido" (`net/puzzleNoHost.ts`, `comMateriaisParaElas`). Qualquer outra escondida não responde: a folha diz o nome do que pede, e
 * servir ali contaria o que ela é.
 */
export function idDaPeca(vaga: Pick<CarriedItem, 'itemId' | 'doVerbete'>): string | undefined {
  if (vaga.itemId !== undefined) return vaga.itemId
  const guardado = vaga.doVerbete?.guardado?.itemId
  return guardado === undefined || escondidoPeloMestre(vaga) || verbeteDoItemDoAcervo(guardado) === null ? undefined : guardado
}

/** Ela não sabe o que é, e o puzzle não pode dizer: só depois de o mestre revelar. */
export const pecaSemNome = (vaga: Pick<CarriedItem, 'itemId' | 'doVerbete'>): boolean => vaga.doVerbete?.guardado !== undefined && idDaPeca(vaga) === undefined
