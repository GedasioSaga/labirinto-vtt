/** O que o jogador manda ao mestre: uma interface por mensagem e a união `PlayerMessage` (saíram do `protocol.ts`, Fase 3). */

import type { CarriedItem, MarcaRumo, RegionPoint } from '../../types/map'
import type { PointActionKind } from '../../lib/pointActions'
import type { LetterVia } from '../../lib/correio'
import type { ChatChannel } from '../../lib/chat'
import type { DestinationMark } from '../../lib/signals'
import type { DiceRequest, DiceRollEntry } from '../../lib/dice'
import type { TokenAction } from '../../lib/tokenActions'
import type { PersonagemPlayerMessage } from '../protocoloDoPersonagem'
import type { LivroPlayerMessage } from '../protocoloDoLivro'
import type { DancaPlayerMessage } from '../protocoloDaDanca'
import type { IdDoJogo } from '../../lib/jogosDeMesa'
import type { AlquimiaPlayerMessage } from '../protocoloDaAlquimia'
import type { CassinoPlayerMessage } from '../protocoloDoCassino'
import type { KenoPlayerMessage } from '../protocoloDoKeno'
import type { BingoPlayerMessage } from '../protocoloDoBingo'
import type { PachinkoPlayerMessage } from '../protocoloDoPachinko'
import type { PescaPlayerMessage } from '../protocoloDaPesca'
import type { ObjetoPlayerMessage } from '../protocoloDoObjeto'
import type { PuzzlePlayerMessage } from '../protocoloDoPuzzle'
import type { DocumentoPlayerMessage } from '../protocoloDoDocumento'
import type { FogoPlayerMessage } from '../protocoloDoFogo'
import type { BolhaPlayerMessage } from '../protocoloDaBolha'
import type { AlavancaPlayerMessage } from '../protocoloDaAlavanca'
import type { TiroPlayerMessage } from '../protocoloDoTiro'
import type { JogoDeMesaPlayerMessage } from '../protocoloDoJogoDeMesa'
import type { MedidaCompartilharMessage } from '../protocoloDaMedida'
import type { TokenJeitoMessage } from '../protocoloDoJeito'
import type { FurtividadePlayerMessage } from '../protocoloDaFurtividade'
import type { CanhaoPlayerMessage } from '../protocoloDoCanhao'
import type { ColheitaPlayerMessage } from '../protocoloDaColheita'
import type { PassagemPlayerMessage } from '../protocoloDaPassagem'
import type { PecaDeUsoPlayerMessage } from '../protocoloDasPecasDeUso'
import type { LojaPlayerMessage } from '../protocoloDaLoja'
import type { PinosPlayerMessage } from '../protocoloDosPinos'
import type { VolantePlayerMessage } from '../protocoloDoVolante'
import type { BalcaoFalarMessage, BalcaoVenderMessage } from '../protocoloDoBalcao'
import type { DiceRolarMessage } from '../protocoloDosDados'
import type { SussurroEnviarMessage } from '../protocoloDoSussurro'
import type { NarracaoSubiuMessage } from '../protocoloDaNarracao'
import type { BatalhaAcaoPlayerMessage, BatalhaMiraMessage, BatalhaPlayerMessage } from '../protocoloDaBatalha'
import type { BatalhaDBTPlayerMessage } from '../protocoloDaBatalhaDBT'
import type { TremPlayerMessage } from '../protocoloDoTrem'
// Validadores básicos num lugar só (Fase 2 da arrumação): os mesmos que o jogador usa; os nomes de antes ficam por apelido.
import { ehTextoAte as isBoundedString, isRecord } from '../../lib/fio/validar'
import type { ComFichaRecusada } from './fichaRecusada'
import type { CallReason, CampoDaTela } from './limitesDoProtocolo'
import type { CenarioLidoMessage, LaserMessage, MyNotesSetMessage, PinReadMessage, SecretCheckAnswerMessage, TradeClosedResult } from './mensagensDoMestre'

// Jogador -> mestre
export interface JoinMessage {
  type: 'join'
  code: string
  name: string
  resume?: string
  /**
   * TELA DA MESA: a página de espectador (TV, projetor) entra pelo MESMO
   * `join` — o servidor do app só aceita `join` como primeira mensagem — com
   * `role: 'table'`. Ela não é jogador: não tem ficha, não retoma sessão
   * (`resume` junto recusa a mensagem) e só recebe a cena que o mestre escolhe.
   * Aditivo: mestre antigo ignora o campo e a trata como jogador sem ficha.
   */
  role?: 'table'
  /**
   * TELA DA MESA: a chave que o mestre gera por sala e põe SÓ no link da TV
   * (aba Jogo). O código da sala todo jogador tem; sem esta chave, ninguém vira
   * tela e recebe a cena que o mestre escolheu (que pode ser outra que a dele).
   */
  tableKey?: string
  /**
   * PACOTE COMPRIMIDO: o que este cliente sabe abrir. Com `'gzip'`, o mestre
   * manda a mensagem grande (o mapa) no envelope `{"gz":...}`
   * (`net/pacoteComprimido.ts`). Ausente = texto, como sempre; mestre antigo
   * ignora o campo.
   */
  accept?: JoinAccept[]
  /**
   * CONTAS DOS JOGADORES: entrar com a conta que o mestre criou — `name` é o
   * nome da conta e `pin` o PIN dela. Só na primeira vez no aparelho: o
   * mestre responde com `account.device`, e daí em diante vai `device`. Nunca
   * junto de `resume`, `role`, `tableKey` nem do `device`. Mestre antigo
   * ignora o campo e trata a entrada como a de sempre, só pelo nome.
   */
  pin?: string
  /** CONTAS: o segredo do aparelho lembrado (o `account.device` de antes), no lugar do PIN. */
  device?: string
  /** CONTAS: como o mestre lê este aparelho na lista ("Chrome no Android"). Só junto de `pin`. */
  deviceLabel?: string
  /**
   * ENTRAR PELO LOBBY ("Entrar na mesa agora", 06/11/2026): o bilhete que o
   * site do Lobby assinou para a conta (`lib/nuvem/bilhete.ts`), lido do
   * `#entrar=` da página. Vai com `code` e `name` tirados dele; quem decide é
   * o host (`entrarComBilhete`), e o nome que vale é o da conta no app. Nunca
   * junto de `pin`, `device`, `deviceLabel`, `resume`, `role` nem `tableKey`.
   * Não gera segredo de aparelho (`account.device`). Toda recusa do bilhete
   * vem como `account.refused` `invalid` (`unavailable` = a sala não está no
   * Lobby): a tela diz que o convite venceu.
   */
  ticket?: string
}

