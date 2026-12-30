/** QUEM PULOU DO VEÍCULO NO AR (29/12/2026): a ficha chega ao chão Caída sozinha; quanto isso machuca é o mestre que diz, e este aviso traz a altura. */
import { useToastStore } from './toastStore'

export function avisarQueda({ nome, casas }: { readonly nome: string; readonly casas: number }): void {
  useToastStore.getState().push('info', `${nome === '' ? 'Uma ficha' : nome} caiu de ${casas === 1 ? 'uma casa' : `${casas} casas`} de altura e ficou Caída. O dano é com você.`)
}
