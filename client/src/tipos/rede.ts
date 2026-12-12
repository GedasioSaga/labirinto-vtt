/**
 * OS TIPOS DA REDE QUE AS TELAS USAM (Fase 3 da arrumação, muro tela-sem-rede da
 * guarda): `components/` e `screens/` não importam `net/` direto. O tipo vem
 * daqui; o valor vem da fachada do assunto em `servicos/`.
 *
 * Só `export type`: o arquivo some no build, então não muda o que cada página
 * carrega. Tipo novo que uma tela precisa da rede entra aqui, na seção do
 * assunto. A definição continua em `net/`.
 */

// Sessão do mestre: jogadores, mundo, pedidos e o painel da sala.
export type {
  AppliedItems,
  EntregaDoNpc,
  GiveMapOutcome,
  HostWorld,
  LoanTerms,
  MasterChatState,
  PassagemNoPainel,
  PinClueState,
  PlayerInfo,
  PlayerNoteDelivery,
  SecretCheckState,
  TradeProposeRefusal,
  TradeProposeResult,
} from '../net/hostSession'
export type { HostBridge, RoomInfo, TunnelState } from '../net/hostBridge'
export type { ChatEntry } from '../net/protocol'

// Visão de jogador (o mestre testa a tela do jogador).
export type { FichaParaTeste, VisaoDeJogadorNoPainel } from '../net/visaoDeTeste/tipos'
export type { EstadoDaVisao } from '../net/visaoDeTeste/visaoDeTeste'