/** Compressões que o jogador pode declarar no `join`. */
export type JoinAccept = 'gzip'

/**
 * O jogador sabe aplicar `patch` (ver o topo do arquivo). Sem ela, só `snapshot`. `grupo`: e lê nele o `partyTokens`;
 * ausente (página antiga) = a troca do grupo segue indo a ele na tela inteira. `vida` (R0.2a): e lê a gente de fundo
 * (`snapshot.vida`, `patch.vida`); ausente = não recebe figurante nenhum, nem tela por causa deles. `rastros`
 * (mecânica 1): e lê as marcas no chão (`snapshot.rastros`, `patch.rastros`); ausente = não recebe marca nenhuma.
 * `blocos` (01/01/2027): e lê a memória do mapa em blocos (`ExploredEmBlocos`), na tela inteira e no `patch`; ausente = recebe a de
 * antes. Vale também para a TV da mesa, que não aplica `patch`.
 * `jogosDeMesa` (24/12/2026): os jogos de mesa que esta página abre; ausente = só xadrez, damas e dominó.
 */
export interface ViewPatchesMessage {
  type: 'view.patches'
  grupo?: true
  vida?: true
  rastros?: true
  blocos?: true
  jogosDeMesa?: IdDoJogo[]
}

/** A tela do jogador não é a `base` do `patch` que chegou: ele pede a inteira. */
export interface ViewResyncMessage {
  type: 'view.resync'
}

/** O snapshot chegou com `campo` torto e foi descartado: a tela do jogador ficou na de antes (`VIEW_REJECTED_MIN_INTERVAL_MS`). */
export interface ViewRejectedMessage {
  type: 'view.rejected'
  campo: CampoDaTela
}

/** As poses do caminho do veículo: `[x, y, giro]`, em px do mapa e em graus. */
export type TrilhaNoFio = readonly (readonly [x: number, y: number, giro: number])[]

export interface TokenMoveMessage {
  type: 'token.move'
  reqId: string
  tokenId: string
  x: number
  y: number
  /**
   * CLICAR PARA ANDAR (CAMINHOS F2): trecho de caminhada (clique no chão ou
   * "Andar até aqui"), não arrasto. Só ACRESCENTA recusas no host
   * (`caminhada_desligada`, `nevoa`); nunca afrouxa passo, parede, trava nem
   * vez. Leitura tolerante: só `true` vale, e host antigo ignora o campo.
   */
  caminhada?: true
  /**
   * QUEM DIRIGE (26/12/2026): por onde o carro andou na mão dela, da pose de onde saiu até (x, y). O mestre anda de novo com as
   * paredes dele e para na última que vale (`regras/veiculo/trilha.ts`). Só no arrasto; torta = o passo reto de sempre.
   */
  trilha?: TrilhaNoFio
}

export interface PingMessage {
  type: 'ping'
  /**
   * A aba do jogador está em segundo plano. Com a aba oculta há mais de 5 min
   * o Chrome e o Edge só deixam o timer rodar 1 vez por minuto, então o ping
   * chega de minuto em minuto: o host usa um prazo de silêncio mais longo
   * (`HOST_AWAY_STALE_AFTER_MS`) até um ping sem a marca chegar.
   */
  away?: true
  /**
   * Um minigame com motor próprio (o Fogo, a Bolha d'Água) está ligando nesta página, à vista: ela trava por segundos e
   * nada sai. O host espera `HOST_MOTOR_STALE_AFTER_MS` até um ping sem a marca, venha o que vier no meio. Vai junto do
   * `away`, que é o que o host anterior à marca lê.
   */
  motor?: true
  /** O número deste ping, que o `pong` devolve: sem ele, dois pongs se confundem (22/12/2026, `protocoloDoPing.ts`). */
  n?: number
  /** A última ida e volta medida pela página, em ms. Só a tela do mestre a mostra. */
  ms?: number
}

/**
 * Quem vê o sinal além de quem sinalizou. `master`: só o mestre — é o sinal
 * que sai com o toque longo, antes de o jogador escolher no menu (Chamar o
 * mestre aqui fica discreto para os colegas). Sem o campo: também os colegas
 * da cena que conhecem o ponto (o sinal de sempre, e o "Sinalizar" do menu).
 */
export type SignalAudience = 'master'

/** Sinal (ping de mapa) do jogador. Não confundir com `ping`, que é o heartbeat. */
export interface SignalMessage {
  type: 'signal'
  x: number
  y: number
  audience?: SignalAudience
}

