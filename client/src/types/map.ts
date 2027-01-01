import type { DocumentoNoMapa, PapelNoChao } from '../documentos/tipos'
import type { SelectionKind } from './tools'
import type { CamadaDoJogador, CamadaId, ModeloDeCamadas } from './mapa/camadas'
import type { Wall } from './mapa/paredes'
import type { LugarNoMapa } from './mapa/lugares'
import type { BaseNoMapa } from './mapa/marinha'
import type { MegaNoMapa } from './mapa/megaestruturas'
import type { Light } from './mapa/luzes'
import type { Poca } from './mapa/pocas'
import type { Plataforma, PlataformaVista } from './mapa/plataformas'
import type { AberturaParaBaixo, LadoDeFora, RetratoDoPredio } from './mapa/vista'
import type { GasDaCena } from './mapa/gas'
import type { RastrosDoMapa } from './mapa/rastros'
import type { RegionPoint } from './mapa/salas'
import type { AlturaDeUmPiso, EscolhaDoTema, TemaDeUmPiso } from './mapa/pisos'
import type { Pin } from './mapa/pinos'
import type { FioDePinos, PinosDoMapa, TrilhaDePinos } from './mapa/pinosDeIntencao'
export type { ChaveDaRegra, JeitoDaLoja, LojaDoMestre, LugarDaLoja, NoticiaDaLoja, PrateleiraDaLoja, RegraEscolhida, VitrineDaLoja } from './mapa/loja'
import type { AreaTrigger, ConcealZone, Conveyor, Hazard, Region } from './mapa/regioesEAreas'
import type { Token } from './mapa/fichas'
import type { Prop } from './mapa/objetos'
import type { Drawing } from './mapa/desenhos'
import type { Stair } from './mapa/escadas'
import type { Agua, FloorPiece, FloorStyle } from './mapa/chaoEAgua'
import type { MapFrame, MapLine, MapMarker, MarcaNoLugar } from './mapa/linhasEMarcas'
import type { EncaixeNaGrade, GridSettings, GridShape, MapScale, MeasurementMode, MovementRules } from './mapa/gradeEMedida'
import type { Desafio } from './mapa/desafios'
import type { AtmosferaNaTela, AtmosferaPorHora } from './mapa/atmosfera'
import type { MundoDaCena } from './mapa/mundo'
import type { AreaDeRaios } from './mapa/raiosNaArea'
import type { Abismo, AbismoPintado, BarrancoDoMapa, TracoDePenhasco } from './mapa/terreno'
import type { AmbienteDoMapa, AmbienteDoPeriodo, NeblinaDoMapa, ParticulasDaCena, Periodo, PinceladaDeAmbiente, PinceladaDeNeblina } from './mapa/ambiente'
import type { Carimbo, CarimboImportado, PinceladaDeTextura, TexturaImportada } from './mapa/texturasECarimbos'
import type { BancasNaSala } from './mapa/bancasDaFeira'
import type { ArrumacaoGuardada, FestaNoLugar } from './mapa/festaNoMapa'
import type { Moradia } from './mapa/moradia'
import type { CassinoDaCena } from './mapa/cassino'
import type { AreaDeGente, VidaDaCena } from './mapa/vida'
import type { EfeitosDosPredios } from './mapa/predios'
import type { Epoca } from './mapa/epoca'
import type { SombrasDoMapa } from './mapa/sombras'
import type { AvisoDeUso } from './mapa/avisoDeUso'
import type { LuzViva } from './mapa/luzViva'
import type { BlocoDeBordas, BordasDoMapa, CasaSemMato } from './mapa/bordas'
import type { BlocoDeTrilhos, Trilho } from './mapa/ferrovia'
import type { Trem } from './mapa/trens'
import type { BlocoDoQuintal, CasaVista, CidadeDoMapa, NomeVisto } from './mapa/cidade'
import type { EstiloVisto } from './mapa/estiloDaCidade'
import type { BlocoDaCaverna, CaraDaCaverna, CavernaDoMapa } from './mapa/caverna'
import type { AlturasDoPiso, BlocoDoRelevo, CaraDasAlturas } from './mapa/relevo'
import type { ErupcaoNaTela } from './mapa/vulcao'
import type { Estacao, EstacoesVistas } from './mapa/estacoes'
import type { CoberturasDoMapa } from './mapa/coberturas'
import type { FundoDoJogador } from './mapa/fundo'
import type { EfeitosNasFichas } from './mapa/movimento'
import type { FichasNaCena } from './mapa/visualDasFichas'
import type { AreaVista } from './mapa/areaPresa'
import type { GolpesDaCena } from '../regras/visualDoGolpe'

