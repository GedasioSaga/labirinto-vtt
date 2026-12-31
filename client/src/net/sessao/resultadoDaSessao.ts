import type { AlquimiaDoGrupo } from '../../regras/alquimia/grupo'
import type { AreaTriggerKind, HazardKind, MapData, TokenContract } from '../../types/map'
import { type MovimentoDeCabine } from '../../lib/cabine'
import { type AbaloContagem } from '../../lib/abalo'
import { type HostDiceRoll } from '../../lib/dice'
import { type DancaDesfechoSinal } from '../dancaNoHost'
import { type AppliedObjetoAberto } from '../objetoNoHost'
import { type AppliedPuzzle } from '../puzzleNoHost'
import type { TentativaNaFechadura } from '../../lib/fechaduras/tentativas'
import { type AppliedDocumento } from '../documentoNoHost'
import { type CampoDaTela } from '../protocol'
import type { ContaNaSala } from '../../lib/contasDosJogadores'
import { type MochilaResultadoMessage } from '../protocoloDaMochila'
import type { ToqueDaAutomacao } from './automacaoNaSessao'
import type { AppliedPassagem } from './passagemNaSessao'
import type { PassoDoVolante } from './tiposDosPedidos'
import { type TrocaEntregueMessage, type TrocaResultadoMessage } from '../protocoloDaTroca'
import type { DarDevagarMessage } from '../protocoloDoDevagar'
import type { FestaNoMapaDoCassino } from './cassinoNaSessao'
import type { PassoDosPinos } from './pinosNaSessao'
import { type PlayerStatus, type Outbound, type AppliedMove, type AppliedDoor, type AppliedNivelDaAgua, type PedidoDoMundo, type DoorRequest, type HideRequest, type AppliedHide, type DoorKeyUse, type PinKeyUse, type ItemRequest, type PedidoAoNpc, type PurchaseRequest, type AppliedItems, type AppliedPiso, type AppliedVehicle, type AppliedTokenEdit, type AppliedPersonagem, type TravelRequest, type ChamadaParaMestre, type AppliedPinPassage, type TravelCancelled, type FrozenTravel, type TrancaAviso, type Doacao, type BarDispute, type TokenActionRequest, type PeekNotice, type AppliedTransfer, type AppliedLock, type AppliedMark, type LockAttempt, type HostSignal, type HostPlayerLaser, type HostMedidaDoJogador, type MasterCall, type PointActionRequest, type HostPeek, type LetterRequest, type ChatAppended } from './tiposDosPedidos'

// O RESULTADO DA SESSÃO: `HostResult` e o que o mestre lê dos jogadores. Saíram de
// hostSession.ts (Fase 3); hostSession.ts reexporta todos.