/**
 * Jogador pede para abrir/fechar uma porta encostada no token dele. O host
 * valida (porta existe, visível para ele agora, destrancada, token perto) e
 * aplica no mapa do mestre; recusa volta em `door.toggle.rejected`.
 */
export interface DoorToggleMessage {
  type: 'door.toggle'
  wallId: string
}

/**
 * "Espiar": jogador olha pela porta FECHADA encostada no token dele. O host
 * valida como o `door.toggle` (porta visível para ele, token perto) e, se
 * valer, a visão DELE atravessa a porta por `PEEK_DURATION_MS`; a porta segue
 * fechada para todos e o mestre recebe o aviso. Recusa volta no mesmo
 * `door.toggle.rejected`. Aditiva: mestre antigo responde `error
 * invalid_message`, que o jogador ignora.
 */
export interface DoorPeekMessage {
  type: 'door.peek'
  wallId: string
}

/**
 * Jogador troca o NOME e a FOTO do PRÓPRIO token, da tela dele. Campo ausente
 * = não mexe naquele dado; `image: null` remove a foto.
 *
 * `image` é sempre uma referência AUTO-CONTIDA (`data:image/...;base64,...`),
 * validada por `isTokenPhotoData`: o jogador não tem, e nunca terá, caminho
 * nenhum no disco do mestre, e o host não aceita outra forma.
 *
 * Aditiva pelo mesmo critério de `door.toggle`: mestre antigo responde
 * `error invalid_message` (o jogador só não troca nada) e jogador antigo nunca
 * a envia.
 */
export interface TokenEditMessage {
  type: 'token.edit'
  tokenId: string
  name?: string
  image?: string | null
}

/**
 * AURA DA FICHA: o jogador liga (`ligada: true`) ou desliga a aura da PRÓPRIA
 * ficha. Qual aura é, só o mestre escolhe: a mensagem leva só o interruptor,
 * e o host recusa ficha sem aura, de outro, emprestada ou NPC (como o
 * `token.edit`). Não tem resposta: a aura volta no recorte seguinte.
 *
 * Aditiva pelo mesmo critério de `token.edit`: mestre antigo responde `error
 * invalid_message` (o jogador só não troca nada) e jogador antigo nunca a envia.
 */
export interface TokenAuraMessage {
  type: 'token.aura'
  tokenId: string
  ligada: boolean
}

/**
 * ITEM QUE ILUMINA (18/11/2026): o jogador acende (`acesa: true`) ou apaga o
 * item `itemId` (a vaga) da mochila da PRÓPRIA ficha `tokenId`. Só o
 * interruptor: a luz (cor, alcance, força) é do item, que o mestre fez. O
 * host recusa ficha de outro, emprestada, NPC, vaga que não está lá e item
 * que não ilumina (como o `token.aura`). Sem resposta: a mochila volta no
 * recorte seguinte, e a luz junto.
 *
 * Aditiva pelo mesmo critério de `token.aura`: mestre antigo responde `error
 * invalid_message` (o jogador só não acende nada) e jogador antigo nunca a envia.
 */
export interface ItemAcenderMessage {
  type: 'item.acender'
  tokenId: string
  itemId: string
  acesa: boolean
}

/**
 * "USAR" FORA DA BATALHA (Fase 8, SISTEMA.md §5.2): o jogador usa o item da
 * vaga `vagaId` da mochila da PRÓPRIA ficha `tokenId` na ficha `alvoTokenId`
 * (a dele mesma, ou a de um colega na cena). Só os ids: o host confere que a
 * ficha é dele e a vaga está na mochila dela, lê o efeito da cópia DELE e
 * responde `item.usar.result` (o motivo, se recusou). Aditiva: mestre antigo
 * responde `error invalid_message`, e a tela do jogador espera o teto.
 */
export interface ItemUsarMessage {
  type: 'item.usar'
  reqId: string
  tokenId: string
  vagaId: string
  alvoTokenId: string
}

/** Teto do motivo da recusa do `item.usar.result`. */
export const ITEM_USAR_MOTIVO_MAX = 240

/**
 * Jogador pede ao mestre para passar pelo pino de viagem `pinId` da cena em que
 * está. Só o id do pino: o destino o jogador nem conhece (`lib/fogFilter.ts`).
 * O host valida e, se valer, pergunta ao mestre.
 */
export interface PinTravelRequestMessage {
  type: 'pin.travel.request'
  pinId: string
  /**
   * ENCRUZILHADA: qual saída do pino (o id que veio em `Pin.escolhas`).
   * Aditivo: ausente vale a saída principal, e é o que o cliente antigo manda.
   */
  exitId?: string
  /**
   * ESCOLHER FICHAS NO PINO: quais fichas DELE passam (1 a
   * `PIN_TRAVEL_MAX_TOKENS` ids, sem repetir). O host confere cada uma: dele,
   * no recorte dele e no grupo do pino (`lib/pinTravelers.ts`). Aditivo:
   * ausente vale o grupo de sempre (a mais perto do pino e as dele a até 2
   * casas dela), e é o que o cliente antigo manda.
   */
  tokenIds?: string[]
}

/** Teto da lista `tokenIds` do pedido de passagem: fichas de um jogador que passam juntas. */
export const PIN_TRAVEL_MAX_TOKENS = 8