export { LAYER_IDS } from './mapa/camadas'
export type { LayerId, CamadaPadraoId, CamadaLivreId, CamadaId, CamadaDef, ModeloDeCamadas, CamadaDoJogador, NaCamada, PlayerSecret } from './mapa/camadas'
export type { WallThicknessPreset, WallThickness, FeitioDaParede, MaterialDaParede, AcabamentoDaParede, MarcaDaPlantaNaParede, PedacoDeCurva, Wall } from './mapa/paredes'
export type { DoorKind, DoorState, DoorSide } from './mapa/portas'
export type { RegraDeEstado, EfeitoDeEstado, EfeitoNaPorta, EfeitoNaZona, EfeitoNaLuz, GatilhoDoMundo, PuxarDeNovo } from './mapa/estadoDoMundo'
export type { QuemAciona, DeNovoDaLista, EstadoNoValor, QuandoEmperra, EmperradaQuando, TipoDeEfeito, BaseDoEfeito, EfeitoDaAutomacao, AutomacaoDoAcionavel } from './mapa/automacao'
export type { Light, RitmoDaLuz, TipoDeRitmoDaLuz, VelocidadeDoRitmo } from './mapa/luzes'
export type { Poca, LiquidoDaPoca, EfeitosDaPoca, EfeitoComValor } from './mapa/pocas'
export type { Plataforma, PlataformaVista, AparenciaDaPlataforma, SentidoDaPlataforma, ViagemDaPlataforma } from './mapa/plataformas'
export type { AberturaParaBaixo, AjusteDaImagem, AjusteFinoDeFora, DivisaDoAndar, FundoDaAbertura, IdDaPaisagem, IdDoRetrato, LadoDeFora, PedacoDoRetrato, PedidoDoRetrato, RetratoDoPredio, TipoDaAbertura } from './mapa/vista'
export { PAISAGENS } from './mapa/vista'
export type { GasDaCena, GasPintado, CasasDoGas, RespostaProntaDoGas } from './mapa/gas'
export type { RegionPoint, RoomMeta } from './mapa/salas'
export type { NoPiso, AlturaDoPiso, AlturaDeUmPiso, IdDoTema, EscolhaDoTema, TemaDeUmPiso } from './mapa/pisos'
export type { PinKind, PinDestination, PinExitLabel, ExitPassage, PinExit, PinPassage, PinPass, PinBlockReason, CabineNaParada, PinIcon, PinLockForm, PinLock, PinLockPublic, PinColecao, FonteNoPreludio, Pin, LojaItem, PinCard } from './mapa/pinos'
export type { PinItem, DadosDoItem, ItemDoVerbete, RequisitosNaVaga, EfeitoDoItem, PecasDoEfeito, ValorDasPecas, LuzDoItem, CarriedItem } from './mapa/itens'
export type { ConcealZone, HazardKind, Hazard, AreaTriggerKind, AreaTrigger, ConveyorDirection, Conveyor, Region, RegionSplitDirection, RegionSplit, SomDaSala, PlantaDaCasa, ComodoDaPlanta } from './mapa/regioesEAreas'
export type { TokenHealth, TokenCondition, PrazoDeCondicao, CondicaoPropria, OrigemDaCondicao, RegraDaCondicao, TokenWatch, TokenVehicle, CorpoDoVeiculo, WatchAlert, TokenPatrol, ModoDaPatrulha, PontoDaPatrulha, PassoDaPatrulha, TipoDePassoDaPatrulha, Token, TokenAboard, TokenCompanion, RotinaDoNpc, PostoDaRotina, TokenContract } from './mapa/fichas'
export type { TipoDeArmadilha, ArmadilhaDoObjeto, ItemNoConteudo, ItemDaColheita, ColheitaFeita, ColheitaDoObjeto, AberturaDoObjeto, ConteudoDoObjeto, MarcaDaPlantaNoMovel, Prop, TipoMobilia, VistaMobilia, FormaDoTapete, FormaDosPratos, FogoDoMovel, FormaDaPilha, FormaGravadaDaPilha, FormaDoChafariz, AguaDoChafariz, FormaGravadaDoChafariz, VentoDoMovel, FormaDoMoinho, FormaGravadaDoVento, FormaDaPonte, FormaGravadaDaPonte, FormaDaCova, FormaGravadaDaCova, FormaGravadaDaMontanha, FormaGravadaDaPintura, ImagemDaPintura, BrilhoDoObjeto, SomDoObjeto, CorteDaAgua } from './mapa/objetos'
export type { DrawingPoint, DrawingCap, FreehandTexture, DrawingDash, PontosChave, PassagemDaParede, ParedesDoDesenho, ComParedesAoRedor, ComTrava, Drawing } from './mapa/desenhos'
export type { StairDirection, StairShape, StairSegment, Stair, MaterialDaEscada, TomDaMadeiraDaEscada, EstadoDoMetalDaEscada, FeitioDaPedraDaEscada } from './mapa/escadas'
export type { CaraDaPlataforma, MetalDaPlataforma, EmbaixoDaPlataforma, PlataformaNoAr, FloorShape, FloorNoise, FloorModifiers, FloorPiece, TipoDeAgua, CorProntaDaAgua, RecorteDaAgua, TracoDeAreia, Agua, DanoDaLava, FloorStyle } from './mapa/chaoEAgua'
export type { MapLine, MapMarker, MarcaRumo, MarcaNoLugar, MapFrame } from './mapa/linhasEMarcas'
export type { GridShape, EncaixeNaGrade, GridSettings, MapScale, MeasurementMode, MovementRules } from './mapa/gradeEMedida'
export type { LugarDoDesafio, TipoDoLugarDoDesafio, OutroLugarDoDesafio, QuemChamaODesafio, Desafio } from './mapa/desafios'
export type { ModoDoPenhasco, AlturaDoPenhasco, TracoDePenhasco, AlturaDoBarranco, MaterialDoBarranco, RiscoDeBarranco, QuadradoAlto, RampaDeBarranco, BrilhoDoAbismo, Abismo, QuadradoDoAbismo, AbismoPintado, BarrancoDoMapa } from './mapa/terreno'
export type { Periodo, AmbienteDoPeriodo, NeblinaDoMapa, QuantidadeDeParticulas, ParticulasDaCena, PinceladaDeNeblina, EfeitoDoAmbiente, EfeitoNoMapa, TipoDeFolhas, DirecaoDoVento, VentoDaCena, FrequenciaDoRelampago, AmbienteDoMapa, PinceladaDeAmbiente, ChuvaDeFogo } from './mapa/ambiente'
export type { PinceladaDeTextura, AlvoDoBalde, AlvoDoBaldePorId, TexturaImportada, Carimbo, CarimboImportado } from './mapa/texturasECarimbos'
export type { VidaDaFicha, AreaDeGente, VidaDaCena } from './mapa/vida'
export type { SombrasDoMapa, ModoDoSol, MudancaDasSombras } from './mapa/sombras'
export type { LuzViva, FormaDaLuz } from './mapa/luzViva'
export type { BairroDoMapa, BlocoDoQuintal, CasaLeve, CasaVista, CidadeDoMapa, EscolhasDoBairro, PaletaDoBairro } from './mapa/cidade'
export type { AparenciaDaCaverna, BlocoDaCaverna, CaraDaCaverna, CavernaDoMapa, RochaDaCaverna } from './mapa/caverna'
export type { AlturasDoPiso, BeiraDoRelevo, BlocoDoRelevo, CaraDasAlturas, CaraDoRelevo, FormaDoRelevo, MaterialDoRelevo } from './mapa/relevo'
export type { BlocoDeTrilhos, JeitoDoTrecho, TipoDoTrilho, TrechoDoTrilho, Trilho } from './mapa/ferrovia'
export type { BordasDoMapa, BeiraViva, PeDaParede, EncontroDeChaos, MargemDaAgua, EscolhaDaBorda, BlocoDeBordas } from './mapa/bordas'
export type { CoberturasDoMapa } from './mapa/coberturas'
export type { VideoDoObjeto } from './mapa/video'
export type { FundoDoJogador } from './mapa/fundo'
export type { JeitoDeAndar, JeitoEspecial, MovimentoDaFicha, CustoDoTerreno, EfeitosNasFichas, EfeitoNaFicha } from './mapa/movimento'
export type { IdDaMoldura, SegundaBarraDaCena, FichasNaCena, MolduraDaFicha, MolduraNaTela, SegundaBarraNaTela } from './mapa/visualDasFichas'
export type { AreaPresa, AreaVista } from './mapa/areaPresa'
export type { GolpesDaCena } from '../regras/visualDoGolpe'
export type { DesgasteDoObjeto } from './mapa/objetos'
export type { AbreEFecha, PassagemNaTela } from './mapa/abreEFecha'
export type { PlacaDePressao } from './mapa/placa'
export type { EstadoDoInterior, NomeDoEstado } from './mapa/regioesEAreas'

/**
 * Todas as coordenadas e distâncias (x, y, x1/y1/x2/y2, radius) estão em pixels
 * do mundo. `grid` define o tamanho de uma célula em pixels — é a unidade que
 * a UI usa para "1 quadrado", não uma unidade separada.
 */

export interface FogState {
  mode: 'per-token' | 'none'
  revealed: string[]
}

export interface MapBackground {
  type: 'image' | 'color'
  src: string
}

