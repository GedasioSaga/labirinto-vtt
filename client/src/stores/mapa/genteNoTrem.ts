/**
 * O METRÔ COM JOGADOR DENTRO NÃO SAI DO MAPA (28/12/2026): apagar o trem, a linha dele, ou trocar o tipo dela, deixaria gente numa cena sem
 * saída. Quem está dentro mora em OUTRA cena, que a store do mapa não conhece: a conta entra por ligação, como em `genteDentroDoVeiculo.ts`.
 */
import type { Trem } from '../../types/mapa/trens'
import { useToastStore } from '../toastStore'

let jogadoresLa: (trem: Trem) => number = () => 0
let tirarTodos: (tremId: string) => void = () => undefined
let guardarOLugar: () => void = () => undefined

/** A `adventureStore` liga aqui, ao carregar: quantos jogadores estão dentro, e como tirar todos. */
export function ligarGenteDosTrens(ligacao: { jogadoresLa: (trem: Trem) => number; tirarTodos: (tremId: string) => void }): void {
  jogadoresLa = ligacao.jogadoresLa
  tirarTodos = ligacao.tirarTodos
}

/** O `trensStore` liga aqui: o mapa guarda onde cada trem da cena aberta está agora. */
export function ligarOLugarDosTrens(guardar: () => void): void {
  guardarOLugar = guardar
}
/** Antes de pôr alguém ao lado do trem: o do mapa pode ter até 5 s. */
export const guardarOLugarDosTrens = (): void => guardarOLugar()

/** `true` = há jogador dentro de um destes trens da cena aberta: quem chamou não muda nada, e o aviso oferece tirá-los. */
export function seguraPorGenteNoTrem(trens: readonly Trem[]): boolean {
  const comGente = trens.filter((trem) => jogadoresLa(trem) > 0)
  if (comGente.length === 0) return false
  // Com chave: a borracha arrastada pede isto a cada passo.
  useToastStore.getState().push('info', 'Há jogadores dentro do metrô, e eles ficariam sem saída. Tire todos antes.', undefined, {
    chave: 'gente-no-metro',
    actions: [{ label: 'Tirar todos', run: () => comGente.forEach((trem) => tirarTodos(trem.id)) }],
  })
  return true
}