/**
 * CABINE DE TRANSPORTE: "Chamar a cabine" pela parada `pinId` da cena em que
 * o jogador está, que diz "a cabine não está aqui". Só o id do pino: qual
 * cabine é, o jogador nem sabe. O host valida e, se valer, a chamada entra na
 * fila e o mestre é avisado. Não tem resposta: a parada passa a dizer
 * "chamada" no próximo recorte.
 */
export interface CabineCallMessage {
  type: 'cabine.call'
  pinId: string
}

/**
 * DESISTIR DO PEDIDO: o jogador retira o pedido de passagem que espera o
 * mestre. Só o tipo — cada jogador tem no máximo um pedido, e o host sabe
 * quem é pela conexão. Aditiva: mestre antigo responde `error
 * invalid_message`, que o jogador ignora durante o jogo.
 */
export interface PinTravelCancelMessage {
  type: 'pin.travel.cancel'
}

/**
 * ESPIAR PELA PASSAGEM: o jogador pede para olhar pelo pino `pinId` da cena em
 * que está. Só o id: o host confere o resto (pino que dá vista, ficha encostada).
 */
export interface PinPeekRequestMessage {
  type: 'pin.peek'
  pinId: string
}

/**
 * LASER DO JOGADOR: a mesma forma do laser do mestre (lote de pontos em px de
 * mundo, ou `off` ao soltar). Nada de nome nem cor: quem é o host sabe pela
 * conexão, e a cor é a da ficha — o jogador não pode se passar por outro.
 */
export type PlayerLaserMessage = LaserMessage

/**
 * O jogador abriu o cartão do pino `pinId`: guarde a pista no caderno dele. O
 * host só aceita pino que saiu no último recorte da cena onde ele está, e
 * monta a pista a partir DESSE recorte — nunca do texto que o jogador mandasse.
 */
export interface ClueReadMessage {
  type: 'clue.read'
  pinId: string
}

/** "Mostrar para…": quem joga na mesma cena agora? A resposta é `clue.peers` com os nomes. */
export interface CluePeersRequestMessage {
  type: 'clue.peers'
}

/** Mostrar a pista `clueId` (do caderno de quem pede) ao colega de nome `to`. */
export interface ClueShowMessage {
  type: 'clue.show'
  clueId: string
  to: string
}

/**
 * Como o jogador tenta passar pela porta trancada. `ask` é o "Pedir ao
 * mestre" (decisão 1 do mestre, 12/11): o jogador diz o que faz no `texto`
 * (opcional). `knock`, `force` e `key` são os três botões de antes (Bater,
 * Forçar, Usar chave): a tela de hoje não os manda mais, e o host continua
 * aceitando, para a página de jogador de versão antiga.
 */
export type DoorRequestHow = 'ask' | 'knock' | 'force' | 'key'

export const DOOR_REQUEST_HOWS: readonly DoorRequestHow[] = ['ask', 'knock', 'force', 'key']

/** Teto do "o que você faz?" do pedido da porta: o mesmo do Falar e do Ação da ficha. */
export const DOOR_REQUEST_TEXT_MAX_LENGTH = 120

/**
 * PORTA TRANCADA VIRA PEDIDO: o jogador tocou a porta, leu "Trancada" e pede
 * ao mestre. O host valida (porta visível, trancada, token perto) e leva ao
 * mestre; a resposta volta em `door.request.answer`. `texto`: o "o que você
 * faz?", aparado; ausente = vazio (o mestre lê "<ficha> quer abrir a porta").
 * Aditiva pelo mesmo critério de `door.toggle`.
 */
export interface DoorRequestMessage {
  type: 'door.request'
  wallId: string
  how: DoorRequestHow
  texto?: string
}

/**
 * CASA DA CIDADE (P31): a jogadora tocou numa casa fechada e leu "Trancada". `casa` = o lugar dela no mapa, o mesmo que a
 * tela já tem. O host confere e avisa o mestre; ela não recebe resposta nenhuma. Aditiva pelo mesmo critério.
 */
export interface CasaBaterMessage {
  type: 'casa.bater'
  casa: string
}

/**
 * ITEM PEGÁVEL: o jogador pede para pegar o item do pino `pinId`. O host
 * valida (pino visível, pegável, ficha encostada) e leva ao mestre — ou, no
 * pino livre, entrega direto. A resposta volta em `pin.take.answer`.
 * ITEM NO MAPA (entrega 5): `pinId` também pode ser o id da imagem de item no
 * chão (um objeto); a mensagem e as respostas são as mesmas, e o host confere
 * no mapa dele qual dos dois é (`acharItemNoMapa`).
 */
export interface PinTakeMessage {
  type: 'pin.take'
  pinId: string
}

/**
 * LOJA COM PREÇOS: "Quero" a mercadoria `itemId` da banca `pinId`, na cena
 * onde o jogador está. Só os ids: o nome e o preço que o mestre lê saem do
 * mapa DELE, nunca do que o jogador mandasse. A volta é `pin.buy.rejected`
 * (o host recusou antes de perguntar) ou `pin.buy.answer` (o mestre decidiu).
 */
export interface PinBuyMessage {
  type: 'pin.buy'
  pinId: string
  itemId: string
  /** O id do toque: na loja que vende sozinha, o mesmo pedido chegando de novo não cobra duas vezes. Ausente = página antiga. */
  pedido?: string
}

/**
 * CHAVE ABRE PORTA: o jogador usa a chave que carrega na porta trancada
 * `wallId`. Só a porta: o host acha a chave na mochila das fichas dele
 * encostadas nela — o jogador não escolhe item nem diz nome.
 */
export interface DoorUseKeyMessage {
  type: 'door.useKey'
  wallId: string
}

