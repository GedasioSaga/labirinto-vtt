/**
 * Os tipos da ponte do mestre (`hostBridge.ts`): o que ela recebe
 * (`HostBridgeDeps`), o que ela devolve (`HostBridge`) e as formas do
 * transporte (`InvokeFn`, `ListenFn`, `RoomInfo`, `TunnelState`).
 * `hostBridge.ts` reexporta tudo: quem importa de lá não muda.
 */
import type { CasasNoApp } from './casasNaPonte'
import type { InvokeArgs } from '@tauri-apps/api/core'
import type { DecisaoDoTiro, TiroDoMestre } from '../canhaoNoHost'
import type { MudancaDoMundoFeita, PreviaDoMundo } from './mundoQueMudaNaPonte'
import type { AutomacaoFeita, PreviaDaAutomacao, RodadaDaAutomacao } from './automacaoNaPonte'
import type { PedidoDeEco } from './ecoNaPonte'
import type { ToqueDaAutomacao } from '../sessao/automacaoNaSessao'
import type { EscritaDoMestre } from '../../regras/loja/doMestreNoLivro'
import type { GestoDoLeilao } from '../sessao/leilaoNaLoja'
import type { PorqueNaoRodou } from '../sessao/pinosNaSessao'
import type { PercebemDoMundo } from '../../regras/mundoQueMuda'
import type { Cronometro } from '../../regras/cronometro'
import type { HostResult } from '../sessao/resultadoDaSessao'
import type { PedidoDoMundo, VoltaDaViagem } from '../sessao/tiposDosPedidos'
import type { OpcoesDoRuido } from '../../lib/vida/ruidoDoMestre'
import type { FalasDitas, LeiturasDosCenarios } from '../../types/cenarioEFalas'
import type { UnlistenFn } from '@tauri-apps/api/event'
import type { ToastSink } from '../avisosDaPonte'
import type { MapData, PinPassage, Token } from '../../types/map'
import type { OwnerVisionRadii } from '../../lib/imposedOccupancy'
import type { StoredToken } from '../../lib/storedTokens'
import type { TravelLogEntry } from '../../lib/travelLog'
import type { SavedExploration, SavedMyNotes, SavedTable } from '../../lib/savedTable'
import type { ChatHistory } from '../../lib/chatStore'
import type { ChamadaAceita, MovimentoDeCabine } from '../../lib/cabine'
import type { ChaoDaReuniao, SeatHold } from '../../lib/gatherParty'
import type { AppliedItems, AppliedMove, AppliedPiso, AppliedVehicle, AppliedTokenEdit, AppliedPersonagem, AlvoDaEntrega, AvisoDaFichaQueDeu, EntregaDoNpc, AppliedLock, AppliedMark, TradeProposeResult, AppliedTransfer, GiveMapOutcome, GatherArrival, HostDiceRoll, HostPlayerLaser, HostMedidaDoJogador, HostSignal, HostWorld, MasterCall, MasterChatState, LoanTerms, MapChangeCause, PinClueState, PlayerInfo, PlayerNoteDelivery, PointActionRequest, SecretCheckState, HostSessionOptions } from '../hostSession'
import type { TradeProposal } from '../../lib/troca'
import type { ChatEntry } from '../protocol'
import type { LugarDaCutscene } from '../redeDaCutscene'
import type { RaioNaCena } from '../sessao/raiosNaSessao'
import type { ImagemDoChatNaPonte, ImagensDaMesa } from './imagemDoChatNaPonte'
import type { RedeDosSons } from '../ponteDosSons'
import type { PortaDasContas } from '../entradaComConta'
import type { RegrasDoBilhete } from '../../lib/nuvem/bilhete'
import type { AbaloContagem, AbaloOrigem, AbaloTextos } from '../../lib/abalo'
import type { PlayerScreen } from '../playerScreens'
import type { SementeDoDono } from '../visaoDeTeste/semente'
import type { PeriodoLido } from '../../lib/periodo'
import type { DiceRequest } from '../../lib/dice'
import type { OpcoesDaFalaDoMestre } from '../../lib/chat'
import type { ComNarracao } from '../../regras/narracao'
import type { AlvoDaNevoa, EscopoDaNevoa, ResultadoDoReinicio } from '../../regras/nevoaDoGrupo'
import type { VistoPelosJogadores } from '../../regras/salaSecretaApagada'
import type { ContextoDaCampanha } from './campanhaNaPonte'
import type { AppliedObjetoAberto } from '../objetoNoHost'
import type { AppliedPuzzle, PuzzleAoVivo } from '../puzzleNoHost'
import type { AppliedDocumento } from '../documentoNoHost'
import type { DancaAoVivo, DancaConviteResultado } from '../dancaNoHost'
import type { PescaAoVivo, PescaConviteResultado } from '../pescaNoHost'
import type { CassinoAoVivo } from '../cassinoNoHost'
import type { GestoDoMestre } from '../../regras/loja/agir'
import type { LojaAoVivo } from '../../regras/loja/aoVivo'
import type { ComandoNoBingo } from '../sessao/bingoNaSessao'
import type { CassinoConviteResultado, FestaNoMapaDoCassino } from '../sessao/cassinoNaSessao'
import type { TiroAoVivo, TiroConviteResultado } from '../tiroNoHost'
import type { CatalogoDeJogosDeMesa, JogosDeMesaNoMestre, ResultadoDoDesafio } from '../jogoDeMesaNoHost'
import type { JogoDeMesaMesaMessage } from '../protocoloDoJogoDeMesa'
import type { IdDoJogo, OpcoesDaPartida } from '../../lib/jogosDeMesa/contrato'
import type { FogoAoVivo, FogoConviteResultado } from '../fogoNoHost'
import type { AlavancaAoVivo, AlavancaConviteResultado, AlavancaVivoNoMestre } from '../alavancaNoHost'
import type { TremNaPonte } from './tremNaPonte'
import type { BolhaAoVivo, BolhaConviteResultado } from '../bolhaNoHost'
import type { DificuldadeBolha, ModoBolha } from '../../minigames/bolha/tipos'
import type { DificuldadeFogo, FerramentaFogo, ModoFogo } from '../../minigames/fogo/tipos'

export interface RoomInfo {
  code: string
  urls: string[]
  qrSvg: string
}

/** Estado do link público (Cloudflare Quick Tunnel) visto pelo painel. */
export type TunnelState =
  | { kind: 'idle' }
  | { kind: 'downloading'; progress: number }
  | { kind: 'connecting' }
  | { kind: 'ready'; url: string; qrSvg: string }
  | { kind: 'error'; message: string }

/** Formas mínimas que `invoke`/`listen` reais de `@tauri-apps/api` satisfazem. */
export type InvokeFn = (cmd: string, args?: InvokeArgs) => Promise<unknown>
export type ListenFn = (event: string, handler: (event: { payload: unknown }) => void) => Promise<UnlistenFn>

