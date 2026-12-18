import { limitarNaFaixa, type Faixa } from '../faixa'
import type { PecaDoModelo, TamanhoEmCasas } from './modelos'

/*
 * O MODELO ÚNICO NA SALA GRANDE (18/12/2026): o mestre escolhe a Taverna, o Templo ou o Quarto para uma sala muito
 * maior que a ideal do modelo. Antes, as peças se espalhavam pelas 4 paredes e o meio ficava vazio (a Vila Tasmaturi:
 * a Sala de estar punha 11 peças na casa de 31x15). Agora, das duas uma (`arranjo.ts`):
 * - o modelo tem o que se repete (mesas com cadeiras, camas, bancos, prateleiras): a sala ganha cópias até a densidade
 *   da sala ideal, dentro do teto de peças e da quantidade escolhida;
 * - não tem: o arranjo fica compacto numa zona do tamanho ideal, na parede da porta ou no fundo (`zonas.ts`), e o
 *   resto da sala fica livre.
 * Liga e desliga, com o valor de quando a sala conta como grande (`OpcoesDaSalaGrande`).
 */

export interface OpcoesDaSalaGrande {
  /** Ausente = ligada. Desligada, a sala grande é arranjada como antes. */
  readonly ligada?: boolean
  /** A sala é grande a partir de tantas vezes a área ideal do modelo (`SALA_GRANDE`). */
  readonly vezes?: number
  /** Ausente = repete. `false`: nada se repete, e o modelo fica compacto num canto (a casa pobre de um cômodo). */
  readonly repetir?: boolean
}

/** De quantas vezes a área ideal a sala conta como grande: 2 a 6, padrão 2. */
export const SALA_GRANDE: Faixa = { minimo: 2, maximo: 6, padrao: 2 }

/** Quantas vezes a área ideal a sala tem, se ela conta como grande; senão `null`. */
export function fatorDaSalaGrande(area: number, ideal: TamanhoEmCasas, opcoes: OpcoesDaSalaGrande = {}): number | null {
  if (opcoes.ligada === false) return null
  const areaIdeal = Math.max(1, ideal[0] * ideal[1])
  const vezes = limitarNaFaixa(opcoes.vezes ?? SALA_GRANDE.padrao, SALA_GRANDE)
  return area > vezes * areaIdeal ? area / areaIdeal : null
}

/** A peça se repete por ela mesma: o modelo marcou, ou o papel diz (mesa com cadeiras, cama, estante, fileira). */
function repeteSozinha(peca: PecaDoModelo): boolean {
  if (peca.repetivel !== undefined) return peca.repetivel
  return peca.papel === 'mesaComCadeiras' || peca.papel === 'cama' || peca.papel === 'estante' || peca.onde.em === 'fileira'
}

/** A peça se repete: por ela mesma, ou porque fica junto ou defronte de uma que se repete (o criado-mudo da cama). */
export function ehRepetivel(peca: PecaDoModelo, pecas: readonly PecaDoModelo[]): boolean {
  if (repeteSozinha(peca)) return true
  if (peca.repetivel === false || (peca.onde.em !== 'junto' && peca.onde.em !== 'defronte')) return false
  const de = peca.onde.de
  const outra = pecas.find((p) => p.id === de)
  return outra !== undefined && outra !== peca && repeteSozinha(outra)
}

/** O modelo tem alguma peça que se repete. */
export const temRepetivel = (pecas: readonly PecaDoModelo[]): boolean => pecas.some((p) => repeteSozinha(p))
