import { type PinosQueElaTem, type PlayerRecord, type PendingTravel, type PendingDoor, type PendingHide, type PendingItem, type PendingPurchase, type PendingTrade, type OpenCall, type PendingLetter, type SecretCheckRecord, type PendingTokenAction, type PlayerWait, type Ferrolho, type Barra, type PendingBarDispute } from './registrosDaSessao'
import { type PlayerMemory, type SceneMemory } from '../memoriaNoHost'
import { secureRollDie } from '../../lib/dice'
import { type TrocaPlayerMessage } from '../protocoloDaTroca'
import { type ObjetoEmJogo } from '../objetoNoHost'
import { type PuzzleAberto } from '../puzzleNoHost'
import { type Documento } from '../../documentos/tipos'
import { type PapeisDosDocumentos, papeisDaBiblioteca } from '../../documentos/recorte'
import { type SistemaDeRpg } from '../../lib/sistemaDeRpg'
import { type Personagem } from '../../lib/personagem'
import { type MarcaDaBase } from '../nuvem/emissor'
import { type CondicaoPropria, type TokenContract, type MapData } from '../../types/map'
import { type NoteEntry, type ClueEntry, type ChatEntry } from '../protocol'
import { type PecaDeColecao, type ColecoesDoJogador } from '../../lib/colecao'
import { type PointActionKind } from '../../lib/pointActions'
import { type SavedSeat, type SavedSeatExploration, type SavedSeatNotes } from '../../lib/savedTable'
import { normalizeName } from './utilidadesDaSessao'
import { type PersonalNote } from '../../lib/minhasNotas'
import { CHAT_HISTORY_MAX } from '../../lib/chat'
import { criarCenariosNaSessao } from '../cenariosNaSessao'
import { criarDancaNoHost } from '../dancaNoHost'
import { criarFogoNoHost } from '../fogoNoHost'
import { criarBolhaNoHost } from '../bolhaNoHost'
import { criarAlavancaNoHost } from '../alavancaNoHost'
import { criarAlquimiaNoHost } from '../alquimiaNoHost'
import { criarCassinoNoHost } from '../cassinoNoHost'
import { criarKenoNoHost } from '../kenoNoHost'
import { criarBingoNoHost } from '../bingoNoHost'
import { criarPachinkoNoHost } from '../pachinkoNoHost'
import { sorteioDoSistema } from '../../lib/jogosDeMesa/sorteio'
import { itemDoAcervoParaElas, itemGuardadoParaElas, type ItemParaElas } from '../../regras/itemDoAcervoParaElas'
import { criarPescaNoHost } from '../pescaNoHost'
import { criarTiroNoHost } from '../tiroNoHost'
import { criarJogoDeMesaNoHost } from '../jogoDeMesaNoHost'
import { paginaConhece } from '../protocoloDoJogoDeMesa'
import { catalogoDosJogosDeMesa } from '../../lib/catalogoDosJogosDeMesa'
import { type Outbound, type SussurroNoMestre } from './tiposDosPedidos'
import type { SussurroNoFio } from '../protocoloDoSussurro'
import { criarBatalhaNoHost } from '../batalhaNoHost'
import { paraOAliado } from '../fichaDoAliado'
import { criarBatalhaDBTNoHost } from '../batalhaDBTNoHost'
import { type SentView, type ViewInputs } from '../telaEnviadaNoHost'
import { type LeituraDoPatch } from '../viewPatch'
import { type Casas } from '../../lib/exploration'
import { type NumerosDaGente } from '../../lib/fogFilter'
import type { VidaFeita } from '../vidaNoHost'
import type { RastrosFeitos } from '../rastrosNoHost'
import { PATCH_MIN_SNAPSHOT_LENGTH } from './limitesDaSessao'
import { criarRevPorConexao } from './revPorConexao'
import { type HazardEntry } from '../../lib/hazards'
import { type AreaTriggerPresence } from '../../lib/areaTriggers'
import { type CaravanMemory } from '../../lib/caravan'
import { type HostSessionOptions } from '../contratoDaSessao'
import { type RegistroDeEstado, type VidaPorJogador, type MotivoDoEsquecer, type MotivoDoEsquecerConexao } from '../registroDeEstado'

// ESTADO NA SESSÃO: tudo o que a sessão guarda entre uma mensagem e outra.
// Os jogadores e as conexões, a posse das fichas, a memória, os pedidos que esperam o
// mestre, os limites de ritmo por jogador, o caderno, o chat, os assentos, as telas já
// mandadas e os motores dos minijogos e da batalha. Cada Map por jogador ou por conexão
// nasce com a vida dele (porJogador/porConexao, ver net/registroDeEstado.ts). Os `let`
// (contadores e escolhas) ficam em hostSession.ts. Saiu do closure de hostSession.ts (Fase 3).

export interface ContextoDoEstado {
  porJogador: RegistroDeEstado<VidaPorJogador, MotivoDoEsquecer>
  options: HostSessionOptions
  porConexao: RegistroDeEstado<"conexao", MotivoDoEsquecerConexao>
  randomId: () => string
  now: () => number
}