export interface MapData {
  id: string
  name: string
  width: number
  height: number
  grid: number
  /**
   * DESAFIOS (minigames com lugar próprio, `Desafio`). `undefined` === `[]`:
   * mapa sem minigame abre igual. Pino ▷ de mapa antigo vira desafio ao abrir
   * (`lib/mapFile.ts`). NUNCA sai no recorte do jogador (`lib/fogFilter.ts`).
   */
  desafios?: Desafio[]
  /**
   * DOCUMENTOS NO CHÃO (plano dos puzzles, §1.5): os papéis postos neste mapa,
   * cada um apontando para um documento da biblioteca do app pelo `docId`.
   * `undefined` === `[]`: mapa de antes abre igual, sem linha de migração
   * (`lib/mapFile.ts`). NUNCA sai no recorte do jogador como está: ele recebe
   * `papeisNoChao` (`lib/fogFilter.ts`, `documentos/recorte.ts`).
   */
  documentos?: DocumentoNoMapa[]
  /**
   * Campo de FIO, só no recorte do jogador: os papéis no chão que ele vê agora,
   * com o título e o papel e mais nada (`documentos/recorte.ts`). Nunca no mapa
   * do mestre; `deserializeMap` o descarta se um arquivo trouxer.
   */
  papeisNoChao?: PapelNoChao[]
  /**
   * ARMADILHAS > Jumpscare (Configurações do mapa, 15/11/2026): `true` = o
   * mestre desligou o susto da cobra neste mapa (o jogador vê a imagem parada,
   * com o som). Ausente = ligado, o padrão. Só do mestre; o host manda ao
   * jogador só no desfecho de uma armadilha.
   */
  semJumpscare?: true
  /** Deslocamento da linha "0,0" da grade em relação à origem da imagem de
   *  fundo, em px de mundo (F3, "alinhar grade à imagem" — lib/gridAlign.ts).
   *  `undefined` === {x:0, y:0} (aparência idêntica à de hoje) — sem linha de
   *  migração, mesmo padrão de wallKind/locked/hidden acima. */
  gridOffset?: { x: number; y: number }
  /**
   * GRADE LEMBRA A ESCOLHA (17/11/2026): os interruptores "Grudar Token /
   * Parede / Objeto na grade" como o mestre deixou NESTE mapa, restaurados ao
   * abrir (`stores/mapStore.ts` → `setSnapTarget`, `loadMap`). Ausente = o
   * mestre nunca mexeu neles aqui: mapa antigo abre igual e os interruptores
   * ficam como estavam no editor. Só do mestre: nunca vai ao jogador
   * (`lib/fogFilter.ts`).
   */
  encaixeNaGrade?: EncaixeNaGrade
  /**
   * GRUPOS SALVOS (18/11/2026): os grupos do Ctrl+G deste mapa — o id de cada
   * um e os itens (tipo + id) que andam juntos (`lib/gruposSalvos.ts`).
   * Ausente = nenhum grupo: mapa antigo abre igual. Só do mestre: nunca vai
   * ao jogador (`lib/fogFilter.ts`).
   */
  grupos?: readonly { readonly id: string; readonly members: readonly { readonly kind: SelectionKind; readonly id: string }[] }[]
  gridShape: GridShape
  showGrid: boolean
  gridSettings: GridSettings
  background: MapBackground
  /**
   * IMAGEM DE FUNDO PARA OS JOGADORES (22/12/2026, item 27): o mestre deixou a imagem do `background` chegar a eles.
   * Ausente = só ele a vê, como antes. Fica no recorte: o jogador recebe só os pedaços que conhece. Grava o formato 8.
   */
  fundoDoJogador?: FundoDoJogador
  walls: Wall[]
  lights: Light[]
  regions: Region[]
  tokens: Token[]
  props: Prop[]
  stairs: Stair[]
  drawings: Drawing[]
  /** Chão por peças. Vazio em mapa antigo — migração em `lib/mapFile.ts`. */
  floor: FloorPiece[]
  floorStyle: FloorStyle
  lines: MapLine[]
  markers: MapMarker[]
  /** A5 — zonas ocultas do mestre. Vazio em mapa antigo — migração em `lib/mapFile.ts`. */
  concealZones: ConcealZone[]
  /** Pontos de interesse ("!" e "?"). Vazio em mapa antigo — migração em `lib/mapFile.ts`. */
  pins: Pin[]
  /**
   * BILHETE NO LUGAR — marcas deixadas pelos jogadores. `undefined` === `[]`
   * (mapa de antes do campo), sem linha de migração: mesma regra de `gridOffset`.
   */
  marcas?: MarcaNoLugar[]
  frame: MapFrame | null
  fog: FogState
  /** Camadas que o MESTRE vê desligadas (o olho "Mestre vê"). Vazio = tudo
   *  visível. O dado é o de sempre; o sentido para o jogador mora em
   *  `ocultasDoJogador` (ausente = igual a esta lista). Fatia 6: alargado
   *  para `CamadaId[]` (uma fonte só para as 13 e as livres); os ids novos
   *  só aparecem em mapa v2 (`lib/camadas/estado.ts`). `LayerId[]` continua
   *  atribuível. */
  hiddenLayers: CamadaId[]
  /** Onda 4, Frente D (camadas) — "travar camada inteira": item na camada
   *  listada aqui continua VISÍVEL (independente de hiddenLayers) mas não
   *  pode ser selecionado nem movido. Mesma forma de hiddenLayers, por
   *  pedido explícito do CONTRATO da frente — ver lib/layers.ts
   *  (isLayerLocked/canInteractInLayer). Vazio = nada travado. Fatia 6:
   *  `CamadaId[]`, como `hiddenLayers`. */
  lockedLayers: CamadaId[]
  /** Camadas que os JOGADORES veem desligadas. Ausente = igual a
   *  `hiddenLayers` (a "oculta" de antes some para todos). Campo novo e
   *  opcional: mapa de antes abre sem ele (`lib/mapFile.ts`). */
  ocultasDoJogador?: CamadaId[]
  /** Opacidade de cada camada, de 0 a 1, a mesma para mestre e jogadores. Ausente = 1. */
  opacidadeDasCamadas?: Partial<Record<CamadaId, number>>
  /** Ausente = mapa de antes das 13 camadas: Chão segue o olho e o cadeado de
   *  Salas, e Desenhos segue os de Anotações (`lib/camadas/consulta.ts`). */
  versaoDasCamadas?: 2
  /** Cópia EM MEMÓRIA do modelo da aventura, para o Ctrl+Z. `serializeMap`
   *  tira; o recorte do jogador nunca leva. */
  modeloCamadas?: ModeloDeCamadas
  /** SÓ no recorte do jogador (`lib/fogFilter.ts`): as camadas que ele vê, na
   *  ordem da lista, com a opacidade quando não é 1 — nunca o nome. Ausente =
   *  a ordem padrão, tudo a 100% (mapa antigo, ou nada difere do padrão). */
  camadasDoJogador?: CamadaDoJogador[]
  scale: MapScale
  measurementMode: MeasurementMode
  /** "Visão nesta cena", em quadrados: o jogador enxerga isto vezes o fator
   *  dele (lib/sceneVision.ts). `undefined` = sem valor, o raio em px de cada
   *  jogador de sempre — sem linha de migração, mesmo padrão de gridOffset. É
   *  do mestre: não sai no recorte do jogador (lib/fogFilter.ts). */
  visionCells?: number
  /** CENA ESCURA — o jogador só vê a casa em volta da ficha e o que uma Luz
   *  ilumina na linha de visão dele, mesmo além do raio (`lib/darkness.ts`).
   *  É do mestre: não sai no recorte do jogador (`lib/fogFilter.ts`).
   *  `undefined` === false (cena clara, como sempre) — sem linha de migração. */
  dark?: boolean
  /** "FORA DO CHÃO" — opção da CENA (`lib/offFloor.ts`). `'free'` (livre): para
   *  limite de visão e de movimento a cena vale como se não tivesse nenhuma
   *  peça de Chão; as peças continuam sendo pintura. `'blocked'` e AUSENTE
   *  (mapa de antes, sem linha de migração): a borda do Chão barra a visão e o
   *  passo do jogador, como sempre. Atravessa no recorte do jogador
   *  (`lib/fogFilter.ts`): a tela dele confere o próprio passo com ela. */
  offFloor?: 'free' | 'blocked'
  /** "Rostos só de perto: N casas" — opção da CENA. Ficha que não é do
   *  jogador, além de N casas (no modo de medição do mapa) de todas as fichas
   *  dele, sai do recorte como "Vulto": sem nome, foto, cor nem marca
   *  (`lib/tokenVulto.ts`, `lib/fogFilter.ts`). Inteiro de 1 a 99;
   *  `undefined` = desligada (a cena de sempre) — sem linha de migração. */
  faceRangeCells?: number
  /** "TAMANHO DA FICHA AO ENTRAR" — opção da CENA (pedido de 12/11/2026,
   *  `lib/tamanhoAoEntrar.ts`): toda ficha que chega a esta cena (passagem,
   *  escada, "Reunir grupo", "Levar para…", "+ Token") entra com este lado, em
   *  casas — o número digitado no campo, fração também (0,25 a 6). Depois o mestre
   *  muda à mão, como sempre. `undefined` = "Não mudar": a ficha entra com o
   *  tamanho que tinha (toda cena de antes) — sem linha de migração. */
  tamanhoDaFichaAoEntrar?: number
  ownerId: string | null
  scenarioLink: string | null
  /**
   * GENTE DE FUNDO (rotina de NPC, R0.1): as áreas onde figurantes passeiam
   * (`types/mapa/vida.ts`). Os figurantes vivem em `stores/vidaStore.ts`, nunca
   * aqui. Ausente = nenhuma, sem linha de migração. NUNCA sai no recorte do
   * jogador (`fica` em `lib/nevoa/pacoteDoRecorte.ts`).
   */
  gente?: AreaDeGente[]
  /** QUEM MORA ONDE (`types/mapa/moradia.ts`): as casas com moradores e as lojas abertas. Só do mestre, como `gente`. Ausente = ninguém mora. */
  moradia?: Moradia
  /** AS BANCAS QUE A FEIRA PÔS (`types/mapa/bancasDaFeira.ts`): desligar a feira as tira. Só do mestre. Ausente = nenhuma. */
  bancasDaFeira?: BancasNaSala[]
  /** OS ENFEITES QUE A FESTA PÔS (`types/mapa/festaNoMapa.ts`), por lugar. Só do mestre. Ausente = nenhum. Grava o formato 53. */
  festaNoMapa?: FestaNoLugar[]
  /** O que a feira e a festa desligadas guardam para voltar como estavam. Só do mestre. Ausente = nada. Grava o formato 53. */
  arrumacoesGuardadas?: ArrumacaoGuardada[]
  /** O CASSINO DA CENA (`types/mapa/cassino.ts`): as fichas de cada um e o prêmio que cresce. Só do mestre. Ausente = ninguém jogou e tudo nos padrões. */
  cassino?: CassinoDaCena
  /**
   * A VIDA DA CENA (rotina de NPC, R3): o barulho e os olhos desta cena (`types/mapa/vida.ts`). Ausente = os padrões,
   * sem linha de migração. NUNCA sai no recorte do jogador (`fica` em `lib/nevoa/pacoteDoRecorte.ts`).
   */
  vidaDaCena?: VidaDaCena
  /** PRÉDIOS (Cidade viva, A0): os efeitos da cena (`types/mapa/predios.ts`); ausente = os padrões. Vai recortado à jogadora (`lib/nevoa/predioParaJogador.ts`). */
  predios?: EfeitosDosPredios
  /** A ÉPOCA DA CENA (`types/mapa/epoca.ts`): a roupa da gente, a fachada dos prédios e por onde os painéis abrem. Ausente = como era. Grava o formato 26. Vai à jogadora só com um prédio que ela recebe. */
  epoca?: Epoca
  /** Passo máximo e ocupação das fichas dos jogadores. `undefined` = livre. */
  movement?: MovementRules
  /** O que as condições mudam nas fichas desta cena (22/12/2026, item 31). Ausente = nada muda, como antes. Só do mestre. Grava o formato 8. */
  efeitosNasFichas?: EfeitosNasFichas
  /**
   * ZONAS DE PERIGO (fogo, fumaça, vapor, água). `undefined` === nenhuma —
   * sem linha de migração: mapa salvo antes do campo abre igual, e a última
   * zona apagada tira o campo em vez de gravar `[]`. Leitura segura do disco
   * em `lib/hazards.ts` → `readHazards`. NUNCA sai no recorte do jogador.
   */
  hazards?: Hazard[]
  /**
   * PERIGO QUE SE ALASTRA (`lib/perigo.ts`): fogo ou água presos a Salas, que o
   * mestre faz avançar pelas portas abertas. `undefined` = sem perigo — mapa
   * salvo antes deste campo abre igual. O jogador recebe só as salas tomadas
   * que ele vê agora, um item por tipo, sem o id do mestre (`lib/fogFilter.ts`).
   */
  perigos?: Perigo[]
  /**
   * GATILHOS DE ÁREA (armadilha, alarme). `undefined` === nenhum — sem linha
   * de migração, mesmo padrão de `hazards`: o último gatilho apagado tira o
   * campo. Leitura segura do disco em `lib/areaTriggers.ts` →
   * `readAreaTriggers`. NUNCA sai no recorte do jogador.
   */
  gatilhos?: AreaTrigger[]
  /**
   * MAPA-MUNDI: nesta cena o grupo anda como UMA ficha só, a caravana, que o
   * mestre move (`lib/caravan.ts`). Só `true` vale; ausente = cena comum, sem
   * linha de migração (mesmo padrão de `movement`/`hazards`). Desde o "Tipo de
   * mapa" é a chave "Grupo anda junto (caravana)" DENTRO do Continente: caravana
   * só existe em cena Continente (`lib/marcadorDeContinente.ts` → `isContinente`).
   */
  worldMap?: true
  /**
   * TIPO DE MAPA "Continente": a ficha de cada jogador é desenhada como o pino
   * do mapa (`pixi/drawMarcadorDeContinente.ts`), no mestre e no jogador; NPC
   * continua ficha. Movimento, névoa e visão continuam os de sempre. Só `true`
   * vale; ausente = "Normal", sem linha de migração (mesmo padrão de `worldMap`).
   * Atravessa no recorte do jogador: é o que diz à tela dele para desenhar pino.
   */
  continente?: true
  /**
   * RELEVO do mapa (`lib/relevo.ts`): luz de cima à esquerda sobre a terra,
   * sombra da terra no mar e sombra nas fronteiras entre regiões. Ausente = o
   * padrão do tipo de mapa (ligado no Continente, desligado no Normal), sem
   * linha de migração; `true`/`false` só quando o mestre escolheu diferente do
   * padrão. Atravessa no recorte do jogador: a tela dele gera o próprio relevo
   * a partir das regiões que recebeu.
   */
  relevo?: boolean
  /**
   * NOMES DOS LUGARES (`lib/nomesDosLugares.ts`): o nome de cada região numa
   * pílula colorida com haste, de tamanho fixo na tela, que aparece em
   * cascata. Ausente = o padrão do tipo de mapa (ligado no Continente,
   * desligado no Normal), sem linha de migração — o mesmo molde de `relevo`.
   * Atravessa no recorte do jogador: a tela dele monta as pílulas das regiões
   * que recebeu (nome escondido chega vazio e não vira pílula).
   */
  nomesDosLugares?: boolean
  /**
   * NUVENS (`lib/nuvens.ts`): nuvens finas passando devagar sobre o mapa, com
   * a sombra no chão. Ausente = o padrão do tipo de mapa (ligado no
   * Continente, desligado no Normal), sem linha de migração — o mesmo molde
   * de `relevo`. Atravessa no recorte do jogador: a tela dele monta as mesmas
   * nuvens a partir do tamanho do mapa e do relógio.
   */
  nuvens?: boolean
  /**
   * NEBLINA DO MAPA INTEIRO (`lib/neblina.ts`): a bruma por cima do mapa todo,
   * acima da noite e da névoa do jogador (cobre, nunca revela). Ausente = sem
   * neblina, sem linha de migração. Desligada guarda a intensidade escolhida.
   * Atravessa inteira no recorte do jogador: não tem forma, então não entrega
   * nada do que ele não conhece.
   */
  neblina?: NeblinaDoMapa
  /**
   * NEBLINA PINTADA (`lib/neblina.ts`): as pinceladas do pincel de Neblina,
   * na ordem em que o mestre as fez (a de depois cobre a de antes). Ausente =
   * nenhuma. Sai no recorte do jogador só o que encosta no que ele conhece
   * (`neblinaParaJogador`), como as texturas: o desenho da neblina sobre o
   * que ele não explorou entregaria a forma do lugar.
   */
  neblinaPintada?: PinceladaDeNeblina[]
  /**
   * PARTÍCULAS DA CENA (`lib/particulasDaCena.ts`): fumaça preta e brasas
   * subindo, para o mestre e para os jogadores. Ausente = nenhuma, sem linha de
   * migração. Atravessa inteira no recorte do jogador: é só a quantidade, e as
   * partículas nascem dos fogos que ele já recebe.
   */
  particulas?: ParticulasDaCena
  /**
   * SÓ NO RECORTE DO JOGADOR (`lib/fogFilter.ts`), nunca no arquivo: `true` = a
   * cena inteira não tem nenhum fogo, e as partículas nascem espalhadas pela
   * vista. O jogador só recebe os fogos que enxerga, então não sabe sozinho se
   * "nenhum fogo aqui" é a cena sem fogo ou o fogo fora da vista: quem diz é o
   * host. Ausente = as partículas só nascem dos fogos recebidos.
   */
  particulasSemFogo?: true
  /**
   * AMBIENTE (`lib/ambiente.ts`, pedido de 12/11/2026): o vento da cena e a
   * chave do mapa inteiro de chuva, brasas, neve, folhas e cinzas e fumaça. A
   * neblina continua nos campos dela (`neblina`, `neblinaPintada`): mapa de
   * antes abre igual. Ausente = nenhum efeito, sem linha de migração (a não ser
   * `particulas`, que a leitura traz para cá). Atravessa inteiro no recorte do
   * jogador: o mapa inteiro não tem forma.
   */
  ambiente?: AmbienteDoMapa
  /**
   * ATMOSFERA (31/12/2026, `types/mapa/atmosfera.ts`): o clima pronto que o mestre escolheu para a cena, com os ajustes dele. Ausente = nenhuma, ou
   * a do grupo (`Adventure.atmosfera`). Nunca vai ao jogador: ele recebe os números em `atmosferaNaTela`. Grava o formato 68.
   */
  atmosfera?: AtmosferaPorHora
  /**
   * MAPA DO MUNDO (31/12/2026, `types/mapa/mundo.ts`): a cena é um continente ou um planeta desenhado pela semente, e não um tabuleiro. Ausente =
   * cena comum. Nunca vai ao jogador: ele recebe a folha já cortada (`net/protocoloDoMundo.ts`). Grava o formato 76.
   */
  mundo?: MundoDaCena
  /**
   * RAIOS NUMA ÁREA (31/12/2026, `types/mapa/raiosNaArea.ts`): os lugares em que o mestre faz cair raio, com as escolhas de cada um. Ausente =
   * nenhum. Abrem parados. Nunca vão ao jogador, nem que existem. Grava o formato 79.
   */
  areasDeRaios?: AreaDeRaios[]
  /**
   * AMBIENTE PINTADO (`lib/ambiente.ts`): as pinceladas do pincel do Ambiente
   * de cada efeito (menos a neblina, que segue em `neblinaPintada`), na ordem
   * em que o mestre as fez. Sai no recorte do jogador só o que encosta no que
   * ele conhece (`ambienteParaJogador`), como a neblina pintada.
   */
  ambientePintado?: PinceladaDeAmbiente[]
  /**
   * ÁGUA (pedido de 12/11/2026, `lib/agua/`): rios, lagos e mares animados da
   * ferramenta Água, desenhados acima das Texturas e do terreno. Ausente =
   * nenhuma, sem linha de migração. No recorte do jogador sai só o que ele
   * conhece, já cortado (`Agua.recorte`).
   */
  aguas?: Agua[]
  /**
   * POÇAS DE LÍQUIDO (pedido de 14/12/2026, `types/mapa/pocas.ts`): um tipo leve, que não é a água do rio.
   * Ausente = nenhuma, sem linha de migração. O jogador recebe só as que conhece, sem id nem efeitos.
   */
  pocas?: Poca[]
  /**
   * PLATAFORMAS E ELEVADORES NA MESMA CENA (mecânica 3b, `types/mapa/plataformas.ts`). Ausente = nenhuma, sem
   * linha de migração. Nunca vai ao jogador: ele recebe só `plataformasVistas`, montada no recorte.
   */
  plataformas?: Plataforma[]
  /** A VISTA DO JOGADOR (`types/mapa/vista.ts`): ausentes = nada, sem linha de migração. Nunca saem no recorte do jogador. */
  retrato?: RetratoDoPredio
  ladoDeFora?: LadoDeFora
  aberturas?: AberturaParaBaixo[]
  /** Só no recorte do jogador (`lib/nevoa/plataformasParaJogador.ts`): a plataforma ou o vão do piso dele, sem as paradas. */
  plataformasVistas?: PlataformaVista[]
  /** Só no recorte do jogador (`lib/agua/areiaDoFundo.ts`): a areia pintada no mar do fundo, cortada ao que ele conhece. */
  areiaDoFundo?: Agua
  /**
   * GÁS PINTADO (pedido de 15/12/2026, `types/mapa/gas.ts`): casas de gás pintadas a pincel, uma grade de bits por
   * gás e por andar. Ausente = nenhum. Grava o formato 4 do mapa. O jogador recebe só o que conhece, sem a resposta pronta.
   */
  gas?: GasDaCena
  /**
   * RASTROS (mecânica 1, 16/12/2026, `types/mapa/rastros.ts`): a configuração das marcas que quem anda deixa.
   * Ausente = desligado. Grava o formato 5 do mapa. As marcas são estado vivo e nunca vão ao arquivo; a
   * configuração não vai ao jogador (ele recebe só as marcas que vê, pelo caminho da tela).
   */
  rastros?: RastrosDoMapa
  /** O QUE COBRE O MAPA (22/12/2026, item 20, `types/mapa/coberturas.ts`). Ausente = igual a antes. Vai ao jogador: é só aparência. Grava o formato 8. */
  coberturas?: CoberturasDoMapa
  /** O VISUAL DOS GOLPES desta cena (22/12/2026, item 35, `regras/visualDoGolpe.ts`). Ausente = só a habilidade que tem visual próprio. Só do mestre. Grava o formato 8. */
  golpes?: GolpesDaCena
  /** SÓ NO RECORTE DO JOGADOR: os móveis que ele já viu e não vê agora, só com a aparência (`lib/nevoa/moveisLembrados.ts`). Nunca no arquivo. */
  moveisLembrados?: Prop[]
  /** SÓ NO RECORTE DO JOGADOR: as áreas presas às fichas que ele vê, em casas e cor. Nunca no arquivo. */
  areasVistas?: readonly AreaVista[]
  /**
   * GUARDA DO FORMATO (08/12/2026, `lib/versaoDoFormato.ts`): gravado só
   * quando o mapa usa um campo que a 0.6.30 perderia ao gravar (o nível da
   * água, a alavanca ligada a uma água...). Ao abrir um número maior que o
   * conhecido, o app avisa "gravado por uma versão mais nova", sem bloquear.
   * Ausente = formato de antes.
   */
  versaoDoFormato?: number
  /**
   * SÓ NO RECORTE DO JOGADOR (`lib/fogFilter.ts`), nunca no arquivo: as salas
   * do recorte em que chuva, neve, folhas e cinzas não caem (a casa de teto
   * aberta para ele, o cômodo que ele já viu). Sala que ele não recebeu nunca
   * entra: o seco dela desenharia a forma. Ausente = nenhuma.
   */
  ambienteSeco?: string[]
  /**
   * SÓ NO RECORTE DO JOGADOR (`lib/fogFilter.ts`), nunca no arquivo: as faixas
   * cobertas pelo chão do piso de cima (`cobertasDoPisoDeCima`), só nas casas
   * que ele conhece: a forma do andar de cima que ele não viu não sai. Só o que
   * cai (chuva, neve, folhas, cinzas) para nelas. Ausente = nenhuma.
   */
  ambienteCoberto?: RegionPoint[][]
  /**
   * CLICAR PARA ANDAR (`lib/cliqueParaAndar.ts`): a chave do mestre nesta cena.
   * Ausente = LIGADA (mapa de antes abre e salva igual, sem linha de migração);
   * só `false` desliga, e aí o host recusa todo trecho de caminhada
   * (`caminhada_desligada`) — clique no chão e "Andar até aqui". O arrasto
   * continua. Atravessa no recorte do jogador: a tela dele avisa sem mandar nada.
   */
  cliqueParaAndar?: boolean
  /**
   * TERRENO ALTO (`lib/terrenoAlto.ts`): a "Altura" de cada piso que o mestre
   * mudou do padrão (média). Só 'baixa' e 'alta' são gravadas, uma por piso;
   * ausente = todo piso na média, inclusive em mapa de antes do campo, sem
   * linha de migração. Leitura segura em `alturasDosPisosDoArquivo`. NUNCA sai
   * no recorte do jogador (entregaria a lista de pisos da cena): ele recebe só
   * a altura do piso dele, em `snapshot.alto`.
   */
  alturaDosPisos?: AlturaDeUmPiso[]
  /**
   * O CÉU das nuvens (`lib/nuvens.ts`, `ceuDoMapa`), em px de mundo. Só existe
   * no RECORTE do jogador, e só com as nuvens ligadas: é o retângulo do mapa
   * (31/12/2026), o mesmo para todos e do começo ao fim da sessão. O arquivo do
   * mapa não o lê nem grava (o mestre sempre calcula o dele, pelo chão).
   */
  ceuDasNuvens?: { x: number; y: number; largura: number; altura: number }
  /**
   * PENHASCO (`lib/penhasco.ts`): os riscos do pincel de penhasco, na ordem em
   * que o mestre os fez (riscar soma, apagar tira só do que veio antes). A
   * parede de pedra não é guardada: o relevo a tira da costa (a união da terra)
   * debaixo dos riscos, então ela acompanha a terra se o mestre a redesenhar.
   * Ausente = sem penhasco, sem linha de migração (o último apagado tira o
   * campo). Leitura segura do disco em `lerPenhascos`. Sai no recorte do
   * jogador só o pedaço junto do que ele conhece (`penhascosParaJogador`).
   */
  penhascos?: TracoDePenhasco[]
  /**
   * BARRANCO (`lib/barranco.ts`): a parede de terra que dá parte alta e parte
   * baixa nos mapas que não são de continente (vila, cidade, campo). Riscos
   * com lado alto, quadrados altos (área de 1 a 3 degraus) e rampas (vãos).
   * Segura o ANDAR da ficha, não a visão. Ausente = sem barranco, sem linha de
   * migração (o último apagado tira o campo). Leitura segura em `lerBarranco`.
   * Sai no recorte do jogador só o que encosta no que ele conhece
   * (`barrancoParaJogador`).
   */
  barranco?: BarrancoDoMapa
  /**
   * ABISMO (`lib/abismo.ts`, cara Abismo do Desnível, 16/11/2026): os buracos
   * fundos que o mestre contornou. Seguram o andar da ficha do jogador, não a
   * visão. Ausente = sem abismo (o último apagado tira o campo). Leitura segura
   * em `lerAbismos`. Sai no recorte do jogador só o que encosta no que ele
   * conhece (`abismosParaJogador`).
   */
  abismos?: Abismo[]
  /**
   * ABISMO POR PINCEL (`lib/abismoPintado.ts`, 17/11/2026): os quadrados
   * cavados. `undefined` === nenhum: o mapa de antes abre igual, e o último
   * quadrado tapado tira o campo. NUNCA sai no recorte do jogador: ele recebe
   * os buracos já prontos em `abismos` (`abismosParaJogador`).
   */
  abismoPintado?: AbismoPintado
  /**
   * TEXTURAS (`lib/texturas.ts`): o que o mestre pintou com a ferramenta
   * Texturas, na ordem em que pintou (pincelada, balde e borracha; a de depois
   * cobre a de antes). A textura não é guardada como imagem: cada tela a pinta
   * de novo destes passos, então o balde acompanha a forma se o mestre a
   * redesenhar. Ausente = sem textura, sem linha de migração (a última apagada
   * tira o campo). Leitura segura em `lerTexturas`. Sai no recorte do jogador
   * só o que encosta no que ele conhece (`texturasParaJogador`).
   */
  texturas?: PinceladaDeTextura[]
  /**
   * TEXTURAS IMPORTADAS desta cena: a imagem que o mestre escolheu, já
   * reduzida a um ladrilho pequeno (`lib/texturaImportada.ts`). Mora no mapa
   * para viajar com ele à mesa. Ausente = nenhuma. No recorte do jogador vão
   * só as que alguma pincelada que ele recebe usa.
   */
  texturasImportadas?: TexturaImportada[]
  /**
   * CARIMBOS (`lib/carimbos.ts`): os objetos que o mestre soltou com a
   * ferramenta Carimbos (pinheiro, palmeira, pedras, poça...), cada um parado
   * onde foi posto. Ao contrário da textura, aqui o objeto É o dado: um ponto,
   * o tamanho e o giro, e cada tela o desenha da biblioteca. Ausente = nenhum,
   * sem linha de migração (o último apagado tira o campo). Leitura segura em
   * `lerCarimbos`. Sai no recorte do jogador só o que está no que ele conhece
   * (`carimbosParaJogador`).
   */
  carimbos?: Carimbo[]
  /**
   * CARIMBOS IMPORTADOS desta cena: a imagem que o mestre escolheu, já
   * reduzida (`lib/carimboImportado.ts`). Mora no mapa para viajar com ele à
   * mesa. Ausente = nenhum. No recorte do jogador vão só os que algum carimbo
   * que ele recebe usa, sem o nome do mestre.
   */
  carimbosImportados?: CarimboImportado[]
  /**
   * TEXTO DE CHEGADA DA CENA: o que quem chega lê uma vez, num cartão
   * (`lib/arrivalText.ts`). Ausente = sem texto, sem linha de migração (mesmo
   * padrão de `worldMap`). NUNCA sai no recorte do jogador: viaja só no
   * `scene.changed` de quem chega.
   */
  textoChegada?: string
  /**
   * DIA/TARDE/NOITE: cena ao ar livre, que segue o período da sessão (à
   * noite a visão dos jogadores cai — `raioNoPeriodo` em `lib/periodo.ts`).
   * Só `true` vale; ausente = cena interior, que ignora a troca, sem linha de
   * migração. NUNCA sai dentro do mapa do jogador: ele recebe só o período da
   * cena dele e a tinta, à parte (`snapshot.luz`).
   */
  externa?: true
  /**
   * DIA/TARDE/NOITE: a cena fica sempre neste período, qualquer que seja o da
   * sessão (vence `externa`). Ausente = segue a regra de `periodoDaCena`, sem
   * linha de migração; valor torto do arquivo sai (`lerPeriodo`).
   */
  periodoFixo?: Periodo
  /**
   * DIA/TARDE/NOITE: a tinta de ambiente desta cena à tarde e à noite (em
   * certas cenas a noite apaga quase tudo, noutras quase nada). Cada campo
   * ausente usa o padrão (`AMBIENTE_PADRAO`); o dia nunca tem tinta. Quem lê é
   * `ambienteDoPeriodo` (`lib/periodo.ts`). Ausente = o padrão, sem linha de
   * migração; parte torta do arquivo sai (`lerAmbientePorPeriodo`).
   */
  ambientePorPeriodo?: { tarde?: AmbienteDoPeriodo; noite?: AmbienteDoPeriodo }
  /**
   * TEMA DO AMBIENTE do mapa (`lib/temasDoAmbiente.ts`, pedido de 17/11/2026):
   * a cor da luz do lugar (Escuro, Tocha, Frio, Noite), que SUBSTITUI a tinta
   * da tarde e da noite. Só cor: a visão dos jogadores não muda. Ausente =
   * Normal (o período manda, como antes), sem linha de migração. NUNCA sai no
   * recorte do jogador: ele recebe a tinta pronta em `snapshot.luz`.
   */
  tema?: EscolhaDoTema
  /**
   * TEMA DO AMBIENTE por piso: vence o do mapa naquele piso (Normal = sem
   * tema nele, mesmo com tema no mapa). Uma entrada por piso; ausente = todo
   * piso no tema do mapa. Leitura segura em `temasDosPisosDoArquivo`. NUNCA
   * sai no recorte do jogador (entregaria a lista de pisos da cena).
   */
  temasDosPisos?: TemaDeUmPiso[]
  /**
   * DIA/TARDE/NOITE: o raio de visão nesta cena à tarde e à noite, em casas.
   * Ausente = a regra de hoje (noite = metade da visão). Parte torta do
   * arquivo sai (`lerVisaoPorPeriodo`).
   */
  visaoPorPeriodo?: { tarde?: number; noite?: number }
  /** LUZ VIVA (22/12/2026, itens 10 e 13, `types/mapa/luzViva.ts`). Ausente = a luz de antes. Vai ao jogador. Grava o formato 8. */
  luzViva?: LuzViva
  /**
   * VISTA DOS MÓVEIS desta cena (Meio-Termo, retoque Q): `'tres-quartos'` vira
   * os móveis desenhados para a vista 3/4. Ausente = "de cima com volume", o
   * padrão, sem linha de migração. Só `'tres-quartos'` é gravado e lido
   * (`lib/mapFile.ts`, `definirVistaDosMoveis` em `lib/mapFactory.ts`). O
   * jogador a recebe só com algum móvel no recorte (`lib/fogFilter.ts`). O
   * desenho é da MT11.
   */
  vistaDosMoveis?: 'tres-quartos'
  /**
   * MANCHAS DO CHÃO desta cena (Meio-Termo, pedido de 27/10/2026): `true`
   * clareia e escurece as texturas do chão em manchas largas
   * (`texturas/meioTermo/chaoNoMundo.ts`). Ausente = desligadas, inclusive em
   * mapa de antes do campo, sem linha de migração; só `true` é gravado e lido
   * (`lib/mapFile.ts`, `definirManchasDoChao` em `lib/mapFactory.ts`).
   * Atravessa no recorte do jogador: a tela dele pinta o mesmo chão.
   */
  manchasDoChao?: true
  /** SOMBRAS NOVAS (22/12/2026, itens 1 a 5, `types/mapa/sombras.ts`). Ausente = as de antes. Vai ao jogador: é só aparência. Grava o formato 8. */
  sombras?: SombrasDoMapa
  /** AVISO DE QUE DÁ PARA USAR (23/12/2026, `types/mapa/avisoDeUso.ts`): o de toda peça com evento sem escolha própria. Ausente = nenhum. Nunca sai no recorte. Grava o formato 9. */
  avisosDeUso?: AvisoDeUso
  /** BORDAS VIVAS (22/12/2026, itens 6 a 9, `types/mapa/bordas.ts`). Ausente = como antes. O jogador recebe só o encontro e a margem. Grava o formato 8. */
  bordas?: BordasDoMapa
  /** Onde o mestre tirou o mato da beira à mão (01/01/2027, `regras/bordas/semMato.ts`). Só do mestre: a jogadora recebe as peças prontas. Grava o formato 93. */
  semMato?: CasaSemMato[]
  /** SÓ NO RECORTE DO JOGADOR: as peças das bordas que ele conhece, prontas. Nunca no arquivo. */
  bordasVistas?: BlocoDeBordas[]
  /** TRILHOS (28/12/2026, `types/mapa/ferrovia.ts`): as linhas de trem do mestre. Ausente = nenhuma. Nunca vai ao jogador. Grava o formato 24. */
  trilhos?: Trilho[]
  /** SÓ NO RECORTE DO JOGADOR: o desenho dos trilhos que ele conhece, pronto. Nunca no arquivo. */
  trilhosVistos?: BlocoDeTrilhos[]
  /** TRENS (28/12/2026, `types/mapa/trens.ts`): os que andam nas linhas. Ausente = nenhum. Nunca vai ao jogador: o vagão à vista dele sai por mensagem própria. Grava o formato 29. */
  trens?: Trem[]
  /** ESTAÇÕES (28/12/2026, `types/mapa/estacoes.ts`): onde os trens param. Ausente = nenhuma. Nunca vai ao jogador. Grava o formato 33. */
  estacoes?: Estacao[]
  /** SÓ NO RECORTE DO JOGADOR: os pedaços de plataforma e as placas que ele conhece. Nunca no arquivo. */
  estacoesVistas?: EstacoesVistas
  /** CIDADE DE CASAS LEVES (28/12/2026, `types/mapa/cidade.ts`): os bairros e as casas deles. Ausente = nenhum. Nunca vai ao jogador. Grava o formato 35. */
  cidade?: CidadeDoMapa
  /** LUGARES PRONTOS (30/12/2026, `types/mapa/lugares.ts`): o parque, o circo e os outros, com a lista do que cada um pôs. Ausente = nenhum. Nunca vai ao jogador. Grava o formato 61. */
  lugares?: LugarNoMapa[]
  /** AS BASES DA MARINHA (31/12/2026, `types/mapa/marinha.ts`): cada base com o que ela pôs. Ausente = nenhuma. Nunca vai ao jogador. Grava o formato 65. */
  basesDaMarinha?: BaseNoMapa[]
  /** AS MEGAESTRUTURAS (31/12/2026, `types/mapa/megaestruturas.ts`): cada uma com o que ela pôs. Ausente = nenhuma. Nunca vai ao jogador. Grava o formato 75. */
  megaestruturas?: MegaNoMapa[]
  /** AS CAMADAS DOS PINOS (31/12/2026, `types/mapa/pinosDeIntencao.ts`): "eu vejo", "eles veem" e o monte. Ausente = tudo ligado. Nunca vai ao jogador. Grava o formato 67. */
  pinosDoMapa?: PinosDoMapa
  /** OS CAMINHOS DE PISTAS (31/12/2026). Ausente = nenhum. Nunca vai ao jogador. Grava o formato 67. */
  trilhasDePinos?: TrilhaDePinos[]
  /** SÓ NO RECORTE DO JOGADOR: os fios pelos pinos que ele já abriu. Nunca no arquivo. */
  fiosVistos?: FioDePinos[]
  /** SÓ NO RECORTE DO JOGADOR: as casas leves que ele conhece. Nunca no arquivo. */
  casasVistas?: CasaVista[]
  /** SÓ NO RECORTE DO JOGADOR: os fundos dessas casas que ele conhece. Nunca no arquivo. */
  quintalVisto?: BlocoDoQuintal[]
  /** SÓ NO RECORTE DO JOGADOR: os nomes de bairro, rua e praça que o mestre contou a ele. Nunca no arquivo. */
  nomesVistos?: NomeVisto[]
  /** SÓ NO RECORTE DO JOGADOR: o tamanho da casa da grade da cidade, em px, quando difere de `grid`. */
  gradeDasCasas?: number
  /** SÓ NO RECORTE DO JOGADOR: as tintas da cidade branca e azul (`types/mapa/estiloDaCidade.ts`), quando ele conhece alguma coisa dela. Nunca no arquivo. */
  estiloDasCasas?: EstiloVisto
  /** CAVERNA (29/12/2026, `types/mapa/caverna.ts`): a rocha cavada, uma por andar. Ausente = nenhuma. Nunca vai ao jogador. Grava o formato 41. */
  cavernas?: CavernaDoMapa[]
  /** SÓ NO RECORTE DO JOGADOR: os blocos da caverna do andar dele, com o que ele não conhece marcado. Nunca no arquivo. */
  cavernaVista?: readonly BlocoDaCaverna[]
  /** SÓ NO RECORTE DO JOGADOR: a rocha e o sorteio dela, quando ele conhece algum pedaço. Nunca no arquivo. */
  caraDaCaverna?: CaraDaCaverna
  /** RELEVO COM ALTURA (29/12/2026, `types/mapa/relevo.ts`): montanha, penhasco, escada e ponte, um por andar. Ausente = chão plano. Nunca vai ao jogador. Grava o formato 42. */
  alturas?: AlturasDoPiso[]
  /** SÓ NO RECORTE DO JOGADOR: o relevo do andar dele que ele já viu, em blocos. Nunca no arquivo. */
  alturasVistas?: readonly BlocoDoRelevo[]
  /** SÓ NO RECORTE DO JOGADOR: a aparência do relevo e os pedaços de escada e ponte que ele já viu. Nunca no arquivo. */
  caraDasAlturas?: CaraDasAlturas
  /** SÓ NO RECORTE DO JOGADOR: o que ele vê e sente agora de cada vulcão vivo (`lib/nevoa/erupcaoParaJogador.ts`). Nunca no arquivo nem na lembrança. */
  erupcaoNaTela?: readonly ErupcaoNaTela[]
  /** SÓ NA TELA: a atmosfera que vale agora, já em números (`regras/atmosfera/vale.ts`). No recorte do jogador e no mapa que o editor desenha. Nunca no arquivo. */
  atmosferaNaTela?: AtmosferaNaTela
  /** SÓ NO RECORTE DO JOGADOR: onde a atmosfera não entra por ser sala só de paredes, nas casas que ele conhece (`regras/atmosfera/salasDeParedes.ts`). Nunca no arquivo. */
  atmosferaSeca?: RegionPoint[][]
  /**
   * ESTILO DO MAPA (integração do Desenhado, 29/10/2026): como esta cena é
   * desenhada, igual para o mestre e para os jogadores (`lib/estiloDoMapa.ts`).
   * Ausente = Atual (o Meio-Termo), inclusive em mapa de antes do campo, sem
   * linha de migração; só os dois valores abaixo são gravados e lidos
   * (`lib/mapFile.ts`, `definirEstiloVisual` em `lib/mapFactory.ts`). Mapa novo
   * nasce sem o campo. Atravessa no recorte do jogador: o recorte copia `...map`.
   */
  estiloVisual?: 'simples' | 'desenhado'
  /**
   * MAPA POR ANDARES: esta cena é um andar de um prédio. Cenas com o mesmo
   * `predio` são andares do mesmo prédio, e o jogador ganha uma aba por andar
   * onde já esteve (`lib/buildingFloors.ts`). Ausente = cena comum, sem linha
   * de migração. NUNCA sai dentro do mapa do jogador: o rótulo viaja à parte.
   */
  andar?: SceneFloor
  /**
   * NÍVEL DE ALERTA da cena, que o mestre sobe conforme o grupo faz barulho
   * (`lib/faccoes.ts`). `undefined` === 'calmo' — sem linha de migração, e
   * voltar a calmo tira o campo. NUNCA sai no recorte do jogador.
   */
  alerta?: NivelAlerta
  /**
   * ESTEIRAS (movimento imposto). `undefined` === nenhuma — mesmo padrão de
   * `hazards`: mapa de antes abre igual, a última removida tira o campo.
   * Leitura segura em `lib/conveyors.ts` → `readConveyors`. NUNCA sai no
   * recorte do jogador.
   */
  conveyors?: Conveyor[]
  /** O VISUAL DAS FICHAS (22/12/2026, itens 33 e 34, `types/mapa/visualDasFichas.ts`). Ausente = o desenho de antes. Só do mestre. Grava o formato 8. */
  visualDasFichas?: FichasNaCena
}