/**
 * ALAVANCA: o jogador puxa a alavanca `pinId`. Só o id do pino — qual porta
 * ela move o jogador nem conhece (`lib/fogFilter.ts`). O host valida (pino
 * visível, é alavanca, ficha encostada, porta ligada destrancada) e aplica.
 * Aditiva pelo mesmo critério de `door.toggle`.
 */
export interface PinLeverMessage {
  type: 'pin.lever'
  pinId: string
}

/** O jogador dá o item `itemId` da própria mochila à ficha `toTokenId`, de um colega encostado. */
export interface ItemGiveMessage {
  type: 'item.give'
  itemId: string
  toTokenId: string
}

/**
 * DAR ITEM (decisão 8 do mestre, 12/11): o item ou as moedas mudaram de mão,
 * e os dois lados ficam sabendo. Só a quem deu (`papel: 'deu'`, `quem` = o
 * nome da ficha que recebeu, como ELE a vê) e a quem recebeu (`papel:
 * 'recebeu'`, `quem` = o nome de quem deu, na sala). `oQue`: "Faca" ou "3
 * moedas"; `verbo`: "deu" (item) ou "pagou" (moedas). Aditiva: jogador
 * antigo ignora e não lê aviso.
 */
export interface ItemGivenMessage {
  type: 'item.given'
  papel: 'deu' | 'recebeu'
  verbo: 'deu' | 'pagou'
  oQue: string
  quem: string
}

/** Teto do `oQue` e do `quem` do `item.given`: nome de item ou de ficha com folga. */
const ITEM_GIVEN_TEXT_MAX_LENGTH = 120

/** Valida o `item.given` que o jogador recebe; fora de forma, `null` (sem aviso). Os textos saem aparados. */
export function parseItemGivenMessage(value: unknown): ItemGivenMessage | null {
  if (!isRecord(value) || value.type !== 'item.given') return null
  const { papel, verbo, oQue, quem } = value
  if (papel !== 'deu' && papel !== 'recebeu') return null
  if (verbo !== 'deu' && verbo !== 'pagou') return null
  if (!isBoundedString(oQue, 1, ITEM_GIVEN_TEXT_MAX_LENGTH) || !isBoundedString(quem, 1, ITEM_GIVEN_TEXT_MAX_LENGTH)) return null
  const oQueLimpo = oQue.trim()
  const quemLimpo = quem.trim()
  if (oQueLimpo === '' || quemLimpo === '') return null
  return { type: 'item.given', papel, verbo, oQue: oQueLimpo, quem: quemLimpo }
}

/**
 * MOEDAS E TROCA — "Pagar a…": `moedas` da bolsa de uma ficha dele à ficha
 * `toTokenId`, de um colega encostado. Qual ficha dele paga o host escolhe
 * (a encostada que tem o bastante): o jogador só diz a quem e quanto.
 */
export interface CoinsGiveMessage {
  type: 'coins.give'
  toTokenId: string
  moedas: number
}

/** A resposta à oferta `offerId` do mestre: aceita ou recusa. */
export interface TradeAnswerMessage {
  type: 'trade.answer'
  offerId: string
  answer: 'accept' | 'refuse'
}

/**
 * A contraproposta à oferta `offerId`: em vez do que o mestre pediu, o
 * jogador dá os itens `itemIds` da mochila da ficha da oferta e `moedas`.
 * Quem decide é o mestre.
 */
export interface TradeCounterMessage {
  type: 'trade.counter'
  offerId: string
  itemIds: string[]
  moedas: number
}

/**
 * A OFERTA do mestre, só à conexão de quem é a ficha. `de` é o texto que o
 * mestre escreveu (quem oferece); `dou` são nomes de itens novos e moedas;
 * `peco` são itens que ESTE jogador já carrega (id e nome) e moedas.
 * `tokenId` é a ficha DELE que a oferta cobra (a que paga a contraproposta).
 * Nunca leva cena, ficha de outro nem id de NPC.
 */
export interface TradeOfferMessage {
  type: 'trade.offer'
  offerId: string
  tokenId: string
  de: string
  dou: { itens: string[]; moedas: number }
  peco: { itens: CarriedItem[]; moedas: number }
}

/** A troca `offerId` acabou, e como. Só a quem ela foi oferecida. `fichaRecusada` só com `unavailable`. */
export interface TradeClosedMessage extends ComFichaRecusada {
  type: 'trade.closed'
  offerId: string
  result: TradeClosedResult
}

/** O jogador levanta a mão. `text` ausente = só o motivo. */
export interface CallRaiseMessage {
  type: 'call.raise'
  reason: CallReason
  text?: string
}

/** O jogador baixa a mão antes de o mestre ver. */
export interface CallLowerMessage {
  type: 'call.lower'
}

/**
 * AÇÃO NO PONTO: depois do toque longo, o jogador pede ao mestre para
 * chamar o mestre em (`x`, `y`), px de mundo da cena DELE ("Chamar o mestre aqui").
 * Aditiva pelo critério de sempre: mestre antigo responde `error
 * invalid_message` (o pedido só não chega) e jogador antigo nunca a envia.
 */
export interface PointActionMessage {
  type: 'point.action'
  action: PointActionKind
  x: number
  y: number
}

/** CORREIO: a quem posso escrever? A resposta é `letter.peers` com os nomes na sala. */
export interface LetterPeersRequestMessage {
  type: 'letter.peers'
}

/** CORREIO: o bilhete para o colega de nome `to`, pelo meio `via`. Vai ao mestre, não direto ao colega. */
export interface LetterSendMessage {
  type: 'letter.send'
  to: string
  via: LetterVia
  text: string
}

