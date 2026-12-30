import { type MedidaCompartilhada } from '../../lib/batalha/ferramentasDoJogador'
import type { MarcaNoLugar, PinPassage, RegionPoint } from '../../types/map'
import type { JeitoDeAndar } from '../../types/mapa/movimento'
import { type ChamadaAceita } from '../../lib/cabine'
import { type ItemChange, type ItemParaDar } from '../../lib/items'
import { type SeatHold } from '../../lib/gatherParty'
import { type PointActionClue, type PointActionKind } from '../../lib/pointActions'
import { type CarriedArrival } from '../../lib/carryArrival'
import { type ChatEntry, type CallReason, type DoorRequestHow, type HostMessage, type PinTravelCancelReason } from '../protocol'
import { type TokenAction } from '../../lib/tokenActions'
import { type LetterVia } from '../../lib/correio'
import { type Personagem } from '../../lib/personagem'
import { type ImagemDoChat } from '../../regras/imagemDoChat'
import { type Pose } from '../../regras/veiculo/estrada'
import { type NivelDoVoo } from '../../regras/veiculo/noAr'
import { type AutoriaDaMesa } from '../nuvem/emissor'

// OS PEDIDOS E O QUE A SESSÃO APLICA: os tipos que a sessão troca com o integrador
// (pedido do jogador que espera o mestre, mudança a aplicar no mapa). Saíram de
// hostSession.ts (Fase 3); hostSession.ts reexporta todos.

export type PlayerStatus = 'waiting' | 'playing'

export interface Outbound {
  clientId: string
  msg: HostMessage
}

/*
 * `sceneId` nos três "Applied" abaixo: a cena de FUNDO onde aplicar, quando o
 * jogador está numa cena que não é a aberta no editor. Ausente = a cena
 * aberta (o `mapStore`), como sempre foi.
 */
export interface AppliedMove {
  tokenId: string
  x: number
  y: number
  sceneId?: string
  /** VEÍCULO COM CORPO: para onde ele ficou olhando, em graus. Ausente = ficha comum. */
  rumo?: number
  /** VEÍCULO COM CORPO: por onde ele andou no arrasto dela, para a tela do mestre não cortar a quina. Ausente = em linha reta. */
  caminho?: readonly Pose[]
}

/**
 * Porta que o jogador abriu/fechou: o integrador aplica no mapa do mestre e
 * mostra no aviso dele quem mexeu. Nada disto vai ao jogador.
 */
export interface AppliedDoor {
  wallId: string
  open: boolean
  sceneId?: string
  /** Nome da cena de FUNDO (junto com `sceneId`), para o aviso dizer onde. */
  sceneName?: string
  playerId: string
  playerName: string
  /** O mestre disse "Destrancar e abrir" ao pedido da porta trancada: tira o cadeado antes de abrir. */
  unlock?: true
}

/**
 * ALAVANCA LIGADA A UMA ÁGUA (08/12/2026): o nível novo da água que o jogador
 * trocou ao puxar. O integrador aplica no mapa do mestre (fora do Ctrl+Z dele)
 * e mostra quem puxou; o jogador vê a água pelo recorte, como a porta.
 */
/**
 * O MUNDO QUE MUDA (ideia 8): o jogador acionou um gatilho (pino de alavanca ou objeto) ligado a um estado da
 * aventura. Vai só ao app do mestre: ele lê a ligação na cena e decide (perguntar, o valor, a volta). Nada disto vai
 * ao jogador, que recebeu o "pulled" de sempre.
 */
export interface PedidoDoMundo {
  origem: { tipo: 'pino' | 'objeto'; id: string }
  /** Cena de FUNDO onde está o gatilho (ausente = a aberta). */
  sceneId?: string
  sceneName?: string
  playerId: string
  playerName: string
}

export interface AppliedNivelDaAgua {
  aguaId: string
  nivel: 'alta' | 'baixa'
  sceneId?: string
  /** Nome da cena de FUNDO (junto com `sceneId`), para o aviso dizer onde. */
  sceneName?: string
  playerId: string
  playerName: string
}

/**
 * Pedido da porta trancada, já validado, à espera do mestre. É o que a linha
 * da caixa de Pedidos mostra; nada disto vai ao jogador.
 */
export interface DoorRequest {
  requestId: string
  playerId: string
  playerName: string
  how: DoorRequestHow
  /** O nome (do mapa do mestre) da ficha dele encostada na porta, a mais perto: "<ficha> quer abrir a porta". Ausente = o nome do jogador. */
  tokenName?: string
  /** O "o que você faz?" do jogador, aparado; ausente = vazio. */
  texto?: string
  /** Nome da cena (o que o mestre lê), só quando a porta está numa cena de FUNDO. */
  sceneName?: string
}

/**
 * ESCONDER-SE: pedido já validado, à espera do mestre. É o que a linha da
 * caixa de Pedidos mostra (quem e o nome da ficha que o MESTRE lê); nada
 * disto vai a jogador nenhum.
 */
