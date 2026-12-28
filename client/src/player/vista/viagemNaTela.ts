/**
 * A VIAGEM NA TELA DELA (27/12/2026): o que cada parte da tela lê da `fundo.viagem` que o mestre mandou. O fundo corre no
 * Pixi (`pixi/fundoDaCena.ts`), a tela balança na câmera (`efeitosDaTela/corpoNaCamera.ts`).
 */
import { familiaDoFundo } from '../../regras/fundoDaCena'
import type { ViagemDaCena } from '../../regras/veiculo/viagem'
import type { ViagemQueBalanca } from '../efeitosDaTela/corpoNaCamera'
import { efeitosDoMapaLigados, type PlayerViewSettings } from '../PlayerPanel'
import { prefersReducedMotion } from './constantes'
import type { PlayerViewProps } from './props'

/** Quem pede menos movimento, desligou os "Efeitos do mapa" ou está no modo leve vê o fundo parado. */
export const fundoParado = (settings: PlayerViewSettings, modoLeve: boolean): boolean => prefersReducedMotion() || modoLeve || !efeitosDoMapaLigados(settings)

/** A viagem para as duas telas dela (a do piso e a do piso de baixo): sem balanço, o fundo e o som continuam. */
export const viagemNaTelaDela = (viagem: ViagemDaCena | undefined, balanca: boolean): ViagemDaCena | undefined => (viagem === undefined || balanca ? viagem : { ...viagem, balanco: 0 })

/** O que balança a tela agora. Sem fundo na cena, o veículo anda em terra. */
export const viagemQueBalanca = ({ viagem, fundoDaCena }: Pick<PlayerViewProps, 'viagem' | 'fundoDaCena'>): ViagemQueBalanca | null =>
  viagem === undefined ? null : { ritmo: viagem.ritmo, balanco: viagem.balanco, familia: familiaDoFundo(fundoDaCena?.paisagem) }
