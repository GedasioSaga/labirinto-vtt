/**
 * QUANTO A QUEDA TIRA (30/12/2026): a altura do veículo vezes o valor por casa que o mestre pôs nele (`VooDoVeiculo.queda`). Nasce desligado: sem
 * isto a ficha chega ao chão Caída e o dano é o que o mestre disser. A regra só propõe; quem tira a vida é ele, no aviso
 * (`stores/avisoDaQueda.ts`). Pura.
 */
import type { Token } from '../../types/map'
import type { QuedaDoVoo } from '../../types/mapa/fichas'
import { alturaDaFicha } from '../movimento/altura'
import { estaNoAr } from './noAr'

export const DANO_POR_CASA = { min: 1, partida: 5, max: 50 }

/** A escolha que o cartão mostra: a de partida, desligada, em quem nunca mexeu. */
export const quedaDoVeiculo = (token: Pick<Token, 'veiculo'>): QuedaDoVoo => token.veiculo?.voo?.queda ?? { porCasa: DANO_POR_CASA.partida, desligado: true }

/** A queda como vem do disco ou do cartão. A de fábrica, e a torta, não ocupam lugar no arquivo. */
export function lerQueda(valor: unknown): QuedaDoVoo | undefined {
  if (typeof valor !== 'object' || valor === null) return undefined
  const lido: { porCasa?: unknown; desligado?: unknown } = { ...valor }
  const { porCasa } = lido
  if (typeof porCasa !== 'number' || !Number.isInteger(porCasa) || porCasa < DANO_POR_CASA.min || porCasa > DANO_POR_CASA.max) return undefined
  if (lido.desligado !== true) return { porCasa }
  return porCasa === DANO_POR_CASA.partida ? undefined : { porCasa, desligado: true }
}

/** O que a queda deste veículo tira de cada um, na altura em que ele está. 0 = desligado, ou no chão. */
export function danoDaQueda(token: Pick<Token, 'corpo' | 'movimento' | 'veiculo'>): number {
  const { porCasa, desligado } = quedaDoVeiculo(token)
  return desligado === true || !estaNoAr(token) ? 0 : Math.round(alturaDaFicha(token) * porCasa)
}