export interface HostResult {
  outbound: Outbound[]
  /**
   * E5b dos itens: a resposta do pedido da mochila do jogador. Mora em `protocoloDaMochila.ts`, fora do
   * `HostMessage` do `protocol.ts`; o integrador a manda junto com o `outbound`, só a quem pediu.
   */
  respostaDaMochila?: { clientId: string; msg: MochilaResultadoMessage }
  /** TROCA COM NPC (N1, 02/12): a resposta do pedido ao NPC (`protocoloDaTroca.ts`), só a quem pediu, como a da mochila. */
  respostaDaTroca?: { clientId: string; msg: TrocaResultadoMessage }
  /** "Dar a…"/"Pagar a…" que chegou dentro da janela (`protocoloDoDevagar.ts`): volta só a quem pediu, que reenvia uma vez. */
  darDevagar?: { clientId: string; msg: DarDevagarMessage }
  /** O NPC ENTREGA (N2): "Hector 2 te entregou …" a cada dono da ficha que recebeu; o integrador manda DEPOIS de gravar. */
  avisosDaEntrega?: { clientId: string; msg: TrocaEntregueMessage }[]
  /** TROCA COM NPC: pedido NOVO que espera o mestre; o integrador põe a linha na caixa "Pedidos". */
  pedidoAoNpc?: PedidoAoNpc
  /** Broadcast com `primeiro` (`PartesDoBroadcast`): as conexões cuja tela ficou para depois, uma tarefa cada. */
  recortesAdiados?: string[]
  /** Chamado NOVO na fila: o integrador mostra a linha e toca o bipe. Repetição do mesmo chamado não vem. */
  call?: MasterCall
  applyMove?: AppliedMove
  applyDoor?: AppliedDoor
  /** A alavanca ligada a uma água: o integrador troca o nível dela e faz o broadcast. */
  applyNivelDaAgua?: AppliedNivelDaAgua
  /** AVISO DE QUE DÁ PARA USAR (23/12/2026): a alavanca que a jogadora puxou na porta ou na água; o integrador marca o uso. */
  usoDaAlavanca?: { pinId: string; sceneId?: string }
  /** MISTURA LIVRE: o caderno do grupo com a página que a mistura abriu; o integrador o guarda na campanha, este mesmo objeto. */
  alquimiaDoGrupo?: AlquimiaDoGrupo
  /** O QUE SE COLHE AQUI: o aviso discreto do mestre (o do mesmo objeto e da mesma jogadora toma o lugar do anterior). O item já está em `applyItems`. */
  colheitaFeita?: { chave: string; texto: string }
  /** A GRADE, A JAULA E O PORTÃO: a peça que a mão dela moveu; o integrador troca no mapa, difunde e avisa o mestre. */
  applyPassagem?: AppliedPassagem
  /**
   * O QUADRO E O EXTINTOR (29/12/2026): a mudança dela numa peça do mapa, já conferida. Pura e reaplicável, fora do Ctrl+Z do mestre
   * como a porta. O integrador aplica, difunde e, com `aviso`, conta ao mestre.
   */
  /** OS PINOS NOVOS (`sessao/pinosNaSessao.ts`): o andamento a gravar, as frases a rodar e o que ela recebe depois da tela nova. */
  pinos?: PassoDosPinos[]
  applyNaPeca?: { sceneId?: string; mudar: (map: MapData) => MapData; aviso?: string }
  /** CASSINO: alguém sentou ou levantou de uma máquina; a ponte manda as telas, com ela acesa ou apagada. */
  acesasMudaram?: true
  /** A recusa mudou a tela de quem pediu (a parede em que ela esbarrou apareceu, `movimentoNaSessao.ts`): a ponte manda as telas. */
  telaMudou?: true
  /** CASSINO: alguém ganhou bem; o mapa do mestre festeja em `emMs`, depois do último rolo de quem joga. */
  festaDoCassino?: FestaNoMapaDoCassino
  /** O mestre não aceitou o `applyItems`, o `applyObjetoAberto`, o `applyPuzzle` ou o `applyDocumento` (a ficha foi recusada): o gesto volta a não ter acontecido, e isto é o que se diz a ela. */
  seNaoGravar?: () => Outbound[]
  /** O mesmo do `seNaoGravar`, para as respostas que não são `Outbound`: vão no lugar das de cima quando a ficha é recusada. */
  naoGravou?: Pick<HostResult, 'respostaDaMochila' | 'respostaDaTroca' | 'tradeUpdate'>
  /** O que só pode acontecer com o `applyItems` já aceito, por mexer noutra coisa além da ficha (o tiro, a vez na batalha). O que ele devolve sai junto do `outbound`. */
  depoisDeGravar?: () => Outbound[]
  /** O LOJISTA ATENDEU (População, fatia 2): o aviso discreto do mestre, só depois de gravar. */
  avisoDaLoja?: string
  /** O VOLANTE (V2 dos veículos): quem passa a dirigir, em ordem; a ponte aplica tudo antes de mandar o `outbound` e a tela. */
  volante?: PassoDoVolante[]
  /** O MUNDO QUE MUDA (ideia 8): o gatilho acionado; o app decide a mudança. */
  mudarOMundo?: PedidoDoMundo
  /** A AUTOMAÇÃO DOS ACIONÁVEIS (fatia e): o toque que a lista deixou seguir; o app roda a lista (ou pede o Deixar). */
  automacao?: ToqueDaAutomacao
  /** Espiar aceito: o integrador avisa o mestre e reenvia o snapshot agora e no fim do prazo. */
  peek?: HostPeek
  applyTokenEdit?: AppliedTokenEdit
  /** FICHA DE PERSONAGEM criada ou editada pelo jogador: o integrador grava e faz o broadcast. */
  applyPersonagem?: AppliedPersonagem
  /** Combinação certa: o integrador abre a fechadura e faz o broadcast. */
  applyLock?: AppliedLock
  /** Tentativa conferida (certa ou errada): o integrador avisa o mestre. */
  lockAttempt?: LockAttempt
  /** BILHETE NO LUGAR aceito: o integrador grava a marca na cena e faz o broadcast. */
  applyMark?: AppliedMark
  /** PISOS NA MESMA CENA: a ficha trocou de piso pela escada. */
  applyPiso?: AppliedPiso
  /** VEÍCULO: o jogador subiu ou desceu; o integrador aplica e faz o broadcast. */
  applyVehicle?: AppliedVehicle
  signal?: HostSignal
  playerLaser?: HostPlayerLaser
  /** COMPARTILHAR COM O MESTRE (B6): a medida do jogador para a tela do mestre (e só para ela). */
  medidaDoJogador?: HostMedidaDoJogador
  /** Ação no ponto aceita: o integrador põe a linha na Caixa do mestre. */
  pointAction?: PointActionRequest
  /** Pedido de ficha de quem chegou sem personagem: o integrador pergunta ao mestre. */
  seatClaim?: SeatClaim
  /** Pedido de passagem válido: o integrador pergunta ao mestre. */
  travelRequest?: TravelRequest
  /** Pedido de ação sobre ficha válido: o integrador põe na Caixa de Pedidos. */
  actionRequest?: TokenActionRequest
  /** MINHAS NOTAS de alguém mudaram: o integrador grava as notas da mesa. */
  myNotesChanged?: true
  /** Pedido da porta trancada válido: o integrador pergunta ao mestre. */
  doorRequest?: DoorRequest
  /** Uma jogadora bateu na porta de uma casa da cidade: o integrador avisa o mestre. Ela não recebe nada. */
  batidaNaCasa?: BatidaNaCasa
  /** Pedido de esconder-se válido: o integrador pergunta ao mestre. */
  hideRequest?: HideRequest
  /** "Deixar" do esconder-se: o integrador esconde a ficha ANTES do broadcast. */
  applyHide?: AppliedHide
  /** A chave da mochila abriu a porta (o `applyDoor` vem junto, com `unlock`): o integrador avisa o mestre. */
  doorKeyUsed?: DoorKeyUse
  /** A chave da mochila abriu o pino trancado (o `applyTransfer` vem junto): o integrador avisa o mestre. */
  pinKeyUsed?: PinKeyUse
  /** "Pegar" válido de pino que pede ao mestre: o integrador pergunta. */
  itemRequest?: ItemRequest
  /** LOJA: "Quero" conferido — o integrador pergunta ao mestre ("Vender" / "Não"). */
  purchaseRequest?: PurchaseRequest
  /** Item pego (pino livre ou "Deixar"), dado ou vendido (com `venda`): o integrador grava na cena. */
  applyItems?: AppliedItems
  /** O pedido saiu da espera sem o mestre responder: o integrador tira a linha dele da Caixa. */
  travelCancelled?: TravelCancelled
  /**
   * CONGELAR FICHA: pedidos que o mestre congelou no meio da espera (a ficha
   * de quem pede, uma escolhida, ou uma presa a quem passa). O "Deixar ir" já
   * recusaria: saem da espera no broadcast, a recusa `congelado` vai em
   * `outbound`, e o integrador tira as linhas da Caixa. Ausente = nenhum.
   */
  frozenTravels?: FrozenTravel[]
  /**
   * VOLTO JÁ: o "Deixar ir" não levou ninguém porque o jogador está fora da
   * mesa. O pedido segue esperando, e o integrador diz isso ao mestre.
   */
  travelHeld?: TravelRequest
  /**
   * MOEDAS E TROCA: o jogador respondeu à oferta do mestre (aceitou, recusou,
   * contrapropôs) ou a troca aceita não deu. O integrador põe a linha na
   * Caixa; a contraproposta espera "Aceitar"/"Recusar". Nunca vai pela rede.
   */
  tradeUpdate?: TradeUpdate
  /** CORREIO: bilhete aceito, à espera do mestre. O integrador pergunta "Entregar" ou "Interceptar". */
  letter?: LetterRequest
  /** ESPIAR: o jogador olhou pela passagem. O integrador avisa o mestre, que decide se alguém do outro lado percebe. */
  pinPeek?: PeekNotice
  /**
   * Um jogador trancou ou destrancou porta ou passagem: o integrador avisa o
   * mestre e manda o recorte novo (a marca de quem está do lado da tranca).
   */
  trancaAviso?: TrancaAviso
  /** Tentativa do outro lado de uma porta com ferrolho: o integrador põe na Caixa de Pedidos. */
  barDispute?: BarDispute
  /** "Dar item"/"Pagar a…" valeu (vem com `applyItems`): o integrador avisa o mestre e os dois jogadores. */
  doacao?: Doacao
  /**
   * O mestre deixou ir, ou o pino é livre (aí vem de `handleMessage`): o
   * integrador move o token entre as cenas ANTES de despachar `outbound`.
   */
  applyTransfer?: AppliedTransfer
  /** `secretCheck` criou o teste: é o id dele (o mesmo que foi aos jogadores). */
  secretCheckId?: string
  /** Um jogador respondeu ao teste secreto: o integrador mostra ao MESTRE. Nada disto vai a jogador. */
  secretCheckAnswer?: SecretCheckAnswer
  /**
   * MINIGAME DE DANÇA: todos os que dançaram terminaram ou saíram. O integrador
   * destranca e abre a porta ligada, põe os itens nas mochilas e avisa o mestre
   * (`net/dancaNoHost.ts`). Nada disto vai a jogador: o deles já está em `outbound`.
   */
  dancaDesfecho?: DancaDesfechoSinal
  /** DANÇA: o Lobby não aceitou a ficha destas pessoas. O prêmio delas passa a esperar na sessão, e isto é o desfecho que elas leem. */
  premioQueEspera?: (playerIds: readonly string[]) => Outbound[]
  /**
   * BAÚ, CAIXA E BARRIL: o jogador venceu o minigame do objeto. O integrador
   * grava o objeto aberto (ou quebrado), a pastilha com o prazo, a mochila e
   * a ficha de personagem (`playerChanges.applyObjetoAberto`), fora do Ctrl+Z
   * do mestre, e avisa o mestre com "Ver" (página Jogos). O do jogador já está em `outbound`.
   */
  applyObjetoAberto?: AppliedObjetoAberto
  /**
   * PUZZLES: a ação de um jogador valeu. O integrador grava numa vez só o
   * progresso, a porta ligada, a mochila dos bonecos sem ficha e as fichas de
   * personagem que mudaram (`playerChanges.applyPuzzle`), fora do Ctrl+Z do
   * mestre, e avisa o mestre quando há o que avisar. A vista nova de quem está
   * dentro sai no broadcast seguinte, já com o mapa gravado.
   */
  applyPuzzle?: AppliedPuzzle
  /** FECHADURAS: a tentativa que o host conferiu, para o registro da página Jogos (a ponte guarda; nada muda no mapa). */
  tentativaNaFechadura?: TentativaNaFechadura
  /**
   * DOCUMENTOS: a leitura de um jogador mudou a lista de uma ficha (a linha
   * nova, o "novo" que saiu) ou tirou do mapa o papel "some depois de pego".
   * O integrador grava numa vez só (`playerChanges.applyDocumento`), fora do
   * Ctrl+Z do mestre, e avisa o mestre quando há o que avisar.
   */
  applyDocumento?: AppliedDocumento
  /**
   * CABINE DE TRANSPORTE: quem passou levou a cabine para a chegada. Vem só
   * junto de `applyTransfer`, e o integrador grava DEPOIS de a ficha mudar de
   * cena (sem viagem, a cabine não anda). Nunca vai ao jogador.
   */
  applyCabine?: MovimentoDeCabine
  /**
   * CABINE DE TRANSPORTE: "Chamar a cabine" que valeu. O integrador põe na
   * fila (pode recusar: a parada já estava nela) e avisa o mestre. Nunca vai
   * ao jogador — ele lê "chamada" na parada no próximo recorte.
   */
  chamadaDeCabine?: ChamadaParaMestre
  /** "Passar para pede": o integrador muda o modo do pino trancado por onde o jogador passou. */
  applyPinPassage?: AppliedPinPassage
  /**
   * LEVAR FICHA JUNTO: a recusa a quem tinha pedido de passagem esperando o
   * mestre e perdeu o pedido por ser levado junto. O integrador só despacha
   * se a ficha de quem leva NÃO passou; se passou, o `scene.changed` com
   * `by` já é a resposta que ele lê.
   */
  lostTravels?: Outbound[]
  /** ZONA DE PERIGO: fichas de jogador que entraram num perigo neste broadcast. O integrador avisa o mestre. */
  hazardEntries?: HazardEntryNotice[]
  /** GATILHO DE ÁREA: fichas de jogador que entraram numa área marcada neste broadcast. O integrador avisa o mestre. */
  triggerEntries?: AreaTriggerEntryNotice[]
  /**
   * Alguém entrou SEM resume com o nome de quem está fora: o integrador
   * pergunta ao mestre "Ana voltou?". Dado do mestre — nunca vai pela rede.
   */
  returnCandidate?: ReturnCandidate
  /**
   * A conexão antiga de quem voltou pelo resume (aba nova do mesmo aparelho):
   * já recebeu `session.replaced` no `outbound`; o integrador a derruba depois
   * do envio.
   */
  replacedClientId?: string
  /** Quem entrou reencontrou a ficha da mesa guardada: o integrador avisa o mestre, com "Desfazer". */
  reclaimed?: ReclaimedSeat
  /**
   * CONTAS DOS JOGADORES: entrou alguém com a conta. `tokenIds`: as fichas dos
   * personagens dados à conta que ele recebeu agora (vazio = nenhuma livre). O
   * integrador avisa o mestre e, com ficha nova, refaz o mapa de todos.
   */
  contaEntrou?: ContaEntrou
  /** MUNDO DO LIVRO: entrou alguém sem conta com um nome ligado a fichas (`giveNamedTokens`). O integrador avisa o mestre. */
  fichasPeloNome?: FichasPeloNome
  /** DADO ROLADO NA SALA: a rolagem que a tela do mestre mostra (a escondida dele, marcada). */
  diceRoll?: HostDiceRoll
  /** CHAT: um canal ganhou ou perdeu linha. O integrador relê `masterChat` para a tela do mestre. */
  chatChanged?: true
  /** CHAT SALVO: a linha que acabou de entrar num canal; o integrador a grava no disco. */
  chatAppended?: ChatAppended
  /**
   * Empréstimos encerrados (o dono voltou, ou o mestre tomou de volta): a
   * ficha saiu de quem a jogava. O integrador manda o mapa novo a todos — quem
   * a jogava deixa de vê-la como dele. Dado do mestre — nunca vai pela rede.
   */
  loansReturned?: LoanReturn[]
  /**
   * PASSAR O MAPA: a memória de `toPlayerId` ganhou o que `fromPlayerId`
   * explorou. O integrador faz o broadcast: é o snapshot seguinte que leva o
   * trecho novo a quem recebeu.
   */
  mapShared?: { fromPlayerId: string; toPlayerId: string }
  /**
   * MAPA DE PAPEL: as Salas (ids, na ordem pedida) que entraram na memória de
   * `playerId`. O integrador faz o broadcast, como no `mapShared`.
   */
  mapGiven?: { playerId: string; roomIds: string[] }
  /**
   * MAPA DE PAPEL recusado por um motivo que o mestre precisa ler (o jogador
   * não é avisado): `memoria-cheia` = o mapa é de uma cena que ele ainda não
   * tem na memória e ela já guarda `MAX_SCENE_MEMORIES_PER_PLAYER` cenas.
   */
  mapRefused?: { playerId: string; reason: MapGiftRefusal }
  /**
   * ENCONTRO MARCADO: uma espera começou ou acabou. A marca "esperando" mudou
   * nas fichas que os colegas veem: o integrador refaz o broadcast (e relê o
   * painel Grupo e o relógio do próximo prazo).
   */
  waitsChanged?: true
  /**
   * GENTE DE FUNDO (R0.3, auditoria de 14/12): uma tela saiu com a vida do tique de antes para uma vista que já mudou
   * (`net/vidaNoHost.ts`). A ponte difunde de novo depois de `VIDA_FEITA_SERVE_MS`, para a vista nova chegar mesmo
   * com o relógio da vida parado.
   */
  vidaPorAcertar?: true
  /**
   * TELA RECUSADA (análise 18/11/2026, 2.2): a tela deste jogador descartou o
   * snapshot por um campo torto e ficou parada. O integrador avisa o mestre
   * (um aviso por jogador em `VIEW_REJECTED_MIN_INTERVAL_MS`).
   */
  telaRecusada?: { playerName: string; campo: CampoDaTela }
}

