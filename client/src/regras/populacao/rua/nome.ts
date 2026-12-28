import { nomeDoPiso, pisoDe } from '../../../lib/pisos'
import type { MapData } from '../../../types/map'
import type { ManchaDeGente } from '../../../types/mapa/manchaDeGente'
import type { AreaDeGente } from '../../../types/mapa/vida'

/*
 * O NOME DO LUGAR DA GENTE para o mestre (Cidade viva, B5): o da Sala, ou o da rua pintada, o que ele deu a ela ou "Rua", "Rua 2",
 * "Rua 3", na ordem em que nasceram. Só do mestre: nada daqui passa pela rede.
 */

/** "Rua", "Rua 2 (1º piso)" ou "Pátio fechado" (a pintura cercada por paredes); `n` = a quantas dela com o mesmo nome. */
function nomeComNumero(mancha: ManchaDeGente, n: number): string {
  const nome = `${mancha.cercada === true ? 'Pátio fechado' : 'Rua'}${n > 1 ? ` ${n}` : ''}`
  return pisoDe(mancha) === 0 ? nome : `${nome} (${nomeDoPiso(pisoDe(mancha))})`
}

/** O nome da rua `id` se o mestre não der um: nunca o de outra rua do mapa. */
export function nomeDeFabrica(gente: readonly AreaDeGente[], id: string, mancha: ManchaDeGente): string {
  const dados = new Set(gente.flatMap((a) => (a.sala === id || a.mancha === undefined || a.nome === undefined ? [] : [a.nome])))
  const [base, antes] = [nomeComNumero(mancha, 1), gente.slice(0, gente.findIndex((a) => a.sala === id))]
  // Quantas sem nome vêm antes desta, e quantos números os nomes dados já tomaram.
  let faltam = antes.filter((a) => a.mancha !== undefined && a.nome === undefined && nomeComNumero(a.mancha, 1) === base).length
  let n = 1
  while (faltam > 0 || dados.has(nomeComNumero(mancha, n))) {
    if (!dados.has(nomeComNumero(mancha, n))) faltam -= 1
    n += 1
  }
  return nomeComNumero(mancha, n)
}

/** O nome do lugar `id` (`AreaDeGente.sala`); vazio = a Sala sem nome, ou nenhum lugar com este id. */
export function nomeDoLugar({ gente = [], regions }: Pick<MapData, 'gente' | 'regions'>, id: string): string {
  const area = gente.find((a) => a.sala === id)
  if (area?.mancha === undefined) return regions.find((r) => r.id === id)?.room?.name.trim() ?? ''
  return area.nome ?? nomeDeFabrica(gente, id, area.mancha)
}