export function criarEstadoNaSessao(ctx: ContextoDoEstado) {
  const {
    porJogador, options, porConexao, randomId, now,
  } = ctx

  const players = new Map<string, PlayerRecord>() // playerId -> registro
  const byClient = new Map<string, string>() // clientId conectado -> playerId
  const ownership: Record<string, string[]> = {}
  // Por playerId (não clientId): sobrevive a reconexão/resume; só o kick apaga.
  // Dentro, uma memória por CENA (chave `sceneKey`), na ordem do último uso:
  // a primeira é a menos recente, a que sai quando passa do teto.
  // `doors`: último estado de cada porta que o jogador VIU (por id da parede).
  const memories = porJogador.registrar('jogador', new Map<string, Map<string, PlayerMemory>>())
  // MEMÓRIA POR FICHA — por id da ficha, uma memória por cena (mesma ordem e
  // mesmo teto de `memories`): o que a ficha viu enquanto era olho de algum
  // jogador. Quem passa a segurar a ficha soma isto à própria memória. O kick
  // NÃO apaga: é o que o próximo jogador herda.
  const tokenMemories = new Map<string, Map<string, SceneMemory>>()
  // LUGARES — por playerId: quantas memórias de cena ele já teve. Dá o id da
  // próxima (`PlayerMemory.place`) sem nunca repetir um que ele já viu. Um
  // contador e não `randomId`: o id só precisa não dizer nada da cena, e o
  // contador de UM jogador só conta o que ele mesmo visitou. Só o kick apaga.
  const placeCounters = porJogador.registrar('jogador', new Map<string, number>())
  // Por playerId: a cena em que o jogador foi visto por último. Desempata
  // quando ele tem token em mais de uma cena — sem isto, o mestre trocar a
  // cena do editor mudaria a cena do jogador junto.
  const currentScene = porJogador.registrar('jogador', new Map<string, string>())
  // Por playerId: a cena da AVENTURA (sceneId) que o jogador sabe que é a
  // dele — a do último recorte mandado, ou a do último `scene.changed`. Quando
  // a ficha dele aparece em outra sem que a sessão tenha avisado (veículo,
  // "Levar para…"), o broadcast avisa. Mapa solto e espera não entram.
  const toldScene = porJogador.registrar('jogador', new Map<string, string>())
  // Por playerId: VEÍCULO — a cena (sceneId) para onde a ficha dele foi a
  // bordo do veículo que OUTRO jogador dirigiu pelo pino. O broadcast que
  // avisa a troca (`carriedAway`) diz "Você viajou no veículo" (`by:
  // 'veiculo'`) em vez de "O mestre levou você". Vale uma vez (o aviso a
  // consome), e só se a cena bater.
  const viajouNoVeiculo = porJogador.registrar('jogador', new Map<string, string>())
  // Por playerId: o pedido de passagem que espera o mestre (no máximo um).
  const pendingTravels = new Map<string, PendingTravel>()
  /**
   * VOLTO JÁ: quem avisou que saiu da mesa. A ficha fica travada, o pedido de
   * passagem fica suspenso (não morre com a conexão) e o "Deixar ir" espera a
   * volta. Sai ao voltar ou ao ser expulso; sobrevive à queda e à retomada.
   */
  const awayPlayers = porJogador.registrar('jogador', new Set<string>())
  // Por `playerId|cena|pino`: quando o jogador pediu por último aquele pino.
  // Só entra pino que existe na cena dele (ver `handleTravelRequest`).
  const lastTravelRequestAt = new Map<string, number>()
  // Por playerId: o último pedido de passagem, de qualquer pino. Sobrevive ao
  // disconnect; só o kick apaga.
  const lastTravelRequestByPlayer = new Map<string, number>()
  // Por playerId: reconectar não zera o limite de 1 sinal por segundo. Guarda
  // também o ponto e se os colegas já receberam, para o "Sinalizar" do menu
  // estender aos colegas o sinal que o toque longo mandou só ao mestre.
  const lastSignal = porJogador.registrar('jogador', new Map<string, { at: number; x: number; y: number; relayed: boolean }>())
  // ESPIAR — por playerId: a última espiada (ou tentativa). Sobrevive ao
  // disconnect, como o limite do pedido de passagem; só o kick apaga.
  const lastPeekAt = new Map<string, number>()
  // Por playerId: mesmo limite para o pedido de abrir/fechar porta.
  const lastDoorToggleAt = porJogador.registrar('jogador', new Map<string, number>())
  // Por playerId: a última rolagem de dado (DICE_ROLL_MIN_INTERVAL_MS). Reconectar não zera.
  const lastDiceRollAt = porJogador.registrar('jogador', new Map<string, number>())
  const rollDie = options.rollDie ?? secureRollDie
  // Por playerId: última troca de ficha aceita ("Olhar por…").
  const lastViewSwitchAt = porJogador.registrar('kick', new Map<string, number>())
  /** Última tentativa na fechadura, por jogador (`LOCK_ANSWER_MIN_INTERVAL_MS`). */
  const lastLockAnswerAt = new Map<string, number>()
  /** Última marca cravada (ou tentada), por jogador (`MARCA_INTERVALO_MS`). */
  const lastMarkAt = new Map<string, number>()
  // Por playerId: PISOS NA MESMA CENA — o limite da troca de piso pela escada.
  const lastPisoChangeAt = porJogador.registrar('jogador', new Map<string, number>())
  // Por playerId: VEÍCULO — o limite do "Subir"/"Descer" (`VEHICLE_ACTION_MIN_INTERVAL_MS`).
  const lastVehicleActionAt = new Map<string, number>()
  // Por playerId: janela corrente do teto de lotes de laser (PLAYER_LASER_MAX_PER_WINDOW).
  const laserWindows = porJogador.registrar('jogador', new Map<string, { start: number; count: number }>())
  // Por playerId: COMPARTILHAR COM O MESTRE — janela do teto (MEDIDA_MAX_POR_JANELA)
  // e quem tem medida na tela do mestre agora (a queda apaga só a de quem tem).
  const medidaWindows = new Map<string, { start: number; count: number }>()
  const medidasNoMestre = new Set<string>()
  // Por playerId: conexões que receberam algum ponto do gesto em curso, e a
  // cena (`sceneKey`) onde o gesto acontece. O `off` vai só a elas — a quem
  // nada viu, nem o aviso de que o gesto acabou. Lote vindo de outra cena
  // (off perdido na viagem) recomeça a lista: ela nunca atravessa cena.
  const laserRecipients = porJogador.registrar('conexao', new Map<string, { scene: string; clients: Set<string> }>())
  // Por playerId: como a MESA lê o gesto em curso — `key` opaca do rastro e,
  // por conexão que recebeu ponto, o nome e a cor da ficha COMO AQUELE jogador
  // a vê (`signalOriginFor`). O `off` repete o mesmo; some quando o gesto acaba.
  const laserTableOrigins = new Map<string, { key: string; byClient: Map<string, { from: string; color: string }> }>()
  // Por playerId: o pedido da porta trancada que espera o mestre (no máximo um).
  const pendingDoors = porJogador.registrar('conexao', new Map<string, PendingDoor>())
  // Por playerId: o mesmo limite do toque, para o pedido da porta trancada.
  const lastDoorRequestAt = porJogador.registrar('jogador', new Map<string, number>())
  // Por playerId: o pedido de esconder-se que espera o mestre (no máximo um).
  const pendingHides = porJogador.registrar('conexao', new Map<string, PendingHide>())
  // Por playerId: o último pedido de esconder-se. Sobrevive ao disconnect; só o kick apaga.
  const lastHideRequestAt = porJogador.registrar('jogador', new Map<string, number>())
  // Por playerId: o pedido de item que espera o mestre (no máximo um).
  const pendingItems = porJogador.registrar('conexao', new Map<string, PendingItem>())
  // TROCA COM NPC (N1): por requestId, o pedido ao NPC que espera o mestre (até `PEDIDOS_AO_NPC_MAX` por jogador).
  const pedidosAoNpc = new Map<string, { playerId: string; msg: TrocaPlayerMessage }>()
  /** BAÚ, CAIXA E BARRIL: a abertura em jogo na tela de cada jogador (uma por vez; pedir outra troca). */
  const objetosEmJogo = new Map<string, ObjetoEmJogo>()
  /**
   * PUZZLES — por playerId: o puzzle em que ele está dentro agora (um por vez;
   * entrar em outro troca). Sobrevive à queda: quem recarrega a página volta
   * para dentro (`entryOutbound`). Sai com o "Sair", o kick e o esquecer.
   */
  const puzzlesAbertos = porJogador.registrar('jogador', new Map<string, PuzzleAberto>())
  /** PUZZLES — por clientId: a última vista mandada (o texto), para só mandar a que mudou. */
  const vistasDoPuzzleEnviadas = porConexao.registrar('conexao', new Map<string, string>())
  /** FECHADURAS — por playerId e parede: até quando (ms do host) ele está sem fôlego para arrombar aquela porta. */
  const semFolegoNasPortas = porJogador.registrar('jogador', new Map<string, Map<string, number>>())
  const pecaDoAcervo = options.pecaDoAcervo ?? (() => null)
  /** O item do Acervo como as jogadoras podem lê-lo AGORA: a porta do que sai do baú, do que se colhe, do puzzle, da banca e do NPC. */
  const itemParaElas: ItemParaElas = (item) => itemGuardadoParaElas(item, options.getPreludio?.() ?? null)
  /**
   * DOCUMENTOS: a biblioteca do app (o texto mora nela, nunca no mapa). Ausente =
   * nenhuma: nenhum papel sai no recorte e toda leitura é recusada com `apagado`.
   */
  const bibliotecaDeDocumentos = options.documentosDaBiblioteca ?? ((): readonly Documento[] => [])
  // O título e o papel de cada documento, refeitos só quando a biblioteca troca (a store troca o array a cada gravação).
  let papeisGuardados: { de: readonly Documento[]; papeis: PapeisDosDocumentos } | null = null
  const papeisDaSessao = (): PapeisDosDocumentos => {
    const documentos = bibliotecaDeDocumentos()
    if (papeisGuardados === null || papeisGuardados.de !== documentos) papeisGuardados = { de: documentos, papeis: papeisDaBiblioteca(documentos) }
    return papeisGuardados.papeis
  }
  const documentoDaBiblioteca = (docId: string): Documento | null => bibliotecaDeDocumentos().find((documento) => documento.id === docId) ?? null
  // DOCUMENTOS — por playerId: a última leitura pedida no mapa. Cada uma refaz o recorte dele; o dedo nervoso não vira laço.
  const ultimaLeituraEm = porJogador.registrar('jogador', new Map<string, number>())
  // Por playerId: o mesmo limite do toque na porta, para "Pegar" e para "Dar a…".
  const lastItemTakeAt = porJogador.registrar('jogador', new Map<string, number>())
  const lastItemGiveAt = porJogador.registrar('jogador', new Map<string, number>())
  // LOJA — por playerId: o "Quero" que espera o mestre (no máximo um) e o
  // último "Quero" tentado (`PEDIDO_LOJA_MIN_INTERVAL_MS`). Só o kick apaga o limite.
  const pendingPurchases = porJogador.registrar('conexao', new Map<string, PendingPurchase>())
  const lastPurchaseAt = porJogador.registrar('jogador', new Map<string, number>())
  // MOEDAS E TROCA — por offerId: a oferta do mestre aberta (no máximo uma
  // por jogador); por playerId: o mesmo limite da porta para o "Pagar a…".
  const pendingTrades = new Map<string, PendingTrade>()
  const lastCoinsGiveAt = porJogador.registrar('jogador', new Map<string, number>())
  // Por playerId: o mesmo limite do toque na porta, para puxar a alavanca.
  const lastLeverAt = porJogador.registrar('jogador', new Map<string, number>())
  // Por playerId: a porta que ele espia agora (uma só), na cena em que espiou,
  // até quando. Vencida, some na próxima leitura; o kick apaga.
  const peeks = porJogador.registrar('jogador', new Map<string, { sceneKey: string; wallId: string; until: number }>())
  // Por playerId: limite da foto nova do próprio token (só da foto, ver TOKEN_PHOTO_MIN_INTERVAL_MS).
  const lastTokenPhotoAt = porJogador.registrar('jogador', new Map<string, number>())
  // Por playerId: limite da troca do jeito de andar (TOKEN_JEITO_MIN_INTERVAL_MS).
  const lastTokenJeitoAt = porJogador.registrar('jogador', new Map<string, number>())
  // FICHA DE PERSONAGEM — por playerId: os instantes dos pedidos da janela (PERSONAGEM_PEDIDOS_POR_JANELA).
  const pedidosDePersonagem = porJogador.registrar('jogador', new Map<string, number[]>())
  // LIVRO DE REGRAS — por playerId: os instantes dos pedidos do livro na janela (LIVRO_PEDIDOS_POR_JANELA).
  const pedidosDoLivro = porJogador.registrar('jogador', new Map<string, number[]>())
  // LIVRO DE REGRAS — as partes de cada sistema, pela referência: partir o
  // livro é um JSON.stringify de ~127 KB, feito uma vez e não a cada jogador.
  const partesPorSistema = new WeakMap<SistemaDeRpg, string[] | null>()
  // FICHA DE PERSONAGEM — por clientId: o que a conexão já recebeu. O sistema
  // e os personagens pela REFERÊNCIA (a aventura troca o objeto quando grava),
  // as fichas dela pelo texto. Só sai de novo o que mudou: o retrato (até 48
  // mil caracteres) não viaja a cada recorte. Ausente = nada enviado.
  // LOBBY: `personagens` é também a BASE da edição do jogador, e `marca` a rev da nuvem de quando eles saíram.
  const personagensEnviados = new Map<string, { sistema: SistemaDeRpg | null; personagens: readonly Personagem[]; tokens: string; marca: MarcaDaBase }>()
  // LINHA 6 DA FILA DO LABORATÓRIO (`condicoes.criadas`), por clientId: as fichas e a lista do mestre de quando a
  // conta saiu (as mesmas referências pulam a conta) e o texto do que saiu. Ausente = nada enviado (vale o vazio).
  const criadasEnviadas = new Map<string, { personagens: readonly Personagem[]; criadas: readonly CondicaoPropria[] | undefined; texto: string }>()
  // CABINE DE TRANSPORTE — por playerId: o último "Chamar a cabine". Só o kick apaga.
  const lastCabineCallAt = porJogador.registrar('jogador', new Map<string, number>())
  // Por playerId: ajuste do mestre sobre `options.visionRadius`; só o kick apaga.
  const visionOverrides = porJogador.registrar('jogador', new Map<string, number>())
  // TEXTO DA SALA — por playerId, por mapa (`MapData.id`): as Salas com texto
  // em que ele já entrou. Sobrevive a reconexão e a "Esconder planta" (o cartão
  // não repete); só o kick apaga.
  const enteredRooms = porJogador.registrar('jogador', new Map<string, Map<string, Set<string>>>())
  // MEMÓRIA DA PLANTA: o explorado de cada memória no último recorte (`explorationGrewSince`).
  const casasAtLastCut = new WeakMap<PlayerMemory, Casas>()
  // Por sceneId da aventura: o último recado mandado para a cena. É o que
  // quem chega ou volta recebe. Na ordem do último recado (a primeira sai no teto).
  const lastNoteByScene = new Map<string, NoteEntry>()
  // Por playerId: o caderno, só com recados que ESTE jogador recebeu, do mais
  // antigo ao mais novo. Sobrevive a disconnect/resume; só o kick apaga.
  const notebooks = porJogador.registrar('jogador', new Map<string, NoteEntry[]>())
  // Por playerId: a cena (sceneId, ou `null` sem cena) em que o último recado
  // de chegada já foi avaliado. Mudou, é chegada: vale o último recado de lá.
  const noteSceneOf = porJogador.registrar('jogador', new Map<string, string | null>())
  // Por playerId: os recados mandados à cena dele enquanto ele estava fora do
  // ar, do mais antigo ao mais novo. A volta (join/resume) entrega e esvazia;
  // o kick apaga.
  const awayNotes = porJogador.registrar('kick', new Map<string, NoteEntry[]>())
  // MINHAS PISTAS — por playerId: o caderno de pistas, da mais antiga à mais
  // nova. `source` (pino ou Sala + mapa) é a chave de "já tenho esta" e NUNCA
  // sai pela rede: o jogador só vê o `id` que o host inventou. Sobrevive a
  // disconnect/resume; só o kick apaga.
  // `peca`: a peça de coleção que o pino era quando foi lido (vai junto se a
  // pista for mostrada a um colega). Também nunca sai pela rede assim.
  const cluebooks = porJogador.registrar('jogador', new Map<string, { source: string; entry: ClueEntry; peca: PecaDeColecao | null }[]>())
  // COLEÇÃO DE PISTAS — por playerId: as peças que ESTE jogador juntou, por
  // coleção. Fica fora do caderno de pistas (que tem teto): a peça continua
  // contada mesmo que a pista dela saia do caderno. Só o kick apaga.
  const colecoesByPlayer = porJogador.registrar('jogador', new Map<string, ColecoesDoJogador>())
  // Por playerId: os pinos do ÚLTIMO recorte mandado (já passados pelo
  // `pinForPlayer`) e o mapa de onde vieram. É o que o jogador está vendo: só
  // pino daqui vira pista. `caladas`: os "?" que ele veria se tivesse entrada
  // para ele (`PlayerMapView.perguntasCaladas`), para o "Dizer agora" a todos.
  const seenPins = porJogador.registrar('jogador', new Map<string, PinosQueElaTem>())
  // Por playerId: quando a última pista mostrada chegou a um colega.
  const lastClueShowAt = porJogador.registrar('jogador', new Map<string, number>())
  // Por playerId: "Fator de visão" (vale em toda cena); ausente = x1,0. Só o kick apaga.
  const visionFactors = porJogador.registrar('jogador', new Map<string, number>())
  // Por playerId: quando o último "Mostrar meu mapa a…" dele chegou a alguém.
  const lastMapShareAt = porJogador.registrar('jogador', new Map<string, number>())
  // Por playerId: quando o último caminho da régua passou pelos filtros de quem ele mostrou.
  const lastRouteShowAt = porJogador.registrar('jogador', new Map<string, number>())
  // Por pinId: quem vê o pino ("Só estes"). Ausente = Todos. O kick tira o
  // jogador de toda lista; o registro de quem só caiu fica (resume).
  const pinAudiences = new Map<string, Set<string>>()
  // TELA DA MESA: conexões de espectador. Nunca entram em `byClient` nem em
  // `players` — não têm ficha, memória nem nome na lista do mestre.
  const tableClients = new Set<string>()
  // Por conexão de TV: a última tela da mesa que o broadcast mandou, sem o `rev` (`difusaoNaSessao.ts`). Ausente =
  // a próxima sai. Fora do `porConexao`: a queda da TV não passa por ele; a difusão poda a conexão que saiu de
  // `tableClients`, e o `forgetView` (tela perdida no envio) apaga a dela.
  const telaDaMesaEnviada = new Map<string, string>()
  // Separada do código da sala (que todo jogador tem) e de `randomId` (ids de
  // jogador): só quem tem o link da TV entra como tela.
  const tableKey = options.tableKey ?? crypto.randomUUID()
  // Ids das cenas pausadas pelo mestre. Não vai para o arquivo do mapa: é
  // estado da mesa de hoje, não da aventura.
  const pausedScenes = new Set<string>()
  // Por clientId: o último `scene.paused` mandado (ausente = nada, que o
  // jogador lê como "não pausada"). Por conexão, e não por jogador: quem
  // reconecta abre tela nova, sem o aviso, e precisa receber de novo.
  const pausedSent = porConexao.registrar('conexao', new Map<string, boolean>())
  // Por clientId: a última lista de companheiros enviada àquela conexão (JSON).
  // Por conexão, e não por jogador: quem reconecta tem tela nova e precisa da
  // lista de novo, mesmo que nada tenha mudado para ele.
  const lastPartySent = new Map<string, string>()
  // Por playerId: o recado só para ele que ainda não chegou (estava fora). Só o
  // último: o cartão do jogador mostra um recado por vez. Sai com o próximo mapa dele.
  const pendingNotes = porJogador.registrar('jogador', new Map<string, NoteEntry>())
  // Por playerId: o chamado aberto dele (no máximo um).
  const openCalls = porJogador.registrar('conexao', new Map<string, OpenCall>())
  // Por playerId: quando o último chamado NOVO dele entrou. Sobrevive ao disconnect; só o kick apaga.
  const lastCallAt = porJogador.registrar('jogador', new Map<string, number>())
  // Por playerId de quem entrou agora: a Ana (fora) que ele talvez seja, até o
  // mestre responder "voltou?". Só do mestre; nada disto vai pela rede.
  const pendingReturns = porJogador.registrar('conexao', new Map<string, string>())
  // Por tokenId: a ficha de quem está fora que outro jogador joga agora. A
  // ficha fica em `ownership` dos DOIS (o dono continua dono; quem a joga a
  // move e vê por ela); a volta do dono a tira de quem a jogava.
  const loans = new Map<string, { ownerId: string; borrowerId: string }>()
  // Por requestId: ações no ponto à espera do mestre. Sobrevivem à queda da
  // conexão (o mestre ainda quer ler "procuro armadilha aqui"); só a resposta
  // e o kick apagam.
  const pendingPointActions = new Map<string, { playerId: string; action: PointActionKind }>()
  // Por playerId: último pedido de ação no ponto aceito pelo intervalo mínimo.
  const lastPointActionAt = new Map<string, number>()
  // Retomar a mesa: assentos guardados que ninguém reclamou ainda, e o assento
  // que cada jogador reclamou (por playerId), para o "Desfazer" do mestre.
  const pendingSeats: SavedSeat[] = (options.restoreSeats ?? []).map((seat) => ({ ...seat, tokenIds: [...seat.tokenIds] }))
  // O mapa explorado de cada assento que ainda não voltou, pelo nome normalizado.
  // O primeiro com o nome vale (é o que a mesa gravou para ele).
  const pendingExploration = new Map<string, SavedSeatExploration>()
  for (const seat of options.restoreExploration ?? []) {
    const key = normalizeName(seat.name)
    if (!pendingExploration.has(key)) pendingExploration.set(key, seat)
  }
  // MINHAS NOTAS — por playerId: a lista inteira de anotações pessoais dele, de
  // todos os mapas. Só volta a ele mesmo (`mynotes.book`); sobrevive a queda e
  // resume. Quem sai da lista (kick, dispensa, "Passar fichas e mapa a…") não
  // leva as notas para ninguém: elas voltam a `parkedMyNotes`, pelo nome.
  const myNotes = new Map<string, PersonalNote[]>()
  const lastMyNotesAt = new Map<string, number>()
  // As notas guardadas de quem ainda não entrou nesta sala, pelo nome
  // normalizado (`normalizeName`). O primeiro com o nome vale.
  const parkedMyNotes = new Map<string, SavedSeatNotes>()
  for (const seat of options.restoreMyNotes ?? []) {
    const key = normalizeName(seat.name)
    if (!parkedMyNotes.has(key)) parkedMyNotes.set(key, { name: seat.name, notes: seat.notes.map((note) => ({ ...note })) })
  }
  // `exploration`: o que o assento trouxe, para o "Desfazer" devolvê-lo intacto;
  // `restoredMapIds`: as cenas cuja memória veio dele.
  const claimedSeats = porJogador.registrar('jogador', new Map<string, { seat: SavedSeat; given: string[]; exploration: SavedSeatExploration | undefined; restoredMapIds: string[] }>())
  // AJUDANTE CONTRATADO — por id da ficha: a quem ela está emprestada e o
  // acordo. Mora aqui, junto de `ownership`, porque o acordo não pode durar
  // mais que a posse que descreve. Invariante: só existe enquanto
  // `ownership[playerId]` tem a ficha (`loansFor` confere de novo).
  // Nome próprio (`helperLoans`) para não colidir com o `loans` (ownerId/borrowerId)
  // da ficha-jogada-por-outro-enquanto-dono-está-fora, logo acima — são DUAS features distintas.
  const helperLoans = new Map<string, { playerId: string; contrato: TokenContract }>()
  // CORREIO — por id do bilhete: os que esperam o mestre, na ordem de chegada.
  // Só memória da sessão: fechar a sala perde o que estava no correio.
  const pendingLetters = new Map<string, PendingLetter>()
  // Por playerId: quando o último bilhete dele chegou ao mestre. Só o kick apaga.
  const lastLetterAt = porJogador.registrar('jogador', new Map<string, number>())
  // Por playerId: ids (do caderno) dos bilhetes entregues com ele fora do ar ou na
  // tela de espera. Saem como `unread` no caderno da volta até ele voltar jogando:
  // sem isso o bilhete chegava mudo.
  const unseenLetters = porJogador.registrar('jogador', new Map<string, Set<string>>())
  // CHAT DOS JOGADORES — as últimas `CHAT_HISTORY_MAX` de cada canal. A sala
  // abre com a conversa guardada (`restoreChat`); cada linha nova sai em
  // `chatAppended` para o integrador gravar. A cena é pela chave (`sceneKey`),
  // que nunca sai para o jogador: ele só lê 'cena' ou 'global'.
  const copyChatEntry = (entry: ChatEntry): ChatEntry => ({ ...entry, mentions: [...entry.mentions] })
  const globalChat: ChatEntry[] = (options.restoreChat?.global ?? []).slice(-CHAT_HISTORY_MAX).map(copyChatEntry)
  const sceneChats = new Map<string, ChatEntry[]>()
  for (const { key, messages } of options.restoreChat?.scenes ?? []) {
    if (messages.length > 0 && !sceneChats.has(key)) sceneChats.set(key, messages.slice(-CHAT_HISTORY_MAX).map(copyChatEntry))
  }
  // As linhas que vieram do disco: para o mestre, já lidas. Não muda depois de criada.
  const chatRestoredIds: ReadonlySet<string> = new Set([globalChat, ...sceneChats.values()].flatMap((list) => list.map((entry) => entry.id)))
  // Por playerId: o relógio do ritmo de envio (`takeChatTurn`). Só o kick apaga.
  const chatPace = porJogador.registrar('jogador', new Map<string, number>())
  // Por clientId: a cena do último `chat.history` de 'cena' que a conexão
  // recebeu (`null` = nenhuma). Diferente da de agora, sai a história da nova.
  const chatSceneSent = porConexao.registrar('conexao', new Map<string, string | null>())
  // Por clientId: a conexão já recebeu o Global (joga com ficha). Sai ao
  // perder a ficha: o Global é só de quem joga.
  const chatGlobalSent = porConexao.registrar('conexao', new Set<string>())
  // IMAGEM DO CHAT, por clientId: o que a conexão já sabe do "Jogadores podem mandar imagem".
  const imagensSent = porConexao.registrar('conexao', new Map<string, boolean>())
  // SUSSURRO (22/12/2026, `mesaAoVivoNaSessao.ts`): as conversas de cada jogador, já na cópia que ele pode ler; a lista
  // inteira do mestre; o relógio do ritmo; e a conexão que já recebeu a história. Nunca vai ao disco.
  const sussurrosDe = porJogador.registrar('jogador', new Map<string, SussurroNoFio[]>())
  const sussurrosNoMestre: SussurroNoMestre[] = []
  const sussurroPace = porJogador.registrar('jogador', new Map<string, number>())
  const sussurroSent = porConexao.registrar('conexao', new Set<string>())
  // MARCA "VAMOS PARA CÁ" — por playerId: a marca dele e a cena (`sceneKey`)
  // e o piso onde a pôs. Uma por jogador; fica até ele tirar, perder a ficha
  // ou sair daquela cena ou piso (`pruneDestinations`). Sobrevive a
  // disconnect; só o kick apaga.
  const destinations = porJogador.registrar('jogador', new Map<string, { scene: string; piso: number; x: number; y: number; segredos?: readonly string[] }>())
  // Por playerId: quando pôs a última marca (DESTINATION_MIN_INTERVAL_MS).
  const lastDestinationAt = porJogador.registrar('jogador', new Map<string, number>())
  // Por playerId: a última lista de marcas mandada a ele (JSON). Só sai lista
  // nova quando muda; ausente = nada mandado nesta conexão (vale lista vazia).
  const sentDestinations = porJogador.registrar('conexao', new Map<string, string>())
  // Por playerId: o pedido de ficha de quem chegou sem personagem, à espera do
  // mestre (no máximo um). Morre com a queda, a resposta, ou a ficha que chega.
  const pendingSeatClaims = porJogador.registrar('conexao', new Map<string, { requestId: string; tokenId: string }>())
  // Por playerId: quando o mestre disse "Não" ao último pedido de ficha dele.
  const lastSeatClaimDeniedAt = porJogador.registrar('jogador', new Map<string, number>())
  // Por clientId: a última lista de fichas livres enviada àquela conexão (JSON).
  // Por conexão, e não por jogador: quem reconecta tem tela nova.
  const lastSeatOptionsSent = porConexao.registrar('conexao', new Map<string, string>())
  // Por id de ficha secreta, escada secreta ou zona oculta: a quem o mestre
  // revelou ("Revelar para…"). Ausente = ninguém. O kick tira o jogador.
  const secretReveals = new Map<string, Set<string>>()
  // Por id de CENA da aventura: quem ganhou a planta pelo "Revelar planta
  // para…". Vale até o jogador chegar lá (e depois); "Esconder de novo" e o
  // kick tiram. Vive só nesta sessão, como o "Quem vê" dos pinos.
  const planGrants = new Map<string, Set<string>>()
  // Por pinId: quem recebeu o pino COM o texto (painel Pistas). Só entra pino
  // que saiu de verdade num recorte: o tamanho fica preso aos pinos reais, e o
  // `pin.read` de um id inventado nunca vira chave aqui. O kick tira o jogador.
  const pinReceived = new Map<string, Set<string>>()
  // Por pinId: quem abriu o cartão. Subconjunto de `pinReceived`.
  const pinRead = new Map<string, Set<string>>()
  // "!" CENÁRIO (P4): por pino, por jogador, lendo ou leu. Só nesta sessão; o kick tira o jogador.
  const cenarios = criarCenariosNaSessao()
  // Por id de teste secreto, na ordem em que o mestre pediu (a do Map). Até
  // `MAX_SECRET_CHECKS`: sai primeiro o encerrado ou já respondido por todos,
  // e só sem nenhum desses o mais antigo (encerrado, com aviso). O kick tira o jogador.
  const secretChecks = new Map<string, SecretCheckRecord>()
  // MINIGAME DE DANÇA: a dança ativa (uma por vez) e a última, para o painel.
  const dancaNoHost = criarDancaNoHost({ conexaoDe: (playerId) => players.get(playerId)?.clientId ?? null, randomId: () => randomId() })
  // MINIGAME FOGO NA FLORESTA: o incêndio ativo (um por vez) e o último, para o painel.
  const fogoNoHost = criarFogoNoHost({ conexaoDe: (playerId) => players.get(playerId)?.clientId ?? null, randomId: () => randomId() })
  // MINIGAME BOLHA D'ÁGUA: a partida ativa (uma por vez) e a última, para o painel.
  const bolhaNoHost = criarBolhaNoHost({ conexaoDe: (playerId) => players.get(playerId)?.clientId ?? null, randomId: () => randomId() })
  // MINIGAME ALAVANCA DA PONTE: a rodada ativa (uma por vez) e a última, para o painel. O relógio é o da sessão.
  const alavancaNoHost = criarAlavancaNoHost({ conexaoDe: (playerId) => players.get(playerId)?.clientId ?? null, randomId: () => randomId(), agora: () => now() })
  // MESA DE ALQUIMIA: a bancada aberta de cada jogador. O relógio é o da sessão.
  const alquimiaNoHost = criarAlquimiaNoHost({
    conexaoDe: (playerId) => players.get(playerId)?.clientId ?? null,
    randomId: () => randomId(),
    agora: () => now(),
    nomeDe: (playerId) => players.get(playerId)?.name ?? '',
    grupo: () => options.getAlquimiaDoGrupo?.(),
    desenhoDoFrasco: (forma, cor) => options.desenhoDoFrasco?.(forma, cor) ?? null,
  })
  // CASSINO: a peça aberta de cada jogador. Quem sorteia é o gerador do sistema; o teste injeta uma semente.
  const sorteioDoCassino = options.sorteioDoCassino ?? sorteioDoSistema
  // O prêmio é dito antes de alguém ganhar: o item de um verbete oculto vai como "Item desconhecido".
  const premioDoCassino = (itemId: string) => {
    const item = pecaDoAcervo(itemId)
    return item === null ? null : itemDoAcervoParaElas(item, itemId, options.getPreludio?.() ?? null)
  }
  const cassinoNoHost = criarCassinoNoHost({
    conexaoDe: (playerId) => players.get(playerId)?.clientId ?? null,
    nomeDe: (playerId) => players.get(playerId)?.name ?? '',
    randomId: () => randomId(),
    sorteio: sorteioDoCassino,
    pecaDoAcervo: premioDoCassino,
  })
  // KENO: a rodada de cada painel, com o relógio da sessão. Quem está em cada um é o cassino que diz.
  const kenoNoHost = criarKenoNoHost({
    agora: () => now(),
    randomId: () => randomId(),
    conexaoDe: (playerId) => players.get(playerId)?.clientId ?? null,
    quemJoga: () => cassinoNoHost.naRodada('keno'),
  })
  // BINGO: a rodada de cada globo. As cartelas e cada bola saem do mesmo gerador do cassino.
  const bingoNoHost = criarBingoNoHost({
    agora: () => now(),
    randomId: () => randomId(),
    sorteio: sorteioDoCassino,
    conexaoDe: (playerId) => players.get(playerId)?.clientId ?? null,
    nomeDe: (playerId) => players.get(playerId)?.name ?? '',
    quemJoga: () => cassinoNoHost.naRodada('bingo'),
  })
  // PACHINKO: a máquina de cada um. A semente de cada trecho sai do mesmo gerador, só depois de a força chegar.
  const pachinkoNoHost = criarPachinkoNoHost({
    agora: () => now(),
    sorteio: sorteioDoCassino,
    conexaoDe: (playerId) => players.get(playerId)?.clientId ?? null,
    quemJoga: () => cassinoNoHost.naRodada('pachinko'),
  })
  // MINIGAME DE PESCA: uma sessão por pino (a de agora ou a última), para o painel.
  const pescaNoHost = criarPescaNoHost({ conexaoDe: (playerId) => players.get(playerId)?.clientId ?? null, randomId: () => randomId() })
  // MINIGAME DE TIRO: uma barraca por pino (a de agora ou a última), com as tentativas de cada um.
  const tiroNoHost = criarTiroNoHost({ conexaoDe: (playerId) => players.get(playerId)?.clientId ?? null, randomId: () => randomId(), agora: () => now() })
  // JOGOS DE MESA: convites e partidas nas mesas do mapa, só na memória do host, com os motores do app (o teste injeta outro).
  const jogoDeMesaNoHost = criarJogoDeMesaNoHost({
    conexaoDe: (playerId) => players.get(playerId)?.clientId ?? null,
    randomId: () => randomId(),
    catalogo: options.jogosDeMesa ?? catalogoDosJogosDeMesa,
    conhece: (playerId, jogo) => paginaConhece(patchClients.get(players.get(playerId)?.clientId ?? '')?.jogosDeMesa, jogo),
    agora: () => now(),
  })
  /** O fim da partida de quem foi dispensado: o `dismissPlayer` só devolve sim/não, e a ponte envia logo depois. */
  const saidasDeMesaAEnviar: Outbound[] = []
  // BATALHA F1: o recorte da ordem dos turnos por conexão e os pedidos do jogador.
  // `paraOAliado` (net/fichaDoAliado.ts): o funil da lista do jogador (`paraOFio`), sem a lista de documentos do dono.
  const batalhaNoHost = criarBatalhaNoHost({ ponte: options.ponteDaBatalha, agora: () => now(), paraOFio: paraOAliado })
  // BATALHA DBT: o mesmo papel, com teto de pedidos, reqId e marca de efeito próprios.
  const batalhaDBTNoHost = criarBatalhaDBTNoHost({ ponte: options.ponteDaBatalhaDBT, agora: () => now() })
  // BROADCAST EM PARTES (O1): aviso de perigo de quem teve a tela adiada, por conexão; sai logo depois da tela dele.
  const avisosDepoisDaTela = new Map<string, Outbound[]>()
  // BATALHA F1 — por playerId: as fichas do último recorte que saiu para ele
  // (`snapshotFor`) e de que mapa. É o "o que a tela dele tem" da ordem dos
  // turnos: carta de ficha fora daqui não sai (Q1). O `sentViews` não serve
  // sozinho — a tela da entrada (`viewFor`) não passa por ele.
  const fichasDaTela = porJogador.registrar('kick', new Map<string, { mapId: string; fichas: readonly { id: string; name: string }[] }>())
  // O PASSO E A TELA DELE — por playerId: o mapa do último recorte que saiu
  // para ele (`snapshotFor`), por QUALQUER caminho: a entrada e o "olhar por
  // outra ficha" (`viewFor`), o broadcast e o reenvio (`viewIfChanged`, que o
  // troca pelo mesmo recorte com os arrays reaproveitados da tela anterior).
  // É o que ele está vendo: os objetos daqui dizem se a recusa do passo pode
  // ser "objeto" (`objetoNaTela`), e as paredes daqui são as que ele conhece
  // em batalha (`paredesDoRecorte`). O `sentViews` não serve, pelo mesmo
  // motivo de `fichasDaTela`: a tela da entrada não passa por ele, e ele é
  // esquecido para forçar a tela inteira. Este registro não decide envio
  // nenhum. Sem entrada = sem tela de cena: o passo responde como se ele não
  // visse nada (o lado que não conta nada).
  const telaDoJogador = porJogador.registrar('jogador', new Map<string, MapData>())
  // Quem recebeu `lobby.waiting` depois do último mapa: o cliente apagou o
  // cartão do teste secreto, então o próximo snapshot leva os pedidos de novo.
  const lostSecretCheckCard = porJogador.registrar('jogador', new Set<string>())
  // Por clientId: a última tela que a conexão recebeu (ver `SentView`).
  const sentViews = new Map<string, SentView>()
  // Por clientId: conexões que disseram (`view.patches`) que sabem aplicar `patch`, e o que leem nele.
  const patchClients = porConexao.registrar('conexao', new Map<string, LeituraDoPatch>())
  // Por clientId: o número de versão de cada conexão (R0.2b, `revPorConexao.ts`). A queda da TV não passa pelo
  // `porConexao`: o `disconnect` apaga o dela à mão.
  const revPorConexao = porConexao.registrar('conexao', criarRevPorConexao())
  const patchMinSnapshotLength = options.patchMinSnapshotLength ?? PATCH_MIN_SNAPSHOT_LENGTH
  // GENTE DE FUNDO (R0.2a) — por playerId: o número sorteado de cada figurante à vista dele (`net/vidaNoHost.ts`).
  // Morre com a tela da conexão: a página nova começa sem número nenhum.
  const numerosDaGente = porJogador.registrar('conexao', new Map<string, NumerosDaGente>())
  // R0.3: o que a vida já mandou a cada jogador (`net/vidaNoHost.ts`): some com a queda, como os números.
  const ondasMandadas = porJogador.registrar('conexao', new Map<string, ReadonlySet<number>>())
  const vidaFeita = porJogador.registrar('conexao', new Map<string, VidaFeita>())
  // RASTROS (`net/rastrosNoHost.ts`): os que saíram a cada jogador e a chave deles; some com a queda, como a vida.
  const rastrosFeitos = porJogador.registrar('conexao', new Map<string, RastrosFeitos>())
  // Por playerId: limite do `view.resync` (VIEW_RESYNC_MIN_INTERVAL_MS).
  const lastResyncAt = porJogador.registrar('kick', new Map<string, number>())
  // Por playerId: limite do aviso `view.rejected` ao mestre (VIEW_REJECTED_MIN_INTERVAL_MS).
  const lastViewRejectedAt = porJogador.registrar('kick', new Map<string, number>())
  // HOST RECALCULA SÓ A CENA QUE MUDOU — por playerId: com o que o último
  // recorte dele foi feito (`ViewInputs`). Ausente = o próximo broadcast
  // refaz. Raio e fichas entram na própria chave; quem mexe na memória dele
  // (revelar, esconder, viagem, recusa de edição) apaga a entrada, e o envio
  // que falhou para ele também (`sendFailed`).
  const lastViews = porJogador.registrar('recorte', new Map<string, ViewInputs>())
  // AGIR SOBRE UMA FICHA — por playerId: o pedido que espera o mestre (no
  // máximo um; morre com a conexão) e a hora do último pedido (sobrevive ao
  // disconnect, como o limite do sinal; só o kick apaga).
  const pendingTokenActions = porJogador.registrar('conexao', new Map<string, PendingTokenAction>())
  const lastTokenActionAt = porJogador.registrar('jogador', new Map<string, number>())
  // ENCONTRO MARCADO — por playerId: a espera ativa (no máximo uma). Sobrevive
  // ao disconnect (a ficha continua lá, esperando); o kick e ficar sem ficha apagam.
  const waits = new Map<string, PlayerWait>()
  // JOGADOR TRANCA — por cena (`MapData.id`, a chave da memória): o ferrolho
  // de cada porta (por id da parede) e a barra de cada pino de viagem. Estado
  // de jogo, como o pedido de passagem: vive na sessão, nunca no mapa do
  // mestre nem no disco. Só entra chave de parede/pino que existe na cena.
  const ferrolhos = new Map<string, Map<string, Ferrolho>>()
  const barras = new Map<string, Map<string, Barra>>()
  // Por playerId: a disputa na porta que espera o mestre (no máximo uma; morre com a conexão).
  const pendingBarDisputes = porJogador.registrar('conexao', new Map<string, PendingBarDispute>())
  // ZONA DE PERIGO: em que zona estava cada ficha de JOGADOR no último
  // broadcast, por cena (chave `sceneKey`). É daqui que sai "entrou agora".
  // Uma entrada por cena da aventura: não cresce além do número de cenas.
  const hazardSeen = new Map<string, Map<string, HazardEntry>>()
  // GATILHO DE ÁREA: a leitura anterior de cada cena (chave `sceneKey`) — quem
  // estava dentro de qual gatilho. Mesmo tamanho de `hazardSeen`.
  const triggerSeen = new Map<string, AreaTriggerPresence>()
  // ALARME PARA VÁRIAS CENAS: o alarme soando (no máximo um) e, por conexão,
  // o id do alarme que aquela tela mostra agora. É por clientId de propósito:
  // quem reconecta chega com tela limpa e precisa receber de novo.
  const alarmShown = new Map<string, string>()
  // CARAVANA: onde estava a caravana de cada mapa-mundi no último passo (chave
  // `sceneKey`). É por ele que se sabe QUAL ficha o mestre arrastou. Uma
  // entrada por cena com caravana: sai quando o grupo deixa a cena.
  const caravanAt = new Map<string, CaravanMemory>()

  return {
    visionOverrides, visionFactors, ownership, helperLoans, players, ferrolhos, barras, pinAudiences, seenPins, secretReveals,
    loans, memories, tokenMemories, placeCounters, currentScene, lastViews, toldScene, noteSceneOf, telaDoJogador, pendingTravels,
    enteredRooms, cluebooks, colecoesByPlayer, unseenLetters, notebooks, lastNoteByScene, pausedScenes, pausedSent, pendingNotes,
    planGrants, papeisDaSessao, peeks, casasAtLastCut, pinReceived, cenarios, fichasDaTela, sentViews, patchClients, revPorConexao,
    patchMinSnapshotLength, numerosDaGente, ondasMandadas, vidaFeita, rastrosFeitos, waits, dancaNoHost, awayPlayers, lostSecretCheckCard, secretChecks, alarmShown, byClient, triggerSeen,
    hazardSeen, tableKey, tableClients, telaDaMesaEnviada, pedidosDePersonagem, pedidosDoLivro, partesPorSistema, personagensEnviados,
    criadasEnviadas, batalhaNoHost, batalhaDBTNoHost, pinRead, lastViewRejectedAt, lastResyncAt, viajouNoVeiculo,
    lastPeekAt, lastLockAnswerAt, lastMarkAt, lastTravelRequestAt, lastTravelRequestByPlayer, lastCabineCallAt, pendingLetters,
    lastLetterAt, copyChatEntry, globalChat, sceneChats, chatRestoredIds, chatPace, chatSceneSent, chatGlobalSent, imagensSent,
    sussurrosDe, sussurrosNoMestre, sussurroPace, sussurroSent, lastSignal,
    lastDoorToggleAt, lastDiceRollAt, rollDie, laserWindows, medidaWindows, medidasNoMestre, laserRecipients, laserTableOrigins,
    pendingPointActions, lastPointActionAt, destinations, lastDestinationAt, sentDestinations, pendingDoors, lastDoorRequestAt,
    pendingHides, lastHideRequestAt, pendingItems, lastItemTakeAt, pendingPurchases, lastPurchaseAt, lastLeverAt,
    pendingBarDisputes, pedidosAoNpc, lastItemGiveAt, pendingTrades, lastCoinsGiveAt, lastPisoChangeAt, lastVehicleActionAt,
    lastTokenPhotoAt, lastTokenJeitoAt, lastViewSwitchAt, lastClueShowAt, lastMapShareAt, lastRouteShowAt, lastTokenActionAt, pendingTokenActions,
    openCalls, lastCallAt, pendingSeatClaims, lastSeatClaimDeniedAt, fogoNoHost, bolhaNoHost, alavancaNoHost, alquimiaNoHost, cassinoNoHost, kenoNoHost, bingoNoHost, pachinkoNoHost, sorteioDoCassino, premioDoCassino, pescaNoHost,
    tiroNoHost, jogoDeMesaNoHost, objetosEmJogo, puzzlesAbertos, vistasDoPuzzleEnviadas, semFolegoNasPortas, pecaDoAcervo, itemParaElas,
    documentoDaBiblioteca, ultimaLeituraEm, awayNotes, lastPartySent, pendingReturns, pendingSeats, pendingExploration, myNotes,
    lastMyNotesAt, parkedMyNotes, claimedSeats, lastSeatOptionsSent, caravanAt, saidasDeMesaAEnviar, avisosDepoisDaTela,
  }
}
