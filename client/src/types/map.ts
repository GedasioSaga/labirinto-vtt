import type { DocumentoNoMapa, PapelNoChao } from '../documentos/tipos'
import type { SelectionKind } from './tools'
import type { CamadaDoJogador, CamadaId, ModeloDeCamadas, NaCamada } from './mapa/camadas'
import type { Wall } from './mapa/paredes'
import type { Light } from './mapa/luzes'
import type { RegionPoint } from './mapa/salas'
import type { AlturaDeUmPiso, EscolhaDoTema, NoPiso, TemaDeUmPiso } from './mapa/pisos'
import type { Pin } from './mapa/pinos'
import type { AreaTrigger, ConcealZone, Conveyor, Hazard, Region } from './mapa/regioesEAreas'
import type { Token } from './mapa/fichas'
import type { Prop } from './mapa/objetos'
import type { Drawing } from './mapa/desenhos'
import type { Stair } from './mapa/escadas'
import type { Agua, FloorPiece, FloorStyle } from './mapa/chaoEAgua'
import type { MapFrame, MapLine, MapMarker, MarcaNoLugar } from './mapa/linhasEMarcas'
import type { EncaixeNaGrade, GridSettings, GridShape, MapScale, MeasurementMode, MovementRules } from './mapa/gradeEMedida'
import type { Desafio } from './mapa/desafios'

export { LAYER_IDS } from './mapa/camadas'
export type { LayerId, CamadaPadraoId, CamadaLivreId, CamadaId, CamadaDef, ModeloDeCamadas, CamadaDoJogador, NaCamada, PlayerSecret } from './mapa/camadas'
export type { WallThicknessPreset, WallThickness, FeitioDaParede, MaterialDaParede, AcabamentoDaParede, Wall } from './mapa/paredes'
export type { DoorKind, DoorState, DoorSide } from './mapa/portas'
export type { RegraDeEstado, EfeitoDeEstado, EfeitoNaPorta, EfeitoNaZona, EfeitoNaLuz } from './mapa/estadoDoMundo'
export type { Light } from './mapa/luzes'
export type { RegionPoint, RoomMeta } from './mapa/salas'
export type { NoPiso, AlturaDoPiso, AlturaDeUmPiso, IdDoTema, EscolhaDoTema, TemaDeUmPiso } from './mapa/pisos'
export type { PinKind, PinDestination, PinExitLabel, ExitPassage, PinExit, PinPassage, PinPass, PinBlockReason, CabineNaParada, PinIcon, PinLockForm, PinLock, PinLockPublic, PinColecao, FonteNoPreludio, Pin, LojaItem, PinCard } from './mapa/pinos'
export type { PinItem, DadosDoItem, RequisitosNaVaga, EfeitoDoItem, PecasDoEfeito, ValorDasPecas, LuzDoItem, CarriedItem } from './mapa/itens'
export type { ConcealZone, HazardKind, Hazard, AreaTriggerKind, AreaTrigger, ConveyorDirection, Conveyor, Region, RegionSplitDirection, RegionSplit } from './mapa/regioesEAreas'
export type { TokenHealth, TokenCondition, PrazoDeCondicao, CondicaoPropria, OrigemDaCondicao, RegraDaCondicao, TokenWatch, TokenVehicle, WatchAlert, TokenPatrol, ModoDaPatrulha, PontoDaPatrulha, PassoDaPatrulha, TipoDePassoDaPatrulha, Token, TokenAboard, TokenCompanion, RotinaDoNpc, PostoDaRotina, TokenContract } from './mapa/fichas'
export type { TipoDeArmadilha, ArmadilhaDoObjeto, ItemNoConteudo, AberturaDoObjeto, ConteudoDoObjeto, Prop, TipoMobilia, VistaMobilia, FormaDoTapete, FormaDosPratos, FogoDoMovel, FormaDaPilha, FormaGravadaDaPilha, FormaDoChafariz, AguaDoChafariz, FormaGravadaDoChafariz, VentoDoMovel, FormaDoMoinho, FormaGravadaDoVento, FormaDaPonte, FormaGravadaDaPonte, FormaDaCova, FormaGravadaDaCova, FormaGravadaDaMontanha, FormaGravadaDaPintura, ImagemDaPintura } from './mapa/objetos'
export type { DrawingPoint, DrawingCap, FreehandTexture, DrawingDash, PontosChave, PassagemDaParede, ParedesDoDesenho, ComParedesAoRedor, ComTrava, Drawing } from './mapa/desenhos'
export type { StairDirection, StairShape, StairSegment, Stair, MaterialDaEscada, TomDaMadeiraDaEscada, EstadoDoMetalDaEscada, FeitioDaPedraDaEscada } from './mapa/escadas'
export type { FloorShape, FloorNoise, FloorModifiers, FloorPiece, TipoDeAgua, CorProntaDaAgua, RecorteDaAgua, TracoDeAreia, Agua, FloorStyle } from './mapa/chaoEAgua'
export type { MapLine, MapMarker, MarcaRumo, MarcaNoLugar, MapFrame } from './mapa/linhasEMarcas'
export type { GridShape, EncaixeNaGrade, GridSettings, MapScale, MeasurementMode, MovementRules } from './mapa/gradeEMedida'
export type { LugarDoDesafio, TipoDoLugarDoDesafio, OutroLugarDoDesafio, QuemChamaODesafio, Desafio } from './mapa/desafios'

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