/** ENCONTRO MARCADO, como o MESTRE lê no painel Grupo: quem, onde e até quando (relógio da sessão). */
export interface PlayerWaitInfo {
  who?: string
  where?: string
  until: number
}

/** Por que o mapa de papel não entrou, quando o motivo não é "nada a dar". */
export type MapGiftRefusal = 'memoria-cheia'

/** O que "Dar um mapa a…" devolve ao painel: quantas Salas entraram (0 = nada) ou o motivo da recusa. */
export type GiveMapOutcome = number | MapGiftRefusal

/** O que `abalo` devolve: as mensagens e quantos receberam em cada faixa. */
export interface AbaloResult extends HostResult {
  porFaixa: AbaloContagem
}

/**
 * MOEDAS E TROCA — a linha que o mestre lê: quem (`playerName`), com quem ele
 * trocava (`de`, o que o mestre escreveu), o que o mestre dava (`oferta`) e o
 * que o jogador dá (`pedido`: o pedido do mestre, ou a contraproposta).
 * `failed`: ele aceitou, mas já não tinha o que pagar. `recusada`: o Lobby não
 * aceitou a ficha, e nada trocou de mão. Só do mestre.
 */
export interface TradeUpdate {
  offerId: string
  playerName: string
  de: string
  kind: 'accepted' | 'refused' | 'countered' | 'failed' | 'recusada'
  oferta: string
  pedido: string
}