export interface HostBridgeDeps {
  invoke: InvokeFn
  listen: ListenFn
  /**
   * Cada `net_send` espera o anterior do MESMO jogador terminar (`criarSaidaEmOrdem`, `sempreEmFila`).
   * Ausente = só no app de verdade (`isTauri()`): lá o comando é assíncrono no Rust e a mensagem pequena
   * passava na frente do mapa grande do mesmo tique. Os transportes de teste entregam na ordem da chamada.
   */
  enviosEmFila?: boolean
  getMap: () => MapData
  /**
   * A aventura inteira: cena aberta e cenas de fundo. Ausente = só o mapa de
   * `getMap` (mapa solto), e todo jogador vê a cena aberta, como antes.
   */
  getWorld?: () => HostWorld
  /** `sceneId`: cena de FUNDO onde o token está; ausente = a cena aberta no editor. `caminho`: por onde o veículo andou, só para o desenho. */
  applyMove: (tokenId: string, x: number, y: number, sceneId?: string, rumo?: number, caminho?: AppliedMove['caminho']) => void
  /**
   * VEÍCULO no ATALHO NA MESMA CENA: a motorista passou pelo pino e o veículo
   * SALTA para (x, y) com todos a bordo (o passo de `applyMove` conferiria o
   * trajeto e a parede entre os pinos derrubaria quem vai a bordo), cada um no
   * afastamento quando a casa serve, senão na casa livre mais perto do
   * veículo — fora das casas de `hold` (quem atravessa depois). Ausente = `applyMove`.
   */
  applyVehicleHop?: (vehicleId: string, x: number, y: number, sceneId?: string, hold?: SeatHold) => void
  /**
   * FICHA GRANDE no ATALHO NA MESMA CENA: as fichas `tokenIds` acabaram de saltar para outro ponto de `sceneId`. O app confere se
   * alguma ficou com o corpo por cima de uma parede e avisa só o mestre; no passo comum, não. De uma cena a outra, quem confere é o
   * `applyTransfer`. Ausente = ninguém é avisado (a Visão de jogador: ali a ficha não saiu do lugar no mapa do mestre).
   */
  avisarCorpoNaParede?: (sceneId: string, tokenIds: readonly string[]) => void
  /**
   * CARAVANA: fichas do grupo que acompanham a caravana, SEM passar pelo
   * desfazer. Elas são consequência da edição que as disparou (o arrasto do
   * mestre, que já tem o seu passo): com histórico, cada Ctrl+Z desfaria um
   * seguidor só, e o seguidor refeito apagaria o refazer. Ausente = `applyMove`.
   */
  applyCaravanMoves?: (moves: readonly AppliedMove[]) => void
  /** Porta que o jogador abriu/fechou, já validada pela sessão (visível, destrancada, token perto). `sceneId` como em `applyMove`. */
  applyDoor: (wallId: string, open: boolean, sceneId?: string) => void
  /** ALAVANCA LIGADA A UMA ÁGUA (08/12/2026): o nível novo, já validado pela sessão. Ausente = a alavanca não mexe na água. */
  applyNivelDaAgua?: (aguaId: string, nivel: 'alta' | 'baixa', sceneId?: string) => void
  /** A GRADE, A JAULA E O PORTÃO (26/12/2026): a peça que a jogadora moveu, já validada; `destranca` = foi com a chave. Ausente = ninguém move com a mão. */
  applyPassagem?: (propId: string, abrir: boolean, destranca: boolean, sceneId?: string) => void
  /** O QUADRO E O EXTINTOR (29/12/2026): a mudança da jogadora numa peça, já validada (`HostResult.applyNaPeca`). Ausente = nada muda. */
  applyNaPeca?: (mudar: (map: MapData) => MapData, sceneId?: string) => void
  /** A alavanca de porta ou de água foi puxada por uma jogadora: o aviso dela some, se é dos que somem (`regras/avisoDeUso.ts`). */
  applyUsoDoAviso?: (pinId: string, sceneId?: string) => void
  /**
   * O MUNDO QUE MUDA (ideia 8): o app lê a ligação do gatilho na cena e diz o que mudaria (`null` = nada), muda o
   * estado da aventura (com as fichas dos jogadores paradas) e desfaz. Ausentes = o gatilho não faz nada.
   */
  previaDoMundo?: (pedido: PedidoDoMundo, fichasDosJogadores: ReadonlySet<string>) => PreviaDoMundo | null
  mudarOMundo?: (pedido: PedidoDoMundo, fixas: ReadonlySet<string>) => MudancaDoMundoFeita | null
  desfazerMudancaDoMundo?: (feita: MudancaDoMundoFeita, fixas: ReadonlySet<string>) => void
  /** O que os jogadores percebem da mudança (Livro › Aventura), lido na hora dos recados. Ausente = o padrão. */
  percebemDoMundo?: () => PercebemDoMundo
  /**
   * A AUTOMAÇÃO DOS ACIONÁVEIS (fatia e): o app relê a lista do acionável tocado na cena dele e a roda (`null` = nada
   * a rodar); `aoRodar` recebe cada rodada (a de agora, os passos com atraso, as voltas da esteira) para a ponte
   * difundir e mandar os avisos. `previaDaAutomacao` é o que o mestre lê no pedido do "eu aprovo". Ausentes = o toque
   * responde e nada roda. `getEstadosDoMundo` vai à sessão (o "só se" e o "emperrada quando" do toque).
   */
  previaDaAutomacao?: (toque: ToqueDaAutomacao) => PreviaDaAutomacao | null
  rodarAutomacao?: (toque: ToqueDaAutomacao, fixas: ReadonlySet<string>, aoRodar: (rodada: RodadaDaAutomacao) => void) => AutomacaoFeita | null
  getEstadosDoMundo?: HostSessionOptions['getEstadosDoMundo']
  /** O ECO DO MECANISMO (`ecoNaPonte.ts`): a poeira na tela do mestre e o susto dos NPCs. Ausente = só as jogadoras o percebem. */
  mostrarEco?: (pedido: PedidoDeEco) => void
  /** A PEDRA E A LANTERNA da jogadora (23/12/2026): a vida da cena que age. Ausente = os pedidos recusam. */
  furtividade?: HostSessionOptions['furtividade']
  /** A JOGADORA NO CANHÃO (25/12/2026): a tela do mestre que mostra quem usa e recebe o tiro. Ausente = ela não pega canhão. */
  canhao?: HostSessionOptions['canhao']
  /** Os cronômetros que a ponte manda aos jogadores; ausente = os da mesa (a store). A Visão de jogador põe os do teste por cima. */
  getCronometros?: () => readonly Cronometro[]
  /** MESA DE CARTAS (22/12/2026): o gesto da jogadora, aplicado no app (`campanhaNaPonte.ts`). Ausente = esta mesa não joga cartas. */
  pedirCartas?: ContextoDaCampanha['pedirCartas']
  /**
   * "Destrancar e abrir" do pedido da porta trancada: tirar o cadeado e abrir
   * a porta `wallId` (na cena de fundo `sceneId`, quando vier). Sem este
   * retorno, o pedido nem chega ao mestre — ninguém saberia atender — e o
   * jogador lê "O mestre disse não".
   */
  unlockAndOpenDoor?: (wallId: string, sceneId?: string) => void
  /** AS CASAS DA CIDADE (P31): quais o mestre abriu, e o que os botões do aviso da batida fazem. Ausente = a batida não vira aviso. */
  casas?: CasasNoApp
  /**
   * ESCONDER-SE: o "Deixar" do mestre liga "Oculto para jogadores" na ficha
   * `tokenId`, na cena `sceneId` (ausente = a aberta). Decisão do mestre: passo
   * do Ctrl+Z dele. Sem este retorno, o pedido é recusado na hora.
   */
  hideToken?: (tokenId: string, sceneId?: string) => void
  /**
   * ITEM PEGÁVEL: gravar a troca de lugar do item (pino que sai, mochilas
   * novas) na cena `change.sceneId` — a aberta quando ausente. Sem este
   * retorno, "Pegar" nem chega ao mestre e o jogador lê "O mestre disse não".
   */
  applyItems?: (change: AppliedItems) => boolean | void
  /**
   * Nome/foto novos do token do jogador, já validados pela sessão (o token é
   * dele e a foto é auto-contida). Opcional como `onSignal`: quem monta a
   * ponte sem este retorno simplesmente não oferece a edição ao jogador.
   */
  applyTokenEdit?: (edit: AppliedTokenEdit) => void
  /**
   * FICHA DE PERSONAGEM que o jogador criou ou editou, já validada e com a
   * edição aplicada (`HostSession`): gravar o personagem na aventura e, na
   * criação, ligar a ficha (token) a ele. A sessão só oferece a ficha quando o
   * mundo traz `rpg` (`getWorld`); quem serve `rpg` passa este retorno junto.
   */
  applyPersonagem?: (aplicado: AppliedPersonagem) => void
  /**
   * BAÚ, CAIXA E BARRIL: o jogador venceu o minigame do objeto (a sessão já
   * conferiu). O integrador grava o objeto aberto, a pastilha, a mochila e a
   * ficha de personagem, fora do Ctrl+Z do mestre. Opcional como `applyPersonagem`.
   * `false` = a ficha foi recusada e nada mudou (vale também para os dois de baixo).
   */
  applyObjetoAberto?: (aplicado: AppliedObjetoAberto) => boolean | void
  /**
   * PUZZLES: a ação de um jogador valeu (a sessão já conferiu). O integrador
   * grava numa vez só o progresso, a porta ligada, a mochila dos bonecos sem
   * ficha e as fichas de personagem, fora do Ctrl+Z do mestre. Opcional como
   * `applyObjetoAberto`: sem ele, nada muda e ninguém é avisado.
   */
  applyPuzzle?: (aplicado: AppliedPuzzle) => boolean | void
  /**
   * DOCUMENTOS: a leitura de um jogador valeu (a sessão já conferiu). O
   * integrador grava numa vez só as fichas cuja lista mudou e o papel pego no
   * mapa, fora do Ctrl+Z do mestre. Opcional como `applyPuzzle`.
   */
  applyDocumento?: (aplicado: AppliedDocumento) => boolean | void
  /**
   * FECHADURA COM SEGREDO: o jogador acertou a combinação (a sessão já
   * conferiu). O integrador abre a fechadura e destranca a porta ligada.
   * Opcional como `applyTokenEdit`.
   */
  applyLock?: (lock: AppliedLock) => void
  /**
   * BILHETE NO LUGAR: a marca que o jogador cravou (a sessão já conferiu). O
   * integrador a grava no mapa da cena. Opcional como `applyTokenEdit`: sem
   * ele, a marca não fica e o mestre não é avisado.
   */
  applyMark?: (mark: AppliedMark) => void
  /**
   * "Apagar" do aviso da marca: tira a marca `markId` da cena que a tem NA
   * HORA do clique (o mestre pode ter trocado de cena desde o aviso). `false`
   * quando ela já não estava em cena nenhuma.
   */
  removeMark?: (markId: string) => boolean
  /**
   * PISOS NA MESMA CENA: a ficha do jogador subiu/desceu pela escada, já
   * validada pela sessão. Opcional como `applyTokenEdit`: sem ele, o pedido do
   * jogador simplesmente não muda nada.
   */
  applyPiso?: (change: AppliedPiso) => void
  /**
   * VEÍCULO: a ficha do jogador subiu ou desceu, já validada pela sessão.
   * Opcional como `applyPiso`: sem ele, o "Subir"/"Descer" não muda nada.
   */
  applyVehicle?: (change: AppliedVehicle) => void
  /**
   * O mestre deixou o jogador passar: mover o token entre as cenas. `false`
   * quando não deu (cena sumiu, token sumiu) — o jogador recebe a recusa em
   * vez de "Você chegou". Sem este retorno, pedido de passagem nem chega ao
   * mestre: ninguém saberia atender.
   */
  applyTransfer?: (transfer: AppliedTransfer) => boolean
  /**
   * CABINE DE TRANSPORTE: quem passou pela parada levou a cabine — gravar a
   * posição nova na aventura. Só é chamado depois de `applyTransfer` mover a
   * ficha. Ausente = a cabine fica onde estava (o mestre a traz pelo painel).
   */
  applyCabine?: (movimento: MovimentoDeCabine) => void
  /**
   * CABINE DE TRANSPORTE: um jogador chamou a cabine — pôr a chamada na fila
   * da aventura. `false` quando não entrou (a parada já estava na fila, a
   * cabine chegou lá): aí o mestre não é avisado de novo. Ausente = a
   * chamada não chega a lugar nenhum (e o mestre não é avisado).
   */
  applyChamadaDeCabine?: (chamada: ChamadaAceita) => boolean
  /**
   * "Passar para pede" do pedido pelo pino trancado: trocar o modo do pino
   * `pinId` (na cena de fundo `sceneId`, quando vier; ausente = a aberta).
   * Com `exitId`, muda só o modo daquela saída extra (MODO POR SAÍDA).
   * Sem este retorno a linha do pedido trancado não oferece "Passar para pede".
   */
  setPinPassage?: (pinId: string, passagem: PinPassage, sceneId?: string, exitId?: string) => void
  /** "Ir lá" do aviso de chegada: abrir `sceneId` no editor com (`x`, `y`) no centro, no `piso` onde a ficha chegou. */
  onGoToScene?: (sceneId: string, x: number, y: number, piso: number) => void
  visionRadius?: number
  onPlayersChange?: (players: PlayerInfo[]) => void
  /** "Quem vê" de cada pino com lista (`pinId` -> jogadores); pino de "Todos" não aparece. Sala fechada = `{}`. */
  onPinAudiencesChange?: (audiences: Record<string, string[]>) => void
  /**
   * Diário de viagens (G15), a mais nova em cima: muda a cada ficha que troca
   * de cena, a cada "Desfazer" e ao abrir/fechar a sala. Só do mestre.
   */
  onTravelLogChange?: (log: TravelLogEntry[]) => void
  /**
   * PAINEL PISTAS: quem recebeu e quem leu cada pino (`pinId` -> estado). Sai a
   * cada mudança, inclusive na hora em que o jogador abre o cartão. Sala
   * fechada = `{}`.
   */
  onPinCluesChange?: (clues: Record<string, PinClueState>) => void
  /** "!" CENÁRIO (P4): quem está lendo ou leu cada "!" lido pela mesa, a cada mudança. Sala fechada = `{}`. */
  onLeiturasDosCenariosChange?: (leituras: LeiturasDosCenarios) => void
  /** "?" FALAS E PISTAS (P5): a quem cada entrada foi dita, a cada mudança. Sala fechada = `{}`. */
  onFalasDitasChange?: (ditas: FalasDitas) => void
  /** "Revelar para…" de cada ficha/escada/zona revelada a alguém (`itemId` -> jogadores). Sala fechada = `{}`. */
  onSecretRevealsChange?: (reveals: Record<string, string[]>) => void
  /** TESTES SECRETOS e as respostas, só para o painel do mestre. Sala fechada = `[]`. */
  onSecretChecksChange?: (checks: SecretCheckState[]) => void
  /**
   * MINIGAME DE DANÇA: a dança como o painel do mestre a lê (convite, quem
   * está pronto, placar ao vivo, desfecho), a cada mudança. Sala fechada = `null`.
   */
  onDancaChange?: (danca: DancaAoVivo | null) => void
  /** MINIGAME FOGO NA FLORESTA: o incêndio como o painel do mestre o lê (convite, quem joga, hash, desfecho). Sala fechada = `null`. */
  onFogoChange?: (fogo: FogoAoVivo | null) => void
  /** MINIGAME BOLHA D'ÁGUA: a partida como o painel do mestre a lê (convite, quem joga, desfecho). Sala fechada = `null`. */
  onBolhaChange?: (bolha: BolhaAoVivo | null) => void
  /** MINIGAME ALAVANCA DA PONTE: a rodada como o painel do mestre a lê (convite, quem gira, fase, resultado). Sala fechada = `null`. */
  onAlavancaChange?: (alavanca: AlavancaAoVivo | null) => void
  /**
   * MINIGAME DE PESCA: cada pino com pesca como o painel do mestre lê (quem
   * entrou, fase, lance k de N, medidor, cesto e maior peixe), a cada
   * mudança. Sala fechada = `[]`.
   */
  onPescaChange?: (pescas: PescaAoVivo[]) => void
  /** CASSINO: a peça aberta de cada jogadora, a cada mudança. Sala fechada = `[]`. */
  onCassinoChange?: (pecas: CassinoAoVivo[]) => void
  /** PINO NOVO: "começar uma batalha". Abre a escolha de sempre do mestre; nada começa sozinho. Ausente = só o aviso. */
  escolherABatalha?: () => void
  /** A LOJA: quem está em cada loja, o que olha e oferece, a cada mudança. Sala fechada = `[]`. */
  onLojasChange?: (lojas: LojaAoVivo[]) => void
  /** CASSINO: alguém ganhou bem; a máquina festeja no mapa do mestre. */
  onFestaDoCassino?: (festa: FestaNoMapaDoCassino) => void
  /** PUZZLES: quem está dentro de cada puzzle agora, a cada mudança (a página Jogos do mestre). Sala fechada = `[]`. */
  onPuzzlesChange?: (puzzles: PuzzleAoVivo[]) => void
  /**
   * MINIGAME DE TIRO: cada pino com barraca como o painel do mestre lê (quem
   * entrou, tentativas, pontos ao vivo, rodadas e a melhor), a cada mudança.
   * Sala fechada = `[]`.
   */
  onTiroChange?: (tiros: TiroAoVivo[]) => void
  /**
   * JOGOS DE MESA: convites e partidas como a janela do mestre lê (a visão do
   * lugar DELE, ou a de quem assiste), a cada mudança. Sala fechada = vazio.
   */
  onJogosDeMesaChange?: (jogos: JogosDeMesaNoMestre) => void
  /** JOGOS DE MESA: os motores que as mesas oferecem. Ausente = os do app (`lib/catalogoDosJogosDeMesa.ts`). */
  jogosDeMesa?: CatalogoDeJogosDeMesa
  onTunnelChange?: (state: TunnelState) => void
  /** Sinal aceito de um jogador (já validado e dentro do limite por segundo). */
  onSignal?: (signal: HostSignal) => void
  /** Laser de um jogador (lote ou fim do gesto), já validado e dentro do limite. */
  onPlayerLaser?: (laser: HostPlayerLaser) => void
  /** COMPARTILHAR COM O MESTRE (B6): a medida de um jogador (ou o apagar dela), só para a tela do mestre. */
  onMedidaDoJogador?: (medida: HostMedidaDoJogador) => void
  /** CONEXÃO (22/12/2026, item 38): a última ida e volta deste jogador, em ms; `null` = caiu. Só para a tela do mestre. */
  onConexaoDoJogador?: (playerId: string, ms: number | null) => void
  /** MODO BATALHA: a cena (`tableSceneKey`) está em batalha na sessão do mestre (`stores/batalhaStore.ts`). */
  getBatalha?: (sceneKey: string) => boolean
  /** MODO BATALHA: o host aceitou `blocos` para a ficha na cena, andando `casas`; o caminho andado soma. */
  onBatalhaAndou?: HostSessionOptions['onBatalhaAndou']
  /** MODO BATALHA (B6): o caminho andado da cena no mestre, que cada jogador recebe recortado. */
  getCaminhosDaBatalha?: HostSessionOptions['getCaminhosDaBatalha']
  /**
   * BATALHA F1: a ordem dos turnos na store do mestre (`ponteDaBatalha` de
   * `stores/batalhaStore.ts`). A sessão lê dela o recorte de cada jogador e
   * repassa o "Passar a vez", o Desfazer e os ajustes rápidos do jogador.
   */
  ponteDaBatalha?: HostSessionOptions['ponteDaBatalha']
  /**
   * BATALHA DBT: a batalha Dragon Ball Tales na store do mestre
   * (`ponteDaBatalhaDBT` de `stores/batalhaDBTStore.ts`). Mesmo papel da
   * ponte de cima, pelas mensagens `batalhaDBT.*`; sem ela a batalha DBT não
   * vai aos jogadores.
   */
  ponteDaBatalhaDBT?: HostSessionOptions['ponteDaBatalhaDBT']
  /** Fase 8: o 'Usar' fora da batalha pedido pelo jogador, na mesa do mestre (`stores/usoDoItemFora.ts`). */
  usarItemFora?: HostSessionOptions['usarItemFora']
  /** Decisão 9 dos itens: o "Dar a…" do jogador pela LAN, na batalha, só a aliado (`HostSessionOptions`). */
  motivoDoDarNaLuta?: HostSessionOptions['motivoDoDarNaLuta']
  /** MODO BATALHA: a ficha do jogador `nome` esbarrou numa parede que ele não via (`invisivel`: parede invisível); aviso só do mestre. */
  onEsbarrouNaParede?: HostSessionOptions['onEsbarrouNaParede']
  /** DIA/TARDE/NOITE: o período da sessão no mestre. O jogador só recebe o da cena dele (`luzParaJogador`). */
  getPeriodo?: () => PeriodoLido | null
  /** A troca de período em curso na cena (`HostSessionOptions.getPassagem`). */
  getPassagem?: HostSessionOptions['getPassagem']
  /** O sol do calendário da aventura (`HostSessionOptions.getHoraDoSol`). */
  getHoraDoSol?: HostSessionOptions['getHoraDoSol']
  /** A atmosfera do grupo todo (`HostSessionOptions.getAtmosferaDoGrupo`). */
  getAtmosferaDoGrupo?: HostSessionOptions['getAtmosferaDoGrupo']
  /** O CORPO NA TELA: os efeitos ligados na aventura (`HostSessionOptions.getCorpoNaTela`). */
  getCorpoNaTela?: HostSessionOptions['getCorpoNaTela']
  /** PRELÚDIO: o que cada jogadora pode ler (`HostSessionOptions.getPreludio`). */
  getPreludio?: HostSessionOptions['getPreludio']
  /** MISTURA LIVRE: o caderno do grupo e os números da mesa (`HostSessionOptions.getAlquimiaDoGrupo`), e onde guardar a página nova. */
  getAlquimiaDoGrupo?: HostSessionOptions['getAlquimiaDoGrupo']
  /** O QUE SE COLHE AQUI: o dia do mapa (`HostSessionOptions.getDiaDoMapa`). */
  getDiaDoMapa?: HostSessionOptions['getDiaDoMapa']
  definirAlquimiaDoGrupo?: (grupo: NonNullable<HostResult['alquimiaDoGrupo']>) => void
  /** NÉVOA DO GRUPO: o que a aventura deixa a quem faltou (`HostSessionOptions.getNevoaDoGrupo`). */
  getNevoaDoGrupo?: HostSessionOptions['getNevoaDoGrupo']
  /** TELA DA MESA: quantas telas estão conectadas mudou (entrou, caiu, sala fechou). */
  onTableScreensChange?: (screens: number) => void
  /** Chamado NOVO de um jogador: o bipe. A linha na caixa "Chamados" a ponte já põe. */
  onCall?: (call: MasterCall) => void
  /**
   * "Ir lá" do chamado e "Ver" do pedido de passagem: o editor vai à cena de
   * quem chamou ou pediu (`null` = mapa solto, a cena aberta) com a ficha dele
   * no centro. Ausente = sem "Ir lá" nem "Ver".
   */
  onGoToPoint?: (sceneId: string | null, x: number, y: number) => void
  /**
   * "Ir lá" de uma AÇÃO NO PONTO: abrir a cena do pedido centrada no ponto e
   * marcá-lo. Sem este retorno a linha da Caixa vem sem o "Ir lá" (o pedido
   * continua chegando, e "Nada aqui"/"Visto" respondem igual).
   */
  onPointActionGo?: (request: PointActionRequest) => void
  /**
   * "Guardar ficha": tirar a ficha `tokenId` do mapa (da cena de fundo
   * `sceneId`, quando vier; ausente = a cena aberta). Sem este retorno e o
   * `restoreToken`, o mestre não tem "Guardar ficha".
   */
  removeToken?: (tokenId: string, sceneId?: string) => void
  /** A ficha guardada volta ao mapa, igual ao que era, na cena `sceneId` (ausente = a aberta). */
  restoreToken?: (token: Token, sceneId?: string) => void
  /** Retomar a mesa: a mesa guardada desta aventura (`null` = nenhuma). Ausente = a ponte não retoma. */
  loadTable?: () => SavedTable | null
  /** Grava a mesa a cada mudança de dono, raio ou cena. Ausente = nada é gravado. */
  saveTable?: (table: SavedTable) => void
  /** Retomar a mesa: o mapa explorado guardado de cada jogador (`null` = nenhum). Só é lido ao retomar. */
  loadExploration?: () => SavedExploration | null
  /** Grava o mapa explorado pouco depois de mudar e ao fechar a sala. Ausente = nada é gravado. */
  saveExploration?: (exploration: SavedExploration) => void
  /**
   * MINHAS NOTAS guardadas da mesa (`null` = nenhuma). Lidas a cada sala que
   * abre, retomada ou não: a nota é do jogador, não do assento.
   */
  loadMyNotes?: () => SavedMyNotes | null
  /** Grava as notas pouco depois de um jogador mudar as dele e ao fechar a sala. Ausente = nada é gravado. */
  saveMyNotes?: (notes: SavedMyNotes) => void
  /**
   * CONTAS DOS JOGADORES: quem confere nome + PIN e o aparelho lembrado, e
   * guarda o aparelho novo (`net/entradaComConta.ts`). Ausente = esta sala
   * não aceita conta: o `join` com PIN é recusado sem ler conta nenhuma (a
   * Visão de jogador nunca cria nem lê as contas de verdade).
   */
  contas?: PortaDasContas
  /**
   * ENTRAR PELO LOBBY: a chave, o código e o relógio da sala publicada no
   * Lobby agora (`net/nuvem/salaNoLobby.ts`, `regrasDoBilhete`), com que o
   * `join` com bilhete é conferido. Ausente, ou `null`, = a sala não está no
   * Lobby: o bilhete é recusado (`unavailable`), e código, nome e PIN seguem.
   */
  regrasDoBilhete?: () => RegrasDoBilhete | null
  /** DADO ROLADO NA SALA: toda rolagem da mesa (a de um jogador e a do mestre, a escondida marcada). */
  onDiceRoll?: (roll: HostDiceRoll) => void
  /** CHAT, leitura do mestre: o Global e as cenas com conversa, a cada linha nova ou apagada. */
  onMasterChatChange?: (chat: MasterChatState) => void
  /**
   * CHAT SALVO: a conversa guardada da mesa desta sala, lida ao abrir (com ou
   * sem "Retomar": a conversa é da aventura, não dos assentos). Rejeitar =
   * a sala abre sem histórico e o mestre vê um aviso. Ausente = sem disco.
   */
  loadChat?: () => Promise<ChatHistory>
  /** CHAT SALVO: grava a linha nova no fim do canal (`sceneKey` `null` = Global). Rejeitar = aviso, o chat segue. */
  appendChat?: (sceneKey: string | null, entry: ChatEntry) => Promise<void>
  /** CHAT SALVO: o mestre apagou a linha `id`: ela sai do arquivo do canal. Rejeitar = aviso, o chat segue. */
  deleteChat?: (sceneKey: string | null, id: string) => Promise<void>
  /** IMAGEM DO CHAT (`imagemDoChatNaPonte.ts`): abrir, reduzir, guardar e a chave dos jogadores. Ausente = mesa sem imagem no chat. */
  imagensDoChat?: ImagensDaMesa
  now?: () => number
  /**
   * Para onde vão os avisos desta ponte (pedidos, erros, "Ana entrou").
   * Ausente = a pilha do editor (`useToastStore`). A Visão de jogador passa o
   * dela, que marca "Teste ·" e cala os avisos que só relatam.
   */
  toasts?: ToastSink
  /**
   * De quanto em quanto tempo sai o broadcast AGENDADO (as edições do mestre
   * juntas, `notifyMapChanged`). Ausente = `BROADCAST_THROTTLE_MS`. O que o
   * jogador faz sai na hora do mesmo jeito. A Visão de jogador usa um maior:
   * o recorte do jogador de teste corre no thread do editor.
   */
  broadcastThrottleMs?: number
  /**
   * `true` = ninguém olha a tela agora (a janela da Visão de jogador escondida):
   * o broadcast agendado não sai. Quem pausa chama `notifyMapChanged` quando
   * a tela volta, e um broadcast leva tudo o que mudou. Ausente = nunca pausa.
   */
  broadcastPaused?: () => boolean
  /**
   * SONS AO VIVO: `false` = esta ponte NÃO se registra na aba Sons
   * (`net/ponteDosSons.ts`) ao abrir a sala — a Visão de jogador, cuja sala de
   * teste é local e não pode roubar o som da mesa de verdade. Ausente = registra.
   */
  redeDosSons?: boolean
  /**
   * CUTSCENE EM VÍDEO, MODO TREINO (18/11/2026): `'teste'` = a ponte da Visão
   * de jogador. Ela se registra na página Cutscenes no lugar do teste (com o
   * teste aberto, "Tocar para todos" toca só na janela de teste), escreve a
   * exibição à parte da sala, e o vídeo que chega ao fim NÃO conta como
   * exibido nem sobe para a Galeria. Ausente = a sala de verdade, que se
   * registra junto com os sons (`redeDosSons`).
   */
  lugarDaCutscene?: LugarDaCutscene
  /**
   * JOGADORES VISTOS (Livros de regras > Jogadores): `false` = os nomes desta
   * ponte NÃO vão para `<appData>/livros/jogadores-vistos.json`, que vale para
   * o app inteiro. É a Visão de jogador: o "Teste Jogador" de um teste não
   * pode virar nome visto na mesa de verdade. Ausente = registra (só no app
   * instalado, `registrarNomesVistos`).
   */
  registrarJogadoresVistos?: boolean
}