export interface HideRequest {
  requestId: string
  playerId: string
  playerName: string
  tokenName: string
  /** Nome da cena (o que o mestre lê), só quando a ficha está numa cena de FUNDO. */
  sceneName?: string
}

/**
 * "Deixar" do esconder-se: o integrador liga "Oculto para jogadores" na ficha
 * `tokenId`, na cena `sceneId` (ausente = a aberta no editor). É decisão do
 * mestre: vira passo do Ctrl+Z dele, como "Destrancar e abrir".
 */
export interface AppliedHide {
  tokenId: string
  sceneId?: string
}

/**
 * CHAVE ABRE PORTA: o jogador abriu a porta trancada com a chave da mochila.
 * É o aviso do mestre (quem, com que item, onde); nada disto vai ao jogador.
 */
export interface DoorKeyUse {
  playerId: string
  playerName: string
  itemName: string
  /** Nome da cena (o que o mestre lê), só quando a porta está numa cena de FUNDO. */
  sceneName?: string
}

/**
 * CHAVE ABRE PORTA, no pino de viagem trancado: o jogador passou com a chave
 * da mochila. É o aviso do mestre; nada disto vai ao jogador.
 */
export interface PinKeyUse {
  playerId: string
  playerName: string
  itemName: string
  /** Como o mestre chama o pino: a descrição dele, ou o resumo (`pinSummary`). */
  pinLabel: string
  /** Nome da cena do pino, só quando ela é de FUNDO (o mestre olha outra). */
  sceneName?: string
}

/**
 * ITEM PEGÁVEL: "Pegar" já validado, à espera do mestre. É o que a linha da
 * caixa de Pedidos mostra; nada disto vai ao jogador.
 */
export interface ItemRequest {
  requestId: string
  playerId: string
  playerName: string
  itemName: string
  /** ITEM NO MAPA: quantos vêm na pilha, só quando passa de 1. */
  quantidade?: number
  /** Nome da cena (o que o mestre lê), só quando o item está numa cena de FUNDO. */
  sceneName?: string
}

/**
 * TROCA COM NPC (N1, pedido do dono de 02/12/2026): o "Dar item" ou o "Pagar a…" de um jogador a um NPC, já
 * conferido (encostado, visível, o item na mochila), à espera do "Aceitar" do mestre. É o que a linha da caixa
 * de Pedidos mostra, pelos nomes de verdade; nada disto vai ao jogador.
 */
export interface PedidoAoNpc {
  requestId: string
  playerName: string
  /** A ficha que dá ou paga. */
  deNome: string
  /** O NPC, pelo nome do mapa do mestre ("Hector 2"). */
  paraNome: string
  verbo: 'dar' | 'pagar'
  /** "Barra de Ouro ×2", "3 moedas". */
  oQue: string
  /** A imagem do item (a referência da vaga), para o desenho na linha; ausente = sem imagem. */
  imagem?: string
  /** Nome da cena, só quando é uma cena de FUNDO. */
  sceneName?: string
}

/**
 * O NPC ENTREGA (N2, pedido do dono de 02/12: "Mestre manda pelo NPC"): o que o mestre entrega pelo NPC
 * `npcTokenId` à ficha de jogador `paraTokenId`, encostada nele na mesma cena. Da mochila do NPC a vaga sai dele;
 * do Acervo o item nasce novo; as moedas saem da bolsa dele.
 */
export interface EntregaDoNpc {
  npcTokenId: string
  paraTokenId: string
  origem: { de: 'mochila'; vagaId: string; quantidade: number } | { de: 'acervo'; item: ItemParaDar; quantidade: number } | { de: 'moedas'; moedas: number }
}

/** N2: uma ficha de jogador encostada no NPC, a quem o "Entregar item" pode entregar. */
export interface AlvoDaEntrega {
  tokenId: string
  /** A ficha pelo nome do mapa do mestre. */
  nome: string
  /** Quem joga com ela ("Bia"; dois donos = "Bia, Caio"). */
  jogador: string
}

/** N2: o "Dar a…" da ficha do mestre deu a uma ficha de jogador; o aviso vai ao dono dela, depois de gravado. */
export interface AvisoDaFichaQueDeu {
  dePersonagemId: string
  paraPersonagemId: string
  /** "Faca", "Barra de Ouro ×2". */
  oQue: string
  imagem?: string
}

/**
 * LOJA COM PREÇOS: o "Quero" de um jogador que passou na conferência, para o
 * mestre ler e responder ("Vender" / "Não"). Nome, preço e banca saem do mapa
 * do MESTRE, nunca do que o jogador mandou. Nada disto vai ao jogador.
 */
