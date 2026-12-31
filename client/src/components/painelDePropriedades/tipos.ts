/** As props do painel de propriedades e a ligação dos pisos (Fase 3: saíram do PropertiesPanel.tsx, que reexporta `PisosWiring`). */
import type { ReactNode } from 'react'
import type { DrawingTool } from '../../types/tools'
import type { Drawing, FloorPiece, Light, Prop, Region, Stair, Token, Wall } from '../../types/map'
import type { TokenCarryWiring } from '../../lib/party'
import type { PropertyGroupId } from '../../lib/toolProperties'
import type { TransicaoEscolhida } from '../../transicoes/catalogo'
import type { DrawingStyleControlsProps } from '../DrawingStyleControls'
import type { PathStyleControlsProps } from '../PathStyleControls'
import type { GridControlsProps } from '../GridControls'
import type { TokenPersonagemControlsProps } from '../TokenPersonagemControls'
import type { PropPlayerControlsProps } from '../PropPlayerControls'
import type { SelectionControlsProps } from '../SelectionControls'
import type { NadaSelecionadoProps } from '../NadaSelecionado'
import type { ToolVariantBindings } from '../ToolVariantMenu'
import type { WallDoorControlsProps } from '../WallDoorControls'
import type { DoorKindControlsProps } from '../DoorKindControls'
import type { DoorModeControlsProps } from '../DoorModeControls'
import type { TextLabelControlsProps } from '../TextLabelControls'
import type { RegionStyleControlsProps } from '../RegionStyleControls'
import type { PolygonSidesControlsProps } from '../PolygonSidesControls'
import type { LayersPanelProps } from '../LayersPanel'
import type { TerritorioControlsProps } from '../TerritorioControls'
import type { TokenImageControlsProps } from '../TokenImageControls'
import type { TokenNameControlsProps } from '../TokenNameControls'
import type { TokenColorControlsProps } from '../TokenColorControls'
import type { TokenPlayerCharacterControlsProps } from '../TokenPlayerCharacterControls'
import type { TokenSizeControlsProps } from '../TokenSizeControls'
import type { TokenNpcControlsProps } from '../TokenNpcControls'
import type { TokenConditionControlsProps } from '../TokenConditionControls'
import type { TokenWatchControlsProps } from '../TokenWatchControls'
import type { TokenPatrolControlsProps } from '../TokenPatrolControls'
import type { TokenCarryControlsProps } from '../TokenCarryControls'
import type { VeiculoDaFichaProps } from '../veiculo/VeiculoDaFicha'
import type { LightControlsProps } from '../LightControls'
import type { TokenLightsControlsProps } from '../TokenLightsControls'
import type { TokenSeenByProps } from '../TokenSeenBy'
import type { WallStyleControlsProps } from '../WallStyleControls'
import type { StairControlsProps } from '../StairControls'
import type { RoomControlsProps } from '../RoomControls'
import type { ItemTransformControlsProps } from '../ItemTransformControls'
import type { MobiliaControlsProps } from '../MobiliaControls'
import type { LineCapControlsProps } from '../LineCapControls'
import type { AvisoParedePresaProps, ParedesAoRedorControlsProps } from '../ParedesAoRedorControls'
import type { LineShapeControlsProps } from '../LineShapeControls'
import type { FillControlsProps } from '../FillControls'
import type { RegionSplitControlsProps } from '../RegionSplitControls'
import type { RegionAguaControlsProps } from '../RegionAguaControls'
import type { AreaSelectionControlsProps } from '../AreaSelectionControls'
import type { AlignDistributeControlsProps } from '../AlignDistributeControls'
import type { FloorPieceControlsProps } from '../FloorPieceControls'
import type { FloorStyleControlsProps } from '../FloorStyleControls'
import type { FloorLayersListProps } from '../FloorLayersList'
import type { PlayerSecretControlsProps } from '../PlayerSecretControls'
import type { AreaTriggerControlsProps } from '../AreaTriggerControls'
import type { ConcealZoneControlsProps } from '../ConcealZoneControls'
import type { ConcealBrushControlsProps } from '../ConcealBrushControls'
import type { PinControlsProps } from '../PinControls'
import type { PinIconControlsProps } from '../PinIconControls'
import type { TokenLibraryPanelProps } from '../TokenLibraryPanel'
import type { AcervoDeItensPanelProps } from '../AcervoDeItensPanel'
import type { AcervoDePuzzlesPanelProps } from '../acervoDePuzzles/AcervoDePuzzlesPanel'
import type { ItemNoChaoControlsProps } from '../ItemNoMapaControls'
import type { MapaVivoDaCena } from '../livro/PaginaCena'
import type { AmbienteDaCenaControlsProps } from '../AmbienteDaCenaControls'