/**
 * Por que a oferta do mestre não saiu: `pending` = já há uma oferta
 * esperando este jogador; `short` = a ficha não tem o que se pede;
 * `offline` = o jogador está fora do ar ou sem mapa; `too_many` = mais de
 * `TRADE_ITEMS_MAX` itens de um lado; `hidden` = o mestre escondeu a ficha
 * dele (a oferta contaria que ela existe e o que carrega); `unavailable` =
 * oferta vazia, ficha que não é dele ou que sumiu.
 */
export type TradeProposeRefusal = 'pending' | 'short' | 'offline' | 'too_many' | 'hidden' | 'unavailable'

/** O que a tela do mestre lê da oferta: saiu, ou o motivo de não sair. */
export type TradeProposeResult = 'sent' | TradeProposeRefusal

/**
 * QUEM CHEGA ESCOLHE A FICHA: o pedido, já validado, à espera do mestre. É o
 * que a linha da caixa de Pedidos mostra ("Hugo quer jogar com Kael"); nada
 * disto vai a outro jogador.
 */
export interface SeatClaim {
  requestId: string
  playerId: string
  playerName: string
  tokenId: string
  tokenName: string
}

/** Uma ficha emprestada que voltou ao dono: de quem, com quem estava, qual. */
export interface LoanReturn {
  ownerId: string
  borrowerId: string
  tokenId: string
}