export interface PurchaseRequest {
  requestId: string
  playerId: string
  playerName: string
  /** Como o mestre chama a banca: a descrição do pino ou, sem descrição, o resumo (`pinSummary`). */
  pinLabel: string
  itemName: string
  /** O preço que o jogador leu, em texto ("50 berries", "Grátis"): `lib/loja.ts` textoDoPrecoDaBanca. */
  preco: string
  /** Nome da cena (o que o mestre lê), só quando a banca está numa cena de FUNDO. */
  sceneName?: string
}

/**
 * Item que trocou de lugar (pego, ou dado a um colega): o integrador aplica
 * com `lib/items.ts` → `applyItemChange` na cena `sceneId` (ausente = a
 * aberta no editor), fora do desfazer — foi o jogador, não o mestre.
 */
export interface AppliedItems extends ItemChange {
  sceneId?: string
  /** LOBBY: o jogador da sala que deu, pagou ou trocou (`comAutor`): a op sai em nome dele, "atestado pelo app". Ausente = o mestre. */
  autoria?: AutoriaDaMesa
}

/**
 * Nome/foto novos do token, já validados: o token existe e é DO jogador que
 * pediu. Campo ausente = não mexe naquele dado.
 */
/**
 * PISOS NA MESMA CENA — a ficha do jogador subiu ou desceu pela escada, já
 * validada (a ficha é dele, está encostada na escada que liga o piso dela a
 * `piso`). O integrador troca o piso da ficha no mapa do mestre, no mesmo
 * ponto, sem trocar de cena. `sceneId` como nos outros "Applied".
 */
export interface AppliedPiso {
  tokenId: string
  piso: number
  sceneId?: string
}

/**
 * VEÍCULO — o "Subir" ou o "Descer" do jogador, já validado (a ficha é dele,
 * o veículo está no recorte dele, perto e com lugar). `board`: a ficha entra
 * na lista do veículo. `leave`: sai da lista e fica em (x, y) — onde estava,
 * ou a casa livre ao lado se estava em cima do veículo. `leme`: a ficha, já em
 * cima do veículo, embarca e dirige; `null` = o volante fica vago
 * (`volanteNaSessao.ts`). `altura`: quem dirige sobe, desce ou pousa o que voa.
 * `guindaste`: o gancho ergue o objeto `propId`; `null` = solta a carga.
 * `cair`, no `leave`: ela pulou no ar, desta altura em casas; a ficha fica
 * Caída e o mestre lê o aviso. `sceneId` como nos outros "Applied".
 */
/** `embaixo`: o que o mestre lê sobre o lugar em que o veículo pousou, ela desceu ou o gancho foi usado (`lib/veiculo/avisoDoPouso.ts`). Nunca vai ao fio. */
export type AppliedVehicle =
  | { op: 'board'; vehicleId: string; tokenId: string; sceneId?: string }
  | { op: 'leave'; tokenId: string; x: number; y: number; cair?: { casas: number; nome: string; dano?: number }; embaixo?: string; sceneId?: string }
  | { op: 'altura'; vehicleId: string; nivel: NivelDoVoo; embaixo?: string; sceneId?: string }
  | { op: 'guindaste'; vehicleId: string; propId: string | null; embaixo?: string; sceneId?: string }
  | { op: 'leme'; vehicleId: string; tokenId: string | null; veioDe?: string; sceneId?: string }

/** O VOLANTE: um passo de quem troca de mão. A ficha vai para cima do veículo (ou volta para dentro), ou a marca de quem dirige muda. */
export type PassoDoVolante =
  | { tipo: 'leme'; change: Extract<AppliedVehicle, { op: 'leme' }> }
  | { tipo: 'altura'; change: Extract<AppliedVehicle, { op: 'altura' }> }
  | { tipo: 'guindaste'; change: Extract<AppliedVehicle, { op: 'guindaste' }> }
  | { tipo: 'travessia'; transfer: AppliedTransfer }

export interface AppliedTokenEdit {
  tokenId: string
  name?: string
  image?: string | null
  /** AURA DA FICHA: o jogador ligou (`true`) ou desligou a aura da própria ficha (`token.aura`). */
  auraLigada?: boolean
  /** O JEITO DE ANDAR (22/12/2026): a dona trocou o da própria ficha (`token.jeito`), entre os que o mestre deixou. */
  movimento?: { jeito: JeitoDeAndar; altura?: number }
  sceneId?: string
  /**
   * A FOTO SEGUE A FICHA (`retratoNoToken`): o retrato da ficha de personagem
   * ligada vence a foto do token no mapa e na batalha, então a foto nova que o
   * jogador deu ao próprio token vira o retrato dela. É a ficha ligada já com
   * a foto no retrato; ausente = a foto nova já aparece (sem ficha, sem
   * retrato, ou o mesmo). Quem grava é o integrador, fora do Ctrl+Z do mestre.
   */
  fichaComAFoto?: Personagem
}

