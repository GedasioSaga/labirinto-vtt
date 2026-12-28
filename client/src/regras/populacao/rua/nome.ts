import { nomeDoPiso, pisoDe } from '../../../lib/pisos'
import type { MapData } from '../../../types/map'
import type { ManchaDeGente } from '../../../types/mapa/manchaDeGente'

/*
 * O NOME DO LUGAR DA GENTE para o mestre (Cidade viva, B5): o da Sala, ou o da rua pintada, que não tem nome próprio. Só do
 * mestre: nada daqui passa pela rede.
 */

/** "Rua", "Rua (1º piso)" ou "Pátio fechado" (a pintura cercada por paredes). */
export function nomeDaRua(mancha: ManchaDeGente): string {
  const nome = mancha.cercada === true ? 'Pátio fechado' : 'Rua'
  return pisoDe(mancha) === 0 ? nome : `${nome} (${nomeDoPiso(pisoDe(mancha))})`
}

/** O nome do lugar `id` (`AreaDeGente.sala`); vazio = a Sala sem nome, ou nenhum lugar com este id. */
export function nomeDoLugar({ gente, regions }: Pick<MapData, 'gente' | 'regions'>, id: string): string {
  const mancha = gente?.find((a) => a.sala === id)?.mancha
  return mancha === undefined ? (regions.find((r) => r.id === id)?.room?.name.trim() ?? '') : nomeDaRua(mancha)
}
