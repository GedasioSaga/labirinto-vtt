/**
 * O VENTO QUE A CENA TEM AGORA (30/12/2026): quem se desenha a cada quadro e se deixa levar por ele (a fumaça das peças) lê daqui, no mestre e
 * no jogador, sem que cada tela o passe adiante. `null` = o mestre não mexeu no vento da cena.
 */
import type { VentoDaCena } from '../types/mapa/ambiente'

let ventoNaTela: VentoDaCena | null = null

export function definirVentoDaCena(vento: VentoDaCena | null): void {
  ventoNaTela = vento
}

export const ventoDaCenaAgora = (): VentoDaCena | null => ventoNaTela
