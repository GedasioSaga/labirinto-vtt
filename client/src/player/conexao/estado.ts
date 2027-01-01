/** O estado imutável da tela do jogador (`PlayerState`). Saiu do `playerConnection.ts`, que o reexporta. */
import type { CronometroNoFio } from '../../net/protocoloDoCronometro'
import type { AcontecimentoDoPino } from '../../net/protocoloDosPinos'
import type { SomPelaPortaNoFio } from '../../net/protocoloDoSomPelaPorta'
import type { CanhaoDaPagina } from './canhaoNaConexao'
import type { ColheitaDaPagina } from './colheitaNaConexao'
import type { AvisoDaPassagem } from './passagemNaConexao'
import type { PecasDeUsoDaPagina } from './pecasDeUsoNaConexao'
import type { AvisoDaLoja, LeilaoDaPagina, LojaDaPagina } from './lojaNaConexao'
import type { VolanteDaPagina } from './volanteNaConexao'
import type { ApitoNaPagina, AvisoDoTremNaPagina, TrensNaPagina } from './tremNaConexao'
import type { ConversaNoBalcao } from './balcao'
import type { VistaDoPredioHostMessage } from '../../net/protocoloDaVista'
import type { ViagemDaCena } from '../../regras/veiculo/viagem'
import type { HazardKind, MapData, PinCard, RegionPoint } from '../../types/map'
import type { TransicaoEscolhida } from '../../transicoes/catalogo'
import type { PlayerHazard } from '../../lib/hazards'
import type { PlayerAreaTrigger } from '../../lib/areaTriggers'
import type { Exploration } from '../../lib/exploration'
import type { LuzDoJogador } from '../../lib/periodo'
import type { CorpoNaTela } from '../../regras/corpoNaTela'
import type { TokenDoPersonagem } from '../../net/protocoloDoPersonagem'
import type { ResumoDoLivro } from '../../lib/livroDeRegras'
import type { Personagem } from '../../lib/personagem'
import type { SistemaDeRpg } from '../../lib/sistemaDeRpg'
import type { CaminhosDaBatalha } from '../../lib/batalha/caminhoAndado'
import type { DestinationMark, SignalMark } from '../../lib/signals'
import type { LaserTrail, RemoteLaser } from '../../lib/laser'
import type { ClueEntry, NoteEntry, OwnTokenElsewhere, PartyMember, SeatOption } from '../../net/protocol'
import type { DiceRollEntry } from '../../lib/dice'
import type { ColecaoProgresso } from '../../lib/colecao'
import type { ObjetosLembrados } from '../objetosLembrados'
import type { FiguranteNoFio, OlharDaVisao, RoofPeek } from '../../lib/fogFilter'
import type { RastrosRecebidos } from '../../regras/rastrosNoFio'
import type { AvisosDaVidaNaTela } from '../../net/protocoloDaVida'
import type { RespostaDaPedra } from './pedidosDaFurtividade'
import type { GastoDeFolego } from '../../regras/vida/folego'
import type { TerrenoAlto } from '../../lib/terrenoAlto'
import type { PointNotice } from '../../lib/pointActions'
import type { VisitedPlace } from '../playerPlaces'
import type { NoiseDirection } from '../../lib/noise'
import type { EcoNaTela } from '../../lib/eco/desenhoDoEco'
import type { TokenAction } from '../../lib/tokenActions'
import type { PersonalNote } from '../../lib/minhasNotas'
import type { TokenActionNotice } from '../tokenCard'
import type { FimDaEspera } from '../../lib/encontroMarcado'
import type { DancaDoJogador } from '../estadoDaDanca'
import type { FogoMotivoDaRecusa } from '../../net/protocoloDoFogo'
import type { FogoDoJogador } from '../estadoDoFogo'
import type { BolhaMotivoDaRecusa } from '../../net/protocoloDaBolha'
import type { AlavancaMotivoDaRecusa } from '../../net/protocoloDaAlavanca'
import type { AlavancaDoJogador } from '../estadoDaAlavanca'
import type { BolhaDoJogador } from '../estadoDaBolha'
import type { ObjetoMotivoDaRecusa } from '../../net/protocoloDoObjeto'
import type { PuzzleMotivoDaRecusa } from '../../net/protocoloDoPuzzle'
import type { RespostaDaFechaduraNoJogador } from '../fechadura/respostaDaFechadura'
import type { DocumentoMotivoDaRecusa } from '../../net/protocoloDoDocumento'
import type { AlquimiaMotivoDaRecusa } from '../../net/protocoloDaAlquimia'
import type { AlquimiaDoJogador } from '../estadoDaAlquimia'
import type { CassinoDoJogador, FestaNoMapa } from '../estadoDoCassino'
import type { PescaMotivoDaRecusa } from '../../net/protocoloDaPesca'
import type { MotivoDaRecusaDeMesa } from '../../net/protocoloDoJogoDeMesa'
import type { JogoDeMesaDoJogador } from '../estadoDoJogoDeMesa'
import type { PescaDoJogador } from '../estadoDaPesca'
import type { TiroMotivoDaRecusa } from '../../net/protocoloDoTiro'
import type { TiroDoJogador } from '../estadoDoTiro'
import type { MiraNaMesaNoFio } from '../../net/protocoloDaBatalha'
import type { EfeitoParaJogador, EstadoParaJogador } from '../../lib/batalha/vistaDoJogador'
import type { VistaDBT } from '../../lib/dbt/batalha/vista'
import type { EfeitoDBT } from '../../lib/dbt/batalha/tipos'
import type {
  ReconnectInfo,
  DoorNotice,
  DoorRequestPhase,
  DoorReplyNotice,
  HideNotice,
  TravelNotice,
  LockAnswerPhase,
  MarkPlace,
  PeekState,
  CluePeers,
  OwnWait,
  SharedRoute,
  OpenNote,
} from './avisos'
import type { SussurroNoFio } from '../../net/protocoloDoSussurro'
import type { CampanhaDaJogadora } from './despachoDaCampanha'
import type { SussurroEnvio, TelaPuxada } from './despachoDaMesaAoVivo'
import type { NarracaoNaFila } from '../narracao/filaDaNarracao'
import type { ImagemMostrada } from './imagemMostrada'
import type { ImagensDoChatNoEstado } from './envioDeImagem'
import type { FundoRecebido } from './despachoDoFundo'
import type { MundoRecebido, MundosParaConsultar } from './despachoDoMundo'
import type { VerbeteNaTela } from '../../net/protocolo/verbetesRevelados'
import type { CadernoNaTela } from '../../regras/alquimia/bancadaLivre'
import type { LetterPeers, LetterSend, ChatLog, ChatUnread, ChatSend, ClueShow, MapShare } from './chatECorreio'
import type { ItemNotice, TradeOfferState, CompraNotice, CallNotice, LeverPhase, SeatClaimNotice } from './itensETrocas'
import type {
  PlayerStatus,
  PlayerFloors,
  EnvioDePersonagem,
  AjustePendente,
  LivroDoJogador,
  CutsceneVideoNoJogador,
  DocumentoAberto,
  PuzzleDoJogador,
  ObjetoDoJogador,
} from './partesDoEstado'
import type { MoveNoticeReason, SecretCheckNoticeKind } from './prazos'

