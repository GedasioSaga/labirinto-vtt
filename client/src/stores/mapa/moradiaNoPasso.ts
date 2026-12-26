/**
 * A CASA SEGUE AS PAREDES, no passo do editor (conferência da 0.6.63): a conta é pura (`regras/moradia/seguir.ts`); aqui
 * mora só o aviso de que uma casa com gente ficou aberta, que a store dá uma vez, no passo que a abriu.
 */
import { casasQueAbriram, comMoradiaSeguida } from '../../regras/moradia/seguir'
import type { SemLugar } from '../../regras/moradia/quemMoraOnde'
import type { MapData } from '../../types/map'
import { useToastStore } from '../toastStore'

export { comMoradiaSeguida }

/** "Casa da Rosa ficou aberta: 3 moradores guardados. Feche as paredes e eles voltam." */
export function avisoDaCasaAberta(casas: readonly { nome: string; moradores: number; porque: SemLugar }[]): string | null {
  const [primeira] = casas
  if (primeira === undefined) return null
  const pessoas = casas.reduce((soma, c) => soma + c.moradores, 0)
  const gente = pessoas === 1 ? '1 morador' : `${pessoas} moradores`
  const quem = casas.length > 1 ? `${casas.length} casas` : primeira.nome === '' ? 'Uma casa' : primeira.nome
  if (casas.some((c) => c.porque === 'grande')) return `${quem} ${casas.length > 1 ? 'ficaram grandes' : 'ficou grande'} demais para uma casa: ${gente} ${pessoas === 1 ? 'guardado' : 'guardados'}. Divida com uma parede ou desenhe uma sala.`
  if (!casas.some((c) => c.porque === 'aberta')) return `${quem} ${casas.length > 1 ? 'saíram' : 'saiu'} do mapa com ${gente}. ${pessoas === 1 ? 'Ele continua' : 'Eles continuam'} na lista da População.`
  return `${quem} ${casas.length > 1 ? 'ficaram abertas' : 'ficou aberta'}: ${gente} ${pessoas === 1 ? 'guardado. Feche as paredes e ele volta' : 'guardados. Feche as paredes e eles voltam'}.`
}

export function avisarCasasAbertas(antes: MapData, depois: MapData): void {
  if (antes.moradia === undefined || antes === depois) return
  const aviso = avisoDaCasaAberta(casasQueAbriram(antes, depois))
  if (aviso !== null) useToastStore.getState().push('info', aviso)
}