/**
 * CHAT: a mensagem no canal `channel`. `mentions` são os nomes que o jogador
 * marcou com `@`; o host confere cada um contra o texto e contra quem pode
 * ouvir no canal, e descarta o resto. `reqId` volta no `chat.send.result`.
 */
export interface ChatSendMessage {
  type: 'chat.send'
  reqId: string
  channel: ChatChannel
  text: string
  mentions: string[]
}

/**
 * MARCA "VAMOS PARA CÁ": põe (ou move) a marca do jogador no ponto, em px de
 * mundo da cena dele; `clear` tira. Sem nome nem cor: quem é e de que cor o
 * host sabe pela conexão e pela ficha.
 */
export type DestinationMessage = { type: 'destination'; x: number; y: number } | { type: 'destination'; clear: true }

/** As marcas que ESTE jogador pode ver agora, a lista inteira (vazia = nenhuma). */
export interface DestinationsMessage {
  type: 'destinations'
  marks: DestinationMark[]
}

/** DADO ROLADO NA SALA: o pedido. Resultado e total quem põe é o host. */
export interface DiceRollMessage extends DiceRequest {
  type: 'dice.roll'
}

/** A rolagem pronta, para toda a mesa. Nunca a escondida do mestre. */
export interface DiceRolledMessage {
  type: 'dice.rolled'
  roll: DiceRollEntry
}

/** Quem está sem personagem pede a ficha `tokenId` da lista `seat.options`. O mestre confirma. */
export interface SeatClaimMessage {
  type: 'seat.claim'
  tokenId: string
}

/** Olhar por outra ficha minha: a cena vista passa a ser a da ficha `tokenId`. Só o id: a cena quem acha é o host. */
export interface ViewSwitchMessage {
  type: 'view.switch'
  tokenId: string
}

/**
 * PASSAR O MAPA: "Mostrar meu mapa a…" o colega de nome `to`, que tem de estar
 * na mesma cena agora. Só o nome viaja: o host passa o que ELE guarda da
 * memória de quem pede, nunca um mapa que o jogador mandasse.
 */
export interface MapShareMessage {
  type: 'map.share'
  to: string
}

/**
 * FECHADURA COM SEGREDO: a tentativa do jogador no pino `pinId`. Só o texto
 * que ele digitou ou girou; quem confere é o host, contra a resposta que o
 * jogador nunca recebe. A volta é `pin.answer.result`.
 */
export interface PinAnswerMessage {
  type: 'pin.answer'
  pinId: string
  tentativa: string
}

/**
 * BILHETE NO LUGAR: o jogador crava um bilhete (`texto`) ou risca uma seta
 * (`rumo`) no ponto (`x`, `y`) em px de mundo da cena onde está. Nada de autor
 * nem de hora: quem é o host sabe pela conexão, e a hora é a do mestre. A
 * volta é `mark.place.result`.
 */
export type MarkPlaceMessage =
  | { type: 'mark.place'; x: number; y: number; tipo: 'bilhete'; texto: string }
  | { type: 'mark.place'; x: number; y: number; tipo: 'seta'; rumo: MarcaRumo }

/**
 * AGIR SOBRE UMA FICHA: o jogador pede ao mestre `action` sobre a ficha
 * `tokenId` (que ele vê agora e não é dele). `reqId` é do jogador, como no
 * movimento: é por ele que a resposta volta. `text`: o que ele diz ou faz,
 * aparado, de 1 a `TOKEN_ACTION_TEXT_MAX_LENGTH` — sem ele não há pedido.
 */
export interface TokenActionRequestMessage {
  type: 'token.action'
  reqId: string
  tokenId: string
  action: TokenAction
  text: string
}

/**
 * ENCONTRO MARCADO: "espero aqui". `minutes` é o prazo a partir de AGORA no
 * relógio do host (nunca uma hora absoluta: o relógio do celular não manda);
 * `who` é o colega pelo nome, como o jogador digitou; `where` é o lugar em
 * texto livre. Os dois opcionais, já aparados.
 */
export interface WaitSetMessage {
  type: 'wait.set'
  minutes: number
  who?: string
  where?: string
}

/** "Parar de esperar". */
export interface WaitClearMessage {
  type: 'wait.clear'
}

/** VOLTO JÁ: o jogador sai da mesa por um instante (`true`) ou volta (`false`). */
export interface AwayMessage {
  type: 'away'
  away: boolean
}

/**
 * CAMINHO DA RÉGUA: mostrar o traço medido (px de mundo) ao colega de nome
 * `to`. Nada de nome nem cor de quem manda: o host põe os dois pela conexão.
 */
export interface RouteShowMessage {
  type: 'route.show'
  to: string
  points: RegionPoint[]
}

/**
 * PISOS NA MESMA CENA — o jogador toca "Subir"/"Descer" com a ficha `tokenId`
 * encostada na escada `stairId`. Só os dois ids: o piso de destino quem diz é
 * a escada no mapa do mestre (`net/hostSession.ts`), nunca o jogador. Aditiva
 * pelo critério de `door.toggle`: mestre antigo responde `invalid_message`.
 */
export interface TokenPisoMessage {
  type: 'token.piso'
  tokenId: string
  stairId: string
}