/**
 * FICHA DE PERSONAGEM que o jogador criou ou editou, já validada e já com a
 * edição aplicada: o integrador grava o personagem inteiro na aventura e, na
 * criação, liga a ficha (token) `ligarTokenId` a ele, na cena `sceneId`
 * (ausente = a aberta), fora do Ctrl+Z do mestre.
 */
export interface AppliedPersonagem {
  personagem: Personagem
  ligarTokenId?: string
  sceneId?: string
  /** Só na criação: o nome do jogador, para o aviso do mestre. */
  criadoPor?: string
  /**
   * Só no ajuste rápido (`personagem.ajustar`): o nome do jogador. O aviso do
   * mestre lê do histórico o que ele mudou na última janela, já juntado.
   */
  ajustadoPor?: string
  /**
   * LOBBY (§5.1): na edição, no ajuste e na imagem do jogador, a conta dele
   * na sala e, só na edição, a ficha que ele viu (a enviada por último) com a
   * marca de quando ela saiu; o ajuste e a imagem saem sobre a ficha de agora.
   * O integrador grava dentro de `comAutor`: a op sai em nome dele, "atestado
   * pelo app" (se a conta é membro do Lobby). Ausente (a criação, que é só do
   * mestre no Lobby) = o mestre.
   */
  autoria?: AutoriaDaMesa
}

/**
 * Pedido de passagem já validado, à espera do mestre. É o que o aviso dele
 * mostra: quem, por qual pino e para qual cena. Nada disto vai ao jogador.
 */
export interface TravelRequest {
  requestId: string
  playerId: string
  playerName: string
  /** Como o mestre chama o pino: a descrição dele ou, sem descrição, o resumo. */
  pinLabel: string
  toSceneId: string
  toSceneName: string
  /**
   * CABINE DE TRANSPORTE: o pedido saiu de uma parada com a cabine ali — quem
   * pede EMBARCOU e é o ocupante até o mestre responder. O nome da cabine,
   * para o aviso dizer "(na cabine Espinha)". Ausente = pino sem cabine.
   */
  cabine?: string
  /**
   * O pedido veio de um pino TRANCADO que aceita tentativas: o mestre responde
   * "Liberar uma vez", "Passar para pede" ou "Não", e não "Deixar ir".
   */
  trancada?: true
  /**
   * VOLTO JÁ: a pergunta voltou porque o "Deixar ir" que o mestre deu com o
   * jogador fora esperou a volta dele. Ausente no pedido de sempre.
   */
  heldWhileAway?: true
  /**
   * Por que o pedido chegou: `sem-passe` = pino no modo passe e a ficha não
   * carrega o passe. Ausente = o pedido de sempre (pino que pede ao mestre).
   */
  motivo?: 'sem-passe'
  /**
   * ESCOLHER FICHAS NO PINO: o nome de cada ficha que o jogador escolheu, a da
   * frente primeiro — o mestre lê quais vão. Ausente = pedido sem escolha.
   */
  tokenNames?: string[]
  /**
   * A passagem está BARRADA do outro lado por este jogador (o nome na sala):
   * o pedido é uma disputa, e "Deixar ir" quebra a barra. Ausente = sem barra.
   */
  barradaPor?: string
}

/**
 * CABINE DE TRANSPORTE: chamada aceita, para o integrador pôr na fila da
 * aventura (`chamadaDeCabine` do resultado) e avisar o mestre: quem chamou,
 * qual cabine e em que cena. Nada disto vai ao jogador.
 */
export interface ChamadaParaMestre extends ChamadaAceita {
  /** Nome do jogador na sala. */
  jogador: string
  /** Nome da cabine ("Espinha"). */
  cabine: string
  /** Nome da cena da parada que chamou. */
  cena: string
}

/**
 * "Passar para pede" do pedido pelo pino trancado: o integrador troca o modo
 * do pino `pinId` (na cena de FUNDO `sceneId`; ausente = a cena aberta).
 */
export interface AppliedPinPassage {
  pinId: string
  passagem: PinPassage
  sceneId?: string
  /** MODO POR SAÍDA: a saída EXTRA cujo modo muda. Ausente = a principal, o modo do pino. */
  exitId?: string
}

/**
 * O pedido `requestId` saiu da espera sem resposta do mestre: o jogador
 * desistiu (`player`) ou a ficha dele se afastou do pino (`far`). O
 * integrador tira a linha da Caixa de Pedidos e avisa o mestre pelo nome.
 */
export interface TravelCancelled {
  requestId: string
  playerId: string
  playerName: string
  reason: PinTravelCancelReason
}

/**
 * CONGELAR FICHA: o pedido de passagem que saiu da espera porque o mestre
 * congelou quem iria (`HostResult.frozenTravels`). O jogador já leu a recusa
 * `congelado`; o integrador tira a linha da Caixa. Só o mestre lê.
 */
export type FrozenTravel = Omit<TravelCancelled, 'reason'>

/**
 * JOGADOR TRANCA: o aviso curto do mestre quando alguém corre ou tira o
 * ferrolho de uma porta, ou barra ou desbarra uma passagem. Só o mestre lê.
 */
