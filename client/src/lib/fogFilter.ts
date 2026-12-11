import type { Agua, CamadaId, Carimbo, ConcealZone, DoorState, Drawing, FloorPiece, HazardKind, LayerId, Light, MapData, MapLine, MapMarker, Periodo, Pin, PinCard, PinceladaDeTextura, PinExitLabel, Region, RegionPoint, Stair, Token, TokenAboard, TokenCompanion, TokenContract, TokenHealth, Wall, WatchAlert } from '../types/map'
import { PERIODO_PADRAO, cenaNoEscuro, lerPeriodo, luzAcesaNoPeriodo, salaEscura, visaoCheiaDoDia } from './periodo'
import { TETO_DA_LUZ_EM_VISOES_DO_DIA, luzDoCarimbo, luzDoObjeto, luzesDosCarimbos, raioDaLuzDoObjeto, raioDaLuzDosCarimbos } from './luzDoFogo'
import { luzesDosItens } from './luzDoItem'
import { cenaTemFogo, temParticulas } from './particulasDaCena'
import { cellCenter, cellKeyAt, cellRunRects, concealedPieces, unveiledCellsOf } from './concealBrush'
import { penhascosParaJogador } from './penhasco'
import { barrancoParaJogador } from './barranco'
import { abismosParaJogador } from './abismo'
import { abismosDoMapa } from './abismoPintado'
import { barrancoComMaterial } from './materialDoBarranco'
import type { Abismo } from '../types/map'
import { areaPassaPorParede, importadasParaJogador, texturasParaJogador } from './texturas'
import { comNeblinaPintada, neblinaParaJogador, temNeblina } from './neblina'
import { ambienteParaJogador, comAmbientePintado, temAmbiente } from './ambiente'
import { aguasParaJogador, chaveDoEscondido, moraEm } from './agua/recorte'
import { curvaGuardada } from './agua/forma'
import { aguasDaVisaoDoJogador } from './agua/comoChao'
import { foraDoChaoLivre } from './offFloor'
import { carimbosParaJogador, importadosParaJogador as importadosDosCarimbos } from './carimbos'
import { pegadaDoCarimbo, semCarimbosQueTapamEscondidos } from './carimbosQueBarram'
import { REVEAL_BRUSH_CELL } from './revealBrushCell'
import { isTokenPhotoData } from './tokenPhoto'
import { FALA_MAX_LETRAS } from './npcPatrol'
import { tokenAsSeenByPlayer, tokenPublicNameMode } from './tokenPublicName'
import { barraVistaPeloJogador, type BarrasParaJogador } from './vidaDaFicha'
import { lerAura } from './auras'
import { cenarioParaJogador, pinoParaLeitura } from './cenarioDoPino'
import { falasParaJogador } from './falasDoPino'
import type { LeiturasDoJogador } from '../types/cenarioEFalas'
import { ehImagemDaMesa } from './midia'
import type { FormasVisiveis } from './mudarFicha'
import { tokenConditionsOf } from './tokenConditions'
import { condicoesPropriasOf } from './condicoesProprias'
import { condicaoParaOJogador } from './condicoes/paraOJogador'
import type { PastilhasDasFichas, PastilhasDoToken } from './condicoes/pastilhas'
import { parseHexColor, selectedTokenColor, TOKEN_COLOR_DEFAULT } from './tokenColor'
import { carrierIdOf } from './carry'
import { driverOf, vehicleCarrying, vehicleOf } from './vehicle'
import { guardAlerts, tokenWatchOf } from './npcWatch'
import { exploredCellInside, isPointExplored, type Exploration } from './exploration'
import { pointInRing, signedArea } from './floorContour'
import { pieceBounds, pieceDistance, shapeCenter } from './floorSdf'
import { amostrasDoTerreno, semMaterial, temMaterial } from './terrenoDoChao'
import { LAYER_IDS } from '../types/map'
import { contextoDeCamadas, type ContextoDeCamadas } from './camadas/consulta'
import { camadasDoJogadorDoMapa } from './camadas/doJogador'
import { ehCamadaDeAntes, ehCamadaId, ehCamadaPadrao, soCamadasDeAntes } from './camadas/padrao'
import type { ItemPorTipo, TipoDeObjeto } from './camadas/padrao'
import { cacheDoRecorte, porReferencia } from './cacheDoRecorte'
import { stairCenterlineSamples, stairMidpoint } from './stairCurve'
import { blockReasonOf, isPinEscala, isPinIcon, isPinReadDistance, isPlayerSafePinImage, normalizarCorDoPino, passageOf } from './pins'
import type { MinigameVisivel } from '../minigames/tipos'
import { recorteDoMinigame } from '../minigames/registro'
import { desafiosDo, pinosDosDesafios } from './desafios'
import { papeisNoChao, type PapeisDosDocumentos } from '../documentos/recorte'
import { CLUE_TITLE_ONLY_IMAGE, clampClueText, clueTitleFrom } from './clues'
import { propPlayerImage, propPlayerLabel } from './propPlayerLook'
import { exitLabelsOf, exitPassageOf, isArrivalOnly, isExitPassage, travelExitsOf, unreadExitLabels, type OneWayExits } from './pinTravel'
import { publicLockOf } from './pinLock'
import { cabineNaParada, type CabineDeTransporte } from './cabine'
import { withoutAttachment } from './lightAttachment'
import { parseTransicao } from '../transicoes/catalogo'
import { parseCenario } from '../cenario/catalogo'
import { marcaParaJogador } from './marcas'
import { mobiliaParaJogador, vistaDosMoveisParaJogador } from './mobilia'
import { amostrasAoLongoDoMuro, amostrasDaCercaCurva } from './cercaCurva'
import { itemOfPin, readCarriedItems } from './items'
import { alcancaPino } from '../regras/alcance'
import { estaCongelada } from '../regras/congelado'
import { semAsPecasDoEfeito } from './leituraDoItem'
import { itemDoBrilho, itemDoObjeto, itemParaJogador } from './itemNoMapa'
import { abrivelParaJogador } from './conteudoDoObjeto'
import { estatuasQueAndam } from '../puzzles/estatuas/estatuasQueAndam'
import { readMoedas } from './troca'
import { lojaParaJogador } from './loja'
import { keyForPin } from './doorKey'
import { fechaduraParaOJogador } from './fechaduras/fechadura'
import { computeVisibility, hasLineOfSight, visionSegments, wallLetsSightThrough, type Segment } from './visibility'
import { isDoorPassable } from './collision'
import { closeIfLocked } from './doorLock'
import { DOOR_REACH_CELLS, distanceToWall, tokenRadiusOf, tokenReachesDoor } from './doorReach'
import { DARK_SIGHT_CELLS, darkVision, type Darkness } from './darkness'
import { ancestorsOf, NESTING_TOLERANCE, pointInPolygonInclusive, pointOnPolygonBorder, subtreeIds } from './roomNesting'
import { roomHasRoof, roomIsComodo } from './roomOps'
import { comPiso, editandoUmPiso, ehPiso, mapaDoPiso, pisoDe } from './pisos'
import { cobertasDoPisoDeCima } from './abrigoDoAmbiente'
import { rotatePointAround, rotationTrig } from './roomRotation'
import { clampRoomText, hasEnterText } from './roomText'
import { hazardRooms, hazardsOf, obscuringRoomRings, visionRadiusAt, type PlayerHazard } from './hazards'
import { perigosParaJogador } from './perigo'
import { cleanPublicSceneName } from './adventure'
import type { DiceRollEntry, HostDiceRoll } from './dice'
import { caravanMembers, caravanPoint, caravanTokenFor, isWorldMap } from './caravan'
import { coresDosPinos } from './marcadorDeContinente'
import { ceuDasNuvensDoRecorte } from './nuvens'
import { SIGNAL_NEUTRAL_COLOR } from './signals'
import { triggersWithRegions, type PlayerAreaTrigger } from './areaTriggers'
import { noiseDirection, type NoiseDirection } from './noise'
import { setaDoAbalo, type AbaloSeta } from './abalo'
import { faceRangeCellsOrNull, isFaceInReach, tokenAsVulto } from './tokenVulto'
import { clampDaVista, clipRingToCircle, clipSegmentToCircle, isDaVista, type Espiada, type EspiadaParede } from './espiar'
import { fichaDoLadoAlcanca, type LadoDaPorta } from './ferrolho'
import { espessuraDoMaterial, ladosDoObjetoNaParede, paredeComMaterial, paredesQueSeguram, presoNaParede, type ParedeQueSegura } from './faixasDaParede'
import { alcancePeloObjeto, construcoesQueContem, contornoDaConstrucao, objetoTapaVisao, type AlcancePeloObjeto } from './obstaculosDeObjeto'
import { ehConstrucao } from './mobilia/construcoes'

/** Lista vazia de objetos: a visão sem construção que tape (`mapaDaVisao`). */
const SEM_PROPS: MapData['props'] = []
/** Nenhuma tinta: a visão de quem tem a camada Terreno escondida (`texturasDaVisao`). */
const SEM_TEXTURAS: PinceladaDeTextura[] = []

/**
 * Recorte do mapa que um jogador pode receber. Tudo que sai daqui vai pela
 * rede: item fora da visão precisa estar AUSENTE, não só escondido no render.
 * A planta (chão, estilo, moldura, fundo, paredes sem porta) vai inteira por
 * decisão do usuário; entidades dinâmicas só aparecem dentro da visão de pelo
 * menos um token do jogador. Camada oculta pelo mestre (`hiddenLayers`) não
 * sai, e caminho de arquivo local (fundo, imagem de token e de prop) também
 * não: o jogador não abre caminho do disco do mestre.
 */

/** Folga da caixa envolvente do anel de visão, em px de mundo; muito acima do erro de arredondamento. */
const BBOX_SLACK = 1e-3

/**
 * Raio de visão do jogador: um número vale para todas as fichas dele; a
 * função dá o raio de CADA ficha (a emprestada enxerga com o raio do dono,
 * não com o de quem a joga).
 */
export type VisionRadius = number | ((tokenId: string) => number)

/**
 * NOITE NA CENA (Luz L2): o raio de cada ficha numa cena que está à noite
 * (`periodoDaCena`). Além do raio do período, o claro das luzes na linha de
 * visão chega, como numa cena escura (`darkVision`). Viaja junto do raio
 * porque é ele que todo recorte do host recebe (`tokenRadiusIn`): snapshot,
 * porta, item, tela da mesa — nenhum esquece a noite.
 */
export interface RaioDaNoite extends RaioDoPeriodo {
  readonly noite: true
  readonly periodo: 'noite'
}

/**
 * O PERÍODO DA CENA (Luz L3) também viaja no raio, pelo mesmo motivo: a luz
 * que acende sozinha (`Light.acesaEm`) só conta no período da cena, e todo
 * recorte do host já recebe o raio. Raio sem marca = período de
 * `periodoDaCena` sem sessão (o fixo da cena, ou dia).
 */
export interface RaioDoPeriodo {
  (tokenId: string): number
  readonly periodo: Periodo
}

/** Marca o raio de cada ficha como o de uma cena à noite. */
export function raioDaNoite(raio: (tokenId: string) => number): RaioDaNoite {
  return Object.assign((tokenId: string) => raio(tokenId), { noite: true as const, periodo: 'noite' as const })
}

/** Marca o raio de cada ficha com o período da cena (`periodoDaCena`); a noite liga o escuro (`raioDaNoite`). */
export function raioDoPeriodo(raio: (tokenId: string) => number, periodo: Periodo): RaioDoPeriodo {
  if (periodo === 'noite') return raioDaNoite(raio)
  return Object.assign((tokenId: string) => raio(tokenId), { periodo })
}

function ehRaioDaNoite(raio: VisionRadius): boolean {
  return typeof raio === 'function' && 'noite' in raio && raio.noite === true
}

/** O período marcado no raio; sem marca (ou marca torta), `undefined`. */
function periodoDoRaio(raio: VisionRadius): Periodo | undefined {
  return typeof raio === 'function' && 'periodo' in raio ? lerPeriodo(raio.periodo) : undefined
}

/**
 * CEGUEIRA (característica da ficha, protótipo aprovado em 23/11/2026): as
 * fichas cegas viajam no raio, como o período, porque todo recorte do host já
 * o recebe (`tokenRadiusIn`). O recorte divide o raio delas por 2 (`radiusOf`)
 * e manda como onda quem está até o raio normal e não saiu (`PlayerMapView.ondas`).
 */
export interface MarcaDaCegueira {
  readonly cegas: ReadonlySet<string>
}

/** Marca no raio as fichas cegas. Muda e devolve a própria função: só para o raio recém-montado. */
export function comCegueira<F extends (tokenId: string) => number>(raio: F, cegas: ReadonlySet<string>): F & MarcaDaCegueira {
  return Object.assign(raio, { cegas })
}

/** As fichas cegas marcadas no raio; sem marca (ou marca torta), nenhuma. */
const NENHUMA_CEGA: ReadonlySet<string> = new Set()

function cegasDoRaio(raio: VisionRadius): ReadonlySet<string> {
  if (typeof raio !== 'function' || !('cegas' in raio) || !(raio.cegas instanceof Set)) return NENHUMA_CEGA
  const cegas = new Set<string>()
  for (const id of raio.cegas.values()) if (typeof id === 'string') cegas.add(id)
  return cegas
}

/**
 * LUZ QUE ACENDE SOZINHA (Luz L3): o mapa só com as luzes acesas no período
 * da cena do grupo (`luzAcesaNoPeriodo`). Vai ANTES de toda regra: a luz
 * apagada no período não ilumina, não revela ficha, não sai nem como ponto
 * de longe — como se não existisse. Nada apagado: o MESMO mapa (cache).
 */
function soLuzesAcesas(map: MapData, viewers: readonly GroupViewer[]): MapData {
  const periodo = viewers.map((viewer) => periodoDoRaio(viewer.visionRadius)).find((p) => p !== undefined)
  const lembrado = comLuzesDosItens.get(map)
  if (lembrado !== undefined && lembrado.periodo === periodo) return lembrado.mapa
  const acesas = map.lights.filter((l) => luzAcesaNoPeriodo(l, map, periodo))
  // ITEM QUE ILUMINA (`lib/luzDoItem.ts`): a luz do item no chão e da vaga acesa entra aqui, antes do
  // piso e de toda regra de baixo — a "Cena escura", o teto, a zona e a ficha que leva valem para ela.
  const dosItens = luzesDosItens(map, { doJogador: true })
  if (dosItens.length === 0) return acesas.length === map.lights.length ? map : { ...map, lights: acesas }
  const mapa = { ...map, lights: [...acesas, ...dosItens] }
  comLuzesDosItens.set(map, { periodo, mapa })
  return mapa
}

/**
 * ITEM QUE ILUMINA: o mapa com as luzes dos itens, lembrado pelo mapa do mestre
 * (e o período). Sem isto cada recorte seria um mapa novo, e as caches que vêm
 * depois pela identidade do mapa (`mapaDoPiso`) refariam tudo a cada jogador.
 */
const comLuzesDosItens = new WeakMap<MapData, { periodo: Periodo | undefined; mapa: MapData }>()

export interface PlayerMapView {
  map: MapData
  vision: RegionPoint[][]
  /** Portas dentro da visão atual: saíram com o estado real e o chamador deve lembrá-lo. */
  visibleDoorIds: string[]
  /**
   * Pinos do recorte dentro da visão ATUAL. O resto do recorte saiu só por
   * explorado (névoa): estado vivo dele (a barra do jogador) não pode chegar,
   * senão denuncia quem está lá. O chamador lembra o estado dos que estão aqui.
   */
  visiblePinIds: string[]
  /**
   * Polígonos das zonas ocultas ativas (`revealed === false`). O jogador pinta
   * preto por cima e o chamador não marca explorado em célula que toque neles.
   * Só a geometria sai: nome e id da zona ficam no mestre. Zona com pedaço
   * revelado pelo pincel sai em várias peças, sem o pedaço que o jogador vê
   * (`lib/concealBrush.ts`).
   */
  concealed: RegionPoint[][]
  /**
   * Zonas ocultas ativas: o chamador não marca explorado em célula que toque
   * nelas, e NÃO guarda o contorno do anel de visão que encosta nelas. A sala
   * secreta fechada NÃO entra (caça de 12/11/2026, N3): ao vivo ela é chão
   * vazio para o jogador, e fora daqui a memória a lembra igual — antes ela
   * virava um buraco preto com o formato exato dela. Quem a protege é o
   * recorte (nada de dentro dela sai, nem pelo explorado) e
   * `closedSecretRooms`. NÃO sai pela rede.
   */
  blocked: RegionPoint[][]
  /**
   * TETO DE CONSTRUÇÃO — polígonos das salas de teto FECHADO para este jogador.
   *
   * Separado de `blocked` DE PROPÓSITO, e a separação é a feature: o contorno
   * de um prédio não é segredo (ele já sai desenhado em `map.regions`), então
   * ele não pode entrar no balde que faz `rememberRing` jogar fora o anel de
   * visão inteiro. O que o teto veta é só a GRADE de células: o chamador apaga
   * as células cobertas por estes polígonos depois de marcar
   * (`forgetInside`, `lib/exploration.ts`), e é isso que apaga da memória do
   * jogador o interior que ele percorreu enquanto o teto estava aberto.
   */
  roofs: RegionPoint[][]
  /**
   * ZONA DE PERIGO — só o que este jogador ENXERGA agora: tipo e polígono de
   * cada sala tomada que está na visão dele. Perigo é coisa que se move, então
   * vale a regra das entidades dinâmicas (visão atual, nunca o explorado).
   * Nunca o id da zona nem o da sala; `map.hazards` do recorte não existe.
   */
  hazards: PlayerHazard[]
  /**
   * ZONA DE PERIGO — perigos das salas onde está uma ficha deste recorte, se
   * o mestre não esconde a sala (secreta, zona oculta, teto). Visível ou não.
   * NÃO sai pela rede: é o que o host consulta para mandar "Você entrou no
   * fogo" sem contar o tipo de um perigo escondido.
   */
  hazardsHere: { tokenId: string; kind: HazardKind }[]
  /**
   * GATILHO DE ÁREA — só o que o mestre REVELOU, e só na área que o jogador
   * já conhece (a região saiu neste recorte): tipo e polígono. Anotação
   * estática, então vale o explorado, como a própria região. Nunca o id do
   * gatilho nem o da região; `map.gatilhos` do recorte não existe.
   */
  gatilhos: PlayerAreaTrigger[]
  /**
   * TEXTO DA SALA — ids das Salas COM texto de entrada em que uma ficha do
   * jogador está agora, estritamente dentro, e que ele pode ler (a Sala saiu
   * no recorte, fora de teto fechado e de zona oculta, e a ficha não está em
   * zona oculta nem em sala secreta). O chamador compara com as que ele já
   * visitou para mandar o cartão só na primeira entrada. Não sai pela rede.
   */
  occupiedRooms: string[]
  /**
   * DENTRO DA SALA SECRETA — ids das salas secretas que uma ficha do jogador
   * ocupa agora, estritamente dentro, e que por isso abriram para ELE. O
   * chamador as guarda como descobertas por este jogador e as devolve em
   * `discoveredSecretRooms`: a sala continua no mapa lembrado dele depois que
   * ele sai. Não sai pela rede.
   */
  occupiedSecretRooms: string[]
  /**
   * SALA SECRETA NA MEMÓRIA (caça de 12/11/2026, N3) — as salas secretas
   * FECHADAS para este jogador neste recorte (id e polígono) e as ABERTAS
   * para ele (ficha dentro ou já descoberta). A memória marca por cima da
   * fechada como chão vazio (é o que a visão mostra dela), e o recorte
   * responde "não explorado" lá dentro. O chamador guarda as fechadas e, no
   * recorte em que uma deixa de estar fechada (abriu, deixou de ser secreta ou
   * sumiu), apaga da memória o lugar dela antes de marcar: o interior nasce
   * PRETO, nunca lembrado. NÃO saem pela rede (o polígono é o formato dela).
   */
  closedSecretRooms: SalaSecreta[]
  openSecretRooms: SalaSecreta[]
  /**
   * VER PELA PORTA ABERTA — a espiada deste jogador, ou `null` quando ninguém
   * dele está no vão de uma porta aberta de prédio de teto fechado. Sai pela
   * rede (`snapshot.peek`): a tela recorta o telhado desses prédios pela visão
   * de quem espia. Não traz nada novo — as ids são de prédios que já saíram em
   * `map.regions`, e a visão é a mesma que já vai em `vision`.
   */
  peek: RoofPeek | null
  /**
   * MEMÓRIA POR FICHA — a visão de CADA ficha que é olho do jogador (a mesma
   * enviada, sem o pedaço do pincel) e as portas que o anel dela vê. O host
   * grava isso na memória da ficha (`net/hostSession.ts`). Não sai pela rede:
   * juntas, elas dizem qual ficha viu o quê.
   */
  eyes: PlayerEye[]
  /**
   * CÔMODO LEMBRADO — os cômodos (`RoomMeta.comodo`) que este jogador CONHECE
   * neste recorte: vistos agora (ficha dentro, ou olhando para dentro pela
   * porta), já lembrados (`seenRooms`) ou com o interior já explorado. O
   * chamador guarda os ids para devolvê-los em `seenRooms` e marca o polígono
   * INTEIRO no explorado — é isso que levanta a névoa do cômodo todo, e não só
   * do pedaço que a linha de visão alcançou. Não sai pela rede.
   *
   * `roomsInside`: polígonos das Salas DENTRO do cômodo que a lembrança dele
   * não cobre — prédios de teto (abertos OU fechados) que encostam no cômodo
   * e não o contêm, e Salas sem teto aninhadas nele (o quarto dentro da
   * casa). O chamador os bloqueia ao marcar o cômodo: senão o contorno
   * lembrado cobriria a Sala de dentro, e a memória entregaria o interior dela
   * (o quarto atrás da porta trancada, a casa quando o teto abrisse).
   */
  rememberedRooms: { id: string; points: RegionPoint[]; roomsInside: RegionPoint[][] }[]
  /**
   * Cômodos ainda NÃO vistos que ficam DENTRO de um cômodo lembrado (a
   * despensa no canto da sala). O chamador não marca explorado em célula que
   * toque neles ao marcar os lembrados: sem isso o polígono da sala levantaria
   * a névoa da despensa junto. O vizinho de parede não entra: a marcação só
   * pega célula inteira dentro do lembrado, e bloqueá-lo deixaria escura a
   * faixa colada na parede comum. Não sai pela rede.
   */
  unseenInsideRemembered: RegionPoint[][]
  /**
   * CONE PELO VÃO — retângulos de célula que o cone abre no chão do prédio de
   * teto fechado (janela, grade, "Espiar"), para o chamador desenhar como
   * vista sem virar memória: `forgetInside` apaga o que fica dentro do
   * prédio depois de marcar. Vazio sem prédio de teto fechado nem cone.
   */
  glimpses: RegionPoint[][]
  /**
   * A memória da planta DEPOIS deste recorte: o que está na visão agora entra
   * (versão atual), o que o jogador viu mudar ou sumir sai, o que o mestre
   * esconde item a item (oculto, secreto) sai; camada escondida fica guardada,
   * sem sair. O chamador guarda para o próximo recorte. Sem `remembered` na
   * entrada, volta só com o que está à vista agora.
   */
  plan: PlanMemory
  /**
   * PORTAS POR ATRAVESSAR — ids das portas que SAÍRAM neste recorte (como
   * porta) com um dos lados ainda na névoa para este jogador: nem visto agora,
   * nem explorado, nem dentro de cômodo lembrado. Lugar que o mestre esconde
   * (sala secreta, zona oculta, teto fechado, cômodo não visto) conta como
   * névoa, então a marca só repete o que a tela dele já mostra. SAI pela rede
   * (`snapshot.porAtravessar`, `net/hostSession.ts`).
   */
  portasPorAtravessar: string[]
  /**
   * QUEDA DO ALCANCE (peça D das sombras): o olhar de cada ficha dele e quais
   * anéis de `vision` são desse olhar (`olharesDaVisao`). Ausente = nenhuma
   * ficha dele com anel de olho. SAI pela rede (`snapshot.olhares`).
   */
  olhares?: OlharDaVisao[]
  /**
   * CEGUEIRA (característica da ficha): o centro de cada ficha que um olho
   * cego dele SENTE e não vê — até o raio normal do olho, de centro a centro,
   * atrás de parede inclusive. Só a posição, arredondada, em ordem de posição
   * e sem repetida: nunca id, nome, retrato, tamanho ou cor. Ausente = nenhum
   * olho cego, ou ninguém na faixa. SAI pela rede (`snapshot.ondas`).
   */
  ondas?: RegionPoint[]
  /**
   * QUEM PODE OUVIR (auditoria de 16/11/2026): ids dos "?" com lista própria
   * que passaram por TODA regra do pino ("Quem vê", oculto, secreto, camada,
   * zona oculta, sala secreta, teto, névoa) e saíram vazios porque nenhuma
   * entrada é dele ainda (desde 16/11/2026 o marcador sai). É o que o "Dizer
   * agora" a todos alcança. NÃO SAI pela rede. Ausente = nenhum.
   */
  perguntasCaladas?: string[]
}

/**
 * QUEDA DO ALCANCE (peça D das sombras da caça de 12/11/2026, S4b; protótipo
 * aprovado em `docs/design/sombras/prototipo-sombras.html`): a tela do jogador
 * escurece os últimos 30% do alcance de cada olhar, e só os anéis do OLHO. Os
 * anéis de luz (lampião, fogo, sala escura acesa), as frestas e os vislumbres
 * não caem: o claro de uma luz além do raio continua aceso.
 *
 * Não revela nada: o centro é o da ficha DELE (que ele já tem no recorte), o
 * raio é o do anel que ele já recebe, e os índices só dizem quais anéis que
 * ele já tem são do olho.
 */
export interface OlharDaVisao {
  /** O centro da ficha, em px de mundo. */
  x: number
  y: number
  /** O alcance do olho, em px de mundo: o raio da ficha; na cena escura, o do anel de perto. */
  raio: number
  /** Índices, em `vision`, dos anéis deste olho. */
  aneis: number[]
}

/** Folga, em px de mundo, para o anel do olho caber no alcance (o contorno sai arredondado). */
const FOLGA_DO_ANEL_DO_OLHO_PX = 1

/** O alcance do olho de uma ficha: o raio dela; na cena escura, o do anel de perto (`darkVision`). */
export function raioDoOlho(raio: number, darkness: Darkness | null): number {
  return darkness !== null && darkness.sceneDark ? Math.min(raio, darkness.cell * DARK_SIGHT_CELLS) : raio
}

/**
 * Os olhares das fichas dele. `aneisPorFicha` tem o mesmo índice de `fichas`
 * e, achatado, é o começo de `vision` (o que vem depois, frestas e vislumbres,
 * é luz). De cada ficha, só o PRIMEIRO anel pode ser do olho: sem escuro é o
 * único; com escuro (`darkVision`) é o de perto ou a visão de sempre, e os de
 * luz vêm depois. Ele só conta se couber inteiro no alcance: é o que separa o
 * olho de um anel de luz quando o de perto não saiu.
 *
 * Fica de fora, como luz (sem queda, como era): o claro de fora das salas
 * escuras numa cena clara (`fillFromSeeds`), que `darkVision` devolve misturado
 * aos anéis de luz. Separar esse precisa de `lib/darkness.ts` dizer quantos
 * anéis são do olho.
 */
export function olharesDaVisao(fichas: readonly Token[], aneisPorFicha: readonly (readonly RegionPoint[][])[], alcanceDe: (ficha: Token) => number): OlharDaVisao[] {
  const olhares: OlharDaVisao[] = []
  let inicio = 0
  fichas.forEach((ficha, i) => {
    const aneis = aneisPorFicha[i]
    const primeiro = aneis[0]
    const raio = alcanceDe(ficha)
    const cabe = (p: RegionPoint): boolean => Math.hypot(p.x - ficha.x, p.y - ficha.y) <= raio + FOLGA_DO_ANEL_DO_OLHO_PX
    if (primeiro !== undefined && primeiro.length >= 3 && Number.isFinite(raio) && raio > 0 && primeiro.every(cabe)) {
      olhares.push({ x: ficha.x, y: ficha.y, raio, aneis: [inicio] })
    }
    inicio += aneis.length
  })
  return olhares
}

/**
 * VER PELA PORTA ABERTA DE PRÉDIO FECHADO. O teto continua fechado; só o cone
 * que passa pela porta aberta, visto por quem está no vão, fica à vista.
 */
export interface RoofPeek {
  /** Prédios de teto fechado espiados agora, todos presentes em `map.regions`. */
  roofIds: string[]
  /** A visão enviada de cada ficha que está no vão: é o recorte do telhado. */
  vision: RegionPoint[][]
}

/** O que uma ficha vê agora: anel de visão e portas dentro dele. */
export interface PlayerEye {
  tokenId: string
  vision: RegionPoint[]
  doorIds: string[]
}

/**
 * Quanto a amostra do anel de visão precisa estar DENTRO do cômodo, em px de
 * mundo, para contar como "olhou para dentro". O anel de quem está na sala ao
 * lado encosta na parede comum — em cima da borda do cômodo vizinho, com o
 * erro de arredondamento da intersecção —, e isso não é ver o vizinho.
 */
const SEEN_INSIDE_DEPTH = 2

interface BoxedRoom extends Box {
  id: string
  points: RegionPoint[]
}

function boxRooms(regions: readonly Region[]): BoxedRoom[] {
  return regions.flatMap((r) => {
    const box = boxOf(r.points)
    return box === null ? [] : [{ id: r.id, points: r.points, ...box }]
  })
}

/** Ponto ESTRITAMENTE dentro do cômodo: em cima da parede (com `depth` de folga) ainda é fora. */
function inRoomStrictly(room: BoxedRoom, p: RegionPoint, depth: number = NESTING_TOLERANCE): boolean {
  return (
    p.x >= room.minX &&
    p.x <= room.maxX &&
    p.y >= room.minY &&
    p.y <= room.maxY &&
    pointInPolygonInclusive(p, room.points) &&
    !pointOnPolygonBorder(p, room.points, depth)
  )
}

/** Ponto dentro da Sala OU em cima da parede dela (a folga de `pointInPolygonInclusive`): na dúvida, é da Sala de dentro. */
function inRoomInclusive(room: BoxedRoom, p: RegionPoint): boolean {
  return (
    p.x >= room.minX - NESTING_TOLERANCE &&
    p.x <= room.maxX + NESTING_TOLERANCE &&
    p.y >= room.minY - NESTING_TOLERANCE &&
    p.y <= room.maxY + NESTING_TOLERANCE &&
    pointInPolygonInclusive(p, room.points)
  )
}

/**
 * Algum vértice do anel de visão, ou o meio de alguma aresta dele, cai DENTRO
 * do cômodo. O meio da aresta é o que pega a porta: o cone que entra pela
 * porta pode ter todos os vértices EM CIMA das paredes do corredor (batente e
 * parede do fundo), mas a aresta entre eles atravessa o corredor por dentro.
 */
function ringReachesInto(ring: readonly RegionPoint[], room: BoxedRoom, counts: (p: RegionPoint) => boolean): boolean {
  const n = ring.length
  for (let i = 0; i < n; i += 1) {
    const a = ring[i]
    const b = ring[(i + 1) % n]
    const mid = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }
    if (inRoomStrictly(room, a, SEEN_INSIDE_DEPTH) && counts(a)) return true
    if (inRoomStrictly(room, mid, SEEN_INSIDE_DEPTH) && counts(mid)) return true
  }
  return false
}

/** Zonas ocultas ativas (`?? []`: mapa montado fora do deserializeMap pode vir sem o campo). */
function activeConcealZones(map: MapData): ConcealZone[] {
  return (map.concealZones ?? []).filter((z) => !z.revealed && z.points.length >= 3)
}

/**
 * Polígonos INTEIROS das zonas ocultas ativas — inclusive o pedaço que o
 * pincel revelou. É o que a memória respeita (`blocked`, "Revelar planta"): o
 * pincel mostra o corredor enquanto o jogador o vê, mas não vira explorado.
 */
function activeConcealRings(map: MapData): RegionPoint[][] {
  return activeConcealZones(map).map((z) => z.points.map((p) => ({ x: p.x, y: p.y })))
}

/** Zona ativa pronta para o teste de ponto: anel com caixa e as células que o pincel revelou. */
interface ActiveZone extends BoxedRing {
  unveiled: ReadonlySet<string>
}

/**
 * Área "Oculta para jogadores": TODA região secret, Sala ou região comum
 * (levantamento de 25/11/2026, Nº 7). A região comum marcada escondia só o
 * desenho, e as fichas, objetos, chão e luzes de dentro iam ao jogador; agora
 * segue o caminho da Sala secreta inteiro (some com o que tem dentro e abre
 * para quem entra ou já descobriu).
 */
function secretRoomsOf(map: MapData): MapData['regions'] {
  return map.regions.filter((r) => r.secret === true)
}

/** Todo vértice com coordenada finita e polígono com área: sem isso não dá para decidir nada. */
function isUsablePolygon(points: readonly RegionPoint[]): boolean {
  return points.length >= 3 && points.every((p) => Number.isFinite(p.x) && Number.isFinite(p.y))
}

/**
 * Sala com TETO DE CONSTRUÇÃO ligado (`RoomMeta.roof`). Ligado é do mapa; se o
 * teto está aberto ou fechado é por JOGADOR, e isso se decide em
 * `filterMapForPlayer` (token dele dentro do polígono).
 *
 * `regions` vem de fora (e não de `map.regions`) porque o recorte do jogador
 * respeita `hiddenLayers`: com a camada Salas escondida NENHUMA região sai, e
 * um teto ali viraria buraco — interior apagado e silhueta nenhuma no lugar.
 */
function roofRoomsOf(regions: readonly Region[]): Region[] {
  return regions.filter((r) => roomHasRoof(r.room))
}

/**
 * AMBIENTE (`lib/abrigoDoAmbiente.ts`): os ids das salas do recorte que são
 * secas para este jogador — teto de construção ABERTO para ele (fechado vai
 * como silhueta, e a chuva bate no telhado) ou cômodo que ele já recebeu.
 * Decide pelo mapa do mestre (o recorte não leva o `comodo`), mas só entre as
 * salas que o recorte manda. `undefined` = nenhuma.
 */
function salasSecasDoRecorte(doMapa: readonly Region[], doRecorte: readonly Region[], tetosFechados: ReadonlySet<string>): string[] | undefined {
  const doMestre = new Map(doMapa.map((r) => [r.id, r]))
  const ids = doRecorte
    .filter((r) => {
      const original = doMestre.get(r.id)
      if (original === undefined || r.points.length < 3) return false
      if (roomIsComodo(original.room)) return true
      return roomHasRoof(original.room) && !tetosFechados.has(r.id)
    })
    .map((r) => r.id)
  return ids.length > 0 ? ids : undefined
}

/**
 * CAMADAS NO RECORTE (`lib/camadas/consulta.ts`): o que sai para o jogador
 * passa pelo olho "Jogadores veem" da camada do item — a escolhida, se existe;
 * senão a padrão do tipo. Mapa de antes sem `ocultasDoJogador` responde pela
 * lista `hiddenLayers` de sempre (Chão segue Salas, Desenhos segue Anotações).
 *
 * O host decide por aqui tudo o que é de ficha do jogador (a própria, troca e
 * oferta, trocar a vista, quem vai junto no "(N)", sinal e laser): o olho do
 * MESTRE (`visibleTokens(..., hiddenLayers)`) deixaria passar a ficha que o
 * mestre esconde só dos jogadores. `tokens` é um subconjunto de `map.tokens`
 * quando quem chama já filtrou.
 */
export function fichasNaCamadaDoJogador(map: MapData, tokens: readonly Token[] = map.tokens): Token[] {
  const camadas = contextoDeCamadas(comCamadaApagadaOcultaDoJogador(map))
  return tokens.filter((t) => camadas.jogadorVeItem('ficha', t))
}

/**
 * OBJETO QUE BARRA A PASSAGEM (`lib/obstaculosDeObjeto.ts`): o teste do objeto
 * que o host NÃO pode usar como obstáculo para o jogador, porque o recorte
 * nunca o entrega e a recusa "Objeto no caminho" contaria que ele existe:
 * - o de camada que os jogadores não veem (o olho "Jogadores veem", com a
 *   camada apagada a 0%, como em `fichasNaCamadaDoJogador`);
 * - o que tem qualquer amostra da silhueta (`propSamplePoints`, a mesma conta
 *   do recorte) em zona oculta ativa ou em sala secreta (`playerHiddenRings`).
 * `hidden` e `secret` do próprio objeto ficam com `objetoBarraPassagem`. O
 * teto fica de fora, como em `playerHiddenRings`: a sala com teto é lugar onde
 * a ficha entra andando, e o que há nela segura o passo como a parede dela.
 * As contas do mapa são feitas uma vez; o teste devolvido serve ao passo inteiro.
 */
export function objetoEscondidoDosJogadores(map: MapData): (prop: MapData['props'][number]) => boolean {
  const camadas = contextoDeCamadas(comCamadaApagadaOcultaDoJogador(map))
  const aneis = playerHiddenRings(map).filter((anel) => anel.length >= 3)
  return (prop) => !camadas.jogadorVeItem('objeto', prop) || (aneis.length > 0 && propSamplePoints(prop).some((p) => aneis.some((anel) => pointInRing(p, anel))))
}

/**
 * CARIMBO QUE BARRA A PASSAGEM (`lib/carimbosQueBarram.ts`), no molde do objeto
 * acima (auditoria de 16/11/2026): o carimbo que o host NÃO pode usar para
 * segurar o passo do jogador, porque o recorte (`carimbosParaJogador`) nunca o
 * entrega e a recusa "Objeto no caminho" contaria que ele existe:
 * - o de camada que os jogadores não veem (com a camada apagada a 0%);
 * - o que tem o pé (`x`, `y`, o ponto que o recorte pergunta) em zona oculta
 *   ativa ou em sala secreta (`playerHiddenRings`).
 * O teto fica de fora, como no objeto: a árvore sob o teto fechado segura o
 * passo como a parede da sala. As contas do mapa são feitas uma vez.
 */
export function carimboEscondidoDosJogadores(map: MapData): (carimbo: Carimbo) => boolean {
  const camadas = contextoDeCamadas(comCamadaApagadaOcultaDoJogador(map))
  const aneis = playerHiddenRings(map).filter((anel) => anel.length >= 3)
  return (carimbo) => !camadas.jogadorVeItem('carimbo', carimbo) || (aneis.length > 0 && aneis.some((anel) => pointInRing(carimbo, anel)))
}

/**
 * ABISMO (16/11/2026, `lib/abismo.ts`), no molde do carimbo acima: o abismo que
 * o host NÃO usa para segurar o passo do jogador, porque o recorte nunca o
 * entrega: todos, com a camada Terreno escondida dos jogadores; e o que tem a
 * boca inteira em lugar escondido dele (zona oculta, teto).
 */
export function abismoEscondidoDosJogadores(map: MapData): (abismo: Abismo) => boolean {
  if (!contextoDeCamadas(comCamadaApagadaOcultaDoJogador(map)).jogadorVe('terreno')) return () => true
  const aneis = playerHiddenRings(map).filter((anel) => anel.length >= 3)
  return (abismo) => aneis.length > 0 && abismo.pontos.every((p) => aneis.some((anel) => pointInRing(p, anel)))
}

/**
 * ÁGUA QUE BARRA A PASSAGEM (`lib/agua/regra.ts`), no molde do objeto acima: o
 * ponto de uma água que o host NÃO pode usar para segurar o passo do jogador,
 * porque o recorte (`aguasParaJogador`) nunca o entrega e a recusa "A água barra
 * a passagem" contaria que ela existe:
 * - a água toda, com a camada Chão escondida dos jogadores ou apagada a 0% (a
 *   água mora em Chão: sem ela, nenhuma sai);
 * - a água toda que MORA numa sala secreta (a maioria da curva lá, `moraEm`); a
 *   que só passa por ela sai inteira (a sala fechada é chão aberto para ele) e
 *   barra também lá dentro;
 * - o ponto em zona oculta ativa.
 * A secreta fica com `aguaQueBarra`. O teto fica de fora, como no objeto: a água
 * sob o teto fechado barra, e a recusa dela é a da parede que ele não vê
 * (`TokenMoveOptions.aguaAVista`). As contas do mapa são feitas uma vez.
 */
export function aguaEscondidaDosJogadores(map: MapData): (agua: Agua, p: RegionPoint) => boolean {
  if (!contextoDeCamadas(comCamadaApagadaOcultaDoJogador(map)).jogadorVe('chao')) return () => true
  const zonas = activeConcealRings(map).filter((anel) => anel.length >= 3)
  const salas = secretRoomsOf(map)
    .map((r) => r.points)
    .filter((anel) => anel.length >= 3)
  const naSala = (p: RegionPoint): boolean => salas.some((anel) => pointInRing(p, anel))
  const moraNaSala = new Map<string, boolean>()
  const mora = (agua: Agua): boolean => {
    if (salas.length === 0) return false
    const ja = moraNaSala.get(agua.id)
    if (ja !== undefined) return ja
    const agora = moraEm(curvaGuardada(agua, map.grid), naSala)
    moraNaSala.set(agua.id, agora)
    return agora
  }
  return (agua, p) => mora(agua) || (zonas.length > 0 && zonas.some((anel) => pointInRing(p, anel)))
}

/**
 * OPACIDADE 0 = O JOGADOR NÃO VÊ (revisão da fatia 6, decisão do
 * orquestrador): camada a 0% com o olho dos jogadores ligado mandava
 * `{ id, alfa: 0 }` e TODOS os itens dela no pacote — invisíveis na tela,
 * mas inteiros no fio. Para o recorte, a camada apagada entra na lista das
 * escondidas dos jogadores: os itens são cortados, ela sai de
 * `camadasDoJogador` e das duas visões. O mapa do mestre não muda (é só a
 * cópia que o recorte lê); o slider avisa "0% some para todos".
 */
function comCamadaApagadaOcultaDoJogador(map: MapData): MapData {
  const opacidades = map.opacidadeDasCamadas
  if (opacidades === undefined) return map
  const ocultas = map.ocultasDoJogador ?? map.hiddenLayers
  const apagadas = Object.entries(opacidades).flatMap(([id, alfa]) => (alfa === 0 && ehCamadaId(id) && !ocultas.includes(id) ? [id] : []))
  return apagadas.length === 0 ? map : { ...map, ocultasDoJogador: [...ocultas, ...apagadas] }
}

/**
 * `hiddenLayers` do recorte: o olho "Jogadores veem" já resolvido, nas 9 de
 * sempre (é a lista que a tela do jogador lê). Sem `ocultasDoJogador` é a
 * própria lista do mapa, como sempre saiu.
 *
 * Mapa v2: lista VAZIA até a fatia 4. O recorte não leva a versão e a tela de
 * hoje lê a lista no sentido antigo (chão some com 'salas', desenho com
 * 'anotacoes', parede sem olhar `camada`): esconderia o que o jogador vê. O
 * host já cortou tudo o que ele não vê, então nada falta esconder lá.
 */
function ocultasNoRecorte(map: MapData): LayerId[] {
  if (map.versaoDasCamadas === 2) return []
  // Mapa de antes só guarda as 9 (`lib/mapFile.ts`); id novo que escapasse não vai à tela do jogador, que lê a lista no sentido antigo.
  if (map.ocultasDoJogador === undefined) return soCamadasDeAntes(map.hiddenLayers) ? map.hiddenLayers : map.hiddenLayers.filter(ehCamadaDeAntes)
  const camadas = contextoDeCamadas(map)
  return LAYER_IDS.filter((id) => !camadas.jogadorVe(id))
}

/** O céu das nuvens só do chão que o recorte manda; com Terreno escondida dos jogadores, nuvem nenhuma. */
function ceuDoRecorte(map: MapData, floor: FloorPiece[]): MapData['ceuDasNuvens'] {
  return contextoDeCamadas(map).jogadorVe('terreno') ? ceuDasNuvensDoRecorte({ ...map, floor }) : undefined
}

/** Tira `camada` do item quando ela não vale neste mapa (lixo, ou livre que o modelo não tem): o item vale na padrão. */
function semCamadaTortaNoPacote<T extends { camada?: CamadaId }>(itens: T[], camadaDe: (item: T) => CamadaId): T[] {
  const torta = (item: T): boolean => item.camada !== undefined && camadaDe(item) !== item.camada
  return itens.some(torta) ? itens.map((item) => (torta(item) ? { ...item, camada: undefined } : item)) : itens
}

/**
 * CAMADA TORTA NÃO ATRAVESSA: a leitura do `map.json` já a descarta, mas
 * colar, importar do acervo e a cópia de recuperação não passam por ela. O
 * pacote do jogador sai só com camada que existe — senão a tela dele
 * receberia um id que ninguém sabe desenhar.
 */
function recorteSemCamadaTorta(recorte: MapData, camadas: ContextoDeCamadas): MapData {
  const regioes = semCamadaTortaNoPacote(recorte.regions, (r) => camadas.camadaDe('regiao', r)).map((r) => {
    const doTelhado = r.room?.camadaDoTelhado
    if (r.room === undefined || doTelhado === undefined || camadas.camadaDe('telhado', r) === doTelhado) return r
    return { ...r, room: { ...r.room, camadaDoTelhado: undefined } }
  })
  return {
    ...recorte,
    walls: semCamadaTortaNoPacote(recorte.walls, (w) => camadas.camadaDe('parede', w)),
    floor: semCamadaTortaNoPacote(recorte.floor, (f) => camadas.camadaDe('peca', f)),
    regions: regioes,
    stairs: semCamadaTortaNoPacote(recorte.stairs, (s) => camadas.camadaDe('escada', s)),
    lights: semCamadaTortaNoPacote(recorte.lights, (l) => camadas.camadaDe('luz', l)),
    tokens: semCamadaTortaNoPacote(recorte.tokens, (t) => camadas.camadaDe('ficha', t)),
    props: semCamadaTortaNoPacote(recorte.props, (p) => camadas.camadaDe('objeto', p)),
    lines: semCamadaTortaNoPacote(recorte.lines, (l) => camadas.camadaDe('linha', l)),
    markers: semCamadaTortaNoPacote(recorte.markers, (m) => camadas.camadaDe('marcador', m)),
    drawings: semCamadaTortaNoPacote(recorte.drawings, (d) => camadas.camadaDe('desenho', d)),
    ...(recorte.pins === undefined ? {} : { pins: semCamadaTortaNoPacote(recorte.pins, (p) => camadas.camadaDe('pino', p)) }),
    ...(recorte.carimbos === undefined ? {} : { carimbos: semCamadaTortaNoPacote(recorte.carimbos, (c: Carimbo) => camadas.camadaDe('carimbo', c)) }),
  }
}

/**
 * As camadas LIVRES com algum item no pacote. Livre vazia não vai em
 * `camadasDoJogador`: o jogador não tem o que ordenar nela, e o id dela só
 * diria que a camada existe.
 */
function livresNoPacote(recorte: MapData): Set<CamadaId> {
  const livres = new Set<CamadaId>()
  const ver = (camada: CamadaId | undefined): void => {
    if (camada !== undefined && !ehCamadaPadrao(camada)) livres.add(camada)
  }
  const listas = [recorte.walls, recorte.floor, recorte.regions, recorte.stairs, recorte.lights, recorte.tokens, recorte.props, recorte.lines, recorte.markers, recorte.drawings, recorte.pins ?? [], recorte.carimbos ?? []]
  for (const lista of listas) for (const item of lista) ver(item.camada)
  for (const regiao of recorte.regions) ver(regiao.room?.camadaDoTelhado)
  return livres
}

/**
 * Áreas que nunca viram exploradas para o jogador: zonas ocultas ativas, salas
 * secretas e salas com teto.
 *
 * O teto entra aqui inteiro (sem olhar token) porque esta função não é do
 * recorte por jogador — é o que "Revelar planta" respeita e o que decide se um
 * sinal pode ser repassado. Revelar a planta não pode ABRIR teto nenhum: o teto
 * abre andando para dentro, e só para quem andou.
 */
export function playerBlockedRings(map: MapData): RegionPoint[][] {
  return [
    ...playerHiddenRings(map),
    ...roofRoomsOf(map.regions).filter((r) => isUsablePolygon(r.points)).map((r) => r.points),
  ]
}

/**
 * O que a memória de um jogador não pode guardar, seja quem for: zonas ocultas
 * ativas — o mesmo `blocked` de `filterMapForPlayer`. O teto fica de fora de
 * propósito: ele é por jogador (abre para quem está dentro) e quem o apaga da
 * memória é o próprio snapshot (`roofs`). A sala secreta também (caça de
 * 12/11/2026, N3): a memória a lembra como o chão vazio que a visão mostrou, e
 * o recorte responde "não explorado" lá dentro enquanto ela está fechada.
 * Apagá-la aqui trazia de volta, a cada mesa retomada, o retângulo preto com o
 * formato dela.
 *
 * É o que a mesa retomada apaga da memória guardada antes de usá-la: o mestre
 * pode ter escondido, entre um dia e outro, algo que o jogador já tinha visto.
 */
export function memoryBlockedRings(map: MapData): RegionPoint[][] {
  return activeConcealRings(map)
}

/**
 * O veto das SOMAS à memória de um jogador (caça de 12/11/2026, N3): a planta
 * revelada (`markAll`), a memória da ficha que é olho dele, o "Dar o que o
 * grupo viu", o mapa de papel. Zonas ocultas ativas e salas com teto, como em
 * `playerBlockedRings`, e as salas secretas que já ABRIRAM para ele (uma ficha
 * `olhos` estritamente dentro, ou `descobertas`): o que vem de outra memória
 * ou da planta não pode lembrá-lo de um interior que ele nunca viu. A sala
 * secreta FECHADA não entra: lá a memória é chão vazio e o recorte responde
 * "não explorado" (sem ela o lugar virava um buraco preto com o formato dela).
 * O lugar da que abre é apagado pelo chamador no recorte em que ela abre.
 */
export function memoryVetoRings(map: MapData, olhos: readonly Token[], descobertas?: ReadonlySet<string>): RegionPoint[][] {
  return [
    ...activeConcealRings(map),
    ...roofRoomsOf(map.regions).filter((r) => isUsablePolygon(r.points)).map((r) => r.points),
    ...salasSecretasPara(map, olhos, descobertas).abertas.map((r) => r.points),
  ]
}

/** Uma sala secreta pelo id e pelo polígono (o que o host guarda dela). */
export interface SalaSecreta {
  id: string
  points: RegionPoint[]
}

/**
 * As salas secretas deste mapa (já o do piso) para quem tem estes `olhos`:
 * ABERTAS (uma ficha estritamente dentro, em cima do muro ainda é fora, ou a
 * sala já `descobertas`) e FECHADAS (o resto). A mesma conta de
 * `filterMapForPlayer` (`openSecretIds`, `closedSecretRooms`).
 */
export function salasSecretasPara(
  map: MapData,
  olhos: readonly Token[],
  descobertas?: ReadonlySet<string>,
): { abertas: SalaSecreta[]; fechadas: SalaSecreta[] } {
  const abertas: SalaSecreta[] = []
  const fechadas: SalaSecreta[] = []
  for (const r of secretRoomsOf(map)) {
    const aberta = isUsablePolygon(r.points) && (descobertas?.has(r.id) === true || olhos.some((t) => strictlyInside(r.points, { x: t.x, y: t.y })))
    if (aberta) abertas.push({ id: r.id, points: r.points })
    else fechadas.push({ id: r.id, points: r.points })
  }
  return { abertas, fechadas }
}

/**
 * Áreas que o mestre ESCONDE do jogador: zonas ocultas ativas e salas
 * secretas. Sem o teto de propósito: sala com teto é lugar onde a ficha pode
 * entrar andando (é entrando que o teto abre), e quem decide para onde a ficha
 * vai (`lib/moveValidation.ts`) precisa tratá-la como o movimento normal trata.
 */
export function playerHiddenRings(map: MapData): RegionPoint[][] {
  return [...activeConcealRings(map), ...secretRoomsOf(map).map((r) => r.points)]
}

/**
 * MAPA DE PAPEL — as Salas que o mestre pode gravar na memória de um jogador.
 * Fica de fora tudo o que o recorte nunca entrega: Sala secreta ou oculta (e o
 * que está dentro dela, mesma regra de `filterMapForPlayer`), Sala com teto e o
 * que está sob ele (o interior do prédio só abre andando para dentro) e
 * polígono que não dá para julgar. Região comum não é Sala: não entra.
 */
export function giftableRoomsOf(map: MapData): Region[] {
  const barred = new Set(
    map.regions.filter((r) => r.secret || r.hidden || roomHasRoof(r.room)).flatMap((r) => [...subtreeIds(map.regions, r.id)]),
  )
  return map.regions.filter((r) => r.room !== undefined && !barred.has(r.id) && isUsablePolygon(r.points))
}

/**
 * Sala de teto FECHADO para este jogador, com a caixa envolvente pronta.
 *
 * A folga da caixa é `NESTING_TOLERANCE` (e não `BBOX_SLACK`) porque o teste de
 * dentro é `pointInPolygonInclusive`, que aceita ponto na borda com essa mesma
 * folga: caixa mais apertada que o predicado recusaria antes de perguntar.
 */
interface ClosedRoof extends Box {
  id: string
  points: RegionPoint[]
  /** Geometria que não dá para julgar: bloqueia pela caixa e NUNCA abre. */
  broken: boolean
}

interface Box {
  minX: number
  minY: number
  maxX: number
  maxY: number
}

function boxOf(points: readonly RegionPoint[]): Box | null {
  if (points.length === 0) return null
  let minX = Infinity
  let minY = Infinity
  let maxX = -Infinity
  let maxY = -Infinity
  for (const p of points) {
    if (p.x < minX) minX = p.x
    if (p.x > maxX) maxX = p.x
    if (p.y < minY) minY = p.y
    if (p.y > maxY) maxY = p.y
  }
  return { minX, minY, maxX, maxY }
}

/** Caixa de cada lista de pontos, por referência (a lista do mapa é imutável). Só leitura. */
const boxByPoints = new WeakMap<readonly RegionPoint[], Box | null>()
const keptBoxOf = (points: readonly RegionPoint[]): Box | null => porReferencia(boxByPoints, points, () => boxOf(points))

/** A caixa dos pontos encosta na caixa de alguma das `boxes`? Fora disso nenhum ponto está em nenhuma delas. */
function boxTouchesAny(points: readonly RegionPoint[], boxes: readonly Box[]): boolean {
  if (boxes.length === 0) return false
  // Sem o cache (teste de igualdade), o caminho antigo: ponto a ponto.
  if (!cacheDoRecorte.ligado) return true
  const box = keptBoxOf(points)
  return box !== null && boxes.some((b) => box.maxX >= b.minX && box.minX <= b.maxX && box.maxY >= b.minY && box.minY <= b.maxY)
}

/** Lado do bloco do índice de zonas ocultas, em px de mundo (8 casas de 64). */
const ZONE_BUCKET = 512
/** Chave numérica do bloco (bx, by), com folga para coordenada negativa. */
const zoneBucketKey = (bx: number, by: number): number => (bx + 32768) * 65536 + (by + 32768)
/** Zona que cobre mais blocos que isto fica fora do índice (testada sempre). */
const ZONE_BUCKET_MAX = 4096

interface BoxedRing extends Box {
  ring: RegionPoint[]
}

/**
 * Invariante de performance: anel de visão tem ~mil vértices e é testado para
 * cada entidade. Ponto fora da caixa envolvente (com folga para o
 * arredondamento da intersecção do pointInRing) nunca está dentro do anel,
 * então a caixa descarta a maioria sem mudar o resultado.
 */
function boxRings(rings: readonly RegionPoint[][]): BoxedRing[] {
  return rings.flatMap((ring) => {
    const box = ring.length >= 3 ? boxOf(ring) : null
    if (box === null) return []
    return [{ ring, minX: box.minX - BBOX_SLACK, minY: box.minY - BBOX_SLACK, maxX: box.maxX + BBOX_SLACK, maxY: box.maxY + BBOX_SLACK }]
  })
}

function inAnyRing(boxed: readonly BoxedRing[], point: RegionPoint): boolean {
  return boxed.some((b) => point.x >= b.minX && point.x <= b.maxX && point.y >= b.minY && point.y <= b.maxY && pointInRing(point, b.ring))
}

/** Cone pelo vão de UMA ficha do jogador num prédio de teto fechado (`PlayerMapView.glimpses`). */
interface Glimpse {
  roof: ClosedRoof
  /** Olhar da ficha pela conta do jogador, com a mobília DESTE prédio no caminho. */
  sight: BoxedRing[]
  /** Olhar da mesma ficha pela conta da autoridade: o cone nunca passa dele. */
  authority: BoxedRing[]
  /** Onde procurar as células do cone: caixa do prédio ∩ caixa do olhar. */
  box: Box
}

/** Folga, em px de mundo, para a janela desenhada à mão contar como da BORDA do prédio. */
const OPENING_BORDER_TOLERANCE = 2
/** Teto de células por cone: prédio absurdo (ou coordenada torta) não trava o host — erra para o lado de esconder. */
const MAX_GLIMPSE_CELLS = 250_000

interface GlimpseInput {
  map: MapData
  roofs: readonly ClosedRoof[]
  /** As paredes como o jogador as conhece (porta secreta já virou parede). */
  walls: readonly Wall[]
  tokens: readonly Token[]
  /**
   * Olhar da ficha de índice `index` (o de `tokens`) pela conta da autoridade,
   * no escuro DESTE prédio: o cone nunca passa dele.
   */
  authorityFor: (roof: ClosedRoof, token: Token, index: number) => RegionPoint[][]
  /** Olhar da ficha pela conta do jogador (`segments`), no mesmo escuro de `authorityFor`. */
  sightFor: (roof: ClosedRoof, token: Token, segments: Segment[]) => RegionPoint[][]
  peekDoorIds: ReadonlySet<string> | undefined
  /** Obstáculos do olhar de quem está do lado de fora deste prédio. */
  segmentsFor: (roof: ClosedRoof) => Segment[]
}

/**
 * JANELA, PORTA ABERTA, GRADE E ESPIAR em prédio de teto fechado. Vão é uma
 * parede da BORDA do prédio que a visão atravessa (`wallLetsSightThrough`); a
 * ficha está JUNTO dele na mesma distância de alcançar uma porta
 * (`DOOR_REACH_CELLS` além da borda da ficha). Só essa ficha ganha cone — de
 * longe, o prédio é telhado, mesmo com a janela à vista. Sem grade válida no
 * mapa, nenhum cone: na dúvida, o teto fica fechado.
 */
function glimpsesThroughOpenings(input: GlimpseInput): Glimpse[] {
  const { map, roofs, walls, tokens } = input
  const grid = map.grid
  if (tokens.length === 0 || roofs.length === 0 || !Number.isFinite(grid) || grid <= 0) return []
  const out: Glimpse[] = []
  for (const roof of roofs) {
    if (roof.broken) continue
    const openings = walls.filter(
      (w) => wallLetsSightThrough(w, input.peekDoorIds) && wallLineSamples(w).every((p) => pointOnPolygonBorder(p, roof.points, OPENING_BORDER_TOLERANCE)),
    )
    if (openings.length === 0) continue
    let segments: Segment[] | null = null
    for (let i = 0; i < tokens.length; i += 1) {
      const token = tokens[i]
      const reach = tokenRadiusOf(token, grid) + grid * DOOR_REACH_CELLS
      if (!openings.some((w) => distanceToWall(token, w) <= reach)) continue
      if (segments === null) segments = input.segmentsFor(roof)
      const sight = boxRings(input.sightFor(roof, token, segments))
      const authority = boxRings(input.authorityFor(roof, token, i))
      if (sight.length === 0 || authority.length === 0) continue
      // No escuro o olhar são vários anéis: a caixa de busca cobre todos.
      const box = {
        minX: Math.max(roof.minX, Math.min(...sight.map((b) => b.minX))),
        minY: Math.max(roof.minY, Math.min(...sight.map((b) => b.minY))),
        maxX: Math.min(roof.maxX, Math.max(...sight.map((b) => b.maxX))),
        maxY: Math.min(roof.maxY, Math.max(...sight.map((b) => b.maxY))),
      }
      if (box.minX > box.maxX || box.minY > box.maxY) continue
      out.push({ roof, sight, authority, box })
    }
  }
  return out
}

/** Células do pincel (`REVEAL_BRUSH_CELL`) nas caixas cujo CENTRO passa em `test`. Caixa grande demais não entra. */
function cellsWhere(boxes: readonly Box[], test: (point: RegionPoint) => boolean): string[] {
  const keys = new Set<string>()
  for (const box of boxes) {
    const col0 = Math.floor(box.minX / REVEAL_BRUSH_CELL)
    const col1 = Math.floor(box.maxX / REVEAL_BRUSH_CELL)
    const row0 = Math.floor(box.minY / REVEAL_BRUSH_CELL)
    const row1 = Math.floor(box.maxY / REVEAL_BRUSH_CELL)
    const count = (col1 - col0 + 1) * (row1 - row0 + 1)
    if (!Number.isFinite(count) || count > MAX_GLIMPSE_CELLS) continue
    for (let col = col0; col <= col1; col += 1) {
      for (let row = row0; row <= row1; row += 1) {
        const center = { x: (col + 0.5) * REVEAL_BRUSH_CELL, y: (row + 0.5) * REVEAL_BRUSH_CELL }
        if (test(center)) keys.add(`${col},${row}`)
      }
    }
  }
  return [...keys]
}

function wallMidpoint(wall: Wall): RegionPoint {
  return { x: (wall.x1 + wall.x2) / 2, y: (wall.y1 + wall.y2) / 2 }
}

/** Pontos da borda da ficha testados contra a visão (um a cada 45°). */
const TOKEN_RIM_SAMPLES = 8
/**
 * Fração do raio onde ficam os pontos da borda: um pouco para dentro do disco,
 * para um fio de pixel encostado na quina não bastar para a ficha aparecer.
 */
const TOKEN_RIM_FRACTION = 0.9

/** FICHA VISTA PELA BORDA: os pontos da borda do disco da ficha (mesmo raio de `tokenRadiusOf`). */
function tokenRimSamples(token: Pick<Token, 'x' | 'y' | 'size'>, grid: number): RegionPoint[] {
  const reach = tokenRadiusOf(token, grid) * TOKEN_RIM_FRACTION
  return Array.from({ length: TOKEN_RIM_SAMPLES }, (_, i) => {
    const angle = (i * 2 * Math.PI) / TOKEN_RIM_SAMPLES
    return { x: token.x + reach * Math.cos(angle), y: token.y + reach * Math.sin(angle) }
  })
}

/** Fração da distância vértice-centróide que a amostra de área anda para dentro. */
const INTERIOR_PULL = 0.15
/** Piso do recuo, em px de mundo: vértice sobre a parede sai do traço dela. */
const INTERIOR_PULL_MIN = 4
/** Distância, em px de mundo, das amostras de visão da porta para cada lado da parede (a porta fica na borda do anel). */
const DOOR_VISION_PROBE = 2
/** Distância, em px de mundo, em que um vértice do anel de quem espia conta como raio parado NA parede. */
const PEEK_WALL_HIT = 1
/**
 * Distância das amostras de explorado da porta, em células: maior que a
 * diagonal da célula (√2), para cair numa célula que não cruza a parede da
 * porta (célula que cruza a parede nunca é marcada).
 */
const DOOR_EXPLORED_PROBE_CELLS = 1.5

/**
 * Amostras INTERNAS de uma forma com área: o centróide dos vértices e cada
 * vértice puxado em direção a ele. Vértice cru sobre uma parede fica na borda
 * da visão de quem está do outro lado e cai, pelo arredondamento, na célula
 * vizinha: a sala do lado vazaria. Com `ring`, descarta amostra fora do
 * polígono (centróide de polígono côncavo); se nenhuma sobra, usa todas.
 */
function interiorSamples(points: readonly RegionPoint[], ring?: RegionPoint[]): RegionPoint[] {
  // Com a sala aberta o recorte sai a cada passo de ficha, e as amostras de
  // cada sala e desenho eram refeitas todas as vezes. Guardadas por referência
  // da lista de pontos (o mapa é imutável); quem usa só lê.
  if (ring === undefined) return porReferencia(interiorByPoints, points, () => computeInteriorSamples(points))
  if (ring === points) return porReferencia(interiorByRing, points, () => computeInteriorSamples(points, ring))
  return computeInteriorSamples(points, ring)
}
const interiorByPoints = new WeakMap<readonly RegionPoint[], RegionPoint[]>()
const interiorByRing = new WeakMap<readonly RegionPoint[], RegionPoint[]>()

function computeInteriorSamples(points: readonly RegionPoint[], ring?: RegionPoint[]): RegionPoint[] {
  if (points.length === 0) return []
  let sx = 0
  let sy = 0
  for (const p of points) {
    sx += p.x
    sy += p.y
  }
  const c = { x: sx / points.length, y: sy / points.length }
  const samples = [c]
  for (const p of points) {
    const dx = c.x - p.x
    const dy = c.y - p.y
    const d = Math.hypot(dx, dy)
    if (d === 0) continue
    const step = Math.min(d, Math.max(d * INTERIOR_PULL, INTERIOR_PULL_MIN))
    samples.push({ x: p.x + (dx * step) / d, y: p.y + (dy * step) / d })
  }
  if (ring === undefined || ring.length < 3) return samples
  const inside = samples.filter((p) => pointInRing(p, ring))
  return inside.length > 0 ? inside : samples
}

/**
 * Quanto a amostra do CONTORNO anda para FORA do polígono, em px de mundo.
 * Maior que `NESTING_TOLERANCE` (0,5, `lib/roomNesting.ts`), senão a amostra
 * continuaria contando como DENTRO da área bloqueada e nunca viraria explorada.
 */
const CONTOUR_PUSH = 4

/**
 * Amostras do CONTORNO de uma sala — vértices e meio de cada aresta, afastados
 * do centróide por `CONTOUR_PUSH`.
 *
 * POR QUE existir, em vez de reusar `interiorSamples`. Sala comum entra no
 * recorte quando o INTERIOR dela é conhecido. Sala de teto FECHADO nunca tem
 * interior conhecido — o teto é exatamente o que impede isso —, então medir por
 * dentro apagaria o prédio da tela do jogador, que é o contrário do que o teto
 * promete. Por fora o critério é o certo: o jogador vê a construção quando
 * enxerga a construção. A folga também tira a amostra de cima da parede, onde
 * ela cairia na borda da visão de quem está do lado de fora.
 */
function contourSamples(points: readonly RegionPoint[]): RegionPoint[] {
  return porReferencia(contourByPoints, points, () => computeContourSamples(points))
}
const contourByPoints = new WeakMap<readonly RegionPoint[], RegionPoint[]>()

function computeContourSamples(points: readonly RegionPoint[]): RegionPoint[] {
  const n = points.length
  if (n === 0) return []
  let sx = 0
  let sy = 0
  for (const p of points) {
    sx += p.x
    sy += p.y
  }
  const c = { x: sx / n, y: sy / n }
  const out: RegionPoint[] = []
  const pushOut = (p: RegionPoint): void => {
    const dx = p.x - c.x
    const dy = p.y - c.y
    const d = Math.hypot(dx, dy)
    // Vértice em cima do centróide (polígono degenerado) não tem direção "para fora".
    out.push(d === 0 ? p : { x: p.x + (dx * CONTOUR_PUSH) / d, y: p.y + (dy * CONTOUR_PUSH) / d })
  }
  for (let i = 0; i < n; i += 1) {
    const a = points[i]
    const b = points[(i + 1) % n]
    pushOut(a)
    pushOut({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 })
  }
  return out
}

/**
 * Pontos que representam o desenho. Com área (polígono, retângulo, círculo,
 * elipse): amostras internas. Traço (linha, mão livre, curva) e texto: pontos
 * crus. Traço sem pontos devolve lista vazia e nunca é enviado.
 */
function drawingSamplePoints(drawing: Drawing): RegionPoint[] {
  return porReferencia(samplesByDrawing, drawing, () => computeDrawingSamplePoints(drawing))
}
/** Por referência do desenho: desenho editado é objeto novo e recalcula. */
const samplesByDrawing = new WeakMap<Drawing, RegionPoint[]>()

function computeDrawingSamplePoints(drawing: Drawing): RegionPoint[] {
  switch (drawing.kind) {
    case 'freehand':
    case 'curve':
    case 'path':
      return drawing.points
    case 'polygon':
      return interiorSamples(drawing.points, drawing.points)
    case 'line':
      return [
        { x: drawing.x1, y: drawing.y1 },
        { x: (drawing.x1 + drawing.x2) / 2, y: (drawing.y1 + drawing.y2) / 2 },
        { x: drawing.x2, y: drawing.y2 },
      ]
    case 'circle':
      return interiorSamples(ellipseExtremes(drawing.cx, drawing.cy, drawing.radius, drawing.radius))
    case 'ellipse':
      return interiorSamples(ellipseExtremes(drawing.cx, drawing.cy, drawing.rx, drawing.ry))
    case 'text':
      return [{ x: drawing.x, y: drawing.y }]
    case 'rect':
      return interiorSamples([
        { x: drawing.x, y: drawing.y },
        { x: drawing.x + drawing.w, y: drawing.y },
        { x: drawing.x + drawing.w, y: drawing.y + drawing.h },
        { x: drawing.x, y: drawing.y + drawing.h },
      ])
  }
}

function ellipseExtremes(cx: number, cy: number, rx: number, ry: number): RegionPoint[] {
  return [
    { x: cx - rx, y: cy },
    { x: cx + rx, y: cy },
    { x: cx, y: cy - ry },
    { x: cx, y: cy + ry },
  ]
}

/** Meio da porta e dois pontos a `distance` px dele, um de cada lado da parede. */
function doorSamples(wall: Wall, distance: number): RegionPoint[] {
  const mx = (wall.x1 + wall.x2) / 2
  const my = (wall.y1 + wall.y2) / 2
  const len = Math.hypot(wall.x2 - wall.x1, wall.y2 - wall.y1)
  if (len === 0) return [{ x: mx, y: my }]
  const nx = (-(wall.y2 - wall.y1) / len) * distance
  const ny = ((wall.x2 - wall.x1) / len) * distance
  return [
    { x: mx, y: my },
    { x: mx + nx, y: my + ny },
    { x: mx - nx, y: my - ny },
  ]
}

/** Pontas e meio da parede. */
function wallSamples(wall: Wall): RegionPoint[] {
  return [{ x: wall.x1, y: wall.y1 }, wallMidpoint(wall), { x: wall.x2, y: wall.y2 }]
}

/** Só a reta de uma parede: o que as contas de continuidade e cobertura olham. */
type WallLine = Pick<Wall, 'x1' | 'y1' | 'x2' | 'y2'>

/** Frações do comprimento amostradas por `wallLineSamples`. */
const WALL_LINE_FRACTIONS = [0, 0.25, 0.5, 0.75, 1]

/**
 * Pontas, quartos e meio da parede: bastam para dizer que ela corre SOBRE um contorno, e não só o cruza.
 *
 * EXPORTADO para a PORTA POR CIMA DO TELHADO (`lib/telhado/portasDeFora.ts`):
 * "a porta está na borda do prédio" é a mesma pergunta do vão aqui.
 */
export function wallLineSamples(wall: Wall): RegionPoint[] {
  return WALL_LINE_FRACTIONS.map((t) => ({ x: wall.x1 + (wall.x2 - wall.x1) * t, y: wall.y1 + (wall.y2 - wall.y1) * t }))
}

/** `other` continua `wall` na mesma reta: encosta numa ponta dela e as duas pontas dele estão na reta dela. */
function continuesInLine(wall: WallLine, other: WallLine): boolean {
  const len = Math.hypot(wall.x2 - wall.x1, wall.y2 - wall.y1)
  if (len === 0) return false
  const ends = [
    { x: other.x1, y: other.y1 },
    { x: other.x2, y: other.y2 },
  ]
  const own = [
    { x: wall.x1, y: wall.y1 },
    { x: wall.x2, y: wall.y2 },
  ]
  const touches = ends.some((q) => own.some((p) => Math.hypot(p.x - q.x, p.y - q.y) <= NESTING_TOLERANCE))
  const offLine = (q: RegionPoint): number => Math.abs((wall.x2 - wall.x1) * (q.y - wall.y1) - (wall.y2 - wall.y1) * (q.x - wall.x1)) / len
  return touches && ends.every((q) => offLine(q) <= NESTING_TOLERANCE)
}

/**
 * A parede que o jogador recebe no lugar de um trecho de parede (ou porta) de
 * sala secreta: LISTA DO QUE VAI, montada aqui. Sem porta e com a CARA e o
 * VÍNCULO da parede vizinha na mesma reta — nunca os da parede secreta, cuja
 * espessura ou `regionId` já seriam a pista. O vínculo só vem de parede de
 * sala do jogador (`playerRegionIds`): é a Biblioteca, que ele já recebe, e
 * sem ele o trecho sairia como um pedaço sem sala, do tamanho da porta, no
 * meio da borda dela. Sem vizinha, a aparência padrão e sem vínculo.
 */
function plainWallFor(id: string, from: RegionPoint, to: RegionPoint, look: Wall | undefined, playerRegionIds: ReadonlySet<string>): Wall {
  const plain: Wall = { id, x1: from.x, y1: from.y, x2: to.x, y2: to.y, blocksLight: true, blocksMove: true, door: null }
  if (look?.wallKind !== undefined) plain.wallKind = look.wallKind
  if (look?.thickness !== undefined) plain.thickness = look.thickness
  if (look?.lineStyle !== undefined) plain.lineStyle = look.lineStyle
  if (look?.color !== undefined) plain.color = look.color
  // CAMADA da vizinha também: a tela do jogador divide as paredes por nó, e o
  // trecho noutra camada (outra opacidade, outra altura) denunciaria a sala.
  if (look?.camada !== undefined) plain.camada = look.camada
  if (look?.regionId !== undefined && playerRegionIds.has(look.regionId)) {
    plain.regionId = look.regionId
    if (look.regionEdgeIndex !== undefined) plain.regionEdgeIndex = look.regionEdgeIndex
  }
  return plain
}

/**
 * Porta secreta (`DoorState.secret`) como o jogador a conhece: parede comum
 * que bloqueia luz e passo, sem porta — então sem estado, sem o campo e sem
 * halo nem toque na tela dele. A cara e o vínculo são os do próprio pedaço,
 * que `addDoorOnWall` copiou da parede de onde a porta foi cortada. Outra
 * parede passa pela mesma referência.
 */
function secretDoorAsWall(wall: Wall): Wall {
  if (wall.door?.secret !== true) return wall
  // `janela` fora: pedaço de porta cortado de uma janela herdou o campo, e
  // parede sem porta com `janela` deixaria a visão atravessar a porta secreta.
  const { janela: _janela, ...plain } = wall
  return { ...plain, blocksLight: true, blocksMove: true, door: null }
}

/** Campos de posição e nome da parede; o resto é a cara e o vínculo dela. */
const WALL_GEOMETRY_KEYS: ReadonlySet<string> = new Set(['id', 'x1', 'y1', 'x2', 'y2'])

/** Mesma cara e mesmo vínculo: todo campo fora de id e pontas é igual (inclusive ausente dos dois lados). */
function sameWallLook(a: Wall, b: Wall): boolean {
  const lookA = new Map<string, unknown>(Object.entries(a))
  const lookB = new Map<string, unknown>(Object.entries(b))
  for (const key of new Set([...lookA.keys(), ...lookB.keys()])) {
    if (!WALL_GEOMETRY_KEYS.has(key) && !Object.is(lookA.get(key), lookB.get(key))) return false
  }
  return true
}

/** Alguma ponta de `a` é ponta de `b` (tolerância `NESTING_TOLERANCE`). */
function sharesEnd(a: WallLine, b: WallLine): boolean {
  const aEnds = [
    { x: a.x1, y: a.y1 },
    { x: a.x2, y: a.y2 },
  ]
  const bEnds = [
    { x: b.x1, y: b.y1 },
    { x: b.x2, y: b.y2 },
  ]
  return aEnds.some((p) => bEnds.some((q) => Math.hypot(p.x - q.x, p.y - q.y) <= NESTING_TOLERANCE))
}

/**
 * A porta secreta e as paredes encostadas nela, na mesma reta e com a mesma
 * cara, de ponta em ponta — outra porta secreta no caminho entra junto e a
 * corrente segue por ela.
 */
function seamChain(seam: Wall, walls: readonly Wall[]): Wall[] {
  const chain = [seam]
  // O for...of do Array enxerga o que é empurrado durante a volta: é a busca em largura.
  for (const current of chain) {
    for (const other of walls) {
      if (other.door !== null || chain.includes(other)) continue
      if (sharesEnd(current, other) && onSameLine(seam, other) && sameWallLook(seam, other)) chain.push(other)
    }
  }
  return chain
}

/**
 * Uma parede só no lugar da corrente, no sentido da porta (que é o da parede de
 * onde `addDoorOnWall` a cortou: a junção devolve a parede original). O id é o
 * da parede comum de onde a reta começa; só porta secreta na corrente, o da
 * primeira.
 */
function joinChain(seam: Wall, chain: readonly Wall[], seamIds: ReadonlySet<string>): Wall {
  const dx = seam.x2 - seam.x1
  const dy = seam.y2 - seam.y1
  const along = (p: RegionPoint): number => (p.x - seam.x1) * dx + (p.y - seam.y1) * dy
  const ends = chain.flatMap((w) => [
    { p: { x: w.x1, y: w.y1 }, w },
    { p: { x: w.x2, y: w.y2 }, w },
  ])
  let start = ends[0] ?? { p: { x: seam.x1, y: seam.y1 }, w: seam }
  let end = start
  for (const e of ends) {
    if (along(e.p) < along(start.p)) start = e
    if (along(e.p) > along(end.p)) end = e
  }
  const plain = ends.filter((e) => !seamIds.has(e.w.id)).sort((a, b) => along(a.p) - along(b.p))
  const owner = plain[0]?.w ?? seam
  return { ...owner, x1: start.p.x, y1: start.p.y, x2: end.p.x, y2: end.p.y }
}

/**
 * PORTA SECRETA SEM COSTURA NA REDE. `addDoorOnWall` parte a parede em
 * antes/porta/depois; com a porta virada parede (`secretDoorAsWall`) o jogador
 * receberia 3 pedaços na mesma reta, o do meio com o id da porta e o
 * comprimento exato de uma porta — a mesma pista que
 * `disguisedSecretBorderWalls` evita na sala secreta ("as quebras na rede
 * marcam as pontas da porta"). Na tela não aparece (`drawWalls` encadeia os
 * pedaços), mas quem inspeciona o WebSocket acharia a passagem.
 *
 * Roda em `knownWalls`, ANTES de qualquer recorte e antes das duas visões:
 * daí para baixo a parede emendada é tratada exatamente como a parede lisa
 * seria. Rodando só no pacote final (como antes), sobravam três pistas:
 * - a visão (`vision`, que também vai pela rede) era calculada com os três
 *   pedaços, e o polígono ganhava vértices nas pontas exatas da porta;
 * - o pincel (`wallRunsWhere`) amostra cada parede a partir da ponta dela, e
 *   a borda do trecho pintado caía em posições medidas a partir da porta;
 * - pintado só sobre a porta, o pedaço dela saía sozinho, com o id dela.
 * Vizinha de outra cara (espessura, tipo, sala) não entra: a quebra ali já
 * existia no mapa do mestre antes de qualquer porta.
 */
function mergeSecretDoorSeams(walls: Wall[], seamIds: ReadonlySet<string>): Wall[] {
  if (seamIds.size === 0 || !walls.some((w) => seamIds.has(w.id))) return walls
  // Parede da corrente → a junção (na posição da primeira da lista) ou `null` (absorvida).
  const replaced = new Map<Wall, Wall | null>()
  for (const seam of walls) {
    if (!seamIds.has(seam.id) || replaced.has(seam)) continue
    const chain = seamChain(seam, walls)
    if (chain.length < 2) continue
    const joined = joinChain(seam, chain, seamIds)
    const first = walls.find((w) => chain.includes(w)) ?? seam
    for (const w of chain) replaced.set(w, w === first ? joined : null)
  }
  if (replaced.size === 0) return walls
  return walls.flatMap((w) => {
    const r = replaced.get(w)
    if (r === undefined) return [w]
    return r === null ? [] : [r]
  })
}

/** As duas pontas de `other` estão na reta de `wall` (tolerância `NESTING_TOLERANCE`). */
function onSameLine(wall: WallLine, other: WallLine): boolean {
  const len = Math.hypot(wall.x2 - wall.x1, wall.y2 - wall.y1)
  if (len === 0) return false
  const offLine = (x: number, y: number): number => Math.abs((wall.x2 - wall.x1) * (y - wall.y1) - (wall.y2 - wall.y1) * (x - wall.x1)) / len
  return offLine(other.x1, other.y1) <= NESTING_TOLERANCE && offLine(other.x2, other.y2) <= NESTING_TOLERANCE
}

/** Ponta de um trecho: posição ao longo de `wall` (0 = início, 1 = fim) e o ponto exato. */
interface SpanEnd {
  t: number
  p: RegionPoint
}

/**
 * Trechos de `wall` que nenhuma parede de `covers` na mesma reta percorre. As
 * pontas de cada trecho são as pontas EXATAS de `wall` ou das paredes que a
 * cobrem — nada de ponto interpolado, que deixaria um fio de vão por
 * arredondamento.
 */
function uncoveredSpans(wall: Wall, covers: readonly Wall[]): [SpanEnd, SpanEnd][] {
  const len = Math.hypot(wall.x2 - wall.x1, wall.y2 - wall.y1)
  if (len === 0) return []
  const tol = NESTING_TOLERANCE / len
  const along = (p: RegionPoint): SpanEnd => ({ t: ((p.x - wall.x1) * (wall.x2 - wall.x1) + (p.y - wall.y1) * (wall.y2 - wall.y1)) / (len * len), p })
  const intervals = covers
    .filter((o) => onSameLine(wall, o))
    .map((o) => {
      const a = along({ x: o.x1, y: o.y1 })
      const b = along({ x: o.x2, y: o.y2 })
      return a.t <= b.t ? [a, b] : [b, a]
    })
    .sort((i, j) => i[0].t - j[0].t)
  const spans: [SpanEnd, SpanEnd][] = []
  let cursor: SpanEnd = { t: 0, p: { x: wall.x1, y: wall.y1 } }
  for (const [start, end] of intervals) {
    if (cursor.t >= 1 - tol) break
    if (start.t > cursor.t + tol) spans.push([cursor, start.t < 1 ? start : { t: 1, p: { x: wall.x2, y: wall.y2 } }])
    if (end.t > cursor.t) cursor = end
  }
  if (cursor.t < 1 - tol) spans.push([cursor, { t: 1, p: { x: wall.x2, y: wall.y2 } }])
  return spans
}

/**
 * SALA SECRETA NA BORDA — parede ou porta de sala secreta que corre SOBRE o
 * contorno de uma sala que o jogador tem (a estante da Biblioteca, porta do
 * Quarto Secreto) é, para o jogador, a parede daquela sala. Tirá-la do recorte
 * (o que se fazia antes) deixava um VÃO: a visão atravessava e desenhava o
 * interior da sala secreta, e a parede chegava com um buraco — exatamente a
 * pista que o oculto promete não dar. Chave: a parede original; valor: as
 * paredes comuns que a substituem (`plainWallFor`) — lista vazia = some.
 *
 * Só sai o trecho que NENHUMA parede fixa não secreta já percorre. No caso
 * comum (cada Sala com a própria parede na aresta comum, `mapFactory`), a
 * Biblioteca já tem a parede leste inteira: a porta e os pedaços do Quarto
 * Secreto somem, porque mandá-los por cima dela seria a pista — o traço
 * sobreposto desenha mais claro (`drawWalls`) e as quebras na rede marcam as
 * pontas da porta. Um trecho descoberto herda a cara e o vínculo da parede que
 * o continua, para ninguém distinguir onde um termina e o outro começa.
 *
 * A borda não depende de Sala: corredor feito com a ferramenta de parede, sem
 * região, tem a mesma estante tapando o mesmo buraco. Fora do contorno de sala
 * do jogador, sai o trecho descoberto que TAPA UM BURACO numa parede reta que
 * o jogador recebe — as DUAS pontas continuam, na mesma reta, uma parede fixa
 * não secreta (`plugsGapInLine`).
 *
 * Trecho que continua a parede do jogador de um lado só (o norte do Quarto
 * Secreto seguindo o norte do corredor) não sai: seria um toco desenhando o
 * contorno da sala. Sala secreta solta no meio de um salão, sem encostar em
 * nada, continua sumindo inteira: não pode virar um bloco de paredes sem porta.
 */
function disguisedSecretBorderWalls(walls: readonly Wall[], secretIds: ReadonlySet<string>, playerRegions: readonly Region[]): Map<Wall, Wall[]> {
  const out = new Map<Wall, Wall[]>()
  if (secretIds.size === 0) return out
  const isSecret = (w: Wall): boolean => w.regionId !== undefined && secretIds.has(w.regionId)
  const playerRegionIds = new Set(playerRegions.map((r) => r.id))
  // Parede que o jogador recebe e que segura a visão sempre: porta não conta
  // (aberta, deixaria a sala secreta à vista pelo vão).
  // Janela também não: a visão a atravessa, e a sala secreta apareceria por ela.
  const fixed = walls.filter((o) => !isSecret(o) && !o.hidden && o.door === null && o.blocksLight && o.janela !== true)
  // Vizinha da mesma sala do jogador primeiro: é a cara e o vínculo que o trecho tem de ter.
  const looksFirst = [...fixed.filter((o) => o.regionId !== undefined && playerRegionIds.has(o.regionId)), ...fixed.filter((o) => o.regionId === undefined || !playerRegionIds.has(o.regionId))]
  for (const w of walls) {
    if (!isSecret(w)) continue
    const samples = wallLineSamples(w)
    const onPlayerRoomBorder = playerRegions.some((r) => samples.every((p) => pointOnPolygonBorder(p, r.points)))
    const spans = uncoveredSpans(w, fixed).map(([from, to]): WallLine => ({ x1: from.p.x, y1: from.p.y, x2: to.p.x, y2: to.p.y }))
    const kept = onPlayerRoomBorder ? spans : spans.filter((line) => plugsGapInLine(line, fixed))
    if (!onPlayerRoomBorder && kept.length === 0) continue
    out.set(
      w,
      kept.map((line, i) => {
        const look = looksFirst.find((o) => continuesInLine(line, o))
        return plainWallFor(i === 0 ? w.id : `${w.id}-${i}`, { x: line.x1, y: line.y1 }, { x: line.x2, y: line.y2 }, look, playerRegionIds)
      }),
    )
  }
  return out
}

/** Cada uma das duas pontas de `line` é ponta de alguma parede de `fixed` na mesma reta: o trecho tapa um buraco nela. */
function plugsGapInLine(line: WallLine, fixed: readonly Wall[]): boolean {
  const inLine = fixed.filter((o) => onSameLine(line, o))
  const isEndOf = (p: RegionPoint, o: WallLine): boolean =>
    Math.hypot(o.x1 - p.x, o.y1 - p.y) <= NESTING_TOLERANCE || Math.hypot(o.x2 - p.x, o.y2 - p.y) <= NESTING_TOLERANCE
  const ends = [
    { x: line.x1, y: line.y1 },
    { x: line.x2, y: line.y2 },
  ]
  return ends.every((p) => inLine.some((o) => isEndOf(p, o)))
}

/** Pontas e meio de cada lance da escada; na escada curva, pontos sobre o arco desenhado (`lib/stairCurve.ts`). */
function stairSamples(stair: MapData['stairs'][number]): RegionPoint[] {
  return stairCenterlineSamples(stair)
}

/**
 * Amostras da SILHUETA do objeto, o retângulo que a tela do jogador pinta
 * (`pixi/drawPropSilhouettes.ts`): o centro e os quatro cantos girados em
 * volta dele, puxados para dentro como os de um desenho retângulo
 * (`interiorSamples`).
 *
 * Desde que o jogador vê a silhueta, o objeto deixou de ser um ponto: o
 * armário com o centro no corredor e a ponta dentro da sala secreta pintava a
 * ponta no vazio onde a sala não existe para ele. O recuo dos cantos é o que
 * deixa a estante ENCOSTADA por fora na parede dessa sala (a que esconde a
 * passagem) continuar na tela de quem está no cômodo dela: sem ele, o canto em
 * cima da parede oeste cairia DENTRO pelo `pointInRing`.
 *
 * O centro exato entra além do centróide dos cantos: com largura não-finita
 * (arquivo estragado) os cantos viram NaN, e é ele que sobra para decidir.
 *
 * A CERCA CURVA sai da caixa reta: o arco entra também (pontas, quartos e meio,
 * `amostrasDaCercaCurva`), para a barriga dela dentro da sala secreta levar a
 * cerca junto. Na reta, nada muda.
 */
function propSamplePoints(prop: MapData['props'][number]): RegionPoint[] {
  const center = { x: prop.x, y: prop.y }
  const trig = rotationTrig(prop.rotation ?? 0)
  const hw = prop.width / 2
  const hh = prop.height / 2
  const corners = [
    { x: prop.x - hw, y: prop.y - hh },
    { x: prop.x + hw, y: prop.y - hh },
    { x: prop.x + hw, y: prop.y + hh },
    { x: prop.x - hw, y: prop.y + hh },
  ].map((corner) => rotatePointAround(corner, center, trig))
  return [center, ...interiorSamples(corners), ...amostrasDaCercaCurva(prop)]
}

/** Desenho de traço (sem área): basta uma ponta escondida para não sair. */
function isStrokeDrawing(drawing: Drawing): boolean {
  return drawing.kind === 'line' || drawing.kind === 'freehand' || drawing.kind === 'curve'
}

/** Fração do caminho centro→borda da caixa onde ficam as amostras da peça de chão. */
const FLOOR_SAMPLE_PULL = 0.5

/**
 * Amostras internas da peça de chão: o centro e 8 pontos a meio caminho da
 * borda da caixa envolvente, só os que caem dentro da própria peça (distância
 * assinada ≤ 0). Sem nenhum, só o centro.
 */
function floorPieceSamples(piece: FloorPiece): RegionPoint[] {
  const c = shapeCenter(piece.shape)
  const b = pieceBounds(piece)
  const candidates: RegionPoint[] = [c]
  for (const x of [b.minX, c.x, b.maxX]) {
    for (const y of [b.minY, c.y, b.maxY]) {
      if (x === c.x && y === c.y) continue
      candidates.push({ x: c.x + (x - c.x) * FLOOR_SAMPLE_PULL, y: c.y + (y - c.y) * FLOOR_SAMPLE_PULL })
    }
  }
  const inside = candidates.filter((p) => pieceDistance(piece, p.x, p.y) <= 0)
  return inside.length > 0 ? inside : [c]
}

/** Mais da metade das amostras satisfaz `test`. */
function mostly(samples: readonly RegionPoint[], test: (p: RegionPoint) => boolean): boolean {
  return samples.length > 0 && samples.filter(test).length * 2 > samples.length
}

/**
 * Chão sem as peças escondidas, cacheado pelo array imutável `map.floor`: o
 * contorno do chão (visão) é cacheado pela referência. Mais de uma chave por
 * chão: a visão do jogador, o cone de cada prédio e o segundo recorte de quem
 * espia pela porta aberta (com o chão do prédio espiado) pedem recortes
 * diferentes no mesmo snapshot — com uma chave só um apagava o outro
 * (contorno refeito a cada passo).
 */
const playerFloorCache = new WeakMap<readonly unknown[], Map<string, unknown[]>>()
/** Recortes guardados por chão; passou disso, descarta o mais antigo (chão novo a cada edição, então é raro). */
const MAX_FLOOR_CUTS = 8

function floorWithout(floor: FloorPiece[], hiddenIds: ReadonlySet<string>): FloorPiece[] {
  return listaSemIds(floor, hiddenIds)
}

/**
 * A lista sem os ids, guardada pela referência dela como `floorWithout` (a mesma
 * cache): as Salas e os desenhos que são chão na visão enviada (`regioesDaVisao`)
 * voltam na MESMA lista a cada recorte, e o contorno do chão segue cacheado.
 */
function listaSemIds<T extends { id: string }>(lista: T[], hiddenIds: ReadonlySet<string>): T[] {
  if (hiddenIds.size === 0) return lista
  const key = [...hiddenIds].sort().join('|')
  let cuts = playerFloorCache.get(lista) as Map<string, T[]> | undefined
  const cached = cuts?.get(key)
  if (cached !== undefined) return cached
  const out = lista.filter((f) => !hiddenIds.has(f.id))
  if (cuts === undefined) {
    cuts = new Map()
    playerFloorCache.set(lista, cuts)
  }
  if (cuts.size >= MAX_FLOOR_CUTS) {
    const oldest = cuts.keys().next()
    if (oldest.done !== true) cuts.delete(oldest.value)
  }
  cuts.set(key, out)
  return out
}

/**
 * O pedaço de uma peça de chão ESCONDIDA que cai nas células que o pincel
 * revelou, como peça de blocos na grade do pincel (`REVEAL_BRUSH_CELL`, a
 * mesma origem de `cellKeyAt`). Célula entra quando o CENTRO dela está no
 * chão da peça. Nada da forma original atravessa — nem medida, nem ruído, nem
 * giro —, só as células pintadas: o resto da peça é o que a zona esconde.
 * Sem célula nenhuma no chão, `null`.
 */
function floorInCells(piece: FloorPiece, cells: readonly string[]): FloorPiece | null {
  const b = pieceBounds(piece)
  const blocos: { col: number; row: number }[] = []
  for (const key of cells) {
    const c = cellCenter(key)
    if (c === null || c.x < b.minX || c.x > b.maxX || c.y < b.minY || c.y > b.maxY) continue
    if (pieceDistance(piece, c.x, c.y) > 0) continue
    blocos.push({ col: Math.floor(c.x / REVEAL_BRUSH_CELL), row: Math.floor(c.y / REVEAL_BRUSH_CELL) })
  }
  if (blocos.length === 0) return null
  const out: FloorPiece = { id: `${piece.id}~pincel`, shape: { kind: 'blocos', cell: REVEAL_BRUSH_CELL, cells: blocos }, op: piece.op, modifiers: {} }
  if (piece.fillColor !== undefined) out.fillColor = piece.fillColor
  // TERRENO (CHÃO E CAMINHO, 12/11/2026): o pedaço revelado guarda o material e o
  // "Conta como Chão" desligado — sem ele, um caminho que não limita passaria a limitar
  // nas células reveladas. A borda decorativa fica: a forma aqui é de células.
  if (piece.material !== undefined) out.material = piece.material
  if (piece.soPintura === true) out.soPintura = true
  return out
}

/**
 * A peça de chão como o jogador a recebe: sem o NOME que o mestre deu à camada
 * ("Covil do dragão" contaria o que a sala é). Cacheado pela peça — a store é
 * imutável, então a peça sem mudança volta o MESMO objeto e o "só o que mudou"
 * do pacote não reenvia o chão inteiro a cada recorte. Sem nome: a própria peça.
 */
const floorWithoutName = new WeakMap<FloorPiece, FloorPiece>()
function floorPieceForPlayer(piece: FloorPiece): FloorPiece {
  if (piece.nome === undefined) return piece
  let out = floorWithoutName.get(piece)
  if (out === undefined) {
    out = { ...piece }
    delete out.nome
    floorWithoutName.set(piece, out)
  }
  return out
}

/** Passo, em px de mundo, da amostragem da parede que entra no pedaço pintado: um quarto da célula do pincel. */
const BRUSH_WALL_STEP = REVEAL_BRUSH_CELL / 4
/** Acima disto (parede de ~50 mil px) a parede não é recortada e não sai: erra para o lado de esconder. */
const BRUSH_WALL_MAX_STEPS = 20_000

/**
 * Trechos da parede em que as amostras passam em `shown`, como paredes
 * novas (`<id>~pincel<n>`). As pontas de cada trecho são amostras que
 * passaram, então o trecho nunca avança sobre o escondido: erra até um passo
 * para DENTRO. Coordenada não-finita ou parede enorme não sai.
 */
function wallRunsWhere(wall: Wall, shown: (p: RegionPoint) => boolean): Wall[] {
  const steps = Math.ceil(Math.hypot(wall.x2 - wall.x1, wall.y2 - wall.y1) / BRUSH_WALL_STEP)
  if (!Number.isFinite(steps) || steps > BRUSH_WALL_MAX_STEPS) return []
  const n = Math.max(1, steps)
  const runs: Wall[] = []
  let start: RegionPoint | null = null
  let end: RegionPoint | null = null
  for (let i = 0; i <= n + 1; i += 1) {
    const t = i / n
    const p = i <= n ? { x: wall.x1 + (wall.x2 - wall.x1) * t, y: wall.y1 + (wall.y2 - wall.y1) * t } : null
    if (p !== null && shown(p)) {
      if (start === null) start = p
      end = p
      continue
    }
    // Amostra escondida (ou o fim da parede) fecha o trecho aberto.
    if (start !== null && end !== null && (start.x !== end.x || start.y !== end.y)) {
      runs.push({ ...wall, id: `${wall.id}~pincel${runs.length}`, x1: start.x, y1: start.y, x2: end.x, y2: end.y })
    }
    start = null
    end = null
  }
  return runs
}

/**
 * Pontos ao longo da parede a cada `BRUSH_WALL_STEP`, pontas inclusas — a
 * mesma malha de `wallRunsWhere`. `null` = coordenada não-finita ou parede
 * enorme: quem pergunta escolhe o lado de esconder.
 */
function wallStepSamples(wall: Wall): RegionPoint[] | null {
  const steps = Math.ceil(Math.hypot(wall.x2 - wall.x1, wall.y2 - wall.y1) / BRUSH_WALL_STEP)
  if (!Number.isFinite(steps) || steps > BRUSH_WALL_MAX_STEPS) return null
  const n = Math.max(1, steps)
  return Array.from({ length: n + 1 }, (_, i) => ({ x: wall.x1 + ((wall.x2 - wall.x1) * i) / n, y: wall.y1 + ((wall.y2 - wall.y1) * i) / n }))
}

/** Contorno de uma forma: vértices em ordem; `closed` fecha o último no primeiro e a forma tem interior. */
interface ShapeOutline {
  points: RegionPoint[]
  closed: boolean
}

/**
 * Passo, em px de mundo, da amostragem densa que pergunta se a forma tem
 * trecho escondido: meia célula do pincel, então toda célula que a forma
 * cobre por dentro recebe ao menos uma amostra.
 */
const BRUSH_SHAPE_STEP = REVEAL_BRUSH_CELL / 2
/** Acima disto a forma não é amostrada e conta como tendo trecho escondido: erra para o lado de esconder. */
const BRUSH_SHAPE_MAX_SAMPLES = 40_000
/** Lados do polígono que envolve círculo e elipse no contorno de desenho. */
const ELLIPSE_OUTLINE_SIDES = 16

/**
 * Algum ponto da forma cai em `hidden`? Amostra cada aresta a cada
 * `BRUSH_SHAPE_STEP` e, com a forma fechada, uma grade no interior. Forma
 * grande demais ou coordenada não-finita responde "sim".
 */
function hasHiddenStretch(outline: ShapeOutline, hidden: (p: RegionPoint) => boolean): boolean {
  const pts = outline.points
  const box = boxOf(pts)
  if (box === null) return false
  if (pts.length === 1) return hidden(pts[0])
  let budget = BRUSH_SHAPE_MAX_SAMPLES
  const edges = outline.closed && pts.length >= 3 ? pts.length : pts.length - 1
  for (let i = 0; i < edges; i += 1) {
    const a = pts[i]
    const b = pts[(i + 1) % pts.length]
    const steps = Math.max(1, Math.ceil(Math.hypot(b.x - a.x, b.y - a.y) / BRUSH_SHAPE_STEP))
    budget -= steps + 1
    if (!Number.isFinite(steps) || budget < 0) return true
    for (let k = 0; k <= steps; k += 1) {
      const t = k / steps
      if (hidden({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t })) return true
    }
  }
  if (!outline.closed || pts.length < 3) return false
  const cols = Math.ceil((box.maxX - box.minX) / BRUSH_SHAPE_STEP) + 1
  const rows = Math.ceil((box.maxY - box.minY) / BRUSH_SHAPE_STEP) + 1
  if (!Number.isFinite(cols * rows) || cols * rows > budget) return true
  for (let i = 0; i < cols; i += 1) {
    for (let j = 0; j < rows; j += 1) {
      const p = { x: box.minX + i * BRUSH_SHAPE_STEP, y: box.minY + j * BRUSH_SHAPE_STEP }
      if (pointInRing(p, pts) && hidden(p)) return true
    }
  }
  return false
}

/** Polígono que ENVOLVE a elipse (circunscrito): a amostragem nunca fica aquém da borda desenhada. */
function ellipseOutline(cx: number, cy: number, rx: number, ry: number): RegionPoint[] {
  const grow = 1 / Math.cos(Math.PI / ELLIPSE_OUTLINE_SIDES)
  return Array.from({ length: ELLIPSE_OUTLINE_SIDES }, (_, i) => {
    const a = (2 * Math.PI * i) / ELLIPSE_OUTLINE_SIDES
    return { x: cx + Math.cos(a) * rx * grow, y: cy + Math.sin(a) * ry * grow }
  })
}

/** O contorno de um desenho para `hasHiddenStretch`: traço aberto, forma com área fechada, texto no ponto de âncora. */
function drawingOutline(drawing: Drawing): ShapeOutline {
  switch (drawing.kind) {
    case 'freehand':
    case 'curve':
    case 'path':
      return { points: drawing.points, closed: false }
    case 'line':
      return {
        points: [
          { x: drawing.x1, y: drawing.y1 },
          { x: drawing.x2, y: drawing.y2 },
        ],
        closed: false,
      }
    case 'text':
      return { points: [{ x: drawing.x, y: drawing.y }], closed: false }
    case 'polygon':
      return { points: drawing.points, closed: true }
    case 'circle':
      return { points: ellipseOutline(drawing.cx, drawing.cy, drawing.radius, drawing.radius), closed: true }
    case 'ellipse':
      return { points: ellipseOutline(drawing.cx, drawing.cy, drawing.rx, drawing.ry), closed: true }
    case 'rect':
      return {
        points: [
          { x: drawing.x, y: drawing.y },
          { x: drawing.x + drawing.w, y: drawing.y },
          { x: drawing.x + drawing.w, y: drawing.y + drawing.h },
          { x: drawing.x, y: drawing.y + drawing.h },
        ],
        closed: true,
      }
  }
}

/**
 * MARCA DE COMPANHEIRO, por id de JOGADOR: nome e cor de sinal de quem está na
 * mesa. Montada pelo host (`net/hostSession.ts`), que é quem conhece os nomes.
 */
export type CompanionMarks = ReadonlyMap<string, TokenCompanion>

/**
 * Por id de ficha, a marca do jogador dono dela — só fichas de OUTROS
 * jogadores. Ficha que o próprio jogador também tem não entra: ela é dele.
 */
function companionsByToken(ownership: Record<string, string[]>, playerId: string, owned: ReadonlySet<string>, marks: CompanionMarks | undefined): Map<string, TokenCompanion> {
  const byToken = new Map<string, TokenCompanion>()
  if (marks === undefined) return byToken
  for (const [ownerId, tokenIds] of Object.entries(ownership)) {
    if (ownerId === playerId) continue
    const mark = marks.get(ownerId)
    if (mark === undefined) continue
    for (const id of tokenIds) {
      if (!owned.has(id) && !byToken.has(id)) byToken.set(id, { name: mark.name, color: mark.color })
    }
  }
  return byToken
}

/**
 * VULTO NO ESCURO: além desta fração do raio de visão de quem olha, a ficha de
 * outro jogador fora de toda luz chega sem rótulo. Metade do raio: perto o
 * bastante para ler o rosto, longe o bastante para o rótulo não entregar o
 * disfarce do outro lado da sala (a 700 px, na rodada 10).
 */
const SHADOW_DISTANCE_FRACTION = 0.5

/**
 * Quais fichas este jogador recebe como VULTO: as de OUTRO jogador (NPC não
 * muda; a própria nunca) mais longe que `SHADOW_DISTANCE_FRACTION` do raio de
 * TODA ficha dele e fora do raio de toda luz que ele recebe.
 * `otherPlayerTokenIds` já vem sem as fichas dele; `radiusOf` é o raio de
 * cada ficha dele (RAIO POR FICHA, ver `filterMapForGroup`). `litBy` diz se a
 * luz alcança o ponto de verdade (Luz L2): a parede entre a luz e a ficha
 * conta, senão a tocha do outro lado da cerca devolvia o rótulo de quem está
 * no escuro — à noite, com o raio curto, é um canal aberto.
 */
function shadowOfOtherPlayer(
  otherPlayerTokenIds: ReadonlySet<string>,
  ownTokens: readonly Token[],
  lights: readonly Light[],
  radiusOf: (token: Token) => number,
  litBy: (light: Light, at: RegionPoint) => boolean,
): (token: Token) => boolean {
  return (token) => {
    if (!otherPlayerTokenIds.has(token.id)) return false
    if (ownTokens.some((own) => Math.hypot(own.x - token.x, own.y - token.y) <= radiusOf(own) * SHADOW_DISTANCE_FRACTION)) return false
    const at = { x: token.x, y: token.y }
    return !lights.some((l) => Math.hypot(l.x - token.x, l.y - token.y) <= l.radius && litBy(l, at))
  }
}

/** O vulto: a peça no lugar, sem nome, sem cor (cinza da mesa), sem foto (a da forma inclusive) e sem aura. */
function asShadow(token: Token): Token {
  const { aura: _aura, fotoDaForma: _fotoDaForma, ...semAparencia } = token
  return { ...semAparencia, name: '', color: null, image: null, imageData: null }
}

/**
 * "QUEM VÊ" de cada pino, por id: os jogadores escolhidos pelo mestre. Pino
 * AUSENTE do mapa = "Todos" (o pino de sempre); presente com o conjunto vazio =
 * "Só estes" sem ninguém marcado, e ninguém recebe. A lista vive na sessão do
 * host (`net/hostSession.ts`), não no arquivo do mapa: id de jogador só existe
 * enquanto a sala está aberta.
 */
export type PinAudiences = ReadonlyMap<string, ReadonlySet<string>>

/**
 * O pino chega a este jogador pela lista de quem vê? Sem lista, sim. Sem
 * jogador (a tela da mesa, vista por todos), só o pino sem lista chega.
 */
function pinReachesPlayer(audiences: PinAudiences | undefined, pinId: string, playerId: string | undefined): boolean {
  const chosen = audiences?.get(pinId)
  return chosen === undefined || (playerId !== undefined && chosen.has(playerId))
}

/** O que o recorte já decidiu sobre UMA ficha antes de montá-la (`tokenForPlayer`). */
interface TokenCut {
  /** A ficha é de quem recebe o recorte (própria ou emprestada): a mochila vai. */
  isOwner: boolean
  /** O dono lê o nome de trabalho; o resto — a emprestada inclusive — lê o "Nome para os jogadores". */
  readsRealName: boolean
  /** A marca do guarda que ESTE recorte decidiu; `null` = nenhuma. */
  alert: WatchAlert | null
  /** AJUDANTE CONTRATADO: o acordo da SESSÃO, só na emprestada que vai a quem a segura. */
  contract: TokenContract | undefined
  /**
   * NPC EMPRESTADO: a ficha de NPC na posse de quem recebe, sem acordo — a tela dele não oferece nome nem foto.
   * A peça NPC que o host conta como ficha do jogador (`PlayerOnlyView.fichasDoPersonagem`) não é emprestada.
   */
  lentNpc: boolean
  /** MARCA DE COMPANHEIRO que ESTE recorte decidiu (`companionsByToken`); `undefined` = nenhuma. */
  companion: TokenCompanion | undefined
  /** VEÍCULO: a ficha do DONO está a bordo (e se é a motorista); `undefined` = a pé, ou ficha de outro. */
  aBordo?: TokenAboard
  /** VEÍCULO: a ficha é um veículo em que o jogador deste recorte pode subir. */
  embarcavel?: boolean
  /** MAPA DE CONTINENTE: a cor do pino que ESTE recorte decidiu (`pinoOf`); `undefined` = ficha de sempre. */
  pino?: string
  /** BARRA DE VIDA: a proporção que ESTE recorte decidiu (`barraVistaPeloJogador`); `undefined` = sem barra. */
  health?: TokenHealth
  /** MUDAR FICHA: a imagem da forma que o host achou na ficha de personagem ligada (`formas`); `undefined` = a foto de sempre. */
  fotoDaForma?: string
  /** CONDIÇÕES NA FICHA (E4a): as pastilhas que a ficha de personagem ligada acende (`pastilhas`); `undefined` = as do próprio token. */
  pastilhas?: PastilhasDoToken
}

/**
 * A ficha como o jogador pode recebê-la. Quem decide SE ela vai é o filtro de
 * `filterMapForGroup`; aqui se decide O QUE vai, e sai SEMPRE numa cópia.
 *
 * LISTA DO QUE VAI, no molde de `lightForPlayer`, e não "copia tudo e apaga o
 * que não pode": campo que o arquivo trouxer e o recorte não conhece (versão
 * futura, edição à mão, a agenda de um NPC) fica na máquina do mestre por
 * padrão. Campo novo na ficha só chega ao jogador entrando aqui.
 * - `name`: quem lê o real, o real; os outros, o "Nome para os jogadores"
 *   (`tokenAsSeenByPlayer`). `publicName` em si nunca vai.
 * - `image`/`imageData`: só foto AUTO-CONTIDA (`data:image/...`); caminho no
 *   disco do mestre vira `null`. Filtro por FORMA, não por nome.
 * - `rotation`: presente (0 inclusive) é a frente da ficha — nunca vira ausente.
 * - `color`: só `#rrggbb`; texto torto no campo não sai.
 * - `conditions`: só os ids da lista (`tokenConditionsOf`).
 * - `health`: só a deste recorte (`cut.health`): a PROPORÇÃO da ficha do
 *   sistema ligada, na ficha de jogador ou na que ele controla (`lib/vidaDaFicha.ts`).
 *   A vida antiga gravada no token (`Token.health` do mapa) nunca sai.
 * - `alerta`: só a marca deste recorte; a gravada no mapa e o cone (`vigia`) ficam.
 * - `secret`: a tela do dono pinta a própria ficha secreta mais apagada.
 * - `mochila`: só a do DONO, item a item com id e nome (`readCarriedItems`).
 * - `moedas`: só a bolsa do DONO, e só inteiro positivo (`readMoedas`).
 * - `contrato`: só o da sessão (`cut.contract`); o gravado no mapa nunca.
 * - `emprestada`: só a deste recorte (`cut.lentNpc`); a gravada no mapa nunca.
 * - `locked`: só na ficha do DONO, e só travada (o cadeado da tela dele); na
 *   de outro diria quem o mestre está segurando.
 * - `congelado`: a mesma regra do `locked` — só na do DONO e só `true` (o
 *   floco e o aviso "Congelado pelo mestre"; `lib/congelar.ts`).
 * - `piso`: o da ficha (só as do piso do recorte chegam aqui, então não conta
 *   nada de outro piso); a escada da tela dele decide subir ou descer por ele.
 * - `companion`: só a marca deste recorte (`cut.companion`, nome e cor de quem
 *   está na mesa); a gravada no mapa do mestre nunca.
 * - `fala`: o que o NPC diz agora (passo "Falar" da patrulha), só texto e no teto.
 * - `aBordo`: só na ficha do DONO e só `{ motorista }` (`cut.aBordo`) — a tela
 *   dele diz "No veículo · motorista" e oferece "Descer"; quem mais vai a bordo, não.
 * - `embarcavel`: só a marca deste recorte (`cut.embarcavel`) no veículo que ele
 *   vê — o botão "Subir"; lugares e passageiros, não.
 * - `pino`: só a cor que este recorte decidiu (`cut.pino`, MAPA DE CONTINENTE),
 *   na ficha de jogador que já sai; a lista de donos fica no mestre.
 * - `aura`: o tipo da lista e o interruptor (`lerAura`), em toda ficha que ele
 *   vê: é aparência, como a cor. O vulto sai sem ela (`asShadow`).
 * - `fotoDaForma`: só a imagem deste recorte (`cut.fotoDaForma`, MUDAR FICHA),
 *   e só referência de mídia ou a embutida. O id do cartão (`formaVisivel`) fica:
 *   a ficha de personagem é do mestre.
 * Ficam de fora, entre outros: `vigia`, `patrulha` (por onde o NPC vai passar),
 * `rotina` (os postos, com a cena de cada um), `levadoPor` (aponta para ficha
 * que o recorte pode ter escondido), `veiculo` (lugares e a lista de quem vai
 * a bordo: o id entregaria ficha que a névoa ou o mestre escondem — de TODA
 * ficha, a do dono inclusive), `npc`, `playerCharacter` (diria quais
 * fichas estão sem dono), `hidden` (ficha oculta nem chega aqui) e
 * `characterId` (vínculo do mestre; o jogador recebe `null`).
 */
function tokenForPlayer(token: Token, cut: TokenCut): Token {
  const forPlayer: Token = {
    id: token.id,
    characterId: null,
    name: tokenAsSeenByPlayer(token, cut.readsRealName).name,
    x: token.x,
    y: token.y,
    size: token.size,
    image: isTokenPhotoData(token.image) ? token.image : null,
  }
  if (token.imageData !== undefined) forPlayer.imageData = isTokenPhotoData(token.imageData) ? token.imageData : null
  if (token.rotation !== undefined) forPlayer.rotation = token.rotation
  if (parseHexColor(token.color) !== null) forPlayer.color = token.color
  // CONDIÇÕES NA FICHA (E4a): com ficha de personagem ligada, as pastilhas vêm dela (`cut.pastilhas`,
  // montadas pelo host com as do token juntas); sem, as do próprio token, como sempre.
  const conditions = cut.pastilhas?.conditions ?? tokenConditionsOf(token)
  if (conditions.length > 0) forPlayer.conditions = [...conditions]
  // CONDIÇÃO CRIADA PELO MESTRE: já limpa campo a campo (`condicoesPropriasOf`): só texto curto, cor `#rrggbb`, id de
  // desenho da biblioteca e símbolo de até 2 caracteres. As da ficha passam pelo mesmo leitor. Depois, a lista do que PASSA
  // (`condicaoParaOJogador`; LC-2 (i) do laboratório, o 23 e o E6): o desenho, o tipo e as regras (as peças, o prazo e as
  // saídas; a regra de antes já em peças), as mesmas da lista da batalha; o "Confira", a origem e a regra crua (`regra`,
  // `n`, `gatilho`) ficam com o mestre.
  const condicoesProprias = (cut.pastilhas?.condicoesProprias ?? condicoesPropriasOf(token)).map(condicaoParaOJogador)
  if (condicoesProprias.length > 0) forPlayer.condicoesProprias = condicoesProprias
  if (cut.health !== undefined) forPlayer.health = { ...cut.health }
  if (cut.alert !== null) forPlayer.alerta = cut.alert
  if (token.secret !== undefined) forPlayer.secret = token.secret
  if (cut.isOwner) {
    const mochila = readCarriedItems(token.mochila)
    // EFEITO DO ITEM (Fase 7, decisão C8): a vaga vai com a frase do efeito, nunca com as peças; o host lê as dele.
    if (mochila !== undefined) forPlayer.mochila = mochila.map(semAsPecasDoEfeito)
    // BOLSA: mesma regra da mochila — só o dono lê quanto a ficha carrega.
    const moedas = readMoedas(token.moedas)
    if (moedas !== undefined) forPlayer.moedas = moedas
  }
  if (cut.contract !== undefined) forPlayer.contrato = { ...cut.contract }
  if (cut.lentNpc) forPlayer.emprestada = true
  // FICHA SEGURADA PELO MESTRE: a trava só atravessa na ficha do próprio
  // jogador, onde vira o cadeado da tela dele. Na de outro (colega, NPC que o
  // mestre segura) ela diria quem o mestre está segurando.
  if (cut.isOwner && token.locked === true) forPlayer.locked = true
  // CONGELAR FICHA: mesma mão da trava — só na do dono; na de outro diria quem o mestre congelou.
  if (cut.isOwner && estaCongelada(token)) forPlayer.congelado = true
  // PISOS NA MESMA CENA: a escada da tela dele (`escadaDaFicha`) lê o piso da
  // ficha para saber se sobe ou desce. Só vai piso válido e fora do térreo
  // (térreo é o campo ausente, como no arquivo — `comPiso`).
  if (ehPiso(token.piso) && token.piso !== 0) forPlayer.piso = token.piso
  if (cut.companion !== undefined) forPlayer.companion = { name: cut.companion.name, color: cut.companion.color }
  // FALA DO NPC (passo "Falar" da patrulha): vai junto com a ficha que ele vê,
  // só texto, no teto do balão. A macro que a produziu (`patrulha`) fica.
  if (typeof token.fala === 'string' && token.fala !== '') forPlayer.fala = token.fala.slice(0, FALA_MAX_LETRAS)
  if (cut.aBordo !== undefined) forPlayer.aBordo = { motorista: cut.aBordo.motorista }
  if (cut.embarcavel === true) forPlayer.embarcavel = true
  if (cut.pino !== undefined) forPlayer.pino = cut.pino
  // AURA DA FICHA: aparência, vai com a ficha que ele vê; só o tipo da lista e o interruptor.
  const aura = lerAura(token.aura)
  if (aura !== null) forPlayer.aura = aura
  // Transformações (M4b): e a marca de que ela vem da forma ligada (o menu "Aura" dele some enquanto ela vale).
  if (aura !== null && token.auraDaForma === true) forPlayer.auraDaForma = true
  // MUDAR FICHA: a imagem da forma que o host achou na ficha ligada; caminho de disco ou URL de fora não sai.
  if (ehImagemDaMesa(cut.fotoDaForma)) forPlayer.fotoDaForma = cut.fotoDaForma
  // CAMADA: só o id (o nome fica no modelo do mestre), para a tela do jogador
  // pôr a ficha no nó da camada; a torta sai em `recorteSemCamadaTorta`.
  if (token.camada !== undefined) forPlayer.camada = token.camada
  return forPlayer
}

/** Uma ficha que quem chega sem personagem pode pedir: só o id e o nome. */
export interface ClaimableToken {
  tokenId: string
  name: string
}

/**
 * A LISTA DE FICHAS LIVRES de quem entra sem personagem. Vai a quem ainda não
 * tem visão nenhuma, então não passa pelo recorte da névoa: entra só o que o
 * MESTRE oferece — ficha marcada "Ficha de jogador" —, e nunca a que ele
 * esconde (secreta, oculta no editor, em camada oculta) nem a que já é de
 * alguém (`taken`: dono conectado ou não, assento guardado). Sai só id e nome:
 * nem cena, nem posição. Em ordem de nome; ficha repetida entre cenas, uma vez.
 */
export function claimableTokensForPlayer(maps: readonly MapData[], taken: ReadonlySet<string>): ClaimableToken[] {
  const seen = new Set<string>()
  const out: ClaimableToken[] = []
  for (const map of maps) {
    for (const token of fichasNaCamadaDoJogador(map)) {
      if (token.playerCharacter !== true || token.secret === true || token.hidden === true) continue
      if (taken.has(token.id) || seen.has(token.id)) continue
      seen.add(token.id)
      out.push({ tokenId: token.id, name: token.name })
    }
  }
  return out.sort((a, b) => a.name.localeCompare(b.name, 'pt-BR') || a.tokenId.localeCompare(b.tokenId))
}

/**
 * "REVELAR PARA…" de ficha secreta, escada secreta e zona oculta, por id do
 * item: os jogadores que DESCOBRIRAM. O contrário de `PinAudiences`: item
 * AUSENTE (ou com o conjunto vazio) = escondido de todos, como sempre; quem
 * está no conjunto recebe o item como se ele não fosse secreto — a ficha ainda
 * exige visão, e a zona deixa de esconder só para ele. Vive na sessão do host,
 * pelo mesmo motivo do "Quem vê": id de jogador só existe com a sala aberta.
 */
export type SecretReveals = ReadonlyMap<string, ReadonlySet<string>>

/** O marcador de "Oculta para jogadores" é do editor do mestre: a sala aberta sai sem ele. */
function withoutSecretMark(region: Region): Region {
  if (region.secret !== true) return region
  const copy = { ...region }
  delete copy.secret
  return copy
}

/** Ponto estritamente dentro do polígono: em cima do muro conta como fora (mesma regra do teto). */
function strictlyInside(points: readonly RegionPoint[], p: RegionPoint): boolean {
  return pointInPolygonInclusive(p, points) && !pointOnPolygonBorder(p, points)
}

/**
 * LUZ VISTA DE LONGE: o que o jogador recebe de uma luz fora da visão dele.
 * Montada campo a campo para nada além do ponto atravessar: raio 0 (sem halo,
 * então nada do que a luz ilumina aparece), sem a ficha que a carrega e sem
 * as marcas de editor do mestre.
 */
function farLightPoint(light: Light): Light {
  return { id: light.id, x: light.x, y: light.y, radius: 0, color: light.color, intensity: light.intensity, vistaDeLonge: true }
}

/** "Raio de visão aqui" que vale: número finito e positivo; o resto é ignorado. */
function roomVisionRadiusOf(region: Region): number | null {
  const raio = region.room?.raioDeVisao
  return typeof raio === 'number' && Number.isFinite(raio) && raio > 0 ? raio : null
}

interface RadiusRoom {
  points: RegionPoint[]
  radius: number
  area: number
}

/**
 * Raio de visão da ficha: o da Sala MAIS DE DENTRO (menor área) com "Raio de
 * visão aqui" que contém a ficha; sem nenhuma, o do jogador. Nome distinto do
 * `visionRadiusAt` de `./hazards` (a fumaça), que é aplicado por cima deste.
 */
function roomVisionRadiusAt(point: RegionPoint, rooms: readonly RadiusRoom[], playerRadius: number): number {
  let best: RadiusRoom | null = null
  for (const room of rooms) {
    if (!pointInPolygonInclusive(point, room.points)) continue
    if (best === null || room.area < best.area) best = room
  }
  return best === null ? playerRadius : best.radius
}

/**
 * VISÃO DOS JOGADORES no editor do mestre (pedido de 25/11/2026): o raio que a
 * ficha olho enxerga AGORA, com as regras do `radiusOf` do recorte — a Sala
 * mais de dentro com "Raio de visão aqui" troca o raio, a CEGUEIRA vê a metade
 * e a ZONA DE PERIGO corta por cima (`visionRadiusAt`). `raioDoDono` é o que a
 * sessão aplica à ficha (`HostSession.tokenVisionRadii`: cena, fator, período,
 * a emprestada com o raio do dono). A Sala conta como para o jogador: a
 * escondida pelo mestre, ou dentro de uma escondida, não muda o raio; a
 * secreta só conta com a ficha dentro dela, que é quando ela abre para ele.
 */
export function raioDaFichaParaOMestre(map: MapData, token: Pick<Token, 'x' | 'y'>, raioDoDono: number, cega: boolean): number {
  const ponto = { x: token.x, y: token.y }
  const fechada = (r: Region): boolean => r.hidden === true || (r.secret === true && !strictlyInside(r.points, ponto))
  const salas: RadiusRoom[] = []
  for (const r of map.regions) {
    const raio = roomVisionRadiusOf(r)
    if (raio === null || !isUsablePolygon(r.points) || fechada(r)) continue
    if (r.parentId !== undefined && ancestorsOf(map.regions, r.id).some(fechada)) continue
    salas.push({ points: r.points, radius: raio, area: Math.abs(signedArea(r.points)) })
  }
  const normal = roomVisionRadiusAt(ponto, salas, raioDoDono)
  return visionRadiusAt(map, ponto, cega ? normal / 2 : normal)
}

/**
 * Porta explorada que o jogador nunca viu: aparece fechada e destrancada, já
 * com a cor dela (COR DA PORTA) — a cor é aparência, igual de longe e de perto.
 */
function unseenDoor(door: DoorState): DoorState {
  const unseen: DoorState = { open: false, locked: false, kind: door.kind }
  if (door.cor !== undefined) unseen.cor = door.cor
  return unseen
}

/**
 * A porta como o jogador a vê: aberta ou fechada, nunca trancada — e sem o
 * "Abre com" (CHAVE ABRE PORTA): o jogador nunca descobre que portas uma chave
 * abre. Quem tem a chave só lê o nome dela na recusa do toque (`hostSession`).
 * Aberta E trancada (mapa ou lembrança de antes da regra) fecha antes de o
 * cadeado sair (`closeIfLocked`): o host já a trata como fechada
 * (`isDoorPassable`), e sem isso o jogador a receberia aberta e destrancada.
 */
function withoutLock(door: DoorState): DoorState {
  const { abreCom: _chave, fechadura, ...semChave } = closeIfLocked(door)
  // FECHADURA: vai só enquanto a porta está trancada, sem o segredo (é o que dá o "Tentar abrir");
  // destrancada, some. Diz ao jogador que esta porta está trancada: o cadeado, o teclado e o disco se veem.
  if (!door.locked || fechadura === undefined) return { ...semChave, locked: false }
  return { ...semChave, locked: false, fechadura: fechaduraParaOJogador(fechadura) }
}

/**
 * MEMÓRIA DA PLANTA — a última versão de cada item estático que o jogador VIU,
 * por id. É o que o explorado mostra fora da visão atual: o lugar como ele o
 * deixou, e não como o mestre o deixou depois. Parede nova, desabamento,
 * bilhete reescrito ou pino novo longe dele só chegam quando ele volta a ver o
 * lugar. Vive no mestre (`net/hostSession.ts`), uma por jogador e por cena;
 * nunca sai pela rede inteira — só o que o recorte escolhe dela.
 */
export interface PlanMemory {
  walls: ReadonlyMap<string, Wall>
  floor: ReadonlyMap<string, FloorPiece>
  regions: ReadonlyMap<string, Region>
  drawings: ReadonlyMap<string, Drawing>
  markers: ReadonlyMap<string, MapMarker>
  lines: ReadonlyMap<string, MapLine>
  stairs: ReadonlyMap<string, Stair>
  pins: ReadonlyMap<string, Pin>
  /**
   * CONSTRUÇÕES (12/11/2026): a torre que o jogador viu fica lembrada, como o telhado da casa. Opcional: a memória
   * de antes (mesa retomada, `lib/savedTable.ts`) abre sem ela, e a torre volta à memória na próxima vez que ele a vê.
   */
  construcoes?: ReadonlyMap<string, MapData['props'][number]>
}

export function emptyPlanMemory(): PlanMemory {
  return { walls: new Map(), floor: new Map(), regions: new Map(), drawings: new Map(), markers: new Map(), lines: new Map(), stairs: new Map(), pins: new Map() }
}

function byId<T extends { id: string }>(items: readonly T[]): Map<string, T> {
  return new Map(items.map((item) => [item.id, item]))
}

/** Só os itens de `all` cujo id saiu em `sent`, na versão ORIGINAL (a do mapa, não a recortada). */
function keepSent<T extends { id: string }>(all: ReadonlyMap<string, T>, sent: readonly { id: string }[]): Map<string, T> {
  const ids = new Set(sent.map((item) => item.id))
  return new Map([...all].filter(([id]) => ids.has(id)))
}

/**
 * "Revelar planta" do mestre: o jogador passa a lembrar a planta como ela está
 * AGORA — só o que a revelação de fato mostra.
 *
 * NÃO entra o que está num lugar escondido NA HORA de revelar (zona oculta
 * ativa, sala secreta, interior de teto): lá o explorado também não é marcado
 * (`playerBlockedRings`), então o jogador nunca viu nem explorou o lugar. Se
 * entrasse, desligar a zona ou tirar o teto depois, com o jogador longe,
 * mandaria pela rede a versão "lembrada" de uma sala que ele nunca viu.
 * Também não entra item oculto ou secreto: ele não foi mostrado.
 *
 * A decisão de lugar é a MESMA do recorte: o próprio `filterMapForPlayer`, sem
 * token (ninguém vê nada agora) e com tudo na memória, diz o que sairia como
 * lembrado. Camada escondida não conta: é interruptor do mapa inteiro, e
 * religá-la mostra a planta revelada como sempre mostrou. Vale para os dois
 * olhos: "Mestre vê" (`hiddenLayers`) e "Jogadores veem" (`ocultasDoJogador`).
 */
export function planOfWholeMap(map: MapData): PlanMemory {
  const everything: PlanMemory = {
    walls: byId(map.walls),
    floor: byId(map.floor),
    regions: byId(map.regions),
    drawings: byId(map.drawings),
    markers: byId(map.markers),
    lines: byId(map.lines),
    stairs: byId(map.stairs),
    // DESAFIOS: o selo entra na planta revelada como o pino ▷ de antes (o recorte decide se sai).
    pins: byId([...(map.pins ?? []), ...pinosDosDesafios(map, 'mesa')]),
    // CONSTRUÇÕES (12/11/2026): a planta revelada mostra as construções como mostra os telhados.
    construcoes: byId(map.props.filter((p) => ehConstrucao(p.mobilia))),
  }
  const { map: shown } = filterMapForPlayer({ ...map, hiddenLayers: [], ocultasDoJogador: [] }, '', {}, 0, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, everything)
  return {
    walls: keepSent(everything.walls, shown.walls),
    floor: keepSent(everything.floor, shown.floor),
    regions: keepSent(everything.regions, shown.regions),
    drawings: keepSent(everything.drawings, shown.drawings),
    markers: keepSent(everything.markers, shown.markers),
    lines: keepSent(everything.lines, shown.lines),
    stairs: keepSent(everything.stairs, shown.stairs),
    pins: keepSent(everything.pins, shown.pins),
    construcoes: keepSent(everything.construcoes ?? new Map(), shown.props),
  }
}

/** De onde veio a versão que sai: a vista agora, a lembrada, ou a nunca vista (planta fora da memória). */
type RecallSource = 'agora' | 'lembrado' | 'nunca-visto'

interface RecallRules<T> {
  /**
   * O mestre deixa o jogador receber o item (não está oculto nem secreto).
   * Vale para a versão atual E para a lembrada: a memória nunca devolve o que o
   * mestre esconde. A lembrança de item escondido fica guardada SEM sair
   * (desfeito o oculto, volta a versão que ele viu), a menos que o jogador veja o
   * lugar enquanto está escondido: aí ele viu o lugar sem o item e esquece.
   */
  allowed: (item: T) => boolean
  /**
   * A camada do item está à mostra (`hiddenLayers`). Camada escondida não sai,
   * mas NÃO apaga a memória: é um interruptor do mapa inteiro, e religá-lo não
   * pode deixar o explorado de todo jogador vazio.
   */
  shown: (item: T) => boolean
  /**
   * O lugar do item permite mandá-lo (sala secreta, teto fechado, zona oculta).
   * Lugar escondido não apaga a memória: ligar e desligar uma zona longe do
   * jogador não pode deixar buraco sem chão nem sala no explorado dele.
   */
  placeOk: (item: T) => boolean
  /** O item está na visão ATUAL do jogador. */
  seenNow: (item: T) => boolean
  /** Item que o jogador nunca viu (ou esqueceu) ainda sai. */
  unseenOk: (item: T) => boolean
}

interface Recalled<T> {
  items: { item: T; source: RecallSource }[]
  plan: Map<string, T>
}

/**
 * Escolhe, item a item, a versão que o jogador recebe.
 *
 * `all`: a lista do mapa do mestre. Item que o mestre esconde agora
 * (`rules.allowed` ou `rules.placeOk` falso) não sai: o jogador não recebe nem
 * a versão que viu antes, mas ela fica na memória. Saem na ordem do mapa; os
 * apagados que ele lembra, no fim.
 *
 * Sem `memory` (quem não guarda memória por jogador), o explorado mostra o
 * presente: é a regra antiga, e `unseenOk` é que decide.
 */
function recallItems<T extends { id: string }>(
  all: readonly T[],
  memory: ReadonlyMap<string, T> | undefined,
  rules: RecallRules<T>,
): Recalled<T> {
  const items: { item: T; source: RecallSource }[] = []
  const plan = new Map<string, T>()
  for (const current of all) {
    const remembered = memory?.get(current.id)
    const allowedNow = rules.allowed(current)
    if (allowedNow && !rules.shown(current)) {
      if (remembered !== undefined) plan.set(current.id, remembered)
      continue
    }
    if (allowedNow && rules.placeOk(current) && rules.seenNow(current)) {
      items.push({ item: current, source: 'agora' })
      plan.set(current.id, current)
      continue
    }
    // O lugar lembrado está à vista e o item não está lá como era: ele vê que mudou e esquece.
    if (remembered !== undefined && rules.allowed(remembered) && rules.shown(remembered) && !rules.seenNow(remembered)) {
      if (allowedNow && rules.placeOk(remembered)) {
        items.push({ item: remembered, source: 'lembrado' })
        plan.set(current.id, remembered)
        continue
      }
      // O mestre esconde agora o item ou o lugar lembrado (oculto, secreto, zona,
      // sala secreta, teto): não sai, mas a lembrança fica para quando ele desfizer.
      plan.set(current.id, remembered)
    }
    if (allowedNow && rules.placeOk(current) && rules.unseenOk(current)) items.push({ item: current, source: 'nunca-visto' })
  }
  if (memory === undefined) return { items, plan }
  const present = new Set(all.map((item) => item.id))
  // Apagado pelo mestre depois que o jogador viu: continua na memória até ele ver o lugar vazio.
  for (const [id, remembered] of memory) {
    if (present.has(id) || !rules.allowed(remembered)) continue
    if (!rules.shown(remembered)) {
      plan.set(id, remembered)
      continue
    }
    if (rules.seenNow(remembered)) continue
    // Lugar escondido agora (zona, sala secreta, teto): guarda sem mandar.
    if (rules.placeOk(remembered)) items.push({ item: remembered, source: 'lembrado' })
    plan.set(id, remembered)
  }
  return { items, plan }
}

/**
 * MEMÓRIA SEM SPOILER na SAÍDA. Com memória da planta (`memoryMode`), cada item
 * sai na versão que `recallItems` escolheu — a vista agora, a lembrada, ou a
 * nunca vista que `unseenOk` deixa — e NÃO sai se ela não escolheu nenhuma; o
 * apagado que ele ainda lembra entra no fim. `alsoCurrent`: item que a regra
 * do tipo manda por outro caminho (marco, escada, cômodo lembrado, chão
 * recortado pelo pincel) sai na versão de agora. Sem memória, a lista do mapa.
 */
function recalledList<T extends { id: string }>(
  all: readonly T[],
  recalled: Recalled<T>,
  memoryMode: boolean,
  alsoCurrent: (item: T) => boolean = () => false,
): T[] {
  if (!memoryMode) return [...all]
  const byId = new Map(recalled.items.map(({ item }) => [item.id, item]))
  const present = new Set(all.map((item) => item.id))
  return [
    ...all.flatMap((current) => {
      const version = byId.get(current.id)
      if (version !== undefined) return [version]
      return alsoCurrent(current) ? [current] : []
    }),
    ...recalled.items.filter(({ item }) => !present.has(item.id)).map(({ item }) => item),
  ]
}

/** Passo das amostras de visão ao longo de uma parede, em células da grade. */
const WALL_SAMPLE_STEP_CELLS = 1

/**
 * Amostras dos DOIS lados de uma parede, ao longo dela, a `distance` px do
 * traço. A visão para NA parede, então amostra em cima do traço cai na borda
 * do anel; uma por célula da grade (mais as pontas) acha trecho visto de
 * parede comprida que as 3 amostras de `wallSamples` perderiam.
 */
function wallSideSamples(wall: Wall, grid: number, distance: number): RegionPoint[] {
  const dx = wall.x2 - wall.x1
  const dy = wall.y2 - wall.y1
  const len = Math.hypot(dx, dy)
  if (len === 0 || !Number.isFinite(len)) return [wallMidpoint(wall)]
  const steps = Math.max(1, Math.ceil(len / Math.max(1, grid * WALL_SAMPLE_STEP_CELLS)))
  const nx = (-dy / len) * distance
  const ny = (dx / len) * distance
  const out: RegionPoint[] = []
  // Meio de cada trecho, não as pontas: a ponta é o canto, que a parede vizinha já mostra.
  for (let i = 0; i < steps; i += 1) {
    const x = wall.x1 + (dx * (i + 0.5)) / steps
    const y = wall.y1 + (dy * (i + 0.5)) / steps
    out.push({ x: x + nx, y: y + ny }, { x: x - nx, y: y - ny })
  }
  return out
}

/** Folga além da meia espessura onde a sonda da parede com textura olha (px do mundo). */
const SONDA_ALEM_DO_CORPO_PX = 1

/**
 * As amostras que dizem se a parede está À VISTA: as dos dois lados a
 * `DOOR_VISION_PROBE` px e, na parede com textura, também as de meia espessura
 * + 1 px (caça de 12/11/2026, N1 passo 3). A parede com textura colada atrás de
 * uma lisa (o cais do Reino de Goa: 2,47 px) tem as amostras de 2 px além da
 * lisa, fora da visão, e não saía no pacote, embora o corpo dela estivesse na
 * borda do que ele vê. A amostra mais longe só alcança o corpo da própria
 * parede: conta como vista a parede cujo desenho já está na borda da visão.
 */
function wallSeenSamples(wall: Wall, grid: number): RegionPoint[] {
  const perto = wallSideSamples(wall, grid, DOOR_VISION_PROBE)
  if (!paredeComMaterial(wall)) return perto
  const corpo = espessuraDoMaterial(wall, grid) / 2 + SONDA_ALEM_DO_CORPO_PX
  return corpo > DOOR_VISION_PROBE ? [...perto, ...wallSideSamples(wall, grid, corpo)] : perto
}

/** Profundidade mínima, em px de mundo, para um vértice da visão contar como DENTRO de uma peça de chão. */
const FLOOR_SEEN_DEPTH = 1

/**
 * As fichas que são OLHOS do jogador neste mapa: dele, na camada visível, não
 * escondidas pelo mestre e sem acordo de ajudante "sem visão". É daqui que sai
 * a visão do recorte e é também quem pode entregar memória ao jogador
 * (MEMÓRIA POR FICHA, `net/hostSession.ts`): ficha que não é olho não herda
 * nem grava mapa.
 */
export function playerEyeTokens(
  map: MapData,
  playerId: string,
  ownership: Record<string, string[]>,
  loans?: ReadonlyMap<string, TokenContract>,
): Token[] {
  const owned = new Set(ownership[playerId] ?? [])
  return fichasNaCamadaDoJogador(map).filter((t) => owned.has(t.id) && !t.hidden && loans?.get(t.id)?.visao !== false)
}

/**
 * PISOS NA MESMA CENA — o piso que o jogador vê nesta cena: o da primeira
 * ficha que é OLHO dele; sem olho (só ajudante sem visão), o da primeira ficha
 * dele; sem ficha nenhuma, o térreo. O recorte e a memória do host usam este
 * mesmo número (`net/hostSession.ts`), então nunca discordam.
 */
export function pisoDoJogador(
  map: MapData,
  playerId: string,
  ownership: Record<string, string[]>,
  loans?: ReadonlyMap<string, TokenContract>,
): number {
  return pisoDoGrupo(map, [{ tokenIds: ownership[playerId] ?? [] }], loans)
}

/**
 * TELA DA MESA com pisos: o piso do grupo é o do PRIMEIRO membro que tem
 * ficha (na ordem dos membros e, dentro dele, na ordem da posse), pela mesma
 * regra de `pisoDoJogador`. Um piso só por recorte: a TV nunca mistura dois
 * pisos, então nada de um piso vaza pelo recorte do outro.
 */
export function pisoDoGrupo(
  map: MapData,
  viewers: readonly Pick<GroupViewer, 'tokenIds'>[],
  loans?: ReadonlyMap<string, TokenContract>,
): number {
  // "Primeira" na ordem da posse (a ordem em que o mestre deu as fichas), não na do mapa.
  const ids = viewers.flatMap((viewer) => viewer.tokenIds)
  const olhos = new Map(
    fichasNaCamadaDoJogador(map)
      .filter((t) => !t.hidden && loans?.get(t.id)?.visao !== false)
      .map((t) => [t.id, t]),
  )
  const fichas = new Map(map.tokens.map((t) => [t.id, t]))
  for (const porOrdem of [olhos, fichas]) {
    for (const id of ids) {
      const ficha = porOrdem.get(id)
      if (ficha !== undefined) return pisoDe(ficha)
    }
  }
  return 0
}

/**
 * `explored`: memória do jogador ANTES desta visão (quem marca é o chamador).
 * Só a planta estática (regiões, desenhos e textos, escadas, portas, linhas,
 * marcadores) entra por estar explorada; token, prop e luz mudam de lugar e
 * continuam exigindo visão atual, senão a memória viraria espionagem.
 * `seenDoors`: último estado visto de cada porta (somente leitura). Porta
 * explorada fora da visão sai com esse estado, nunca com o atual: senão o
 * jogador longe veria o mestre abrir ou destrancar a porta.
 * `pinAudiences`: quem vê cada pino (`PinAudiences`); ausente = todo pino é de todos.
 * `enteredRooms`: Salas deste mapa em que o jogador JÁ entrou (texto da sala).
 * O texto de entrada dela continua no recorte depois que ele sai, para tocar
 * no rótulo e reler; de Sala onde ele nunca entrou o texto não sai.
 * `loans`: AJUDANTE CONTRATADO — acordo de cada ficha EMPRESTADA a este
 * jogador (id da ficha → acordo). Ficha emprestada sem `visao` anda com ele,
 * mas não é olho dele: não gera visão, não abre teto nem cartão de Sala. Ela
 * sai com o nome público do NPC (nunca o de trabalho) e com o `contrato`; o
 * `contrato` que vier do mapa do mestre é apagado de toda ficha.
 * `seenRooms`: CÔMODOS LEMBRADOS (`RoomMeta.comodo`) deste mapa que o jogador
 * já viu — o que o chamador guardou de `rememberedRooms` nos recortes de antes.
 * `secretReveals`: a quem o mestre revelou cada ficha secreta, escada secreta
 * e zona oculta (`SecretReveals`); ausente = segredo de todos.
 * `discoveredSecretRooms`: salas secretas deste mapa que ESTE jogador já
 * descobriu (esteve com a ficha dentro, `occupiedSecretRooms`). Abrem só para
 * ele, como se a ficha ainda estivesse lá; o resto da regra (névoa, explorado)
 * continua valendo.
 * `peekDoorIds`: portas que ESTE jogador está espiando agora ("Espiar", o host
 * decide e marca o prazo). A visão dele atravessa essas portas como se
 * estivessem abertas; o estado da porta no pacote continua o real.
 * `remembered`: memória da planta do jogador (`PlanMemory`). Com ela, o
 * explorado fora da visão mostra a versão LEMBRADA de cada item e nada do que o
 * jogador nunca viu (a parede que o mestre ergueu longe dele não aparece). Sem
 * ela, o explorado mostra o presente — só para quem não guarda memória por
 * jogador; o host sempre passa.
 * `seenMarks`: ids das marcas de jogador (bilhete no lugar) que ESTE jogador já
 * viu. No explorado só sai marca daqui; marca nova sai só pela visão atual —
 * senão o bilhete cravado no escuro lembrado entregaria onde o colega está agora.
 * `oneWayExits`: por pino, as saídas cujo par é a chegada oculta
 * (`oneWayExitsOf`, montado pelo host, que enxerga a outra cena). Ausente =
 * nenhuma passagem sai marcada "Só ida".
 * `companions`: nome e cor de cada jogador da mesa (`CompanionMarks`). A ficha
 * de outro jogador que SAI no recorte leva a marca dele; ausente = nenhuma
 * ficha sai marcada.
 * `barras`: BARRA DE VIDA — por token, a proporção da ficha do sistema ligada
 * (`barrasParaJogador`, montado pelo host, que tem os personagens). Ausente =
 * nenhuma ficha sai com barra.
 * `formas`: MUDAR FICHA — por token, a imagem da forma que ele mostra
 * (`formasVisiveisDoMapa`, montado pelo host, que tem os personagens). Ausente =
 * toda ficha sai com a foto de sempre.
 * `pastilhas`: CONDIÇÕES NA FICHA (E4a) — por token, as pastilhas que a ficha de
 * personagem ligada acende (`pastilhasDasFichasDoMapa`, montado pelo host, que
 * tem os personagens). Ausente = cada ficha sai com as do próprio token.
 */
/**
 * O QUE O RECORTE DO JOGADOR PODE LEVAR, chave a chave (análise 18/11/2026,
 * 2.2). O recorte nasce de `...map` e tira campo a campo: campo novo do mapa
 * atravessava sozinho (a moldura atravessou assim). Esta tabela é a lista
 * branca no fim do recorte. `Record<keyof MapData, ...>` obriga quem cria um
 * campo no mapa a decidir aqui: o tsc acusa a chave que falta.
 * - `vai`: sai, já recortado pelas regras de `filterMapForPlayer`;
 * - `fica`: nunca sai, mesmo que alguma regra esqueça de tirar.
 * Chave que nem é do mapa (arquivo antigo com campo solto) também não sai.
 * Toda chave obrigatória do `MapData` é `vai` (o recorte a leva vazia quando é do mestre).
 */
const CHAVES_DO_RECORTE: Readonly<Record<keyof MapData, 'vai' | 'fica'>> = {
  id: 'vai',
  name: 'vai',
  width: 'vai',
  height: 'vai',
  grid: 'vai',
  desafios: 'fica',
  documentos: 'fica',
  papeisNoChao: 'vai',
  semJumpscare: 'fica',
  gridOffset: 'vai',
  encaixeNaGrade: 'fica',
  grupos: 'fica',
  gridShape: 'vai',
  showGrid: 'vai',
  gridSettings: 'vai',
  background: 'vai',
  walls: 'vai',
  lights: 'vai',
  regions: 'vai',
  tokens: 'vai',
  props: 'vai',
  stairs: 'vai',
  drawings: 'vai',
  floor: 'vai',
  floorStyle: 'vai',
  lines: 'vai',
  markers: 'vai',
  concealZones: 'vai',
  pins: 'vai',
  marcas: 'vai',
  frame: 'vai',
  fog: 'vai',
  hiddenLayers: 'vai',
  lockedLayers: 'vai',
  ocultasDoJogador: 'fica',
  opacidadeDasCamadas: 'fica',
  versaoDasCamadas: 'fica',
  modeloCamadas: 'fica',
  camadasDoJogador: 'vai',
  scale: 'vai',
  measurementMode: 'vai',
  visionCells: 'fica',
  dark: 'fica',
  offFloor: 'vai',
  faceRangeCells: 'vai',
  tamanhoDaFichaAoEntrar: 'fica',
  ownerId: 'vai',
  scenarioLink: 'vai',
  movement: 'vai',
  hazards: 'fica',
  perigos: 'vai',
  gatilhos: 'fica',
  worldMap: 'vai',
  continente: 'vai',
  relevo: 'vai',
  nomesDosLugares: 'vai',
  nuvens: 'vai',
  neblina: 'vai',
  neblinaPintada: 'vai',
  particulas: 'vai',
  particulasSemFogo: 'vai',
  ambiente: 'vai',
  ambientePintado: 'vai',
  aguas: 'vai',
  // GUARDA DO FORMATO (08/12/2026): é do arquivo do mestre (`lib/versaoDoFormato.ts`).
  versaoDoFormato: 'fica',
  ambienteSeco: 'vai',
  ambienteCoberto: 'vai',
  cliqueParaAndar: 'vai',
  alturaDosPisos: 'fica',
  ceuDasNuvens: 'vai',
  penhascos: 'vai',
  barranco: 'vai',
  abismos: 'vai',
  abismoPintado: 'fica',
  texturas: 'vai',
  texturasImportadas: 'vai',
  carimbos: 'vai',
  carimbosImportados: 'vai',
  textoChegada: 'fica',
  externa: 'fica',
  periodoFixo: 'fica',
  ambientePorPeriodo: 'fica',
  tema: 'fica',
  temasDosPisos: 'fica',
  visaoPorPeriodo: 'fica',
  vistaDosMoveis: 'vai',
  manchasDoChao: 'vai',
  estiloVisual: 'vai',
  andar: 'fica',
  alerta: 'fica',
  conveyors: 'fica',
}

function ehChaveDoRecorte(chave: string): chave is keyof MapData {
  return Object.hasOwn(CHAVES_DO_RECORTE, chave)
}

/** O recorte só com as chaves `vai` de `CHAVES_DO_RECORTE` (cópia rasa: cada campo segue a mesma referência). */
export function soChavesDoRecorte(map: MapData): MapData {
  const out: MapData = { ...map }
  for (const chave of Object.keys(out)) {
    if (!ehChaveDoRecorte(chave) || CHAVES_DO_RECORTE[chave] === 'fica') Reflect.deleteProperty(out, chave)
  }
  return out
}

export function filterMapForPlayer(
  mapaInteiro: MapData,
  playerId: string,
  ownership: Record<string, string[]>,
  visionRadius: VisionRadius,
  explored?: Exploration,
  seenDoors?: ReadonlyMap<string, DoorState>,
  pinAudiences?: PinAudiences,
  enteredRooms?: ReadonlySet<string>,
  loans?: ReadonlyMap<string, TokenContract>,
  seenRooms?: ReadonlySet<string>,
  secretReveals?: SecretReveals,
  discoveredSecretRooms?: ReadonlySet<string>,
  peekDoorIds?: ReadonlySet<string>,
  remembered?: PlanMemory,
  seenMarks?: ReadonlySet<string>,
  oneWayExits?: OneWayExits,
  companions?: CompanionMarks,
  barras?: BarrasParaJogador,
  formas?: FormasVisiveis,
  leituras?: LeiturasDoJogador,
  papeis?: PapeisDosDocumentos,
  pastilhas?: PastilhasDasFichas,
  fichasDoPersonagem?: ReadonlySet<string>,
): PlayerMapView {
  // Jogador sem entrada de posse não tem token nem visão. A marca do guarda
  // (?, !) mede as fichas de TODOS os jogadores que ele recebe, não só as dele.
  const ownTokenIds = ownership[playerId] ?? []
  // PISOS NA MESMA CENA: o piso do grupo de um é o `pisoDoJogador` (mesma regra, `pisoDoGrupo`).
  return filterMapForGroup(mapaInteiro, [{ tokenIds: ownTokenIds, visionRadius }], explored, seenDoors, allPlayerTokens(ownership), {
    pinAudiences,
    enteredRooms,
    playerId,
    loans,
    seenRooms,
    secretReveals,
    discoveredSecretRooms,
    peekDoorIds,
    remembered,
    seenMarks,
    oneWayExits,
    companionOf: companionsByToken(ownership, playerId, new Set(ownTokenIds), companions),
    // MAPA DE CONTINENTE: a cor de cada pino de jogador (vazio fora do Continente).
    // Só a cor sai, e só na ficha que já atravessa (`pino` em `tokenForPlayer`).
    pinoOf: coresDosPinos(mapaInteiro, ownership),
    barras,
    formas,
    leituras,
    papeis,
    pastilhas,
    fichasDoPersonagem,
  })
}

/**
 * O que é de UM jogador no recorte, e não do grupo: quem vê cada pino e as
 * Salas em que ele já entrou. Sem `playerId` (a tela da mesa), pino com lista
 * de "Quem vê" não sai — a TV é de todos na mesa, e o pino escolhido para
 * alguns não pode aparecer para os outros por ela.
 */
export interface PlayerOnlyView {
  pinAudiences?: PinAudiences
  enteredRooms?: ReadonlySet<string>
  playerId?: string
  /**
   * AJUDANTE CONTRATADO: acordo de cada ficha emprestada (id → acordo). Ficha
   * com `visao: false` não é olho do recorte, e a emprestada sai com o nome
   * público do NPC. O `contrato` em si só sai com `playerId` (quem segura a
   * ficha); a tela da mesa nunca o recebe.
   */
  loans?: ReadonlyMap<string, TokenContract>
  /** CÔMODOS LEMBRADOS deste jogador (`filterMapForPlayer`). A tela da mesa não passa: lá vale só o visto e o explorado. */
  seenRooms?: ReadonlySet<string>
  /** A quem o mestre revelou cada ficha secreta, escada secreta e zona oculta; ausente = segredo de todos. */
  secretReveals?: SecretReveals
  /** Salas secretas deste mapa que ESTE jogador já descobriu (`filterMapForPlayer`). A tela da mesa não passa. */
  discoveredSecretRooms?: ReadonlySet<string>
  /** Portas que ESTE jogador está espiando agora ("Espiar"): a visão dele atravessa como se estivessem abertas. */
  peekDoorIds?: ReadonlySet<string>
  /** Memória da planta DESTE jogador (`PlanMemory`), ver `filterMapForPlayer`. A tela da mesa não passa. */
  remembered?: PlanMemory
  /** Marcas de jogador (bilhete no lugar) que ESTE jogador já viu (`filterMapForPlayer`). A tela da mesa não passa: lá vale só a visão atual. */
  seenMarks?: ReadonlySet<string>
  /** SÓ IDA: por pino, as saídas marcadas pelo host (`filterMapForPlayer`). Ausente = nenhuma sai marcada. */
  oneWayExits?: OneWayExits
  /** MARCA DE COMPANHEIRO por id de ficha (`companionsByToken`, via `filterMapForPlayer`). A tela da mesa não passa: nenhuma ficha sai marcada. */
  companionOf?: ReadonlyMap<string, TokenCompanion>
  /**
   * MAPA DE CONTINENTE: a cor do pino de cada ficha de jogador (`coresDosPinos`).
   * Ausente = nenhuma sai como pino. A tela da mesa passa a sua, sem a cor de
   * cada jogador (a neutra no lugar, `corDoDono: false`).
   */
  pinoOf?: ReadonlyMap<string, string>
  /**
   * BARRA DE VIDA: a proporção de cada token com ficha (`barrasParaJogador`).
   * Sai na ficha de jogador e na que este recorte controla; a de NPC alheio,
   * não (decisão 4.3). Ausente = nenhuma ficha sai com barra.
   */
  barras?: BarrasParaJogador
  /**
   * MUDAR FICHA: a imagem da forma de cada token que mostra uma
   * (`formasVisiveisDoMapa`). Sai em toda ficha que o recorte manda com rosto
   * (o vulto e a sem rosto, não). Ausente = a foto de sempre.
   */
  formas?: FormasVisiveis
  /**
   * CONDIÇÕES NA FICHA (E4a): as pastilhas de cada token com ficha de
   * personagem que tem condição (`pastilhasDasFichasDoMapa`). Sai em toda ficha
   * que o recorte manda, como as do token. Ausente = as do próprio token.
   */
  pastilhas?: PastilhasDasFichas
  /**
   * "!" CENÁRIO e "?" FALAS (P4/P5): o que a mesa já leu ou disse a ESTE
   * jogador (`filterMapForPlayer`). Ausente = nada: o "!" "só quando eu
   * mandar" sai sem texto e o "?" só com as entradas livres (falha fechada).
   */
  leituras?: LeiturasDoJogador
  /**
   * DOCUMENTOS NO CHÃO (plano dos puzzles, §2.3): o título e o papel de cada
   * documento da biblioteca do app (`papeisDaBiblioteca`, montado pelo host,
   * que tem a biblioteca). Ausente = nenhum papel sai (falha fechada).
   */
  papeis?: PapeisDosDocumentos
  /**
   * PEÇA DO ACERVO LIGADA AO JOGADOR: as fichas que o host conta como DESTE
   * jogador de verdade (`fichasDoPersonagem` do host: sem empréstimo, e a peça
   * `npc` só quando ligada a personagem do tipo Jogador). A peça `npc` que está
   * aqui não sai `emprestada`. Ausente = nenhuma exceção (toda ficha `npc` na
   * posse dele, sem acordo, sai emprestada, como antes).
   */
  fichasDoPersonagem?: ReadonlySet<string>
}

/** OLHOS DO GUARDA: as fichas de todos os jogadores da sala — quem a marca do guarda considera. */
export function allPlayerTokens(ownership: Readonly<Record<string, readonly string[]>>): ReadonlySet<string> {
  return new Set(Object.values(ownership).flat())
}

/**
 * Um membro do grupo que a tela da mesa acompanha: as fichas dele e o raio de
 * visão DELE. RAIO POR FICHA: como função, cada ficha enxerga com o raio que
 * ela devolve (a emprestada, com o do dono).
 */
export interface GroupViewer {
  tokenIds: readonly string[]
  visionRadius: VisionRadius
}

/**
 * CARIMBOS do recorte: os campos SEMPRE presentes (`undefined` quando nada
 * sai), para o objeto do mestre nunca escapar pelo `...map` do recorte.
 */
function carimbosDoRecorte(
  doMestre: MapData['carimbos'],
  importados: MapData['carimbosImportados'],
  mostra: (c: Carimbo) => boolean,
): Pick<MapData, 'carimbos' | 'carimbosImportados'> {
  const carimbos = carimbosParaJogador(doMestre, mostra)
  return { carimbos, carimbosImportados: importadosDosCarimbos(importados, carimbos) }
}

/**
 * As `amostras` dentro de algum anel, pela regra par-ímpar de `pointInRing` (a mesma conta, logo a mesma resposta),
 * numa passada só pelas arestas de cada anel para todas elas: a aresta inteira acima ou abaixo da faixa de altura das
 * amostras não cruza a linha de nenhuma e sai com duas comparações. Perguntar amostra a amostra relia o anel de visão
 * (milhares de vértices numa mata que tapa) nove vezes por carimbo: medido em 16/11/2026 com 2.000 árvores que tapam,
 * o recorte ia de ~5 ms (sem mandar nenhuma) a ~30 ms; em lote, ~10 a 15 ms (mandando as que ele vê).
 */
function amostrasNosAneis(amostras: readonly RegionPoint[], aneis: readonly BoxedRing[]): RegionPoint[] {
  const caixa = boxOf(amostras)
  if (caixa === null) return []
  const dentro = amostras.map(() => false)
  const paridade = amostras.map(() => false)
  for (const b of aneis) {
    if (caixa.maxX < b.minX || caixa.minX > b.maxX || caixa.maxY < b.minY || caixa.minY > b.maxY) continue
    paridade.fill(false)
    const anel = b.ring
    for (let i = 0, j = anel.length - 1; i < anel.length; j = i, i += 1) {
      const a = anel[j]
      const d = anel[i]
      if ((a.y > caixa.maxY && d.y > caixa.maxY) || (a.y < caixa.minY && d.y < caixa.minY)) continue
      for (let k = 0; k < amostras.length; k += 1) {
        const p = amostras[k]
        if (a.y > p.y !== d.y > p.y && p.x < ((d.x - a.x) * (p.y - a.y)) / (d.y - a.y) + a.x) paridade[k] = !paridade[k]
      }
    }
    paridade.forEach((dentroDeste, k) => {
      if (dentroDeste) dentro[k] = true
    })
  }
  return amostras.filter((_, k) => dentro[k])
}

/**
 * TELA DA MESA — o recorte de um GRUPO: a união do que as fichas de cada
 * membro enxergam, cada uma com o raio do próprio jogador (o raio maior do
 * grupo nunca vale para os outros). As fichas do grupo fazem o papel da ficha
 * própria do jogador: saem sempre, abrem teto de prédio e enxergam. Todo o
 * resto — névoa, zona oculta, sala secreta, teto, nome da cena, metadado do
 * mestre — é exatamente a regra de `filterMapForPlayer`, que é este mesmo
 * recorte com um grupo de um.
 *
 * `watchTargets`: as fichas que a marca do guarda (?, !) considera — as de
 * TODOS os jogadores (`allPlayerTokens`), porque o guarda que o grupo vê pode
 * ter visto quem não é do grupo. Sem ele, só as fichas do grupo contam. Em
 * qualquer caso, só as que o recorte entrega (nada na névoa, secreto, em zona
 * oculta ou sob teto fechado).
 */
export function filterMapForGroup(
  mapaInteiro: MapData,
  viewers: readonly GroupViewer[],
  explored?: Exploration,
  seenDoors?: ReadonlyMap<string, DoorState>,
  watchTargets?: ReadonlySet<string>,
  only: PlayerOnlyView = {},
): PlayerMapView {
  return recorteDoGrupo(mapaInteiro, viewers, explored, seenDoors, watchTargets, only, false)
}

/**
 * `filterMapForGroup` de verdade. `ceuDoMundi`: o mapa veio do mapa-múndi sem
 * a marca `worldMap` (`filterWorldMapForGroup`), e a chave das nuvens é a do
 * Continente — o céu se decide aqui, onde o chão de antes do corte por camada
 * ainda existe.
 */
function recorteDoGrupo(
  mapaInteiro: MapData,
  viewers: readonly GroupViewer[],
  explored: Exploration | undefined,
  seenDoors: ReadonlyMap<string, DoorState> | undefined,
  watchTargets: ReadonlySet<string> | undefined,
  { pinAudiences, enteredRooms, playerId, loans, seenRooms, secretReveals, discoveredSecretRooms, peekDoorIds, remembered, seenMarks, oneWayExits, companionOf, pinoOf, barras, formas, leituras, papeis, pastilhas, fichasDoPersonagem }: PlayerOnlyView,
  ceuDoMundi: boolean,
  /**
   * TERRENO ALTO (`vistaDeCimaDoPiso`): as fichas do recorte são OLHOS DE
   * OUTRO PISO. Só barram o olhar `obstaculos` (as paredes que `OlharDeCima`
   * diz), o raio e o escuro; e o que `cobre` esconde (o chão do
   * piso de quem olha, por cima) não está à vista. A posição dos olhos não
   * conta como "estar dentro": não abre teto, sala secreta, cômodo nem
   * fumaça, não espia porta nem olha por vão. O resto da regra (névoa, zona
   * oculta, sala secreta, teto fechado, camada, ficha oculta ou secreta) é a
   * de sempre. `null` = o recorte de sempre.
   */
  deCima: OlharDeCima | null = null,
): PlayerMapView {
  const olhoDeCima = deCima !== null
  /**
   * PISOS NA MESMA CENA — ANTES de qualquer outra regra: tudo daqui para baixo
   * (visão, raycast, teto, zona, sala secreta, memória) roda só sobre o piso
   * do grupo (`pisoDoGrupo`). O que é de outro piso nem entra na conta, então
   * não há regra abaixo que possa deixá-lo vazar. Mapa de um piso só passa ELE
   * MESMO. `explored` e `seenDoors` já vêm do piso certo (a memória do host é por piso).
   */
  // Camada a 0% conta como escondida dos jogadores daqui para baixo (`comCamadaApagadaOcultaDoJogador`).
  // Luz L3: a luz apagada no período da cena sai antes de tudo (`soLuzesAcesas`).
  const map = comCamadaApagadaOcultaDoJogador(mapaDoPiso(soLuzesAcesas(mapaInteiro, viewers), pisoDoGrupo(mapaInteiro, viewers, loans)))
  if (isWorldMap(map))
    return filterWorldMapForGroup(map, viewers, explored, seenDoors, watchTargets, { pinAudiences, enteredRooms, playerId, seenRooms, secretReveals, discoveredSecretRooms, peekDoorIds, remembered, seenMarks, oneWayExits, companionOf, pinoOf, barras, formas, papeis, pastilhas, fichasDoPersonagem })
  // CAMADAS: tudo o que sai pergunta ao olho "Jogadores veem" da camada do item
  // (`lib/camadas/consulta.ts`), INCLUSIVE chão, linha e marcador — que antes
  // saíam pela rede e só a tela do jogador escondia. Nada oculto dos jogadores:
  // as listas passam inteiras, sem perguntar item a item.
  const camadas = contextoDeCamadas(map)
  const nadaOcultoDoJogador = (map.ocultasDoJogador ?? map.hiddenLayers).length === 0
  const jogadorVeItem = <K extends TipoDeObjeto>(tipo: K, item: ItemPorTipo[K]): boolean =>
    nadaOcultoDoJogador || camadas.jogadorVeItem(tipo, item)
  const naCamadaDoJogador = <K extends TipoDeObjeto>(tipo: K, itens: ItemPorTipo[K][]): ItemPorTipo[K][] =>
    nadaOcultoDoJogador ? itens : itens.filter((item) => camadas.jogadorVeItem(tipo, item))
  // Terreno não tem camada por item (pincel de textura, penhasco, relevo, nuvens): é a camada inteira.
  const terrenoVisivel = camadas.jogadorVe('terreno')
  // Posse é exclusiva (um token, um dono); se viesse repetido, vale o primeiro raio.
  const radiusByToken = new Map<string, number>()
  for (const viewer of viewers) {
    for (const id of viewer.tokenIds) {
      if (radiusByToken.has(id)) continue
      const radius = viewer.visionRadius
      radiusByToken.set(id, typeof radius === 'number' ? radius : radius(id))
    }
  }
  const owned: ReadonlySet<string> = new Set(radiusByToken.keys())
  // CEGUEIRA: as fichas cegas deste recorte (marca no raio de quem as segura; `comCegueira`).
  const cegas = new Set<string>()
  for (const viewer of viewers) {
    const marcadas = cegasDoRaio(viewer.visionRadius)
    for (const id of viewer.tokenIds) if (marcadas.has(id)) cegas.add(id)
  }
  // NOITE NA CENA: o grupo é de uma cena só, então um raio da noite vale para todos.
  const noite = viewers.some((viewer) => ehRaioDaNoite(viewer.visionRadius))
  // Acordo só vale para ficha que este recorte segura: acordo de outro nunca entra nele.
  const loanOf = (tokenId: string): TokenContract | undefined => (owned.has(tokenId) ? loans?.get(tokenId) : undefined)
  const layerTokens = naCamadaDoJogador('ficha', map.tokens)
  /** As Salas da camada que os jogadores veem (a camada escolhida de cada uma, ou Salas). */
  const regioesNaCamada = naCamadaDoJogador('regiao', map.regions)
  // `ownTokens`: as fichas que são OLHOS do recorte (mesma regra de
  // `playerEyeTokens`). O ajudante sem visão fica de fora. O raio de cada uma
  // (`radiusOf`, com a ZONA DE PERIGO) vem abaixo, depois das Salas.
  const ownTokens = layerTokens.filter((t) => owned.has(t.id) && !t.hidden && loanOf(t.id)?.visao !== false)
  /** O mestre revelou este item a este jogador ("Revelar para…")? */
  const revealedToPlayer = (itemId: string): boolean => playerId !== undefined && secretReveals?.get(itemId)?.has(playerId) === true
  /** "Oculto para jogadores" PARA ESTE jogador: secreto e não revelado a ele. */
  const secretFromPlayer = (item: { id: string; secret?: boolean }): boolean => item.secret === true && !revealedToPlayer(item.id)

  // Zona oculta ativa: ponto dentro dela não conta como visível nem explorado.
  // A visão continua passando (a zona esconde conteúdo, não é parede).
  // PINCEL DE REVELAR: ponto numa célula que o mestre pintou deixa de ser
  // escondido POR ESTA zona — outra zona ativa por cima continua valendo.
  // Zona revelada SÓ a este jogador ("Revelar para…") não esconde nada dele:
  // sai daqui, e com ela o preto, o veto de memória e o veto de visão.
  const playerConcealZones = activeConcealZones(map).filter((zone) => !revealedToPlayer(zone.id))
  const concealRings = playerConcealZones.map((z) => z.points.map((p) => ({ x: p.x, y: p.y })))
  const zones: ActiveZone[] = playerConcealZones.flatMap((zone, i) =>
    boxRings([concealRings[i]]).map((boxed) => ({ ...boxed, unveiled: unveiledCellsOf(zone) })),
  )
  const hidesPoint = (zone: ActiveZone, point: RegionPoint): boolean =>
    point.x >= zone.minX &&
    point.x <= zone.maxX &&
    point.y >= zone.minY &&
    point.y <= zone.maxY &&
    pointInRing(point, zone.ring) &&
    !(zone.unveiled.size > 0 && zone.unveiled.has(cellKeyAt(point)))
  // ÍNDICE DAS ZONAS em blocos de mundo: o corte de texturas e penhascos testa
  // dezenas de milhares de pontos por recorte (a cada passo da ficha), quase
  // todos longe de toda zona. O bloco do ponto diz quais zonas podem contê-lo.
  const zoneBuckets = new Map<number, ActiveZone[]>()
  /** Zona sem caixa finita ou grande demais para o índice: testada sempre, como antes. */
  const zonesEverywhere: ActiveZone[] = []
  for (const zone of zones) {
    const bx0 = Math.floor(zone.minX / ZONE_BUCKET)
    const bx1 = Math.floor(zone.maxX / ZONE_BUCKET)
    const by0 = Math.floor(zone.minY / ZONE_BUCKET)
    const by1 = Math.floor(zone.maxY / ZONE_BUCKET)
    if (![bx0, bx1, by0, by1].every(Number.isFinite) || (bx1 - bx0 + 1) * (by1 - by0 + 1) > ZONE_BUCKET_MAX || Math.abs(bx0) > 30000 || Math.abs(bx1) > 30000 || Math.abs(by0) > 30000 || Math.abs(by1) > 30000) {
      zonesEverywhere.push(zone)
      continue
    }
    for (let bx = bx0; bx <= bx1; bx += 1) {
      for (let by = by0; by <= by1; by += 1) {
        const key = zoneBucketKey(bx, by)
        const list = zoneBuckets.get(key)
        if (list === undefined) zoneBuckets.set(key, [zone])
        else list.push(zone)
      }
    }
  }
  const inConcealZone = (point: RegionPoint): boolean => {
    if (zones.length === 0) return false
    // Sem o cache (teste de igualdade), o caminho antigo: zona a zona.
    if (!cacheDoRecorte.ligado) return zones.some((zone) => hidesPoint(zone, point))
    if (zonesEverywhere.length > 0 && zonesEverywhere.some((zone) => hidesPoint(zone, point))) return true
    const near = zoneBuckets.get(zoneBucketKey(Math.floor(point.x / ZONE_BUCKET), Math.floor(point.y / ZONE_BUCKET)))
    return near !== undefined && near.some((zone) => hidesPoint(zone, point))
  }
  /** Algum ponto da lista numa zona ativa? A caixa da lista longe de toda zona responde sem olhar ponto a ponto. */
  const anyInConcealZone = (points: readonly RegionPoint[]): boolean => boxTouchesAny(points, zones) && points.some(inConcealZone)

  // Sala "Oculta para jogadores" leva junto as paredes dela e o que está dentro dela.
  const allSecretRooms = secretRoomsOf(map)
  /**
   * DENTRO DA SALA SECRETA — a sala abre PARA ESTE JOGADOR quando uma ficha
   * dele está estritamente dentro (em cima do muro ainda é fora: na dúvida,
   * fecha) ou quando ele já a descobriu (`discoveredSecretRooms`). Aberta, ela é
   * uma Sala comum para ele: paredes, portas, nome, chão e pinos NÃO secretos.
   * Geometria indecidível nunca abre. Os outros jogadores continuam sem ela.
   */
  const occupiedSecretIds = allSecretRooms
    .filter((r) => !olhoDeCima && isUsablePolygon(r.points) && ownTokens.some((t) => strictlyInside(r.points, { x: t.x, y: t.y })))
    .map((r) => r.id)
  const openSecretIds = new Set([
    ...occupiedSecretIds,
    ...allSecretRooms.filter((r) => discoveredSecretRooms?.has(r.id) === true && isUsablePolygon(r.points)).map((r) => r.id),
  ])
  const secretRooms = allSecretRooms.filter((r) => !openSecretIds.has(r.id))
  /** Secreta e ainda FECHADA para este jogador. */
  const isClosedSecret = (r: Region): boolean => r.secret === true && !openSecretIds.has(r.id)
  // Sub-sala de sala secreta ou oculta some junto, com as paredes dela. O nome
  // oculto da sala de fora NÃO passa para a de dentro. Sala secreta aberta para
  // o jogador leva junto as sub-salas comuns; sub-sala secreta continua fechada.
  const hiddenByAncestorIds = new Set(
    map.regions.filter((r) => r.parentId !== undefined && ancestorsOf(map.regions, r.id).some((a) => isClosedSecret(a) || a.hidden)).map((r) => r.id),
  )
  /** A sala secreta FECHADA e as salas dentro dela (por `parentId`). */
  const closedSecretSubtreeIds = new Set(secretRooms.flatMap((r) => [...subtreeIds(map.regions, r.id)]))
  const secretRoomIds = new Set([...closedSecretSubtreeIds, ...hiddenByAncestorIds])
  // Aberta dentro de uma sala que continua fechada (sub-sala de secreta) não conta: segue sumida.
  const occupiedSecretRooms = occupiedSecretIds.filter((id) => !secretRoomIds.has(id))
  const secretRoomRings = boxRings(secretRooms.map((r) => r.points))
  const inSecretRoom = (point: RegionPoint): boolean => secretRoomRings.length > 0 && inAnyRing(secretRoomRings, point)
  // Sala do jogador = toda região que não some por ser secreta ou oculta. Não
  // passa por `hiddenLayers`: com a camada Salas escondida a Biblioteca não sai,
  // mas a parede dela continua saindo — e o vão também saía.
  const playerRegions = map.regions.filter((r) => !r.hidden && !isClosedSecret(r) && !secretRoomIds.has(r.id) && isUsablePolygon(r.points))
  // RAIO DE VISÃO DA SALA: só Sala que o jogador pode conhecer (`playerRegions`)
  // — secreta ou oculta não muda o raio, senão a visão denunciaria a sala.
  const radiusRooms: RadiusRoom[] = playerRegions.flatMap((r) => {
    const radius = roomVisionRadiusOf(r)
    return radius === null ? [] : [{ points: r.points, radius, area: Math.abs(signedArea(r.points)) }]
  })
  // Raio de cada ficha: o do dono (`radiusByToken`; `ownTokens` só tem id que
  // está lá, o 0 nunca é usado), trocado pelo da Sala mais de dentro com "Raio
  // de visão aqui" (`roomVisionRadiusAt`) e, por cima, a ZONA DE PERIGO: dentro
  // da fumaça o raio cai para o teto dela (`visionRadiusAt`, nunca aumenta).
  // CEGUEIRA: o raio NORMAL (o do dono ou o da Sala) é até onde a ficha cega sente;
  // ela vê a metade dele, e a fumaça ainda corta por cima.
  const raioNormalDe = (token: Token): number => roomVisionRadiusAt({ x: token.x, y: token.y }, radiusRooms, radiusByToken.get(token.id) ?? 0)
  const radiusOf = (token: Token): number => {
    const normal = raioNormalDe(token)
    return visionRadiusAt(map, { x: token.x, y: token.y }, cegas.has(token.id) ? normal / 2 : normal)
  }
  /**
   * PORTA SECRETA vira parede comum ANTES de qualquer outra regra: segura a
   * visão da autoridade (nada do outro lado entra no pacote, nem com ela
   * aberta), nunca entra em `visibleDoorIds` (o host recusa o toque) e segue
   * as regras de parede daqui para baixo — inclusive sumir junto com a sala
   * secreta a que pertence, porque o `regionId` fica.
   */
  const secretDoorIds = new Set(map.walls.filter((w) => w.door?.secret === true).map((w) => w.id))
  const withSecretDoorsAsWalls = secretDoorIds.size > 0 ? map.walls.map(secretDoorAsWall) : map.walls
  const disguised = disguisedSecretBorderWalls(withSecretDoorsAsWalls, secretRoomIds, playerRegions)
  /**
   * As paredes como o jogador as conhece: a da sala secreta na borda já
   * trocada pela parede comum. Vale para as DUAS visões (abaixo) e para o
   * pacote: com a estante aberta e a sala ainda secreta, nem a autoridade olha
   * para dentro — senão o que está lá sairia no pacote.
   */
  const knownWalls = mergeSecretDoorSeams(disguised.size === 0 ? withSecretDoorsAsWalls : withSecretDoorsAsWalls.flatMap((w) => disguised.get(w) ?? [w]), secretDoorIds)

  /**
   * TETO DE CONSTRUÇÃO. Sala com `room.roof` esconde o INTERIOR com o mesmo
   * rigor da sala secreta acima — nada de dentro entra no pacote —, com UMA
   * diferença: a própria `Region` continua saindo, marcada, porque é a silhueta
   * do prédio que o jogador tem de ver.
   *
   * UM PREDICADO SÓ, dos dois lados. Abrir o teto e esconder o interior são a
   * mesma pergunta geométrica, e a primeira versão respondia com predicados
   * diferentes: `pointInRing` escondia (raycast de borda EXCLUSIVA, assimétrica
   * entre norte/oeste e sul/leste) e `pointInPolygonInclusive` abria. Medido:
   * token parado EM CIMA da parede leste abria o teto DE FORA e levava o
   * interior inteiro; divisória interna encostada no muro vazava na rede por
   * ter uma ponta "fora"; e a parede solta sobre o muro NORTE sumia junto com a
   * porta da frente, então o jogador nunca entrava e o teto nunca abria.
   *
   * Agora tudo passa por `inRoof` (inclusivo, com a tolerância de
   * `pointInPolygonInclusive` também na caixa envolvente) e ABRIR exige o token
   * ESTRITAMENTE dentro: em cima do muro, o teto fica fechado. Na dúvida, fecha.
   *
   * Sala secreta FECHADA vence: quem já sumiu inteiro não precisa de teto. A
   * secreta ABERTA para este jogador (ocupada ou descoberta) sai como cômodo
   * comum, então o teto dela vale igual ao de qualquer prédio — filtrar pelo
   * `secret` bruto arrancava o teto e entregava o NPC lá dentro a quem está fora.
   * Polígono com
   * menos de 3 vértices ou com coordenada não-finita é INDECIDÍVEL: a sala some
   * do pacote (`brokenRoofIds`) em vez de virar um teto que nunca fecha.
   */
  // TELHADOS escondidos dos jogadores: o teto não existe para eles (não fecha
  // o interior e o `roof` não sai), como já é com a Sala de camada escondida.
  const roofCandidates = roofRoomsOf(regioesNaCamada).filter(
    (r) => !r.hidden && !isClosedSecret(r) && !secretRoomIds.has(r.id) && jogadorVeItem('telhado', r),
  )
  /** Sala de teto que a geometria não sabe julgar: não sai para o jogador, e não abre. */
  const brokenRoofIds = new Set(roofCandidates.filter((r) => !isUsablePolygon(r.points)).map((r) => r.id))

  const roofBoxes: ClosedRoof[] = roofCandidates.flatMap((r) => {
    const broken = !isUsablePolygon(r.points)
    // Sala quebrada bloqueia pela CAIXA dos vértices que sobraram: a caixa
    // CONTÉM o polígono real, então o erro é sempre para o lado de fechar
    // demais. Largar o bloqueio (o que a primeira versão fazia) era o lado
    // errado — um vértice NaN abria o prédio inteiro para o jogador.
    const box = boxOf(r.points.filter((p) => Number.isFinite(p.x) && Number.isFinite(p.y)))
    if (box === null) return []
    const points = broken
      ? [
          { x: box.minX, y: box.minY },
          { x: box.maxX, y: box.minY },
          { x: box.maxX, y: box.maxY },
          { x: box.minX, y: box.maxY },
        ]
      : r.points
    if (points.length < 3 || box.minX === box.maxX || box.minY === box.maxY) return []
    return [
      {
        id: r.id,
        points,
        broken,
        minX: box.minX - NESTING_TOLERANCE,
        minY: box.minY - NESTING_TOLERANCE,
        maxX: box.maxX + NESTING_TOLERANCE,
        maxY: box.maxY + NESTING_TOLERANCE,
      },
    ]
  })
  const inRoof = (roof: ClosedRoof, p: RegionPoint): boolean =>
    p.x >= roof.minX && p.x <= roof.maxX && p.y >= roof.minY && p.y <= roof.maxY && pointInPolygonInclusive(p, roof.points)
  /** Token EM CIMA do muro não abre o teto: para quem quer entrar, a borda conta como fora. */
  const opensRoof = (roof: ClosedRoof): boolean =>
    !olhoDeCima &&
    ownTokens.some((t) => inRoof(roof, { x: t.x, y: t.y }) && !pointOnPolygonBorder({ x: t.x, y: t.y }, roof.points))

  // Sala quebrada nunca abre: quem não sabe onde estão as paredes não sabe dizer que o jogador entrou.
  const closedRoofs = roofBoxes.filter((roof) => roof.broken || !opensRoof(roof))
  const closedRoofIds = new Set(closedRoofs.map((roof) => roof.id))
  /** Dentro de algum prédio de teto fechado, cone pelo vão ou não. Só para o chão que sai da conta da visão. */
  const underClosedRoof = (point: RegionPoint): boolean => closedRoofs.some((roof) => inRoof(roof, point))
  /**
   * CONE PELO VÃO (`PlayerMapView.glimpses`), preenchido logo depois da visão
   * da autoridade — antes de qualquer pergunta sobre conteúdo. A única conta
   * que roda antes é o chão escondido (`hiddenFloorIds`), e ela usa
   * `underClosedRoof` de propósito: a visão enviada é calculada sem o chão do
   * prédio, e o pedaço do cone volta recortado em `playerFloor`.
   */
  const glimpses: Glimpse[] = []
  /** O olhar da ficha junto ao vão alcança este ponto de dentro de `roof` (pela conta do jogador E pela da autoridade)? */
  const inGlimpseOf = (roof: ClosedRoof, point: RegionPoint): boolean =>
    glimpses.some((g) => g.roof === roof && inRoof(roof, point) && inAnyRing(g.sight, point) && inAnyRing(g.authority, point))
  const inGlimpse = (point: RegionPoint): boolean => glimpses.some((g) => inGlimpseOf(g.roof, point))
  /** Escondido pelo teto: dentro de prédio de teto fechado, fora do cone pelo vão (`inGlimpseOf`). */
  const inClosedRoof = (point: RegionPoint): boolean => closedRoofs.some((roof) => inRoof(roof, point) && !inGlimpseOf(roof, point))
  /**
   * Ponto que o jogador não recebe por causa da SALA: secreta ou de teto
   * fechado — menos o cone pelo vão (já fora de `inClosedRoof`) e menos o cone
   * de quem espia pela porta aberta (`roofHides`, definido depois da visão,
   * que é de onde o cone sai).
   */
  const inRoomHiddenFromPlayer = (point: RegionPoint): boolean => inSecretRoom(point) || roofHides(point)

  /**
   * Ponto no pedaço que o pincel revelou: dentro de uma zona ativa e não
   * escondido por nenhuma (então toda zona que o contém o pintou). É o MESTRE
   * mostrando aos jogadores, como o "revelar névoa" das mesas virtuais: conta
   * como à vista mesmo sem linha de visão de token — e só ele. Com o chão da
   * zona dividido em peças, a própria borda do chão corta a visão na entrada
   * da zona, e sem esta regra o corredor pintado nunca apareceria.
   *
   * O pincel NÃO atravessa sala secreta nem teto fechado (`brushedRoom`).
   */
  const brushed = zones.some((zone) => zone.unveiled.size > 0)
  const inZoneRing = (point: RegionPoint): boolean =>
    zones.some((zone) => point.x >= zone.minX && point.x <= zone.maxX && point.y >= zone.minY && point.y <= zone.maxY && pointInRing(point, zone.ring))
  /**
   * Ponto que o pincel DESTAPOU mas que está numa sala secreta ou de teto
   * fechado: continua escondido, como antes do pincel. Sem esta regra a sala
   * dentro da zona ficava protegida só pelas paredes dela (e sala sem parede
   * desenhada, por nada): token, prop e luz testam a sala só pelo teto, e o
   * pincel Largo passado ao lado do cofre levava a ficha de dentro para o fio.
   */
  const brushedRoom = (point: RegionPoint): boolean => brushed && inRoomHiddenFromPlayer(point) && inZoneRing(point)
  /** Escondido pela zona: fora do pedaço pintado, ou pintado mas dentro da sala que esconde (`brushedRoom`). */
  const hiddenByZone = (point: RegionPoint): boolean => inConcealZone(point) || brushedRoom(point)
  const inBrushReveal = (point: RegionPoint): boolean => brushed && inZoneRing(point) && !hiddenByZone(point)
  /** A caixa da parede encosta na caixa de alguma zona: fora disso nenhum ponto dela está numa zona. */
  const nearZone = (w: Wall): boolean =>
    zones.some((z) => Math.max(w.x1, w.x2) >= z.minX && Math.min(w.x1, w.x2) <= z.maxX && Math.max(w.y1, w.y2) >= z.minY && Math.min(w.y1, w.y2) <= z.maxY)
  /**
   * ZONA AO LONGO DA PAREDE, a cada passo do pincel (`wallStepSamples`), e
   * não só nas pontas e no meio (`wallSamples`). Com 3 amostras, a zona que
   * cobre só o trecho entre elas passava despercebida: a parede saía inteira
   * atravessando a zona — e toda parede com porta secreta dentro de zona
   * (emendada em `mergeSecretDoorSeams`, logo comprida) caía nesse caso.
   * Parede enorme perto de zona conta como tocando: erra para o lado de esconder.
   */
  const touchesZone = (w: Wall): boolean => {
    if (!nearZone(w)) return false
    const samples = wallStepSamples(w)
    return samples === null || samples.some(inZoneRing)
  }
  /**
   * Parede INTEIRA dentro de zona, ao longo dela (mesma malha de `touchesZone`).
   * Com 3 amostras, a parede com pontas e meio na zona mas um trecho fora dela
   * contava como inteira dentro. Parede enorme cai nas 3 amostras de antes.
   */
  const insideZone = (w: Wall): boolean => nearZone(w) && (wallStepSamples(w) ?? wallSamples(w)).every(inZoneRing)
  const outsideZones = (points: readonly RegionPoint[]): readonly RegionPoint[] =>
    // Fora da caixa de toda zona nada é escondido por zona (o pincel também só vale dentro dela, `brushedRoom`).
    !boxTouchesAny(points, zones) ? points : points.filter((p) => !hiddenByZone(p))
  /**
   * Forma com algum trecho que a zona ainda esconde (fora do pedaço pintado,
   * ou na sala que o pincel não abre), medido no CONTORNO e no interior, não
   * só nas amostras. Só pergunta com pincel ativo e a forma perto de uma zona.
   */
  const brushLeavesPartHidden = (outline: ShapeOutline): boolean => {
    if (!brushed) return false
    const box = boxOf(outline.points)
    if (box === null || !zones.some((z) => box.maxX >= z.minX && box.minX <= z.maxX && box.maxY >= z.minY && box.minY <= z.maxY)) return false
    return hasHiddenStretch(outline, hiddenByZone)
  }
  /**
   * As amostras que decidem se a forma é conhecida. Forma que o pincel deixa
   * em parte escondida é julgada como ANTES do pincel (amostra dentro da zona
   * não conta, pintada ou não): o pincel mostra o pedaço pintado, e uma
   * amostra no corredor entregava o polígono e a cor da sala inteira. Forma
   * que cabe inteira no pedaço pintado (ou fora da zona) segue a regra de
   * sempre, com o pintado contando como à vista (`inBrushReveal`).
   */
  const openSamples = (points: readonly RegionPoint[], outline: ShapeOutline): readonly RegionPoint[] =>
    brushLeavesPartHidden(outline) ? points.filter((p) => !inZoneRing(p)) : outsideZones(points)

  /**
   * Região ENGOLIDA por um prédio de teto fechado, medida na GEOMETRIA e não em
   * `parentId`.
   *
   * `parentId` não basta e nunca vai bastar: `lib/roomNesting.ts` só dá mãe à
   * região NOVA e `mapFactory.reparentRoom` só reprocessa a MOVIDA, então o
   * cômodo desenhado ANTES do prédio fica órfão para sempre — e "Área"
   * (`room === undefined`) nunca ganha `parentId` em hipótese alguma. Sem este
   * teste, o polígono e o nome desses cômodos saíam no pacote.
   *
   * `mostly` e não `some`: uma Área GRANDE que CONTÉM o prédio (um pátio, um
   * bairro) tem o centróide dentro dele e continua sendo do jogador.
   */
  const swallowedByClosedRoof = (r: Region): boolean =>
    closedRoofs.some((roof) => roof.id !== r.id && mostly(interiorSamples(r.points, r.points), (p) => inRoof(roof, p)))

  /** Sub-sala declarada por `parentId`: continua valendo, é mais barata que a geometria. */
  const underIdsOf = (roofs: readonly ClosedRoof[]): Set<string> =>
    new Set(roofs.flatMap((roof) => [...subtreeIds(map.regions, roof.id)].filter((id) => id !== roof.id)))
  const underRoofIds = underIdsOf(closedRoofs)
  /** Prédio que o jogador vê MESMO: teto fechado que não está dentro de outro prédio de teto fechado. */
  const visibleRoofIds = new Set(
    closedRoofs
      .filter((roof) => !closedRoofs.some((outer) => outer.id !== roof.id && mostly(roof.points, (p) => inRoof(outer, p))))
      .map((roof) => roof.id),
  )

  /**
   * Parede que é MOBÍLIA de dentro de um dos tetos `roofs`.
   *
   * Duas perguntas, não uma: a parede está inteira dentro do polígono E não é o
   * CONTORNO dele. Sem a segunda, a parede do próprio muro (e a porta da frente
   * nela) sumia; sem a primeira, a divisória encostada no muro vazava. O
   * `regionId` é só um atalho: parede desenhada à mão sobre o muro não tem
   * nenhum, e era exatamente o caso que quebrava.
   */
  const underRoofOwner = new Map(closedRoofs.flatMap((roof) => [...subtreeIds(map.regions, roof.id)].filter((id) => id !== roof.id).map((id) => [id, roof] as const)))
  /** O prédio de teto fechado de que esta parede é mobília, ou `undefined`. */
  const interiorRoofOf = (w: Wall): ClosedRoof | undefined => {
    const owner = w.regionId === undefined ? undefined : underRoofOwner.get(w.regionId)
    if (owner !== undefined) return owner
    if (closedRoofs.length === 0) return undefined
    if (w.regionId !== undefined && visibleRoofIds.has(w.regionId)) return undefined
    const samples = wallSamples(w)
    return closedRoofs.find((roof) => samples.every((p) => inRoof(roof, p)) && samples.some((p) => !pointOnPolygonBorder(p, roof.points)))
  }
  /**
   * Parede de dentro do prédio que o cone pelo vão alcança: parede comum sai
   * só no trecho do cone (`wallRunsWhere`); porta, só inteira dentro dele —
   * partida ao meio ela deixaria de ser a porta que o host conhece.
   */
  const glimpsedInteriorWall = (w: Wall, roof: ClosedRoof): Wall[] => {
    if (glimpses.length === 0) return []
    // O olhar PARA na parede: o traço dela é a borda do anel, onde o teste de
    // ponto não decide. Vale o ponto a `DOOR_VISION_PROBE` px de um dos lados.
    const len = Math.hypot(w.x2 - w.x1, w.y2 - w.y1)
    const nx = len === 0 ? 0 : (-(w.y2 - w.y1) / len) * DOOR_VISION_PROBE
    const ny = len === 0 ? 0 : ((w.x2 - w.x1) / len) * DOOR_VISION_PROBE
    const seen = (p: RegionPoint): boolean =>
      inGlimpseOf(roof, p) || inGlimpseOf(roof, { x: p.x + nx, y: p.y + ny }) || inGlimpseOf(roof, { x: p.x - nx, y: p.y - ny })
    if (w.door !== null) return wallSamples(w).every(seen) ? [w] : []
    return wallRunsWhere(w, seen)
  }
  /**
   * Prédio de teto fechado que a parede `w` fica embaixo de, entre `roofs`
   * (mobília interior OU dentro do polígono): usado pelo cone de quem espia
   * pela porta aberta, que testa contra o conjunto de tetos ainda não
   * espiados.
   */
  const wallUnderRoofs = (roofs: readonly ClosedRoof[]): ((w: Wall) => boolean) => {
    const underIds = roofs === closedRoofs ? underRoofIds : underIdsOf(roofs)
    /** Prédio que o jogador vê MESMO: teto fechado que não está dentro de outro prédio de teto fechado. */
    const topRoofIds = new Set(
      roofs.filter((roof) => !roofs.some((outer) => outer.id !== roof.id && mostly(roof.points, (p) => inRoof(outer, p)))).map((roof) => roof.id),
    )
    return (w) => {
      if (w.regionId !== undefined && underIds.has(w.regionId)) return true
      if (roofs.length === 0) return false
      if (w.regionId !== undefined && topRoofIds.has(w.regionId)) return false
      const samples = wallSamples(w)
      return roofs.some((roof) => samples.every((p) => inRoof(roof, p)) && samples.some((p) => !pointOnPolygonBorder(p, roof.points)))
    }
  }
  const isUnderClosedRoof = wallUnderRoofs(closedRoofs)

  /**
   * Polígonos dos prédios de teto fechado. Vão SEPARADOS de `blocked`, e essa
   * separação é a correção de um defeito grande: `blocked` alimenta
   * `rememberRing` (`lib/exploration.ts`), cuja regra é "anel de visão que
   * ENCOSTA em área proibida não é guardado". Com o teto ali dentro, bastava um
   * prédio no campo de visão para o jogador PERDER a borda da memória em todo o
   * resto do mapa — e, pior, para a própria silhueta sumir quando ele se
   * afastava. O contorno de um prédio não é segredo: ele já sai desenhado. O
   * veto do teto é só sobre a grade de células, e quem o aplica é
   * `forgetInside` (`net/hostSession.ts`).
   */
  const roofs = closedRoofs.map((roof) => roof.points)
  // Só as zonas ocultas: a sala secreta fechada é chão vazio para a memória (N3, ver `PlayerMapView.blocked`).
  const blocked = concealRings

  // Peça de chão com a maioria das amostras em área escondida (zona oculta ou
  // sala secreta fechada) não sai. Limitação aceita: peça grande que cruza a
  // borda sai inteira, e tirar peça 'subtract' fecha o buraco dela (só dentro
  // da área escondida).
  // O chão de dentro do prédio de teto fechado some pelo mesmo caminho, embora
  // o teto não esteja mais em `blocked` (ver o comentário de `roofs` acima).
  const hiddenAreas = boxRings([...concealRings, ...secretRooms.map((r) => r.points)])
  const hiddenFloorIds = new Set(
    hiddenAreas.length === 0 && closedRoofs.length === 0
      ? []
      : map.floor.filter((f) => mostly(floorPieceSamples(f), (p) => inAnyRing(hiddenAreas, p) || underClosedRoof(p))).map((f) => f.id),
  )

  /**
   * PINCEL DE REVELAR — o preto de cada zona ativa sai sem os buracos que o
   * mestre pintou (`inBrushReveal`: o pedaço pintado é mostrado a todos da
   * cena). Célula que outra zona ativa ainda esconde fica preta, e célula
   * sobre sala secreta ou teto fechado também (ver `inBrushReveal`). Sem
   * célula pintada, o preto é a zona inteira, como sempre.
   */
  const unveiledShown = zones.map((zone) =>
    [...zone.unveiled].filter((key) => {
      const center = cellCenter(key)
      // `inClosedRoof`, e não `roofHides` (via `inRoomHiddenFromPlayer`): o
      // preto da zona entra no escuro, que vem antes da visão de onde sai o
      // cone de quem espia pela porta. Célula pintada sob teto fica preta.
      return center !== null && pointInRing(center, zone.ring) && !inConcealZone(center) && !inSecretRoom(center) && !inClosedRoof(center)
    }),
  )
  const shownCells = [...new Set(unveiledShown.flat())]
  const concealed = zones.flatMap((zone, i) => concealedPieces(zone.ring, unveiledShown[i]))

  /**
   * CENA ESCURA e SALA ESCURA (`lib/darkness.ts`). `null` = nada escuro para
   * este jogador: a visão sai exatamente como antes da feature.
   *
   * O escuro recorta a VISÃO, e a visão também sai pela rede (`vision`). Por
   * isso só entra aqui o que o jogador pode saber:
   * - sala escura que ele não recebe (camada Salas escondida, secreta, oculta,
   *   dentro de sala secreta, engolida por teto fechado) NÃO escurece nada — senão o corte na visão
   *   desenharia o formato dela;
   * - sala escura que toca zona oculta continua escura, e o preto da zona
   *   (`concealed`, que o jogador já recebe) entra junto como véu (`veils`):
   *   o corte segue a borda da zona, nunca o trecho da sala que ela cobre.
   *   Descartar a sala inteira (a versão anterior) acendia a sala toda, e o
   *   que estava no escuro dela saía no pacote;
   * - luz que o jogador não recebe não ilumina: a da camada escondida, a
   *   oculta, a de dentro de sala secreta, teto fechado ou zona, e a tocha presa
   *   numa ficha que o mestre esconde (o claro andando entregaria o NPC);
   * - a tocha presa SÓ em parede de camada escondida dos jogadores mora na
   *   camada dela e não clareia (`objetosDoJogador`, caça de 12/11/2026, F03(d)
   *   e FX-SEG-A); a parede escondida e a de dentro de zona oculta não seguram
   *   o claro de ninguém (`authorityWalls`).
   */
  const darkRoomsOnLayer = regioesNaCamada.filter(
    (r) => salaEscura(r) && !r.secret && !secretRoomIds.has(r.id) && isUsablePolygon(r.points),
  )
  const isInteriorRoom = (r: Region): boolean => underRoofIds.has(r.id) || swallowedByClosedRoof(r)
  const openDarkRooms = darkRoomsOnLayer.filter((r) => !isInteriorRoom(r))
  const darknessForPlayer = (darkRooms: readonly Region[]): Darkness | null => {
    // A regra única de escuro (`cenaNoEscuro`), a mesma do requisito "no escuro" (`lib/luzNaFicha.ts`).
    if (!cenaNoEscuro(map, noite ? 'noite' : PERIODO_PADRAO) && darkRooms.length === 0) return null
    const darkBoxes = boxRings(darkRooms.map((r) => r.points))
    const veils = boxRings(concealed).filter((v) =>
      darkBoxes.some((d) => v.maxX >= d.minX && v.minX <= d.maxX && v.maxY >= d.minY && v.minY <= d.maxY),
    )
    const layerTokenById = new Map(layerTokens.map((t) => [t.id, t]))
    const knownTokenIds = new Set(map.tokens.map((t) => t.id))
    const carriedByHidden = (l: Light): boolean => {
      if (l.attachedTokenId === undefined || !knownTokenIds.has(l.attachedTokenId)) return false
      const carrier = layerTokenById.get(l.attachedTokenId)
      return carrier === undefined || carrier.hidden === true || (!owned.has(carrier.id) && secretFromPlayer(carrier))
    }
    const lights = naCamadaDoJogador('luz', map.lights).filter((l) => {
      const at = { x: l.x, y: l.y }
      // ESTADO DO MUNDO: luz apagada não ilumina.
      // Teto por `inClosedRoof`, e não por `roofHides`: o cone de quem espia
      // pela porta sai da visão, e a visão precisa DESTE escuro — usar
      // `roofHides` aqui lia a constante antes de ela existir (TDZ). Luz sob
      // teto fechado fica fora do escuro mesmo espiada: nada vaza.
      return !l.hidden && l.apagada !== true && Number.isFinite(l.radius) && l.radius > 0 && !inSecretRoom(at) && !inClosedRoof(at) && !hiddenByZone(at) && !carriedByHidden(l)
    })
    // O OBJETO DE LUZ É LUZ (pedidos de 09/11/2026, `lib/luzDoFogo.ts`): o fogo, a
    // fogueira, a lareira, a fornalha e o lampião que o jogador pode receber
    // clareiam como um ponto de luz, no mesmo alcance do desenho e só até o teto
    // (`capped`, `tetoDaLuzDe`). Objeto oculto, secreto, em sala secreta, sob
    // teto fechado ou em zona não ilumina. Sala secreta e teto pela SILHUETA
    // (`propSamplePoints`), como o pacote (`propsDoRecorte`): o objeto com uma
    // ponta na sala secreta fechada não sai, e o claro dele sairia sem fonte
    // (caça de 12/11/2026, F03). A tocha presa só em parede de camada escondida
    // dos jogadores mora na camada dela (`objetosDoJogador`).
    const luzesDeObjeto = objetosDoJogador.flatMap((p) => {
      const luz = luzDoObjeto(p)
      const at = { x: p.x, y: p.y }
      if (luz === null || p.secret || hiddenByZone(at) || propSamplePoints(p).some((q) => inSecretRoom(q) || inClosedRoof(q))) return []
      return [{ x: p.x, y: p.y, radius: raioDaLuzDoObjeto(p, luz, map.grid), capped: true }]
    })
    // O CARIMBO QUE ILUMINA (lote C6 de 14/11/2026, `LUZ_DOS_CARIMBOS`): o da camada dele clareia como o objeto de
    // luz, até o teto, juntos por célula como no desenho (`luzesDosCarimbos`). O que mora em sala secreta, sob teto
    // fechado ou em zona sai ANTES de juntar: senão puxaria o ponto da célula para dentro dela.
    const carimbosQueIluminam = naCamadaDoJogador('carimbo', map.carimbos ?? []).filter((c) => {
      const at = { x: c.x, y: c.y }
      return luzDoCarimbo(c.tipo) !== null && !inSecretRoom(at) && !inClosedRoof(at) && !hiddenByZone(at)
    })
    const luzesDeCarimbo = luzesDosCarimbos(carimbosQueIluminam, map.grid).map((p) => ({ x: p.x, y: p.y, radius: raioDaLuzDosCarimbos(p, map.grid), capped: true }))
    return {
      sceneDark: map.dark === true,
      noite,
      rooms: darkRooms.map((r) => r.points),
      veils: veils.map((v) => v.ring),
      lights: [...lights.map((l) => ({ x: l.x, y: l.y, radius: l.radius })), ...luzesDeObjeto, ...luzesDeCarimbo],
      cell: map.grid,
    }
  }

  /**
   * Duas visões. A da autoridade (as paredes que existem, chão inteiro) decide
   * o que sai do mapa. A enviada (`vision`) é montada sem o que o jogador não
   * pode saber: paredes da sala secreta, paredes/portas inteiras dentro de zona
   * ativa e peças de chão escondidas; senão a sombra delas desenharia a sala na
   * névoa. Parede que só cruza a borda da zona continua na enviada: tirá-la
   * deixaria o jogador ver através dela fora da zona. Colisão não usa isto.
   *
   * SALA SECRETA FECHADA NÃO TAPA NADA (caça de 12/11/2026, F09; decisão 30 do
   * mestre): enquanto for secreta, a sala não existe para o jogador, e ele vê
   * através dela como chão. A autoridade também olha através das paredes que
   * MORAM na sala secreta fechada (na borda ou dentro, `naSalaSecretaFechada`):
   * com elas a autoridade parava na sala, a enviada não, e o que está atrás
   * sumia do pacote enquanto a tela dizia "vejo" — o vazio desenhava a sombra
   * da sala. O que está DENTRO continua escondido pelo lugar (`isVisible` e
   * `isShapeVisible` não contam ponto em sala secreta fechada; `inHiddenPlace`
   * e as regras de cada tipo seguem), e o OLHO DO GUARDA continua parando nas
   * paredes dela (`guardSegments`): a sala existe para quem está no mapa.
   *
   * A MESMA REGRA para a parede de camada escondida dos jogadores e para a
   * parede ou porta inteira dentro de zona oculta ativa (caça de 12/11/2026,
   * FX-SEG-A): o que mora lá não existe para o jogador — não tapa e não
   * aparece. A enviada já passava por elas e a autoridade parava: atrás delas a
   * tela dizia "vejo" e o pacote vinha vazio (e o claro de uma luz, sem nada
   * nele), o vazio desenhando a parede escondida. O de dentro da zona segue
   * escondido pela zona (`hiddenByZone`); o guarda continua parando nelas.
   *
   * PINCEL: parede ou porta inteira dentro da zona entra na enviada SÓ no
   * trecho pintado (`wallRunsWhere`, o mesmo recorte que o jogador recebe). O
   * teste é `inZoneRing` e não `inConcealZone`: com o pincel a amostra pintada
   * deixava de contar como escondida, a parede entrava inteira e as pontas
   * escondidas saíam no fio — com a sombra delas desenhada fora da zona.
   */
  /**
   * TETO DA LUZ DOS OBJETOS para esta ficha (`lib/luzDoFogo.ts`): a visão cheia
   * do DIA dela neste lugar. O raio do dono chega já no período da cena, então
   * a cheia sai pelo caminho de volta (`visaoCheiaDoDia`) e passa pelas mesmas
   * regras do raio (`radiusOf`): a Sala com raio próprio e a fumaça valem de dia também.
   */
  const periodoDoGrupo = viewers.map((viewer) => periodoDoRaio(viewer.visionRadius)).find((p) => p !== undefined) ?? PERIODO_PADRAO
  const tetoDaLuzDe = (token: Token): number => {
    const at = { x: token.x, y: token.y }
    const cheia = visaoCheiaDoDia(radiusByToken.get(token.id) ?? 0, periodoDoGrupo, map)
    return TETO_DA_LUZ_EM_VISOES_DO_DIA * visionRadiusAt(map, at, roomVisionRadiusAt(at, radiusRooms, cheia))
  }
  /** Olhar de UMA ficha: um anel sem escuro; com escuro, vários (`darkVision`), a luz dos objetos só até o teto dela. */
  const sightFrom = (token: Token, segments: Segment[], dark: Darkness | null): RegionPoint[][] => {
    const origin = { x: token.x, y: token.y }
    // TERRENO ALTO: de outro piso, só seguram o olhar as paredes de `deCima.obstaculos` (`OlharDeCima`), nunca a borda do chão.
    const obstaculos = deCima === null ? segments : deCima.obstaculos
    return dark === null ? [computeVisibility(origin, obstaculos, radiusOf(token))] : darkVision(origin, obstaculos, radiusOf(token), dark, tetoDaLuzDe(token))
  }
  /**
   * Anéis de visão de cada ficha (mesmo índice de `ownTokens`). As DUAS
   * visões abaixo passam por aqui, então o escuro corta o que sai no pacote e
   * o desenho da visão enviada do mesmo jeito. RAIO POR FICHA (`radiusOf`): o
   * escuro corta o anel de cada uma no raio dela, não num raio único do grupo.
   */
  const visionByToken = (segmentsOf: (i: number) => Segment[]): RegionPoint[][][] =>
    ownTokens.map((t, i) => sightFrom(t, segmentsOf(i), darkness))
  /**
   * PAREDE SOLTA DENTRO DA SALA SECRETA FECHADA (sem o `regionId` dela): não sai no pacote, e a sombra dela também
   * não pode sair. Sem isto ela barrava a visão ENVIADA, e o anel `vision` desenhava a linha exata dela; com o N3
   * (caça de 12/11/2026: a sala fechada é chão vazio na memória) a sombra ficava ainda no explorado, um vulto preto
   * com o formato da parede no chão lembrado. Conta a parede inteira dentro ou na borda, com algum trecho
   * estritamente dentro: a que só corre na borda continua barrando a visão, como antes.
   */
  const insideClosedSecretRoom = (w: Wall): boolean => {
    if (secretRoomRings.length === 0) return false
    const minX = Math.min(w.x1, w.x2)
    const maxX = Math.max(w.x1, w.x2)
    const minY = Math.min(w.y1, w.y2)
    const maxY = Math.max(w.y1, w.y2)
    return secretRoomRings.some((b) => {
      if (minX < b.minX || maxX > b.maxX || minY < b.minY || maxY > b.maxY) return false
      const samples = wallStepSamples(w) ?? wallSamples(w)
      return samples.every((p) => pointInPolygonInclusive(p, b.ring)) && samples.some((p) => !pointOnPolygonBorder(p, b.ring))
    })
  }
  const isSecretRoomWall = (w: Wall): boolean => (w.regionId !== undefined && secretRoomIds.has(w.regionId)) || insideClosedSecretRoom(w)
  /**
   * A parede MORA na sala secreta fechada: secreta (`isSecretRoomWall`) e inteira na borda ou dentro de uma delas. A
   * de sub-sala que sai da sala (geometria torta) e a de sala de dentro de Sala escondida (`hiddenByAncestorIds`, sem
   * sala secreta em volta) ficam de fora: o lugar não esconde o que está do outro lado delas, então elas seguram a
   * autoridade como antes.
   */
  const naSalaSecretaFechada = (w: Wall): boolean => {
    if (secretRoomRings.length === 0 || !isSecretRoomWall(w)) return false
    const minX = Math.min(w.x1, w.x2)
    const maxX = Math.max(w.x1, w.x2)
    const minY = Math.min(w.y1, w.y2)
    const maxY = Math.max(w.y1, w.y2)
    return secretRoomRings.some((b) => {
      if (minX < b.minX || maxX > b.maxX || minY < b.minY || maxY > b.maxY) return false
      return (wallStepSamples(w) ?? wallSamples(w)).every((p) => pointInPolygonInclusive(p, b.ring))
    })
  }
  /**
   * CAMADAS NA VISÃO ENVIADA (ver o comentário longo mais abaixo, em `pecasForaDaCamada`): parede de camada
   * escondida dos jogadores sai da visão enviada e, desde o FX-SEG-A, também da autoridade ("Duas visões"). Só no
   * mapa v2.
   */
  const cortaVisaoPorCamada = map.versaoDasCamadas === 2 && !nadaOcultoDoJogador
  const foraDaCamadaDoJogador = (w: Wall): boolean => cortaVisaoPorCamada && !camadas.jogadorVeItem('parede', w)
  /**
   * O pedaço que o pincel pintou, ANTES do cone de quem espia pela porta: `inBrushReveal` pergunta pelo teto espiado,
   * que sai da visão da autoridade (ainda não existe aqui). A sala que o pincel não abre conta como pintada, e a parede
   * dela segura a autoridade: erra para o lado de tapar.
   */
  const pintadoAntesDoCone = (p: RegionPoint): boolean => inZoneRing(p) && !inConcealZone(p)
  /**
   * As paredes da autoridade: as que existem para o jogador ("Duas visões", acima). Saem as que moram na sala secreta
   * fechada (F09), as de camada escondida dos jogadores e as inteiras dentro de zona oculta ativa (fica só o pedaço
   * pintado pelo pincel, como na enviada, `zoneCutWall`). Mesma referência quando nada sai.
   */
  const authorityWalls = ((): Wall[] => {
    if (secretRoomRings.length === 0 && zones.length === 0 && !cortaVisaoPorCamada) return knownWalls
    const ficam = knownWalls.flatMap((w): Wall[] => {
      if (naSalaSecretaFechada(w) || foraDaCamadaDoJogador(w)) return []
      if (zones.length === 0 || !insideZone(w)) return [w]
      return brushed ? wallRunsWhere(w, pintadoAntesDoCone) : []
    })
    return ficam.length === knownWalls.length && ficam.every((w, i) => w === knownWalls[i]) ? knownWalls : ficam
  })()
  /**
   * OBJETO PRESO SÓ EM PAREDE DE CAMADA ESCONDIDA DOS JOGADORES (caça de 12/11/2026, FX-SEG-A): mora na camada dela e
   * some junto, com o claro, como na imagem exportada (`lib/mapImageExport.ts`). A parede não tapa nem aparece, e a
   * tocha presa nela boiaria na linha dela (dos dois lados, agora que nada tapa) e a entregaria. Preso também numa
   * parede que o jogador vê, fica. Só no mapa v2, como a parede.
   */
  const objetosDoJogador = ((): MapData['props'] => {
    const naCamada = naCamadaDoJogador('objeto', map.props)
    if (!cortaVisaoPorCamada) return naCamada
    const seguramEscondidas = paredesQueSeguram(map.walls.filter(foraDaCamadaDoJogador), map.grid)
    if (seguramEscondidas.length === 0) return naCamada
    const seguramVistas = paredesQueSeguram(map.walls.filter((w) => !foraDaCamadaDoJogador(w)), map.grid)
    return naCamada.filter((p) => !presoNaParede(p, seguramEscondidas) || presoNaParede(p, seguramVistas))
  })()
  /**
   * CONSTRUÇÃO QUE TAPA A VISÃO (12/11/2026, decisão do mestre; `lib/obstaculosDeObjeto.ts`). Entra no motor por
   * `visionSegments`, que lê os objetos do mapa que recebe: TODA conta de olhar deste recorte (a autoridade, a
   * enviada, a espiada, o cone pelo vão, o claro das luzes) recebe `mapaDaVisao`, com a MESMA lista. Senão vaza:
   * só a autoridade tapando, o jogador veria o chão de trás aceso e vazio e o explorado guardaria a planta de trás;
   * só a enviada, iria no pacote o que está atrás.
   * A REGRA DE OURO, como a da parede de camada escondida (FX-SEG-A): a construção que o jogador não recebe (camada
   * escondida dele, alguma amostra em sala secreta fechada ou em zona oculta; escondida e secreta já não tapam em
   * `objetoTapaVisao`) não tapa — a sombra contaria que ela existe. A que contém quem olha não tapa para ele
   * (`dentroDeConstrucao`, abaixo). Sem construção que tape, `mapaDaVisao` é o próprio `map` (nada muda).
   */
  const propsQueTapam = objetosDoJogador.filter((p) => objetoTapaVisao(p) && !propSamplePoints(p).some((q) => inSecretRoom(q) || hiddenByZone(q)))
  /**
   * CARIMBO QUE TAPA A VISÃO (auditoria de 16/11/2026), a mesma regra de ouro: o com "Tapa a visão" que o jogador não
   * recebe (camada escondida dele, pé em sala secreta fechada ou em zona oculta, como `carimboEscondidoDosJogadores`)
   * sai da lista que o motor lê (`trechosDosCarimbosQueTapam`, em `visionSegments`). Sem nenhum, a MESMA lista.
   */
  const carimbosDaVisao = semCarimbosQueTapamEscondidos(map.carimbos, (c) => !jogadorVeItem('carimbo', c) || inSecretRoom(c) || hiddenByZone(c))
  const mapaDosCarimbos: MapData = carimbosDaVisao === map.carimbos ? map : { ...map, carimbos: carimbosDaVisao }
  const mapaDaVisao: MapData =
    propsQueTapam.length === 0
      ? map.props.length === 0
        ? mapaDosCarimbos
        : { ...mapaDosCarimbos, props: SEM_PROPS }
      : { ...mapaDosCarimbos, props: propsQueTapam }
  const segmentsOfWalls = (walls: Wall[]): Segment[] => visionSegments(walls === map.walls ? mapaDaVisao : { ...mapaDaVisao, walls }, peekDoorIds)
  const authoritySegments = ownTokens.length > 0 ? segmentsOfWalls(authorityWalls) : []
  /** O olho do guarda (`guardAlerts`): todas as paredes, a da sala secreta inclusive. */
  const guardSegments = (): Segment[] => (authorityWalls === knownWalls ? authoritySegments : segmentsOfWalls(knownWalls))

  /**
   * VER ATRAVÉS DAS PAREDES DA SALA (`RoomMeta.dentroVeFora` / `foraVeDentro`).
   * Para cada ficha, as Salas cujas paredes o raycast DELA ignora: estritamente
   * dentro (em cima do muro é fora) com "De dentro, vê lá fora", ou fora com
   * "De fora, vê aqui dentro" e sem teto — o teto vence.
   *
   * Parede da Sala = parede ligada à borda dela (`Wall.regionId`), portas
   * inclusive: porta fechada é parte do muro, e a porta secreta (já parede em
   * `knownWalls`, com o vínculo do pedaço) também — se ela segurasse o olhar
   * num muro transparente, a sombra do tamanho de uma porta entregaria a
   * passagem. Parede desenhada à mão sobre o muro, sem vínculo, segura como
   * sempre; a da sub-sala é da sub-sala.
   *
   * Só o OLHAR muda: o conteúdo do outro lado passa pelas mesmas perguntas de
   * sempre (zona oculta, sala secreta, teto, cômodo, escuro, camada, piso), e a
   * colisão nem passa por aqui. Só entra Sala que o jogador pode conhecer
   * (`playerRegions`), na camada visível (como a sala escura) e fora de prédio
   * de teto fechado para ele. Sem Sala com o campo, nada abaixo roda.
   */
  const seeThroughRooms = regioesNaCamada.filter(
    (r) => (r.room?.dentroVeFora === true || r.room?.foraVeDentro === true) && !isInteriorRoom(r),
  )
  const playerRegionIds = seeThroughRooms.length === 0 ? null : new Set(playerRegions.map((r) => r.id))
  const knownSeeThroughRooms = playerRegionIds === null ? [] : seeThroughRooms.filter((r) => playerRegionIds.has(r.id))
  const seeThroughIdsOf = (t: Token): string[] =>
    knownSeeThroughRooms
      .filter((r) =>
        strictlyInside(r.points, { x: t.x, y: t.y }) ? r.room?.dentroVeFora === true : r.room?.foraVeDentro === true && !roomHasRoof(r.room),
      )
      .map((r) => r.id)
  /** Por ficha (mesmo índice de `ownTokens`); vazio = enxerga como sempre. */
  const seeThroughByToken: readonly string[][] = knownSeeThroughRooms.length === 0 ? [] : ownTokens.map(seeThroughIdsOf)
  /**
   * A CONSTRUÇÃO QUE CONTÉM QUEM OLHA não tapa para ele (12/11/2026): a ficha posta dentro da torre (pino de
   * viagem, o mestre a pôs lá) não fica cega. Por ficha, mesmo índice de `ownTokens`; vazio = nenhuma.
   */
  const dentroDeConstrucao: readonly string[][] =
    propsQueTapam.length === 0 ? [] : ownTokens.map((t) => construcoesQueContem(propsQueTapam, map.grid, { x: t.x, y: t.y }))
  /**
   * Os obstáculos de `walls` sem as paredes das Salas `ids` e sem as construções
   * que contêm a ficha. Cacheado pelo conjunto: fichas na mesma situação dividem
   * a lista, e o contorno do chão vem do cache de `visionSegments` (mesma
   * referência de `floor`).
   */
  const seeThroughSegments = (cache: Map<string, Segment[]>, base: Segment[], walls: readonly Wall[], floor: FloorPiece[], i: number, mapa: MapData = mapaDaVisao): Segment[] => {
    const ids = seeThroughByToken[i] ?? []
    const dentro = dentroDeConstrucao[i] ?? []
    if (ids.length === 0 && dentro.length === 0) return base
    const key = `${ids.join('|')}#${dentro.join('|')}`
    const cached = cache.get(key)
    if (cached !== undefined) return cached
    const through = new Set(ids)
    const paredes = ids.length === 0 ? walls : walls.filter((w) => w.regionId === undefined || !through.has(w.regionId))
    const segments = visionSegments({ ...mapa, walls: [...paredes], floor }, peekDoorIds, dentro.length === 0 ? undefined : new Set(dentro))
    cache.set(key, segments)
    return segments
  }
  const authoritySeeThrough = new Map<string, Segment[]>()
  /** Os obstáculos da autoridade para a ficha `i` (as paredes que ela atravessa fora). */
  const authoritySegmentsOf = (i: number): Segment[] => seeThroughSegments(authoritySeeThrough, authoritySegments, authorityWalls, map.floor, i)
  // O escuro lê `objetosDoJogador`, que mora junto das paredes da autoridade: só depois deles.
  const darkness = darknessForPlayer(openDarkRooms)
  const authorityByToken = visionByToken(authoritySegmentsOf)
  /**
   * ESCURO DO CONE PELO VÃO: o de sempre mais as salas escuras de dentro DESTE
   * prédio. Elas ficam fora de `darkness` de propósito (o jogador não recebe
   * cômodo interior, e o corte na visão enviada desenharia o formato dele),
   * mas a janela deixa olhar lá dentro — sem elas, o guarda no depósito escuro
   * saía no pacote pelo cone. O corte aqui só vira as CÉLULAS do cone, que já
   * são o que o jogador vê do interior. `null` = este prédio não tem cômodo
   * escuro: o cone usa o olhar da autoridade já calculado.
   */
  const glimpseDarkness = new Map<ClosedRoof, Darkness | null>()
  const glimpseDarknessOf = (roof: ClosedRoof): Darkness | null => {
    const cached = glimpseDarkness.get(roof)
    if (cached !== undefined) return cached
    const subtree = subtreeIds(map.regions, roof.id)
    const inside = darkRoomsOnLayer.filter(
      (r) => isInteriorRoom(r) && r.id !== roof.id && (subtree.has(r.id) || mostly(interiorSamples(r.points, r.points), (p) => inRoof(roof, p))),
    )
    const dark = inside.length === 0 ? null : darknessForPlayer([...openDarkRooms, ...inside])
    glimpseDarkness.set(roof, dark)
    return dark
  }
  const authorityVision = authorityByToken.flat()
  const rings = boxRings(authorityVision)
  // Anéis por ficha, para "ler só de perto".
  const pinReaders: PinReader[] = ownTokens.map((t, i) => ({ x: t.x, y: t.y, piso: t.piso, sight: boxRings(authorityByToken[i]) }))
  /** Parede de zona oculta: sai inteira fora da zona, só no pedaço pintado dentro dela. */
  const zoneCutWall = (w: Wall): Wall[] => {
    if (zones.length === 0 || !insideZone(w)) return [w]
    return brushed ? wallRunsWhere(w, inBrushReveal) : []
  }
  /**
   * CAMADAS NA VISÃO ENVIADA (revisão da fatia 6, decisão do orquestrador,
   * PENDENTE de confirmação do usuário): o que o jogador não vê não existe
   * para a visão DELE. Peça de chão e parede de camada escondida dos jogadores
   * saem dos segmentos da visão enviada — senão o polígono `vision` desenha o
   * contorno delas, embora o pacote venha sem nenhuma. A autoridade (o que
   * entra no pacote) fica sem a parede também (`authorityWalls`, a regra da
   * decisão 30, FX-SEG-A); a peça de chão segue nela. Só no mapa v2: o recorte
   * do mapa de antes é o de b934f2a1 byte a byte (`fogFilter.camadas.test.ts`),
   * e lá a camada oculta some para todos. `cortaVisaoPorCamada` mora lá em
   * cima, junto das paredes da autoridade.
   */
  const pecasForaDaCamada = cortaVisaoPorCamada ? new Set(map.floor.filter((f) => !camadas.jogadorVeItem('peca', f)).map((f) => f.id)) : new Set<string>()
  const playerFloorForVision = floorWithout(map.floor, pecasForaDaCamada.size === 0 ? hiddenFloorIds : new Set([...hiddenFloorIds, ...pecasForaDaCamada]))
  // A ÁGUA conta como Chão (`chaoQueLimita`) e segue o Chão dela na visão enviada: nenhuma com a camada Chão
  // escondida dos jogadores, nunca a secreta (`aguasDaVisaoDoJogador`, F-N13 da 0.5.62). A autoridade fica com todas.
  const aguasDaVisao = aguasDaVisaoDoJogador(map.aguas, !cortaVisaoPorCamada || camadas.jogadorVe('chao'))
  /**
   * FORMAS QUE SÃO CHÃO NA VISÃO ENVIADA (levantamento de 25/11/2026, Nº 19: Sala, região com fundo e desenho cheio
   * contam como Chão em `chaoQueLimita`). A mesma regra das peças (`hiddenFloorIds`, `pecasForaDaCamada`): a forma
   * que o jogador não recebe — sala secreta fechada e o que está dentro dela, desenho secreto, camada escondida
   * dele, a maioria em zona oculta, sala secreta fechada ou sob teto fechado — não é chão para a visão DELE, senão a borda do anel
   * desenhava o formato dela (ao vivo a secreta fechada é o chão de fora, nada mais). A autoridade fica com todas.
   */
  // Teto fechado entra como nas peças: o prédio (e o que mora nele) não é chão para quem está fora, senão a visão
  // passava pela janela e desenhava o interior (o cone pelo vão volta pelo `floorForGlimpse`, com a autoridade).
  const emAreaEscondida = (amostras: readonly RegionPoint[]): boolean =>
    (hiddenAreas.length > 0 || closedRoofs.length > 0) && mostly(amostras, (p) => inAnyRing(hiddenAreas, p) || underClosedRoof(p))
  const regioesForaDaVisao = new Set(
    map.regions
      .filter(
        (r) =>
          secretRoomIds.has(r.id) ||
          isClosedSecret(r) ||
          !jogadorVeItem('regiao', r) ||
          emAreaEscondida(interiorSamples(r.points, r.points)),
      )
      .map((r) => r.id),
  )
  const desenhosForaDaVisao = new Set(
    map.drawings
      .filter((d) => d.secret === true || !jogadorVeItem('desenho', d) || emAreaEscondida(drawingSamplePoints(d)))
      .map((d) => d.id),
  )
  const regioesDaVisao = listaSemIds(map.regions, regioesForaDaVisao)
  const desenhosDaVisao = listaSemIds(map.drawings, desenhosForaDaVisao)
  // A TINTA também é chão ali (`pecasDaTinta`): sai da visão dele o pincel e a borracha que moram na área
  // escondida (sala secreta fechada, como `texturasForaDaSalaSecreta`, zona oculta, teto fechado) e tudo com a camada Terreno
  // escondida dele. O balde da forma que ele não recebe já cai com ela (`regioesDaVisao`, `desenhosDaVisao`).
  const texturasDaVisao =
    map.texturas === undefined
      ? undefined
      : !terrenoVisivel
        ? SEM_TEXTURAS
        : listaSemIds(
            map.texturas,
            new Set(map.texturas.filter((t) => (t.tipo === 'pincel' || t.tipo === 'borracha') && emAreaEscondida(t.pontos)).map((t) => t.id)),
          )
  const formasDaVisaoMudaram = regioesDaVisao !== map.regions || desenhosDaVisao !== map.drawings || texturasDaVisao !== map.texturas
  const mapaDaVisaoDoJogador: MapData =
    aguasDaVisao === map.aguas && !formasDaVisaoMudaram
      ? mapaDaVisao
      : { ...mapaDaVisao, aguas: aguasDaVisao, regions: regioesDaVisao, drawings: desenhosDaVisao, texturas: texturasDaVisao }
  /**
   * Chão da conta do cone DESTE prédio: o do jogador mais as peças que só o
   * teto dele escondia (o chão que o balde cria ao encher o interior). Sem
   * elas, a borda do chão da rua passava exatamente na janela e barrava o
   * olhar: prédio com chão próprio nunca tinha cone. Peça em zona oculta ou
   * sala secreta continua fora — a borda dela segue barrando o cone. O olhar
   * daqui nunca sai no fio: vira só as células do cone, e o cone nunca passa
   * da conta da autoridade.
   */
  const floorForGlimpse = (roof: ClosedRoof): FloorPiece[] => {
    const own = new Set(
      map.floor
        .filter((f) => hiddenFloorIds.has(f.id) && mostly(floorPieceSamples(f), (p) => inRoof(roof, p) && !inAnyRing(hiddenAreas, p)))
        .map((f) => f.id),
    )
    if (own.size === 0) return playerFloorForVision
    return floorWithout(map.floor, new Set([...hiddenFloorIds].filter((id) => !own.has(id))))
  }
  glimpses.push(
    ...glimpsesThroughOpenings({
      map,
      roofs: closedRoofs,
      walls: knownWalls,
      // TERRENO ALTO: de cima ninguém olha pela janela de baixo.
      tokens: olhoDeCima ? [] : ownTokens,
      // Prédio sem cômodo escuro reaproveita o olhar da autoridade já calculado.
      authorityFor: (roof, token, i) => {
        const dark = glimpseDarknessOf(roof)
        return dark === null ? authorityByToken.slice(i, i + 1).flat() : sightFrom(token, authoritySegmentsOf(i), dark)
      },
      sightFor: (roof, token, segments) => sightFrom(token, segments, glimpseDarknessOf(roof) ?? darkness),
      peekDoorIds,
      // A conta do jogador vista de dentro deste prédio: as paredes que ele
      // recebe, mais a mobília DESTE prédio (que o cone vai mostrar) — nunca a
      // de outro prédio fechado nem a da sala secreta.
      segmentsFor: (roof) =>
        visionSegments(
          {
            // As construções que tapam (`mapaDaVisao`), as mesmas das duas visões.
            ...mapaDaVisao,
            walls: knownWalls.filter((w) => !isSecretRoomWall(w) && (interiorRoofOf(w) ?? roof) === roof).flatMap(zoneCutWall),
            floor: floorForGlimpse(roof),
          },
          peekDoorIds,
        ),
    }),
  )

  /**
   * VER PELA PORTA ABERTA DE PRÉDIO FECHADO. Ficha do jogador no vão de uma
   * porta aberta (e destrancada) do CONTORNO de um prédio de teto fechado — ao
   * alcance dela, a mesma conta de `lib/doorReach.ts` que o host usa para
   * abrir porta — espia o lado de dentro. O teto continua fechado: só o que a
   * visão DESSA ficha alcança pela porta sai do teto (`roofHides`). O raycast já
   * para nas paredes de dentro, então quem espia vê o cômodo em frente à porta
   * e não o prédio inteiro. Prédio de geometria indecidível nunca é espiado.
   */
  const peekerIndexes = new Set<number>()
  const peekedRoofIds = new Set<string>()
  // Porta aberta ao alcance de alguma ficha do jogador: poucas, então o teste de contorno (o caro) só roda nelas.
  const doorsInReach =
    olhoDeCima || ownTokens.length === 0 || closedRoofs.length === 0
      ? []
      : knownWalls.filter(
          (w) =>
            !w.hidden &&
            isDoorPassable(w.door) &&
            !isSecretRoomWall(w) &&
            !inConcealZone(wallMidpoint(w)) &&
            ownTokens.some((t) => tokenReachesDoor(t, w, map.grid)),
        )
  for (const roof of closedRoofs) {
    if (roof.broken) continue
    const doors = doorsInReach.filter((w) => wallLineSamples(w).every((p) => pointOnPolygonBorder(p, roof.points)))
    if (doors.length === 0) continue
    ownTokens.forEach((t, i) => {
      if (!doors.some((d) => tokenReachesDoor(t, d, map.grid))) return
      peekerIndexes.add(i)
      peekedRoofIds.add(roof.id)
    })
  }
  // Por ficha (`authorityByToken`): com escuro uma ficha tem vários anéis, e o índice de `authorityVision` não é o dela.
  const peekVision = authorityByToken.filter((_, i) => peekerIndexes.has(i)).flat()
  const peekRings = boxRings(peekVision)
  const inPeekCone = (point: RegionPoint): boolean => peekRings.length > 0 && inAnyRing(peekRings, point)
  /** Teto fechado que ninguém do jogador está espiando: esconde como sempre. */
  const unpeekedRoofs = closedRoofs.filter((roof) => !peekedRoofIds.has(roof.id))
  const inUnpeekedRoof = (point: RegionPoint): boolean => unpeekedRoofs.some((roof) => inRoof(roof, point))
  /**
   * O ponto está sob teto fechado para este jogador. Dentro do prédio espiado,
   * o cone de quem está no vão fica de fora; um prédio de teto fechado DENTRO
   * do espiado continua escondendo o dele (`inUnpeekedRoof`). Cobre também o
   * cone pelo vão (`inClosedRoof`, que já descontou `inGlimpseOf`).
   */
  const roofHides = (point: RegionPoint): boolean => {
    if (peekRings.length === 0) return inClosedRoof(point)
    return inUnpeekedRoof(point) || (inClosedRoof(point) && !inPeekCone(point))
  }
  /** Parede de dentro de um teto que ninguém espia. */
  const isUnderUnpeekedRoof = peekRings.length === 0 ? isUnderClosedRoof : wallUnderRoofs(unpeekedRoofs)
  /** Parede de dentro de um prédio espiado (e só dele): candidata a sair pelo cone. */
  const isPeekInterior = (w: Wall): boolean => peekRings.length > 0 && isUnderClosedRoof(w) && !isUnderUnpeekedRoof(w)

  // `knownWalls` (e não `map.walls`): a porta/estante da sala secreta chega ao
  // jogador disfarçada de parede, e a sombra dela precisa sair igual.
  const playerWalls = knownWalls.flatMap((w): Wall[] => {
    if (isSecretRoomWall(w)) return []
    // Parede de camada escondida dos jogadores: fora da visão enviada (ver `pecasForaDaCamada`).
    if (cortaVisaoPorCamada && !camadas.jogadorVeItem('parede', w)) return []
    const roof = interiorRoofOf(w)
    if (roof !== undefined) return glimpsedInteriorWall(w, roof).flatMap(zoneCutWall)
    return zoneCutWall(w)
  })
  const wallsChanged = playerWalls.length !== knownWalls.length || playerWalls.some((w, i) => w !== knownWalls[i])
  // Por ficha (mesmo índice de `ownTokens`) para a MEMÓRIA POR FICHA (`eyes`); `vision` é a união.
  let visionByTokenSent: RegionPoint[][][] = authorityByToken
  let vision = authorityVision
  if (ownTokens.length > 0 && (wallsChanged || hiddenFloorIds.size > 0 || pecasForaDaCamada.size > 0 || aguasDaVisao !== map.aguas || formasDaVisaoMudaram)) {
    // As construções que tapam: as MESMAS da autoridade (`mapaDaVisao`), senão as duas visões divergem e vaza.
    const playerSegments = visionSegments({ ...mapaDaVisaoDoJogador, walls: playerWalls, floor: playerFloorForVision }, peekDoorIds)
    /**
     * Quem espia enxerga com as paredes de dentro do prédio espiado INTEIRAS e
     * com o chão dele: são elas que param o raio no cômodo da frente. Sem elas
     * a visão enviada atravessaria o prédio e desenharia na névoa o que está
     * atrás da divisória. As paredes que o raio acerta são as que o cone vê —
     * e só essas saem no pacote (`peekedWallForPlayer`).
     */
    const peekWalls =
      peekerIndexes.size === 0 ? playerWalls : [...playerWalls, ...knownWalls.filter((w) => !isSecretRoomWall(w) && isPeekInterior(w) && !(cortaVisaoPorCamada && !camadas.jogadorVeItem('parede', w))).flatMap(zoneCutWall)]
    const peekFloor =
      peekerIndexes.size === 0
        ? playerFloorForVision
        : floorWithout(
            map.floor,
            new Set(map.floor.filter((f) => pecasForaDaCamada.has(f.id) || mostly(floorPieceSamples(f), (p) => inAnyRing(hiddenAreas, p) || inUnpeekedRoof(p))).map((f) => f.id)),
          )
    const peekSegments = peekerIndexes.size === 0 ? playerSegments : visionSegments({ ...mapaDaVisaoDoJogador, walls: peekWalls, floor: peekFloor }, peekDoorIds)
    // VER ATRAVÉS DAS PAREDES: a visão enviada atravessa as MESMAS paredes que a da autoridade.
    const playerSeeThrough = new Map<string, Segment[]>()
    const peekSeeThrough = new Map<string, Segment[]>()
    const sentSegmentsOf = (i: number): Segment[] =>
      peekerIndexes.has(i)
        ? seeThroughSegments(peekSeeThrough, peekSegments, peekWalls, peekFloor, i, mapaDaVisaoDoJogador)
        : seeThroughSegments(playerSeeThrough, playerSegments, playerWalls, playerFloorForVision, i, mapaDaVisaoDoJogador)
    visionByTokenSent = ownTokens.map((t, i) => sightFrom(t, sentSegmentsOf(i), darkness))
    vision = visionByTokenSent.flat()
  }

  // Ponto na sala secreta FECHADA nunca está à vista: a autoridade olha através dela (F09, "Duas visões"), e o de dentro continua escondido.
  // TERRENO ALTO: o que o chão do piso de quem olha cobre (debaixo da passarela, dentro da torre) não está à vista.
  const cobertoDeCima = deCima === null ? null : deCima.cobre
  const isVisible = (point: RegionPoint): boolean =>
    !hiddenByZone(point) && !inSecretRoom(point) && (inAnyRing(rings, point) || inBrushReveal(point)) && (cobertoDeCima === null || !cobertoDeCima(point))

  /**
   * A ficha está DENTRO da Sala: estritamente dentro (em cima do muro ainda é
   * fora, mesma regra do teto) e num ponto que o jogador pode saber — nem zona
   * oculta, nem sala secreta. Vale para o texto de entrada e para o cômodo.
   */
  const isStrictlyInsideReadableRoom = (points: readonly RegionPoint[], p: RegionPoint): boolean =>
    pointInPolygonInclusive(p, points) && !pointOnPolygonBorder(p, points) && !inConcealZone(p) && !inSecretRoom(p)

  /**
   * CÔMODO LEMBRADO (`RoomMeta.comodo`). Candidato é o cômodo que o jogador
   * PODERIA receber: nem oculto, nem secreto, nem dentro de sala secreta ou de
   * prédio de teto fechado para ele — ali quem manda é o teto, e lembrar do
   * cômodo não pode abrir prédio nenhum. Conhecido é o que ele vê agora (ficha
   * dentro, ou o anel de visão entrando nele pela porta), o que já lembrava
   * (`seenRooms`) e o de interior já explorado ("Revelar planta").
   *
   * Conhecido, o cômodo sai INTEIRO: a Sala e o que é planta lá dentro (pino,
   * marcador, desenho, linha, escada, porta com o estado lembrado). Ficha, luz e
   * objeto continuam exigindo a visão de agora. Não conhecido, NADA de dentro
   * sai — nem a silhueta, que é o que o teto por cômodo entregava.
   */
  const comodoCandidates = regioesNaCamada.filter(
    (r) =>
      roomIsComodo(r.room) &&
      !r.hidden &&
      !r.secret &&
      !secretRoomIds.has(r.id) &&
      isUsablePolygon(r.points) &&
      !underRoofIds.has(r.id) &&
      !swallowedByClosedRoof(r),
  )
  // As amostras que contam (`openSamples`): o pincel que deixa parte do
  // cômodo escondida não o faz "lembrado" — senão o corredor pintado
  // entregava o polígono do cômodo inteiro, e a planta de dentro com ele.
  const comodoSamples = (room: BoxedRoom): readonly RegionPoint[] => openSamples(interiorSamples(room.points, room.points), { points: room.points, closed: true })
  /** Ele vê dentro do cômodo AGORA: ficha dentro, amostra à vista ou anel de visão entrando nele (sem o explorado). */
  const seesIntoNow = (room: BoxedRoom): boolean => {
    if (!olhoDeCima && ownTokens.some((t) => isStrictlyInsideReadableRoom(room.points, { x: t.x, y: t.y }))) return true
    if (comodoSamples(room).some(isVisible)) return true
    // TERRENO ALTO: o anel de quem olha de cima entra no cômodo de baixo só por onde o chão dele não cobre
    // (sem isto, do 1º piso de um prédio fechado saía o nome da sala do térreo).
    return authorityVision.some((ring) => ringReachesInto(ring, room, (p) => !inConcealZone(p) && !inSecretRoom(p) && (cobertoDeCima === null || !cobertoDeCima(p))))
  }
  // Explorado dentro da sala secreta fechada não conta (N3: a memória a marca como chão vazio; ver `isPointExploredOpen`, definida mais abaixo).
  const seesInto = (room: BoxedRoom): boolean =>
    seesIntoNow(room) || (explored !== undefined && comodoSamples(room).some((p) => !inSecretRoom(p) && isPointExplored(explored, p)))
  const comodoRooms = boxRooms(comodoCandidates)
  /**
   * Zona oculta ativa sobre o interior INTEIRO: a lembrança (`seenRooms`) não
   * vence a zona — mesma régua da Sala comum, que só sai com alguma amostra do
   * interior conhecida FORA da zona. Com a zona revelada, a lembrança volta.
   */
  const hasOpenInterior = (room: BoxedRoom): boolean => outsideZones(interiorSamples(room.points, room.points)).length > 0
  const knownComodos = comodoRooms.filter(
    (room) => hasOpenInterior(room) && (seenRooms?.has(room.id) === true || seesInto(room)),
  )
  const knownComodoIds = new Set(knownComodos.map((room) => room.id))
  const unseenComodos = comodoRooms.filter((room) => !knownComodoIds.has(room.id))
  const unseenComodoIds = new Set(unseenComodos.map((room) => room.id))
  const inUnseenComodo = (p: RegionPoint): boolean => unseenComodos.some((room) => inRoomStrictly(room, p))
  /**
   * A Sala `outer` CONTÉM o cômodo: é MAIOR que ele E cobre a maioria das
   * amostras dele. As duas perguntas, não uma: a Sala de dentro que divide
   * parede com o cômodo e ocupa mais da metade dele (o galpão no canto do
   * pátio, o quarto no fundo da casa) também cobre a maioria das amostras —
   * pela maioria sozinha ela virava "de fora", e a lembrança do cômodo a
   * entregava inteira.
   */
  const containsComodo = (room: BoxedRoom, outer: RegionPoint[], inside: (p: RegionPoint) => boolean): boolean =>
    Math.abs(signedArea(outer)) >= Math.abs(signedArea(room.points)) && mostly(interiorSamples(room.points, room.points), inside)
  /**
   * Prédios de teto — ABERTOS ou fechados — que encostam no cômodo lembrado e
   * NÃO o contêm (a casa no meio do pátio). A lembrança do pátio não vale lá
   * dentro: o teto só esconde enquanto está fechado, e sem esta exclusão a
   * ficha que entra na casa (teto aberto) recebia o interior INTEIRO pelo
   * pátio, inclusive o quarto atrás de porta fechada. O prédio que CONTÉM o
   * cômodo (o quarto lembrado dentro da casa aberta, `containsComodo`) não
   * entra: ali a lembrança é do próprio interior do prédio, e o teto fechado
   * já o apaga.
   */
  const roofsInsideComodo = new Map(
    knownComodos.map((room) => [
      room.id,
      roofBoxes.filter(
        (roof) =>
          roof.maxX >= room.minX &&
          roof.minX <= room.maxX &&
          roof.maxY >= room.minY &&
          roof.minY <= room.maxY &&
          !containsComodo(room, roof.points, (p) => inRoof(roof, p)),
      ),
    ]),
  )
  /**
   * Salas SEM teto que moram dentro do cômodo lembrado (o quarto, Sala comum,
   * dentro da casa-cômodo — o padrão Casa > Quarto da vila). Cada Sala segue a
   * PRÓPRIA regra: a comum sai quando o interior dela é visto ou explorado, o
   * cômodo quando é conhecido. A lembrança do cômodo de fora não vale lá
   * dentro — sem esta exclusão, entrar na sala da frente entregava o quarto de
   * porta trancada inteiro, com os pinos, e a grade do explorado dele.
   * Dentro é "alguma amostra do interior estritamente no cômodo"; a Sala que
   * CONTÉM o cômodo (a casa comum em volta dele, `containsComodo`) não entra.
   */
  // A sala secreta FECHADA (e o que mora nela) não é Sala de dentro do cômodo (N3): para o jogador ela é
  // chão vazio, e excluída da lembrança do cômodo ela virava um buraco preto com o formato dela.
  const plainRooms = boxRooms(
    map.regions.filter((r) => r.room !== undefined && !roomHasRoof(r.room) && isUsablePolygon(r.points) && !closedSecretSubtreeIds.has(r.id)),
  )
  const roomsInsideComodo = new Map(
    knownComodos.map((room) => [
      room.id,
      plainRooms.filter(
        (inner) =>
          inner.id !== room.id &&
          interiorSamples(inner.points, inner.points).some((p) => inRoomStrictly(room, p)) &&
          !containsComodo(room, inner.points, (p) => inRoomInclusive(inner, p)),
      ),
    ]),
  )
  const inNestedRoomOfComodo = (room: BoxedRoom, p: RegionPoint): boolean =>
    (roofsInsideComodo.get(room.id) ?? []).some((roof) => inRoof(roof, p)) ||
    (roomsInsideComodo.get(room.id) ?? []).some((inner) => inRoomInclusive(inner, p))
  /**
   * Planta dentro de cômodo lembrado: conhecida — fora de zona oculta, fora
   * de cômodo ainda não visto DENTRO dele (a despensa no canto da sala), fora
   * de prédio de teto dentro dele (`roofsInsideComodo`) e fora de Sala sem
   * teto dentro dele (`roomsInsideComodo`).
   */
  const inKnownComodo = (p: RegionPoint): boolean =>
    !inConcealZone(p) && !inUnseenComodo(p) && knownComodos.some((room) => inRoomStrictly(room, p) && !inNestedRoomOfComodo(room, p))
  /**
   * MEMÓRIA SEM SPOILER x CÔMODO LEMBRADO: ver dentro do cômodo AGORA
   * (`seesIntoNow`) é ver a planta dele inteira — ela entra na memória da
   * planta (`recallItems`, "visto agora"). Só lembrado (`seenRooms`), o cômodo
   * mostra a versão que ele viu, não o que o mestre mudou lá longe dele.
   */
  const comodosSeenNow = knownComodos.filter(seesIntoNow)
  const inComodoSeenNow = (p: RegionPoint): boolean =>
    comodosSeenNow.length > 0 &&
    !inConcealZone(p) &&
    !inUnseenComodo(p) &&
    comodosSeenNow.some((room) => inRoomStrictly(room, p) && !inNestedRoomOfComodo(room, p))
  /** Ponto que o jogador não recebe por causa da SALA: secreta, de teto fechado ou cômodo ainda não visto. */
  const inHiddenPlace = (p: RegionPoint): boolean => inRoomHiddenFromPlayer(p) || inUnseenComodo(p)
  /**
   * SALA SECRETA FECHADA PARA O QUE SÓ PASSA POR ELA (0.5.62, F-N04 e F-N08): o rio, o lago e o pincel do Ambiente
   * ou da neblina que ATRAVESSAM a sala vão por dentro dela como pelo chão aberto, que é o que ela é para o jogador
   * (a autoridade já olha através dela, "Duas visões"). Cortados na parede, desenhavam o retângulo da sala. O que
   * MORA nela (a maioria das amostras lá dentro) continua escondido, como o desenho (`drawingInHiddenPlace`). Teto
   * fechado, cômodo não visto e zona oculta seguem escondendo. Fora da sala, a mesma conta de `isPointKnown`.
   */
  const escondidoSemASalaSecreta = (p: RegionPoint): boolean => roofHides(p) || inUnseenComodo(p) || inConcealZone(p)
  /** `conhecidoSemASalaSecreta` sem perguntar `escondidoSemASalaSecreta`: para quem já perguntou (o recorte da água). */
  const conhecidoForaDoEscondido = (p: RegionPoint): boolean =>
    !hiddenByZone(p) && (inAnyRing(rings, p) || inBrushReveal(p) || (explored !== undefined && isPointExplored(explored, p)) || inKnownComodo(p))
  const conhecidoSemASalaSecreta = (p: RegionPoint): boolean => !escondidoSemASalaSecreta(p) && conhecidoForaDoEscondido(p)
  /**
   * A CHAVE DO ESCONDIDO DA ÁGUA (M05 da 0.5.62): `escondidoSemASalaSecreta` e `inSecretRoom` só mudam com as salas,
   * as paredes, o grid, os tetos fechados, os cômodos não vistos, as zonas dele e as salas secretas fechadas: a ficha
   * andando não muda nada disso, e o recorte da água lembra a resposta de cada ponto (`lib/agua/recorte.ts`). Com o
   * cone pelo vão ou alguém espiando pela porta o teto depende da visão: sem chave, conta tudo de novo.
   */
  const chaveDoEscondidoDaAgua = (): string | undefined =>
    cacheDoRecorte.ligado && glimpses.length === 0 && peekRings.length === 0
      ? chaveDoEscondido([
          map.regions,
          map.walls,
          map.grid,
          [...closedRoofIds].join(','),
          unseenComodos.map((r) => r.id).join(','),
          secretRooms.map((r) => r.id).join(','),
          ...playerConcealZones,
        ])
      : undefined

  /**
   * LUZ VISTA DE LONGE, fora da visão: marcada pelo mestre, fora de zona
   * oculta, de sala secreta, de teto fechado e de cômodo ainda não visto
   * (`inHiddenPlace`), e com LINHA DE VISÃO livre de uma ficha do jogador até
   * ela sobre os obstáculos da autoridade (porta secreta é parede; porta
   * fechada segura). O raio do jogador não conta.
   */
  const isSeenFromAfar = (light: Light): boolean => {
    if (light.vistaDeLonge !== true) return false
    const point = { x: light.x, y: light.y }
    if (hiddenByZone(point) || inHiddenPlace(point)) return false
    // TERRENO ALTO: de outro piso, o olhar só para nas paredes do piso de quem olha.
    return ownTokens.some((t, i) => hasLineOfSight({ x: t.x, y: t.y }, point, deCima === null ? authoritySegmentsOf(i) : deCima.obstaculos))
  }

  /**
   * Forma com extensão: a caixa da forma precisa cruzar a caixa de algum anel
   * e algum ponto amostrado (fora de zona oculta) precisa estar dentro dele.
   * Forma que só atravessa a visão sem nenhum ponto amostrado dentro fica de
   * fora aqui; o desenho com área e a área de paredes da textura têm, além
   * disso, a visão que ENTRA nelas (`knownFromInside`).
   */
  const isShapeVisible = (open: readonly RegionPoint[]): boolean => {
    const box = boxOf(open)
    if (box === null) return false
    if (brushed && open.some(inBrushReveal)) return true
    // Amostra na sala secreta fechada não conta (como em `isVisible`): só o trecho de fora diz que a forma está à vista.
    return rings.some(
      (b) =>
        box.maxX >= b.minX &&
        box.minX <= b.maxX &&
        box.maxY >= b.minY &&
        box.minY <= b.maxY &&
        open.some(
          (p) =>
            p.x >= b.minX && p.x <= b.maxX && p.y >= b.minY && p.y <= b.maxY && pointInRing(p, b.ring) && !inSecretRoom(p) && (cobertoDeCima === null || !cobertoDeCima(p)),
        ),
    )
  }

  /**
   * Explorado e à mostra: fora de zona oculta e fora de sala secreta FECHADA
   * (caça de 12/11/2026, N3). A memória marca por cima da sala secreta como
   * chão vazio; aqui a resposta continua "não explorado", para nenhuma regra
   * de planta mandar algo de dentro dela. Toda pergunta ao explorado neste
   * recorte passa por aqui (ou por `exploredShapeOpen`), menos o lado da porta
   * por atravessar (`doorSideKnown`), que segue o que a TELA dele mostra.
   */
  const isPointExploredOpen = (point: RegionPoint): boolean =>
    explored !== undefined && !hiddenByZone(point) && !inSecretRoom(point) && isPointExplored(explored, point)
  /** Alguma amostra explorada e à mostra (`isPointExploredOpen`): a regra de `isShapeExplored` sem a sala secreta fechada. */
  const exploredShapeOpen = (points: readonly RegionPoint[]): boolean => explored !== undefined && points.some(isPointExploredOpen)

  // Planta estática: visível agora, já explorada ou dentro de cômodo lembrado. Nunca usar para entidade dinâmica.
  const isPointKnown = (point: RegionPoint): boolean => isVisible(point) || isPointExploredOpen(point) || inKnownComodo(point)
  const isShapeKnown = (points: readonly RegionPoint[], outline: ShapeOutline): boolean => {
    const open = openSamples(points, outline)
    // Cômodo lembrado: só pelas amostras que contam (`open`), como o resto.
    return isShapeVisible(open) || exploredShapeOpen(open) || open.some(inKnownComodo)
  }
  /**
   * CARIMBO QUE TAPA A VISÃO, À VISTA (auditoria de 16/11/2026): o pé dele (`x`, `y`) mora DENTRO da pegada que segura
   * o olhar, e o raio para na borda dela; pelo pé, o carimbo nunca ficava à vista nem virava explorado, e o jogador
   * recebia a sombra da árvore sem a árvore. Conhecido é o pé OU alguma amostra do contorno da pegada, um pouco para
   * fora dela (`computeContourSamples`), como a construção que tapa (`amostrasDaConstrucao`): a borda virada para ele,
   * vista agora ou lembrada. É `isPointKnown` no pé e em cada amostra, com cada anel lido uma vez para todos
   * (`amostrasNosAneis`): fora do pincel, só o ponto dentro de algum anel de visão pode estar à vista; só o ponto com a
   * célula marcada ou dentro de algum contorno lembrado pode estar explorado (`isPointExplored`). O escondido (camada,
   * zona oculta, sala secreta) quem decide é o pé, antes desta pergunta, a mesma regra que tira o carimbo da visão
   * (`semCarimbosQueTapamEscondidos`). O que não tapa segue só pelo pé, como antes.
   */
  let memoriaEmLote: { contornos: BoxedRing[]; soCelulas: Exploration } | null = null
  const exploradoEmLote = (pontos: readonly RegionPoint[]): boolean => {
    if (explored === undefined) return false
    // A mesma memória sem os contornos: `isPointExplored` nela lê só o bit da célula.
    memoriaEmLote ??= { contornos: explored.rings.map((r) => ({ ring: r.points, minX: r.minX, minY: r.minY, maxX: r.maxX, maxY: r.maxY })), soCelulas: { ...explored, rings: [] } }
    const { contornos, soCelulas } = memoriaEmLote
    return pontos.some((p) => isPointExplored(soCelulas, p) && isPointExploredOpen(p)) || amostrasNosAneis(pontos, contornos).some(isPointExploredOpen)
  }
  const carimboConhecido = (c: Carimbo): boolean => {
    if (c.tapaVisao !== true) return isPointKnown(c)
    const pontos: RegionPoint[] = [c, ...computeContourSamples(pegadaDoCarimbo(c))]
    const talvezAVista = brushed ? pontos : amostrasNosAneis(pontos, rings)
    return talvezAVista.some(isVisible) || pontos.some(inKnownComodo) || exploradoEmLote(pontos)
  }

  /**
   * Planta estática: visível agora, ou lembrada (`recallItems`). Nunca usar
   * para entidade dinâmica. Sem memória da planta (`remembered` ausente), vale
   * a regra antiga: o explorado sozinho mostra o presente, e o que sai para a
   * TELA segue `isPointKnown`/`isShapeKnown` (cômodo incluso), abaixo. Com
   * memória, a TELA recebe a versão que `recallItems` escolheu
   * (`recalledList`), com as regras de cada tipo por cima; e `plan` é a
   * memória DEPOIS deste recorte.
   *
   * CÔMODO LEMBRADO com memória: a planta nunca vista dentro do cômodo
   * conhecido sai na versão de agora, como a parede dele (`recalledWall`) —
   * o cômodo levanta a névoa inteiro, sem precisar de célula explorada.
   */
  const memoryMode = remembered !== undefined
  const exploredPoint = (point: RegionPoint): boolean => (memoryMode ? inKnownComodo(point) : isPointExploredOpen(point))
  const exploredShape = (points: readonly RegionPoint[]): boolean =>
    memoryMode ? outsideZones(points).some(inKnownComodo) : exploredShapeOpen(outsideZones(points))
  /** Com memória: ponto no cômodo que ele vê AGORA (`inComodoSeenNow`) conta como visto agora. */
  const comodoSeenPoint = (point: RegionPoint): boolean => memoryMode && inComodoSeenNow(point)
  const comodoSeenShape = (points: readonly RegionPoint[]): boolean => memoryMode && outsideZones(points).some(inComodoSeenNow)

  const markerCenter = (m: MapMarker): RegionPoint => ({ x: m.cx, y: m.cy })
  const markers = recallItems(map.markers, remembered?.markers, {
    allowed: () => true,
    shown: (m) => jogadorVeItem('marcador', m),
    placeOk: (m) => !inHiddenPlace(markerCenter(m)) && !inConcealZone(markerCenter(m)),
    seenNow: (m) => isVisible(markerCenter(m)) || comodoSeenPoint(markerCenter(m)),
    unseenOk: (m) => exploredPoint(markerCenter(m)),
  })

  const lines = recallItems(map.lines, remembered?.lines, {
    allowed: () => true,
    shown: (l) => jogadorVeItem('linha', l),
    placeOk: (l) => !l.points.some(inHiddenPlace) && !anyInConcealZone(l.points),
    seenNow: (l) => isShapeVisible(l.points) || comodoSeenShape(l.points),
    unseenOk: (l) => exploredShape(l.points),
  })

  // O meio da escada desenhada: na curva, o meio do arco, não o da corda.
  const stairMid = (s: Stair): RegionPoint | null => stairMidpoint(s)
  const stairs = recallItems(map.stairs, remembered?.stairs, {
    allowed: (s) => !s.hidden && !s.secret,
    shown: (s) => jogadorVeItem('escada', s),
    placeOk: (s) => {
      const mid = stairMid(s)
      return mid !== null && !inConcealZone(mid) && !stairSamples(s).some(inHiddenPlace)
    },
    seenNow: (s) => {
      const mid = stairMid(s)
      return mid !== null && (isVisible(mid) || comodoSeenPoint(mid))
    },
    unseenOk: (s) => {
      const mid = stairMid(s)
      return mid !== null && exploredPoint(mid)
    },
  })

  /**
   * Desenho que o jogador não recebe por causa da SALA. Cômodo não visto:
   * qualquer amostra lá dentro tira o desenho (nada cobre o formato dele).
   * Teto fechado: só o desenho que mora DENTRO do prédio (a maioria das
   * amostras sob o teto, a mobília). O chão grande que passa por baixo (um
   * cais, uma praça) continua do jogador, com o telhado por cima — a mesma
   * régua da Área que contém o prédio (`swallowedByClosedRoof`). Uma ponta do
   * cais sob a casa apagava o cais inteiro e a textura dele (12/11/2026).
   *
   * SALA SECRETA FECHADA, a mesma régua da maioria (caça de 12/11/2026, N5;
   * decisão 21 do mestre): o desenho que MORA nela (o tapete, o piso dela)
   * continua sumido; o que só passa por ela (a estrada, o gramado de 458
   * pontos do Reino de Goa) sai INTEIRO, também no trecho de dentro, e nunca
   * cortado na borda — o corte desenharia a sala. O trecho de dentro é a
   * continuação do que ele já vê fora: a vista atravessa a sala e mostra o fundo.
   */
  const drawingInHiddenPlace = (samples: readonly RegionPoint[]): boolean =>
    samples.some(inUnseenComodo) || mostly(samples, inSecretRoom) || mostly(samples, roofHides)

  /**
   * A VISÃO ENTRA NA FORMA FECHADA `points`: vértice ou meio de aresta de algum
   * anel de visão ESTRITAMENTE dentro dela, fora de zona oculta e de lugar
   * escondido (`ringReachesInto`). É a régua da Sala vista pela fresta
   * (`ringEntersRegion`), que agora vale também para o desenho com área e para
   * a área de paredes da textura (`knownFromInside`).
   */
  const ringEntersShape = (points: readonly RegionPoint[]): boolean => {
    const box = boxOf(points)
    if (box === null) return false
    const shape: BoxedRoom = { id: '', points: [...points], ...box }
    return rings.some(
      (b) =>
        b.maxX >= box.minX &&
        b.minX <= box.maxX &&
        b.maxY >= box.minY &&
        b.minY <= box.maxY &&
        // TERRENO ALTO: de cima, o ponto que o chão de quem olha cobre não diz que a visão entrou na forma.
        ringReachesInto(b.ring, shape, (p) => !hiddenByZone(p) && !inHiddenPlace(p) && (cobertoDeCima === null || !cobertoDeCima(p))),
    )
  }
  /** Algum vértice da forma dentro (ou em cima da borda) de sala secreta fechada ou de zona oculta. */
  const touchesSecretOrZone = (points: readonly RegionPoint[]): boolean =>
    points.some(
      (p) =>
        inZoneRing(p) ||
        secretRoomRings.some(
          (b) =>
            p.x >= b.minX - NESTING_TOLERANCE &&
            p.x <= b.maxX + NESTING_TOLERANCE &&
            p.y >= b.minY - NESTING_TOLERANCE &&
            p.y <= b.maxY + NESTING_TOLERANCE &&
            pointInPolygonInclusive(p, b.ring),
        ),
    )
  /**
   * FORMA FECHADA CONHECIDA POR DENTRO (modo teste do mestre, 12/11/2026: a
   * ficha em cima do cais não recebia o cais). As amostras de uma forma grande
   * ficam junto do contorno, e a visão curta no meio dela não pega nenhuma.
   * Conta a visão que entra nela agora e, com `comExplorado`, a célula
   * explorada dentro dela (`exploredCellInside`). Nunca perto de sala secreta
   * ou zona oculta (`touchesSecretOrZone`): o contorno que segue as paredes
   * delas levaria a silhueta do que escondem; lá vale só a regra das amostras.
   */
  const knownFromInside = (points: readonly RegionPoint[], comExplorado: boolean): boolean => {
    if (points.length < 3 || touchesSecretOrZone(points)) return false
    if (ringEntersShape(points)) return true
    return comExplorado && explored !== undefined && exploredCellInside(explored, points, (p) => !hiddenByZone(p) && !inHiddenPlace(p))
  }
  /** O contorno do desenho PINTADO com área (polígono, retângulo, círculo, elipse); traço, texto e forma vazada não têm. */
  const filledDrawingArea = (d: Drawing): readonly RegionPoint[] | null =>
    (d.kind === 'polygon' || d.kind === 'rect' || d.kind === 'circle' || d.kind === 'ellipse') && d.filled ? drawingOutline(d).points : null
  const drawingKnownFromInside = (d: Drawing, comExplorado: boolean): boolean => {
    const area = filledDrawingArea(d)
    return area !== null && knownFromInside(area, comExplorado)
  }

  const drawings = recallItems(map.drawings, remembered?.drawings, {
    allowed: (d) => !d.secret,
    shown: (d) => jogadorVeItem('desenho', d),
    placeOk: (d) => {
      const samples = drawingSamplePoints(d)
      if (drawingInHiddenPlace(samples)) return false
      // Traço com uma ponta na zona desenharia o que ela esconde.
      if (isStrokeDrawing(d) && anyInConcealZone(samples)) return false
      return outsideZones(samples).length > 0
    },
    seenNow: (d) => isShapeVisible(drawingSamplePoints(d)) || comodoSeenShape(drawingSamplePoints(d)) || drawingKnownFromInside(d, false),
    unseenOk: (d) => exploredShape(drawingSamplePoints(d)),
  })

  // Teto fechado: o "conhecido" é medido NO CONTORNO, nunca no interior —
  // que está bloqueado justamente por causa do teto. Ver `contourSamples`.
  const regionSamples = (r: Region): RegionPoint[] =>
    closedRoofIds.has(r.id) ? contourSamples(r.points) : interiorSamples(r.points, r.points)
  /**
   * SALA VISTA PELA FRESTA: o cone que entra pela porta numa sala larga e
   * baixa não alcança o centróide nem os cantos puxados (`regionSamples`), e a
   * Sala não saía — o jogador via o chão cru dentro do cone, sem cor, sem nome
   * e sem memória dela. Mesma régua do cômodo (`ringReachesInto`): vértice ou
   * meio de aresta do anel ESTRITAMENTE dentro; em cima da parede não conta,
   * senão a sala do outro lado vazaria. Teto fechado segue só o contorno.
   */
  const ringEntersRegion = (r: Region): boolean => !closedRoofIds.has(r.id) && ringEntersShape(r.points)
  const regions = recallItems(map.regions, remembered?.regions, {
    // DENTRO DA SALA SECRETA: a secreta aberta para ESTE jogador (ficha dentro,
    // ou já descoberta por ele) é Sala comum para ele (`isClosedSecret`).
    allowed: (r) => !r.hidden && !isClosedSecret(r) && !hiddenByAncestorIds.has(r.id),
    shown: (r) => jogadorVeItem('regiao', r),
    // Sala de teto que a geometria não sabe julgar não vira silhueta: some.
    // Cômodo órfão dentro do prédio, Área sem `parentId`, prédio de teto
    // dentro de outro prédio de teto: tudo isso é interior. Ver `swallowedByClosedRoof`.
    placeOk: (r) =>
      !underRoofIds.has(r.id) && !brokenRoofIds.has(r.id) && !swallowedByClosedRoof(r) && outsideZones(regionSamples(r)).length > 0,
    seenNow: (r) => isShapeVisible(regionSamples(r)) || comodoSeenShape(regionSamples(r)) || ringEntersRegion(r),
    unseenOk: (r) => exploredShape(regionSamples(r)),
  })
  /** Versão ATUAL de cada região: o nome que o mestre esconde agora não volta pela memória. */
  const currentRegions = new Map(map.regions.map((r) => [r.id, r]))

  const visibleDoorIds: string[] = []
  const walls = recallItems(map.walls, remembered?.walls, {
    allowed: (w) => !w.hidden,
    shown: (w) => jogadorVeItem('parede', w),
    placeOk: (w) => {
      if (w.regionId !== undefined && secretRoomIds.has(w.regionId)) return false
      // A solta dentro da sala secreta fechada também: a autoridade olha através da sala (F09), e ela é de dentro.
      if (insideClosedSecretRoom(w)) return false
      if (interiorRoofOf(w) !== undefined) return false
      // Porta com o meio escondido não sai nem pelas amostras dos lados.
      if (w.door !== null) return !inConcealZone(wallMidpoint(w))
      // Parede que encosta na zona: o trecho escondido sai cortado no pacote (`wallForPlayer`), não a parede inteira.
      return true
    },
    seenNow: (w) => {
      // Parede com textura: também a meia espessura + 1 px (`wallSeenSamples`).
      if (w.door !== null ? doorSamples(w, DOOR_VISION_PROBE).some(isVisible) : wallSeenSamples(w, map.grid).some(isVisible)) return true
      // Cômodo visto agora: as mesmas amostras de `inKnownComodoWall`, fora da sala escondida.
      if (!memoryMode || inHiddenPlace(wallMidpoint(w))) return false
      const probe = (explored?.cell ?? map.grid) * DOOR_EXPLORED_PROBE_CELLS
      const samples = w.door !== null ? doorSamples(w, probe) : wallSideSamples(w, map.grid, probe)
      return samples.some((p) => !inHiddenPlace(p) && comodoSeenPoint(p))
    },
    // Parede ou porta que o jogador nunca viu NÃO sai. A névoa cobria a planta
    // na tela, mas a rede entregava o nível inteiro (12.724 de 15.073 paredes
    // na a09) para quem abrisse o DevTools. Com memória da planta, só sai o
    // visto agora ou lembrado (`recallItems`); sem ela, a regra antiga: o
    // explorado mostra o presente. Sem explorado, só a visão atual conta.
    unseenOk: (w) => {
      if (memoryMode || explored === undefined) return false
      const probe = explored.cell * DOOR_EXPLORED_PROBE_CELLS
      if (w.door !== null) return doorSamples(w, probe).some(isPointExploredOpen)
      return [...wallSeenSamples(w, map.grid), ...wallSideSamples(w, map.grid, probe)].some(isPointExploredOpen)
    },
  })
  /**
   * PAREDES SÓ AS VISTAS no pacote. `walls` decide pelos ids do mapa do
   * mestre; o pacote sai de `knownWalls`, onde a porta secreta já virou
   * parede, a emenda levou o id da vizinha e o disfarce da sala secreta
   * partiu a parede em `<id>-<i>` (cada pedaço responde pela parede de origem).
   */
  const recalledWalls = new Map(walls.items.map((entry) => [entry.item.id, entry]))
  const mapWallsById = new Map(map.walls.map((w) => [w.id, w]))
  /** Amostras dos lados da parede (porta: as do vão), a `distance` px: as mesmas de `walls`. */
  const wallProbeSamples = (w: Wall, distance: number): RegionPoint[] =>
    w.door !== null ? doorSamples(w, distance) : wallSideSamples(w, map.grid, distance)
  /** Parede de cômodo lembrado: sai como a porta dele (`doorWallForPlayer`), nunca pela sala escondida. */
  const inKnownComodoWall = (w: Wall): boolean => {
    if (inHiddenPlace(wallMidpoint(w))) return false
    const probe = (explored?.cell ?? map.grid) * DOOR_EXPLORED_PROBE_CELLS
    return wallProbeSamples(w, probe).some((p) => !inHiddenPlace(p) && inKnownComodo(p))
  }
  /** As amostras de "à vista" da parede: porta, as do vão a `DOOR_VISION_PROBE`; parede, `wallSeenSamples` (com textura, também a meia espessura). */
  const wallSeenProbe = (w: Wall): RegionPoint[] => (w.door !== null ? doorSamples(w, DOOR_VISION_PROBE) : wallSeenSamples(w, map.grid))
  /** Parede vista agora ou com o lado explorado (a regra de antes da memória da planta). */
  const wallSeenOrExplored = (w: Wall): boolean => {
    if (wallSeenProbe(w).some(isVisible)) return true
    if (explored === undefined) return false
    return [...wallSeenProbe(w), ...wallProbeSamples(w, explored.cell * DOOR_EXPLORED_PROBE_CELLS)].some(isPointExploredOpen)
  }
  /**
   * A versão de `w` (de `knownWalls`) que o jogador recebe; `null` = ele nunca
   * a viu. Parede como o mestre a desenhou responde por `walls` (a lembrada
   * troca a de agora). A que mudou no caminho — porta secreta virada parede,
   * emenda, pedaço do disfarce — não tem id no mapa que responda por ela:
   * sai se está à vista ou com o lado explorado, sempre a versão de agora (a
   * lembrada de uma porta secreta sairia como porta).
   */
  const recalledWall = (w: Wall): Wall | null => {
    if (mapWallsById.get(w.id) !== w) return wallSeenOrExplored(w) || inKnownComodoWall(w) ? w : null
    const entry = recalledWalls.get(w.id)
    if (entry === undefined) return inKnownComodoWall(w) ? w : null
    return entry.source === 'lembrado' ? entry.item : w
  }
  /** A parede que o mestre apagou e o jogador ainda lembra (não viu o lugar vazio): sai como ele a viu. */
  const forgottenWallsStillRemembered = (): Wall[] =>
    walls.items.flatMap(({ item: w, source }) => {
      if (source !== 'lembrado' || mapWallsById.has(w.id)) return []
      if (w.door === null) return wallForPlayer(w)
      if (inConcealZone(wallMidpoint(w))) return []
      return [{ ...w, door: doorForPlayer(withoutLock(seenDoors?.get(w.id) ?? unseenDoor(w.door))) }]
    })

  // MEMÓRIA POR FICHA: a porta entra na lista da ficha cujo anel a vê (o
  // pincel do mestre não conta — ele mostra, não vira memória). Por ficha,
  // e não por anel: com escuro uma ficha tem vários (`authorityByToken`).
  const eyeRings = authorityByToken.map((tokenRings) => boxRings(tokenRings))
  const eyeDoorIds: string[][] = ownTokens.map(() => [])
  /**
   * Porta dentro da visão sai com o estado real; explorada fora dela, com o
   * lembrado; senão não sai. O CADEADO nunca sai: a porta trancada chega como
   * porta fechada comum, e o jogador só descobre que está trancada tentando
   * abrir (a recusa `locked` do host). A lembrança (`seenDoors`) é gravada a
   * partir deste recorte, então também nasce sem cadeado.
   */
  const doorWallForPlayer = (w: Wall, door: DoorState): Wall[] => {
    // Porta com o meio escondido não sai nem pelas amostras dos lados.
    if (inConcealZone(wallMidpoint(w))) return []
    const samples = doorSamples(w, DOOR_VISION_PROBE)
    if (samples.some(isVisible)) {
      visibleDoorIds.push(w.id)
      eyeRings.forEach((boxed, i) => {
        if (samples.some((p) => !hiddenByZone(p) && inAnyRing(boxed, p))) eyeDoorIds[i].push(w.id)
      })
      return [{ ...w, door: doorForPlayer(withoutLock(door)) }]
    }
    // Porta de cômodo lembrado sai mesmo sem célula explorada ao lado (o
    // cômodo acabou de ser visto): com o estado LEMBRADO, nunca o atual.
    // A lembrança do cômodo não vence sala secreta nem teto fechado lá dentro
    // (`inHiddenPlace`): porta solta, sem `regionId`, com o meio na sala
    // escondida é dela — a amostra do lado que cai no cômodo não a leva junto.
    const probe = (explored?.cell ?? map.grid) * DOOR_EXPLORED_PROBE_CELLS
    const comodoCounts = !inHiddenPlace(wallMidpoint(w))
    const known = (p: RegionPoint): boolean => isPointExploredOpen(p) || (comodoCounts && !inHiddenPlace(p) && inKnownComodo(p))
    if (!doorSamples(w, probe).some(known)) return []
    const rememberedDoor = seenDoors?.get(w.id)
    // A lembrada já é a porta que o jogador recebeu (`hostSession` guarda a do recorte), mas o chamador
    // pode guardar outra coisa: passa pelo mesmo corte.
    return [{ ...w, door: doorForPlayer(rememberedDoor === undefined ? unseenDoor(door) : withoutLock(rememberedDoor)) }]
  }

  /**
   * Peça de chão na visão atual. As amostras de `floorPieceSamples` sozinhas
   * perdem peça grande vista só pela beirada; o token dentro dela ou um
   * vértice do anel de visão FUNDO dentro dela (não em cima da borda, que é a
   * parede que a separa da vizinha) também contam.
   */
  const floorSeenNow = (f: FloorPiece): boolean => {
    const b = pieceBounds(f)
    const near = rings.filter((r) => b.maxX >= r.minX && b.minX <= r.maxX && b.maxY >= r.minY && b.minY <= r.maxY)
    if (near.length === 0) return false
    if (floorPieceSamples(f).some(isVisible)) return true
    if (!olhoDeCima && ownTokens.some((t) => !inConcealZone({ x: t.x, y: t.y }) && pieceDistance(f, t.x, t.y) <= 0)) return true
    return near.some((r) =>
      r.ring.some(
        (v) => v.x >= b.minX && v.x <= b.maxX && v.y >= b.minY && v.y <= b.maxY && !inConcealZone(v) && pieceDistance(f, v.x, v.y) < -FLOOR_SEEN_DEPTH,
      ),
    )
  }
  const regrasDoChao: RecallRules<FloorPiece> = {
    allowed: (f) => !f.hidden,
    shown: (f) => jogadorVeItem('peca', f),
    placeOk: (f) => !hiddenFloorIds.has(f.id),
    seenNow: floorSeenNow,
    unseenOk: (f) => !memoryMode || !floorPieceSamples(f).some(isPointExploredOpen),
  }
  const floor = recallItems(map.floor, remembered?.floor, regrasDoChao)

  // A memória dos pinos (`pins`) é lida mais abaixo, depois dos objetos do
  // recorte (`propsDoRecorte`): o selo de desafio posto num objeto depende deles.
  const pinPoint = (p: Pin): RegionPoint => ({ x: p.x, y: p.y })

  /** Ponto no cone de quem espia e fora do que a zona esconde. */
  const seenByPeek = (point: RegionPoint): boolean => inPeekCone(point) && !hiddenByZone(point)
  /**
   * Parede de dentro do prédio espiado, no pacote. Só o trecho que o cone VÊ:
   * a amostra na própria reta cai na borda do anel (o raio para nela), então a
   * pergunta é feita também a `DOOR_VISION_PROBE` px de cada lado. Porta de
   * dentro vista sai inteira, aberta ou fechada como está — ela é pequena, e
   * cortá-la mudaria o id que o toque usa —, mas sem cadeado nem chave: olhar
   * não conta que está trancada, igual à porta vista de fora. Parede que
   * nenhum raio de quem espia acerta nem é amostrada (`peekTouchesWall`): prédio grande tem muita parede longe
   * do cone.
   */
  const peekedWallForPlayer = (w: Wall): Wall[] => {
    if (!isPeekInterior(w)) return []
    if (w.door !== null) {
      if (inConcealZone(wallMidpoint(w)) || !doorSamples(w, DOOR_VISION_PROBE).some((p) => seenByPeek(p) && isVisible(p))) return []
      visibleDoorIds.push(w.id)
      return [{ ...w, door: withoutLock(w.door) }]
    }
    if (!peekTouchesWall(w)) return []
    const len = Math.hypot(w.x2 - w.x1, w.y2 - w.y1)
    if (len === 0) return []
    const nx = (-(w.y2 - w.y1) / len) * DOOR_VISION_PROBE
    const ny = ((w.x2 - w.x1) / len) * DOOR_VISION_PROBE
    const runs = wallRunsWhere(
      w,
      (p) => !inConcealZone(p) && (seenByPeek(p) || seenByPeek({ x: p.x + nx, y: p.y + ny }) || seenByPeek({ x: p.x - nx, y: p.y - ny })),
    )
    // Vista de ponta a ponta: sai a própria parede, com o id de sempre.
    const whole = runs.length === 1 && runs[0].x1 === w.x1 && runs[0].y1 === w.y1 && runs[0].x2 === w.x2 && runs[0].y2 === w.y2
    return whole ? [w] : runs
  }
  /**
   * Algum raio de quem espia termina nesta parede, ou (parede que não segura a
   * luz) alguma amostra dela está no cone. Todo trecho visto de uma parede que
   * segura a luz tem vértice do anel em cima: é onde o raio para.
   */
  const peekTouchesWall = (w: Wall): boolean => {
    if (!w.blocksLight) return wallLineSamples(w).some(seenByPeek)
    return peekVision.some((ring) => ring.some((v) => distanceToWall(v, w) <= PEEK_WALL_HIT))
  }

  /** Preenchida no recorte das regiões abaixo: só entra Sala que saiu no pacote. */
  const occupiedRooms: string[] = []

  /**
   * Células do cone pelo vão: centro no olhar da ficha junto ao vão, fora de
   * zona que esconde e de sala secreta. É o recorte do chão do prédio que sai e
   * o buraco que a tela do jogador abre no telhado (`glimpses`).
   */
  const glimpseCells = cellsWhere(
    glimpses.map((g) => g.box),
    (p) => inGlimpse(p) && !hiddenByZone(p) && !inSecretRoom(p),
  )

  /**
   * Células (da grade do pincel) do chão do prédio espiado que o cone mostra:
   * o CENTRO dentro do prédio, fora de qualquer teto que ainda esconde, de sala
   * secreta e de zona oculta, e à vista. Varre só a caixa do prédio cortada
   * pela caixa do cone, e só com espiada.
   */
  function peekFloorCells(): string[] {
    if (peekRings.length === 0) return []
    const keys = new Set<string>()
    for (const roof of closedRoofs) {
      if (!peekedRoofIds.has(roof.id)) continue
      for (const ring of peekRings) {
        const minX = Math.max(roof.minX, ring.minX)
        const maxX = Math.min(roof.maxX, ring.maxX)
        const minY = Math.max(roof.minY, ring.minY)
        const maxY = Math.min(roof.maxY, ring.maxY)
        if (minX > maxX || minY > maxY) continue
        for (let row = Math.floor(minY / REVEAL_BRUSH_CELL); row <= Math.floor(maxY / REVEAL_BRUSH_CELL); row += 1) {
          for (let col = Math.floor(minX / REVEAL_BRUSH_CELL); col <= Math.floor(maxX / REVEAL_BRUSH_CELL); col += 1) {
            const center = { x: (col + 0.5) * REVEAL_BRUSH_CELL, y: (row + 0.5) * REVEAL_BRUSH_CELL }
            if (inRoof(roof, center) && !roofHides(center) && !inSecretRoom(center) && isVisible(center)) keys.add(cellKeyAt(center))
          }
        }
      }
    }
    return [...keys]
  }
  const peekCells = peekFloorCells()

  /**
   * Chão que o jogador recebe. Peça escondida (`hiddenFloorIds`) continua sem
   * sair, mas o pedaço dela sob o corredor pintado sai recortado nas células
   * pintadas (`floorInCells`): sem isso o corredor revelado aparecia como uma
   * faixa do fundo, sem o chão que o mestre vê ali. A ordem das peças se
   * mantém, então 'subtract' continua abrindo buraco no que vem antes. O chão
   * do prédio espiado sai do mesmo jeito, nas células que o cone mostra.
   */
  // O cone pelo vão e a espiada devolvem o chão do prédio do mesmo jeito: só nas células deles.
  const floorCells = peekCells.length === 0 && glimpseCells.length === 0 ? shownCells : [...new Set([...shownCells, ...peekCells, ...glimpseCells])]
  /**
   * TERRENO onde ele não conhece nada (F-N02 e F-N14 da 0.5.62): o chão do
   * lugar ainda não visto vai (a forma, como o Liso de lá), mas o MATERIAL é a
   * textura dele e segue a regra das Texturas, que não saem do lugar que ele
   * não conhece (`texturasDoJogador`). A peça vai Lisa até ele conhecer algum
   * pedaço dela: vista agora, explorada ou num cômodo lembrado. Sem isso a
   * praça do cômodo nunca visto viajava com o material, e trocar só ele mudava
   * as beiradas do terreno visível (a escala da máscara e a ordem dos
   * materiais saem do terreno inteiro, `lib/terrenoDoChao.ts`).
   */
  // Antes de `isPointKnown` (que varre zonas, salas secretas e cômodos), o que ele exige: explorado, num anel de
  // visão, no pincel de revelar ou num cômodo conhecido. O resultado é o mesmo; a estrada que ele nunca viu não
  // paga a varredura inteira em cada amostra (no Goa, ~8 ms a mais por recorte sem isto).
  const talvezConheca = (p: RegionPoint): boolean =>
    (explored !== undefined && isPointExplored(explored, p)) || inAnyRing(rings, p) || inBrushReveal(p) || knownComodos.some((room) => inRoomStrictly(room, p))
  const conheceOTerreno = (p: RegionPoint): boolean => talvezConheca(p) && isPointKnown(p) && !inHiddenPlace(p) && !inConcealZone(p)
  // "Vista agora" é a resposta de `floorSeenNow` que `recallItems` já deu (`floor`): não refaz a conta.
  const chaoVistoAgora = new Set(floor.items.filter((i) => i.source === 'agora').map((i) => i.item.id))
  const terrenoConhecido = (f: FloorPiece): boolean => chaoVistoAgora.has(f.id) || amostrasDoTerreno(f, map.grid).some(conheceOTerreno)
  // MEMÓRIA SEM SPOILER: com memória, o chão sai na versão lembrada (`floor`); o recortado pelo pincel é o de agora.
  // CAMADAS: chão de camada escondida dos jogadores não sai (antes saía e só a tela dele escondia).
  const floorForPlayer = (f: FloorPiece): FloorPiece[] => {
    if (f.hidden) return []
    if (!hiddenFloorIds.has(f.id)) return [temMaterial(f) && !terrenoConhecido(f) ? semMaterial(floorPieceForPlayer(f)) : floorPieceForPlayer(f)]
    const clipped = floorCells.length > 0 ? floorInCells(f, floorCells) : null
    return clipped === null ? [] : [clipped]
  }
  const playerFloor = naCamadaDoJogador('peca', recalledList(map.floor, floor, memoryMode, (f) => hiddenFloorIds.has(f.id))).flatMap(floorForPlayer)
  /**
   * O CHÃO DO CÉU das nuvens (`ceuDasNuvensDoRecorte`), só a caixa, nunca o
   * chão. Mapa antigo: o de ANTES do corte por camada (`shown` de sempre, sem
   * olhar camada) — com Salas escondida o chão não sai, mas o céu segue a caixa
   * do chão conhecido, como em b934f2a1 (sem chão nenhum ele viraria o
   * retângulo do mapa inteiro). Mapa v2 com Chão escondido dos jogadores: céu
   * nenhum, que a caixa diria até onde vai o chão escondido. `null` = sem céu.
   */
  const chaoDoCeu: FloorPiece[] | null =
    map.versaoDasCamadas === 2
      ? camadas.jogadorVe('chao')
        ? playerFloor
        : null
      : nadaOcultoDoJogador
        ? playerFloor
        : recalledList(map.floor, recallItems(map.floor, remembered?.floor, { ...regrasDoChao, shown: () => true }), memoryMode, (f) => hiddenFloorIds.has(f.id)).flatMap(floorForPlayer)

  /**
   * Parede sem porta com algum trecho DENTRO da zona (`touchesZone`, amostrada
   * ao longo dela): sai recortada nos trechos que a zona NÃO esconde — fora
   * dela, ou no pedaço pintado (`wallRunsWhere` com `!hiddenByZone`). Mesma
   * regra de `zoneCutWall`: inteira fora da zona, só no pintado dentro dela.
   * Recortar só no pintado (`inBrushReveal`, que exige `inZoneRing`) apagava
   * também o trecho de FORA da zona: a parede lisa que só atravessa a zona
   * sumia inteira para o jogador, mas seguia na visão como parede invisível.
   * Amostra pintada não vale como "sem trecho escondido" para sair inteira:
   * o recorte é amostra a amostra, então o trecho escondido nunca vai junto.
   */
  const wallForPlayer = (w: Wall): Wall[] => {
    if (!touchesZone(w)) return [w]
    return wallRunsWhere(w, (p) => !hiddenByZone(p))
  }

  /**
   * Região que o jogador nunca recebe, ANTES de perguntar se ele a conhece: é
   * o mestre (ou o teto) que esconde, não a névoa.
   * - secreta, oculta no editor, ou sub-sala de uma secreta/oculta;
   * - interior de prédio de teto fechado (`underRoofIds`, `swallowedByClosedRoof`:
   *   cômodo órfão, Área sem `parentId`, prédio dentro de prédio);
   * - sala de teto que a geometria não sabe julgar (`brokenRoofIds`): não vira silhueta, some.
   */
  const regionHiddenByMaster = (r: Region): boolean =>
    r.hidden === true ||
    isClosedSecret(r) ||
    hiddenByAncestorIds.has(r.id) ||
    underRoofIds.has(r.id) ||
    brokenRoofIds.has(r.id) ||
    swallowedByClosedRoof(r)

  // ZONA DE PERIGO: o objeto do mestre (ids de zona e de sala, perigo onde o
  // jogador não está) NUNCA vai no mapa do recorte. O que ele pode ver sai
  // separado, em `hazards`, montado mais abaixo.
  // GATILHO DE ÁREA: mesma regra — o objeto do mestre fica aqui; o que foi
  // revelado sai separado, em `gatilhos`.
  // TEXTO DE CHEGADA: fica aqui também. No snapshot, quem já está na cena o
  // receberia de novo a cada broadcast (e a tela da mesa o mostraria a todos);
  // ele viaja só no `scene.changed` de quem chega (`net/hostSession.ts`).
  // MAPA POR ANDARES: o nome do prédio é do mestre; o rótulo do andar viaja à
  // parte (`snapshot.andares`), só quando o host decide que ele vale.
  // DIA/TARDE/NOITE: as marcas de período da cena (externa, período fixo, a
  // tinta e a visão de cada período) são do mestre; o jogador recebe só o
  // período da cena dele e a tinta desse período, à parte (`snapshot.luz`,
  // `luzParaJogador` em `lib/periodo.ts`).
  // NÍVEL DE ALERTA da cena: é do mestre, e sai junto — "caçada" no pacote
  // contaria ao jogador o que a cena já sabe dele.
  // ESTEIRA: regra do mestre (sala, direção, passo) — nunca sai. O jogador vê só
  // a própria ficha onde a esteira a largou, pelo recorte de fichas de sempre.
  const {
    hazards: _masterHazards,
    gatilhos: _masterTriggers,
    textoChegada: _arrivalText,
    andar: _masterFloor,
    externa: _masterOutdoor,
    periodoFixo: _masterFixedPeriod,
    ambientePorPeriodo: _masterAmbient,
    visaoPorPeriodo: _masterPeriodVision,
    // TEMA DO AMBIENTE: do mestre (a lista dos pisos diria quais pisos a cena tem); a tinta pronta vai em `snapshot.luz`.
    tema: _masterTheme,
    temasDosPisos: _masterFloorThemes,
    alerta: _masterAlert,
    conveyors: _masterConveyors,
    ...mapWithoutHazards
  } = map

  // PISOS: ficha de OUTRO piso. O que anda com ela e ficou neste piso (arquivo
  // antigo, algo levado sozinho) segue o x/y dela lá em cima — a luz presa, o
  // pino preso (`presoA`) e a ficha que ela leva (`levadoPor`): sair aqui
  // desenharia o caminho de quem está no outro piso.
  const destePiso = new Set(map.tokens.map((t) => t.id))
  const outroPisoTokenIds = new Set(map === mapaInteiro ? [] : mapaInteiro.tokens.filter((t) => !destePiso.has(t.id)).map((t) => t.id))
  const levadaPorOutroPiso = (t: Token): boolean => {
    const quemLeva = carrierIdOf(t)
    return quemLeva !== null && outroPisoTokenIds.has(quemLeva)
  }

  /**
   * FICHA VISTA PELA BORDA: a ficha dos outros sai se o centro OU um ponto da
   * borda dela (`tokenRimSamples`) está na visão — o guarda com meio corpo no
   * vão da porta aparece. Pela borda, o LUGAR do centro manda: centro em sala
   * secreta, sob teto fechado ou em zona oculta não sai, mesmo com a borda de
   * fora à vista (a borda contaria que há alguém lá dentro). O ponto da borda
   * também só vale fora desses lugares.
   */
  /**
   * FUMAÇA E VAPOR ESCONDEM QUEM ESTÁ DENTRO. Ficha com o centro numa sala
   * tomada por perigo que tapa a vista (`obscuringRoomRings`) só é vista por
   * um OLHO que está dentro dessa mesma sala e a alcança com o raio curto
   * dele. A união dos anéis (`isVisible`) não serve aqui: o raio longo de quem
   * olha de fora não pode emprestar vista a quem está lá dentro. Borda e
   * pincel do mestre também não furam o véu. O polígono do perigo continua
   * saindo pela regra da sala: o jogador vê a mancha, não quem está nela.
   */
  // Sala tomada que o MESTRE esconde deste jogador (ver ZONA DE PERIGO, mais abaixo):
  // camada escondida, sala escondida, teto fechado ou zona oculta ativa encostada.
  const layerRegionIds = new Set(regioesNaCamada.map((r) => r.id))
  const touchesConcealZone = (points: RegionPoint[]): boolean =>
    zones.length > 0 &&
    (interiorSamples(points, points).some(inConcealZone) || concealed.some((zone) => zone.some((p) => pointInRing(p, points))))
  const hazardHiddenByMaster = (room: Region): boolean =>
    !layerRegionIds.has(room.id) || regionHiddenByMaster(room) || closedRoofIds.has(room.id) || touchesConcealZone(room.points)
  // A fumaça escondida não vela ninguém: o colega sumir da tela contaria que há algo naquela sala.
  const veils = obscuringRoomRings(map, hazardHiddenByMaster)
  const veilsAt = (p: RegionPoint): RegionPoint[][] => (veils.length === 0 ? [] : veils.filter((ring) => pointInRing(p, ring)))
  const seenInsideVeil = (t: Token, veilsOfToken: readonly RegionPoint[][]): boolean => {
    const center = { x: t.x, y: t.y }
    if (inRoomHiddenFromPlayer(center) || hiddenByZone(center)) return false
    const samples = [center, ...tokenRimSamples(t, map.grid).filter((p) => !inRoomHiddenFromPlayer(p) && !hiddenByZone(p))]
    // Anéis POR FICHA (`authorityByToken`): com escuro uma ficha tem vários, então `authorityVision[i]` não é o dela.
    // TERRENO ALTO: o olho de cima não está dentro da fumaça de baixo.
    return !olhoDeCima && ownTokens.some((eye, i) => {
      const tokenRings = authorityByToken[i]
      if (tokenRings === undefined || !veilsOfToken.some((veil) => pointInRing({ x: eye.x, y: eye.y }, veil))) return false
      return samples.some((p) => tokenRings.some((ring) => pointInRing(p, ring)))
    })
  }
  const isTokenSeen = (t: Token): boolean => {
    const center = { x: t.x, y: t.y }
    // `roofHides`, e não só `inClosedRoof`: quem espia pela porta aberta vê quem está no cone.
    if (roofHides(center)) return false
    const veilsOfToken = veilsAt(center)
    if (veilsOfToken.length > 0) return seenInsideVeil(t, veilsOfToken)
    if (isVisible(center)) return true
    if (inRoomHiddenFromPlayer(center) || hiddenByZone(center)) return false
    return tokenRimSamples(t, map.grid).some((p) => !inRoomHiddenFromPlayer(p) && isVisible(p))
  }
  // Token do próprio jogador sai sempre, mesmo secreto ou em zona oculta: é ele quem o move.
  // Ficha secreta revelada a este jogador ("Revelar para…") segue a regra da
  // ficha comum: só com visão, e nunca dentro de teto fechado ou zona.
  // A levada por alguém de outro piso sai nunca, nem pela borda: o x/y dela é o de lá.
  const playerTokens = layerTokens.filter(
    (t) => !t.hidden && (owned.has(t.id) || (!secretFromPlayer(t) && !levadaPorOutroPiso(t) && isTokenSeen(t))),
  )
  /**
   * OLHOS DO GUARDA. A marca (?, !) conta só as fichas de jogador (`watchTargets`,
   * ou as do próprio grupo) que ESTE recorte entrega: colega na névoa, "Oculto
   * para jogadores", em zona oculta ou sob teto fechado não acende marca — a
   * marca contaria que há alguém ali, e é exatamente isso que a névoa e o mestre
   * esconderam. Só a marca sai, e só na ficha do guarda que já está no recorte:
   * quem foi visto, e o cone (`vigia`), ficam no mestre (`tokenForPlayer`).
   * Sem guarda no recorte, nada é calculado.
   */
  // Para o pino PRESO a uma ficha (ver `pins`, abaixo): as fichas da cena e as
  // que este recorte entrega.
  const mapTokenIds = new Set(map.tokens.map((t) => t.id))
  const deliveredTokenIds = new Set(playerTokens.map((t) => t.id))
  // Sem olho cego (o caso de quase toda mesa) nada mais é calculado.
  const olhosCegos = olhoDeCima || cegas.size === 0 ? [] : ownTokens.filter((t) => cegas.has(t.id))
  const ondas =
    olhosCegos.length === 0
      ? []
      : ondasDosOlhosCegos(
          olhosCegos,
          raioNormalDe,
          // Fora da onda: o que o mestre esconde (escondida, oculta, levada por outro piso,
          // sala secreta, zona oculta) e quem já saiu no recorte. Parede e teto não param a onda.
          layerTokens.filter((t) => {
            if (t.hidden || owned.has(t.id) || deliveredTokenIds.has(t.id)) return false
            if (secretFromPlayer(t) || levadaPorOutroPiso(t)) return false
            const centro = { x: t.x, y: t.y }
            return !inSecretRoom(centro) && !hiddenByZone(centro)
          }),
        )
  const watchable = watchTargets ?? owned
  const seenTargets = new Set(playerTokens.filter((t) => watchable.has(t.id)).map((t) => t.id))
  const alerts =
    seenTargets.size > 0 && playerTokens.some((t) => tokenWatchOf(t) !== null)
      ? guardAlerts(map, seenTargets, ownTokens.length > 0 ? guardSegments() : undefined)
      : new Map<string, WatchAlert>()

  // `tokens` (abaixo) sai 1 para 1 de `playerTokens`: os ids que saem já são estes.
  const sentTokenIds = new Set(playerTokens.map((t) => t.id))
  // VULTO ("Rostos só de perto: N casas"): ficha alheia além de N casas de
  // todas as fichas do jogador sai sem rosto — nem o nome (de trabalho,
  // público ou do dono), nem foto, nem cor. Depois do filtro de névoa: o vulto
  // só troca o rosto de quem já sai, nunca traz ninguém de volta.
  const faceRange = faceRangeCellsOrNull(map.faceRangeCells)
  const isFaceless = (t: Token): boolean => faceRange !== null && !owned.has(t.id) && !isFaceInReach(t, ownTokens, map, faceRange)
  // Ficha que o MESTRE esconde deste jogador: pela marca (oculta, secreta e não
  // revelada a ele, ou na camada Fichas escondida) ou pelo LUGAR (sala oculta,
  // prédio de teto fechado, zona oculta). A tocha presa nela anda com ela —
  // mesmo afastada (mapa antigo, ou a luz empurrada pelas setas) e do lado de
  // fora, à vista: enviar a luz, mesmo sem o vínculo, entregaria o trajeto do
  // NPC. A névoa (distância, parede comum) não entra: tocha no escuro se vê de longe.
  const layerTokenIds = new Set(layerTokens.map((t) => t.id))
  const inPlaceHiddenByMaster = (t: Token): boolean => inRoomHiddenFromPlayer({ x: t.x, y: t.y }) || hiddenByZone({ x: t.x, y: t.y })
  const masterHiddenTokenIds = new Set(
    map.tokens
      .filter((t) => !sentTokenIds.has(t.id) && (t.hidden || secretFromPlayer(t) || !layerTokenIds.has(t.id) || inPlaceHiddenByMaster(t)))
      .map((t) => t.id),
  )
  // FUMAÇA E VAPOR: a tocha presa em quem está no véu e não saiu também não sai — o halo andando contaria o trajeto.
  const veiledTokenIds = new Set(
    veils.length === 0 ? [] : map.tokens.filter((t) => !sentTokenIds.has(t.id) && veilsAt({ x: t.x, y: t.y }).length > 0).map((t) => t.id),
  )
  const playerStairs = naCamadaDoJogador('escada', recalledList(map.stairs, stairs, memoryMode)).filter((s) => {
    const mid = stairMidpoint(s)
    if (s.hidden || secretFromPlayer(s) || mid === null || stairSamples(s).some(inHiddenPlace)) return false
    return memoryMode || isPointKnown(mid)
  })
  // ESCADA QUE LEVA A OUTRO ANDAR: o pino dela vai SÓ junto com a escada — a
  // mesma regra que decide a escada decide o pino, e nunca a do ponto do pino.
  // Escada secreta, em sala oculta, no escuro ou apagada: o pino não sai.
  const playerStairIds = new Set(playerStairs.map((s) => s.id))
  // Tocha acesa dentro do prédio de teto fechado não sai: o halo dela
  // desenharia o interior na tela do jogador que está lá fora.
  // Tocha presa na ficha: o vínculo só vai se a ficha também vai; senão o
  // id de ficha que a névoa, a zona oculta ou o mestre escondem sairia pela rede.
  // Presa numa ficha que o mestre esconde, a luz nem sai (`masterHiddenTokenIds`);
  // nem presa em ficha de OUTRO piso (`outroPisoTokenIds`) ou no véu da fumaça (`veiledTokenIds`).
  // ESTADO DO MUNDO: luz apagada pelo estado não sai, e a que sai vai por
  // `lightForPlayer` (lista do que vai) — a regra nunca atravessa.
  const lightsInPlay = naCamadaDoJogador('luz', map.lights)
    // `underClosedRoof`, não `inClosedRoof`: tocha no cone pelo vão também fica, o halo desenharia o interior fora do cone.
    .filter((l) => !l.hidden && l.apagada !== true && !underClosedRoof({ x: l.x, y: l.y }))
    .filter(
      (l) =>
        l.attachedTokenId === undefined ||
        (!masterHiddenTokenIds.has(l.attachedTokenId) && !outroPisoTokenIds.has(l.attachedTokenId) && !veiledTokenIds.has(l.attachedTokenId)),
    )
  const sentLight = (l: Light): Light => lightForPlayer(l.attachedTokenId === undefined || sentTokenIds.has(l.attachedTokenId) ? l : withoutAttachment(l))
  const playerLights = lightsInPlay.filter((l) => isVisible({ x: l.x, y: l.y })).map(sentLight)
  // LUZ VISTA DE LONGE: fora da visão, sai só o ponto (`farLightPoint`) — e
  // só no pacote; o vulto (`isShadow`) continua medido pelas luzes da visão.
  const sentLights = lightsInPlay.flatMap((l): Light[] => {
    if (isVisible({ x: l.x, y: l.y })) return [sentLight(l)]
    return isSeenFromAfar(l) ? [farLightPoint(l)] : []
  })
  // VULTO NO ESCURO: só no recorte de UM jogador (a tela da mesa não passa
  // `playerId`). "Outro jogador" = as fichas de jogador (`watchTargets`) que
  // não são deste recorte.
  const otherPlayerTokenIds = new Set(playerId === undefined ? [] : [...(watchTargets ?? [])].filter((id) => !owned.has(id)))
  // O claro de cada luz com as paredes que o jogador conhece, só quando há ficha de outro jogador longe (é raro).
  const litAreas = new Map<string, RegionPoint[]>()
  let lightSegments: Segment[] | null = null
  const litBy = (l: Light, at: RegionPoint): boolean => {
    let area = litAreas.get(l.id)
    if (area === undefined) {
      lightSegments ??= visionSegments(knownWalls === map.walls ? mapaDaVisao : { ...mapaDaVisao, walls: knownWalls })
      area = computeVisibility({ x: l.x, y: l.y }, lightSegments, l.radius)
      litAreas.set(l.id, area)
    }
    return area.length >= 3 && pointInRing(at, area)
  }
  const isShadow = shadowOfOtherPlayer(otherPlayerTokenIds, ownTokens, playerLights, radiusOf, litBy)

  // Nome: o dono lê o real; os outros, o "Nome para os jogadores" (o de trabalho do mestre não sai).
  // MOCHILA: só a da PRÓPRIA ficha sai. O que o colega carrega é dele e do
  // mestre — ver a ficha dele no mapa não conta o que tem no bolso.
  // AJUDANTE CONTRATADO: o `contrato` do mapa do mestre sai de toda ficha; a
  // emprestada leva o acordo só para quem a segura (nunca à tela da mesa).
  // Tudo o mais que a ficha carrega no mapa do mestre (a ROTA DE PATRULHA, a
  // rotina, o vínculo de quem a leva...) fica com ele: `tokenForPlayer`.
  // NPC EMPRESTADO: a marca `emprestada` do mapa do mestre não sai de ficha
  // nenhuma; a ficha de NPC na posse deste jogador, sem acordo, leva a marca só
  // para ele — a tela dele não oferece nome nem foto (o host recusa). A peça
  // do acervo (`npc`) que o host conta como dele (`fichasDoPersonagem`: ligada
  // a personagem Jogador, sem empréstimo) não leva: é a ficha dele.
  // Marca de companheiro DEPOIS do filtro: ficha que não sai não leva o nome do dono a lugar nenhum.
  // Ficha disfarçada pelo mestre (outro nome ou nenhum) também não: a marca diria quem está por trás.
  // Sem `companionOf` (tela da mesa), nenhuma sai marcada — e `companion` do mapa do mestre nunca passa.
  // Vulto também não: a marca poria o nome do dono no rótulo que o vulto tirou.
  // Ficha sem rosto (`isFaceless`) sai montada do zero por `tokenAsVulto`: nada
  // da ficha real passa, só a marca do guarda (?, !) que este recorte decidiu.
  // VEÍCULO: a conta é no mapa INTEIRO (a lista de quem vai a bordo é do
  // mestre). Sai só a marca de cada ficha: nem lugares nem a lista.
  const boardable = new Set(mapaInteiro.tokens.filter((t) => t.veiculo !== undefined && vehicleOf(t) !== null).map((t) => t.id))
  const aboardOf = (tokenId: string): TokenAboard | undefined => {
    if (boardable.size === 0) return undefined
    const carrier = vehicleCarrying(mapaInteiro, tokenId)
    return carrier === null ? undefined : { motorista: driverOf(mapaInteiro, carrier.id) === tokenId }
  }
  const tokens = playerTokens.map((t) => {
    const alert = alerts.get(t.id) ?? null
    if (isFaceless(t)) {
      const vulto = tokenAsVulto(t)
      return alert === null ? vulto : { ...vulto, alerta: alert }
    }
    const own = owned.has(t.id)
    const contrato = loanOf(t.id)
    const shadow = isShadow(t)
    // MAPA DE CONTINENTE: a própria ficha sempre vira pino; a de outro jogador,
    // pela mesma regra da marca de companheiro — vulto e ficha disfarçada saem
    // como ficha comum, porque o pino na cor do dono diria quem está por trás.
    const disfarcada = shadow || tokenPublicNameMode(t.publicName) !== 'same'
    const seen = tokenForPlayer(t, {
      isOwner: own,
      // Emprestada: o jogador lê o nome que a MESA lê. O de trabalho é do mestre.
      readsRealName: own && contrato === undefined,
      alert,
      contract: playerId === undefined ? undefined : contrato,
      // Sem `fichasDoPersonagem` (tela da mesa, recorte de conferência), nenhuma exceção: a regra de antes.
      lentNpc: playerId !== undefined && contrato === undefined && own && t.npc === true && fichasDoPersonagem?.has(t.id) !== true,
      companion: shadow || tokenPublicNameMode(t.publicName) !== 'same' ? undefined : companionOf?.get(t.id),
      aBordo: playerId !== undefined && own ? aboardOf(t.id) : undefined,
      embarcavel: playerId !== undefined && !shadow && boardable.has(t.id),
      pino: own || !disfarcada ? pinoOf?.get(t.id) : undefined,
      // BARRA DE VIDA: a ficha de jogador (para todos) e a que ele controla. Vulto e
      // ficha disfarçada de outro saem sem ela: a barra diria que há um jogador por trás.
      health: own || !disfarcada ? barraVistaPeloJogador(barras?.get(t.id), own) : undefined,
      fotoDaForma: formas?.get(t.id),
      pastilhas: pastilhas?.get(t.id),
    })
    return shadow ? asShadow(seen) : seen
  })

  // PERIGO QUE SE ALASTRA: a lista do mestre também fica (id, salas fora da
  // visão); o jogador recebe a dele, montada abaixo (`perigosParaJogador`).
  // CAMADAS: o modelo (nomes das camadas livres são segredo do mestre), o olho
  // "Jogadores veem", as opacidades e a versão ficam no mestre; o jogador
  // recebe só `hiddenLayers` já resolvido para ele (`ocultasNoRecorte`) e, quando
  // algo difere do padrão, `camadasDoJogador`: id e opacidade das camadas que
  // ele vê, na ordem da lista (`lib/camadas/doJogador.ts`). Mapa antigo: nada.
  const {
    perigos: perigosDoMestre,
    modeloCamadas: _modeloDoMestre,
    ocultasDoJogador: _ocultasDoJogador,
    opacidadeDasCamadas: _opacidadesDoMestre,
    versaoDasCamadas: _versaoDasCamadas,
    camadasDoJogador: _camadasDeOutroRecorte,
    // VISTA DOS MÓVEIS (Meio-Termo): volta mais abaixo, só com móvel no recorte.
    vistaDosMoveis: vistaDoMestre,
    ...mapSemConfronto
  } = mapWithoutHazards
  /**
   * FOGO NO TELHADO (objeto Fogo, decisão do mestre de 27/10/2026): as chamas
   * ficam por cima do telhado, então a casa queimando aparece vista de fora. O
   * fogo sob teto fechado vai quando o jogador vê AGORA o contorno daquele
   * prédio (lembrar não basta: o fogo é de agora), pelas mesmas amostras de
   * fora que decidem o telhado (`contourSamples`). Sala secreta e zona oculta
   * continuam escondendo o fogo como escondem qualquer objeto.
   */
  const fogoNoTelhadoAVista = (p: MapData['props'][number]): boolean => {
    // O muro de fogo (15/11/2026) é fogo também: sob teto fechado, aparece como o Fogo.
    if (p.mobilia !== 'fogo' && p.mobilia !== 'muroDeFogo') return false
    const centro = { x: p.x, y: p.y }
    const telhado = closedRoofs.find((roof) => inRoof(roof, centro))
    if (telhado === undefined) return false
    if (propSamplePoints(p).some((q) => inSecretRoom(q) || hiddenByZone(q))) return false
    return contourSamples(telhado.points).some(isVisible)
  }
  /**
   * OBJETO PRESO NA PAREDE (caça de 12/11/2026, N4; decisão 20 do mestre): a
   * tocha e a armadura do nicho têm o centro EM CIMA da linha da parede, e o
   * lado em que o centro caía era sorte. O objeto preso (a régua da tela do
   * jogador, `ladosDoObjetoNaParede`) conta como visto quando um dos dois
   * pontos a meia espessura + 3 px do eixo, um de cada lado, está à vista:
   * quem vê a parede vê o que está preso nela, dos dois lados. Só segura a
   * parede que o jogador pode receber: nem a invisível, nem a de sala secreta
   * fechada, nem a de dentro de teto fechado, nem a de camada escondida dele.
   * A guarda de lugar escondido NÃO muda, e ganha a zona oculta: objeto com
   * alguma amostra em sala secreta, sob teto fechado, em cômodo não visto ou
   * em zona oculta continua fora.
   */
  let seguramPertoDaVisao: ParedeQueSegura[] | null = null
  const paredesQueSeguramPertoDaVisao = (): ParedeQueSegura[] => {
    if (seguramPertoDaVisao !== null) return seguramPertoDaVisao
    // O lado fica dentro da caixa da parede alargada pelo alcance: parede longe de todo anel nunca tem lado à vista (o pincel pinta fora dos anéis).
    const pertoDaVisao = (w: ParedeQueSegura): boolean =>
      brushed || rings.some((b) => w.maxX >= b.minX && w.minX <= b.maxX && w.maxY >= b.minY && w.minY <= b.maxY)
    seguramPertoDaVisao = naCamadaDoJogador('parede', knownWalls).flatMap((w) => {
      if (w.hidden || isSecretRoomWall(w)) return []
      const segura = paredesQueSeguram([w], map.grid).filter(pertoDaVisao)
      return segura.length > 0 && interiorRoofOf(w) === undefined ? segura : []
    })
    return seguramPertoDaVisao
  }
  const presoNaParedeAVista = (p: MapData['props'][number]): boolean => {
    const lados = ladosDoObjetoNaParede(p, paredesQueSeguramPertoDaVisao())
    if (lados.length === 0) return false
    if (propSamplePoints(p).some((q) => inHiddenPlace(q) || hiddenByZone(q))) return false
    return lados.some(isVisible)
  }
  /**
   * CONSTRUÇÃO COMO O TELHADO DA CASA (12/11/2026, decisão do mestre): viu uma ponta do contorno, ela sai INTEIRA e
   * fica LEMBRADA. O contorno é a forma da colisão (`contornoDaConstrucao`), e as amostras andam para fora dele
   * (`contourSamples`, a régua do teto fechado): a torre que tapa fica dentro da própria sombra, e pelo centro ela
   * sumiria justamente quando passa a tapar. Mesma guarda de lugar escondido dos outros objetos (alguma amostra em
   * sala secreta, sob teto fechado, em cômodo não visto ou em zona oculta: não sai, e a lembrança fica guardada sem
   * sair). Camada escondida dele: não sai, a lembrança fica (`recallItems`). Vale para as 19 construções.
   */
  const idsDosObjetosDoJogador = new Set(objetosDoJogador.map((p) => p.id))
  const amostrasDaConstrucao = (p: MapData['props'][number]): RegionPoint[] => {
    const contorno = contornoDaConstrucao(p, map.grid)
    return contorno === null ? [] : contourSamples(contorno)
  }
  const construcoes = recallItems(
    map.props.filter((p) => ehConstrucao(p.mobilia)),
    remembered?.construcoes,
    {
      allowed: (p) => !p.hidden && !p.secret,
      shown: (p) => idsDosObjetosDoJogador.has(p.id),
      placeOk: (p) => !propSamplePoints(p).some((q) => inHiddenPlace(q) || hiddenByZone(q)),
      seenNow: (p) => amostrasDaConstrucao(p).some(isVisible),
      // Objeto nunca sai pelo explorado: só visto agora ou lembrado.
      unseenOk: () => false,
    },
  )
  const construcoesDoRecorte = construcoes.items.map(({ item }) => item)
  /**
   * MURO DE FOGO VISTO PELO TRAÇO (auditoria de 15/11/2026): a caixa dele é a do traço inteiro, e o centro dela pode
   * ficar a dezenas de casas da linha (muro comprido, em L, em U). Pelo centro, o muro sumia para quem parava junto da
   * ponta e seguia barrando: parede que não se vê. Conta como visto quando ALGUM ponto ao longo do traço está à vista
   * (`amostrasAoLongoDoMuro`, a meia casa um do outro). O muro de medida que não se desenha (sem amostra) segue pelo
   * centro, como antes.
   *
   * OBJETO COMPRIDO PELA PAREDE (bug do dono de 08/12/2026, "era para aparecer o cano mano"): os outros objetos iam
   * só pelo centro, e o cano de 5 casas que sai do escuro de fora e entra na sala pela parede sumia INTEIRO da tela
   * do jogador com o centro do lado de fora, até a ponta dentro da sala. Agora conta como visto quando alguma amostra
   * da silhueta (`propSamplePoints`: o centro primeiro, as pontas da caixa e a cerca curva) está à vista. A guarda de
   * lugar escondido (alguma amostra em sala secreta, teto fechado, cômodo não visto) não muda.
   */
  const objetoAVista = (p: MapData['props'][number]): boolean => {
    if (p.mobilia === 'muroDeFogo') {
      const aoLongo = amostrasAoLongoDoMuro(p, map.grid / 2)
      return aoLongo.length > 0 ? aoLongo.some(isVisible) : isVisible({ x: p.x, y: p.y })
    }
    return propSamplePoints(p).some(isVisible)
  }
  // A silhueta inteira responde à sala, não só o centro: sala secreta ou teto
  // fechado leva junto o objeto com qualquer amostra dela lá dentro
  // (`propSamplePoints`), como já leva escada, desenho e linha. O objeto
  // preso na parede sai também pelos lados dela (`presoNaParedeAVista`).
  // A construção sai pela regra dela, acima.
  const estatuasQueAndamNoMapa = estatuasQueAndam(map)
  const propsDoRecorte = [
    ...objetosDoJogador.filter(
      (p) =>
        !ehConstrucao(p.mobilia) &&
        !p.hidden &&
        !p.secret &&
        ((!propSamplePoints(p).some(inHiddenPlace) && objetoAVista(p)) || fogoNoTelhadoAVista(p) || presoNaParedeAVista(p)),
    ),
    ...construcoesDoRecorte,
  ].map((p) => propForPlayer(p, estatuasQueAndamNoMapa))
  /**
   * PINOS DA MESA: os do mapa e os SELOS dos desafios (o pino derivado, de mesmo
   * id, `lib/desafios.ts`). O selo passa pela memória da planta como passava o
   * pino ▷ de antes: fora dela, com memória, ele nunca era lembrado e
   * `recalledList` o jogava fora (auditoria de 16/11/2026, o jogador não tocava
   * no selo da pesca). O posto num objeto que não chega a este jogador não sai,
   * e a lembrança dele também não (`selosSemOObjeto`, em `allowed`): o selo
   * contaria que o objeto existe, e lembrado sem o objeto ficaria solto na tela.
   */
  const objetoChega = (propId: string): boolean => propsDoRecorte.some((p) => p.id === propId)
  const pinosDaMesa = [...(map.pins ?? []), ...pinosDosDesafios(map, 'mesa', objetoChega)]
  const selosSemOObjeto = new Set(desafiosDo(map).flatMap((d) => (d.lugar.tipo === 'objeto' && !objetoChega(d.lugar.propId) ? [d.id] : [])))
  /**
   * DOCUMENTOS NO CHÃO (plano dos puzzles, §2.3): de cada papel sai só
   * `{ id, x, y, piso, papel, titulo }`, pela lista branca de
   * `documentos/recorte.ts`, e só o do piso do grupo, à vista AGORA e fora de
   * sala secreta, teto fechado, zona oculta e cômodo não visto. Sem memória
   * por jogador, o explorado não basta: o papel que o mestre pôs depois, longe
   * dele, apareceria. O posto num objeto só sai com o objeto (como o selo), e
   * o já pego com "some depois de pego" não sai para ninguém.
   */
  const papeisDoRecorte = papeisNoChao(map.documentos, papeis, {
    props: map.props,
    piso: pisoDoGrupo(mapaInteiro, viewers, loans),
    objetoChega,
    aVista: (ponto) => !inHiddenPlace(ponto) && (isVisible(ponto) || comodoSeenPoint(ponto)),
  })
  // CHEGADA OCULTA (mão única) sai ANTES de qualquer outra regra: não é
  // questão de névoa nem de explorado — o jogador nunca recebe o pino, nem o
  // id dele, estando ou não em cima dele. Ver `isArrivalOnly`.
  const pins = recallItems(pinosDaMesa, remembered?.pins, {
    allowed: (p) => !isArrivalOnly(p) && !p.hidden && !p.secret && !selosSemOObjeto.has(p.id),
    shown: (p) => jogadorVeItem('pino', p),
    placeOk: (p) => !inRoomHiddenFromPlayer(pinPoint(p)) && !inConcealZone(pinPoint(p)),
    seenNow: (p) => isVisible(pinPoint(p)) || comodoSeenPoint(pinPoint(p)),
    unseenOk: (p) => exploredPoint(pinPoint(p)),
  })
  /** Pinos que a memória da planta devolveu (vistos agora, lembrados ou nunca vistos que podem sair): é o "conhecido" com memória. */
  const recalledPinIds = new Set(pins.items.map(({ item }) => item.id))
  /**
   * ALCANCE PELO OBJETO (caça de 12/11/2026, J9): o "Usar <chave>" de uma
   * passagem trancada no meio de um objeto que barra aparece para quem encosta
   * no objeto, como o host aceita. Lê os MESMOS objetos que este recorte
   * entrega (`propsDoRecorte`): objeto escondido dele não conta.
   */
  const pelosObjetos = alcancePeloObjeto({ grid: map.grid, props: propsDoRecorte, stairs: playerStairs })
  /** Os "?" que passaram por toda regra do pino e saem vazios por não ter entrada para ele (ver `PlayerMapView.perguntasCaladas`). */
  const perguntasCaladas: string[] = []
  const filtered: MapData = {
    ...mapSemConfronto,
    hiddenLayers: ocultasNoRecorte(map),
    // O cadeado é do mestre (a tela do jogador não edita), e no mapa v2 a lista leva id de camada livre.
    lockedLayers: [],
    // O nome do mapa é o nome da CENA (a aventura cria a cena com
    // `createEmptyMap(id, nomeDaCena, …)`): o jogador descobre onde está pelo
    // que vê, nunca pelo nome que o mestre deu. Nada na tela dele lê este campo.
    name: '',
    // Metadado do mestre: vínculo de cenário, dono e áreas reveladas não são do jogador.
    scenarioLink: null,
    ownerId: null,
    // "Visão nesta cena" é regra do mestre: o jogador recebe o círculo já
    // cortado (`vision`), nunca o número que o desenhou.
    visionCells: undefined,
    // TERRENO ALTO: a lista diria quais pisos a cena tem; a altura do piso dele vai à parte (`snapshot.alto`).
    alturaDosPisos: undefined,
    // "Tamanho da ficha ao entrar" também é regra do mestre: o jogador recebe a ficha já no tamanho.
    tamanhoDaFichaAoEntrar: undefined,
    // "Cena escura" também: o escuro já vem aplicado na visão e no que sai.
    dark: undefined,
    // DESAFIOS: a lista é do mestre (prêmio, porta, o pino de antes). O selo que o
    // jogador vê sai pela lista dos pinos, com a regra deles (`pinosDosDesafios`).
    desafios: undefined,
    // DOCUMENTOS: a lista é do mestre (o `docId`, o objeto, quem pegou). O papel que o jogador vê sai em
    // `papeisNoChao`, que este recorte sempre escreve por cima (nada que venha no mapa atravessa); vazio, a chave sai logo abaixo.
    documentos: undefined,
    papeisNoChao: papeisDoRecorte,
    // ARMADILHAS > Jumpscare: regra do mestre; o jogador só sabe no desfecho de uma armadilha.
    semJumpscare: undefined,
    // GRADE LEMBRA A ESCOLHA: os interruptores do editor do mestre; o jogador não desenha nada.
    encaixeNaGrade: undefined,
    // GRUPOS SALVOS (Ctrl+G): gesto do mestre; a lista entregaria o id de coisa que o jogador não vê.
    grupos: undefined,
    // MOLDURA (decisão do usuário, 18/11/2026): o título é nome de cena do mestre e a tela do jogador nem desenha
    // moldura. Antes ia inteira pelo `...map` e o nome secreto vazava pelo DevTools.
    frame: null,
    fog: { mode: map.fog.mode, revealed: [] },
    background: map.background.type === 'image' ? { type: 'image', src: '' } : map.background,
    // NUVENS: o céu delas sai SÓ do chão que este recorte manda
    // (`ceuDasNuvensDoRecorte`): tirado do chão inteiro, a caixa entregaria até
    // onde vai o chão da zona oculta, da sala secreta e da névoa. Sempre
    // presente (`undefined` com elas desligadas), para nunca vir pelo `...map`.
    // No mapa-múndi (`ceuDoMundi`) a chave das nuvens é a do Continente, que `plain` perdeu.
    ceuDasNuvens: chaoDoCeu === null ? undefined : ceuDoRecorte(ceuDoMundi ? { ...mapaInteiro, worldMap: true } : mapaInteiro, chaoDoCeu),
    // PARTÍCULAS: o jogador só recebe os fogos que enxerga, então é o host quem
    // diz que a cena (o piso do grupo) não tem fogo NENHUM e a fumaça nasce
    // espalhada (`lib/particulasDaCena.ts`). Sempre presente, para nunca vir pelo `...map`.
    particulasSemFogo: temParticulas(map) && !cenaTemFogo(map.props) ? true : undefined,
    // TERRENO escondido dos jogadores: relevo, nuvens e penhasco não saem. Desligados
    // EXPLÍCITOS: `undefined` cai no padrão do tipo, e no Continente o padrão é ligado.
    ...(terrenoVisivel ? {} : { relevo: false, nuvens: false }),
    // Sem céu (Chão escondido dos jogadores no v2), sem nuvens: a tela delas cairia no retângulo do mapa.
    ...(chaoDoCeu === null ? { nuvens: false } : {}),
    // PENHASCO: só o pedaço dos riscos junto do que ele conhece; os riscos na
    // névoa diriam onde há costa (`penhascosParaJogador`). Ponto em lugar
    // escondido ou zona oculta corta o risco, como corta uma linha. A tela dele
    // ainda corta a parede pelo conhecido e a guarda sob a máscara da névoa.
    // O que atravessa a sala secreta fechada passa inteiro; o que mora nela não sai (FX-BARRANCO-062).
    ...(map.penhascos === undefined
      ? {}
      : {
          penhascos: terrenoVisivel ? penhascosParaJogador(map.penhascos, conhecidoSemASalaSecreta, escondidoSemASalaSecreta, inSecretRoom) : undefined,
        }),
    // BARRANCO: o mesmo molde do penhasco (`barrancoParaJogador`): só o que
    // encosta no que ele conhece, do piso do grupo; o resto diria na névoa onde
    // há parte alta. Terreno escondido dos jogadores: nada. O que atravessa a sala
    // secreta fechada passa inteiro (cortado na parede, desenhava a sala); o risco,
    // o platô e a rampa que moram nela não saem (FX-BARRANCO-062).
    // MATERIAL PELO CHÃO: sai já escrito em cada risco e quadrado (`barrancoComMaterial`, com o chão
    // pintado inteiro do mestre): o jogador só recebe as texturas do que conhece.
    ...(map.barranco === undefined
      ? {}
      : {
          barranco: terrenoVisivel
            ? barrancoParaJogador(
                barrancoComMaterial(map.barranco, pisoDoGrupo(mapaInteiro, viewers, loans), map.grid, mapaInteiro),
                pisoDoGrupo(mapaInteiro, viewers, loans),
                map.grid,
                conhecidoSemASalaSecreta,
                escondidoSemASalaSecreta,
                inSecretRoom,
              )
            : undefined,
        }),
    // ABISMO (`abismosParaJogador`): o que encosta no que ele conhece, do piso do grupo, inteiro
    // (a tela dele o pinta sob a máscara do conhecido). Terreno escondido dos jogadores: nenhum.
    // Sempre presente, para nunca vir pelo `...map`.
    abismos: terrenoVisivel
      ? abismosParaJogador(abismosDoMapa(map), pisoDoGrupo(mapaInteiro, viewers, loans), map.grid, conhecidoSemASalaSecreta, escondidoSemASalaSecreta, inSecretRoom)
      : undefined,
    // ABISMO POR PINCEL: os quadrados cavados nunca saem (contariam o buraco que ele não conhece);
    // os buracos pintados já vão prontos em `abismos`, pela mesma regra dos contornados.
    abismoPintado: undefined,
    // ÁGUA (`lib/agua/recorte.ts`): só o pedaço que ele conhece, sem a forma de verdade (os
    // `pontos` vão vazios), fora de lugar escondido e de zona oculta; a secreta nunca. Mora em
    // Chão: com a camada escondida dos jogadores, nenhuma sai. Sempre presente, para nunca vir pelo `...map`.
    // A que atravessa a sala secreta fechada passa inteira; a que mora nela não sai (`conhecidoSemASalaSecreta`).
    // O `conhece` vai sem o escondido: o recorte já pergunta o escondido antes, e lembra a resposta pela chave.
    aguas: camadas.jogadorVe('chao')
      ? aguasParaJogador(map.aguas, map.grid, conhecidoForaDoEscondido, escondidoSemASalaSecreta, inSecretRoom, chaveDoEscondidoDaAgua())
      : undefined,
    // TEXTURAS: as do mestre NUNCA saem daqui (o recorte delas depende das
    // regiões e dos desenhos que saíram, e entra logo abaixo, em `recorte`).
    texturas: undefined,
    texturasImportadas: undefined,
    // CARIMBOS: só os de base no que ele conhece, fora de lugar escondido e de
    // zona oculta — a mata na névoa diria o que há lá (`carimbosParaJogador`).
    // O que tapa a visão também pela borda da pegada que ele vê (`carimboConhecido`).
    // Dos importados, só os que algum objeto dele usa, sem o nome do mestre.
    // Carimbo mora em Terreno, ou na camada que o mestre escolheu para ele.
    ...carimbosDoRecorte(
      map.carimbos === undefined ? undefined : naCamadaDoJogador('carimbo', map.carimbos),
      map.carimbosImportados,
      (c) => !inHiddenPlace(c) && !inConcealZone(c) && carimboConhecido(c),
    ),
    tokens,
    // Marcador (camada Portas) e linha (camada Paredes) seguem o olho da camada, como o resto.
    markers: naCamadaDoJogador('marcador', recalledList(map.markers, markers, memoryMode)).filter(
      (m) => !inHiddenPlace({ x: m.cx, y: m.cy }) && (memoryMode || isPointKnown({ x: m.cx, y: m.cy })),
    ),
    lines: naCamadaDoJogador('linha', recalledList(map.lines, lines, memoryMode)).filter(
      (l) => !l.points.some(inHiddenPlace) && !anyInConcealZone(l.points) && (memoryMode || isShapeKnown(l.points, { points: l.points, closed: l.closed })),
    ),
    // Luz: ver `playerLights`/`sentLights` (teto fechado, tocha presa na ficha,
    // outro piso, fumaça, luz apagada pelo estado, vista de longe).
    lights: sentLights,
    stairs: playerStairs,
    // Ver `propsDoRecorte`: o alcance pelo objeto dos pinos lê esta mesma lista.
    props: propsDoRecorte,
    drawings: naCamadaDoJogador('desenho', recalledList(map.drawings, drawings, memoryMode)).filter((d) => {
      if (d.secret) return false
      const samples = drawingSamplePoints(d)
      if (drawingInHiddenPlace(samples)) return false
      // Traço com uma ponta na zona desenharia o que ela esconde.
      if (isStrokeDrawing(d) && anyInConcealZone(samples)) return false
      return memoryMode || isShapeKnown(samples, drawingOutline(d)) || drawingKnownFromInside(d, true)
    }),
    // Cômodo lembrado sai pela regra dele, na versão de agora (`recalledList`).
    regions: naCamadaDoJogador('regiao', recalledList(map.regions, regions, memoryMode, (r) => knownComodoIds.has(r.id)))
      .filter((r) => {
        if (regionHiddenByMaster(r)) return false
        // Teto fechado: o "conhecido" é medido NO CONTORNO, nunca no interior
        // — que está bloqueado justamente por causa do teto. Ver `contourSamples`.
        // O contorno afastado é o que se mede também contra o pincel: o
        // interior do teto fechado continua escondido mesmo pintado (`brushedRoom`).
        if (closedRoofIds.has(r.id)) {
          const contour = contourSamples(r.points)
          return memoryMode || isShapeKnown(contour, { points: contour.length > 0 ? [...contour, contour[0]] : contour, closed: false })
        }
        // Cômodo: o não visto nem aparece; o lembrado sai inteiro, visto ou não agora.
        if (unseenComodoIds.has(r.id)) return false
        if (knownComodoIds.has(r.id)) return true
        return memoryMode || isShapeKnown(interiorSamples(r.points, r.points), { points: r.points, closed: true }) || ringEntersRegion(r)
      })
      .map(withoutSecretMark)
      .map(regionForPlayer)
      .map((r) => {
        if (r.room === undefined) return r
        const roofClosed = closedRoofIds.has(r.id)
        // Sala com a maioria do interior dentro de zona ativa: o nome é do que a zona esconde.
        const inZone = zones.length > 0 && mostly(interiorSamples(r.points, r.points), inConcealZone)
        // Teto fechado esconde o nome junto: o rótulo é desenhado DENTRO do
        // polígono e é anotação do mestre sobre o que tem lá dentro.
        // Nome que o mestre escondeu DEPOIS que o jogador viu também some da memória.
        const nameHidden =
          r.room.nameHiddenFromPlayers || currentRegions.get(r.id)?.room?.nameHiddenFromPlayers === true || roofClosed || inZone
        const hasTexts = r.room.textoAoEntrar !== undefined || r.room.notaDoMestre !== undefined
        if (
          !nameHidden &&
          !roofClosed &&
          r.room.roof === undefined &&
          r.room.comodo === undefined &&
          !hasTexts &&
          r.room.dark === undefined &&
          r.room.faccao === undefined &&
          r.room.raioDeVisao === undefined &&
          r.room.dentroVeFora === undefined &&
          r.room.foraVeDentro === undefined &&
          r.room.modeloDoTeto === undefined &&
          r.room.corDoTeto === undefined &&
          r.room.camadaDoTelhado === undefined &&
          r.room.chamine === undefined
        )
          return r
        // TEXTO DA SALA: a nota do mestre NUNCA sai. O texto de entrada só sai
        // para quem está dentro agora ou já esteve (`enteredRooms`), e nunca de
        // Sala sob teto fechado ou em zona oculta — o texto fala do que tem lá dentro.
        // `comodo` é configuração do mestre: a tela do jogador não precisa dele.
        // FACÇÃO: quem manda aqui é anotação do mestre e nunca sai, nem para quem está dentro.
        // O "Raio de visão aqui" também fica: já está aplicado na visão enviada.
        // "Ver através das paredes" idem: a parede chega com a cara de sempre e a visão já atravessada.
        const {
          textoAoEntrar,
          notaDoMestre: _nota,
          comodo: _comodo,
          faccao: _faccao,
          raioDeVisao: _raio,
          dentroVeFora: _dentroVeFora,
          foraVeDentro: _foraVeDentro,
          modeloDoTeto,
          corDoTeto,
          camadaDoTelhado,
          chamine,
          ...room
        } = r.room
        const readable = !roofClosed && !inZone && hasEnterText(r.room)
        const occupied = readable && ownTokens.some((t) => isStrictlyInsideReadableRoom(r.points, { x: t.x, y: t.y }))
        if (occupied) occupiedRooms.push(r.id)
        const showText = readable && textoAoEntrar !== undefined && (occupied || enteredRooms?.has(r.id) === true)
        // `roof` atravessa SÓ quando o teto está fechado PARA ESTE JOGADOR: é o
        // sinal de "pinte a silhueta" (`player/PlayerView.tsx`). Com o teto
        // aberto o campo some e a Sala volta a desenhar como sempre desenhou.
        // "Sala escura" é regra do mestre: o jogador recebe a visão já cortada, nunca o campo.
        return {
          ...r,
          room: {
            ...room,
            name: nameHidden ? '' : r.room.name,
            roof: roofClosed ? true : undefined,
            // MODELO E COR DO TELHADO: o jogador pinta o telhado com eles
            // (`pixi/telhadosRenderer.ts`). Seguem o `roof`: só com o teto fechado.
            ...(roofClosed && modeloDoTeto !== undefined ? { modeloDoTeto } : {}),
            ...(roofClosed && corDoTeto !== undefined ? { corDoTeto } : {}),
            // CAMADA DO TELHADO: idem. Com o teto escondido dos jogadores pela
            // camada (ou aberto), o campo diria que a sala tem teto e o id da camada.
            ...(roofClosed && camadaDoTelhado !== undefined ? { camadaDoTelhado } : {}),
            // CHAMINÉ (Meio-Termo): é desenho do telhado, então segue o `roof`. Só `true`.
            ...(roofClosed && chamine === true ? { chamine } : {}),
            dark: undefined,
            ...(showText ? { textoAoEntrar: clampRoomText(textoAoEntrar) } : {}),
          },
        }
      }),
    // `knownWalls` antes da camada: a estante disfarçada é PAREDE, e segue a
    // camada Paredes (com Portas escondida ela não pode virar vão). A porta
    // secreta já vem emendada nas vizinhas (`mergeSecretDoorSeams` em `knownWalls`).
    // ESTADO DO MUNDO: toda porta que sai (à vista, lembrada, espiada ou pelo
    // cone) passa por `doorForPlayer` no fim — a regra do estado nunca atravessa.
    // PAREDES SÓ AS VISTAS: fora do prédio de teto, só sai a parede que o
    // jogador vê agora ou lembra (`recalledWall`), nunca o nível inteiro.
    walls: [
      ...naCamadaDoJogador('parede', knownWalls).flatMap((w) => {
        if (w.hidden) return []
        if (w.regionId !== undefined && secretRoomIds.has(w.regionId)) return []
        // Mobília de prédio de teto fechado: o cone pelo vão alcança, OU quem
        // espia pela porta aberta alcança (`peekedWallForPlayer`) — os dois cones
        // são independentes, e a parede sai pelo que a mostrar.
        const roof = interiorRoofOf(w)
        const recalled = roof === undefined ? recalledWall(w) : null
        const pieces = roof === undefined ? (recalled === null ? [] : [recalled]) : glimpsedInteriorWall(w, roof)
        return [
          ...pieces.flatMap((piece) => (piece.door !== null ? doorWallForPlayer(piece, piece.door) : wallForPlayer(piece))),
          ...peekedWallForPlayer(w),
        ]
      }),
      ...forgottenWallsStillRemembered(),
    ].map((w) => wallWithPlayerDoor(gradeSoNaJanela(w))),
    floor: playerFloor,
    // Pino de ponto de interesse: anotação estática, então vale o explorado
    // (mesma regra de linha/marcador). `image` só atravessa em data URL — se
    // um dia alguém guardar caminho de disco no campo, o jogador recebe
    // `null` em vez do computador do mestre (`isPlayerSafePinImage`).
    // CHEGADA OCULTA (mão única) sai ANTES de qualquer outra regra: não é
    // questão de névoa nem de explorado — o jogador nunca recebe o pino, nem o
    // id dele, estando ou não em cima dele. Ver `isArrivalOnly`.
    // "QUEM VÊ" também sai antes da névoa: quem não foi escolhido não recebe o
    // pino nem o id dele, mesmo em cima dele — e o host recusa passagem por um
    // pino que o jogador não recebeu (`validTravel` usa este mesmo recorte).
    // SÓ IDA: a marca de cada saída vem do host (`oneWayExits`), e só no pino que sai.
    // PRESO À FICHA: o pino preso anda com a ficha, então conta onde ela está
    // agora. Ele só sai quando a ficha dele sai neste recorte (a visão dela,
    // não a memória do explorado) — senão o navio na névoa se revelaria pela
    // prancha. Ficha que não está mais na cena deixa o pino parado, e aí
    // vale a regra de sempre. `presoA` em si nunca sai (`pinForPlayer`).
    // MARCO ("todos veem") troca SÓ a pergunta da névoa: chega sem estar à
    // vista nem explorado, e nada em volta vem junto. Tudo o que o mestre
    // esconde (as regras acima, sala secreta, teto, zona oculta) continua valendo.
    // LER SÓ DE PERTO: o texto e a imagem só vão com uma ficha a N casas
    // enxergando o pino (`canReadPin`); longe, o pino sai marcado `longe` e
    // vazio. É o que segura a carta até contra o "Revelar planta", que marca
    // o mapa inteiro como explorado.
    // Marco que chegou SÓ por ser marco (nem à vista, nem explorado) sai com
    // `soMarco`: ver de longe não é estar lá, e a passagem por ele não vale
    // (`validTravel` lê a marca neste mesmo recorte).
    // MEMÓRIA SEM SPOILER: com memória, o pino sai na versão lembrada (`pins`);
    // marco e pino de escada seguem a regra deles, na versão de agora.
    // DESAFIOS (minigames fora do pino): o selo chega como o pino de minigame de
    // antes, de mesmo id, pelas MESMAS regras abaixo (`lib/desafios.ts`). O
    // posto num objeto só chega com o objeto: o selo contaria que ele existe.
    pins: recalledList(
      pinosDaMesa,
      pins,
      memoryMode,
      (p) => p.marco === true || p.escadaId !== undefined,
    ).flatMap((p) => {
      if (isArrivalOnly(p)) return []
      if (!pinReachesPlayer(pinAudiences, p.id, playerId)) return []
      // Pino de escada: a escada manda (ver `playerStairIds`); o segredo do próprio pino também.
      // E só a escada que LEVA a algum lugar: o par que o guardião desligou (a de baixo foi
      // desligada, apagada ou religada a outro andar) fica sem destino e não sai — senão o
      // toque abriria "Descer por aqui?" para o host recusar. A escada continua desenhada.
      if (p.escadaId !== undefined) {
        if (!playerStairIds.has(p.escadaId) || p.hidden || p.secret || travelExitsOf(p).length === 0) return []
        // O pino de escada segue a camada da escada; só a camada que o mestre escolheu PARA O PINO pesa por
        // cima, e só se ela vale (`camadaDe` a reconhece) ou é livre escondida dos jogadores (falha fechada):
        // camada torta cairia em Anotações, que não é a dele.
        if (p.camada !== undefined && !jogadorVeItem('pino', p) && (camadas.camadaDe('pino', p) === p.camada || !camadas.jogadorVe(p.camada))) return []
        return [pinForPlayer(p, ownTokens, map.grid, true, true, oneWayExits?.get(p.id), pelosObjetos)]
      }
      if (p.hidden || p.secret || !jogadorVeItem('pino', p)) return []
      if (p.presoA !== undefined && mapTokenIds.has(p.presoA) && !deliveredTokenIds.has(p.presoA)) return []
      // Preso a ficha de OUTRO piso: anda com ela lá, então conta onde ela está (ver `outroPisoTokenIds`).
      if (p.presoA !== undefined && outroPisoTokenIds.has(p.presoA)) return []
      const point = { x: p.x, y: p.y }
      if (inHiddenPlace(point)) return []
      const known = memoryMode ? recalledPinIds.has(p.id) : isPointKnown(point)
      const reached = p.marco === true ? !hiddenByZone(point) : known
      if (!reached) return []
      // "!" CENÁRIO (P4): o "Ao chegar" ainda não lido mede a leitura de perto, e
      // a regra do cenário só TIRA do que a lista do que vai já deixou passar.
      const legivel = canReadPin(pinoParaLeitura(p, leituras), pinReaders, map.grid, hiddenByZone, pelosObjetos)
      const recortado = cenarioParaJogador(pinForPlayer(p, ownTokens, map.grid, legivel, known, oneWayExits?.get(p.id), pelosObjetos), p, leituras)
      // "?" FALAS E PISTAS (P5): só as entradas ditas a ele ou livres; sem nenhuma, o "?" sai vazio
      // (pedido de 16/11/2026) e continua em `perguntasCaladas`, que o "Dizer agora" a todos lê.
      const comFalasDele = falasParaJogador(recortado, p, leituras)
      if (comFalasDele.falasVisiveis?.length === 0) perguntasCaladas.push(p.id)
      return [comFalasDele]
    }),
    // BILHETE NO LUGAR: quem passar ali depois vê. Sai na visão atual; no
    // explorado, só a marca que ele JÁ VIU (`seenMarks`, como `seenDoors`) —
    // a marca nasce no centro da ficha de quem a deixa, então marca nova no
    // escuro lembrado seria a posição atual do colega, que a névoa esconde.
    // Zona oculta ativa, sala secreta e teto fechado escondem a marca como
    // escondem o chão (cômodo ainda não visto também, `inHiddenPlace`). Sai
    // SEMPRE pela lista do que vai (`marcaParaJogador`): autor e hora são do
    // mestre. Mapa sem o campo continua sem o campo.
    ...(map.marcas === undefined
      ? {}
      : {
          marcas: map.marcas
            .filter((m) => {
              const point = { x: m.x, y: m.y }
              if (inHiddenPlace(point)) return false
              return isVisible(point) || (seenMarks?.has(m.id) === true && isPointExploredOpen(point))
            })
            .map(marcaParaJogador),
        }),
    // Metadado do mestre: nome, estado e células do pincel das zonas não saem; só `concealed` (geometria).
    concealZones: [],
  }
  // FORA DO CHÃO: na cena antiga sem o campo, o que vale depende do Chão inteiro
  // (`foraDoChaoLivre`), e o jogador recebe só o Chão que vê. O recorte leva
  // SEMPRE o valor do host gravado: mandado só quando a conta dele desse outro,
  // a presença do campo contaria que há Chão numa camada ou zona escondida.
  filtered.offFloor = foraDoChaoLivre(map) ? 'free' : 'blocked'
  // Sem papel à vista, a chave nem vai: o recorte de quem não vê papel nenhum sai como saía antes dos documentos.
  if (papeisDoRecorte.length === 0) delete filtered.papeisNoChao

  /**
   * PERIGO QUE SE ALASTRA — só a Sala que saiu no recorte E que o jogador vê
   * AGORA (regra de visível, não de explorado: o fogo muda a cada avanço, e a
   * memória viraria espionagem). Teto fechado nunca: o interior não é dele.
   */
  const salasVistasAgora = new Set(
    filtered.regions
      .filter((r) => !closedRoofIds.has(r.id) && isShapeVisible(openSamples(interiorSamples(r.points, r.points), { points: r.points, closed: true })))
      .map((r) => r.id),
  )
  const perigos = perigosDoMestre === undefined ? [] : perigosParaJogador(perigosDoMestre, salasVistasAgora)
  // VISTA DOS MÓVEIS: só a desta cena, e só com algum móvel que ele recebe (`lib/mobilia.ts`).
  const vistaDosMoveis = vistaDosMoveisParaJogador(vistaDoMestre, filtered.props)
  const comVista: MapData = vistaDosMoveis === undefined ? filtered : { ...filtered, vistaDosMoveis }
  const comPerigos: MapData = perigos.length > 0 ? { ...comVista, perigos } : comVista
  /**
   * TEXTURAS: o pincel e a borracha só no pedaço junto do que ele conhece (o
   * mesmo corte do penhasco); o balde só se a forma que ele enche saiu no
   * recorte — a forma já está com ele, o balde não diz nada a mais. Das
   * importadas, só as que algum passo dele usa. A tela dele ainda guarda a
   * textura sob a máscara do conhecido.
   */
  const regioesDoRecorte = new Set(filtered.regions.map((r) => r.id))
  const desenhosDoRecorte = new Set(filtered.drawings.map((d) => d.id))
  // As paredes que ele nunca recebe por estarem escondidas DE PROPÓSITO (`walls`): as da sala secreta
  // FECHADA para ele (e das sub-salas), a parede invisível (`hidden`) e a de camada escondida dos
  // jogadores. A que ele só ainda não viu é névoa comum e não entra aqui.
  const paredesEscondidasDele = map.walls.filter(
    (w) => (w.regionId !== undefined && secretRoomIds.has(w.regionId)) || w.hidden === true || !jogadorVeItem('parede', w),
  )
  // Textura mora em Terreno: com a camada escondida dos jogadores, nenhuma sai.
  // O PINCEL e a BORRACHA que atravessam a sala secreta fechada passam por ela como pelo chão aberto, como o
  // Ambiente pintado (F-N08); os que moram nela (a maioria dos pontos lá dentro) não saem (FX-NEVOA2-062). Cortado
  // na parede, o caminho pintado desenhava o retângulo da sala. Para a área, `denunciaSegredo` olha a sala antes.
  const texturasForaDaSalaSecreta =
    map.texturas === undefined || secretRoomRings.length === 0
      ? map.texturas
      : map.texturas.filter((t) => !((t.tipo === 'pincel' || t.tipo === 'borracha') && mostly(t.pontos, inSecretRoom)))
  const texturasDoJogador = terrenoVisivel
    ? texturasParaJogador(
        texturasForaDaSalaSecreta,
        conhecidoSemASalaSecreta,
        escondidoSemASalaSecreta,
        (alvo) => (alvo.tipo === 'regiao' ? regioesDoRecorte.has(alvo.id) : desenhosDoRecorte.has(alvo.id)),
        // A área de paredes como o desenho com área: a visão que entra nela, ou o explorado de dentro (como `conhece`, com ou sem memória).
        (pontos) => knownFromInside(pontos, true),
        // Nem pelos cantos nem por dentro: o contorno que encosta na sala secreta fechada ou na zona
        // oculta, ou que corre numa parede escondida dele (a da sala secreta, mesmo fora da borda dela;
        // a invisível; a de camada escondida), levaria a silhueta dela ou desenharia a parede pela
        // borda da textura. Descoberta (aberta para ele), a sala sai de `secretRoomIds` e a área volta.
        // O lado só conta se for feito de parede (`todas`): a faixa que só passa rente à sala vai (F-N09).
        (pontos) => touchesSecretOrZone(pontos) || areaPassaPorParede(pontos, paredesEscondidasDele, map.grid, map.walls),
      )
    : undefined
  const importadasDoJogador = importadasParaJogador(map.texturasImportadas, texturasDoJogador)
  // NEBLINA pintada: o mesmo corte do pincel de Texturas (a chave do mapa inteiro não tem forma e vai como está).
  // A pincelada que atravessa a sala secreta fechada passa por ela como pelo chão aberto; a que mora nela
  // (a maioria dos pontos lá dentro, pincel ou borracha) não sai (`conhecidoSemASalaSecreta`, F-N08).
  const foraDaSalaSecreta = <T extends { pontos: readonly RegionPoint[] }>(lista: readonly T[] | undefined): readonly T[] | undefined =>
    lista === undefined || secretRoomRings.length === 0 ? lista : lista.filter((t) => !mostly(t.pontos, inSecretRoom))
  const comNeblinaDoJogador = comAmbientePintado(
    comNeblinaPintada(comPerigos, neblinaParaJogador(foraDaSalaSecreta(map.neblinaPintada), conhecidoSemASalaSecreta, escondidoSemASalaSecreta) ?? []),
    // AMBIENTE pintado (chuva, brasas, neve, folhas, fumaça): o mesmo corte da neblina pintada.
    ambienteParaJogador(foraDaSalaSecreta(map.ambientePintado), conhecidoSemASalaSecreta, escondidoSemASalaSecreta) ?? [],
  )
  const semCamadaTorta: MapData = recorteSemCamadaTorta(
    texturasDoJogador === undefined
      ? comNeblinaDoJogador
      : { ...comNeblinaDoJogador, texturas: texturasDoJogador, ...(importadasDoJogador === undefined ? {} : { texturasImportadas: importadasDoJogador }) },
    camadas,
  )
  // CAMADAS DA TELA DO JOGADOR: depois do corte, para a camada livre só ir com item dela no pacote.
  const camadasDoJogador = camadasDoJogadorDoMapa(map, livresNoPacote(semCamadaTorta))
  const comCamadas: MapData = camadasDoJogador === undefined ? semCamadaTorta : { ...semCamadaTorta, camadasDoJogador }
  // AMBIENTE: as salas DO RECORTE em que chuva, neve e folhas não caem (a casa de teto
  // aberta para ele, o cômodo que ele já viu). Sala que ele não recebeu nunca entra: o
  // seco dela desenharia a forma. Só com Ambiente ou neblina ligados; sempre presente,
  // para nunca vir pelo `...map`.
  // Nº 26 do levantamento: o teto do piso de cima tapa a chuva também para ele, só nas casas que conhece.
  const recorte: MapData = {
    ...comCamadas,
    ambienteSeco: temAmbiente(map) || temNeblina(map) ? salasSecasDoRecorte(map.regions, comCamadas.regions, closedRoofIds) : undefined,
    ambienteCoberto: temAmbiente(map) && editandoUmPiso(mapaInteiro, 0) ? cobertasDoPisoDeCima(mapaDoPiso(mapaInteiro, pisoDoGrupo(mapaInteiro, viewers, loans) + 1), map, conhecidoSemASalaSecreta) : undefined,
  }

  /**
   * O mesmo pedaço entra na VISÃO enviada. Sem isto o buraco no preto
   * mostraria névoa: a visão enviada é calculada sem o chão escondido da zona
   * (para a sombra dele não desenhar a zona), e a borda do chão que sobra corta
   * a visão bem na entrada da zona. Só as células pintadas somam, nada mais da
   * zona. Não vira memória: o anel encosta na zona (`blocked`) e
   * `rememberRing`/`markRings` o descartam — o pedaço fica à vista enquanto
   * estiver pintado, e some quando o mestre esconde de volta.
   */
  const sightRects = cellRunRects(new Set(shownCells))
  /**
   * O cone pelo vão também entra na visão enviada, pelo mesmo motivo: ela é
   * calculada sem o chão do prédio (a sombra dele desenharia o prédio), e a
   * borda do chão da rua corta a visão bem na janela. Sem isto a névoa preta
   * tampava o buraco que a tela do jogador abre no telhado. Não vira memória:
   * `forgetInside(view.roofs)` apaga o que fica dentro do prédio.
   */
  const glimpseRects = cellRunRects(new Set(glimpseCells))
  const extraSight = [...sightRects, ...glimpseRects]
  const sentVision = extraSight.length > 0 ? [...vision, ...extraSight] : vision
  // QUEDA DO ALCANCE: `vision` é `visionByTokenSent` achatado, então os índices valem em `sentVision`.
  const olhares = olharesDaVisao(ownTokens, visionByTokenSent, (t) => raioDoOlho(radiusOf(t), darkness))

  /**
   * ZONA DE PERIGO. Primeiro, a sala tomada que o MESTRE esconde fica de fora
   * de tudo — desenho e aviso:
   * - Sala escondida por ele (`regionHiddenByMaster`) ou de camada escondida;
   * - silhueta de teto fechado (o fogo de dentro não se vê da rua);
   * - sala em que uma zona oculta ativa encosta (o perigo é da sala inteira, e
   *   mostrá-lo diria o que acontece na parte escondida).
   *
   * Do resto, o DESENHO (`hazards`) sai quando a própria Sala saiu no recorte e
   * alguma amostra do interior está na visão AGORA — regra das entidades que
   * se movem. E `hazardsHere` lista o perigo das salas onde está uma ficha do
   * jogador, visível ou não: na fumaça a visão encolhe e pode não alcançar
   * amostra nenhuma de um salão, mas quem está dentro sabe que está. Esse
   * campo é do host (decide o aviso) e não vai pela rede. A regra de o mestre
   * esconder (`hazardHiddenByMaster`) fica lá em cima, junto do véu da fumaça.
   */
  const sentRooms = new Set(filtered.regions.map((r) => r.id))
  const hazards: PlayerHazard[] = []
  const hazardsHere: { tokenId: string; kind: HazardKind }[] = []
  for (const hazard of hazardsOf(map)) {
    for (const room of hazardRooms(map, hazard)) {
      if (hazardHiddenByMaster(room)) continue
      for (const t of ownTokens) {
        if (pointInRing({ x: t.x, y: t.y }, room.points)) hazardsHere.push({ tokenId: t.id, kind: hazard.kind })
      }
      if (!sentRooms.has(room.id) || !isShapeVisible(interiorSamples(room.points, room.points))) continue
      hazards.push({ kind: hazard.kind, points: room.points.map((p) => ({ x: p.x, y: p.y })) })
    }
  }
  // MEMÓRIA POR FICHA: um olho por anel da ficha (com escuro são vários, `visionByTokenSent`);
  // as portas vão no primeiro, para a ficha gravar cada uma uma vez só.
  const eyes: PlayerEye[] = ownTokens.flatMap((t, i) =>
    visionByTokenSent[i].map((ring, k) => ({ tokenId: t.id, vision: ring, doorIds: k === 0 ? eyeDoorIds[i] : [] })),
  )
  const rememberedRooms = knownComodos.map((room) => ({
    id: room.id,
    points: room.points,
    roomsInside: [
      ...(roofsInsideComodo.get(room.id) ?? []).map((roof) => roof.points),
      ...(roomsInsideComodo.get(room.id) ?? []).map((inner) => inner.points),
    ],
  }))
  const unseenInsideRemembered = unseenComodos
    .filter((unseen) => interiorSamples(unseen.points, unseen.points).some((p) => knownComodos.some((room) => inRoomStrictly(room, p))))
    .map((room) => room.points)

  /**
   * PORTAS POR ATRAVESSAR. Só porta que saiu no recorte (a secreta já virou
   * parede lá em cima). As amostras são as do explorado da porta (1,5 célula
   * de cada lado, `DOOR_EXPLORED_PROBE_CELLS`): caem numa célula que não cruza
   * a parede, a mesma régua que decide se a porta sai.
   *
   * Um lado conta como conhecido pelo que a TELA DELE mostra, e só por isso:
   * a visão ENVIADA (`sentVision`, sem as paredes da sala secreta, com o
   * pincel), o explorado e o cômodo lembrado; fora do preto da zona e fora do
   * teto fechado (os dois chegam desenhados: `concealed` e a silhueta).
   * Nada de `inHiddenPlace`/`inSecretRoom`/`inUnseenComodo`, nem da visão da
   * autoridade: são do host, e a sala secreta atrás da porta aberta — que a
   * visão enviada mostra como vista — viraria o único sinal, no fio e na
   * tela, de que o mestre esconde algo ali.
   */
  const doorSideProbe = (explored?.cell ?? map.grid) * DOOR_EXPLORED_PROBE_CELLS
  const sentRings = vision === authorityVision ? rings : boxRings(vision)
  // O explorado CRU (sem a negação da sala secreta de `isPointExploredOpen`): a memória marca a
  // sala secreta fechada como chão vazio (N3), e é assim que a tela dele a mostra.
  const doorSideKnown = (p: RegionPoint): boolean =>
    !hiddenByZone(p) &&
    !inClosedRoof(p) &&
    (inAnyRing(sentRings, p) || inBrushReveal(p) || (explored !== undefined && isPointExplored(explored, p)) || inKnownComodo(p))
  const portasPorAtravessar = filtered.walls
    .filter((w) => {
      if (w.door === null || w.door.secret === true) return false
      const sides = doorSamples(w, doorSideProbe).slice(1)
      // Porta sem comprimento não tem lados: nada a marcar.
      return sides.length === 2 && !sides.every(doorSideKnown)
    })
    .map((w) => w.id)

  /**
   * GATILHO DE ÁREA. Não revelado não sai de jeito nenhum. Revelado sai só
   * com a MESMA exclusão do perigo (`hazardHiddenByMaster`: sala escondida pelo
   * mestre ou de camada escondida, silhueta de teto fechado, sala tocada por
   * zona oculta) e só se a região saiu neste recorte — o jogador já conhece a
   * área, então a marca não conta nada do que a névoa esconde.
   */
  const gatilhos: PlayerAreaTrigger[] = triggersWithRegions(map)
    .filter(({ trigger, region }) => trigger.revealed && sentRooms.has(region.id) && !hazardHiddenByMaster(region))
    .map(({ trigger, region }) => ({ kind: trigger.kind, points: region.points.map((p) => ({ x: p.x, y: p.y })) }))
  /**
   * VER PELA PORTA ABERTA — a espiada deste jogador, para `PlayerMapView.peek`.
   * Só o prédio que saiu no pacote entra: o id de um prédio engolido por outro
   * teto fechado não atravessa. Sem anel de quem espia (alcance zero), nada
   * saiu pelo cone: não há o que recortar. Anéis POR FICHA (`visionByTokenSent`):
   * com escuro uma ficha tem vários, e `vision[i]` não seria o dela.
   */
  const peekRoofIds = peekRings.length === 0 ? [] : [...peekedRoofIds].filter((id) => sentRooms.has(id))
  const peek: RoofPeek | null =
    peekRoofIds.length === 0 ? null : { roofIds: peekRoofIds, vision: [...peekerIndexes].sort((a, b) => a - b).flatMap((i) => visionByTokenSent[i]) }
  /**
   * A MEMÓRIA DA PLANTA depois deste recorte (`PlayerMapView.plan`): cada tipo
   * de item passa pelo próprio `recallItems` (acima), que decide sozinho o que
   * entra, o que sai e o que a lembrança esquece. A TELA usa a mesma escolha
   * (`recalledList`) sob as regras ricas de sempre (cômodo, cadeado, pino com
   * "quem vê"/marco/escada); o `plan` é o que o chamador guarda para
   * alimentar o próximo recorte como `remembered`.
   */
  const plan: PlanMemory = {
    walls: walls.plan,
    floor: floor.plan,
    regions: regions.plan,
    drawings: drawings.plan,
    markers: markers.plan,
    lines: lines.plan,
    stairs: stairs.plan,
    pins: pins.plan,
    construcoes: construcoes.plan,
  }
  // Só a visão de AGORA: pino que saiu por explorado, lembrado ou por cômodo
  // lembrado leva a barra lembrada, nunca a viva (`marcarTrancasParaJogador`).
  const visiblePinIds = recorte.pins.filter((p) => isVisible(pinPoint(p))).map((p) => p.id)
  return {
    // LISTA BRANCA (análise 18/11, 2.2): só as chaves que `CHAVES_DO_RECORTE` deixa sair.
    map: soChavesDoRecorte(recorte),
    vision: sentVision,
    visibleDoorIds,
    visiblePinIds,
    concealed,
    blocked,
    roofs,
    occupiedRooms,
    occupiedSecretRooms,
    closedSecretRooms: secretRooms.map((r) => ({ id: r.id, points: r.points })),
    openSecretRooms: allSecretRooms.filter((r) => openSecretIds.has(r.id)).map((r) => ({ id: r.id, points: r.points })),
    peek,
    hazards,
    hazardsHere,
    eyes,
    gatilhos,
    rememberedRooms,
    unseenInsideRemembered,
    glimpses: glimpseRects,
    plan,
    portasPorAtravessar,
    ...(olhares.length > 0 ? { olhares } : {}),
    ...(ondas.length > 0 ? { ondas } : {}),
    ...(perguntasCaladas.length > 0 ? { perguntasCaladas } : {}),
  }
}

/**
 * CEGUEIRA: as ondas que os olhos cegos sentem — o centro de cada candidata
 * até o raio normal de algum olho, de centro a centro (a parede não para a
 * onda). Só a posição arredondada, sem repetida, em ordem de posição (y, depois
 * x): a ordem das fichas no mapa não pode ir junto.
 */
function ondasDosOlhosCegos(olhos: readonly Token[], raioNormalDe: (olho: Token) => number, candidatas: readonly Token[]): RegionPoint[] {
  if (olhos.length === 0) return []
  const alcances = olhos.map((olho) => ({ x: olho.x, y: olho.y, r2: raioNormalDe(olho) ** 2 }))
  const vistas = new Set<string>()
  const ondas: RegionPoint[] = []
  for (const ficha of candidatas) {
    if (!alcances.some((o) => (o.x - ficha.x) ** 2 + (o.y - ficha.y) ** 2 <= o.r2)) continue
    const onda = { x: Math.round(ficha.x), y: Math.round(ficha.y) }
    const chave = `${onda.x},${onda.y}`
    if (vistas.has(chave)) continue
    vistas.add(chave)
    ondas.push(onda)
  }
  return ondas.sort((a, b) => a.y - b.y || a.x - b.x)
}

/**
 * A porta como o jogador pode recebê-la: LISTA DO QUE VAI, como `pinForPlayer`.
 * `porEstado` (ESTADO DO MUNDO) fica de fora: o id do estado e os valores que
 * o mestre escreveu ("Maré", "baixa") diriam o que manda na porta e qual valor
 * a abre. O jogador recebe só o efeito, já gravado em `open`/`locked`.
 * `opensFrom` (PORTA DE UM LADO) também: o lado que abre é regra do mestre — o
 * jogador descobre tentando, e quem decide é o host (`net/hostSession.ts`),
 * com a porta do mapa do mestre. `abreCom` já sai antes, em `withoutLock`.
 * `semEspiar` (o mestre não deixa espiar por esta porta) vai, e só como `true`:
 * a tela do jogador esconde o "Espiar pela porta" em vez de oferecer um botão
 * que o host vai recusar. Quem recusa continua sendo o host. A porta que o
 * jogador nunca viu chega por `unseenDoor`, sem o campo, e a secreta sai como
 * parede antes de chegar aqui.
 * `animacao` (PORTA ANIMADA) vai: é só como a porta se mexe ao abrir, e a tela
 * do jogador toca a mesma animação que a do mestre. Não diz nada do outro lado.
 * `cor` (COR DA PORTA) vai pelo mesmo motivo: a tela dele pinta a porta como a
 * do mestre. O cadeado e o contorno vermelho, não: a trancada chega fechada comum.
 */
function doorForPlayer(door: DoorState): DoorState {
  const forPlayer: DoorState = { open: door.open, locked: door.locked, kind: door.kind }
  if (door.secret !== undefined) forPlayer.secret = door.secret
  if (door.semEspiar === true) forPlayer.semEspiar = true
  if (door.animacao !== undefined) forPlayer.animacao = door.animacao
  if (door.cor !== undefined) forPlayer.cor = door.cor
  // FECHADURA: `withoutLock` já a deixou só na trancada e sem o segredo (`fechaduraParaOJogador`).
  if (door.fechadura !== undefined) forPlayer.fechadura = door.fechadura
  return forPlayer
}

/**
 * A luz como o jogador pode recebê-la: LISTA DO QUE VAI, como `doorForPlayer`.
 * `porEstado` (ESTADO DO MUNDO) fica de fora: diria qual estado apaga a luz e
 * com que valor. `locked`/`hidden` são do editor do mestre.
 */
function lightForPlayer(light: Light): Light {
  const forPlayer: Light = { id: light.id, x: light.x, y: light.y, radius: light.radius, color: light.color, intensity: light.intensity }
  if (light.attachedTokenId !== undefined) forPlayer.attachedTokenId = light.attachedTokenId
  // CAMADA: só o id, como na ficha (`tokenForPlayer`).
  if (light.camada !== undefined) forPlayer.camada = light.camada
  // ITEM QUE ILUMINA: o "crepita como fogo" treme também na tela dele.
  if (light.crepita === true) forPlayer.crepita = true
  return forPlayer
}

/**
 * A região como o jogador pode recebê-la: só o que a tela dele desenha.
 * `data` (dado livre do mestre, ex.: o `endereco` de cada cômodo), `tag` (o
 * rótulo que o mestre dá à região, que nomeia a área no aviso de gatilho) e
 * `locked` (trava do editor) ficam no mestre — nada em `player/` nem em
 * `pixi/` os lê. `tag` e `data` são obrigatórios no tipo, então saem vazios.
 * A `room` segue para a regra dela logo em seguida no recorte.
 */
function regionForPlayer(region: Region): Region {
  const { data: _data, tag: _tag, locked: _locked, ...drawn } = region
  return { ...drawn, tag: '', data: {} }
}

/**
 * GRADE DE PRISÃO (`Wall.grade`, Meio-Termo): é desenho da JANELA (vê e não
 * passa) numa parede sem porta. Fora disso a grade não tem o que desenhar e
 * não sai — inclusive no pedaço de porta secreta, que já chega sem `janela`
 * (`secretDoorAsWall`). Só `true` atravessa. Mesma referência quando não há o que tirar.
 */
function gradeSoNaJanela(wall: Wall): Wall {
  if (!('grade' in wall) || (wall.grade === true && wall.janela === true && wall.door === null)) return wall
  const { grade: _grade, ...semGrade } = wall
  return semGrade
}

function wallWithPlayerDoor(wall: Wall): Wall {
  return wall.door === null ? wall : { ...wall, door: doorForPlayer(wall.door) }
}

/**
 * CARAVANA NO MAPA-MUNDI (`lib/caravan.ts`). O grupo é UMA ficha só:
 * - a visão sai do ponto da caravana (as fichas do grupo são postas nele antes
 *   do recorte, então ficha esquecida longe dali não enxerga nada por conta própria);
 * - todas as fichas de jogador que o recorte entregaria viram a caravana — a
 *   própria inclusive. Nome, foto, vida, condições, mochila e id de cada uma
 *   ficam no mestre; o jogador não arrasta nada aqui, quem move é o mestre.
 * Todo o resto (névoa, zona oculta, sala secreta, nome da cena) é a regra de sempre.
 */
function filterWorldMapForGroup(
  map: MapData,
  viewers: readonly GroupViewer[],
  explored?: Exploration,
  seenDoors?: ReadonlyMap<string, DoorState>,
  watchTargets?: ReadonlySet<string>,
  only: PlayerOnlyView = {},
): PlayerMapView {
  const { worldMap: _worldMap, ...plain } = map
  const party = watchTargets ?? new Set(viewers.flatMap((viewer) => viewer.tokenIds))
  const members = caravanMembers(map, party)
  const at = caravanPoint(members)
  // `only` segue adiante: "QUEM VÊ" de cada pino e o resto do que é só deste
  // jogador valem no mapa-mundi como em qualquer cena.
  // Caravana só existe dentro do Continente (`setWorldMap`): o mapa do jogador
  // sai Continente mesmo de cena salva antes do campo existir.
  // O céu do mapa-mundi antigo (sem `continente`) é o dele, com a marca que `plain` perdeu (`ceuDoMundi`) — e só do chão do recorte.
  if (at === null) {
    const view = recorteDoGrupo(plain, viewers, explored, seenDoors, watchTargets, only, true)
    return { ...view, map: { ...view.map, worldMap: true, continente: true } }
  }
  const memberIds = new Set(members.map((t) => t.id))
  const stacked: MapData = { ...plain, tokens: map.tokens.map((t) => (memberIds.has(t.id) ? { ...t, x: at.x, y: at.y } : t)) }
  const view = recorteDoGrupo(stacked, viewers, explored, seenDoors, watchTargets, only, true)
  const caravanSent = view.map.tokens.some((t) => memberIds.has(t.id))
  const others = view.map.tokens.filter((t) => !memberIds.has(t.id))
  // A caravana é pino na cor neutra da mesa: ela não é de jogador nenhum.
  const tokens = caravanSent ? [{ ...caravanTokenFor(members, at), pino: SIGNAL_NEUTRAL_COLOR }, ...others] : others
  // CAMADAS DE NOVO, sobre o pacote com a caravana: a ficha que virou caravana
  // levava a camada dela, e a livre sem item no pacote não vai (`livresNoPacote`).
  const comCaravana: MapData = { ...view.map, worldMap: true, continente: true, tokens }
  const { camadasDoJogador: _antesDaCaravana, ...trocado } = comCaravana
  const camadasDoJogador = camadasDoJogadorDoMapa(map, livresNoPacote(trocado))
  return { ...view, map: camadasDoJogador === undefined ? trocado : { ...trocado, camadasDoJogador } }
}

/** MAPA POR ANDARES: o que o jogador guarda de um andar onde NÃO está agora. */
export interface FloorMemoryView {
  map: MapData
  /** Zonas ocultas ativas do andar (só a geometria), para pintar preto por cima. */
  concealed: RegionPoint[][]
}

/**
 * MAPA POR ANDARES — o recorte de um andar onde o jogador já esteve e não está
 * agora: o mesmo recorte de sempre com um grupo VAZIO. Sem ninguém olhando, não
 * há visão; sobra só a planta estática que `explored` e `seenDoors` (a memória
 * DELE, somente leitura) já conhecem. Toda ficha — dele, de colega, do mestre —
 * fica de fora: ficha exige visão, e ninguém dele está lá. Teto de prédio fica
 * fechado, zona oculta e sala secreta continuam escondidas. `only` leva o
 * "QUEM VÊ" dos pinos (`pinAudiences` + `playerId`): pino escolhido só para
 * outro jogador não sai nem pela memória do andar.
 *
 * PISOS NA MESMA CENA: sem ninguém olhando, o recorte é sempre o TÉRREO
 * (`pisoDoGrupo` de grupo vazio). `explored` e `seenDoors` têm de ser a memória
 * do térreo: a de outro piso recortaria o térreo pelo que ele viu em cima.
 */
export function filterFloorMemory(
  map: MapData,
  explored: Exploration,
  seenDoors: ReadonlyMap<string, DoorState>,
  only: PlayerOnlyView = {},
): FloorMemoryView {
  const view = filterMapForGroup(map, [], explored, seenDoors, undefined, only)
  return { map: view.map, concealed: view.concealed }
}

/**
 * TERRENO ALTO — como olham os olhos de OUTRO piso (`vistaDeOutroPiso`):
 * `obstaculos` são as paredes que seguram o olhar (de cima para baixo, as do
 * piso de quem olha; de baixo para cima, as do piso de cima), e `cobre` diz o
 * que o chão do piso de quem olha esconde por cima.
 */
export interface OlharDeCima {
  readonly obstaculos: Segment[]
  readonly cobre: ((p: RegionPoint) => boolean) | null
}

/** TERRENO ALTO: o recorte de um piso visto de outro — o que vai ao jogador. */
export interface VistaDeOutroPiso {
  map: MapData
  vision: RegionPoint[][]
  concealed: RegionPoint[][]
}

/** O que é DESTE jogador e vale no recorte de outro piso. Memória não entra: de lá, só o que ele vê agora. */
export type SoDoJogadorNoOutroPiso = Pick<PlayerOnlyView, 'pinAudiences' | 'playerId' | 'secretReveals' | 'discoveredSecretRooms' | 'oneWayExits' | 'barras' | 'formas' | 'pastilhas'> & {
  /** A posse da mesa: com `playerId`, a ficha de colega sai com a marca dele e, no Continente, com a cor do pino (como em `filterMapForPlayer`). */
  ownership?: Record<string, string[]>
  companions?: CompanionMarks
}

/** Prefixo do olho de mentira (`vistaDeOutroPiso`): nenhum id do mapa começa com NUL. */
const OLHO_DE_OUTRO_PISO = '\u0000olho-de-outro-piso:'
/** O guarda não reage a olho de outro piso: ninguém vigiado. */
const NINGUEM_VIGIADO: ReadonlySet<string> = new Set()

/** O raio de cada olho de mentira é o da ficha de verdade dele, com a marca do período (a noite) preservada. */
function raioPelaFichaDeVerdade(raio: VisionRadius, deVerdade: ReadonlyMap<string, string>): VisionRadius {
  if (typeof raio === 'number') return raio
  const porFicha = (tokenId: string): number => raio(deVerdade.get(tokenId) ?? tokenId)
  const periodo = periodoDoRaio(raio)
  return periodo === undefined ? porFicha : raioDoPeriodo(porFicha, periodo)
}

/**
 * TERRENO ALTO — o piso `piso` como o veem as fichas `olhos`, que estão em
 * OUTRO piso (o jogador em cima da muralha olhando o reino; o de baixo olhando
 * a muralha). UMA regra de névoa só, como `espiadaPeloPino`: o recorte de
 * sempre, com um olho de mentira no ponto de cada ficha, no piso olhado, e a
 * regra de olhar de `olhar` (`recorteDoGrupo` com `deCima`). Sem memória:
 * nada explorado nem porta lembrada entra, e nada daqui volta para a memória
 * de ninguém. Os olhos de mentira não saem. Mapa-múndi ou sem olho: `null`.
 */
export function vistaDeOutroPiso(
  mapaInteiro: MapData,
  piso: number,
  olhos: readonly Token[],
  raio: VisionRadius,
  olhar: OlharDeCima,
  only: SoDoJogadorNoOutroPiso = {},
): VistaDeOutroPiso | null {
  if (olhos.length === 0 || isWorldMap(mapaInteiro)) return null
  const deVerdade = new Map<string, string>()
  const fantasmas = olhos.map((olho) => {
    const id = `${OLHO_DE_OUTRO_PISO}${olho.id}`
    deVerdade.set(id, olho.id)
    return comPiso<Token>({ id, characterId: null, name: '', x: olho.x, y: olho.y, size: olho.size, image: null }, piso)
  })
  const comOlhos: MapData = { ...mapaInteiro, tokens: [...mapaInteiro.tokens, ...fantasmas] }
  const viewers: GroupViewer[] = [{ tokenIds: fantasmas.map((t) => t.id), visionRadius: raioPelaFichaDeVerdade(raio, deVerdade) }]
  const { ownership, companions, ...doJogador } = only
  const marcas: Pick<PlayerOnlyView, 'companionOf' | 'pinoOf'> =
    ownership === undefined
      ? {}
      : {
          ...(doJogador.playerId === undefined ? {} : { companionOf: companionsByToken(ownership, doJogador.playerId, new Set(ownership[doJogador.playerId] ?? []), companions) }),
          pinoOf: coresDosPinos(mapaInteiro, ownership),
        }
  const view = recorteDoGrupo(comOlhos, viewers, undefined, undefined, NINGUEM_VIGIADO, { ...doJogador, ...marcas }, false, olhar)
  return { map: { ...view.map, tokens: view.map.tokens.filter((t) => !deVerdade.has(t.id)) }, vision: view.vision, concealed: view.concealed }
}

/**
 * Folga, em casas, de "a ficha lá em cima está na visão de quem está
 * embaixo": a visão dele para na face da muralha, e quem está em cima pisa
 * no meio dela, até uma casa além da face.
 */
const FOLGA_DE_CIMA_CASAS = 1

/**
 * TERRENO ALTO: as fichas do recorte do piso de cima (`vistaDeOutroPiso` com
 * as paredes do piso de cima segurando o olhar) que a visão `visao` do
 * jogador, no piso dele, alcança — com a folga de uma casa além do raio da ficha.
 */
export function fichasNaVisaoDeBaixo(tokens: readonly Token[], visao: readonly RegionPoint[][], grid: number): Token[] {
  return tokens.filter((t) => {
    const folga = (Math.max(0, t.size) * grid) / 2 + FOLGA_DE_CIMA_CASAS * grid
    return visao.some((ring) => inOrOnRing({ x: t.x, y: t.y }, ring, folga))
  })
}

/**
 * MINHAS FICHAS EM OUTRAS CENAS — uma ficha do jogador numa cena que ele não
 * está vendo agora. Vai pela rede: só o id, o nome que o DONO lê e o nome da
 * Sala onde ela está ('' = sem Sala, ou Sala cujo nome o jogador não pode
 * ler). Nunca a cena (nome ou id) nem a posição.
 */
export interface OwnTokenElsewhere {
  tokenId: string
  name: string
  room: string
}

/**
 * As fichas do jogador no RECORTE `view` de uma cena, com a Sala de cada uma.
 * Lê só o que já saiu de `filterMapForPlayer`: ficha que o mestre escondeu
 * (oculta, camada Fichas escondida) não está no recorte e não entra; Sala
 * secreta, oculta, sob teto fechado ou ainda desconhecida não saiu nas regiões,
 * e nome escondido chega vazio — então nada aqui diz mais do que o jogador
 * veria se olhasse por esta ficha. Sala dentro de Sala: vale a menor.
 */
export function ownTokensInView(view: PlayerMapView, ownedIds: readonly string[]): OwnTokenElsewhere[] {
  const owned = new Set(ownedIds)
  const namedRooms = view.map.regions.flatMap((r) => (r.room !== undefined && r.room.name !== '' && isUsablePolygon(r.points) ? [{ points: r.points, name: r.room.name }] : []))
  return view.map.tokens
    .filter((t) => owned.has(t.id))
    .map((t) => {
      const point = { x: t.x, y: t.y }
      let room = ''
      let roomArea = Number.POSITIVE_INFINITY
      for (const r of namedRooms) {
        if (!pointInPolygonInclusive(point, r.points) || pointOnPolygonBorder(point, r.points)) continue
        const area = Math.abs(signedArea(r.points))
        if (area >= roomArea) continue
        roomArea = area
        room = r.name
      }
      return { tokenId: t.id, name: t.name, room }
    })
}

/** O host vê o mapa inteiro, inclusive itens ocultos. */
export function filterMapForHost(map: MapData): MapData {
  return map
}

/** ALARME PARA VÁRIAS CENAS como o host o guarda: o texto e as cenas escolhidas pelo mestre. */
export interface SceneAlarm {
  id: string
  text: string
  sceneIds: readonly string[]
}

/**
 * O alarme como o jogador pode recebê-lo: só quem está AGORA numa das cenas
 * escolhidas (`sceneId` é a cena da ficha dele), e só `id` e `text` — nunca a
 * lista de cenas, que diria ao jogador que as outras existem. Sem cena
 * (`null`), outra cena ou sem alarme: `null`, e nada sai.
 */
export function alarmForPlayer(alarm: SceneAlarm | null, sceneId: string | null): { id: string; text: string } | null {
  if (alarm === null || sceneId === null || !alarm.sceneIds.includes(sceneId)) return null
  return { id: alarm.id, text: alarm.text }
}

/**
 * Folga de meia casa no alcance de "ler a N casas": a ficha na casa vizinha em
 * DIAGONAL (√2 ≈ 1,41 casa do pino) lê a 1 casa; a duas casas em linha reta, não.
 */
const PIN_READ_SLACK_CELLS = 0.5

/** Uma ficha do jogador com o anel de visão DELA (da autoridade, não o enviado). */
interface PinReader {
  readonly x: number
  readonly y: number
  /** O piso da ficha: o alcance pelo objeto só conta objeto do mesmo piso. */
  readonly piso?: number
  readonly sight: readonly BoxedRing[]
}

/**
 * O jogador pode ler este pino agora? Pino sem `lerDePerto` (inclusive valor
 * fora da forma) lê de onde vier, como sempre. Com ele, precisa de UMA ficha
 * própria que esteja a até N casas do pino E o enxergue agora pelo próprio
 * anel (fora de zona oculta) — explorado não basta
 * (o "Revelar planta" marca tudo) e parede no meio não deixa ler. Grade
 * inválida nunca libera: na dúvida, o texto fica no host.
 *
 * ALCANCE PELO OBJETO (caça de 12/11/2026, J9, nota do escritor B): o pino no
 * meio de um objeto grande que barra a passagem (a torre) se lê de quem encosta
 * no objeto, com a mesma régua de N casas medida até o contorno dele.
 * `pelosObjetos` lê os MESMOS objetos que o recorte entrega: objeto escondido
 * do jogador não conta. Enxergar o pino pelo anel continua obrigatório.
 */
function canReadPin(
  pin: Pin,
  readers: readonly PinReader[],
  grid: number,
  hiddenByZone: (point: RegionPoint) => boolean,
  pelosObjetos?: AlcancePeloObjeto,
): boolean {
  if (!isPinReadDistance(pin.lerDePerto)) return true
  if (!Number.isFinite(grid) || grid <= 0) return false
  const point = { x: pin.x, y: pin.y }
  if (hiddenByZone(point)) return false
  const reach = (pin.lerDePerto + PIN_READ_SLACK_CELLS) * grid
  const perto = (r: PinReader): boolean => Math.hypot(r.x - pin.x, r.y - pin.y) <= reach || (pelosObjetos !== undefined && pelosObjetos(r, point, reach))
  // A MESMA ficha: perto E enxergando pelo anel dela. Com o anel somado de
  // todas, a ficha colada atrás da parede "leria" pelo olho do cão a 5 casas.
  // O pincel da zona não conta: ele mostra a casa, não põe o olho da ficha lá.
  return readers.some((r) => perto(r) && inAnyRing(r.sight, point))
}

/**
 * ESPIAR — o "olho" posto em cima do pino par: uma ficha de mentira, dona de
 * um dono de mentira. Os ids começam com um caractere de controle que nenhum
 * id do app (uuid, texto do mestre) tem, então não colidem com nada do mapa.
 */
const OLHO_ID = '\u0000olho-espiar'
const OLHO_DONO = '\u0000espiar'
/** Parede a até esta distância da borda do que se vê conta como vista: é ela que faz a borda. */
const ESPIADA_BORDA_PX = 2
/** Passo das amostras ao longo da parede, em frações de casa. */
const ESPIADA_PASSOS_POR_CASA = 10

/** Distância do ponto ao segmento. */
function distanceToSegment(p: RegionPoint, a: RegionPoint, b: RegionPoint): number {
  const dx = b.x - a.x
  const dy = b.y - a.y
  const len2 = dx * dx + dy * dy
  const t = len2 === 0 ? 0 : Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / len2))
  return Math.hypot(p.x - (a.x + t * dx), p.y - (a.y + t * dy))
}

/** Dentro do anel, ou colado na borda dele. */
function inOrOnRing(p: RegionPoint, ring: RegionPoint[], tolerance: number): boolean {
  if (ring.length < 3) return false
  if (pointInRing(p, ring)) return true
  return ring.some((a, i) => {
    const b = ring[(i + 1) % ring.length]
    return b !== undefined && distanceToSegment(p, a, b) <= tolerance
  })
}

/**
 * Os trechos da parede (já relativa ao olho e cortada no raio) que tocam o que
 * se vê. Uma parede que atravessa o raio atrás de outra só sai no pedaço que o
 * olho alcança — senão o recorte desenharia a planta do que está escondido.
 */
function wallRunsSeen(seg: EspiadaParede, seen: (p: RegionPoint) => boolean, step: number): EspiadaParede[] {
  const len = Math.hypot(seg.x2 - seg.x1, seg.y2 - seg.y1)
  const n = Math.max(1, Math.ceil(len / step))
  const runs: EspiadaParede[] = []
  let start: RegionPoint | null = null
  let last: RegionPoint | null = null
  for (let i = 0; i <= n; i += 1) {
    const t = i / n
    const p = { x: seg.x1 + t * (seg.x2 - seg.x1), y: seg.y1 + t * (seg.y2 - seg.y1) }
    if (seen(p)) {
      if (start === null) start = p
      last = p
      continue
    }
    if (start !== null && last !== null && last !== start) runs.push({ x1: start.x, y1: start.y, x2: last.x, y2: last.y })
    start = null
    last = null
  }
  if (start !== null && last !== null && last !== start) runs.push({ x1: start.x, y1: start.y, x2: last.x, y2: last.y })
  return runs
}

/** O que a cena de LÁ impõe à espiada (`espiadaPeloPino`). */
export interface EspiadaLimites {
  /** Raio de visão, em px, de quem espia se estivesse na cena de lá. */
  visao: number
  /** Ids das fichas com dono (jogador): ficam fora do recorte. */
  comDono: ReadonlySet<string>
}

/**
 * ESPIAR PELA PASSAGEM — o recorte do outro lado, visto de cima do pino `par`
 * até `casas` casas (cortado na faixa de `lib/espiar.ts`).
 *
 * UMA regra de névoa só: o recorte sai de `filterMapForPlayer` com um olho de
 * mentira no pino par, dono único de tudo — a ficha do jogador que estiver lá
 * não dá visão a mais, e tudo o que o recorte comum esconde (parede, zona
 * oculta, sala secreta, teto fechado, ficha oculta ou secreta, camada
 * escondida) fica escondido aqui também. Sem memória: nada de explorado nem
 * porta lembrada entra, e nada sai daqui para a memória de ninguém.
 *
 * Depois, o que vai pela rede é só geometria RELATIVA ao par e pontos
 * coloridos: nem nome ou id de cena, mapa, ficha, pino ou zona. Tudo cortado no
 * círculo do raio — a planta do mapa comum vai inteira, a daqui não.
 *
 * O raio é o MENOR entre o "Dá vista" do pino e `limites.visao` — o raio que
 * quem espia teria estando LÁ ("Visão nesta cena", fator de visão, noite na
 * cena externa). Espiar nunca vê mais longe do que chegar veria. Visão que não
 * é número positivo vira raio 0: nada.
 *
 * Ficha com dono (`limites.comDono`) não sai: jogador em outra cena não tem a
 * posição nem a cor (que diz de quem é) entregues a quem espia.
 */
export function espiadaPeloPino(map: MapData, par: Pin, casas: number, limites: EspiadaLimites): Espiada {
  const grid = map.grid
  const visao = Number.isNaN(limites.visao) ? 0 : Math.max(0, limites.visao)
  const raio = Math.min(clampDaVista(casas) * grid, visao)
  // PISOS: o olho fica no piso do par. O recorte só leva o piso do olho, então
  // o alçapão do 1º piso mostra o 1º piso — nada do térreo nem do de cima.
  const olho = comPiso<Token>({ id: OLHO_ID, characterId: null, name: '', x: par.x, y: par.y, size: 1, image: null }, pisoDe(par))
  const view = filterMapForPlayer({ ...map, tokens: [...map.tokens, olho] }, OLHO_DONO, { [OLHO_DONO]: [OLHO_ID] }, raio)
  const rel = (p: RegionPoint): RegionPoint => ({ x: p.x - par.x, y: p.y - par.y })
  const inCircle = (p: RegionPoint) => Math.hypot(p.x, p.y) <= raio + ESPIADA_BORDA_PX
  // Todo anel sai CORTADO no círculo — o que vai pela rede, e não só o desenho.
  const cutRings = (rings: readonly RegionPoint[][]): RegionPoint[][] =>
    rings.flatMap((ring) => {
      const cut = clipRingToCircle(ring.map(rel), raio)
      return cut === null ? [] : [cut]
    })

  // Sem suposição de ordem: o anel do olho (que só existe se a camada de
  // fichas de lá estiver à vista) já cabe no raio, e as células que o pincel
  // do mestre revelou, no MAPA INTEIRO, passam pelo mesmo corte.
  const vision = cutRings(view.vision)
  const seen = (p: RegionPoint) => vision.some((ring) => inOrOnRing(p, ring, ESPIADA_BORDA_PX))
  const step = grid / ESPIADA_PASSOS_POR_CASA

  const walls: Espiada['walls'] = []
  const doors: Espiada['doors'] = []
  for (const w of view.map.walls) {
    const a = rel({ x: w.x1, y: w.y1 })
    const b = rel({ x: w.x2, y: w.y2 })
    const clipped = clipSegmentToCircle({ x1: a.x, y1: a.y, x2: b.x, y2: b.y }, raio)
    if (clipped === null) continue
    const runs = wallRunsSeen(clipped, seen, step)
    if (w.door === null) {
      walls.push(...runs)
      continue
    }
    // Porta é peça curta: sai inteira (o trecho no raio) se o olho alcança algum pedaço dela.
    if (runs.length > 0) doors.push({ ...clipped, open: w.door.open })
  }

  const tokens = view.map.tokens
    .filter((t) => t.id !== OLHO_ID && !limites.comDono.has(t.id))
    .map((t) => ({ t, p: rel({ x: t.x, y: t.y }) }))
    // O pincel também deixa ver ficha longe daqui: só o que está no círculo.
    .filter(({ p }) => inCircle(p))
    .map(({ t, p }) => ({ x: p.x, y: p.y, size: t.size, color: selectedTokenColor(t) ?? `#${TOKEN_COLOR_DEFAULT.toString(16).padStart(6, '0')}` }))

  return {
    raio,
    grid,
    vision,
    walls,
    doors,
    tokens,
    concealed: cutRings(view.concealed),
    // NUNCA `view.roofs`: aquele traz todo teto fechado do mapa, sem olhar a
    // névoa — no recorte comum ele não vai pela rede, só alimenta o
    // `forgetInside`. A silhueta que o jogador pode ver é a da Sala que saiu em
    // `view.map.regions` (contorno conhecido, `room.roof` só com teto fechado
    // para este olho) — a mesma regra que pinta o teto em `player/PlayerView.tsx`.
    roofs: cutRings(view.map.regions.filter((r) => roomHasRoof(r.room) && r.points.length >= 3).map((r) => r.points)),
  }
}

/**
 * O pino como o jogador pode recebê-lo. Sai SEMPRE numa cópia:
 * - `image` só em data URL (`isPlayerSafePinImage`) — nunca um caminho do
 *   disco do mestre;
 * - `destino` (pino de viagem) NUNCA: o id da cena de destino e o do pino par
 *   diriam ao jogador que a outra cena existe, antes de o mestre deixar passar.
 * - `passagem` VAI, de propósito: o cartão do jogador precisa saber se oferece
 *   "Passar", "Pedir para passar" ou "Está trancada". O modo diz como a porta
 *   se comporta, não para onde ela leva. O `mudo` do trancado vai pelo mesmo
 *   motivo (oferecer ou não "Pedir ao mestre").
 * - `motivo` VAI só com a passagem trancada (`blockReasonOf`): "Desabou" diz
 *   o que a porta é agora, e nada da outra cena.
 * - `semVolta` (pino de uma saída) e `escolhas[].soIda` (encruzilhada) VÃO
 *   só quando o host marcou a saída em `oneWay`: dizem que não há volta por
 *   ali, nunca para onde se vai.
 * - `escolhas[].passagem` (MODO POR SAÍDA) VAI só quando o modo da saída
 *   difere do pino: diz se aquela porta abre, pede ou está trancada — nada
 *   da outra cena. `mudo` vai também quando alguma saída é trancada.
 * - `abreCom` NUNCA (CHAVE ABRE PORTA): o jogador não descobre que pinos uma
 *   chave abre. Em troca, `chave` — o nome do item que ELE já carrega — sai só
 *   no pino trancado que uma ficha dele, encostada, abre (`ownTokens`: as
 *   fichas dele, com a mochila do mapa do mestre).
 * - `presoA` NUNCA: o id da ficha que o pino acompanha é do mestre. O jogador
 *   vê o pino andar (x/y já chegam no lugar novo), não a ligação.
 * - `portaLigada` (alavanca) NUNCA: a porta ligada pode estar em outra sala,
 *   atrás da névoa, e o id dela diria que ela existe. O jogador recebe o tipo
 *   `alavanca` (o cartão oferece "Puxar") e vê a porta mexer só se ela estiver
 *   no recorte dele.
 * - `minigame` NUNCA, nem a `portaLigada` dele: o tipo `minigame` vai (o
 *   cartão avisa que há um desafio), mas NPC, fala, lago, música, prêmio e
 *   consequência são do mestre — chegam só no convite, aos jogadores chamados.
 *   Em troca vai `minigameVisivel`, montado AQUI: só o jogo e como ele começa
 *   (o cartão oferece "Pescar" ou avisa que o mestre chama) e, só no fogo,
 *   quem pede ajuda e a fala do pedido (o cartão a mostra).
 * - `soMarco` quando `known` é falso: o pino só chegou por ser marco, e a
 *   passagem por ele não vale daqui.
 * - `nome` (o "Nome do local", título do painel da revelação) VAI só junto
 *   com a descrição: pino longe chega sem texto e, portanto, sem nome.
 * - `passe` (o item e as fichas que abrem a catraca) NUNCA: diria o que abre
 *   a passagem e quem já pode passar. Quem confere é o host, na ficha do
 *   mapa do mestre (`net/hostSession.ts`).
 * - `semHaste` ("só o círculo") VAI, e só `true`: é a forma do pino, e o
 *   jogador desenha e toca o pino com o mesmo renderer e o mesmo `findPinAt`
 *   do mestre. Não diz nada da cena.
 * - `cor` e `escala` (fatia 14) VÃO, só hex válido e só escala na faixa: o
 *   mesmo motivo do `semHaste`.
 */
function pinForPlayer(
  pin: Pin,
  ownTokens: readonly Token[],
  grid: number,
  readable: boolean,
  known: boolean,
  oneWay?: ReadonlySet<string>,
  pelosObjetos?: AlcancePeloObjeto,
): Pin {
  // LISTA DO QUE VAI, e não "copia tudo e apaga o que não pode": campo que o
  // arquivo trouxer e o app não conhece (versão futura, edição à mão) não
  // chega ao jogador por descuido (revisão de segurança, 22/09). `destino`,
  // `rotulo` e `saidas` ficam de fora — o destino de cada saída diria que a
  // outra cena existe —, e `passe` também (a lista de quem tem passe).
  // `marco` e `lerDePerto` também: são regra do host.
  // `nome` vai pela mesma porta da descrição (`readable`): o jogador lê o
  // título do local só quando lê o texto (teste em `fogFilter.pinoNome.test.ts`).
  // `colecao` também: a frase inteira é do mestre; o jogador recebe o
  // progresso DELE pela mensagem `colecoes` do host.
  // Pino "só de perto" com a ficha longe sai vazio e marcado `longe`.
  const forPlayer: Pin = {
    id: pin.id,
    x: pin.x,
    y: pin.y,
    kind: pin.kind,
    description: readable ? pin.description : '',
    image: readable && isPlayerSafePinImage(pin.image) ? pin.image : null,
  }
  // Só texto não vazio atravessa: valor torto de arquivo editado à mão fica no host.
  if (readable && typeof pin.nome === 'string' && pin.nome.trim() !== '') forPlayer.nome = pin.nome
  if (!readable) forPlayer.longe = true
  if (!known) forPlayer.soMarco = true
  // Ícone: o cartão e o mapa do jogador desenham o símbolo, então ele vai —
  // mas só um dos nomes conhecidos (texto livre de arquivo editado à mão não
  // atravessa) e nunca no pino de viagem, que desenha a passagem.
  if (pin.kind !== 'viagem' && isPinIcon(pin.icon)) forPlayer.icon = pin.icon
  // Só o círculo: o mapa do jogador tira a haste igual ao do mestre. Só `true`
  // atravessa — valor torto de arquivo editado à mão fica no host.
  if (pin.semHaste === true) forPlayer.semHaste = true
  // Cor e tamanho (fatia 14): forma do pino, como o "só o círculo". Só valor
  // válido atravessa; o renderer do jogador ainda limita o que chega.
  const cor = normalizarCorDoPino(pin.cor)
  if (cor !== undefined) forPlayer.cor = cor
  if (isPinEscala(pin.escala) && pin.escala !== 1) forPlayer.escala = pin.escala
  // O giro do selo do desafio (21/11/2026): forma, como a escala. Só número finito e só no selo.
  if (pin.kind === 'minigame' && typeof pin.anguloDoSelo === 'number' && Number.isFinite(pin.anguloDoSelo) && pin.anguloDoSelo !== 0) forPlayer.anguloDoSelo = pin.anguloDoSelo
  if (pin.locked !== undefined) forPlayer.locked = pin.locked
  if (pin.hidden !== undefined) forPlayer.hidden = pin.hidden
  if (pin.secret !== undefined) forPlayer.secret = pin.secret
  if (pin.passagem !== undefined) forPlayer.passagem = pin.passagem
  // CAMADA: só o id, como na ficha (`tokenForPlayer`).
  if (pin.camada !== undefined) forPlayer.camada = pin.camada
  // TRANSIÇÃO ESPECIAL: só do pino de viagem e só com id na forma certa (a do
  // pacote de animações também passa). Diz qual animação toca, nada da outra cena.
  if (pin.kind === 'viagem') {
    const transicao = parseTransicao(pin.transicao)
    if (transicao !== undefined) forPlayer.transicao = transicao
  }
  // ANIMAÇÃO DO CENÁRIO: só do pino "!" que o jogador lê e cuja imagem foi junto
  // (longe ou com imagem barrada, não há o que animar).
  if (pin.kind === 'exclamacao' && forPlayer.image !== null) {
    const cenario = parseCenario(pin.cenario)
    if (cenario !== undefined) forPlayer.cenario = cenario
  }
  // Escada: o id da ESCADA desta cena, que o jogador já recebe — é por ele que
  // o toque na escada acha o pino. Só chega aqui pino de escada que saiu.
  if (pin.escadaId !== undefined) forPlayer.escadaId = pin.escadaId
  // Pino trancado MUDO: a marca vai, para o cartão não oferecer "Pedir ao
  // mestre" que o host recusaria. Em qualquer outro modo ela não diz nada e
  // fica de fora (sobra de quando o pino era trancado).
  // MODO POR SAÍDA: a saída trancada numa encruzilhada que não é trancada
  // também precisa da marca — o cartão desliga só o botão dela.
  const escolhas = exitLabelsOf(pin)
  const encruzilhada = escolhas.length > 1
  const algumaSaidaTrancada = encruzilhada && escolhas.some((saida) => exitPassageOf(pin, saida.id) === 'trancada')
  if (pin.mudo === true && (passageOf(pin) === 'trancada' || algumaSaidaTrancada)) forPlayer.mudo = true
  // MOTIVO DO BLOQUEIO: só do pino de viagem trancado, e só um valor da lista.
  // Motivo guardado num pino reaberto é plano do mestre para depois — não sai.
  const motivo = blockReasonOf(pin)
  if (motivo !== null) forPlayer.motivo = motivo
  // ESPIAR: "Dá vista" vai, como `passagem` — o cartão precisa oferecer
  // "Espiar", e o número de casas não diz nada do outro lado. Só do pino de
  // viagem e só na forma certa: pino "!" com o campo vindo do disco não espia.
  if (pin.kind === 'viagem' && isDaVista(pin.daVista)) forPlayer.daVista = pin.daVista
  // ENCRUZILHADA: o jogador recebe `escolhas`, montado AQUI (nunca copiado do
  // mestre): por saída, só o id e o rótulo. Pino de uma saída não ganha o
  // campo: o cartão dele é o de sempre, e o recorte também. Placa "só de
  // perto" com a ficha longe: o rótulo é texto da placa e não sai — cada saída
  // vai só com o id e "Saída N", e o jogador ainda consegue pedir a passagem.
  // SÓ IDA: um booleano por saída, e só com o que o HOST mandou marcar
  // (`oneWay`, de `oneWayExitsOf`). `semVolta` gravado no pino do mestre
  // (arquivo editado à mão) não é lido: o recorte é lista do que vai.
  // MODO POR SAÍDA: o modo vai por saída só quando difere do pino — o
  // pacote da encruzilhada de um modo só fica o de sempre. O modo diz se a
  // porta abre, nunca para onde ela leva; vai também de longe da placa, como
  // o `passagem` do pino.
  const soIda = (exitId: string): boolean => oneWay !== undefined && oneWay.has(exitId)
  const modoDoPino = passageOf(pin)
  if (encruzilhada) {
    const visiveis = readable ? escolhas : unreadExitLabels(escolhas)
    forPlayer.escolhas = visiveis.map((saida) => {
      const paraJogador: PinExitLabel = soIda(saida.id) ? { ...saida, soIda: true } : saida
      const modo = exitPassageOf(pin, saida.id)
      return modo !== modoDoPino && isExitPassage(modo) ? { ...paraJogador, passagem: modo } : paraJogador
    })
  }
  if (escolhas.length === 1 && soIda(escolhas[0].id)) forPlayer.semVolta = true
  // ITEM PEGÁVEL: o cartão precisa do nome e de saber se pede ao mestre; o
  // pino de item (entrega 5), também da imagem (referência de mídia, nunca
  // embutida), da descrição, da categoria e da quantidade. Cópia limpa
  // (`itemOfPin`) e pela lista do que vai (`itemParaJogador`): o id do acervo
  // e o preço ficam no host.
  const item = itemOfPin(pin)
  if (item !== null) forPlayer.item = itemParaJogador(item)
  // ALCANCE PELO OBJETO (J9): a ficha que encosta no objeto grande alcança a
  // passagem trancada no meio dele, como no host. `pelosObjetos` lê só os
  // objetos que este recorte entrega (o escondido dele não conta).
  const key = keyForPin(pin, ownTokens.filter((t) => alcancaPino(t, pin, grid, pelosObjetos)))
  if (key !== null) forPlayer.chave = key.item.nome
  // FECHADURA COM SEGREDO: `segredo` (resposta e porta ligada) nunca vai. O
  // jogador recebe `segredoPublico`, montado AQUI a partir do segredo — só a forma e
  // (nos volantes) as casas, e só enquanto ela está fechada. Um `segredoPublico` que viesse no
  // mapa do mestre não é copiado.
  const segredoPublico = publicLockOf(pin)
  if (segredoPublico !== null) forPlayer.segredoPublico = segredoPublico
  // LOJA COM PREÇOS: cada mercadoria sai pela lista do que vai (id, nome,
  // preço, estoque) — campo que o mestre guardar no item não viaja. Pino que
  // não passou pela névoa, zona oculta ou "Quem vê" nem chega aqui. Pino "só
  // de perto" com a ficha longe sai vazio: a banca também não vai.
  const loja = readable ? lojaParaJogador(pin) : null
  if (loja !== null) forPlayer.loja = loja
  // MINIGAME: do desafio sai só o jogo e como ele começa, montados aqui — um
  // `minigameVisivel` gravado no mapa do mestre não é copiado.
  if (pin.kind === 'minigame') forPlayer.minigameVisivel = minigameVisivelDe(pin, readable)
  return forPlayer
}

/**
 * O jogo e a entrada do pino de minigame, pela lista do que vai. Pino sem
 * desafio gravado joga a dança (como o host e o disco já fazem), e a dança
 * sempre começa pelo mestre. Valor torto (mapa montado sem passar pelo disco)
 * cai na dança e no mestre: o cartão nunca oferece começar sozinho por engano.
 */
function minigameVisivelDe(pin: Pin, readable: boolean): MinigameVisivel {
  // O recorte de cada jogo mora no registro (`minigames/registro.ts`): o fogo
  // começa sozinho no selo e leva o pedido de ajuda; a bolha leva a fala e só
  // começa sozinha quando o mestre deixou; selo "só de perto" visto de longe
  // não leva a fala, como não leva a descrição.
  return recorteDoMinigame(pin.minigame, readable)
}

/**
 * CABINE DE TRANSPORTE — a parada diz ao jogador se a cabine está nela.
 * Recebe os pinos que o recorte JÁ mandou (`filterMapForPlayer`): parada que a
 * névoa, a zona oculta, o "Quem vê" ou o segredo esconderam não está na lista,
 * e não ganha nada. Do que a cabine é, sai só `cabine` (`aqui`, `ocupada`,
 * `chamada`, `longe`) — nunca o id, o nome, as outras paradas, onde ela está
 * (a cena de lá diria que a outra cena existe), quem chamou nem quem está
 * dentro. `sceneId` é a cena do jogador na aventura (`null` no mapa solto, que
 * não tem cabine). `ocupadas`: as cabines em que OUTRO jogador embarcou.
 */
export function comCabineParaJogador(
  pins: readonly Pin[],
  sceneId: string | null,
  cabines: readonly CabineDeTransporte[] | undefined,
  ocupadas: ReadonlySet<string> = new Set(),
): Pin[] {
  if (cabines === undefined || cabines.length === 0 || sceneId === null) return [...pins]
  return pins.map((pin) => {
    if (pin.kind !== 'viagem') return pin
    const cabine = cabineNaParada(cabines, sceneId, pin.id, ocupadas)
    return cabine === null ? pin : { ...pin, cabine }
  })
}

/**
 * MINHAS PISTAS — o que do cartão vai para o caderno do jogador: título, texto
 * e foto. LISTA DO QUE VAI, como `pinForPlayer`: nada de posição (a pista
 * sobrevive a sair da sala, e a posição diria onde o pino está depois que a
 * névoa o esconde), nada de id do pino, de cena ou de destino.
 */
export interface PlayerClueContent {
  title: string
  text: string
  image: string | null
}

/**
 * A pista de um pino. Passa SEMPRE por `pinForPlayer` antes, mesmo que quem
 * chama já tenha o recorte: foto em caminho de disco vira `null` aqui também.
 * Cartão sem texto nem foto não é pista (`null`).
 *
 * Quem chama responde por o jogador PODER ver o pino agora: o host só aceita
 * pino que saiu no último recorte da cena onde o jogador está.
 */
export function pinClueForPlayer(pin: Pin): PlayerClueContent | null {
  // A pista não leva chave: sem fichas, `pinForPlayer` não calcula o `chave`.
  const safe = pinForPlayer(pin, [], 0, true, true)
  const text = clampClueText(safe.description.trim())
  if (text === '' && safe.image === null) return null
  return { title: clueTitleFrom(text, CLUE_TITLE_ONLY_IMAGE), text, image: safe.image }
}

/**
 * "ONDE ESTOU": o nome da cena como o jogador pode recebê-lo. Só o nome
 * PÚBLICO que o mestre escreveu para os jogadores, limpo e no teto; sem ele,
 * `undefined` e o snapshot sai sem o campo. Recebe só o `publicName` de
 * propósito: o nome interno da cena (`name`) nem entra aqui, então não tem
 * como sair.
 *
 * Quem chama responde por ser a cena ONDE O JOGADOR ESTÁ (`sceneFor` do host).
 */
export function sceneNameForPlayer(scene: { readonly publicName?: string }): string | undefined {
  return scene.publicName === undefined ? undefined : cleanPublicSceneName(scene.publicName)
}

/**
 * DADO ROLADO NA SALA: o que da rolagem o jogador recebe. A rolagem ESCONDIDA
 * do mestre não existe para ele (`null`). A aberta vai inteira, mas só com os
 * campos que a mesa lê: montada campo a campo, e não por cópia, para que nada
 * que o host viesse a pendurar nela (cena, id de jogador) vá junto ao fio.
 */
export function diceRollForPlayer(roll: HostDiceRoll): DiceRollEntry | null {
  if (roll.hidden === true) return null
  const entry: DiceRollEntry = {
    id: roll.id,
    from: roll.from,
    count: roll.count,
    sides: roll.sides,
    modifier: roll.modifier,
    results: [...roll.results],
    total: roll.total,
    at: roll.at,
  }
  return roll.master === true ? { ...entry, master: true } : entry
}

/**
 * A pista de um texto de Sala. `title` é o nome da Sala COMO O JOGADOR O VÊ
 * (vazio quando oculto; aí a primeira linha do texto nomeia a pista). A nota
 * do mestre nunca passa por aqui: quem chama lê a Sala do recorte.
 */
export function roomClueForPlayer(title: string, text: string): PlayerClueContent | null {
  const clamped = clampClueText(text.trim())
  if (clamped === '') return null
  return { title: clueTitleFrom(title, clueTitleFrom(clamped, CLUE_TITLE_ONLY_IMAGE)), text: clamped, image: null }
}

/**
 * ABALO POR DISTÂNCIA — o que do ponto de origem vai ao jogador que está na
 * cena dele: só o RUMO de 8 pontas (`lib/abalo.ts`), nunca o ponto. É visto da
 * PRÓPRIA ficha do jogador, e só da ficha que o recorte dele leva (mesma
 * camada e mesmo "escondido" de `filterMapForPlayer`): ficha que o mestre
 * escondeu não dá seta, e a ficha de outro jogador nunca serve de referência.
 * Até uma casa de distância, `aqui`. Sem ficha no recorte: `null` (sem seta).
 *
 * Quem chama responde por o jogador ESTAR na cena de `map` e por o mestre ter
 * escolhido a origem: o abalo é um som que ele decidiu fazer ouvir, então a
 * seta vale mesmo com a origem no escuro — é o rumo, e não o lugar.
 */
export function abaloSetaForPlayer(map: MapData, playerId: string, ownership: Record<string, string[]>, origem: RegionPoint): AbaloSeta | null {
  const owned = new Set(ownership[playerId] ?? [])
  const ficha = fichasNaCamadaDoJogador(map).find((t) => owned.has(t.id) && !t.hidden)
  if (ficha === undefined) return null
  return setaDoAbalo({ x: ficha.x, y: ficha.y }, origem, map.grid)
}

/**
 * ENCONTRO MARCADO — a marca "esperando" que este jogador pode receber: só as
 * fichas que JÁ saíram no recorte dele (`view.map.tokens`, depois de névoa,
 * zona oculta, ficha secreta ou escondida e outra cena). Ficha que espera no
 * escuro não ganha marca: a marca diria que ela existe e onde.
 *
 * Só o id vai. Quem ela espera e onde combinou ficam no host: são do dono da
 * ficha e do mestre, não da mesa.
 */
export function waitingTokensForPlayer(view: Pick<PlayerMapView, 'map'>, waitingTokenIds: ReadonlySet<string>): string[] {
  return view.map.tokens.filter((t) => waitingTokenIds.has(t.id)).map((t) => t.id)
}

/**
 * O objeto (cama, baú, mesa) como o jogador pode recebê-lo: a SILHUETA e mais
 * nada. A tela dele pinta o retângulo chapado no lugar do móvel, com o tamanho
 * e a rotação que o mestre deu (`pixi/drawPropSilhouettes.ts`).
 *
 * LISTA DO QUE VAI, no molde de `pinForPlayer`: a versão anterior copiava o
 * objeto inteiro e só apagava a imagem, e com isso a trava de edição do mestre
 * (`locked`) e qualquer campo que o arquivo trouxesse sem o app conhecer
 * chegavam ao jogador. Ficam de fora:
 * - `src`: caminho no disco do mestre — o jogador não tem a imagem;
 * - `linkedMapPath`: diria que existe outro mapa ligado ao objeto;
 * - `locked`, `hidden`, `secret`: estado de edição do mestre (o que está
 *   oculto nem chega aqui: o filtro acima já tirou).
 * `layer` vai porque a tela do jogador também filtra por camada (`visibleProps`).
 */
function propForPlayer(prop: MapData['props'][number], andam: ReadonlyMap<string, 'empurrar' | 'puxar'>): MapData['props'][number] {
  const forPlayer: MapData['props'][number] = {
    id: prop.id,
    x: prop.x,
    y: prop.y,
    width: prop.width,
    height: prop.height,
    src: '',
    linkedMapPath: null,
  }
  if (prop.rotation !== undefined) forPlayer.rotation = prop.rotation
  if (prop.layer !== undefined) forPlayer.layer = prop.layer
  // CAMADA: só o id, como na ficha (`tokenForPlayer`).
  if (prop.camada !== undefined) forPlayer.camada = prop.camada
  // MOBÍLIA DESENHADA: o tipo é o desenho que a tela do jogador pinta por cima
  // da silhueta. Só chega aqui o móvel que ele enxerga (o filtro acima tirou o
  // resto), então o tipo não diz nada que a silhueta na tela já não diga. A
  // aparência, a vista, a curva, a forma, o tecido e o desenho (Meio-Termo) vão
  // junto, pela PORTA ÚNICA de `lib/mobilia.ts`: só o que o desenho sabe pintar.
  Object.assign(forPlayer, mobiliaParaJogador(prop))
  // OBJETO COM RÓTULO OU IMAGEM: só chega aqui objeto que o jogador enxerga
  // (oculto, secreto, sob teto fechado e fora da visão já saíram acima), então
  // o nome e a cópia pequena vão junto dele e de mais nenhum. Passam pela regra
  // de `propPlayerLook.ts`: rótulo aparado e curto, imagem só em data URL.
  const label = propPlayerLabel(prop.playerLabel)
  if (label !== undefined) forPlayer.playerLabel = label
  const image = propPlayerImage(prop.playerImage)
  if (image !== undefined) forPlayer.playerImage = image
  // ITEM NO CHÃO (entrega 5): a tela do jogador desenha a imagem do item e o
  // toque abre o cartão dele. Cópia limpa e pela lista do que vai
  // (`itemParaJogador`): imagem só por referência de mídia — o snapshot nunca
  // carrega a imagem embutida —, sem o id do acervo nem o preço.
  // ESTRELA DO ITEM (17/11/2026): só "algo brilha" — a marca e `itemDoBrilho`,
  // sem nome, imagem, descrição, categoria nem quantidade. O nome chega na
  // resposta do "Pegar"; o item inteiro, na mochila.
  const item = itemDoObjeto(prop)
  if (item !== null && prop.marcaDoItem === 'estrela') {
    forPlayer.marcaDoItem = 'estrela'
    forPlayer.item = itemDoBrilho(item)
  } else if (item !== null) forPlayer.item = itemParaJogador(item)
  // BARRA A PASSAGEM (`lib/obstaculosDeObjeto.ts`): a tela dele planeja o
  // caminho com a mesma escolha do mestre. Só booleano (a travessia não confia
  // no mapa do mestre); do objeto que ele já vê, não conta nada além disso.
  if (typeof prop.barraPassagem === 'boolean') forPlayer.barraPassagem = prop.barraPassagem
  // TAPA A VISÃO (construções, 12/11/2026): a luz e a "Visão" da batalha na tela dele são contadas com o recorte,
  // com a mesma escolha do mestre. Só booleano; da construção que ele já recebe, não conta nada além disso.
  if (typeof prop.tapaVisao === 'boolean') forPlayer.tapaVisao = prop.tapaVisao
  // BAÚ, CAIXA E BARRIL (15/11/2026): só se abre com minigame ("fechado") ou já foi aberto. O conteúdo
  // (itens, moedas, armadilha) nunca vai: o jogador só descobre ao vencer, pelo desfecho do host.
  const abrivel = abrivelParaJogador(prop)
  if (abrivel !== undefined) forPlayer.abrivel = abrivel
  // ESTÁTUAS NO MAPA (01/12): só "esta anda" (e se puxa), da estátua que ele já vê; nada das marcas nem da porta.
  const anda = andam.get(prop.id)
  if (anda !== undefined) forPlayer.empurravel = anda
  return forPlayer
}

/**
 * RUÍDO NO MAPA, o recorte do jogador: o que ele ouve de um ruído em `point`.
 * Só a DIREÇÃO (`lib/noise.ts`), a partir da ficha DELE mais perto do ruído,
 * e só se ela estiver a até `rangePx`. Nunca a posição nem o que o fez — isso
 * nem entra no valor devolvido. As fichas que ouvem são as mesmas que dão
 * visão em `filterMapForPlayer`: dele, não escondidas, com a camada de fichas
 * à mostra. `null` = não ouve (sem ficha, longe, ou ponto/alcance inválido).
 */
export function noiseCueForPlayer(
  map: MapData,
  playerId: string,
  ownership: Record<string, string[]>,
  point: RegionPoint,
  rangePx: number,
): NoiseDirection | null {
  if (!Number.isFinite(point.x) || !Number.isFinite(point.y)) return null
  if (!Number.isFinite(rangePx) || rangePx <= 0) return null
  const owned = new Set(ownership[playerId] ?? [])
  let nearest: Token | null = null
  let nearestDistance = Number.POSITIVE_INFINITY
  for (const token of fichasNaCamadaDoJogador(map)) {
    if (!owned.has(token.id) || token.hidden) continue
    const distance = Math.hypot(token.x - point.x, token.y - point.y)
    if (distance > rangePx || distance >= nearestDistance) continue
    nearest = token
    nearestDistance = distance
  }
  return nearest === null ? null : noiseDirection(nearest, point, map.grid)
}

/**
 * TRANCAS DO JOGADOR numa cena, como a sessão do host as guarda: o lado de
 * cada ferrolho (por id da parede com porta) e os pinos de viagem barrados.
 * Nome de quem trancou não entra aqui: nunca vai a jogador nenhum.
 */
export interface TrancasDaCena {
  ferrolhos: ReadonlyMap<string, LadoDaPorta>
  pinosBarrados: ReadonlySet<string>
}

/**
 * Põe no RECORTE a marca das trancas que ESTE jogador pode saber, depois do
 * `filterMapForPlayer` (e depois de o host lembrar as portas: a marca não
 * entra na memória de portas vistas).
 *
 * - Porta: `ferrolhoDoMeuLado` só se a porta está na visão AGORA, fechada, e
 *   uma ficha dele (do recorte: camada oculta e ficha escondida já saíram)
 *   ALCANÇA a porta do lado do ferrolho — o mesmo critério com que o host
 *   aceita tirá-lo ou abrir. A porta trancada pelo mestre não se distingue
 *   aqui: o recorte nunca traz cadeado (`withoutLock`: a trancada sai fechada
 *   e destrancada). Quem a filtra é o host, que não põe em `trancas` o
 *   ferrolho de porta trancada (`ferrolhoAtivo`, em `net/hostSession.ts`).
 *   Do outro lado a porta sai como sempre — a tentativa de abrir é que conta
 *   a ele que está trancada.
 * - Pino: `barradaDaqui` em pino que já saiu no recorte, e como a porta: o
 *   pino na visão AGORA (`visiblePinIds`) leva a barra de agora; o que saiu só
 *   por explorado (névoa) leva a barra LEMBRADA (`barrasLembradas`, a última
 *   vista por este jogador). Ao vivo na névoa, a marca surgindo ou sumindo
 *   contava a quem está longe que alguém barrou ou chegou por ali. A barra é
 *   desta cena; quem está na cena do outro lado recebe outro mapa e nunca a vê.
 *
 * Sem nenhuma marca a pôr, devolve o MESMO `view.map`.
 */
export function marcarTrancasParaJogador(
  view: PlayerMapView,
  ownTokenIds: ReadonlySet<string>,
  trancas: TrancasDaCena,
  barrasLembradas: ReadonlySet<string>,
): MapData {
  const map = view.map
  if (trancas.ferrolhos.size === 0 && trancas.pinosBarrados.size === 0 && barrasLembradas.size === 0) return map
  const visiveis = new Set(view.visibleDoorIds)
  const fichas = map.tokens.filter((t) => ownTokenIds.has(t.id))
  let mudouParede = false
  const walls = map.walls.map((wall) => {
    const lado = trancas.ferrolhos.get(wall.id)
    const door = wall.door
    if (lado === undefined || door === null || door.open || !visiveis.has(wall.id)) return wall
    // O mesmo critério do host (`fichaDoLadoAlcanca`): só ficha que ALCANÇA a porta conta.
    if (!fichaDoLadoAlcanca(fichas, wall, lado, map.grid)) return wall
    mudouParede = true
    const marcada: DoorState = { ...door, ferrolhoDoMeuLado: true }
    return { ...wall, door: marcada }
  })
  let mudouPino = false
  const pinosAVista = new Set(view.visiblePinIds)
  const pins = map.pins.map((pin) => {
    const barrado = pinosAVista.has(pin.id) ? trancas.pinosBarrados.has(pin.id) : barrasLembradas.has(pin.id)
    if (!barrado) return pin
    mudouPino = true
    const marcado: Pin = { ...pin, barradaDaqui: true }
    return marcado
  })
  if (!mudouParede && !mudouPino) return map
  return { ...map, walls: mudouParede ? walls : map.walls, pins: mudouPino ? pins : map.pins }
}

/**
 * "MOSTRAR AGORA A…": o cartão que o mestre abre na tela de um jogador. É o
 * recorte do cartão, não do mapa: vai o texto INTEIRO e a imagem mesmo com o
 * pino na névoa ou "só de perto" e a ficha longe — mostrar é o mestre
 * entregando a pista de propósito. Por isso mesmo não vai a POSIÇÃO: o pino
 * pode estar numa sala que o jogador nunca viu, e o cartão não diz onde.
 *
 * O pino OCULTO PARA JOGADORES sai também: é a carta escondida na gaveta que
 * o mestre entrega a quem revistou ("Entregar pista…"). Quem decide é sempre
 * o mestre — jogador nenhum consegue pedir um cartão por id.
 *
 * `null` (nada sai):
 * - pino de viagem (e a chegada oculta): o cartão de passagem é do mapa, e
 *   mostrá-lo longe ofereceria passar por onde o jogador não está;
 * - alavanca: o cartão dela é o botão de puxar, que só vale de perto.
 * - minigame: quem chama para o desafio é o mestre, pelo convite.
 *
 * LISTA DO QUE VAI, como em `pinForPlayer`: campo desconhecido não atravessa —
 * nem item, loja, fechadura ou coleção. O nome do local também não: o cartão
 * mostrado não abre a revelação, e o `PinCard` não tem onde levá-lo.
 */
export function pinCardForPlayer(pin: Pin): PinCard | null {
  if (isArrivalOnly(pin)) return null
  if (pin.kind !== 'exclamacao' && pin.kind !== 'interrogacao') return null
  const card: PinCard = {
    id: pin.id,
    kind: pin.kind,
    description: pin.description,
    image: isPlayerSafePinImage(pin.image) ? pin.image : null,
  }
  if (isPinIcon(pin.icon)) card.icon = pin.icon
  return card
}
