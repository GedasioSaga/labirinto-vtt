/**
 * A QUEDA DO VEÍCULO NA LUTA DE TESTE (30/12/2026): com um veículo no ar na cena aberta e o dano da queda ligado nele, a luta do "Comparar e
 * balancear" começa como se todos tivessem acabado de cair: cada um perde a vida da queda uma vez, antes da 1ª vez. Com mais de um veículo no
 * ar, vale a queda que mais tira.
 */
import type { MapData } from '../../types/map'
import type { LojaDaBatalha } from '../../stores/batalhaFabrica'
import type { AutorDaAcao } from '../batalha/turnos'
import { DANO_POR_CASA, danoDaQueda } from '../../regras/veiculo/queda'

/** A altura mais alta que o pedido aceita, em casas: folga sobre o que o cartão da ficha deixa pôr. */
const ALTURA_DA_QUEDA_MAX = 100
export const DANO_DA_QUEDA_MAX = DANO_POR_CASA.max * ALTURA_DA_QUEDA_MAX

/** O valor da opção `quedaDoVeiculo`: o que a queda tira na cena aberta. 0 = sem veículo no ar, ou desligado. */
export const danoDaQuedaNaCena = (map: Pick<MapData, 'tokens'>): number => Math.min(DANO_DA_QUEDA_MAX, Math.max(0, ...map.tokens.map(danoDaQueda)))

/** O valor que veio no pedido ao worker, relido: torto ou fora da faixa = sem queda. */
export const danoDaQuedaDoFio = (valor: unknown): number | undefined => (typeof valor === 'number' && Number.isInteger(valor) && valor > 0 && valor <= DANO_DA_QUEDA_MAX ? valor : undefined)

/** Todos chegam à luta já tendo caído. O caminho é o "Dar dano" da mesa: o Escudo e a redução valem. */
export function comecarCaidos(loja: LojaDaBatalha, cena: string, autor: AutorDaAcao, tokens: readonly { readonly id: string }[], opcoes: { readonly quedaDoVeiculo: boolean; readonly danoDaQueda?: number }): void {
  const dano = opcoes.quedaDoVeiculo ? (opcoes.danoDaQueda ?? 0) : 0
  if (dano === 0) return
  for (const { id } of tokens) loja.getState().darDano(cena, autor, id, dano)
}