export type TipoDePerigo = 'fogo' | 'agua'

/**
 * Um perigo que se alastra sala a sala. `salas`: ids das Salas (`Region`)
 * tomadas agora. `cinzas`: só no fogo, as Salas que já queimaram — não queimam
 * de novo. O id é do mestre e nunca sai para o jogador.
 */
export interface Perigo {
  id: string
  tipo: TipoDePerigo
  salas: string[]
  /** `undefined` === nenhuma sala em cinza (água, ou fogo que ainda não avançou): sem linha de migração — quem confere o campo é `perigosFromFile`. */
  cinzas?: string[]
}

/** MAPA POR ANDARES: de que prédio a cena é andar, e o rótulo curto que o jogador lê na aba. */
export interface SceneFloor {
  /** Nome do prédio, do mestre: junta as cenas. Nunca vai ao jogador. */
  predio: string
  /** Rótulo da aba (1F, 2F, B1): até 4 letras e dígitos maiúsculos (`cleanFloorLabel`). */
  rotulo: string
  /** A VISTA DO JOGADOR: andar secreto. Sai do retrato de quem ainda não pisou nele, e nem o nome viaja. */
  secreto?: true
}

/** Calmo → atento → caçada: o quanto a cena já sabe que o grupo está lá. */
export type NivelAlerta = 'calmo' | 'atento' | 'cacada'
