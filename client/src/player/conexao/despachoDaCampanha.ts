/**
 * A CAMPANHA no jogador (22/12/2026, itens 42 a 44): a página mostrada, as mesas de cartas e a data, já recortadas para ela
 * no mestre. Quem desenha a página e as cartas é `player/pagina/CampanhaDoJogador.tsx`; a data fica no canto da tela
 * (`player/pagina/campanha/DataDaCampanha.tsx`). Hoje só a data chega ao estado: o resto vem com os itens 42 e 43.
 */
import { parseCampanhaHostMessage, type DataNoFio, type MesaDeCartasNoFio, type MotivoDaRecusaDeCartas } from '../../net/campanha/protocoloDaCampanha'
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

export function criarDespachoDaCampanha(ctx: ContextoDoDespachoDaCampanha): { despacharCampanha: (data: Record<string, unknown>) => void } {
  const guardarData = (nova: DataNoFio | null) => {
    const { data: _antes, ...resto } = ctx.state.campanha ?? {}
    ctx.setState({ campanha: nova === null ? resto : { ...resto, data: nova } })
  }
  return {
    despacharCampanha: (crua) => {
      const mensagem = parseCampanhaHostMessage(crua)
      if (mensagem?.type === 'campanha.data') guardarData(mensagem.data)
    },
  }
}