/**
 * ESCONDER-SE: o jogador pede ao mestre para a PRÓPRIA ficha sumir dos outros
 * jogadores. Só o id: quem decide é o mestre ("Deixar"/"Não"), e aceito o
 * mestre liga "Oculto para jogadores" na ficha. Recusa volta em
 * `token.hide.rejected`; aceito não tem resposta — a ficha chega com `secret`
 * no snapshot do dono. Aditiva pelo critério de sempre: mestre antigo
 * responde `error invalid_message`, que o jogador ignora.
 */
export interface TokenHideRequestMessage {
  type: 'token.hide.request'
  tokenId: string
}

/**
 * VEÍCULO — o jogador toca "Subir" com a ficha `tokenId` encostada no veículo
 * `vehicleId` (o que ele vê com `embarcavel`). Sobe na hora, sem o mestre: o
 * host confere (ficha dele, veículo no recorte dele, perto, com lugar, cena
 * sem pausa, sem trava) e aplica. Recusa com motivo volta em
 * `vehicle.rejected`; aceito não tem resposta — a ficha chega com `aBordo` no
 * snapshot. Pedido que não vale (ficha de outro, veículo que ele não vê)
 * morre em silêncio: responder ensinaria quais ids existem. Aditiva: mestre
 * antigo responde `error invalid_message`, que o jogador ignora.
 */
export interface VehicleBoardMessage {
  type: 'vehicle.board'
  tokenId: string
  vehicleId: string
}

/**
 * VEÍCULO — "Descer": a ficha `tokenId` do jogador sai do veículo em que está.
 * Fica onde está; em cima do veículo, vai para a casa livre ao lado. Mesmas
 * recusas de `vehicle.board` (menos lugar e distância).
 */
export interface VehicleLeaveMessage {
  type: 'vehicle.leave'
  tokenId: string
  /** Ela leu que ele está no ar e quer pular assim mesmo (29/12/2026). Ausente = descer pela escada ou pela torre. */
  cair?: true
}

/**
 * Por que o host não deixou subir/descer: `cheio` (sem lugar), `longe` (a ficha
 * saiu de perto antes do pedido chegar), `sem_saida` (descer sem terra firme
 * por perto), `no_ar` (ele voa e não há escada nem torre), `paused` (mesa pausada) e as travas
 * do passo (`travaDaFichaDoJogador`). Nunca quem está a bordo nem quantos lugares há.
 */
export type VehicleRejection = 'cheio' | 'longe' | 'sem_saida' | 'no_ar' | 'paused' | 'locked' | 'congelado'

/**
 * JOGADOR TRANCA PORTA: `on: true` corre o ferrolho da porta `wallId` do lado
 * da ficha dele (o host fecha a porta se estiver aberta); `on: false` tira.
 * O host valida como no `door.toggle`, e a recusa volta no mesmo
 * `door.toggle.rejected` — o jogador lê "Trancada" ou "Longe demais".
 *
 * Aditiva pelo mesmo critério de `door.toggle`: mestre antigo responde
 * `error invalid_message` (o jogador só não tranca nada).
 */
export interface DoorBarMessage {
  type: 'door.bar'
  wallId: string
  on: boolean
}

/**
 * JOGADOR BARRA A PASSAGEM: `on: true` barra o pino de viagem `pinId` da cena
 * dele (a ficha encostada nele); `on: false` tira a barra. Quem vier do outro
 * lado vira pedido ao mestre. Recusa é silenciosa: o cartão só oferece o botão
 * com a ficha encostada, e a barra aparece (ou não) no próximo recorte.
 */
export interface PinBarMessage {
  type: 'pin.bar'
  pinId: string
  on: boolean
}