/**
 * "Ana voltou?": `playerId` é quem acabou de entrar (a "Ana (2)"),
 * `previousId` é a Ana que está fora e `name` é o nome dela, como o mestre o lê.
 */
export interface ReturnCandidate {
  playerId: string
  previousId: string
  name: string
}

/** Fichas devolvidas pelo nome ao entrar (retomar a mesa). Só do mestre: nunca vai pela rede. */
export interface ReclaimedSeat {
  playerId: string
  name: string
  tokenIds: string[]
}

/** CONTAS: quem entrou com a conta, e as fichas que ganhou na entrada. */
export interface ContaEntrou {
  playerId: string
  nome: string
  tokenIds: string[]
  /**
   * MUNDO DO LIVRO (decisão D2): personagens da conta sem token NESTE mapa.
   * Nada é criado sozinho: o integrador avisa "Bruno entrou sem token neste
   * mapa" com "Pôr token". Ausente = nenhum.
   */
  semToken?: PersonagemSemToken[]
}

/** O que a entrada pela conta ou pelo nome entregou (`giveCharacterTokens`). */
export interface CharacterTokensGiven {
  tokenIds: string[]
  jaComOutro: string[]
  semToken: PersonagemSemToken[]
  outbound: Outbound[]
}

/** Um personagem ligado a quem entrou que não tem token em cena nenhuma deste mapa (D2). */
export interface PersonagemSemToken {
  personagemId: string
  nome: string
}