export interface TrancaAviso {
  playerName: string
  alvo: 'porta' | 'passagem'
  acao: 'trancou' | 'destrancou'
  /** Só da passagem: como o mestre chama o pino (a descrição dele ou, sem descrição, o resumo). */
  rotulo?: string
  /** Só quando a cena é de FUNDO: o nome que o mestre lê. */
  sceneName?: string
}

/**
 * DISPUTA NA PORTA: alguém tentou abrir, do outro lado, a porta que um
 * jogador trancou com o ferrolho. Vai para a Caixa de Pedidos ("Arrombar" /
 * "Aguenta"). Nada disto vai ao jogador: ele só leu "Trancada".
 */
/**
 * DAR ITEM (decisão 8 do mestre, 12/11): um jogador deu um item ou pagou
 * moedas a um colega. O integrador lê "Ryoko deu Faca a Lírio" (as fichas) ao mestre e,
 * DEPOIS de gravar as mochilas, manda os `avisos` (o `item.given` de quem deu
 * e o de quem recebeu): o aviso nunca chega antes do item.
 */
export interface Doacao {
  /** A ficha que deu e a que recebeu, pelo nome de verdade (o mestre lê). */
  de: string
  para: string
  verbo: 'deu' | 'pagou'
  /** "Faca", "Flecha ×3" ou "3 moedas". */
  oQue: string
  /** Só quando a cena é de FUNDO: o nome que o mestre lê. */
  sceneName?: string
  avisos: Outbound[]
}

export interface BarDispute {
  requestId: string
  playerName: string
  /** Quem correu o ferrolho, pelo nome na sala. */
  barrerName: string
  /** O "o que você faz?" do pedido ao mestre, quando a disputa veio de um pedido com texto. */
  texto?: string
  /** Só quando a cena é de FUNDO: o nome que o mestre lê. */
  sceneName?: string
}

/**
 * Como está AGORA um pedido de passagem que espera o mestre: a linha "há 3
 * min · agora a 20 casas do pino" da Caixa de Pedidos. Só o mestre lê.
 */
export interface TravelRequestStatus {
  /** Quando o pedido chegou, no relógio da sessão (`now`). */
  requestedAt: number
  /**
   * Casas entre a ficha dele mais perto e o pino, medidas agora. `null` = já
   * não há ficha dele na cena do pedido (o mestre a levou, ou a tirou do mapa)
   * ou o pino sumiu: a distância a um pino de outro mapa não diria nada.
   */
  distanceCells: number | null
}

/**
 * AGIR SOBRE UMA FICHA: pedido já validado, à espera do mestre. É o que a
 * Caixa de Pedidos mostra. Nada disto vai ao jogador: a resposta leva só o
 * `reqId` que ele mesmo mandou.
 */
export interface TokenActionRequest {
  requestId: string
  playerId: string
  playerName: string
  tokenId: string
  /** Como o MESTRE chama a ficha (o nome dele, não o "Nome para os jogadores"). */
  targetName: string
  action: TokenAction
  /** O texto do jogador, já aparado (o host recusa o pedido sem ele). */
  text: string
  /** Casas entre a ficha dele mais perto e o alvo. */
  distanceCells: number
  /** Só quando o pedido vem de uma cena de FUNDO: o nome que o mestre lê. */
  sceneName?: string
}

/**
 * ESPIAR PELA PASSAGEM, como o MESTRE lê: quem olhou, por qual pino e para
 * qual cena. Nada disto vai ao jogador — ele recebeu só o recorte.
 */
export interface PeekNotice {
  playerId: string
  playerName: string
  /** Como o mestre chama o pino: a descrição dele ou, sem descrição, o resumo. */
  pinLabel: string
  toSceneId: string
  toSceneName: string
}

/**
 * O mestre deixou ir: tirar `tokenId` da cena `fromSceneId` e pô-lo em
 * (`x`, `y`) da cena `toSceneId`, no pino par. Quem aplica é o integrador
 * (`adventureStore.transferToken`), fora do desfazer das duas cenas.
 */