/**
 * DIA/TARDE/NOITE: o período da sessão (`Adventure.periodo`) e o de uma cena
 * (`MapData.periodoFixo`). Quem diz o período de uma cena é `lib/periodo.ts`
 * (`periodoDaCena`). O 'manha' do relógio antigo é lido como 'dia' e nunca é
 * gravado (`lerPeriodo`).
 */
export type Periodo = 'dia' | 'tarde' | 'noite'

/** Tinta de ambiente de um período numa cena: `cor` em `#rrggbb`, `forca` de 0 a 1. Campo ausente = o padrão. */
export interface AmbienteDoPeriodo {
  cor?: string
  forca?: number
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
  /** Passo máximo e ocupação das fichas dos jogadores. `undefined` = livre. */
  movement?: MovementRules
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
   * no RECORTE do jogador, e só com as nuvens ligadas: o host o calcula SÓ do
   * chão que o recorte manda (acabamento do relevo, 10/10/2026). Tirado do chão
   * inteiro, a caixa entregaria até onde vai o chão da zona oculta, da sala
   * secreta e da névoa. Quando o chão dele cresce, a nuvem segue de onde
   * estava (`pixi/drawNuvens.ts`), sem pular. O arquivo do mapa não o lê nem
   * grava (o mestre sempre calcula o dele).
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
}

/** O que um risco do pincel de penhasco faz: `riscar` põe penhasco na costa debaixo dele, `apagar` tira. */
export type ModoDoPenhasco = 'riscar' | 'apagar'

/** Quanto a parede de um risco de penhasco desce para o mar (`AJUSTE_DO_PENHASCO.fator` em `lib/relevo.ts`). */
export type AlturaDoPenhasco = 'baixo' | 'medio' | 'alto'

/**
 * Um risco do pincel de penhasco (`lib/penhasco.ts`). `piso` (`NoPiso`): o
 * piso em que foi riscado; ausente = térreo, mapa de antes abre igual.
 */
export interface TracoDePenhasco extends NoPiso {
  id: string
  modo: ModoDoPenhasco
  /** Raio do pincel, em px de mundo. */
  raio: number
  /** O caminho do pincel, em px de mundo. Um ponto só é um toque (um disco). */
  pontos: RegionPoint[]
  /**
   * A altura da parede deste risco. Ausente = Médio, a parede de antes da
   * altura existir: o mapa antigo abre igual, sem linha de migração, e o risco
   * Médio nem escreve o campo. Só o risco que põe penhasco tem altura (a
   * borracha tira de todas).
   */
  altura?: AlturaDoPenhasco
}

/** Espessura da parede de um barranco: 10, 16 ou 24 px num quadrado de 32 (`lib/barranco.ts`). */
export type AlturaDoBarranco = 'baixo' | 'medio' | 'alto'

/**
 * O material da face de um barranco (17/11/2026; os tons de cada um em
 * `texturas/meioTermo/barrancoPorChao.ts`). No risco e no quadrado alto,
 * ausente = Automático: o material sai do chão pintado no lado alto
 * (`lib/materialDoBarranco.ts`).
 */