/**
 * MUNDO DO LIVRO (M1): entrou alguém SEM conta com um nome ligado a fichas
 * (`Personagem.nomeDoJogador`, `lib/livros/jogadores.ts`). `tokenIds`: os
 * tokens dessas fichas que ele recebeu agora; `jaComOutro`: os que outro
 * jogador já segura e por isso NÃO foram dados (o mestre lê "Outro beto já
 * está com a ficha de Bruno"); `semToken`: como em `ContaEntrou`. Dado do
 * mestre: nunca vai pela rede.
 */
export interface FichasPeloNome {
  playerId: string
  /** O nome como ele digitou (já limpo pela sala). */
  nome: string
  tokenIds: string[]
  jaComOutro: string[]
  semToken: PersonagemSemToken[]
}

/** CONTAS: a entrada que a ponte já conferiu (`net/entradaComConta.ts`) — o código da sala e a conta. */
export interface EntradaComConta {
  code: string
  conta: ContaNaSala
}

/** GATILHO DE ÁREA: a linha que o mestre lê — quem entrou em qual área, e onde. Nada disto vai ao jogador. */
export interface AreaTriggerEntryNotice {
  playerName: string
  tokenName: string
  kind: AreaTriggerKind
  /** Nome da área (Sala ou Região) — `regionAreaName`. */
  areaName: string
  /** Nome da cena (o que o mestre lê), só quando ela não é a aberta no editor. */
  sceneName?: string
}