export interface PlayerState {
  status: PlayerStatus
  /** Na espera: o mestre está sem mapa aberto. Ausente = falta o personagem. */
  semMapa?: true
  map?: MapData
  /**
   * OBJETOS LEMBRADOS (J5): a pegada dos objetos que barram e que o recorte
   * desta cena já trouxe, só para PLANEJAR caminho (`mapaParaPlanejar`), nunca
   * para desenhar. Ausente = nada lembrado (sem cena, ou recém-conectado).
   */
  objetosLembrados?: ObjetosLembrados
  vision?: RegionPoint[][]
  /** O que o jogador já viu neste mapa (autoridade do mestre). */
  explored?: Exploration
  /** Ids dos tokens do próprio jogador presentes no mapa recebido. */
  ownTokens?: string[]
  /** Ids dos tokens de COLEGAS (outros jogadores) no mapa recebido: o "Dar a…" só oferece estes. */
  partyTokens?: string[]
  /**
   * GENTE DE FUNDO (`snapshot.vida`, R0.2a): os figurantes à vista dele, `[n, x, y, ang, aparência]`, com x e y em
   * 1/16 de casa (`POSICAO_POR_CASA`) e o ângulo em 1/64 de volta. Ainda não é desenhada (o boneco é o R0.3).
   * Ausente = ninguém à vista (ou mestre antigo).
   */
  gente?: FiguranteNoFio[]
  /** RASTROS (`snapshot.rastros`/`patch.rastros`): as marcas no chão que ela vê, e quando chegaram. Ausente = nenhuma. */
  rastros?: RastrosRecebidos
  /** AVISTAMENTO (`ficha.semMarca`): as fichas que saíram da tela sem virar o contorno "há 2 s". Ausente = nenhuma. */
  semMarca?: readonly string[]
  /**
   * R0.3: os cones dos guardas, as marcas "?"/"!" e as ondas do barulho que ele vê (`vida.cones`, `marcas`, `ondas`),
   * já cortados pelo mestre. Ausente = nenhum.
   */
  avisosDaVida?: AvisosDaVidaNaTela
  /** A última resposta do mestre à pedra dela (`pedidosDaFurtividade.ts`): o voo, a espera e o recado. Ausente = nenhuma. */
  pedra?: RespostaDaPedra
  /** O FÔLEGO gasto por ficha dela, com a hora em que cada pedaço volta, no `performance.now()` da página (`folegoDaFicha.ts`). Ausente = nada gasto. */
  folego?: Readonly<Record<string, readonly GastoDeFolego[]>>
  /** A ficha dela que está na mão ou andou por último: é a do mostrador do fôlego. Ausente = a primeira. */
  fichaDoFolego?: string
  /**
   * MINHAS FICHAS EM OUTRAS CENAS: as fichas dele fora da cena na tela, com
   * nome e Sala ('' = sem nome que ele possa ler). Nunca a cena. Cada
   * snapshot substitui a lista; sem o campo, ela fica vazia.
   */
  elsewhere?: OwnTokenElsewhere[]
  /** Polígonos das zonas ocultas ativas: o jogador pinta preto por cima. */
  concealed?: RegionPoint[][]
  /** ZONA DE PERIGO: tipo e polígono de cada sala tomada que o jogador enxerga agora. */
  hazards?: PlayerHazard[]
  /** ZONA DE PERIGO: a ficha dele acabou de entrar num perigo. Some sozinho; `id` novo repete o aviso. */
  hazardNotice?: { id: number; kind: HazardKind }
  /** GATILHO DE ÁREA: tipo e polígono de cada armadilha/alarme que o mestre revelou. */
  gatilhos?: PlayerAreaTrigger[]
  /** MAPA POR ANDARES: o andar dele e os outros que ele já conhece. Ausente = sem abas. */
  andares?: PlayerFloors
  /** DIA/TARDE/NOITE: o período da cena dele e a tinta desse período. Ausente = dia (ou mestre sem período). */
  luz?: LuzDoJogador
  /** O CORPO NA TELA: os efeitos que o mestre ligou (só a configuração). Ausente = nenhum; o efeito sai da ficha dela (`efeitosDaJogadora`). */
  corpoNaTela?: CorpoNaTela
  /**
   * PORTAS POR ATRAVESSAR: ids das portas do mapa recebido cujo outro lado ainda
   * está na névoa para ele (a tela desenha um ponto claro nelas). Só id de porta
   * de `map.walls`: o que não for porta do mapa recebido é descartado.
   */
  porAtravessar?: string[]
  /**
   * QUEDA DO ALCANCE (peça D das sombras): o centro e o alcance de cada olhar
   * das fichas dele e quais anéis de `vision` são do olho. Ausente = sem a
   * queda (host antigo, nenhuma ficha com olho, pacote torto).
   */
  olhares?: OlharDaVisao[]
  /**
   * CEGUEIRA (`snapshot.ondas`): o centro de quem um olho cego dele sente e não
   * vê — só x/y. Ausente = nenhuma onda (host antigo, ninguém cego, pacote torto).
   */
  ondas?: RegionPoint[]
  /**
   * TERRENO ALTO (`snapshot.alto`, `lib/terrenoAlto.ts`): o piso de baixo visto
   * de cima (borrado pela altura do piso dele) e as fichas do piso de cima que
   * ele vê daqui. Cada snapshot substitui, e o patch muda só o que mudou
   * (`PatchDoAlto`); ausente = nada de outro piso.
   */
  alto?: TerrenoAlto
  /** MODO BATALHA (B4): a cena dele está em batalha. Cada snapshot substitui; sem o campo, fora da batalha. */
  batalha?: true
  /**
   * MODO BATALHA (B6): o caminho andado que o host deixou ele ver — o das
   * fichas dele inteiro, com a conta, e o dos colegas só nas casas à vista.
   * Cada snapshot substitui; sem o campo, nenhum caminho.
   */
  caminhos?: CaminhosDaBatalha
  /** MODO BATALHA (decisão 3): o mestre zerou os caminhos desta batalha. `id` novo a cada vez; some sozinho. */
  caminhosZerados?: { id: number }
  /**
   * MODO BATALHA: o mestre acabou de ligar a batalha nesta cena, com a
   * abertura escolhida (`transicao`, `texto`; os dois opcionais). `id` novo a
   * cada aviso. Quem toca a animação é a B5; aqui só fica o pedido.
   * LARGADA COMBINADA: `preparo` é o número que o mestre deu a esta abertura
   * (ausente = mestre antigo, toca ao ficar pronta), `largouEm` o instante
   * (`performance.now()`) em que a ordem de tocar chegou aqui, e `batidaMs`
   * de quanto em quanto a tela que ainda carrega avisa o mestre (ausente =
   * mestre que não ouve a batida).
   */
  batalhaIniciada?: { id: number; transicao?: string; texto?: string; preparo?: number; largouEm?: number; batidaMs?: number }
  /** CUTSCENE EM VÍDEO: o vídeo que o mestre disparou, baixando ou tocando nesta tela (ver `CutsceneVideoNoJogador`). */
  cutsceneVideo?: CutsceneVideoNoJogador
  /**
   * BATALHA F1: a ordem dos turnos como o host deixa ele ver (`batalha.estado`,
   * `vistaParaJogador`): cartas, vez, rodada, o registro dele e as regras do
   * campo. Ausente = a cena dele não está em batalha (ou ainda não chegou).
   */
  batalhaEstado?: EstadoParaJogador
  /**
   * BATALHA F1: os personagens dos aliados da equipe que estão na ordem
   * (`batalha.aliados`), para o perfil e a vida da carta. Nunca NPC nem
   * jogador de outra equipe — o host recorta. Ausente = fora da batalha.
   */
  aliados?: Personagem[]
  /**
   * BATALHA F2: as animações novas da cena dele (`batalha.efeitos`: corte do
   * golpe, d20 da reação, número do dano), só com fichas que a tela dele tem.
   * Fila com `seq` crescente, as `EFEITOS_POR_MENSAGEM` mais novas; quem toca
   * guarda o último `seq` tocado. Zera com a faixa (cena nova, fim da batalha,
   * queda): numa batalha nova o `seq` pode recomeçar. Ausente = nenhum.
   */
  batalhaEfeitos?: EfeitoParaJogador[]
  /**
   * Conserto das fichas F1 (bug 1): a última recusa de um pedido da batalha
   * One Piece ("A mesa não aceitou: a vez já passou"), ou o pedido que ficou
   * sem resposta no prazo. `id` sobe a cada aviso (o mesmo texto de novo
   * também aparece). Ausente = nenhum aviso.
   */
  recusaDaBatalha?: { id: number; texto: string }
  /**
   * BATALHA DRAGON BALL TALES: o recorte da batalha DBT da cena dele
   * (`batalhaDBT.estado`, `vistaParaJogadorDBT`): ordem, os combatentes dele
   * com as ações da vez, as pendências que ele responde, a janela de reação e
   * o registro público. Ausente = a cena dele não está numa batalha DBT.
   */
  batalhaDBTEstado?: VistaDBT
  /**
   * BATALHA DBT: os personagens dos aliados da equipe que estão na ordem
   * (`batalhaDBT.aliados`), para o perfil só leitura da carta. Nunca NPC nem
   * jogador de outra equipe — o host recorta. Ausente = fora da batalha DBT.
   */
  batalhaDBTAliados?: Personagem[]
  /** BATALHA DBT: as animações novas (`batalhaDBT.efeitos`), `seq` crescente, as mais novas. Zera com o recorte. */
  batalhaDBTEfeitos?: EfeitoDBT[]
  /** BATALHA DBT: o último pedido recusado pelo host (`id` sobe a cada recusa, para a tela avisar uma vez). */
  batalhaDBTRecusa?: { id: number; motivo: string | null }
  /** Cone pelo vão de prédio com teto: a tela abre o telhado só nestes retângulos. */
  glimpses?: RegionPoint[][]
  /**
   * VER PELA PORTA ABERTA: prédios de teto fechado que uma ficha dele espia do
   * vão da porta, e a visão de quem espia (o recorte do telhado). Cada
   * snapshot substitui; sem o campo, não há espiada.
   */
  peek?: RoofPeek
  /** Sinais recebidos ainda vivos (somem sozinhos depois de `SIGNAL_TTL_MS`). */
  signals?: SignalMark[]
  /**
   * Marcas "vamos para cá" que o host deixou este jogador ver (a própria vem
   * com `mine`). Sem prazo: cada `destinations` do host troca a lista inteira.
   */
  destinations?: DestinationMark[]
  /** Rastro do laser do mestre; some sozinho `LASER_TRAIL_MS` depois da última mensagem com o laser desligado. */
  laser?: LaserTrail
  /** Lasers dos OUTROS jogadores da mesma cena, um por jogador, na cor da ficha dele. */
  playerLasers?: RemoteLaser[]
  /**
   * Fase D do alcance: as miras abertas dos outros na mesa (só a forma, a cor e o lado), uma por ficha,
   * só das fichas que esta tela tem. Ausente = nenhuma. Sai junto com a faixa da batalha.
   */
  mirasDaMesa?: readonly MiraNaMesaNoFio[]
  /**
   * Recusa do mestre ao movimento (parede, fora do chão, ficha alheia, lugar
   * ocupado); a ficha já voltou sozinha. Some sozinha; `id` novo repete o aviso.
   * Mesmo contador de `id` da porta.
   * Também cobre o pouso em outro lugar quando o mestre ACEITOU o arrasto
   * (ficha sem chão => chão mais próximo, `TokenMoveLanding`).
   *
   * VEÍCULO: a recusa do "Subir" (`VehicleNotice`) sai no mesmo lugar.
   */
  moveNotice?: { id: number; reason: MoveNoticeReason; /** A frase pronta, quando ela diz qual peça barra. */ texto?: string }
  /**
   * MODO BATALHA (B6): o host parou a ficha antes do que a prévia dele
   * contava — uma parede que ele não via barrou o caminho. O texto traz o
   * número real ("andou 2 blocos, não 5"): vale o host, nunca em silêncio.
   */
  esbarrou?: { id: number; texto: string }
  /**
   * CLICAR PARA ANDAR: a caminhada em curso (clique no chão ou "Andar até
   * aqui") e o ponto onde ela termina — a marca no destino. Some ao chegar, ao
   * parar (recusa, arrasto, novo clique, ficha congelada) e na troca de cena.
   */
  caminhada?: { tokenId: string; destino: { x: number; y: number } }
  /**
   * Recusa do mestre ao pedido de porta (trancada, longe, não visível). `id`
   * novo repete o aviso. Longe e não visível somem sozinhos; "Trancada" fica
   * até o jogador pedir ao mestre (ou usar a chave que tem) ou fechar, e guarda
   * `wallId` para o pedido saber de que porta é.
   */
  doorNotice?: DoorNotice
  /** O pedido da porta trancada: enviado, a resposta do mestre ou a recusa do host. Some sozinho. */
  doorRequest?: { id: number; phase: DoorRequestPhase }
  /**
   * PORTA TRANCADA (caça J3): a resposta do mestre que veio com texto ("Resposta
   * só para <jogador>"). Vira cartão no lugar da linha curta e fica até o
   * jogador fechar (`dismissDoorReply`), como a resposta escrita da ação de ficha.
   */
  doorReply?: DoorReplyNotice
  /**
   * ESCONDER-SE: `waiting` até o mestre decidir; a recusa some sozinha.
   * Aceito não tem aviso: a própria ficha chega com `secret` e a espera acaba.
   */
  hide?: HideNotice
  /** Pedido de passagem: esperando o mestre, ou a resposta dele. */
  travel?: TravelNotice
  /**
   * TRANSIÇÃO ESPECIAL a tocar agora: o jogador atravessou um pino (ou subiu
   * uma escada) que tem uma. `nonce` muda a cada travessia — a tela toca uma
   * vez por valor. Levado, reunido ou a bordo: nunca (não foi ele que passou).
   * `mapaNovo` resolve quando o snapshot da travessia foi aplicado (`true`) ou
   * no teto `ESPERA_DO_MAPA_DA_TRANSICAO_MAX_MS` (`false`): a cena espera por
   * ele antes de tocar. `nome` resolve junto, com o nome do destino que a cena
   * mostra no fim (o `sceneName` do mapa novo); `undefined` = sem nome.
   */
  transicao?: { nonce: number; escolha: TransicaoEscolhida; mapaNovo?: Promise<boolean>; nome?: Promise<string | undefined> }
  /**
   * AQUECER PELA INTENÇÃO: a abertura de batalha que o mestre marcou e ainda
   * não confirmou (`cutscene.aquecer`). A tela baixa e pré-compila a cena; não
   * toca nada.
   */
  aberturaParaAquecer?: string
  /** ITEM PEGÁVEL: "Pegar" ou "Dar a…" — enviado, a resposta do mestre ou a recusa do host. Some sozinho. */
  item?: ItemNotice
  /** LOJA COM PREÇOS: o último "Quero" — esperando o mestre, a resposta dele ou a recusa do host. A resposta some sozinha. */
  compra?: CompraNotice
  /** O BALCÃO DA LOJA: a conversa com o lojista no cartão aberto. Ausente = ela ainda não falou com ele. */
  balcao?: ConversaNoBalcao
  /**
   * MOEDAS E TROCA: a oferta do mestre aberta, e onde ela está. Fica até o
   * jogador responder e a troca acabar; o fim (`done`, `refused`...) some
   * sozinho depois de `TRADE_CLOSED_TTL_MS`.
   */
  troca?: TradeOfferState
  /**
   * ALAVANCA: a resposta ao "Puxar a alavanca". Some sozinha; `id` novo repete o aviso. `frase`: a do mestre no
   * acionável emperrado (automação, fatia e), no lugar do texto de sempre; ausente = o texto de sempre. `objeto`: o
   * tipo do objeto acionado (a válvula se gira, não se puxa); ausente = o pino Alavanca.
   */
  lever?: { id: number; phase: LeverPhase; frase?: string; objeto?: string }
  /** FECHADURA COM SEGREDO: a última tentativa, no pino `pinId`, e a resposta do host. */
  lockAnswer?: { pinId: string; phase: LockAnswerPhase }
  /**
   * ATALHO NA MESMA CENA: um objeto novo a cada chegada em que o mapa NÃO
   * mudou de id (`scene.changed` e, logo atrás, um snapshot do mesmo mapa).
   * `seq` sobe a cada chegada; `tokenId` é a ficha que atravessou (a que o
   * host disse), que a tela centra — mapa novo não precisa, porque já chega
   * enquadrado. `tokenId: null` = nenhuma ficha dele no mapa. Ausente =
   * nenhuma chegada assim ainda.
   */
  arrivalFocus?: { seq: number; tokenId: string | null }
  /**
   * "Me avise quando der": ids dos pinos de viagem TRANCADOS desta cena que o
   * jogador marcou. Mora só aqui (o host não sabe): é o snapshot que ele já
   * recebe que diz quando a passagem abriu. Trocar de cena apaga a lista.
   */
  passageWatch?: string[]
  /** Uma passagem marcada abriu; some sozinho. `id` novo repete o aviso. */
  passageOpened?: { id: number }
  /**
   * Recado do mestre para a cena do jogador. Fica até ele fechar
   * (`dismissNote`); um recado novo toma o lugar do aberto. É texto puro: a
   * tela o mostra como texto, nunca como HTML. `onlyYou`: o mestre mandou só
   * para este jogador (a tela diz "Só para você").
   *
   * ABALO: o mesmo cartão. `seta` = de que lado veio (só na cena da origem);
   * `forte` = o jogador está na cena da origem, e o aparelho vibra ao abrir.
   */
  note?: OpenNote
  /**
   * "Mostrar agora a…": o cartão que o mestre abriu nesta tela. Fica até o
   * jogador fechar (`dismissShownPin`); outro toma o lugar. `id` novo a cada
   * `pin.show`, inclusive do mesmo pino: mostrado de novo, abre de novo. Chega
   * sem posição (`PinCard`): o cartão nunca diz onde o pino está.
   */
  shownPin?: { id: number; pin: PinCard }
  /**
   * "LER AGORA" (P4): o cenário que o mestre leu para esta tela. A revelação
   * datilografada abre por cima de tudo; `id` novo a cada `cenario.ler`.
   */
  cenarioLido?: { id: number; pinId: string; nome: string; texto: string }
  /** PINO NOVO: a resposta do mestre ao toque; `vez` nova a cada uma (`pinos/doPinoNovo.ts`). */
  pinoAconteceu?: { vez: number; dados: AcontecimentoDoPino }
  /** O QUE VOCÊ JÁ SABE (24/12/2026): os cartões do Prelúdio revelados a ele, o mais novo por último. */
  verbetes?: VerbeteNaTela[]
  /** Várias reveladas de uma vez, pelos ids: nenhuma abriu cartão, e a tela diz quantas são. `id` novo a cada vez. */
  pistasNovas?: { id: number; verbetes: readonly string[] }
  /** O mestre ocultou agora: o cartão ou a revelação destes pinos fecha, se estiver aberta. `id` novo a cada vez. */
  ocultados?: { id: number; pinIds: readonly string[] }
  /**
   * PAUSA POR CENA: o mestre pausou a cena deste jogador (está com outro
   * grupo). Enquanto `true`, a tela mostra o aviso fixo; quem manda é o host,
   * que recusa o movimento — o aviso só explica por que a ficha volta.
   */
  paused?: true
  /**
   * CRONÔMETRO: a pausa chegou logo depois de um cronômetro zerar (a ação do zero
   * do mestre). A tela diz "Cena parada" no lugar de "com o outro grupo".
   */
  pausaDoCronometro?: true
  /**
   * Os OUTROS jogadores da mesa e onde estão para ele (aqui, longe, fora).
   * Ausente até o primeiro `party.update`. Sobrevive à espera no lobby: o host
   * só reenvia quando muda, então apagar aqui deixaria a lista vazia na volta.
   */
  party?: PartyMember[]
  /** A mão do jogador (chamar o mestre): acesa esperando, ou a resposta curta do mestre. */
  call?: CallNotice
  /** Ação no ponto: esperando o mestre, a resposta dele ou a recusa do host. */
  pointNotice?: PointNotice
  /**
   * QUEM CHEGA ESCOLHE A FICHA: as fichas livres que o mestre oferece a quem
   * está sem personagem (só id e nome). Ausente = nenhuma lista chegou nesta
   * conexão (o `welcome` a apaga). O host só reenvia quando muda ou quando o
   * jogador volta à espera, então o `lobby.waiting` não a apaga.
   */
  seatOptions?: SeatOption[]
  /** O pedido de ficha: enviado, esperando o mestre, ou a resposta. O mapa com a ficha o encerra. */
  seatClaim?: SeatClaimNotice
  /**
   * Sobe toda vez que o mapa em tela deixa de ser o da cena em que o jogador
   * estava: troca de cena (`scene.changed`) ou saída do jogo (lobby,
   * reconexão, queda, expulsão, sala fechada). O que a tela abriu sobre um
   * ponto do mapa (o menu do toque longo) só vale na época em que abriu: o
   * mesmo x/y noutra cena é outro lugar.
   */
  sceneEpoch: number
  /**
   * TEXTO DA SALA aberto: chega na primeira entrada (`room.text`) ou quando o
   * jogador toca o rótulo (`openRoomText`). `id` é o da Sala; `title`, o nome
   * que ele pode ver ('' quando oculto). Texto puro, como o recado.
   */
  roomText?: { id: string; title: string; text: string }
  /**
   * CADERNO: todo recado que chegou, do mais antigo ao mais novo (até
   * `NOTEBOOK_MAX_NOTES`). Fechar o cartão não tira daqui; o `notes.book` do
   * host, na entrada ou na volta, substitui a lista inteira.
   */
  notebook?: NoteEntry[]
  /** Ids de recados que chegaram e o jogador ainda não viu (nem no cartão fechado, nem no Caderno). */
  unreadNotes?: string[]
  /**
   * ENQUANTO VOCÊ ESTEVE FORA: os recados que o host guardou para a volta
   * (`notes.away`), do mais antigo ao mais novo. Fica até ele fechar o cartão
   * (`dismissAwayNotes`) e sobrevive a reconectar: o host só manda a fila uma vez.
   */
  awayNotes?: NoteEntry[]
  /**
   * MINHAS PISTAS: os cartões lidos e os que colegas mostraram, da mais antiga
   * à mais nova (até `CLUEBOOK_MAX_CLUES`). Só entra o que o HOST confirmou
   * (`clue.added`, `clue.shown`); o `clues.book` da entrada substitui tudo.
   */
  clues?: ClueEntry[]
  /**
   * MINHAS NOTAS: as anotações pessoais dele, de TODOS os mapas, da mais
   * antiga à mais nova. O host guarda e devolve na entrada (`mynotes.book`);
   * a tela muda na hora (`setMyNotes`) e manda a lista inteira logo depois.
   * `undefined` = o host ainda não mandou.
   */
  myNotes?: PersonalNote[]
  /**
   * COLEÇÃO DE PISTAS: as coleções deste jogador ("Letreiro 5 de 12"), como o
   * host mandou por último — a lista inteira, a cada peça nova e na entrada.
   */
  colecoes?: ColecaoProgresso[]
  /**
   * FICHA DE PERSONAGEM: o sistema de RPG da aventura, como o host mandou.
   * `null` = a aventura não tem sistema (ou ele não está no computador do
   * mestre); ausente = o host não serve ficha (mapa solto, mestre antigo).
   */
  sistemaDeRpg?: SistemaDeRpg | null
  /** FICHA DE PERSONAGEM: os personagens das fichas dele e as fichas (tokens) dele, com ou sem personagem. Ausente = o host não mandou. */
  personagens?: { personagens: Personagem[]; tokens: TokenDoPersonagem[] }
  /** FICHA DE PERSONAGEM: o último "Salvar" ou "Criar minha ficha" e o que o host respondeu. */
  envioDePersonagem?: EnvioDePersonagem
  /**
   * AJUSTE RÁPIDO da ficha: os ajustes que a mesa ainda não confirmou (na
   * fila do envio juntado, ou no ar), em ordem. A ficha os desenha por cima da
   * que o host mandou, para o "−" responder na hora. Ausente/vazio = nenhum.
   */
  ajustesPendentes?: readonly AjustePendente[]
  /** O último ajuste rápido não foi confirmado (recusa, queda, prazo): a ficha voltou ao que a mesa tem. */
  ajusteFalhou?: boolean
  /** LIVRO DE REGRAS: o resumo que veio com o sistema. Ausente = o sistema não tem livro. */
  resumoDoLivro?: ResumoDoLivro
  /** LIVRO DE REGRAS: o livro que ele pediu (`pedirLivro`). Ausente = não pediu desde que o sistema chegou. */
  livroDeRegras?: LivroDoJogador
  /** Pista que um colega acabou de mostrar: o cartão "Gabi mostrou: Bilhete". `id` novo reabre. */
  shownClue?: { id: number; from: string; clue: ClueEntry }
  /** "Mostrar para…": esperando a lista, ou os colegas da mesma cena. */
  cluePeers?: CluePeers
  /** "Mostrar para…": o último envio e a resposta do host. */
  clueShow?: ClueShow
  /**
   * TEXTO DE CHEGADA da cena onde o jogador acabou de chegar: vem uma vez, no
   * `scene.changed`, e fica até ele fechar (`dismissArrival`). Chegar noutra
   * cena (com ou sem texto) tira o da cena de antes. Texto puro, como o recado.
   */
  arrival?: { id: number; text: string }
  /**
   * ALARME do mestre para a cena do jogador (e outras junto). Diferente do
   * recado, o jogador NÃO fecha: some só com `scene.alarm.end` do mesmo id,
   * com a volta à espera ou ao reconectar (o host manda de novo se ainda valer).
   * Texto puro, como o recado.
   */
  alarm?: { id: string; text: string }
  /**
   * CRONÔMETRO do mestre: a lista que ele mandou por último e o instante da
   * chegada (`performance.now()`). A tela conta sozinha a partir daí; lista
   * sem reenvio há mais de 25 s some (o mestre parou de mandar).
   */
  cronometros?: { lista: CronometroNoFio[]; recebidoEm: number; ultimoZeroEm?: number }
  /** SOM PELA PORTA (ideia 7): o que as fichas dela ouvem do som das salas, a lista inteira do último envio (`protocoloDoSomPelaPorta.ts`). */
  somPelaPorta?: SomPelaPortaNoFio[]
  /** CANHÃO QUE ATIRA (ideia 18): os tiros que chegaram há pouco, cortados pela luz dela, e o canhão na mão dela (`canhaoNaConexao.ts`). */
  canhao?: CanhaoDaPagina
  /** O QUE SE COLHE AQUI: o objeto aberto na tela dela e o último recado (`colheitaNaConexao.ts`). */
  colheita?: ColheitaDaPagina
  /** A GRADE, A JAULA E O PORTÃO: por que a última não se moveu (`passagemNaConexao.ts`). */
  passagem?: AvisoDaPassagem
  /** AS PEÇAS QUE SE USAM (29/12/2026): o quadro aberto na tela dela, o último recado e o último apito do pórtico (`pecasDeUsoNaConexao.ts`). */
  pecasDeUso?: PecasDeUsoDaPagina
  /** O VOLANTE: quem dirige o veículo em que ela está, e o que ela pode fazer (`volanteNaConexao.ts`). Ausente = o mestre nunca mandou. */
  volante?: VolanteDaPagina
  /** A LOJA em que ela está (`lojaNaConexao.ts`), e por que ela saiu de uma sem pedir. */
  loja?: LojaDaPagina
  avisoDaLoja?: AvisoDaLoja
  /** Os leilões que correm nas lojas desta cena, um por loja, e a disputa em que ela está. Ausente = nenhum. */
  leiloes?: readonly LeilaoDaPagina[]
  /** A VISTA DO JOGADOR (item 10): o retrato do prédio, o fundo da cena e as aberturas, já cortados para ela (`net/protocoloDaVista.ts`). */
  vistaDoPredio?: VistaDoPredioHostMessage
  /** A VIAGEM (27/12/2026): o veículo em que ela está anda agora. Ausente = parado, ou ela está fora dele. */
  viagem?: ViagemDaCena
  /** IMAGEM DE FUNDO (22/12/2026): os pedaços da imagem do mestre que esta jogadora já conhece. Ausente = sem imagem. */
  fundo?: FundoRecebido
  /** MAPA DO MUNDO (31/12/2026): a folha só com o que o grupo conhece. Ausente = a cena não é um mapa do mundo. */
  folhaDoMundo?: MundoRecebido
  /** Os mapas do mundo de outras cenas que ela pode abrir daqui. Ausente = nenhum. */
  mundosParaConsultar?: MundosParaConsultar
  /** PUXAR A TELA (22/12/2026): o último ponto a que o mestre levou a tela. */
  telaPuxada?: TelaPuxada
  /** SUSSURRO (22/12/2026): as conversas de duas pontas desta jogadora, da mais antiga à mais nova. */
  sussurros?: SussurroNoFio[]
  /** SUSSURRO: o último mandado e a resposta do host. */
  sussurroEnvio?: SussurroEnvio
  /** SUSSURRO: quantos chegaram e ela ainda não abriu. */
  sussurrosNaoLidos?: number
  /** A NARRAÇÃO NA TELA (26/12/2026): as frases do Narrador que chegaram ao vivo; a primeira está na tela ou espera lugar. */
  narracoes?: readonly NarracaoNaFila[]
  /** MOSTRAR UMA IMAGEM (28/12/2026): as que o mestre mostrou ao vivo e ela ainda não fechou, da mais antiga à mais nova. */
  imagensMostradas?: readonly ImagemMostrada[]
  /** IMAGEM NO CHAT (23/12/2026): se o mestre deixa mandar, e o envio de agora. */
  imagensDoChat?: ImagensDoChatNoEstado
  /** CAMPANHA (22/12/2026): a página mostrada, as mesas de cartas e a data. */
  campanha?: CampanhaDaJogadora
  /** CORREIO: esperando a lista de colegas da sala, ou os nomes. */
  letterPeers?: LetterPeers
  /** CORREIO: o último bilhete mandado e a resposta do host (chegou ao mestre ou não). */
  letterSend?: LetterSend
  /**
   * CHAT: o nome dele na sala, como o host o deu no `welcome` (com o sufixo de
   * nome repetido: "Ana (2)"). É o nome que as menções do host usam.
   */
  selfName?: string
  /** CHAT: as conversas da cena e do Global. Ausente até o `welcome`, que começa as duas vazias. */
  chat?: ChatLog
  /** CHAT: as menções a ele que ainda não viu, por canal. Acendem o ponto na aba Chat e no Painel. */
  chatUnread?: ChatUnread
  /** CHAT: a última mensagem mandada e a resposta do host. */
  chatSend?: ChatSend
  /**
   * "ONDE ESTOU": o nome para os jogadores da cena onde ele está, do último
   * snapshot. Ausente = a cena não tem nome público, e o selo não aparece.
   */
  sceneName?: string
  /**
   * DADO ROLADO NA SALA: as rolagens da mesa que chegaram (a dele também só
   * aparece quando o host devolve), da mais antiga à mais nova, até
   * `DICE_FEED_MAX`. É do jogador, não da cena: trocar de cena não apaga.
   */
  diceRolls?: DiceRollEntry[]
  /**
   * LUGARES: os lugares por onde o jogador passou, na ordem da primeira visita,
   * cada um com o desenho do último recorte que ele recebeu lá. É do jogador,
   * não da cena: aguardar o mestre ou reconectar não apaga; só o que o host
   * deixou de lembrar (`snapshot.places`) sai.
   */
  places?: VisitedPlace[]
  /** Id do lugar onde ele está agora (`snapshot.place`); ausente fora de cena ou com mestre antigo. */
  place?: string
  /**
   * Ruído que o jogador ouviu: só a direção, vista da ficha dele. Some sozinho
   * depois de `NOISE_CUE_TTL_MS`; um ruído novo toma o lugar e renova o prazo.
   */
  noise?: { id: string; dir: NoiseDirection; oQue?: string; som?: number }
  /** O ECO DO MECANISMO: o que ela viu se mexer há pouco, até `ECOS_NA_TELA`; a tela desenha e deixa morrer (`ecoNaConexao.ts`). */
  ecos?: readonly EcoNaTela[]
  /** TREM: os vagões que ela vê, num objeto que se atualiza por dentro (`tremNaConexao.ts`). Ausente = nenhum à vista. */
  trens?: TrensNaPagina
  /** Os que ela vê do alto, no piso de baixo (`alto.abaixo`): só desenho, sem som e sem subir. */
  trensDeBaixo?: TrensNaPagina
  /** Ela está dentro do metrô, no mapa de dentro dele. `pode`: dá para sair agora. Ausente = não está. */
  noMetro?: { readonly pode: boolean }
  /** O último apito que ela ouviu; `vez` muda a cada um. */
  apitoDoTrem?: ApitoNaPagina
  /** O último aviso de que o trem vem para cima dela; `vez` muda a cada um. */
  avisoDoTrem?: AvisoDoTremNaPagina
  /**
   * Teste secreto que o mestre pediu a ESTE jogador, esperando a resposta.
   * Sai quando ele responde (`answerSecretCheck`) ou o mestre encerra. Um
   * pedido novo com outro aberto espera na fila e aparece depois, na ordem
   * em que chegou. `label` é texto puro, como o recado.
   */
  secretCheck?: { id: string; label: string }
  /**
   * MINIGAME DE DANÇA: o convite que o mestre mandou a ESTE jogador e tudo o
   * que chegou depois (estado, começar, pausa, colegas, desfecho), como estado
   * puro (`player/estadoDaDanca.ts`). Sai com `fecharDanca`, ou com a sala.
   */
  danca?: DancaDoJogador
  /**
   * FOGO NA FLORESTA: o convite que o mestre mandou a ESTE jogador e o que
   * chegou depois (estado, começar, pausa, desfecho), como estado puro
   * (`player/estadoDoFogo.ts`). As entradas dos colegas não entram aqui (vão
   * por `ouvirFogo`). Sai com `fecharFogo`, ou com a sala.
   */
  fogo?: FogoDoJogador
  /** FOGO "Apagar o fogo" no pino: o host não deixou (`fogo.recusado`); some sozinho em `FOGO_RECUSA_AVISO_MS`. */
  fogoRecusado?: { id: number; pinId: string; motivo: FogoMotivoDaRecusa }
  /**
   * BOLHA D'ÁGUA: o convite (do mestre, ou a volta do "Apagar com bolhas"
   * deste jogador) e o que chegou depois (estado, começar, pausa, desfecho),
   * como estado puro (`player/estadoDaBolha.ts`). Sai com `fecharBolha`, ou com a sala.
   */
  bolha?: BolhaDoJogador
  /** BOLHA "Apagar com bolhas" no pino: o host não deixou (`bolha.recusado`); some sozinho em `BOLHA_RECUSA_AVISO_MS`. */
  bolhaRecusado?: { id: number; pinId: string; motivo: BolhaMotivoDaRecusa }
  /**
   * ALAVANCA DA PONTE: o convite (do mestre, ou a volta do "Girar a alavanca"
   * do pino), quem está pronto, a rodada e o fim, como estado puro
   * (`player/estadoDaAlavanca.ts`). A ponte de cada instante (`alavanca.vivo`,
   * 20 por segundo) não passa por aqui: vai a quem ouve (`ouvirAlavanca`).
   */
  alavanca?: AlavancaDoJogador
  /** ALAVANCA "Girar a alavanca" no pino: o host não deixou (`alavanca.recusado`); some sozinho em `ALAVANCA_RECUSA_AVISO_MS`. */
  alavancaRecusado?: { id: number; pinId: string; motivo: AlavancaMotivoDaRecusa }
  /** MESA DE ALQUIMIA: a bancada aberta nesta tela, como estado puro (`player/estadoDaAlquimia.ts`). Sai com `fecharAlquimia`, ou com a sala. */
  alquimia?: AlquimiaDoJogador
  /** MESA DE ALQUIMIA: o host não abriu a bancada (`alquimia.recusado`); some sozinho em `ALQUIMIA_RECUSA_AVISO_MS`. */
  alquimiaRecusada?: { id: number; pinId: string; motivo: AlquimiaMotivoDaRecusa }
  /** CASSINO: a máquina ou o balcão aberto nesta tela (`player/estadoDoCassino.ts`). Sai com `fecharCassino`, ou com a sala. */
  cassino?: CassinoDoJogador
  /** CASSINO: o host não abriu a peça, ou a batalha a fechou; some sozinho (`avisoDoCassino.ts`). */
  avisoDoCassino?: { id: number; texto: string }
  /** O mestre reabriu a mesa no meio de um jogo dela, que se perdeu; some sozinho (`jogosDaMesaDeAntes.ts`). */
  jogoPerdido?: { id: number; texto: string }
  /** CASSINO: as máquinas à vista que vão festejar no mapa agora (`player/FestaDoCassinoNoMapa.tsx`). */
  festasDoCassino?: readonly FestaNoMapa[]
  /** MISTURA LIVRE: o caderno do grupo, lido longe da mesa (Lugares › Minhas pistas). Ausente = o grupo não achou nada ainda. */
  cadernoDeAlquimia?: CadernoNaTela
  /**
   * MINIGAME DE PESCA: o convite (do mestre, ou a volta do "Pescar" deste
   * jogador), o que chegou depois (estado, pausa, encerramento) e os lances
   * que ele já mandou, como estado puro (`player/estadoDaPesca.ts`). Sai com
   * `fecharPesca`, ou com a sala.
   */
  pesca?: PescaDoJogador
  /**
   * JOGOS DE MESA (F6): a escolha "Jogar nesta mesa", os convites e a partida
   * na tela, como estado puro (`player/estadoDoJogoDeMesa.ts`). Sai com a sala.
   */
  jogoDeMesa?: JogoDeMesaDoJogador
  /** JOGOS DE MESA: o host não deixou (`jogoDeMesa.recusado`); some sozinho em `PESCA_RECUSA_AVISO_MS`. */
  jogoDeMesaRecusada?: { id: number; propId: string; motivo: MotivoDaRecusaDeMesa }
  /** PESCA "Jogador toca no pino": o host não deixou (`pesca.recusado`); some sozinho em `PESCA_RECUSA_AVISO_MS`. */
  pescaRecusada?: { id: number; pinId: string; motivo: PescaMotivoDaRecusa }
  /**
   * BAÚ, CAIXA E BARRIL (15/11/2026): o minigame do objeto que o host abriu
   * nesta tela (`objeto.jogo`) e, depois da vitória, o desfecho dele. Sai com
   * `fecharObjeto`, ou com a sala.
   */
  objeto?: ObjetoDoJogador
  /** O host não abriu o objeto (`objeto.recusado`); some sozinho em `OBJETO_RECUSA_AVISO_MS`. */
  objetoRecusado?: { id: number; propId: string; motivo: ObjetoMotivoDaRecusa; texto?: string }
  /**
   * PUZZLES (plano dos puzzles, §2.2): o puzzle em que ele está dentro, do
   * `puzzle.vista` ao "Sair" (`sairDoPuzzle`), ou com a sala. Recarregar a
   * página dentro dele volta para dentro: o host manda a vista de novo.
   */
  puzzle?: PuzzleDoJogador
  /** O host não deixou entrar (`puzzle.recusado` sem puzzle aberto); some sozinho em `PUZZLE_RECUSA_AVISO_MS`. */
  puzzleRecusado?: { id: number; desafioId: string; motivo: PuzzleMotivoDaRecusa }
  /**
   * FECHADURAS (docs/design/fechaduras/PLANO.md): a última resposta do host a
   * uma tentativa de abrir a porta `wallId` (pelo fio do puzzle, selo
   * `fechadura:<wallId>`). A moldura do jogador (`player/fechadura`) lê o `id`
   * novo. Ausente = nenhuma.
   */
  fechaduraResposta?: RespostaDaFechaduraNoJogador
  /**
   * ESTÁTUAS NO MAPA (01/12): a resposta do host ao último empurrão (selo
   * `estatuas:<propId>`): a recusa, o castigo ou a galeria resolvida, em texto
   * pronto. Some sozinha. Ausente = nenhuma. O empurrão aceito chega pelo mapa.
   */
  estatuaAviso?: { id: number; tipo: 'recusa' | 'castigo' | 'resolvido'; texto: string }
  /** DOCUMENTOS (plano dos puzzles, §2.2): o documento que ele está lendo; ausente = nenhum. */
  documento?: DocumentoAberto
  /** O host não deixou ler (`documento.recusado`); some sozinho em `DOCUMENTO_RECUSA_AVISO_MS`. */
  documentoRecusado?: { id: number; motivo: DocumentoMotivoDaRecusa }
  /**
   * MINIGAME DE TIRO: o convite (do mestre, ou a volta do "Atirar" deste
   * jogador), as tentativas que o host contou, a rodada liberada e o que
   * chegou depois (estado, pausa, encerramento), como estado puro
   * (`player/estadoDoTiro.ts`). Sai com `fecharTiro`, ou com a sala.
   */
  tiro?: TiroDoJogador
  /** TIRO "Jogador toca no pino": o host não deixou (`tiro.recusado`); some sozinho em `TIRO_RECUSA_AVISO_MS`. */
  tiroRecusado?: { id: number; pinId: string; motivo: TiroMotivoDaRecusa }
  /**
   * O que houve com o cartão do teste secreto que acabou de fechar: `sent` (a
   * resposta saiu para o mestre) ou `closed` (o mestre encerrou antes). Some
   * sozinho depois de `SECRET_CHECK_NOTICE_TTL_MS`; nunca leva o resultado.
   */
  secretCheckNotice?: { id: number; kind: SecretCheckNoticeKind }
  /** "Mostrar meu mapa a…": esperando a lista, ou os colegas da mesma cena. */
  mapPeers?: CluePeers
  /** "Mostrar meu mapa a…": o último envio e a resposta do host. */
  mapShare?: MapShare
  /**
   * Um colega (ou o mestre por ele) acabou de passar o mapa. `id` novo repete o
   * aviso. `from: null` = MAPA DE PAPEL: o próprio mestre deu Salas a ele.
   */
  mapShared?: { id: number; from: string | null }
  /** BILHETE NO LUGAR: a última marca que ele tentou deixar e o que o host respondeu. */
  markPlace?: MarkPlace
  /** AGIR SOBRE UMA FICHA: o pedido esperando o mestre, ou a resposta dele. */
  tokenAction?: TokenActionNotice
  /**
   * AGIR SOBRE UMA FICHA, do outro lado: o mestre deixou um colega fazer algo
   * com a ficha DESTE jogador ("Bruno: te dá um abraço"). Fica até ele fechar.
   * `id` novo repete o aviso; `tokenName` é o nome da ficha dele, como ele a vê.
   */
  actedOn?: { id: number; from: string; action: TokenAction; tokenName: string; text: string }
  /**
   * ENCONTRO MARCADO: a espera do jogador, como o mestre a confirmou. `until`
   * é o prazo no relógio DESTA tela (a chegada do `wait.state` mais o que
   * faltava): o relógio do mestre é outro.
   */
  wait?: OwnWait
  /** ENCONTRO MARCADO: o aviso de que a espera acabou ("Bia chegou"); `id` novo repete o aviso. */
  waitEnded?: { id: number; end: FimDaEspera }
  /** ENCONTRO MARCADO: ids das fichas do mapa recebido com a marca "esperando". */
  waitingTokens?: string[]
  /**
   * VOLTO JÁ: o jogador saiu da mesa por um instante. A tela mostra "Você está
   * fora da mesa · Voltar" no lugar do mapa, e a queda da conexão nesse
   * meio-tempo não vira aviso de queda. Ausente no resto do tempo.
   */
  away?: true
  /** Caminho da régua, "Mostrar a…": esperando a lista, ou os colegas da mesma cena. */
  routePeers?: CluePeers
  /** Caminho da régua: o último envio e a resposta do host. */
  routeShow?: ClueShow
  /**
   * O caminho que um colega da cena mostrou com a régua. Fica até o jogador
   * dispensar (`dismissSharedRoute`), até `SHARED_ROUTE_TTL_MS` ou até trocar
   * de cena; um caminho novo toma o lugar do que estava.
   */
  sharedRoute?: SharedRoute
  /**
   * ESPIAR PELA PASSAGEM: esperando o host, o recorte do outro lado na tela
   * (some sozinho em `durationMs`), ou a recusa. O recorte NUNCA entra em
   * `map`, `vision` nem `explored`: é olhar, não lembrar. (`peek` é o olhar
   * pela porta, que chega no snapshot; este é o do pino que dá vista.)
   */
  pinPeek?: PeekState
  rev: number
  playerId?: string
  /** Motivo quando `status === 'error'`: razão do mestre ou 'connection_lost'. */
  error?: string
  /**
   * A conexão caiu depois de entrar na sala e o cliente está tentando voltar
   * sozinho. O `status` e o mapa ficam como estavam (a tela esmaece); some
   * quando o mestre aceita a volta (`welcome`).
   */
  reconnecting?: ReconnectInfo
}
