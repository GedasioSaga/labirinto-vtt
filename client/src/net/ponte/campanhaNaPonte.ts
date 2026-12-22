/**
 * A CAMPANHA na ponte do mestre (22/12/2026, itens 38 a 46): a página do diário mostrada à mesa, as cartas de baralho e a
 * data. Fica fora da sessão, como os sons: o que ela manda não depende do recorte do mapa, só de quem entrou na sala.
 * NEUTRO até a frente G encher: nada sai, e o que chega some.
 */
import type { AcaoDaJogadora, MotivoDaRecusaDeCartas } from '../campanha/protocoloDaCampanha'
import type { HostResult, HostSession, HostWorld } from '../hostSession'

export interface ContextoDaCampanha {
  lerSessao: () => HostSession | null
  world: () => HostWorld
  now: () => number
  dispatch: (result: HostResult) => Promise<void>
  reportError: (context: string, error: unknown) => void
  /** `false` = a ponte da Visão de jogador, que não pode tomar o lugar da mesa de verdade. */
  registrar: boolean
  /** O gesto dela numa mesa de cartas; `null` = feito. Ausente = esta mesa não joga cartas. */
  pedirCartas?: (playerId: string, nome: string, mesaId: string, acao: AcaoDaJogadora) => MotivoDaRecusaDeCartas | null
}

export interface CampanhaNaPonte {
  /** A mensagem `campanha.*` de quem ENTROU, ainda crua. */
  receberDaCampanha: (clientId: string, crua: Record<string, unknown>) => void
  /** Sala fechada: o que se lembrava de cada conexão some. */
  esquecerCampanha: () => void
}

export function criarCampanhaNaPonte(_ctx: ContextoDaCampanha): CampanhaNaPonte {
  return { receberDaCampanha: () => undefined, esquecerCampanha: () => undefined }
}
