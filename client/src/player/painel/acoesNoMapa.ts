import type { FerramentaDeMedida } from '../../lib/batalha/ferramentasDoJogador'

// As ações de toque no mapa do painel do jogador (`PlayerPanel.tsx`): as peças de medir da batalha e a dica do modo ligado.

/** MODO BATALHA (B6): as peças de medir, na ordem do protótipo. */
export const PECAS_DE_BATALHA: readonly { ferramenta: FerramentaDeMedida; rotulo: string; icone: 'regua' | 'circulo' | 'cone' | 'olho' }[] = [
  { ferramenta: 'regua', rotulo: 'Medir', icone: 'regua' },
  { ferramenta: 'circulo', rotulo: 'Círculo', icone: 'circulo' },
  { ferramenta: 'cone', rotulo: 'Cone', icone: 'cone' },
  { ferramenta: 'visao', rotulo: 'Visão', icone: 'olho' },
]

const DICA_DA_PECA: Readonly<Record<FerramentaDeMedida, string>> = {
  regua: 'Arraste no mapa para medir em blocos, em linha reta. Esc sai.',
  circulo: 'Arraste do centro até a borda. + e − mudam o raio. Esc sai.',
  cone: 'Arraste de quem mede para a direção. Q e E giram, + e − mudam o tamanho. Esc sai.',
  visao: 'Arraste até o alvo: a linha mostra se uma parede que você conhece barra a visão. Esc sai.',
}

/** Os modos de toque no mapa que podem estar ligados: Sinalizar, Medir e Laser, e os dois do menu "Marcações". */
export interface MapActionsArmed {
  signal: boolean
  destination: boolean
  note: boolean
  measure: boolean
  laser: boolean
}

/**
 * A dica embaixo das peças "No mapa": a do modo ligado, ou o convite quando
 * nenhum está. É a única: o "Marcações" não escreve a sua, e duas dicas
 * anunciadas juntas se contradiziam (no notebook a coluna não fecha ao ligar).
 */
export function mapActionHint(armed: MapActionsArmed, pecaDaBatalha: FerramentaDeMedida | null): string {
  if (armed.signal) return 'Toque no mapa para sinalizar. No PC: Alt+clique ou segure o clique parado.'
  if (armed.destination) return 'Toque no destino, no mapa. Esc sai.'
  if (armed.note) return 'Toque onde anotar. Só você vê. Esc sai.'
  if (armed.measure && pecaDaBatalha !== null) return DICA_DA_PECA[pecaDaBatalha]
  if (armed.measure) return 'Arraste no mapa para medir. Esc sai.'
  if (armed.laser) return 'Segure e arraste no mapa para apontar. Quem está na sua cena vê. Esc sai.'
  return 'Escolha uma ação e toque no mapa.'
}
