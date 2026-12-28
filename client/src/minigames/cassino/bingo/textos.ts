import type { FotoDoBingo } from '../../../net/protocoloDoBingo'
import { quantoGanhou } from '../../../regras/cassino/bingo/festa'
import type { PremioDoBingo } from '../../../regras/cassino/bingo/cartela'

/** O que a tela do bingo diz em palavras. É também o que o leitor de tela ouve. */

export const fichas = (n: number): string => `${n.toLocaleString('pt-BR')} ${n === 1 ? 'ficha' : 'fichas'}`
export const GRITO: Readonly<Record<PremioDoBingo, string>> = { linha: 'LINHA!', bingo: 'BINGO!' }

/** "Ana", "Ana e Bia", "Ana, Bia e Caio". */
export const lista = (nomes: readonly string[]): string => (nomes.length < 2 ? (nomes[0] ?? '') : `${nomes.slice(0, -1).join(', ')} e ${nomes[nomes.length - 1]}`)

/** A rodada em uma ou duas frases, para quem jogou e para quem assistiu. */
export function resultado({ encerrada, ganhou, meu, deGraca }: FotoDoBingo, item: string | undefined): string {
  const daLinha = meu?.linha === undefined ? '' : deGraca === true ? 'A linha foi sua. ' : `Você levou a linha: ${fichas(meu.linha)}. `
  if (encerrada === true) return `A rodada acabou antes da hora. ${daLinha}${deGraca === true || meu === undefined ? '' : 'As suas cartelas não foram cobradas.'}`.trim()
  if (ganhou.bingo === undefined) return `${daLinha}Saíram as 75 bolas e ninguém gritou bingo.${deGraca === true ? '' : ' O prêmio ficou com a casa.'}`
  const { nomes, bola } = ganhou.bingo
  if (meu?.bingo !== undefined) {
    if (deGraca === true) return `Bingo com ${bola} bolas! Desta vez foi seu.`
    return `Bingo com ${bola} bolas! Você ganhou ${fichas(quantoGanhou(meu))}${meu.levouOPremio === true && item !== undefined ? ` e ${item}` : ''}.`
  }
  return `${daLinha}${lista(nomes)} ${nomes.length === 1 ? 'fez' : 'fizeram'} bingo com ${bola} bolas.`
}