export interface AppliedTransfer {
  tokenId: string
  playerId: string
  playerName: string
  fromSceneId: string
  toSceneId: string
  toSceneName: string
  x: number
  y: number
  /**
   * PISOS NA MESMA CENA: o piso da cena de destino onde a ficha chega (o do
   * pino par). Ausente = o térreo. O ajudante que atravessa junto chega no
   * mesmo piso.
   */
  piso?: number
  /**
   * AJUDANTE CONTRATADO: as fichas EMPRESTADAS a este jogador que estavam na
   * mesma cena de partida e atravessam junto, cada uma já com a casa livre ao
   * lado de quem viaja. Ausente = nenhum ajudante acompanha. O integrador move
   * cada uma pela mesma travessia, depois da ficha principal.
   */
  companions?: TransferCompanion[]
  /**
   * LEVAR FICHA JUNTO: as fichas que `tokenId` leva (`lib/carry.ts`) e onde
   * cada uma assenta na cena de destino. O integrador as move DEPOIS da ficha
   * de quem leva, e só se ela passou. Ausente = ninguém levado. Nada disto vai
   * ao jogador.
   */
  junto?: CarriedArrival[]
  /**
   * MONTARIA E FAMILIAR: as outras fichas do MESMO dono que estavam a até 2
   * casas desta vão junto, cada uma na casa livre em volta de (`x`, `y`). O
   * integrador as move pela mesma store, depois desta. Ausente = só ela.
   */
  entourage?: EntourageSeat[]
  /**
   * VEÍCULO no "Reunir o grupo aqui": as casas que a reunião já deu e o pino
   * dela. O integrador as passa à travessia (`adventureStore.transferToken`):
   * quem vem a bordo não senta em cima de quem chega depois. Ausente = nada
   * guardado. Nada disto vai ao jogador.
   */
  hold?: SeatHold
  /**
   * VEÍCULO: quem atravessa (`tokenId`) é o veículo que a ficha `motoristaId`
   * dirige, e `nome` é o nome dele. O diário e o aviso de chegada dizem quem
   * DIRIGIU, com o veículo entre parênteses ("Gui (no veículo Cesto)"), em vez
   * do veículo como quem viajou. Ausente = a ficha foi a pé. Nada disto vai ao
   * jogador.
   */
  veiculo?: { motoristaId: string; nome: string }
  /**
   * TAMANHO AO ENTRAR, FORÇADO: o "Desfazer" de uma viagem (`returnPlayer`)
   * devolve a ficha com o lado (em casas) que ela tinha antes da ida, não com
   * o padrão da cena (`lib/tamanhoAoEntrar.ts`). O integrador o passa a
   * `adventureStore.transferToken`. Só a ficha da frente; quem vai junto chega
   * como entra lá. Ausente = o lado de chegada de sempre.
   */
  tamanho?: number
}

/** Um ajudante que atravessa junto com o dono, e onde ele assenta na cena de destino. */
export interface TransferCompanion {
  tokenId: string
  x: number
  y: number
}

/**
 * CARAVANA: a caravana de um mapa-mundi está em cima de uma cidade (pino de
 * viagem ligado). É a oferta "Desembarcar" do mestre; nada disto vai ao jogador.
 */
export interface CaravanStop {
  /** A cena de mapa-mundi (id na aventura) e o nome que o mestre lê. */
  sceneId: string
  sceneName: string
  pinId: string
  toSceneId: string
  toSceneName: string
}

/**
 * Por que o mapa da cena aberta mudou: edição do mestre (ou jogada aplicada) ou
 * desfazer/refazer, que só volta a um retrato antigo (`stores/mapStore.ts` → `mapChangeCause`).
 */
export type MapChangeCause = 'edit' | 'history'

/** O que `followCaravans` pede ao integrador: fichas que acompanham a caravana, e onde ela parou. */
export interface CaravanFollow {
  moves: AppliedMove[]
  stops: CaravanStop[]
}

/** Uma ficha da caravana que desembarca: a travessia e, na primeira ficha de cada jogador, o `scene.changed` dele. */
export interface CaravanArrival {
  transfer: AppliedTransfer
  outbound: Outbound[]
}

/** Uma ficha do séquito e a casa onde ela chega, na mesma cena de destino da principal. */
export interface EntourageSeat {
  tokenId: string
  x: number
  y: number
  /** DESFAZER: ela volta ao piso e ao lado (em casas) de antes, que podem não ser os da principal. Ausentes = o piso dela, e o lado com que entra lá. */
  piso?: number
  tamanho?: number
}

/** Onde uma ficha estava antes de a viagem a levar, na cena de origem: o "Desfazer" a devolve a este ponto exato. */
export interface LugarDeAntes {
  tokenId: string
  x: number
  y: number
  piso?: number
  size?: number
}

/** O que o "Desfazer" sabe da ida: a cena e o lugar da ficha, e o lugar de cada uma que foi junto com ela. */
export interface VoltaDaViagem extends Omit<LugarDeAntes, 'tokenId'> {
  sceneId: string
  juntas?: readonly LugarDeAntes[]
  /** As que fizeram a mesma ida em outra viagem: voltam ao lugar delas só se ainda estão ao lado da que volta. */
  sePerto?: readonly LugarDeAntes[]
}

/**
 * Onde o "Reunir o grupo aqui" põe a ficha do jogador, com as casas que o
 * plano (`lib/gatherParty.ts`) já deu à montaria e ao familiar dele. Ausente
 * `entourage` = só a ficha dele.
 */
export interface GatherArrival {
  x: number
  y: number
  entourage?: readonly EntourageSeat[]
  /** VEÍCULO: as casas do plano e o pino da reunião, que quem vem a bordo não toma (`SeatHold`). Ausente = nada guardado. */
  hold?: SeatHold
}

