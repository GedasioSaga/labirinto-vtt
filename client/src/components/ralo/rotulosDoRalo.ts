/**
 * Os textos da ficha do RALO QUE SUGA O GÁS (21/12/2026; plano `docs/planos/ralo-que-suga/PLANO.md` §3). O mestre lê
 * "Sugar agora", nunca `sugando`.
 */
import { GAS_TODOS } from '../../regras/ralo'
import type { RaloDoObjeto } from '../../types/mapa/objetos'

export const SECAO_DO_RALO = 'Ralo'
export const SUGA_GAS = 'Suga gás'
export const DICA_DO_SUGA = 'Ligado, o ralo some com o gás pintado em volta dele enquanto suga. O gás fica guardado: parou, ele volta.'
export const SUGAR_AGORA = 'Sugar agora'
export const PARAR = 'Parar'
export const DICA_DO_SUGAR = 'Uma alavanca ou válvula também liga o ralo: "Ao acionar", "O ralo suga o gás".'
export const ALCANCE = 'Alcance'
export const QUAL_GAS = 'Qual gás'
export const TODOS_PERTO = 'Todos perto'
export const PARA_NA_PAREDE = 'Para na parede da sala'
export const DICA_DA_PAREDE = 'Só suga dentro da sala do ralo. Desligado, suga em volta até atravessando a parede.'
export const SEM_GAS_NA_CENA = 'Ainda não há gás pintado nesta cena.'
export const GAS_QUE_SUMIU = 'O gás escolhido foi apagado'

/** "1 casa", "5 casas". */
export function casas(n: number): string {
  return n === 1 ? '1 casa' : `${n} casas`
}

/** O nome do gás como a frase da lista o diz (`regras/automacao/nomes.ts`): "Gás" sozinho, ou "Gás 2" entre vários. */
export function nomeDoGasNaFicha(indice: number, quantos: number): string {
  return quantos > 1 ? `Gás ${indice + 1}` : 'Gás'
}

/** O resumo da seção fechada: "Parado, 5 casas", "Sugando, 3 casas", "Não suga". */
export function resumoDoRalo(ralo: RaloDoObjeto): string {
  if (!ralo.ligado) return 'Não suga'
  const estado = ralo.sugando === true ? 'Sugando' : 'Parado'
  const qual = ralo.gas === GAS_TODOS ? '' : ', um gás'
  return `${estado}, ${casas(ralo.alcance)}${qual}`
}
