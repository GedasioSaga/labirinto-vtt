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
export type { RecusaDaPedra } from '../net/protocoloDaFurtividade'
export type { MunicaoNaMao, PorqueLargou, RecusaDoCanhao, ResultadoDoTiro } from '../net/protocoloDoCanhao'
/** O motivo da tela quando o Lobby não aceita a ficha (`FichaRecusada`, mais abaixo, é o do vigia da nuvem do mestre). */
export type { FichaRecusada as MotivoDaFichaRecusada } from '../net/protocolo/fichaRecusada'

// Visão de jogador (o mestre testa a tela do jogador).
export type { FichaParaTeste, VisaoDeJogadorNoPainel } from '../net/visaoDeTeste/tipos'
export type { EstadoDaVisao } from '../net/visaoDeTeste/visaoDeTeste'

// Minijogos ao vivo: o convite, quem joga e o placar de cada jogo.
export type { AlavancaAoVivo, AlavancaConviteResultado, AlavancaParticipanteNoMestre, AlavancaVivoNoMestre } from '../net/alavancaNoHost'
export type { AlavancaStatus } from '../net/protocoloDaAlavanca'
export type { BolhaAoVivo, BolhaConviteResultado, BolhaParticipanteNoMestre } from '../net/bolhaNoHost'
export type { BolhaResultado, BolhaStatus } from '../net/protocoloDaBolha'
export type { DancaAoVivo, DancaConviteResultado, DancaParticipanteNoMestre } from '../net/dancaNoHost'
export type { CassinoAoVivo } from '../net/cassinoNoHost'
export type { AcaoDaLoja, LeilaoParaEla, MotivoDeSair } from '../net/protocoloDaLoja'
export type { BingoAoVivo } from '../net/bingoNoHost'
export type { PachinkoAoVivo } from '../net/pachinkoNoHost'
export type { ComandoNoBingo } from '../net/sessao/bingoNaSessao'
export type { FogoAoVivo, FogoConviteResultado, FogoParticipanteNoMestre } from '../net/fogoNoHost'
export type { FogoResumoDoPlacar, FogoStatus } from '../net/protocoloDoFogo'
export type { PescaAoVivo, PescaConviteResultado, PescaFase, PescaParticipanteNoMestre } from '../net/pescaNoHost'
export type { PeixeNoCesto } from '../net/protocoloDaPesca'
export type { TiroAoVivo, TiroConviteResultado, TiroFase, TiroParticipanteNoMestre } from '../net/tiroNoHost'
export type { PuzzleAoVivo } from '../net/puzzleNoHost'

// Jogos de mesa (xadrez, damas, dominó).
export type { ConviteNoMestre, PartidaNoMestre } from '../net/jogoDeMesaNoHost'
export type { JogoDeMesaEstadoMessage, MotivoDaRecusaDeMesa } from '../net/protocoloDoJogoDeMesa'

// Batalha (One Piece): a mira no fio e a conexão do host.
export type { BatalhaMiraMessage, MiraNaMesaNoFio } from '../net/protocoloDaBatalha'
export type { ConexaoNaBatalha, SaidaDaBatalha } from '../net/batalhaNoHost'

// Livro da mesa: a rede da cutscene e a ponte dos sons.
export type { LugarDaCutscene, ResultadoDoTocar } from '../net/redeDaCutscene'
export type { PonteDosSons } from '../net/ponteDosSons'

// Nuvem e Lobby: a publicação da pasta, a lista de jogadores e as decisões.
export type { ComandosDaR1 } from '../net/nuvem/comandosDaR1'
export type { CampanhaPublicada } from '../net/nuvem/estadoNoDisco'
export type { EnvioDaLista } from '../net/nuvem/membrosPendentes'
export type { EnvioDasImagens, ProgressoDasImagens } from '../net/nuvem/midiaNaNuvem'
export type { EscolhaDaDecisao } from '../net/nuvem/sincronizador'
// Voltar no tempo: a ficha do ponto que o Lobby não aceitaria, e quem lê um arquivo do ponto.
export type { FichaRecusada, LerDoPonto } from '../net/nuvem/nuvemNoApp'