export type MaterialDoBarranco = 'terra' | 'pedra' | 'areia' | 'neve' | 'grama'

/**
 * Um risco de barranco: a beira de cima, cortada livre (não segue a grade).
 * `lado` é para onde a parede cai (o lado BAIXO): 1 ou -1 em relação ao
 * sentido do risco. Altura ausente = Médio. Material ausente = Automático: o
 * mapa de antes abre igual.
 */
export interface RiscoDeBarranco extends NoPiso {
  id: string
  pontos: RegionPoint[]
  lado: 1 | -1
  altura?: AlturaDoBarranco
  material?: MaterialDoBarranco
}

/**
 * Um quadrado alto da área (platô). `alturas[k - 1]` é a espessura da parede
 * do degrau `k`; o nível do quadrado é `alturas.length` (1 a 3). Material
 * ausente = Automático.
 */
export interface QuadradoAlto extends NoPiso {
  x: number
  y: number
  alturas: AlturaDoBarranco[]
  material?: MaterialDoBarranco
}

/** Uma rampa: o vão de terra no barranco mais perto deste ponto (px de mundo). */
export interface RampaDeBarranco extends NoPiso {
  id: string
  x: number
  y: number
}

/** O brilho no fundo de um abismo (`lib/abismo.ts`): brasa vermelha ou verde. Ausente = sem brilho. */
export type BrilhoDoAbismo = 'brasa' | 'verde'

/**
 * Um abismo (`MapData.abismos`): a boca do buraco, um contorno fechado em px
 * de mundo. `piso` (`NoPiso`): ausente = térreo. `ilhas` (17/11/2026, o abismo
 * por pincel): chão de pé dentro do buraco, cada uma um contorno fechado
 * dentro da boca; o abismo contornado à mão não tem.
 */
export interface Abismo extends NoPiso {
  id: string
  pontos: RegionPoint[]
  brilho?: BrilhoDoAbismo
  ilhas?: RegionPoint[][]
}

/** Um quadrado cavado do abismo por pincel. `brilho`: o do buraco dele (ausente = sem brilho). `piso` (`NoPiso`): ausente = térreo. */
export interface QuadradoDoAbismo extends NoPiso {
  x: number
  y: number
  brilho?: BrilhoDoAbismo
}

/** O abismo pintado do mapa (`MapData.abismoPintado`, `lib/abismoPintado.ts`). */
export interface AbismoPintado {
  /** Lado do quadrado, em px de mundo (a grade de quando o primeiro traço nasceu). */
  quadrado: number
  /** Onde fica o canto do quadrado (0, 0), em px de mundo. */
  origem: RegionPoint
  quadrados: QuadradoDoAbismo[]
}

/** O barranco do mapa (`MapData.barranco`). */
export interface BarrancoDoMapa {
  /** Lado do quadrado da área alta, em px de mundo (a grade de quando a área nasceu). */
  quadrado: number
  /** Onde fica o canto do quadrado (0, 0), em px de mundo. */
  origem: RegionPoint
  riscos: RiscoDeBarranco[]
  quadrados: QuadradoAlto[]
  rampas: RampaDeBarranco[]
}

/**
 * Um passo da ferramenta Texturas (`lib/texturas.ts`), na ordem do mapa:
 * - `pincel`: pinta a `textura` debaixo do caminho;
 * - `borracha`: tira a textura (qualquer uma) debaixo do caminho;
 * - `balde`: enche a parte À VISTA de uma região ou de um desenho pintado (a
 *   forma menos o que está desenhado por cima dela), lida na hora de pintar;
 * - `sala`: a sala `regiao` nasceu aqui, depois dos passos de antes — tira a
 *   textura deles de dentro dela (o chão da sala fica por cima); o que vem
 *   depois cobre a sala de novo (`salasPorCimaDasTexturas`, pedido de 12/10/2026);
 * - `esvaziar`: o Alt + clique do Balde — tira a textura (qualquer uma) da
 *   forma inteira do `alvo`, com força cheia (pedido de 12/11/2026).
 * `forca` (0 a 1) é o quanto o passo cobre o que veio antes: 1 cobre tudo.
 * `piso` (`NoPiso`): o piso em que o passo foi feito; ausente = térreo, mapa
 * de antes abre igual. Cada piso pinta só os passos dele (`mapaDoPiso`).
 * Passo de tipo desconhecido (de uma versão mais nova do app) sai na leitura
 * (`lib/texturas.ts`, `lerTexturas`), e o resto da lista fica.
 */