export interface PropertiesPanelProps {
  /** MAPA DO MUNDO aberto: as páginas Cena e Ficha dele no lugar das do mapa. Ausente = mapa comum. */
  doMundo?: { cena: ReactNode; ficha: ReactNode }
  /** Seção "Cenas" da aventura, montada por quem sabe da aventura (App). */
  scenes?: ReactNode
  /** Seção "Estado do mundo" da aventura (Maré, Giro…), logo abaixo das Cenas. Ausente no mapa solto. */
  worldState?: ReactNode
  /**
   * ESTADO DO MUNDO — "Depende do estado" da porta, do pino de viagem, da zona
   * oculta e da luz selecionados, cada um dentro da seção do seu elemento.
   * Montados pelo App (`DependeDoEstadoControls.tsx`), que sabe da aventura;
   * ausentes no mapa solto.
   */
  estadoDaPorta?: ReactNode
  estadoDoPino?: ReactNode
  estadoDaZona?: ReactNode
  estadoDaLuz?: ReactNode
  /** PERIGO QUE SE ALASTRA — bloco "Perigo" da Sala selecionada (`PerigoDaSalaControls.tsx`), montado pelo App. */
  perigoDaSala?: ReactNode
  /** A SALA QUE INUNDA (6a) — bloco "Água sobe" da Sala selecionada (`EnchenteDaSalaControls.tsx`), montado pelo App. */
  enchenteDaSala?: ReactNode
  /** PLATAFORMAS (mecânica 3b) — bloco "Plataforma" da Sala selecionada (`PlataformaDaSalaControls.tsx`), montado pelo App. */
  plataformaDaSala?: ReactNode
  /** SALA EM DUAS CORES da sala selecionada; ausente = sem o bloco. */
  regionSplit?: RegionSplitControlsProps
  /** "É água" da região selecionada (`Region.agua`); ausente = sem a chave (nada selecionado, continente). */
  regionAgua?: RegionAguaControlsProps
  /** ROTINA DO NPC da ficha selecionada (`RotinaDaFichaControls.tsx`), montada pelo App; ausente no mapa solto. */
  rotinaDaFicha?: ReactNode
  /** Seção "Objetos do mapa" (busca e "Ir até lá"), montada pelo App, que sabe da câmera e da seleção. */
  objects?: ReactNode
  /** "Fora do mapa", no alto da página Cena: só aparece com peça além da borda. */
  foraDoMapa?: ReactNode
  /**
   * "Neste mapa" da página Ficha sem seleção (fatia 7): a cena aberta e o mesmo
   * "ir até" da lista de objetos (seleciona e leva a câmera). Ausente = sem a lista.
   */
  nesteMapa?: NadaSelecionadoProps['nesteMapa']
  /**
   * As preferências da PRÓXIMA peça (forma, tinta, tamanho...), as mesmas do
   * cantinho da barra (App.tsx): a ficha da ferramenta mostra os eixos que os
   * controles de sempre não têm. Ausente = só os controles de sempre.
   */
  variantes?: ToolVariantBindings
  mapName: string
  mapWidth: number
  mapHeight: number
  mapGrid: number
  /** "Mapa vivo: ligado" da página Cena, que abre o "Configurar cena" nessa seção. */
  mapaVivo?: MapaVivoDaCena
  /** "Ambiente da cena" da página Cena (Luz L4c); ausente, a ficha não aparece. */
  ambiente?: AmbienteDaCenaControlsProps
  activeTool: DrawingTool
  /** F4 (integrador I8) — N2 "painel contextual": saída de
   *  `relevantPropertyGroups` (lib/toolProperties.ts), computada em App.tsx a
   *  partir de `activeTool` + o que está selecionado. Cada seção abaixo
   *  decide visibilidade checando `groups.has('...')` via `ToolPropertiesSection`,
   *  em vez do `show*` booleano disperso que existia antes desta fase. */
  groups: ReadonlySet<PropertyGroupId>
  /** F4 — N2/B2 "ponta da linha". `null` = nenhuma fonte aplicável agora
   *  (nem ferramenta brush/line/curve ativa, nem freehand/line/curve
   *  selecionado) — `ToolPropertiesSection` já esconderia a seção pelo grupo,
   *  mas sem um valor concreto não haveria o que passar pro controle. */
  lineCap: LineCapControlsProps | null
  /** PAREDES AO REDOR do desenho selecionado (`paredesAoRedorDoPainel`).
   *  Ausente/`null` = nenhum desenho que aceite paredes selecionado. */
  paredesAoRedor?: ParedesAoRedorControlsProps | null
  /** Parede PRESA a um desenho selecionada: o aviso no lugar dos controles
   *  de parede (`avisoDaParedePresa`). Ausente/`null` = parede comum. */
  paredePresa?: AvisoParedePresaProps | null
  /** Fase 5 — B2 "dobrar a linha": converte `line` ⇄ `curve` (segmented
   *  control "Reta | Curva", `LineShapeControls.tsx`). `null` = nada
   *  selecionado é `line` nem `curve` (seção não aparece). */
  lineShape: LineShapeControlsProps | null
  /** F4 — N2 "tirar o fundo" (Região/Sala e forma preenchível selecionada). */
  fill: FillControlsProps
  /** F4 — N3 "ferramenta de seleção de área". */
  areaSelection: AreaSelectionControlsProps
  /** Alinhar e distribuir os itens selecionados (aparece com 2+ itens). */
  alignDistribute: AlignDistributeControlsProps
  drawingStyle: DrawingStyleControlsProps
  /** Cor e largura do PRÓXIMO caminho (ferramenta "Caminho"). */
  pathStyle: PathStyleControlsProps
  grid: GridControlsProps
  layers: LayersPanelProps
  selection: SelectionControlsProps
  selectedWall: Wall | null
  wallDoor: Omit<WallDoorControlsProps, 'door'>
  doorKind: DoorKindControlsProps
  /** "Porta | Vão aberto": o que o clique da ferramenta Porta abre na parede. */
  doorMode: DoorModeControlsProps
  wallStyle: WallStyleControlsProps
  selectedProp: Prop | null
  /** F3, contrato do agente C4 — rotação/travar/ocultar do Objeto selecionado. */
  propTransform: Omit<ItemTransformControlsProps, 'title' | 'rotation' | 'locked' | 'hidden' | 'secret'>
  /** "Rótulo para jogadores" e "Mostrar imagem ao jogador" do Objeto selecionado. */
  propPlayer: Omit<PropPlayerControlsProps, 'label' | 'showImage'>
  /** Seção "Móvel" (tipo e aparência) — só aparece quando o Objeto selecionado é um móvel desenhado. */
  propMobilia: Omit<MobiliaControlsProps, 'prop'>
  /**
   * ITEM NO CHÃO (entrega 5): quando o Objeto selecionado é a imagem de um
   * item, a seção dele (nome, modo de pegar, quantidade, trocar para pino)
   * toma o lugar de "Móvel" e "Para os jogadores". Ausente = nunca aparece.
   */
  itemNoChao?: Omit<ItemNoChaoControlsProps, 'item' | 'forma'>
  selectedToken: Token | null
  tokenName: Omit<TokenNameControlsProps, 'name' | 'publicName'>
  tokenImage: Omit<TokenImageControlsProps, 'image'>
  /** Cor da ficha selecionada — separa aliado de inimigo no meio da luta. */
  tokenColor: Omit<TokenColorControlsProps, 'color'>
  /** Tamanho da ficha em QUADRADOS da grade — para o dragão não ficar do
   *  tamanho do rato. */
  tokenSize: Omit<TokenSizeControlsProps, 'size'>
  /** Marca de NPC — tira a ficha dos botões "Atribuir" de um clique do painel da sala. */
  tokenNpc: Omit<TokenNpcControlsProps, 'npc'>
  /**
   * "Levar para…" da ficha sem dono (NPC, monstro) para outra cena. Ausente =
   * sem o controle (quem monta o painel sem aventura).
   */
  tokenSceneCarry?: TokenCarryWiring
  /** Tocha presa (ou luz solta sob a ficha): o clique no mapa pega a ficha,
   *  então o caminho para a luz é pelo painel da ficha. */
  tokenLights: TokenLightsControlsProps
  /** Condições da ficha selecionada (envenenado, caído...) — marcadas no meio da luta. */
  tokenCondition: Omit<TokenConditionControlsProps, 'conditions'>
  /** OLHOS DO GUARDA: liga a vigia da ficha de NPC e diz como ela olha. */
  tokenWatch: Omit<TokenWatchControlsProps, 'watch'>
  /** ROTA DE PATRULHA: marca a ronda do NPC e o faz andar um passo. */
  tokenPatrol: Omit<TokenPatrolControlsProps, 'patrol'>
  /** LEVAR FICHA JUNTO: quem leva a ficha selecionada, quem ela leva, a quem pode ser presa, e as ações. */
  tokenCarry: Omit<TokenCarryControlsProps, 'tokenId'>
  /** "Visto por" da ficha sem dono (`HostBridge.tokenSeenBy`). Ausente = sala fechada. */
  tokenSeenBy?: Omit<TokenSeenByProps, 'tokenId'>
  /**
   * VEÍCULO COM LUGARES: faz da ficha um cesto/bote e marca quem está a
   * bordo. Ausente = sem o controle (quem monta o painel sem essa ligação).
   */
  tokenVehicle?: VeiculoDaFichaProps
  /** F3, contrato do agente C4 — rotação/travar/ocultar do Token selecionado. `onCongeladoChange`: o "Congelado" (CONGELAR FICHA). */
  tokenTransform: Omit<ItemTransformControlsProps, 'title' | 'rotation' | 'locked' | 'congelado' | 'hidden' | 'secret'>
  /** "Ficha de jogador" do Token selecionado: entra na lista de quem chega sem personagem. */
  tokenPlayerCharacter: Omit<TokenPlayerCharacterControlsProps, 'playerCharacter'>
  /** "Personagem" do token (liga ao personagem da aventura). Ausente no mapa solto: sem aventura não há personagem. */
  tokenPersonagem?: Omit<TokenPersonagemControlsProps, 'characterId'>
  selectedTextLabel: Extract<Drawing, { kind: 'text' }> | null
  textLabel: Omit<TextLabelControlsProps, 'text' | 'color' | 'fontSize' | 'fontFamily'>
  /** "Travar movimentação" da Região/Sala selecionada (pedido de 18/09/2026:
   *  a ilha arrastada sem querer no meio da sessão). Só `onLockedChange`:
   *  Região não tem `rotation` no schema, o render ignora `hidden`, e
   *  "Oculto para jogadores" já mora no grupo `playerVisibility`. */
  regionTransform: Pick<ItemTransformControlsProps, 'onLockedChange'>
  selectedRegion: Region | null
  regionStyle: RegionStyleControlsProps
  room: Omit<
    RoomControlsProps,
    | 'name'
    | 'shape'
    | 'axisAligned'
    | 'width'
    | 'height'
    | 'rotation'
    | 'locked'
    | 'nameHiddenFromPlayers'
    | 'labelStyle'
    | 'roof'
    | 'modeloDoTeto'
    | 'corDoTeto'
    | 'comodo'
    | 'textoAoEntrar'
    | 'notaDoMestre'
    | 'dark'
    | 'dentroVeFora'
    | 'foraVeDentro'
    | 'faccao'
    | 'raioDeVisao'
    // O painel passa o id da Sala selecionada (a dica da pílula lê a store por ele).
    | 'salaId'
    // As fichas Aparência e Trava levam os blocos que o painel já monta para a região.
    | 'aparencia'
    | 'resumoDaAparencia'
    | 'trava'
  > &
    // Obrigatória aqui (opcional no RoomControls): sem ela o campo "Raio de
    // visão aqui" some do painel, e esquecê-la no App tem de quebrar o tipo.
    Required<Pick<RoomControlsProps, 'onRaioDeVisaoChange'>>
  selectedLight: Light | null
  /** `onVistaDeLongeChange` obrigatória pelo mesmo motivo de `room.onRaioDeVisaoChange`. */
  lightControls: Omit<LightControlsProps, 'color' | 'intensity' | 'attachedTokenId' | 'vistaDeLonge' | 'porEstado' | 'acesaEm' | 'ritmo'> &
    Required<Pick<LightControlsProps, 'onVistaDeLongeChange'>>
  /** Luz L3 (Fase 6: a luz solta e os fogos que iluminam): com a ferramenta Luz na mão. Ausente/`false` = a seção não aparece. */
  luzSolta?: boolean
  selectedStair: Stair | null
  stairControls: Omit<StairControlsProps, 'direction' | 'shape'>
  /**
   * PISOS NA MESMA CENA: "Piso" da ficha e da escada, e "Leva ao piso" da
   * escada. Ausente = sem os campos (quem monta o painel sem essa ligação).
   */
  pisos?: PisosWiring
  polygonSides: PolygonSidesControlsProps
  /** Chão por peças — peça selecionada (`null` = nenhuma) e seus controles. */
  selectedFloorPiece: FloorPiece | null
  floorPieceControls: Omit<FloorPieceControlsProps, 'piece' | 'floorFillColor'>
  /** Chão por peças — estilo do chão do mapa (a conversão da imagem fica no menu Arquivo do livro do mestre). */
  floorStyle: FloorStyleControlsProps
  /** "Camadas do chão": peças do chão com cor, trava e ordem. Ausente = sem a seção. */
  floorLayers?: FloorLayersListProps
  /** A5 — "Oculto para jogadores" da Região/Escada/Desenho selecionado; `null` = nenhum. */
  playerSecret: PlayerSecretControlsProps | null
  /** GATILHO DE ÁREA da Região/Sala selecionada; `null` = nenhuma região selecionada. */
  areaTrigger: AreaTriggerControlsProps | null
  /** A5 — zona oculta aberta no painel; `null` = nenhuma. */
  concealZone: ConcealZoneControlsProps | null
  /** Pincel de revelar: "Revelar | Esconder" e a largura do próximo traço. */
  concealBrush: ConcealBrushControlsProps
  /**
   * Ponto de interesse: tipo do próximo pino, ou o pino aberto no painel.
   * Com `pinId` (o pino aberto) o painel vira a FICHA DO PINO (fatia 12);
   * sem ele, fica o painel de antes.
   */
  pin: Omit<PinControlsProps, 'iconChoice'> & { pinId?: string }
  /** Ícone do ponto de interesse — mesmo par de estados de `pin`. */
  pinIcon: Omit<PinIconControlsProps, 'pinSelected'>
  /** Há um pino aberto no painel — conta como seleção para o título do topo. */
  pinSelected: boolean
  /** Estante de NPCs prontos, global do app (pedido de 18/09/2026). */
  tokenLibrary: TokenLibraryPanelProps
  /** ACERVO DE ITENS, logo abaixo dos tokens: do app, como eles. Ausente = sem a seção. */
  acervoDeItens?: AcervoDeItensPanelProps
  /** A aba Puzzles do Acervo: as peças juntas pelo puzzle. Ausente, sem a aba. */
  acervoDePuzzles?: AcervoDePuzzlesPanelProps
  /** FACÇÃO E ALERTA do mapa inteiro ("Território"). Ausente = sem a seção. */
  territorio?: TerritorioControlsProps
}

/** PISOS NA MESMA CENA — as gravações do painel, por id (a seleção quem sabe é o painel). */
export interface PisosWiring {
  onTokenPisoChange: (tokenId: string, piso: number) => void
  onStairPisosChange: (stairId: string, mudanca: { piso?: number; levaAoPiso?: number | null }) => void
  /** TRANSIÇÃO ESPECIAL da escada que leva a outro piso (`undefined` = nenhuma). */
  onStairTransicaoChange?: (stairId: string, transicao: TransicaoEscolhida | undefined) => void
  /** O piso em edição no editor (o que o canvas mostra e onde o mestre constrói). */
  pisoAtivo: number
  /** "Editar o 1º piso" da escada: leva o editor ao outro lado dela. */
  onEditarPiso: (piso: number) => void
  /** "Levar ao piso" da seleção inteira; o editor vai junto. */
  onLevarSelecaoAoPiso: (piso: number) => void
}
