/** A união `HostMessage` (tudo o que o mestre manda ao jogador) e os andares que vão no snapshot (saíram do `protocol.ts`, Fase 3). */

import type { VerbetesReveladosMessage } from './verbetesRevelados'
import type { HazardKind, MapData, RegionPoint } from '../../types/map'
import type { PlayerHazard } from '../../lib/hazards'
import type { CaminhosDaBatalha } from '../../lib/batalha/caminhoAndado'
import type { PlayerAreaTrigger } from '../../lib/areaTriggers'
import type { LuzDoJogador } from '../../lib/periodo'
import type { CorpoNaTela } from '../../regras/corpoNaTela'
import type { ExploredWire } from '../../lib/exploration'
import type { TokenMoveLanding, TokenMoveRejection } from '../../lib/moveValidation'
import type { PointActionAnswer, PointActionKind, PointActionRejection } from '../../lib/pointActions'
import type { ViewPatch } from '../viewPatch'
import type { VidaNoFio } from '../protocoloDaVida'
import type { RastrosNoFio } from '../../regras/rastrosNoFio'
import type { OlharDaVisao, OwnTokenElsewhere, RoofPeek } from '../../lib/fogFilter'
import type { TerrenoAlto } from '../../lib/terrenoAlto'
import type { PersonagemHostMessage } from '../protocoloDoPersonagem'
import type { LivroHostMessage } from '../protocoloDoLivro'
import type { DancaHostMessage } from '../protocoloDaDanca'
import type { AlquimiaHostMessage } from '../protocoloDaAlquimia'
import type { CassinoHostMessage } from '../protocoloDoCassino'
import type { KenoHostMessage } from '../protocoloDoKeno'
import type { BingoHostMessage } from '../protocoloDoBingo'
import type { PachinkoHostMessage } from '../protocoloDoPachinko'
import type { PescaHostMessage } from '../protocoloDaPesca'
import type { ObjetoHostMessage } from '../protocoloDoObjeto'
import type { PuzzleHostMessage } from '../protocoloDoPuzzle'
import type { DocumentoHostMessage } from '../protocoloDoDocumento'
import type { FogoHostMessage } from '../protocoloDoFogo'
import type { BolhaHostMessage } from '../protocoloDaBolha'
import type { AlavancaHostMessage } from '../protocoloDaAlavanca'
import type { TiroHostMessage } from '../protocoloDoTiro'
import type { JogoDeMesaHostMessage } from '../protocoloDoJogoDeMesa'
import type { BatalhaHostMessage } from '../protocoloDaBatalha'
import type { BatalhaDBTHostMessage } from '../protocoloDaBatalhaDBT'
import type { BatalhaIniciadaMessage, CutsceneAquecerMessage, CutsceneTocarMessage, CutsceneVideoPararMessage, CutsceneVideoPrepararMessage, CutsceneVideoTocarMessage } from './cutsceneEBatalha'
import type { AbaloMessage, AccountHostMessage, CallReplyMessage, CallStateMessage, CenarioLerMessage, ChatHostMessage, ClueHostMessage, CoinsGiveRejection, ColecoesMessage, CondicoesCriadasMessage, DoorRequestRejection, DoorToggleRejection, HostErrorReason, ItemGiveRejection, LaserMessage, LetterHostMessage, MapShareHostMessage, MarkPlaceResultMessage, MyNotesHostMessage, NoiseMessage, NotebookMessage, NotesAwayMessage, NotesRecolherMessage, PartyUpdateMessage, PeekHostMessage, PinAnswerResultMessage, PinBuyRejection, PinLeverRejection, PinShowMessage, PinTakeRejection, PinTravelCancelReason, PinTravelRejection, RelayedLaserMessage, RoomTextMessage, RouteHostMessage, SceneAlarmEndMessage, SceneAlarmMessage, SceneNoteMessage, ScenePausedMessage, SeatClaimState, SeatOptionsMessage, SecretCheckClosedMessage, SecretCheckMessage, TokenActionHostMessage, TokenHideRejection, TokenMoveRejectionReason, WaitHostMessage } from './mensagensDoMestre'
import type { DestinationsMessage, DiceRolledMessage, ItemGivenMessage, TradeClosedMessage, TradeOfferMessage, VehicleRejection } from './mensagensDoJogador'
import type { ComFichaRecusada } from './fichaRecusada'
import type { DoorRequestAnswerMessage } from './leitoresDosRecados'
import type { SomHostMessage } from './somNaRede'
import type { CronometroHostMessage } from '../protocoloDoCronometro'
import type { CanhaoHostMessage } from '../protocoloDoCanhao'
import type { ColheitaHostMessage } from '../protocoloDaColheita'
import type { PassagemHostMessage } from '../protocoloDaPassagem'
import type { PecaDeUsoHostMessage } from '../protocoloDasPecasDeUso'
import type { LojaHostMessage } from '../protocoloDaLoja'
import type { PinosHostMessage } from '../protocoloDosPinos'
import type { VolanteHostMessage } from '../protocoloDoVolante'
import type { BalcaoConversaMessage } from '../protocoloDoBalcao'
import type { VistaDoPredioHostMessage } from '../protocoloDaVista'
import type { FundoDaViagemHostMessage } from '../protocoloDaViagem'
import type { SomPelaPortaHostMessage } from '../protocoloDoSomPelaPorta'
import type { FundoHostMessage } from '../protocoloDoFundo'
import type { MundoConsultaHostMessage, MundoHostMessage } from '../protocoloDoMundo'
import type { EcoLugarHostMessage } from '../protocoloDoEco'
import type { RaioHostMessage } from '../protocoloDoRaio'
import type { AvistamentoHostMessage } from '../protocoloDoAvistamento'
import type { TremHostMessage } from '../protocoloDoTrem'
import type { TelaPuxarMessage } from '../protocoloDaPuxada'
import type { FurtividadeHostMessage } from '../protocoloDaFurtividade'
import type { FolegoNoFio } from '../../regras/vida/folego'
import type { ImagemDoChatHostMessage } from '../protocoloDaImagemDoChat'
import type { SussurroHostMessage } from '../protocoloDoSussurro'
import type { CampanhaHostMessage } from '../campanha/protocoloDaCampanha'

