/**
 * A CAMPANHA no jogador (22/12/2026, itens 42 a 44): a página mostrada, as mesas de cartas e a data, já recortadas para ela
 * no mestre. Quem desenha é `player/pagina/CampanhaDoJogador.tsx`. NEUTRO até a frente H2 encher: nada muda.
 */
import type { DataNoFio, MesaDeCartasNoFio, MotivoDaRecusaDeCartas } from '../../net/campanha/protocoloDaCampanha'
import type { PlayerState } from './estado'

export interface CampanhaDaJogadora {
  /** A página de PDF que o mestre mostra. `imagem` = `midia:<id>`. */
  pagina?: { id: string; titulo: string; imagem: string }
  /** As mesas de cartas abertas. Ausente = nenhuma. */
  mesas?: MesaDeCartasNoFio[]
  recusa?: { pedido: number; motivo: MotivoDaRecusaDeCartas }
  /** Ausente = o mestre não mostra a data. */
  data?: DataNoFio
}

export interface ContextoDoDespachoDaCampanha {
  readonly state: PlayerState
  readonly setState: (patch: Partial<PlayerState>) => void
}

export function criarDespachoDaCampanha(_ctx: ContextoDoDespachoDaCampanha): { despacharCampanha: (data: Record<string, unknown>) => void } {
  return { despacharCampanha: () => undefined }
}