export interface StartOptions {
  /** `true` = "Retomar a mesa": quem entrar com o nome de um assento guardado reencontra as fichas. */
  resume?: boolean
}

/**
 * `RedeDosSons` — SONS AO VIVO (fatia F4): tocar, parar, volume e pré-carga a
 * quem o seletor escolheu (`net/ponteDosSons.ts`). Só com sala aberta, quando
 * a ponte também se registra lá.
 */
export interface HostBridge extends RedeDosSons, TremNaPonte {
  start(options?: StartOptions): Promise<RoomInfo>
  stop(): Promise<void>
  /**
   * O mapa da cena aberta mudou. `'history'` = foi desfazer/refazer: a
   * caravana não lê isso como arrasto (`HostSession.followCaravans`).
   */
  notifyMapChanged(cause?: MapChangeCause): void
  assignToken(playerId: string, tokenId: string): void
  unassignToken(playerId: string, tokenId: string): void
  /** AJUDANTE CONTRATADO: empresta e arma o despertador do prazo (a ficha volta sozinha). */
  lendToken(playerId: string, tokenId: string, terms: LoanTerms): void
  kick(clientId: string): Promise<void>
  players(): PlayerInfo[]
  /**
   * MOVIMENTO IMPOSTO: o raio que o host aplica a cada ficha com dono, neste
   * `map` (`HostSession.tokenVisionRadii`). Sala fechada = nenhum raio.
   */
  tokenVisionRadii(map: MapData): OwnerVisionRadii
  /** O que os jogadores já viram de `map` (`HostSession.vistoPelosJogadores`). `null` = sala fechada. */
  vistoPelosJogadores(map: MapData): VistoPelosJogadores | null
  /** Jogadores com conexão viva agora (0 com a sala fechada): quem cai se o mestre fechar o app. */
  connectedPlayerCount(): number
  room(): RoomInfo | null
  /** Nunca rejeita: falha vira estado `error` + toast. */
  startTunnel(): Promise<void>
  stopTunnel(): Promise<void>
  tunnel(): TunnelState
  /** Ponteiro do laser em px de mundo; sai em lotes de no máximo 1 envio a cada `LASER_SEND_INTERVAL_MS`. */
  laserMove(x: number, y: number): void
  /** Soltou o laser: `laser {off}` para todos, só se algo foi enviado desde o último off. */
  laserOff(): void
  /** Raio de visão só deste jogador (`null` = global). Vem de um slider: o snapshot sai pelo throttle do mapa. */
  setVisionRadius(playerId: string, radius: number | null): void
  /** "Fator de visão" deste jogador (`null` = x1,0). Vem de um slider: mesmo throttle do raio. */
  setVisionFactor(playerId: string, factor: number | null): void
  /**
   * "Quem vê" do pino: só `playerIds` o recebem; `null` = Todos. Snapshot na
   * hora — o jogador marcado vê o pino sem recarregar, e o desmarcado o perde.
   */
  setPinAudience(pinId: string, playerIds: readonly string[] | null): void
  /**
   * "Mostrar agora a…": o cartão do pino abre sozinho na tela deste jogador.
   * `true` = saiu; `false` = não deu (ele saiu da cena, caiu, o pino sumiu ou
   * ficou oculto); `null` = sala fechada. Com "Só estes", ele entra na lista:
   * snapshot na hora e o painel recebe a lista nova.
   */
  showPin(playerId: string, pinId: string): boolean | null
  /**
   * "LER AGORA" do "!" Cenário (P4): a revelação abre na tela destes jogadores
   * (`null` = todos na cena do pino). Devolve quem recebeu (vazio = ninguém:
   * fora da cena, caído, pino oculto) ou `null` com a sala fechada. O snapshot
   * sai antes, para o "!" "só quando eu mandar" já chegar com o texto.
   */
  lerCenario(pinId: string, playerIds: readonly string[] | null): string[] | null
  /**
   * "DIZER AGORA" de uma entrada do "?" (P5): a estes jogadores (`null` =
   * todos na cena do pino). Devolve quem ouviu (vazio = ninguém) ou `null`
   * com a sala fechada. O snapshot sai antes, já com a entrada no "?" deles.
   */
  dizerFala(pinId: string, falaId: string, playerIds: readonly string[] | null): string[] | null
  /**
   * "Revelar para…" da ficha secreta, escada secreta ou zona oculta: só
   * `playerIds` a recebem; `null` ou `[]` = segredo de todos. Snapshot na hora —
   * quem descobriu vê sem recarregar, e o desmarcado perde no mesmo pacote.
   */
  setSecretReveal(itemId: string, playerIds: readonly string[] | null): void
  /** "Revelar planta": snapshot imediato com a planta inteira explorada (fora de zona oculta ativa). */
  revealPlan(playerId: string): void
  /** "Esconder de novo": snapshot imediato com exploração e portas lembradas zeradas. */
  hidePlan(playerId: string): void
  /**
   * VISÃO DE JOGADOR, "Esquecer tudo" (só a ponte de teste chama): a memória
   * do jogador em TODAS as cenas volta a zero, a das fichas dele junto, e o
   * snapshot sai na hora com a névoa do que a ficha vê agora.
   */
  forgetPlayerMemory(playerId: string): void
  /** REINICIAR A NÉVOA (22/12/2026, item 25) de um ou de todos, da cena aberta ou da campanha. `null` com a sala fechada. */
  reiniciarNevoa(alvo: AlvoDaNevoa, escopo: EscopoDaNevoa): ResultadoDoReinicio | null
  /** O mestre ligou "quem faltou recebe": o que o grupo abriu sai agora a quem estava esperando. */
  entregarNevoaDoGrupo(): void
  /**
   * VISÃO DE JOGADOR: a memória do dono da ficha `tokenId` como a mesa a
   * gravaria agora (assento, raio, fator e o explorado do térreo de cada cena),
   * para o teste começar dali. SÓ LEITURA: não grava, não manda nada a ninguém
   * e devolve cópia. `null` = sala fechada ou ficha sem dono.
   */
  seatSeedFor(tokenId: string): SementeDoDono | null
  /**
   * "Revelar planta para…" da lista Cenas: a planta de `sceneId` para estes
   * jogadores, mesmo fora dela (aparece quando chegarem). Devolve quantos
   * ganharam, ou `null` com a sala fechada. Snapshot na hora.
   */
  revealPlanFor(sceneId: string, playerIds: readonly string[]): number | null
  /**
   * "Dar o que o grupo viu": o jogador ganha o que os colegas viram na cena
   * onde ele está. Devolve quantos colegas tinham visto algo lá (0 = nada a
   * dar), ou `null` com a sala fechada. Snapshot na hora.
   */
  giveGroupView(playerId: string): number | null
  /**
   * "Passar o mapa de Ana a…": o que `fromPlayerId` explorou na cena onde está
   * vai à memória de `toPlayerId`; o aviso sai a ele e o snapshot na hora.
   * `false` quando nada passou (sala fechada, doador sem mapa da cena).
   */
  shareMap(fromPlayerId: string, toPlayerId: string): boolean
  /**
   * MAPA DE PAPEL — "Dar um mapa a…": grava as Salas `roomIds` da cena
   * `sceneId` (`null` = mapa solto) na memória de `playerId`; o aviso sai a ele
   * e o snapshot na hora. Devolve quantas Salas entraram (0 = nada: sala
   * fechada, cena sumiu ou só Salas que o jogador não pode ver agora) ou
   * `memoria-cheia` (cena nova com a memória dele no teto: nada foi gravado).
   */
  giveRoomsMap(playerId: string, sceneId: string | null, roomIds: readonly string[]): GiveMapOutcome
  /**
   * "Mandar para…" do painel Grupo: leva a ficha do jogador para `toSceneId`,
   * no pino `pinId` ou no centro (`null`), sem pedido. `false` quando não deu
   * (sala fechada, destino ou ficha sumiram): o painel avisa e fica aberto.
   * `gatherAt`: "Reunir o grupo aqui" — chega nessa casa, com o aviso de
   * reunião; a montaria e o familiar, nas casas que o plano deu a eles.
   * `tokenId`: a cabine contínua ao par leva ESTA ficha dele (`hostSession.sendPlayer`).
   */
  sendPlayer(playerId: string, toSceneId: string, pinId: string | null, gatherAt?: GatherArrival, tokenId?: string): boolean
  /** O mapa `to` como a dona da ficha o tem na tela, para achar a casa dela (`hostSession.chaoDaDona`). `null` = sem dona, ou sala fechada. */
  chaoDaDona(tokenId: string, to: MapData, onde: { x: number; y: number; piso?: number }): ChaoDaReuniao | null
  /**
   * "Trazer" do painel Grupo: a ficha `tokenId` do jogador, que ficou em
   * outra cena, vem para o lado dele. Não é viagem: sem "Você chegou" e fora
   * do diário. `false` quando não deu (sala fechada, ficha já na cena dele).
   */
  bringToken(playerId: string, tokenId: string): boolean
  /**
   * CARAVANA: "Desembarcar" a caravana do mapa-mundi `sceneId` na cidade sob
   * ela (o mesmo botão do aviso "A caravana chegou a…"). `false` quando
   * ninguém chegou (sala fechada, caravana fora da cidade, cena sumiu).
   */
  disembarkCaravan(sceneId: string): boolean
  /**
   * Responde um pedido de passagem pela ficha do jogador no Grupo: o mesmo
   * "Deixar ir"/"Não" do aviso flutuante (que some junto). Pedido que já não
   * espera não faz nada.
   */
  answerTravel(requestId: string, allow: boolean): void
  /**
   * Recado do mestre a quem está na cena `sceneId`. Devolve quantos jogadores
   * receberam (0 = ninguém lá), ou `null` com a sala fechada. `playerIds`:
   * só esses, entre os que estão na cena; ausente = a cena inteira.
   */
  sceneNote(sceneId: string, text: string, playerIds?: readonly string[]): number | null
  /**
   * "Pausar" da lista Cenas: pausa ou solta a cena `sceneId` e avisa quem
   * está lá. `false` com a sala fechada (não há pausa sem sala).
   */
  setScenePaused(sceneId: string, paused: boolean): boolean
  /**
   * "Recado" da linha do jogador no Grupo: só ele recebe. `sent` = saiu agora;
   * `queued` = ele está fora e recebe ao voltar; `null` = sala fechada, texto
   * vazio ou jogador que já não existe.
   */
  playerNote(playerId: string, text: string): PlayerNoteDelivery
  /** O RAIO DA ATMOSFERA nesta cena: o lugar sai só a quem o vê (`sessao/raiosNaSessao.ts`). Devolve quem viu; vazio com a sala fechada. */
  cairRaio(mapId: string, raio: RaioNaCena): string[]
  /**
   * MOEDAS E TROCA — "Propor troca…" do Grupo: a oferta vai só ao jogador
   * `playerId`, pela ficha `tokenId`, e a linha dela fica na Caixa até ele
   * responder. Sem sala, ou sem quem grave a mochila, não sai (`unavailable`).
   */
  proposeTrade(playerId: string, tokenId: string, proposta: TradeProposal): TradeProposeResult
  /** O NPC ENTREGA (N2, 02/12): as fichas de jogador encostadas no NPC; sala fechada = nenhuma. */
  alvosDaEntregaDoNpc(npcTokenId: string): AlvoDaEntrega[]
  /**
   * N2: o "Entregar item" do cartão do token e da ficha do NPC. Grava pelo caminho dos itens e, depois do recorte
   * novo, manda "Hector 2 te entregou …" ao dono da ficha. `null` = entregou; texto = por que não (o mestre lê).
   */
  entregarDoNpc(entrega: EntregaDoNpc): string | null
  /** N2: o "Dar a…" da ficha do mestre gravou numa ficha de jogador: o mesmo aviso ao dono dela. Sala fechada = nada. */
  avisarEntregaDaFicha(aviso: AvisoDaFichaQueDeu): void
  /**
   * "Desfazer" do diário: devolve a ficha da viagem `entryId` à cena e à casa
   * de onde saiu, e tira a linha do diário. Só vale para a ÚLTIMA viagem do
   * jogador; `false` quando não deu (sala fechada, viagem velha, a ficha já
   * saiu da cena de destino, a cena de volta sumiu) — nada muda.
   */
  undoTravel(entryId: string): boolean
  /**
   * Ctrl+Z do "Enviar para cena": devolve a ficha `tokenId` do jogador à cena
   * `back.sceneId`, na casa (`back.x`, `back.y`) — ou na livre ao lado —, e a
   * tela dele volta junto (`scene.changed` `by: 'master'`). Se a última viagem
   * dele no diário foi essa ida, a linha sai. `false` quando não deu (sala
   * fechada, ficha que não é dele ou já saiu da cena dele, cena sumida).
   * `back.size`: o lado que ela tinha antes da ida (volta com ele, não com o
   * padrão da cena); ausente = volta como entra lá. `back.juntas`: as outras
   * fichas dele no mesmo envio, que voltam com ela, cada uma ao lugar de antes.
   */
  returnPlayer(playerId: string, tokenId: string, back: VoltaDaViagem): boolean
  /**
   * "Guardar ficha" do card de quem foi embora: as fichas dele saem do mapa
   * (param de ocupar o corredor) e voltam sozinhas, no mesmo lugar e de novo
   * dele, quando ele voltar. Dispensar ou fechar a sala também as devolve ao
   * mapa, sem dono; e Salvar as grava no arquivo (ver `storedTokens`): guardar
   * nunca apaga ficha. `false` com a sala fechada, jogador conectado ou
   * desconhecido, ou nada a guardar.
   */
  storeTokens(playerId: string): boolean
  /**
   * "Emprestar ficha a" do card de quem foi embora: as fichas dele passam a ser
   * jogadas por `borrowerId` até ele voltar (`HostSession.lendTokens`). `false`
   * (com aviso ao mestre) quando nada foi emprestado: sala fechada, dono
   * conectado, quem recebe fora, ou ficha de outra cena.
   */
  lendTokens(ownerId: string, borrowerId: string): boolean
  /** "Tomar de volta" da ficha emprestada. `false` com a sala fechada ou nada emprestado. */
  endLoans(ownerId: string): boolean
  /**
   * Cópia das fichas guardadas agora, com a cena de onde cada uma saiu. Quem
   * grava o mapa as põe de volta no arquivo (`withStoredTokens`): senão
   * Guardar + Salvar + fechar a janela apagava a ficha, que só existia aqui.
   */
  storedTokens(): StoredToken[]
  /**
   * RUÍDO NO MAPA em (`x`, `y`) da cena aberta, com alcance em casas. Sai só a
   * direção, só para quem está perto. Devolve quantos ouviram (0 = ninguém
   * perto), ou `null` com a sala fechada.
   */
  /** R3.3: `opcoes` leva o piso, o "Deixar ouvirem" e `aoOuvir` (os playerIds de quem ouviu, para o aviso do mestre). */
  noise(x: number, y: number, rangeCells: number, opcoes?: OpcoesDoRuido & { aoOuvir?: (playerIds: readonly string[]) => void }): number | null
  /**
   * TESTE SECRETO: pede o teste `label` a estes jogadores. Devolve quantos
   * foram pedidos (0 = nenhum escolhido joga agora), ou `null` com a sala
   * fechada. As respostas chegam por `onSecretChecksChange` e num aviso.
   */
  secretCheck(label: string, playerIds: readonly string[]): number | null
  /** "Encerrar" o teste: quem não respondeu tem o cartão fechado. */
  closeSecretCheck(checkId: string): void
  /**
   * MINIGAME DE DANÇA: chama estes jogadores para a dança do pino `pinId`.
   * O resultado diz quantos foram chamados, ou por que não saiu; `null` com a
   * sala fechada. O resto chega por `onDancaChange`.
   */
  convidarParaDanca(pinId: string, playerIds: readonly string[]): DancaConviteResultado | null
  /** Todos os prontos começam juntos. `false` = ninguém pronto, fora de fase ou sala fechada. */
  comecarDanca(): boolean
  /** "Pausar para todos" / "Retomar para todos". */
  pausarDanca(): boolean
  retomarDanca(): boolean
  /** "Encerrar para todos": sem desfecho, nada ganho nem perdido. */
  encerrarDanca(): boolean
  /** A dança de agora (ou a última), para o painel; `null` = nenhuma, ou sala fechada. */
  danca(): DancaAoVivo | null
  /**
   * MINIGAME FOGO NA FLORESTA: chama estes jogadores (cada um com a ferramenta
   * inicial) para o incêndio do pino `pinId`, em equipe ou cada um no seu.
   * `null` com a sala fechada. O resto chega por `onFogoChange`.
   */
  convidarParaFogo(pinId: string, convidados: readonly { playerId: string; ferramenta: FerramentaFogo }[], modo: ModoFogo): FogoConviteResultado | null
  /** Troca a ferramenta inicial de um convidado (só antes de começar). */
  mudarFerramentaNoFogo(playerId: string, ferramenta: FerramentaFogo): boolean
  /** Todos os prontos começam juntos, na dificuldade dada. `false` = ninguém pronto, fora de fase ou sala fechada. */
  comecarFogo(dificuldade: DificuldadeFogo): boolean
  pausarFogo(): boolean
  retomarFogo(): boolean
  /** "Encerrar para todos": sem desfecho. */
  encerrarFogo(): boolean
  /** O fogo de agora (ou o último), para o painel; `null` = nenhum, ou sala fechada. */
  fogo(): FogoAoVivo | null
  /**
   * MINIGAME BOLHA D'ÁGUA: chama estes jogadores para a bolha do pino `pinId`,
   * em equipe (a mesma partida, cada um na sua cópia) ou cada um no seu.
   * `null` com a sala fechada. O resto chega por `onBolhaChange`.
   */
  convidarParaBolha(pinId: string, playerIds: readonly string[], modo: ModoBolha): BolhaConviteResultado | null
  /** Todos os prontos começam juntos, na dificuldade dada. `false` = ninguém pronto, fora de fase ou sala fechada. */
  comecarBolha(dificuldade: DificuldadeBolha): boolean
  pausarBolha(): boolean
  retomarBolha(): boolean
  /** "Encerrar para todos": sem desfecho. */
  encerrarBolha(): boolean
  /** A bolha de agora (ou a última), para o painel; `null` = nenhuma, ou sala fechada. */
  bolha(): BolhaAoVivo | null
  /**
   * MINIGAME ALAVANCA DA PONTE: chama até 4 jogadores para girar juntos a
   * alavanca do desafio `pinId`. `null` com a sala fechada. O resto chega por
   * `onAlavancaChange`; a rodada ao vivo, por `vivoDaAlavanca`.
   */
  convidarParaAlavanca(pinId: string, playerIds: readonly string[]): AlavancaConviteResultado | null
  /** Começa com os prontos. `false` = ninguém pronto, fora de fase ou sala fechada. */
  comecarAlavanca(): boolean
  pausarAlavanca(): boolean
  retomarAlavanca(): boolean
  /** "Encerrar": sem desfecho, a ponte continua erguida. */
  encerrarAlavanca(): boolean
  /** A alavanca de agora (ou a última), para o painel; `null` = nenhuma, ou sala fechada. */
  alavanca(): AlavancaAoVivo | null
  /** Tempo, ponte, corrente e giros da rodada que corre; `null` = sem rodada, ou sala fechada. */
  vivoDaAlavanca(): AlavancaVivoNoMestre | null
  /**
   * MINIGAME DE PESCA ("Mestre chama"): chama estes jogadores para a pesca do
   * pino `pinId`. O resultado diz quantos entraram, ou por que não saiu;
   * `null` com a sala fechada. O resto chega por `onPescaChange`. Não há
   * desfecho com efeito: prêmio e consequência são só texto.
   */
  convidarParaPesca(pinId: string, playerIds: readonly string[]): PescaConviteResultado | null
  /** "Pausar para todos" / "Continuar" da pesca do pino. `false` = fora de fase ou sala fechada. */
  pausarPesca(pinId: string): boolean
  retomarPesca(pinId: string): boolean
  /** "Encerrar para todos" da pesca do pino. */
  encerrarPesca(pinId: string): boolean
  /** CASSINO: chama estas jogadoras para a peça `pinId`; cada uma pode recusar. `null` = sala fechada. O resto chega por `onCassinoChange`. */
  chamarParaOCassino(pinId: string): CassinoConviteResultado | null
  /** BINGO: os botões do mestre no globo `pinId` (começar, cantar, encerrar) e a cartela dele. O que mudou chega por `onCassinoChange`. */
  comandoNoBingo(pinId: string, comando: ComandoNoBingo): void
  /** A LOJA: aceitar, pedir outro preço, recusar, mudar o humor… com a jogadora que está nela. Devolve a frase de por que não deu; `null` = feito. */
  responderNaLoja(playerId: string, gesto: GestoDoMestre): string | null
  /** Um bilhete a todas as que estão na loja do ponto `pinId`. */
  bilheteNaLoja(pinId: string, texto: string): void
  /** Desfaz a venda inteira, ou nada: devolve a frase de por que não dá. */
  desfazerNaLoja(vendaId: string): string | null
  /** O leilão da loja do ponto: abrir, bater agora ou recolher a peça. Devolve a frase de por que não deu; `null` = feito. */
  leilaoNaLoja(pinId: string, gesto: GestoDoLeilao): string | null
  /** O que o mestre escreve no livro da loja, gravado por esta sala (a de teste, na Visão de jogador). `null` = feito. */
  livroNaLoja(pinId: string, gesto: EscritaDoMestre): string | null
  /** PINO NOVO: "eu mando". Roda as frases do mestre, ou só a `frase`; o que não é `feito` diz por que não rodou. */
  mandarNoPino(pinId: string, frase?: string): 'feito' | PorqueNaoRodou
  /** Cada pino com pesca, para o painel; `[]` = nenhuma, ou sala fechada. */
  pesca(): PescaAoVivo[]
  /**
   * JOGOS DE MESA, o mestre pela ponte (PLANO.md §4): o que a mesa oferece
   * (`null` = não é mesa, ou sala fechada), desafiar com as referências da
   * oferta, responder o convite, jogar por índice na lista `lances` do lugar
   * dele, desistir e encerrar (partida ou convite). O resto chega por
   * `onJogosDeMesaChange`; `jogosDeMesa()` lê na hora (`null` = sala fechada).
   */
  ofertaDaMesa(propId: string): JogoDeMesaMesaMessage | null
  desafiarNaMesa(propId: string, jogo: IdDoJogo, convidados: readonly string[], opcoes?: OpcoesDaPartida, robos?: number): ResultadoDoDesafio | null
  /** `com` = quem convidou começa só com estes lugares. */
  responderConviteDeMesa(convite: string, aceito: boolean, com?: readonly number[]): void
  /** O mestre que convidou chama outra pessoa para o lugar vazio; sem `ref`, pede a lista de quem está livre. */
  chamarParaConviteDeMesa(convite: string, ref?: string): void
  jogarNaMesa(partida: string, versao: number, indice: number): void
  desistirNaMesa(partida: string): void
  /** "Ver as mãos" do mestre que assiste a um jogo de cartas; a mesa inteira recebe o aviso. */
  verAsMaosNaMesa(partida: string, ligado: boolean): void
  /** Tira da partida quem caiu e não volta, nos jogos que seguem sem quem saiu. */
  tirarDaPartidaDeMesa(partida: string, lugar: number): void
  encerrarPartidaDeMesa(id: string): boolean
  jogosDeMesa(): JogosDeMesaNoMestre | null
  /** MINIGAME DE TIRO ("Mestre chama"): chama estes jogadores para a barraca do pino. `null` com a sala fechada. */
  convidarParaTiro(pinId: string, playerIds: readonly string[]): TiroConviteResultado | null
  /** "Pausar para todos" / "Continuar" da barraca. `false` = fora de fase ou sala fechada. */
  pausarTiro(pinId: string): boolean
  retomarTiro(pinId: string): boolean
  /** "Encerrar para todos" e "Reabrir para todos" da barraca do pino. */
  encerrarTiro(pinId: string): boolean
  reabrirTiro(pinId: string): boolean
  /** Cada pino com tiro, para o painel; `[]` = nenhum, ou sala fechada. */
  tiro(): TiroAoVivo[]
  /**
   * ABALO POR DISTÂNCIA: a cada jogador em cena, o texto da faixa dele
   * (`hostSession.abalo`). Devolve quantos ouviram em cada faixa, ou `null` com
   * a sala fechada.
   */
  abalo(origem: AbaloOrigem, textos: AbaloTextos, vizinhas: readonly string[]): AbaloContagem | null
  /** CANHÃO QUE ATIRA (ideia 18): manda o tiro a cada jogadora da cena, cortado pela luz dela (`hostSession.tiroDeCanhao`). */
  tiroDeCanhao(tiro: TiroDoMestre): void
  /** A última bala do tiro caiu no chão (`hostSession.quedaDoCanhao`). */
  quedaDoCanhao(tiroId: string): void
  /** Tira a jogadora do canhão `peca` (o "Tirar" da ficha do objeto). */
  tirarDoCanhao(peca: string): void
  /** A decisão da carta do tiro de uma jogadora (`hostSession.resultadoDoCanhao`). */
  resultadoDoCanhao(tiroId: string, decisao: DecisaoDoTiro): void
  /** O mapa com as paredes que seguram a bala do mestre (`hostSession.mapaDaBala`); com a sala fechada, o próprio `map`. */
  mapaDaBala(map: MapData, piso: number): MapData
  /**
   * A tela do jogador como o "Visto por" a lê: o último recorte que SAIU pelo
   * fio para ele (a cena dele, com a névoa e a zona oculta já aplicadas), a
   * espera (`waiting`) ou `null` quando ele não tem tela (caiu, saiu, sala
   * fechada). Mesma referência enquanto nada novo sai: serve de `getSnapshot`.
   */
  playerScreen(playerId: string): PlayerScreen | null
  /** Chama `listener` a cada tela de jogador que muda. Devolve o desligar. */
  watchPlayerScreens(listener: () => void): () => void
  /**
   * ALARME PARA VÁRIAS CENAS: soa `text` para quem está em qualquer das
   * `sceneIds` (substitui o alarme que estiver soando). Devolve quantos
   * jogadores receberam agora (0 = ninguém lá ainda; o alarme fica para quem
   * chegar), ou `null` com a sala fechada ou texto/cenas inválidos.
   */
  sceneAlarm(sceneIds: readonly string[], text: string): number | null
  /** Encerra o alarme: some da tela de quem o mostrava. Sala fechada: nada. */
  endAlarm(): void
  /** O alarme soando, para o painel; `null` sem alarme ou com a sala fechada. */
  activeAlarm(): { id: string; text: string; sceneIds: string[] } | null
  /** MODO BATALHA: uma cena entrou ou saiu da batalha: snapshot na hora, com o `batalha` novo. */
  notifyBatalhaChanged(): void
  /** O ECO DO MECANISMO no "Acionar agora": a tela nova na hora e o eco a quem viu ou ouviu. Chamar depois de gravar. */
  soltarEco(pedido: PedidoDeEco): void
  /**
   * MODO BATALHA: a abertura da batalha (`batalha.iniciada`) aos jogadores
   * conectados da cena `sceneKey` e à tela da mesa que a mostra, uma vez.
   * `transicao` e `texto` opcionais; campo que o jogador recusaria derruba o
   * aviso inteiro (mesmo parser dele). Sala fechada: nada.
   */
  anunciarBatalha(anuncio: { sceneKey: string; transicao?: string; texto?: string }): void
  /** O mestre trocou Dia/Tarde/Noite: snapshot na hora, com o período (e a visão da noite) novos. */
  notifyPeriodoChanged(): void
  /** O tique da vida (R0.3): a gente, os cones e os avisos novos saem logo depois do tique, numa mensagem por jogador. */
  notifyVidaChanged(): void
  /**
   * TELA DA MESA: a cena que a TV mostra (`tableSceneKey`), ou `null` para ela
   * esperar. Snapshot imediato. Sala fechada: nada.
   */
  setTableScene(key: string | null): void
  /** TELA DA MESA: a chave do link da TV desta sala; `null` com a sala fechada. */
  tableKey(): string | null
  /**
   * "Dispensar" do card de quem foi embora: o card sai. `false` com a sala
   * fechada, jogador conectado (esse é o Expulsar) ou desconhecido.
   */
  dismissPlayer(playerId: string): boolean
  /**
   * "Passar fichas e mapa a…" do card de quem foi embora: o card sai, como no
   * Dispensar, e as fichas dele (a guardada inclusive, de volta ao mapa) e o
   * que ele explorou passam a `heirId` (`HostSession.handOverPlayer`). Aviso
   * ao mestre com o que passou. `false` com a sala fechada, jogador conectado
   * (esse é o Expulsar), desconhecido, ou `heirId` inválido.
   */
  handOverPlayer(playerId: string, heirId: string): boolean
  /**
   * DADO ROLADO NA SALA pelo mestre: o host rola; aberta, a mesa inteira
   * recebe; `hidden`, só a tela do mestre (`onDiceRoll`). `null` com a sala fechada.
   */
  rollDice(request: DiceRequest, hidden: boolean): HostDiceRoll | null
  /**
   * CHAT: o mestre fala no Global; a mesa inteira (quem tem ficha) recebe e a
   * tela dele relê por `onMasterChatChange`. `false` com a sala fechada ou
   * texto vazio/longo demais. `opcoes`: a fala como NPC, ou só numa cena, pela
   * chave dela (`MapData.id`), esteja aberta no mapa ou não.
   */
  masterChatSend(text: string, opcoes?: OpcoesDaFalaDoMestre): boolean
  /** SUSSURRO (22/12/2026, item 41): só este jogador recebe. `false` = não saiu. */
  masterSussurro(playerId: string, text: string, narracao?: ComNarracao): boolean
  /** SUSSURRO: o mestre apaga a linha `id` das duas pontas. `false` = já não estava lá. */
  masterSussurroDelete(id: string): boolean
  /** IMAGEM DO CHAT: o mestre manda a imagem já reduzida, com a legenda (pode ser vazia). `null` = saiu. */
  mandarImagemDoMestre: ImagemDoChatNaPonte['mandarImagemDoMestre']
  /** PUXAR A TELA (22/12/2026, item 36) de quem joga na cena aberta até o ponto. `null` com a sala fechada. */
  puxarTela(x: number, y: number, casas?: number): { puxados: number; emOutraCena: string[] } | null
  /**
   * CHAT: o mestre apaga a linha `id` do Global (`sceneKey` `null`) ou da
   * cena: some da tela de todos e do disco (`deleteChat`). `false` com a sala
   * fechada ou a linha já fora.
   */
  masterChatDelete(sceneKey: string | null, id: string): boolean
  /**
   * "Visto por" do painel da ficha: nomes dos jogadores conectados cuja tela
   * (o último recorte que SAIU, `playerScreen`) tem a ficha `tokenId` do mapa
   * aberto no editor, na ordem de entrada na sala. É a mesma regra do recorte
   * por construção — névoa, parede, zona oculta, teto, cena de cada um.
   * `null` = não se aplica: sala fechada ou ficha com dono (o dono sempre a vê).
   * Muda junto com as telas: observe com `watchPlayerScreens`.
   */
  tokenSeenBy(tokenId: string): string[] | null
}