/** ZONA DE PERIGO: a linha que o mestre lê — quem entrou em quê, e onde. Nada disto vai ao jogador. */
export interface HazardEntryNotice {
  playerName: string
  tokenName: string
  kind: HazardKind
  /** Nome da cena (o que o mestre lê), só quando ela não é a aberta no editor. */
  sceneName?: string
}

/**
 * Um TESTE SECRETO como o mestre o vê: o nome, quem foi pedido (ids, na
 * ordem da sala) e o que cada um respondeu. `open` = o mestre ainda não
 * encerrou. Nada disto sai inteiro para jogador: cada escolhido recebe só o
 * id e o nome.
 */
export interface SecretCheckState {
  id: string
  label: string
  asked: string[]
  answers: Record<string, number>
  open: boolean
}

/** A resposta que acabou de chegar, para o aviso do mestre. */
export interface SecretCheckAnswer {
  checkId: string
  playerId: string
  playerName: string
  label: string
  result: number
}

/** Por playerId, fichas fora do mapa que continuam sendo dele (o "Guardar ficha" da ponte). */
export type HeldTokens = ReadonlyMap<string, readonly string[]>

/** O pedido de passagem pendente de um jogador, como a ficha dele no Grupo o mostra. */
export interface PassagemNoPainel {
  requestId: string
  toSceneName: string
  /** `trancada`: pino com cadeado ("Liberar uma vez"); `barrada`: alguém barra o outro lado; `comum`: o resto. */
  tipo: 'comum' | 'trancada' | 'barrada'
}