export type PinceladaDeTextura = NoPiso & (
  | { id: string; tipo: 'pincel'; textura: string; forca: number; raio: number; pontos: RegionPoint[] }
  | { id: string; tipo: 'borracha'; forca: number; raio: number; pontos: RegionPoint[] }
  | { id: string; tipo: 'balde'; textura: string; forca: number; alvo: AlvoDoBalde }
  | { id: string; tipo: 'sala'; regiao: string }
  | { id: string; tipo: 'esvaziar'; alvo: AlvoDoBalde }
)

/**
 * A neblina do mapa inteiro (`lib/neblina.ts`): a chave, a intensidade (0 a
 * 100, a opacidade) e a densidade (0 a 100, quanto da área a bruma cobre:
 * tufos esparsos embaixo, quase sem buraco em cima). Densidade ausente = 50, o
 * visual de antes dela existir.
 */
export interface NeblinaDoMapa {
  ligada: boolean
  intensidade: number
  densidade?: number
}

/** Quanto de um efeito de partícula a cena mostra (`lib/particulasDaCena.ts`). */
export type QuantidadeDeParticulas = 'pouca' | 'media' | 'muita'

/**
 * As partículas da cena (`lib/particulasDaCena.ts`): cada efeito na sua
 * quantidade; efeito ausente = desligado.
 */
export interface ParticulasDaCena {
  fumaca?: QuantidadeDeParticulas
  brasas?: QuantidadeDeParticulas
}

/**
 * Um passo do pincel de Neblina (`lib/neblina.ts`): o `pincel` deixa a
 * neblina na `forca` (0 a 1) e na `densidade` (0 a 1; ausente = 0,5, o visual
 * de antes dela) debaixo do caminho, por cima do que havia ali; a `borracha`
 * tira `forca` dela (e não tem densidade). `piso` (`NoPiso`): o piso em que o
 * passo foi feito; ausente = térreo.
 */
export type PinceladaDeNeblina = NoPiso & { id: string; tipo: 'pincel' | 'borracha'; forca: number; raio: number; pontos: RegionPoint[]; densidade?: number }

/**
 * Os efeitos de partícula da ferramenta Ambiente (`lib/ambiente.ts`). A
 * neblina é o sexto efeito do painel, mas mora nos campos dela.
 */
export type EfeitoDoAmbiente = 'chuva' | 'brasas' | 'neve' | 'folhas' | 'fumaca'

/** A chave do mapa inteiro de um efeito: ligada e a intensidade (0 a 100). */
export interface EfeitoNoMapa {
  ligada: boolean
  intensidade: number
}

/** O que cai no efeito "Folhas e cinzas". Ausente = folhas. */
export type TipoDeFolhas = 'folhas' | 'cinzas' | 'duas'

/** As 8 direções do vento, para onde ele sopra (N = para cima na tela). */
export type DirecaoDoVento = 'NO' | 'N' | 'NE' | 'O' | 'L' | 'SO' | 'S' | 'SE'

/** O vento da cena: um só para todos os efeitos. `forca` de 0 (calmo) a 100 (ventania). */
export interface VentoDaCena {
  direcao: DirecaoDoVento
  forca: number
}

/** Relâmpago na chuva forte. Ausente = raro (decisão do mestre de 12/11/2026). */
export type FrequenciaDoRelampago = 'nao' | 'raro' | 'frequente'

/**
 * O ambiente da cena (`lib/ambiente.ts`). Efeito ausente = desligado; as
 * opções ausentes valem o padrão aprovado (relâmpago raro, som da chuva
 * ligado, chão que molha e junta neve).
 */
export interface AmbienteDoMapa {
  vento?: VentoDaCena
  chuva?: EfeitoNoMapa
  brasas?: EfeitoNoMapa
  neve?: EfeitoNoMapa
  folhas?: EfeitoNoMapa & { tipo?: TipoDeFolhas }
  fumaca?: EfeitoNoMapa
  relampago?: FrequenciaDoRelampago
  /** `false` = sem o som da chuva. */
  somDaChuva?: boolean
  /** `false` = o chão não molha nem junta neve. */
  chaoMolha?: boolean
}

