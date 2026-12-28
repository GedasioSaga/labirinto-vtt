import { nomeDoPiso, pisoDe } from '../../../lib/pisos'
import type { MapData } from '../../../types/map'
import type { ManchaDeGente } from '../../../types/mapa/manchaDeGente'

/*
 * O NOME DO LUGAR DA GENTE para o mestre (Cidade viva, B5): o da Sala, ou o da rua pintada, o que ele deu a ela ou "Rua". Só do
 * mestre: nada daqui passa pela rede.
 */

/** O nome da rua que não ganhou um: "Rua", "Rua (1º piso)" ou "Pátio fechado" (a pintura cercada por paredes). */
export function nomeDaRua(mancha: ManchaDeGente): string {
  const nome = mancha.cercada === true ? 'Pátio fechado' : 'Rua'
  return pisoDe(mancha) === 0 ? nome : `${nome} (${nomeDoPiso(pisoDe(mancha))})`
}

/** O nome do lugar `id` (`AreaDeGente.sala`); vazio = a Sala sem nome, ou nenhum lugar com este id. */
export function nomeDoLugar({ gente, regions }: Pick<MapData, 'gente' | 'regions'>, id: string): string {
  const area = gente?.find((a) => a.sala === id)
  if (area?.mancha === undefined) return regions.find((r) => r.id === id)?.room?.name.trim() ?? ''
  return area.nome ?? nomeDaRua(area.mancha)
}