export type PlayerMessage =
  | MarkPlaceMessage
  | PinAnswerMessage
  | MapShareMessage
  | JoinMessage
  | SeatClaimMessage
  | TokenMoveMessage
  | PingMessage
  | SignalMessage
  | DestinationMessage
  | DoorToggleMessage
  | DoorRequestMessage
  | CasaBaterMessage
  | DoorUseKeyMessage
  | DoorBarMessage
  | PinBarMessage
  | TokenEditMessage
  | TokenAuraMessage
  // O JEITO DE ANDAR (item 22): a dona troca o da própria ficha, entre os que o mestre deixou (`protocoloDoJeito.ts`).
  | TokenJeitoMessage
  // FURTIVIDADE: a pedra e a lanterna da própria ficha (`protocoloDaFurtividade.ts`).
  | FurtividadePlayerMessage
  // O CANHÃO DO GRUPO (25/12/2026): pegar, atirar e largar (`protocoloDoCanhao.ts`).
  | CanhaoPlayerMessage
  // O QUE SE COLHE AQUI (26/12/2026): encostada no objeto, ver a lista e colher (`protocoloDaColheita.ts`).
  | ColheitaPlayerMessage
  // A GRADE, A JAULA E O PORTÃO (26/12/2026): encostada, abrir e fechar (`protocoloDaPassagem.ts`).
  | PassagemPlayerMessage
  // O QUADRO DE INVESTIGAÇÃO E O EXTINTOR (29/12/2026): encostada, olhar, prender e usar (`protocoloDasPecasDeUso.ts`).
  | PecaDeUsoPlayerMessage
  // O VOLANTE (26/12/2026): dirigir, pedir o lugar, passar, responder e largar (`protocoloDoVolante.ts`).
  | VolantePlayerMessage
  // A LOJA (30/12/2026): entrar, sair e cada gesto dentro dela (`protocoloDaLoja.ts`).
  | LojaPlayerMessage
  // OS PINOS NOVOS (31/12/2026): tocar, a nota dela e o resolvido (`protocoloDosPinos.ts`).
  | PinosPlayerMessage
  | ItemAcenderMessage
  | ItemUsarMessage
  | PinTravelRequestMessage
  | PinTakeMessage
  | PinBuyMessage
  // O BALCÃO DA LOJA (27/12/2026): falar com o lojista e vender a ele (`protocoloDoBalcao.ts`).
  | BalcaoFalarMessage
  | BalcaoVenderMessage
  | ItemGiveMessage
  | PinTravelCancelMessage
  | CoinsGiveMessage
  | TradeAnswerMessage
  | TradeCounterMessage
  | CabineCallMessage
  | PinPeekRequestMessage
  | PlayerLaserMessage
  | ClueReadMessage
  | CluePeersRequestMessage
  | ClueShowMessage
  | TokenPisoMessage
  | CallRaiseMessage
  | CallLowerMessage
  | PointActionMessage
  | LetterPeersRequestMessage
  | LetterSendMessage
  | ChatSendMessage
  | DiceRollMessage
  // ROLAGEM COM FÓRMULA OU SÓ PARA O MESTRE (item 41, `protocoloDosDados.ts`).
  | DiceRolarMessage
  // SUSSURRO (item 41): a conversa de duas pontas (`protocoloDoSussurro.ts`).
  | SussurroEnviarMessage
  | NarracaoSubiuMessage
  | PinLeverMessage
  | DoorPeekMessage
  | PinReadMessage
  | CenarioLidoMessage
  | SecretCheckAnswerMessage
  | ViewResyncMessage
  | ViewRejectedMessage
  | ViewPatchesMessage
  | ViewSwitchMessage
  | TokenActionRequestMessage
  | WaitSetMessage
  | WaitClearMessage
  | AwayMessage
  | RouteShowMessage
  | TokenHideRequestMessage
  | VehicleBoardMessage
  | VehicleLeaveMessage
  // TREM: subir no vagão que ela vê e descer dele (`protocoloDoTrem.ts`).
  | TremPlayerMessage
  // FICHA DE PERSONAGEM: criar, editar e trocar imagem da própria (`protocoloDoPersonagem.ts`).
  | PersonagemPlayerMessage
  // LIVRO DE REGRAS: o pedido do livro do sistema, sob demanda (`protocoloDoLivro.ts`).
  | LivroPlayerMessage
  // MINIGAME DE DANÇA: pronto, lote de toques e placar final (`protocoloDaDanca.ts`).
  | DancaPlayerMessage
  // MESA DE ALQUIMIA: pedir, preparar, as notas e sair (`protocoloDaAlquimia.ts`).
  | AlquimiaPlayerMessage
  // CASSINO: abrir a peça, puxar, comprar, trocar de volta, pegar a pilha e sair (`protocoloDoCassino.ts`).
  | CassinoPlayerMessage
  // KENO: confirmar a cartela, tirar e "já vi o sorteio" (`protocoloDoKeno.ts`).
  | KenoPlayerMessage
  // BINGO: pedir, trocar e devolver cartelas, e o grito (`protocoloDoBingo.ts`).
  | BingoPlayerMessage
  // PACHINKO: a força de cada bola, e o pedido da foto (`protocoloDoPachinko.ts`).
  | PachinkoPlayerMessage
  // MINIGAME DE PESCA: pedir, pronto, vivo, lance e cesto (`protocoloDaPesca.ts`).
  | PescaPlayerMessage
  // BAÚ, CAIXA E BARRIL: abrir e venceu (`protocoloDoObjeto.ts`).
  | ObjetoPlayerMessage
  // PUZZLES: entrar, agir e sair (`protocoloDoPuzzle.ts`).
  | PuzzlePlayerMessage
  // DOCUMENTOS: ler (do papel no chão ou da lista) e lido (`protocoloDoDocumento.ts`).
  | DocumentoPlayerMessage
  // MINIGAME FOGO NA FLORESTA: pronto, entradas por tique, hash e placar (`protocoloDoFogo.ts`).
  | FogoPlayerMessage
  // MINIGAME BOLHA D'ÁGUA: pedir, pronto, placar e desistir (`protocoloDaBolha.ts`).
  | BolhaPlayerMessage
  // MINIGAME ALAVANCA DA PONTE: pedir, pronto, giro, pausa e desistir (`protocoloDaAlavanca.ts`).
  | AlavancaPlayerMessage
  // MINIGAME DE TIRO: pedir, pronto, vivo e resultado (`protocoloDoTiro.ts`).
  | TiroPlayerMessage
  // JOGOS DE MESA: abrir a mesa, desafiar, responder, lance por índice, desistir e assistir (`protocoloDoJogoDeMesa.ts`).
  | JogoDeMesaPlayerMessage
  | MyNotesSetMessage
  // COMPARTILHAR COM O MESTRE (B6): a medida ao vivo do jogador, só ao mestre (`protocoloDaMedida.ts`).
  | MedidaCompartilharMessage
  // BATALHA F1: "Passar a vez" e Desfazer uma linha do registro (`protocoloDaBatalha.ts`).
  | BatalhaPlayerMessage
  // BATALHA F2: agir, reagir, dano livre e armas levadas (`protocoloDaBatalha.ts`).
  | BatalhaAcaoPlayerMessage
  // Fase D do alcance: a mira aberta, leve como o laser (`protocoloDaBatalha.ts`); host antigo descarta o tipo.
  | BatalhaMiraMessage
  // BATALHA DRAGON BALL TALES: declarar, agir, responder, passar e desfazer (`protocoloDaBatalhaDBT.ts`).
  | BatalhaDBTPlayerMessage