/** MAPA POR ANDARES: um andar onde o jogador não está agora, como ele o lembra. */
export interface FloorMemoryWire {
  /** Rótulo da aba (1F, B1): sempre um `cleanFloorLabel`. */
  rotulo: string
  /** Recorte sem visão nenhuma (`filterFloorMemory`): planta conhecida, nenhuma ficha. */
  map: MapData
  explored: ExploredWire
  concealed: RegionPoint[][]
}

/** MAPA POR ANDARES: o andar onde o jogador está e os outros que ele conhece. */
export interface FloorsWire {
  atual: string
  outros: FloorMemoryWire[]
}

/**
 * `waiting` (ENCONTRO MARCADO): ids das fichas DESTE recorte cujo dono espera
 * alguém. Aditivo e só quando há alguma: ausente = nenhuma ficha esperando.
 */
export type HostMessage =
  // `name`: nome EFETIVO na sala, que pode não ser o que o jogador digitou. `mesa`: outra a cada vez que o mestre abre a sala
  // (`player/conexao/jogosDaMesaDeAntes.ts`). Ausente = mestre antigo.
  | { type: 'welcome'; playerId: string; resumeToken: string; name: string; mesa?: string }
  // `motivo`: o mestre está sem mapa aberto (apagou o que estava em jogo). Ausente = falta o personagem (ou mestre antigo).
  | { type: 'lobby.waiting'; motivo?: 'sem-mapa' }
  // `batalha` (MODO BATALHA, B4): a cena DELE está em batalha. Fora do `patch`. Ausente = fora da batalha.
  // `caminhos` (MODO BATALHA, B6): o caminho andado que ele pode ver (`lib/batalha/caminhoAndado.ts`). Só em batalha; fora do `patch`.
  // `partyTokens` (ITEM PEGÁVEL): das fichas que ele recebeu, as de OUTROS jogadores — o "Dar a…" não oferece NPC.
  // Viaja no `patch` só para quem avisou `grupo` no `view.patches` (`LeituraDoPatch`); aos outros, a troca vai na tela inteira.
  // `hazards` (ZONA DE PERIGO): só o que o jogador enxerga agora, e só quando há algum (`PlayerMapView.hazards`).
  // `sceneName`: o NOME PARA OS JOGADORES da cena onde ele está ("Onde estou").
  // Ausente = a cena não tem nome público (ou mapa solto, ou mestre antigo).
  // `place`/`places`: LUGARES, ids do host para as memórias dele (ver o topo).
  // `gatilhos` (GATILHO DE ÁREA): só o revelado pelo mestre, e só quando há algum (`PlayerMapView.gatilhos`).
  // `andares` (MAPA POR ANDARES): só quando a cena dele é andar de um prédio e ele já esteve em outro andar dele.
  // `luz` (DIA/TARDE/NOITE): o período da cena DELE e a tinta desse período (cor e força), nada mais
  // (`luzParaJogador`). Ausente = dia (ou mestre sem período): o snapshot fica igual ao de antes.
  // Nunca a hora: o relógio de campanha saiu (Luz L1); o `relogio` de mestre antigo é ignorado.
  // `glimpses`: cone pelo vão de prédio com teto (`PlayerMapView.glimpses`).
  // Aditivo: ausente = telhado inteiro, que é o que o mestre antigo manda.
  // `elsewhere` (MINHAS FICHAS EM OUTRAS CENAS): as fichas dele em outra cena.
  // `peek`: aditivo — só sai com uma ficha do jogador no vão de porta aberta de prédio de teto fechado.
  // `waiting` (ENCONTRO MARCADO): ver o comentário acima de `HostMessage`.
  // `porAtravessar` (PORTAS POR ATRAVESSAR): ids de portas que JÁ vão em `map.walls` com um lado ainda na névoa
  // para ele (`PlayerMapView.portasPorAtravessar`), só quando há alguma. Jogador antigo ignora; mestre antigo não manda.
  // `olhares` (QUEDA DO ALCANCE, peça D das sombras): o centro e o alcance de cada olhar das fichas DELE e quais anéis
  // de `vision` são do olho (`PlayerMapView.olhares`), só quando há algum; viaja no `patch`. Jogador antigo ignora.
  // `alto` (TERRENO ALTO, `lib/terrenoAlto.ts`): o piso de baixo visto de cima e as fichas do piso de cima, só quando
  // há algo; no `patch` vai só o que mudou (`PatchDoAlto`, `net/viewPatch.ts`). Jogador antigo ignora.
  // `ondas` (CEGUEIRA): o centro de quem um olho cego dele sente e não vê (`PlayerMapView.ondas`): só x/y, nunca
  // id nem nome; só quando há alguma; viaja no `patch`. Jogador antigo ignora.
  // `vida` (GENTE DE FUNDO, R0.2a, `net/protocoloDaVida.ts`): os figurantes à vista dele, `[n, x, y, ang, aparência]`
  // com número sorteado; só a quem avisou `vida` no `view.patches`, e só quando há alguém à vista; viaja no `patch`.
  // `rastros` (RASTROS, mecânica 1, `regras/rastrosNoFio.ts`): as marcas no chão que ele vê agora, com a idade e sem
  // ficha nem piso; só a quem avisou `rastros` no `view.patches`, e só quando há alguma à vista; viaja no `patch`.
  | { type: 'snapshot'; rev: number; map: MapData; vision: RegionPoint[][]; explored: ExploredWire; ownTokens: string[]; concealed: RegionPoint[][]; batalha?: true; caminhos?: CaminhosDaBatalha; partyTokens?: string[]; hazards?: PlayerHazard[]; sceneName?: string; place?: string; places?: string[]; gatilhos?: PlayerAreaTrigger[]; andares?: FloorsWire; luz?: LuzDoJogador; corpoNaTela?: CorpoNaTela; glimpses?: RegionPoint[][]; elsewhere?: OwnTokenElsewhere[]; peek?: RoofPeek; waiting?: string[]; porAtravessar?: string[]; olhares?: OlharDaVisao[]; ondas?: RegionPoint[]; alto?: TerrenoAlto; vida?: VidaNoFio; rastros?: RastrosNoFio }
  | { type: 'delta'; rev: number; map: MapData; vision: RegionPoint[][]; explored: ExploredWire; ownTokens: string[]; concealed: RegionPoint[][]; partyTokens?: string[]; hazards?: PlayerHazard[]; sceneName?: string; place?: string; places?: string[]; gatilhos?: PlayerAreaTrigger[]; andares?: FloorsWire; luz?: LuzDoJogador; corpoNaTela?: CorpoNaTela; glimpses?: RegionPoint[][]; elsewhere?: OwnTokenElsewhere[]; peek?: RoofPeek; waiting?: string[]; porAtravessar?: string[]; olhares?: OlharDaVisao[]; ondas?: RegionPoint[]; alto?: TerrenoAlto; vida?: VidaNoFio; rastros?: RastrosNoFio }
  // Só o que mudou desde a tela `base` desta conexão (ver o topo do arquivo).
  | ({ type: 'patch'; rev: number; base: number } & ViewPatch)
  // ZONA DE PERIGO: a ficha DESTE jogador entrou num perigo. Só o tipo — nem a sala, nem a zona.
  | { type: 'hazard.entered'; kind: HazardKind }
  // `landing`: a ficha parou em outro lugar que não o pedido, e por quê (ficha sem chão => chão mais próximo).
  // `blocos` (MODO BATALHA, B4): os blocos que o host contou neste movimento; o cliente só mostra.
  // Em batalha (x, y) é o centro da casa e pode ficar antes do pedido: a ficha parou na última
  // casa legal, sem motivo (`lib/batalha/movimentoEmBatalha.ts`). Ausente = fora da batalha.
  // `folego` (FURTIVIDADE, 23/12/2026): as casas que ela gastou e em quanto tempo voltam. Só com o fôlego ligado; página antiga ignora.
  // `rumo` (QUEM DIRIGE, 26/12/2026): para onde o veículo com corpo ficou olhando, em graus; página antiga ignora e o vê no snapshot.
  // `parou` (27/12/2026): o que segurou o veículo antes de onde ela o soltou, para a tela dizer; página antiga ignora.
  | { type: 'token.move.accepted'; reqId: string; x: number; y: number; landing?: TokenMoveLanding; blocos?: number; folego?: FolegoNoFio; rumo?: number; parou?: TokenMoveRejection }
  // MODO BATALHA (B4): o mestre ligou a batalha na cena; vai aos jogadores da cena e à tela da
  // mesa que a mostra, uma vez. `transicao`: id da animação de abertura escolhida; `texto`: o
  // nome que aparece nela (ex.: "Royals"). Os dois opcionais: ausente = sem animação ou sem texto.
  | BatalhaIniciadaMessage
  // LARGADA COMBINADA: a ordem de tocar a abertura do `preparo` (ver `CutsceneTocarMessage`). Jogador antigo ignora.
  | CutsceneTocarMessage
  // AQUECER PELA INTENÇÃO: baixar e pré-compilar a abertura que o mestre escolheu (ver `CutsceneAquecerMessage`). Jogador antigo ignora.
  | CutsceneAquecerMessage
  // CUTSCENE EM VÍDEO: baixar, tocar junto e parar o vídeo do mestre (ver `CutsceneVideoPrepararMessage`). Jogador antigo ignora.
  | CutsceneVideoPrepararMessage
  | CutsceneVideoTocarMessage
  | CutsceneVideoPararMessage
  | { type: 'token.move.rejected'; reqId: string; reason: TokenMoveRejectionReason; folego?: FolegoNoFio }
  // VEÍCULO: o "Subir"/"Descer" não valeu, e por quê (`VehicleRejection`). Aceito não tem resposta: vem no snapshot.
  | { type: 'vehicle.rejected'; reason: VehicleRejection }
  // `unheard`: só no eco de quem sinalizou (sai tracejado). Quer dizer "nenhum colega que você vê AGORA
  // está vendo este ponto" (ou o ponto está fora da sua visão atual, ou numa zona oculta/teto seu).
  // NÃO quer dizer "ninguém recebeu": colega fora de vista que já explorou o ponto recebe e o eco
  // sai tracejado; dentro de sala secreta ninguém recebe e o eco sai cheio. Não troque por
  // "ninguém recebeu" (`toOthers.length === 0`): vaza sala secreta, planta e presença (`echoHeard`).
  | { type: 'signal'; x: number; y: number; from: string; color: string; unheard?: true }
  | DestinationsMessage
  // `key` (CHAVE ABRE PORTA): só no `locked`, só para quem encosta na porta
  // com o item que a abre — o nome do item, que ele já carrega. Aditivo:
  // jogador antigo ignora e lê "Trancada".
  | { type: 'door.toggle.rejected'; wallId: string; reason: DoorToggleRejection; key?: string }
  | { type: 'door.request.rejected'; wallId: string; reason: DoorRequestRejection }
  // `reply` (caça J3): a "Resposta só para <jogador>" do mestre, só a quem pediu. Aditivo: jogador antigo ignora.
  | DoorRequestAnswerMessage
  // ESCONDER-SE: só a quem pediu. Aceito não tem mensagem: a ficha chega com `secret` no snapshot dele.
  | { type: 'token.hide.rejected'; reason: TokenHideRejection }
  | { type: 'pin.travel.rejected'; reason: PinTravelRejection }
  // ITEM PEGÁVEL. `nome` só no `taken`: o jogador lê o que agora carrega.
  // `fichaRecusada` (`fichaRecusada.ts`), aqui e nas três de baixo: o Lobby não aceitou a ficha, e nada mudou.
  | ({ type: 'pin.take.rejected'; reason: PinTakeRejection } & ComFichaRecusada)
  // `imagem` (21/11/2026): a referência de mídia do item pego, para a miniatura
  // do aviso; só no `taken`, quando o item já é dele (a estrelinha não a manda antes).
  | { type: 'pin.take.answer'; answer: 'taken'; nome: string; imagem?: string }
  | { type: 'pin.take.answer'; answer: 'denied' }
  // LOJA COM PREÇOS, só a quem pediu. `nome` só no `sold`: o que agora está na mochila dele.
  | ({ type: 'pin.buy.rejected'; reason: PinBuyRejection } & ComFichaRecusada)
  | { type: 'pin.buy.answer'; answer: 'sold'; nome: string }
  | { type: 'pin.buy.answer'; answer: 'denied' }
  // O BALCÃO DA LOJA (27/12/2026): o que o lojista disse, só a quem falou com ele.
  | BalcaoConversaMessage
  | ({ type: 'item.give.rejected'; reason: ItemGiveRejection } & ComFichaRecusada)
  // Fase 8: a resposta ao `item.usar`, só a quem pediu; `motivo` só na recusa.
  | { type: 'item.usar.result'; reqId: string; ok: boolean; motivo?: string }
  // DAR ITEM (decisão 8): o aviso de quem deu e de quem recebeu. Aditivo.
  | ItemGivenMessage
  // MOEDAS E TROCA, só a quem pagou ou a quem a oferta foi feita.
  | ({ type: 'coins.give.rejected'; reason: CoinsGiveRejection } & ComFichaRecusada)
  | TradeOfferMessage
  | TradeClosedMessage
  // ALAVANCA. `pulled` não diz qual porta nem se abriu ou fechou: a porta
  // ligada pode estar fora da vista, e o jogador só vê o que o recorte mostra.
  // ECO DO MECANISMO: `frase` é a do mestre, só a quem puxou. Aditivo: jogador antigo lê o de sempre.
  | { type: 'pin.lever.answer'; answer: 'pulled'; frase?: string }
  // AUTOMAÇÃO (fatia e, 19/12/2026): `frase` só na emperrada com a frase ligada pelo mestre, só a quem tocou.
  // Aditivo: jogador antigo ignora o campo e lê o "A alavanca não se move" de sempre.
  | { type: 'pin.lever.rejected'; reason: PinLeverRejection; frase?: string }
  // `text`: o motivo curto do "Não, porque…" (até `TRAVEL_DENY_TEXT_MAX_LENGTH`).
  // Aditivo: jogador antigo ignora o campo e lê o "não deixou" de sempre.
  | { type: 'pin.travel.denied'; text?: string }
  | { type: 'pin.travel.cancelled'; reason: PinTravelCancelReason }
  | PinAnswerResultMessage
  | MarkPlaceResultMessage
  // A passagem livre caiu em pedido ao mestre (barrada do outro lado): o
  // jogador troca "Passando…" por "Aguardando o mestre…". Não diz por quê nem
  // quem barrou. Aditivo: jogador antigo ignora e continua lendo "Passando…".
  | { type: 'pin.travel.pending' }
  // `by: 'master'`: o mestre levou o jogador sem pedido ("Mandar para…" do
  // painel Grupo). Aditivo: jogador antigo ignora o campo e lê "Você chegou".
  // `by: 'gather'`: também sem pedido, mas pelo "Reunir o grupo aqui" de um
  // pino — o aviso diz que o GRUPO foi reunido, e continua sem dizer onde.
  // `chegada` (TEXTO DE CHEGADA DA CENA): o texto que o mestre escreveu na cena
  // de destino, só quando há. Vai SÓ a quem chega, uma vez — o snapshot nunca
  // o leva (`lib/fogFilter.ts`). Aditivo: jogador antigo ignora o campo.
  // `tokenId`: só no ATALHO NA MESMA CENA, a ficha DELE que atravessou — o
  // mapa não muda, e a tela precisa saber qual ficha centrar. Aditivo.
  // `by: 'veiculo'`: VEÍCULO — a ficha dele foi a bordo do veículo que OUTRO
  // jogador dirigiu pelo pino; não diz quem dirigiu nem qual veículo. Jogador
  // antigo não conhece o valor e lê "Você chegou".
  | { type: 'scene.changed'; by?: 'master' | 'gather' | 'veiculo'; chegada?: string; tokenId?: string }
  | LaserMessage
  | RelayedLaserMessage
  | SceneNoteMessage
  | NotesRecolherMessage
  | AbaloMessage
  | RoomTextMessage
  | NotebookMessage
  | NotesAwayMessage
  | ClueHostMessage
  | SceneAlarmMessage
  | SceneAlarmEndMessage
  | ScenePausedMessage
  | PartyUpdateMessage
  | CallStateMessage
  | CallReplyMessage
  // Resposta do mestre à AÇÃO NO PONTO, só para quem pediu. Leva só a ação e
  // a resposta: nem o ponto, nem a sala, nem a cena que o mestre leu.
  | { type: 'point.action.answer'; action: PointActionKind; answer: PointActionAnswer }
  | { type: 'point.action.rejected'; reason: PointActionRejection }
  | LetterHostMessage
  | ChatHostMessage
  | DiceRolledMessage
  | SeatOptionsMessage
  // Só a quem pediu a ficha; a aceitação chega como o mapa, com a ficha dele.
  | { type: 'seat.claim.state'; state: SeatClaimState }
  | NoiseMessage
  | SecretCheckMessage
  | SecretCheckClosedMessage
  | ColecoesMessage
  | CondicoesCriadasMessage
  | MapShareHostMessage
  | TokenActionHostMessage
  | MyNotesHostMessage
  | WaitHostMessage
  // VOLTO JÁ: o estado que o host guarda. `travelPending`: o pedido dele ainda espera o mestre.
  | { type: 'away'; away: boolean; travelPending?: true }
  | RouteHostMessage
  | PinShowMessage
  | CenarioLerMessage
  | VerbetesReveladosMessage
  | PeekHostMessage
  // FICHA DE PERSONAGEM: o sistema, os personagens DESTE jogador e a resposta aos pedidos dele.
  | PersonagemHostMessage
  // LIVRO DE REGRAS: as partes do livro pedido, ou a recusa.
  | LivroHostMessage
  // MINIGAME DE DANÇA: convite, estado, começar, pausa, colegas e desfecho (`protocoloDaDanca.ts`).
  | DancaHostMessage
  // MESA DE ALQUIMIA: a bancada, o número do preparo, o frasco e a recusa (`protocoloDaAlquimia.ts`).
  | AlquimiaHostMessage
  // CASSINO: a peça aberta, a puxada já paga, a conta dela, a recusa e a festa no mapa (`protocoloDoCassino.ts`).
  | CassinoHostMessage
  // KENO: a rodada aberta, com as contagens e a cartela dela, e o sorteio (`protocoloDoKeno.ts`).
  | KenoHostMessage
  // BINGO: a foto da rodada como ela a pode ver (`protocoloDoBingo.ts`).
  | BingoHostMessage
  // PACHINKO: a semente de cada trecho, a foto da mesa e a conta gravada (`protocoloDoPachinko.ts`).
  | PachinkoHostMessage
  // MINIGAME DE PESCA: convite, estado, pausa e encerramento (`protocoloDaPesca.ts`).
  | PescaHostMessage
  // BAÚ, CAIXA E BARRIL: o jogo, o desfecho e a recusa (`protocoloDoObjeto.ts`).
  | ObjetoHostMessage
  // PUZZLES: a vista, a recusa, o castigo, o desfecho e o fechado (`protocoloDoPuzzle.ts`).
  | PuzzleHostMessage
  // DOCUMENTOS: o documento como ele lê, e a recusa (`protocoloDoDocumento.ts`).
  | DocumentoHostMessage
  // MINIGAME FOGO NA FLORESTA: convite, começar, entradas dos colegas, sair, pausa e desfecho (`protocoloDoFogo.ts`).
  | FogoHostMessage
  // MINIGAME BOLHA D'ÁGUA: convite, estado, começar, pausa, desfecho e recusa (`protocoloDaBolha.ts`).
  | BolhaHostMessage
  // MINIGAME ALAVANCA DA PONTE: convite, estado, começar, a ponte ao vivo, fim e recusa (`protocoloDaAlavanca.ts`).
  | AlavancaHostMessage
  // MINIGAME DE TIRO: convite, estado, início, pausa, encerramento e recusa (`protocoloDoTiro.ts`).
  | TiroHostMessage
  // JOGOS DE MESA: o que a mesa oferece, recusa, convite, estado por lugar e fim (`protocoloDoJogoDeMesa.ts`).
  | JogoDeMesaHostMessage
  // BATALHA F1: o recorte da ordem dos turnos, os aliados e a resposta aos pedidos (`protocoloDaBatalha.ts`).
  | BatalhaHostMessage
  // BATALHA DRAGON BALL TALES: o recorte, a resposta aos pedidos e os efeitos (`protocoloDaBatalhaDBT.ts`).
  | BatalhaDBTHostMessage
  // SONS AO VIVO: tocar, parar, parar tudo, volume e pré-carga (`parseSomHostMessage`).
  | SomHostMessage
  // CRONÔMETRO: a lista do que o jogador vê, sem as ações ao zerar (`protocoloDoCronometro.ts`).
  | CronometroHostMessage
  // CANHÃO QUE ATIRA: o tiro cortado pela luz dela (`protocoloDoCanhao.ts`).
  | CanhaoHostMessage
  // O QUE SE COLHE AQUI: a lista do objeto, só a quem encostou e pediu (`protocoloDaColheita.ts`).
  | ColheitaHostMessage
  // A GRADE, A JAULA E O PORTÃO: por que a peça não se moveu, só a quem tentou (`protocoloDaPassagem.ts`).
  | PassagemHostMessage
  // O QUADRO DE INVESTIGAÇÃO, O EXTINTOR E O PÓRTICO COM METAL: a vista montada para quem olha, a resposta e o apito (`protocoloDasPecasDeUso.ts`).
  | PecaDeUsoHostMessage
  // O VOLANTE: quem dirige e o que ela pode fazer, só a quem está no veículo (`protocoloDoVolante.ts`).
  | VolanteHostMessage
  // A LOJA: a vitrine, a mesa dela, o carimbo e o não, só a quem está na loja (`protocoloDaLoja.ts`).
  | LojaHostMessage
  // OS PINOS NOVOS: o que acontece na tela de quem tocou, achou ou recebeu a cena (`protocoloDosPinos.ts`).
  | PinosHostMessage
  // SOM PELA PORTA: o que as fichas dela ouvem do som das salas, abafado pela porta fechada (`protocoloDoSomPelaPorta.ts`).
  | SomPelaPortaHostMessage
  // A VISTA DO JOGADOR: retrato do prédio, fundo da cena e olhar para baixo, já cortados por jogadora (`protocoloDaVista.ts`).
  | VistaDoPredioHostMessage
  // A VIAGEM: o que ela sente dentro do veículo que anda (`protocoloDaViagem.ts`).
  | FundoDaViagemHostMessage
  // A IMAGEM DE FUNDO: os pedaços do mapa importado que ela já conhece (`protocoloDoFundo.ts`).
  | FundoHostMessage
  // O MAPA DO MUNDO: a folha cortada no que o grupo conhece (`protocoloDoMundo.ts`).
  | MundoHostMessage
  | MundoConsultaHostMessage
  // ECO DO MECANISMO: onde algo pesado se moveu, só a quem o tem na luz (`protocoloDoEco.ts`).
  | EcoLugarHostMessage
  // RAIO DA ATMOSFERA: onde ele cai, só a quem vê o lugar (`protocoloDoRaio.ts`).
  | RaioHostMessage
  // AVISTAMENTO: quais das fichas que vão sair da tela não viram o contorno "há 2 s" (`protocoloDoAvistamento.ts`).
  | AvistamentoHostMessage
  // TREM: os vagões que ela vê, o apito e a recusa de subir ou descer (`protocoloDoTrem.ts`).
  | TremHostMessage
  // PUXAR A TELA: o ponto, e quantas casas mostrar (`protocoloDaPuxada.ts`).
  | TelaPuxarMessage
  // FURTIVIDADE: a pedra dela foi, ou por que não foi; só a quem jogou (`protocoloDaFurtividade.ts`).
  | FurtividadeHostMessage
  // SUSSURRO: só às duas pontas (`protocoloDoSussurro.ts`).
  | SussurroHostMessage
  // IMAGEM DO CHAT: a conversa do envio, só com quem manda (`protocoloDaImagemDoChat.ts`).
  | ImagemDoChatHostMessage
  // A CAMPANHA: a página de PDF, as cartas e a data, já recortadas para ela (`campanha/protocoloDaCampanha.ts`).
  | CampanhaHostMessage
  | { type: 'kicked' }
  | { type: 'room.closed' }
  // A mesma pessoa entrou por outra aba (ou aparelho) com o resume desta
  // conexão: esta aba para, sem voltar sozinha e sem apagar o resume, que é o
  // da aba nova também. Sem nada dentro: nem quem, nem de onde.
  | { type: 'session.replaced' }
  | { type: 'error'; reason: HostErrorReason }
  // CONTAS DOS JOGADORES: o segredo do aparelho, ou a recusa da entrada com conta.
  | AccountHostMessage
  // Resposta ao `ping` de quem está na sala: só "estou aqui", sem nada dentro.
  // É o que deixa o jogador notar a conexão morta que nunca fecha.
  // `n` (22/12/2026): o número do ping que ele responde, para a página medir a ida e volta. Ausente = ping sem número.
  | { type: 'pong'; n?: number }