export interface PlayerInfo {
  clientId: string | null
  playerId: string
  name: string
  status: PlayerStatus
  connected: boolean
  tokenIds: string[]
  /**
   * Raio em px para cena SEM "Visão nesta cena": o do mestre para este jogador
   * ou, sem ajuste, o global. O corte de verdade ainda multiplica pelo fator.
   */
  visionRadius: number
  /** "Fator de visão" deste jogador, em toda cena (x1,0 de fábrica). */
  visionFactor: number
  /**
   * "Visão nesta cena" da cena onde ele está, em quadrados. Ausente = a cena
   * não tem valor (ou ele não está em cena): vale o `visionRadius`.
   */
  sceneVisionCells?: number
  /** Cena em que o jogador está, para o painel do mestre. Só com aventura aberta e jogador jogando. */
  sceneName?: string
  /** Id da mesma cena de `sceneName`: é por ele que o "Ir lá" do painel Grupo abre a cena. */
  sceneId?: string
  /**
   * `true` enquanto um pedido de passagem dele espera o mestre. Ausente no
   * resto do tempo: é o que põe o selo "pedido" na cena dele, na lista Cenas.
   */
  travelPending?: true
  /**
   * O pedido de passagem que espera o mestre, para responder pela ficha do
   * jogador no Grupo: o id que `answerTravel` da ponte recebe, o destino que o
   * aviso nomeia e de que tipo ele é (pino trancado, barrada do outro lado ou
   * comum — cada um com os botões do próprio aviso). Dado do painel do mestre.
   */
  travelRequest?: PassagemNoPainel
  /**
   * `true` enquanto outro pedido dele espera a resposta do mestre: porta, esconder-se, item, compra, troca com NPC,
   * ação, chamado, bilhete, ficha (`temPedidoAberto`). Com `travelPending`, é o que o "Pedindo" do Grupo conta.
   */
  pedindo?: true
  /** ENCONTRO MARCADO: a espera dele. Ausente = não espera ninguém. */
  waiting?: PlayerWaitInfo
  /**
   * Quando a conexão dele caiu (relógio do mestre). Só enquanto está fora: é o
   * "fora há 0:10" do Grupo. Dado do painel do mestre — nunca vai pela rede.
   */
  disconnectedAt?: number
  /**
   * Nomes das fichas que o mestre guardou ("Guardar ficha") enquanto ele está
   * fora. Quem preenche é a ponte, que guarda as fichas; a sessão não sabe
   * delas. Dado do painel do mestre — nunca vai pela rede.
   */
  storedTokenNames?: string[]
  /**
   * CABINE DE TRANSPORTE: o id da cabine em que ele embarcou (pedido pendente
   * de uma parada com a cabine ali). É o OCUPANTE que o painel do pino mostra
   * ao mestre. Ausente = não está em cabine nenhuma.
   */
  naCabine?: string
  /**
   * AJUDANTE CONTRATADO: o acordo de cada ficha EMPRESTADA a ele (id da ficha
   * → acordo). Ausente = nenhum empréstimo. As fichas continuam em `tokenIds`.
   */
  loans?: Record<string, TokenContract>
  /**
   * MARCA "VAMOS PARA CÁ" dele, em px de mundo da cena `sceneId` (a dele), na
   * cor da ficha. Ausente = não marcou, tirou, ou saiu da cena onde marcou.
   * Só vem com `source` no `listPlayers`.
   */
  destination?: { x: number; y: number; color: string }
  /**
   * Nomes de quem joga agora as fichas DELE, emprestadas pelo mestre enquanto
   * ele está fora. Ausente = nada emprestado. Dado do painel do mestre — nunca
   * vai pela rede.
   */
  lentTo?: string[]
  /** Nomes dos donos das fichas que ele joga emprestadas. Ausente = nenhuma. Só do mestre. */
  borrowedFrom?: string[]
  /**
   * Ids das fichas que ele joga emprestadas (estão em `tokenIds`, mas são do
   * dono). "Guardar ficha" não as leva: tirá-las do mapa tiraria a ficha do
   * dono. Ausente = nenhuma. Só do mestre.
   */
  borrowedTokenIds?: string[]
  /**
   * VOLTO JÁ: o jogador avisou que saiu da mesa por um instante. Vale mesmo
   * desconectado — é o que separa "saiu de propósito" de "caiu". Ausente no
   * resto do tempo.
   */
  away?: true
}

/** As fichas do próprio jogador: as dele no mapa, sem as que ele joga emprestadas. */
export function ownTokenIdsOf(player: Pick<PlayerInfo, 'tokenIds' | 'borrowedTokenIds'>): string[] {
  const borrowed = player.borrowedTokenIds ?? []
  return player.tokenIds.filter((tokenId) => !borrowed.includes(tokenId))
}

/** O que foi feito do recado para um jogador: saiu agora, ficou guardado para a volta dele, ou nada (`null`). */
export type PlayerNoteDelivery = 'sent' | 'queued' | null

/**
 * Uma linha do painel PISTAS do mestre: quem RECEBEU o pino (ele saiu, com o
 * texto, no pacote do jogador) e quem o LEU (abriu o cartão, `pin.read`). Ids
 * de jogador, na ordem da sala. `read` está sempre contido em `received`.
 */
export interface PinClueState {
  received: string[]
  read: string[]
}

/** A batida na porta de uma casa da cidade (P31). `casa` = o número dela no mapa do mestre: nunca sai do lado dele. */
export interface BatidaNaCasa {
  playerId: string
  /** O nome da ficha que bateu. */
  quem: string
  mapaId: string
  casa: number
  /** O nome da cena, só quando o mestre está olhando outra. */
  cena?: string
}