/**
 * FECHADURA COM SEGREDO: um jogador acertou a combinação do pino `pinId`. O
 * integrador aplica `openPinLock` no mapa do mestre (`net/playerChanges.ts`) —
 * a fechadura fica aberta e a porta ligada, destrancada. `sceneId` como em
 * `AppliedDoor`.
 */
export interface AppliedLock {
  pinId: string
  sceneId?: string
}

/**
 * BILHETE NO LUGAR: a marca que o jogador cravou, já validada e com autor e
 * hora. O integrador a grava no mapa da cena (`net/playerChanges.ts`) e avisa
 * o mestre com `playerName` e `sceneName` — nada disto vai ao jogador; o que
 * sai para ele é o recorte do snapshot. `sceneId` como em `AppliedDoor`.
 */
export interface AppliedMark {
  marca: MarcaNoLugar
  playerName: string
  sceneName: string
  sceneId?: string
}

/**
 * Tentativa CONFERIDA numa fechadura, para o mestre ler (quem, onde, o que
 * tentou e se abriu). Nunca vai a jogador nenhum: não vira pedido, só aviso.
 */
export interface LockAttempt {
  playerName: string
  /** Como o mestre chama o pino: a descrição dele ou, sem descrição, o resumo. */
  pinLabel: string
  tentativa: string
  ok: boolean
}

/** Sinal aceito de um jogador, para a UI do mestre desenhar. */
export interface HostSignal {
  playerId: string
  name: string
  color: string
  x: number
  y: number
  /**
   * A cena de FUNDO de onde o sinal veio (`sceneId` e o nome que o mestre
   * lê). Ausente = a cena aberta no editor. O (`x`, `y`) é daquela cena:
   * desenhado no mapa aberto, viraria um ping falso no lugar errado — quem
   * recebe mostra o aviso "chamou em" no lugar do ping.
   */
  background?: { sceneId: string; name: string }
  /**
   * Nome REAL da ficha dele mais perto do ponto, nesta cena. Ausente = sem
   * ficha ali. A mesa lê a ficha (e, com disfarce, a máscara); o mestre lê os
   * dois ("Fabi (Contínua do 9)", `signalLabelForMaster`).
   */
  tokenName?: string
}

/**
 * LASER DO JOGADOR aceito, para a tela do mestre desenhar. O mestre vê o lote
 * inteiro (ele vê o mapa todo); cada jogador recebeu só o recorte dele.
 */
export interface HostPlayerLaser {
  playerId: string
  name: string
  /** A cor da ficha dele (`#rrggbb`) ou, ficha sem cor, a da paleta de sinais. */
  color: string
  /** Lote do rastro em px de mundo DA CENA DO JOGADOR, ou o fim do gesto. */
  update: { points: RegionPoint[] } | { off: true }
  /**
   * O jogador aponta na cena aberta no editor. Fora dela os pontos são de
   * outro mapa: desenhados aqui, cairiam num lugar que não existe.
   */
  onOpenScene: boolean
}

/**
 * COMPARTILHAR COM O MESTRE (B6): a medida ao vivo de um jogador, só para a
 * tela do mestre (nenhum outro jogador nem a TV recebe). `apagar`: o jogador
 * desligou o interruptor, limpou a medida ou caiu. O rótulo o mestre monta dos
 * números (`rotuloParaOMestre`); o nome e a cor quem põe é o host.
 */
export type HostMedidaDoJogador =
  | { playerId: string; apagar: true }
  | {
      playerId: string
      name: string
      /** A cor da ficha dele (`#rrggbb`) ou, ficha sem cor, a da paleta de sinais. */
      color: string
      /** O mapa da cena DELE: a tela do mestre só desenha quando é o mapa aberto. */
      mapId: string
      emBatalha: boolean
      medida: MedidaCompartilhada
    }

/**
 * Chamado de um jogador ("chamar o mestre"), como o MESTRE o lê. Nada disto
 * vai a outro jogador: quem chamou só recebe o estado da própria mão.
 */
export interface MasterCall {
  callId: string
  playerId: string
  playerName: string
  reason: CallReason
  /** Texto curto do jogador; ausente = só o motivo. */
  text?: string
}

/** Onde o "Ir lá" do chamado leva o editor: a cena de quem chamou (`null` = mapa solto) e a ficha dele. */
export interface CallTarget {
  sceneId: string | null
  x: number
  y: number
}

/**
 * AÇÃO NO PONTO aceita, à espera do mestre. É o que a linha da Caixa mostra
 * ("Fabi chama o mestre aqui — Ferreiro") e o que o "Ir lá" usa. Nada disto vai ao
 * jogador: a sala é lida no mapa do MESTRE, secreta ou não.
 */