/** Um passo do pincel do Ambiente: o passo da neblina com o efeito dele. */
export type PinceladaDeAmbiente = PinceladaDeNeblina & { efeito: EfeitoDoAmbiente }

/**
 * A forma que o balde enche: uma região (pelo id) ou um desenho pintado (pelo
 * id), relidos a cada pintura; ou uma ÁREA FECHADA POR PAREDES (pedido de
 * 12/11/2026: "dar para colocar textura em lugar só com apertar sendo o limite
 * as paredes"), guardada pelos `pontos` do contorno no momento do clique —
 * mexer nas paredes depois não muda a textura. Alvo de tipo desconhecido (de
 * uma versão mais nova) tira o passo na leitura.
 */
export type AlvoDoBalde = AlvoDoBaldePorId | { tipo: 'area'; pontos: RegionPoint[] }

/** O alvo de balde que aponta para uma forma do mapa pelo id. */
export interface AlvoDoBaldePorId {
  tipo: 'regiao' | 'desenho'
  id: string
}

/** Uma textura que o mestre trouxe de uma imagem dele (`lib/texturaImportada.ts`). */
export interface TexturaImportada {
  /** `importada:<uuid>`: o dois-pontos não cabe num id do pacote nem da biblioteca. */
  id: string
  nome: string
  /** O ladrilho já reduzido, embutido (`data:image/webp;base64,...`). */
  imagem: string
}

/**
 * Um objeto da ferramenta Carimbos (`lib/carimbos.ts`), parado onde foi posto.
 * `x`/`y`: a BASE do objeto (onde ele toca o chão), em px de mundo.
 * `tamanho`: o lado natural dele no mundo, em px, já com a escolha do mestre
 * e a variação do spray — guardado pronto, para o objeto não mudar de tamanho
 * se o mapa crescer. `giro`: graus de 0 a 359; a tela escolhe o desenho que
 * gira com a luz parada (de cima à esquerda), não a imagem inteira.
 * `piso` (`NoPiso`): ausente = térreo, mapa de antes abre igual.
 */
export interface Carimbo extends NoPiso, NaCamada {
  id: string
  /** Id da biblioteca/pacote (`a-z0-9-`) ou de um importado (`importado:...`). */
  tipo: string
  x: number
  y: number
  tamanho: number
  giro: number
  /**
   * CARIMBO EDITÁVEL (Fase 2, 15/11/2026): o cadeado do item, como o de
   * `Lockable`. Só existe ligado (`true`); ausente = destravado, e o mapa de
   * antes salva igual.
   */
  locked?: true
  /**
   * "Barra a passagem" (Fase 2): a ficha do jogador não atravessa a pegada do
   * carimbo (`lib/carimbosQueBarram.ts`). Só existe ligado; ausente = não
   * barra, então o mapa de antes joga igual.
   */
  barra?: true
  /** "Tapa a visão" (Fase 2): a pegada do carimbo segura o olhar como parede. Só existe ligado. */
  tapaVisao?: true
  /**
   * GIRO LIVRE do importado (alças de 16/11/2026): a imagem gira de verdade
   * pelo `giro`. Só existe ligado, e só no importado: a bolinha de girar e os
   * botões de giro da ficha o ligam. Ausente = o jeito de antes, a imagem só
   * inclina uns graus com o giro sorteado (`radianosDoImportado`), então o
   * mapa de antes abre com a mesma cara.
   */
  giroLivre?: true
}

/** Um carimbo que o mestre trouxe de uma imagem dele (`lib/carimboImportado.ts`). */
export interface CarimboImportado {
  /** `importado:<id>`: o dois-pontos não cabe num id do pacote nem da biblioteca. */
  id: string
  nome: string
  /** A imagem já reduzida, com o fundo transparente preservado (`data:image/webp;base64,...`). */
  imagem: string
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
}

/** Calmo → atento → caçada: o quanto a cena já sabe que o grupo está lá. */
export type NivelAlerta = 'calmo' | 'atento' | 'cacada'
