/**
 * A VIAGEM NA TELA DELA (27/12/2026): o que cada parte da tela lê da `fundo.viagem` que o mestre mandou. O fundo corre no
 * Pixi (`pixi/fundoDaCena.ts`), a tela balança na câmera (`efeitosDaTela/corpoNaCamera.ts`).
 */
import { familiaDoFundo, type FamiliaDoFundo } from '../../regras/fundoDaCena'
import type { ViagemDaCena } from '../../regras/veiculo/viagem'
import type { ViagemQueBalanca } from '../efeitosDaTela/corpoNaCamera'
import { efeitosDoMapaLigados, type PlayerViewSettings } from '../PlayerPanel'
import { prefersReducedMotion } from './constantes'

/** Quem pede menos movimento, desligou os "Efeitos do mapa" ou está no modo leve vê o fundo parado. */
export const fundoParado = (settings: PlayerViewSettings, modoLeve: boolean): boolean => prefersReducedMotion() || modoLeve || !efeitosDoMapaLigados(settings)

/** A viagem com o chão em que o veículo anda: a tela do piso de cima não tem o fundo, e balança igual à do piso de baixo. */
export interface ViagemNaTela extends ViagemDaCena {
  readonly familia: FamiliaDoFundo
}

/**
 * A viagem para as duas telas dela (a do piso e a do piso de baixo). `paisagem`: o fundo da cena; sem ele, o veículo anda em
 * terra. Sem balanço, o fundo e o som continuam.
 */
export const viagemNaTelaDela = (viagem: ViagemDaCena | undefined, paisagem: string | undefined, balanca: boolean): ViagemNaTela | undefined =>
  viagem === undefined ? undefined : { ...viagem, ...(balanca ? {} : { balanco: 0 }), familia: familiaDoFundo(paisagem) }

/** O que balança a tela agora. */
export const viagemQueBalanca = ({ viagem }: { readonly viagem?: ViagemNaTela }): ViagemQueBalanca | null => viagem ?? null