export interface PointActionRequest {
  requestId: string
  playerId: string
  playerName: string
  /** Mesma cor do sinal do jogador: o ponto marcado pelo "Ir lá" é dele. */
  color: string
  action: PointActionKind
  x: number
  y: number
  /** A sala mais de dentro que contém o ponto; `null` = fora de sala com nome. */
  roomName: string | null
  /** Cena do ponto (`null` = mapa solto) e o nome que o mestre lê. */
  sceneId: string | null
  sceneName: string
  /** `true` quando a cena do ponto não é a aberta no editor. */
  background: boolean
  /**
   * Só quando há: as pistas ocultas da sala do ponto
   * (`hiddenCluesAt`), que a linha da Caixa oferece como "Entregar: …".
   * Leitura do mestre, como o resto deste pedido.
   */
  pistas?: PointActionClue[]
}

/**
 * "Espiar" aceito: quem espiou e por qual porta. É o aviso do mestre; a porta
 * NÃO muda. O cone vale `PEEK_DURATION_MS` e o integrador manda o snapshot na
 * hora e de novo quando o prazo acaba (é aí que o cone fecha na tela).
 */
export interface HostPeek {
  playerId: string
  playerName: string
  wallId: string
}

/** Quanto dura o olhar pela porta espiada, em ms. */
export const PEEK_DURATION_MS = 5_000

/** O aviso do mestre, em uma linha. */
export function peekNoticeText(peek: HostPeek): string {
  return `${peek.playerName} espiou`
}

/**
 * CORREIO: bilhete que espera o mestre (o carteiro). É o que o aviso dele
 * mostra — quem, para quem, por onde e o texto inteiro. Nada disto vai a
 * jogador nenhum enquanto o mestre não entregar.
 */
export interface LetterRequest {
  letterId: string
  fromName: string
  toName: string
  via: LetterVia
  text: string
}

/** CHAT, leitura do mestre: uma cena com conversa. `key` = chave da cena (o id do mapa); `name` = `null` quando ela saiu da aventura. */
export interface MasterChatScene {
  key: string
  name: string | null
  messages: ChatEntry[]
}

/** SUSSURRO (22/12/2026, item 41) como o mestre o lê: as duas pontas com o id delas; `null` = o próprio mestre. */
export interface SussurroNoMestre {
  id: string
  at: number
  dePlayerId: string | null
  de: string
  paraPlayerId: string | null
  para: string
  text: string
  /** A FALA DO NARRADOR (26/12/2026), só do mestre. */
  narrador?: true
  /** IMAGEM (23/12/2026): a referência da mídia; vale só enquanto a sala está aberta, como o sussurro. */
  imagem?: ImagemDoChat
}

/** A NARRAÇÃO NA TELA, leitura do mestre: os nomes de quem recebeu a frase ao vivo, e em que telas ela já apareceu. */
export interface NarracaoNoMestre {
  para: string[]
  subiu: string[]
}

/** CHAT, leitura do mestre: o Global e as cenas com conversa, na ordem da primeira fala em cada uma. */
export interface MasterChatState {
  global: ChatEntry[]
  scenes: MasterChatScene[]
  /** Os sussurros da sala, do mais antigo ao mais novo. Ausente = nenhum. */
  sussurros?: SussurroNoMestre[]
  /** As falas do Narrador que subiram na tela nesta sessão, pelo id da linha (do chat ou do sussurro). Ausente = nenhuma. */
  naTela?: ReadonlyMap<string, NarracaoNoMestre>
  /**
   * CHAT SALVO: os ids das linhas que vieram do disco ao abrir a sala. São
   * conversa de outra sessão, que o mestre já teve a chance de ler: não
   * contam como não lidas nem acendem o `@mestre`. Ausente = nenhuma.
   */
  restoredIds?: ReadonlySet<string>
}

/** CHAT SALVO: a linha nova que o integrador grava no fim do canal (`sceneKey` `null` = Global). */
export interface ChatAppended {
  sceneKey: string | null
  entry: ChatEntry
}

/**
 * BROADCAST EM PARTES (caça 12/11, O1 passo 1): o passo de um jogador refazia, na MESMA tarefa do mestre, o recorte
 * de todos da cena (318 ms com 4 na mesa). Com `primeiro`, sai já a tela de quem andou (e a de quem está em outra
 * cena, que nem muda); a dos colegas da cena dele volta em `recortesAdiados`, e o integrador manda cada uma numa
 * tarefa própria, com `so`. Cada tela sai igual à do broadcast inteiro com o mundo daquela hora: muda quando, não o quê.
 */
export interface PartesDoBroadcast {
  /** Conexão de quem andou: a tela dela sai já; a dos colegas de cena dela fica para depois. */
  primeiro?: string
  /** Só a tela desta conexão (uma das adiadas). */
  so?: string
  /** Com `so`: é a última adiada, e a tela da mesa sai nesta chamada (com a memória de todos já em dia). */
  ultima?: boolean
}
