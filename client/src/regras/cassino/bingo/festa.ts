import { tamanhoDaFesta, type TamanhoDaFesta } from '../maquinas'

/** O que a rodada foi para uma pessoa, em fichas (`MeuNoBingo`, do protocolo). */
interface RodadaDela {
  custo: number
  linha?: number
  bingo?: number
  relampago?: number
}

export const quantoGanhou = ({ linha = 0, bingo = 0, relampago = 0 }: RodadaDela): number => linha + bingo + relampago

/** O tamanho da festa no fim da rodada, igual na tela dela e no mapa. Quem fez bingo nunca festeja pequeno, nem de graça. */
export function festaDoBingo(rodada: RodadaDela): TamanhoDaFesta {
  const tamanho = tamanhoDaFesta(quantoGanhou(rodada), rodada.custo, (rodada.relampago ?? 0) > 0)
  return rodada.bingo !== undefined && tamanho !== 'otimo' && tamanho !== 'grande' ? 'bom' : tamanho
}
