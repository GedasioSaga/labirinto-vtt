/**
 * O ESTADO DO EDITOR, primeira parte de `MapStoreState` (ver `estado.ts`): o mapa
 * aberto, o desfazer (`past`/`future`), a câmera, a seleção, a área de
 * transferência e as escolhas de cada ferramenta, com os setters delas.
 */
import type { MapData, Wall, Drawing, FeitioDaParede, MaterialDaParede, AcabamentoDaParede, DoorKind, DrawingCap, DrawingDash, FreehandTexture, FloorPiece, PinIcon, PinKind, TipoMobilia, AlturaDoPenhasco, ModoDoPenhasco } from '../../types/map'
import type { Camera, Point } from '../../pixi/world'
import type { DoorMode, DrawingTool, RoomFreeKind } from '../../types/tools'
import type { SnapTargetKind, SnapTargets } from '../../pixi/grid'
import type { StairSizePreset } from '../../lib/stairs'
import { type FloorShapeKind } from '../../lib/floorTool'
import { type TamanhoDePincel } from '../../lib/floorBlocks'
import { type CamadaDoChao } from '../../lib/camadasDoChao'
import { type RevealBrushMode, type RevealBrushWidth } from '../../lib/concealBrush'
import * as mapFactory from '../../lib/mapFactory'
import { type BrushMode } from '../../lib/baldeDeTinta'
import { type CloneableEntity } from '../../lib/entityClone'
import { type ItemGroups } from '../../lib/itemGroups'
import { type LarguraDoPenhasco } from '../../lib/penhasco'
import { type AreaDoBarranco, type ModoDoBarranco, type PincelDaArea } from '../../lib/barranco'
import type { AlturaDoBarranco } from '../../types/map'
import { type ModoDaTextura } from '../../lib/texturas'
import { type ModoDoCarimbo } from '../../lib/carimbos'
import { type SelectionSet, type SelectionItem } from '../../lib/selectionModel'

/** O que Ctrl+C/Ctrl+X guardou (campo `clipboard` do estado). */
export interface MapClipboard {
  /** Mapa de onde os itens vieram, como estava no Ctrl+C/Ctrl+X. */
  readonly source: MapData
  readonly items: SelectionSet
  /** Centro do conjunto, em px de mundo do mapa de origem. */
  readonly center: Point
  /** Veio de Ctrl+X e ainda não foi colado: a primeira colagem devolve o
   *  próprio item, então a Sala mantém o nome sem "(cópia)". */
  readonly cut: boolean
}

export interface EstadoDoEditor {
  map: MapData
  past: MapData[]
  future: MapData[]
  camera: Camera
  /**
   * Onda 4, item 24 (migração do modelo de seleção) — conjunto CANÔNICO,
   * substitui os dois campos que existiam até aqui: `selection: Selection |
   * null` (um item, clique simples) e `areaSelection: AreaSelection | null`
   * (grupo, marquee — paralelo e independente do primeiro). `SelectionSet`
   * (lib/selectionModel.ts) representa os dois casos com a MESMA forma:
   * `[]` = nada selecionado (nunca `null`), 1 item = clique simples, N itens
   * = Shift+clique somando um a um OU marquee mesclado nela (ver
   * `pixi/PixiCanvas.tsx`, único consumidor do gesto). Consumidor que só
   * entende "um item" (drawEditHandles.ts, resolveHoverHit, drawRegions.ts —
   * todos fora da minha lista de arquivos) recebe `selectionSingle(selection)`
   * na borda, nunca o array cru.
   */
  selection: SelectionSet
  /** A5 — zona oculta aberta no painel. Fora de `selection` de propósito: a
   *  zona não participa de mover/duplicar/apagar em grupo. `null` = nenhuma. */
  selectedConcealZoneId: string | null
  /** Pino aberto no painel. Fora de `selection` pelo mesmo motivo da zona
   *  oculta: o pino não participa de mover/duplicar/apagar em grupo. */
  selectedPinId: string | null
  /** Tipo do PRÓXIMO pino a cravar (preferência de sessão, sem histórico). */
  pinKind: PinKind
  /** Ícone do PRÓXIMO pino a cravar. `null` = sem ícone, que é o pino de hoje. */
  pinIcon: PinIcon | null
  activeTool: DrawingTool
  /**
   * Substituído por `snapTargets` (Fase 1) — 3 toggles independentes por
   * tipo de entidade (token/wall/prop), no lugar de 1 booleano só. Ver
   * `setSnapEnabled` abaixo pro atalho de compatibilidade.
   */
  snapTargets: SnapTargets
  drawColor: string
  drawWidth: number
  drawFilled: boolean
  /** Opacidade de preenchimento (0–1) usada ao criar a PRÓXIMA forma
   *  preenchível (circle/rect/ellipse/polygon) — preferência de sessão,
   *  mesma classe de `drawFilled`. Não confundir com `setDrawingFillAlpha`,
   *  que edita uma forma já existente e selecionada. */
  drawFillAlpha: number
  drawFontSize: number
  drawFontFamily: string
  /**
   * Cor do PRÓXIMO caminho — a que o painel oferece com a ferramenta Caminho
   * na mão, ANTES do primeiro ponto. Preferência de sessão, mesma classe de
   * `drawColor`: o caminho já traçado guarda a própria cor em
   * `Drawing.color` e não muda quando esta aqui muda. É essa separação que faz
   * um caminho de terra e um de pedra conviverem no mesmo mapa.
   */
  pathColor: string
  /** Largura do PRÓXIMO caminho, em CÉLULAS da grade (ver `drawingFactory`). */
  pathWidthCells: number
  polygonSides: number
  /** Classificação (interior/exterior) da PRÓXIMA parede a desenhar —
   *  preferência de ferramenta, mesma classe de `polygonSides`. `undefined`
   *  === exterior (default, aparência idêntica à de antes desta fase). */
  wallKind: Wall['wallKind']
  /** Espessura (fina/média/grossa) da PRÓXIMA parede a desenhar — Fase 6,
   *  preferência de ferramenta, mesma classe de `wallKind`. EIXO SEPARADO:
   *  ver `Wall.thickness` (types/map.ts). `undefined` === 'medium'. */
  wallThickness: Wall['thickness']
  /** Ponta/canto (reto/arredondado) da PRÓXIMA parede a desenhar — Fase 6,
   *  preferência de ferramenta, mesma classe de `wallKind`. `undefined`
   *  === 'round'. Ver `Wall.lineStyle` (types/map.ts). */
  wallLineStyle: Wall['lineStyle']
  /** Pedra ou Linha da PRÓXIMA parede no Desenhado (`Wall.feitio`) — preferência de
   *  ferramenta, sem histórico e fora do map.json, mesma classe de `wallKind`. Vale
   *  para toda parede que nasce por ferramenta (`addWall`, `addWalls`, `addRoom`,
   *  `linkRegionWalls`), e só com o mapa no Desenhado; 'pedra' = sem o campo. */
  wallFeitio: FeitioDaParede
  setWallFeitio: (feitio: FeitioDaParede) => void
  /** Só linhas ou Com textura na PRÓXIMA parede (pedido de 07/11/2026) — preferência de
   *  ferramenta, sem histórico e fora do map.json, mesma classe de `wallFeitio`; vale
   *  SÓ na ferramenta Parede (`comMaterialDaFerramenta`). 'linhas' = sem `Wall.material`, o desenho de hoje. */
  wallAcabamento: AcabamentoDaParede
  setWallAcabamento: (acabamento: AcabamentoDaParede) => void
  /** O material da próxima parede Com textura; lembrado mesmo com "Só linhas". */
  wallMaterial: MaterialDaParede
  setWallMaterial: (material: MaterialDaParede) => void
  setWallThickness: (thickness: NonNullable<Wall['thickness']>) => void
  setWallLineStyle: (lineStyle: NonNullable<Wall['lineStyle']>) => void
  /** Troca `thickness`/`lineStyle` de uma Parede JÁ EXISTENTE e selecionada —
   *  espelho exato de `setWallKindForWall`. Com histórico. */
  setWallThicknessForWall: (id: string, thickness: Wall['thickness']) => void
  setWallLineStyleForWall: (id: string, lineStyle: Wall['lineStyle']) => void
  /** Liga/desliga 'Janela' numa parede sem porta (`Wall.janela`). Com histórico. */
  setWallJanela: (id: string, janela: boolean) => void
  /** Janela "Só de perto" (`Wall.janelaDePerto`, 22/12/2026), em casas; `undefined` = de qualquer distância. Com histórico. */
  setJanelaDePerto: (id: string, casas: number | undefined, typingKey?: string) => void
  /** "Deixa passar" / "Deixa ver" de uma parede (`blocksMove`/`blocksLight`). Com histórico. */
  setWallPassagem: (id: string, patch: { blocksMove?: boolean; blocksLight?: boolean }) => void
  /** Cor de uma parede; `null` volta à padrão. Com histórico. */
  /** `noMuroInteiro`: a cor da faixa vai também às paredes ligadas, num Ctrl+Z só. */
  setWallColor: (id: string, color: string | null, noMuroInteiro?: boolean) => void
  /** Tipo estrutural (`normal | double | gate`) da PRÓXIMA porta a nascer
   *  pela ferramenta "Porta" (`addDoorOnWall`) — preferência de ferramenta,
   *  mesma classe de `wallKind`/`polygonSides`. Não confundir com
   *  `setWallDoorKind`, que edita uma porta JÁ CRIADA e selecionada. */
  doorKind: DoorKind
  /** O que a ferramenta "Porta" abre na parede clicada: a porta de sempre
   *  (`'porta'`, o padrão — comportamento idêntico ao de antes deste campo)
   *  ou o VÃO ABERTO (`'vao'` → `mapFactory.addOpeningOnWall`). Preferência
   *  de ferramenta, sem histórico e fora do map.json, mesma classe de
   *  `doorKind`/`eraseMode`. */
  doorMode: DoorMode
  setDoorMode: (mode: DoorMode) => void
  /** O que o traçado da ferramenta "Sala livre" cria: a sala de sempre
   *  (`'sala'`, o padrão — comportamento idêntico ao de antes deste campo) ou
   *  só as paredes do traçado (`'parede'` → `addWalls`), com a linha podendo
   *  ficar aberta. Preferência de ferramenta, sem histórico e fora do
   *  map.json, mesma classe de `doorMode`/`polygonSides`. */
  roomFreeKind: RoomFreeKind
  setRoomFreeKind: (kind: RoomFreeKind) => void
  /** Liga o arredondar da Sala livre (sala ou parede): cada canto do traçado
   *  vira uma curva suave de trechos retos curtos (`lib/arredondarTracado`).
   *  Mesma classe de preferência de `roomFreeKind`; desligado (o padrão)
   *  mantém os cantos vivos de hoje. */
  roomFreeRounded: boolean
  setRoomFreeRounded: (rounded: boolean) => void
  /** Pincel de revelar: o que o PRÓXIMO arrasto faz (Alt inverte) e a largura
   *  do traço em quadrados. Preferência de ferramenta, sem histórico e fora do
   *  map.json, mesma classe de `doorMode`. */
  revealBrushMode: RevealBrushMode
  setRevealBrushMode: (mode: RevealBrushMode) => void
  revealBrushWidth: RevealBrushWidth
  setRevealBrushWidth: (width: RevealBrushWidth) => void
  /** Pincel de penhasco: o que o PRÓXIMO risco faz (Alt inverte) e a largura
   *  do pincel. Preferência de ferramenta, sem histórico e fora do map.json,
   *  mesma classe de `revealBrushMode`. */
  penhascoModo: ModoDoPenhasco
  setPenhascoModo: (modo: ModoDoPenhasco) => void
  penhascoLargura: LarguraDoPenhasco
  setPenhascoLargura: (largura: LarguraDoPenhasco) => void
  /** Altura da parede dos PRÓXIMOS riscos (o risco guarda a dele). Mesma classe da largura. */
  penhascoAltura: AlturaDoPenhasco
  setPenhascoAltura: (altura: AlturaDoPenhasco) => void
  /** Ferramenta Barranco (`lib/barranco.ts`): o modo (Risco, Área alta, Rampa),
   *  a altura dos PRÓXIMOS riscos e áreas, o que o traço da área faz e o
   *  pincel dela. Preferências, sem histórico e fora do map.json, como as do penhasco. */
  barrancoModo: ModoDoBarranco
  setBarrancoModo: (modo: ModoDoBarranco) => void
  barrancoAltura: AlturaDoBarranco
  setBarrancoAltura: (altura: AlturaDoBarranco) => void
  barrancoArea: AreaDoBarranco
  setBarrancoArea: (area: AreaDoBarranco) => void
  barrancoPincel: PincelDaArea
  setBarrancoPincel: (pincel: PincelDaArea) => void
  /** O risco escolhido (alça Virar, F, Delete); `null` = nenhum. Fora do histórico. */
  barrancoEscolhido: string | null
  setBarrancoEscolhido: (id: string | null) => void
  /**
   * Ferramenta Texturas (`lib/texturas.ts`): a textura escolhida na biblioteca,
   * o que o PRÓXIMO gesto faz (Pincel | Balde | Borracha; Alt troca o pincel
   * pela borracha), o tamanho do pincel (diâmetro em px do protótipo do
   * relevo) e a força. Preferências da ferramenta, sem histórico e fora do
   * map.json, como as do penhasco.
   */
  texturaEscolhida: string
  setTexturaEscolhida: (id: string) => void
  texturaModo: ModoDaTextura
  setTexturaModo: (modo: ModoDaTextura) => void
  texturaTamanho: number
  setTexturaTamanho: (tamanho: number) => void
  texturaForca: number
  setTexturaForca: (forca: number) => void
  /**
   * Ferramenta Carimbos (`lib/carimbos.ts`): o objeto escolhido na biblioteca,
   * o que o PRÓXIMO gesto faz (Carimbo | Traço | Borracha; Alt troca o
   * gesto de pôr pela borracha e a borracha pelo Carimbo), o tamanho do
   * objeto (% do natural), a largura do spray (e da borracha, em px do
   * protótipo do relevo) e a densidade do spray. Preferências da ferramenta,
   * sem histórico e fora do map.json, como as das texturas.
   */
  carimboEscolhido: string
  setCarimboEscolhido: (id: string) => void
  carimboModo: ModoDoCarimbo
  setCarimboModo: (modo: ModoDoCarimbo) => void
  carimboTamanho: number
  setCarimboTamanho: (tamanho: number) => void
  carimboLargura: number
  setCarimboLargura: (largura: number) => void
  carimboDensidade: number
  setCarimboDensidade: (densidade: number) => void
  /**
   * O "Espaço" do Traço (16/11/2026, `criarTraco`): de um objeto ao outro ao
   * longo do caminho, em frações do tamanho dele. Escolher um carimbo o põe
   * no do carimbo (`DefinicaoDeCarimbo.traco`; a sebe, emendada).
   */
  carimboEspaco: number
  setCarimboEspaco: (espaco: number) => void
  /**
   * "Os próximos barram a passagem" (Fase 6, 16/11/2026): a natureza saiu do
   * Objeto para o Carimbo, e a pedra que barrava como Objeto barra por aqui.
   * Liga o `Carimbo.barra` em cada um que o PRÓXIMO gesto solta; o que já está
   * no mapa não muda. Começa desligada: o carimbo de antes não barrava.
   */
  carimboBarra: boolean
  setCarimboBarra: (barra: boolean) => void
  /** Ponta do traço (N2/B2, "ponta da linha") da PRÓXIMA forma com traço
   *  (brush/line/curve) — preferência de ferramenta, mesma classe de
   *  `wallKind`/`doorKind`. Não confundir com `setDrawingCap`, que edita uma
   *  linha/pincel/curva JÁ CRIADA e selecionada. */
  drawCap: DrawingCap
  setDrawCap: (cap: DrawingCap) => void
  /** Estilo do traço ("Contínua | Tracejada | Pontilhada") da PRÓXIMA linha
   *  ou curva — preferência de ferramenta, mesma classe de `drawCap`. É o que
   *  separa passagem secreta / limite sugerido de parede. Não confundir com
   *  `setDrawingDash`, que edita uma linha/curva JÁ CRIADA e selecionada. */
  drawDash: DrawingDash
  setDrawDash: (dash: DrawingDash) => void
  /** Textura do PRÓXIMO traço livre (N1, "pincel: caneta/lápis/marcador",
   *  Fase 4) — preferência de ferramenta, mesma classe de `drawCap`. */
  drawTexture: FreehandTexture
  setDrawTexture: (texture: FreehandTexture) => void
  /** Modo do Pincel: 'traco' desenha traço livre, 'balde' enche de uma vez a
   *  área fechada clicada (`lib/baldeDeTinta.ts`). Preferência de sessão, mesma
   *  classe de `drawTexture`. */
  brushMode: BrushMode
  setBrushMode: (mode: BrushMode) => void
  /** Última forma de desenho ativada (Pincel a Polígono) — o botão "Desenho"
   *  da barra mostra o ícone dela e a reativa no clique. Preferência de
   *  sessão, mesma classe de `drawTexture`: não vai para o mapa nem para o
   *  localStorage. Só `setActiveTool` escreve aqui. */
  lastDrawingTool: DrawingTool
  /** Edita a textura de um freehand JÁ CRIADO e selecionado. Guarda por
   *  `d.kind` (não `'texture' in d`), mesmo motivo de `setDrawingCap`: campo
   *  opcional pode não existir como chave ainda num Drawing recém-criado sem
   *  a preferência `drawTexture`. */
  setDrawingTexture: (id: string, texture: FreehandTexture) => void
  /** Preset nomeado (P/M/G) da PRÓXIMA escada (N1, Fase 4) — preferência de
   *  sessão, mesma classe de `polygonSides`. Guarda o PRESET, não o
   *  `stepWidth` absoluto: assim o valor em px se ajusta ao `map.grid` do
   *  mapa aberto no momento da criação, em vez de travar num número que só
   *  faria sentido no grid em que foi escolhido. */
  stairSizePreset: StairSizePreset
  setStairSizePreset: (preset: StairSizePreset) => void
  /** Troca `stepWidth` de uma escada JÁ CRIADA e selecionada. Com histórico —
   *  mesmo padrão de `setStairDirection`. */
  setStairStepWidthForStair: (id: string, stepWidth: number) => void
  /** Comprimento de ponta a ponta da escada JÁ CRIADA (campo da ficha), com o
   *  começo parado — `mapFactory.setStairLength`. Com histórico. */
  setStairLength: (id: string, length: number) => void
  /** Gira a escada JÁ CRIADA `degrees` (horário) em volta do centro dela — campo
   *  Rotação e "Girar 90°" da ficha (`mapFactory.rotateStair`). Com histórico. */
  rotateStair: (id: string, degrees: number) => void
  /** Curva da escada pelo deslizante da ficha — SEM histórico, par de
   *  `commitDragHistory` no fim do gesto (`liveSliderChange` no App). */
  setStairCurveLive: (id: string, curva: number) => void
  /** Desenho da escada durante o arrasto de uma alça (`pixi/stairHandleGesture.ts`)
   *  — SEM histórico, par de `commitDragHistory(antes)` no pointerup. */
  setStairGeometryLive: (id: string, geometry: mapFactory.StairGeometry) => void
  /** Volta da cerca (graus; `undefined` = reta) durante o arrasto da alça de
   *  curvar (`pixi/cercaCurvaGesture.ts`) — SEM histórico, par de
   *  `commitDragHistory(antes)` no pointerup. */
  setCurvaDaCercaLive: (id: string, volta: number | undefined) => void
  /** Preferência de sessão da ferramenta Borracha (N1, "apagar parte ou
   *  objeto todo", Fase 4) — SEM histórico, mesma classe de `wallKind`.
   *  'objeto' (default) preserva o comportamento de hoje: `eraseAt`
   *  (PixiCanvas.tsx) remove a entidade inteira. */
  eraseMode: 'objeto' | 'parte'
  setEraseMode: (mode: 'objeto' | 'parte') => void
  /** Chão por peças — forma, operação e lados da PRÓXIMA peça que a
   *  ferramenta Chão cria. Preferência de sessão sem histórico, mesma classe
   *  de `polygonSides`/`eraseMode`. */
  floorShapeKind: FloorShapeKind
  setFloorShapeKind: (kind: FloorShapeKind) => void
  floorOp: FloorPiece['op']
  setFloorOp: (op: FloorPiece['op']) => void
  floorPolygonSides: number
  setFloorPolygonSides: (sides: number) => void
  /** Lado do pincel de blocos, em blocos (1, 2 ou 3) — mesma classe de
   *  preferência de sessão dos três acima. */
  floorBrushSize: TamanhoDePincel
  setFloorBrushSize: (tamanho: number) => void
  /** Camada da próxima peça de chão (Chão, Mar, Grama...) — vira a cor da
   *  peça ao criar (`lib/camadasDoChao.ts`). Preferência de sessão. */
  floorCamada: CamadaDoChao
  setFloorCamada: (camada: CamadaDoChao) => void
  /** CAMADAS DO PINCEL — a camada em que o pincel e o balde do Chão pintam
   *  (id de `FloorPiece`, ou `NOVA_CAMADA` = a próxima pincelada abre uma).
   *  `null` = a de cima do piso (`alvoDoPincel`). Preferência de sessão: fora
   *  do mapa e do desfazer, como `floorCamada`. */
  camadaDoPincelId: string | null
  setCamadaDoPincel: (id: string | null) => void
  /** Objetos (mobília): o móvel que o próximo clique da ferramenta põe no mapa
   *  (`stores/mobiliaNoPonto.ts`). Preferência de sessão, fora do mapa e do
   *  desfazer — mesma classe de `floorCamada`. */
  mobiliaTipo: TipoMobilia
  setMobiliaTipo: (tipo: TipoMobilia) => void
  /** Construção (12/11/2026): a construção que o próximo clique da ferramenta Construção põe. Preferência de
   *  sessão, separada do `mobiliaTipo` (voltar ao Objeto encontra o móvel que estava lá). */
  construcaoTipo: TipoMobilia
  setConstrucaoTipo: (tipo: TipoMobilia) => void
  /** Recorta um Drawing freehand/curve/line pela parte dentro do círculo
   *  (center, radius) — COM histórico, 0 a N `Drawing` novos (ver
   *  `eraseFromDrawing`, lib/eraseGeometry.ts). Sem efeito (nenhuma entrada
   *  de histórico) quando o círculo não toca o traço — `eraseFromDrawing`
   *  devolve a MESMA referência nesse caso. Kinds sem recorte possível
   *  (formas fechadas/texto) são decididos por `eraseDecisionForX` direto em
   *  PixiCanvas.tsx, reusando os removers já existentes (removeWall etc.) —
   *  não há ação de store equivalente pra eles, decisão binária não precisa
   *  de uma. */
  erasePartOfDrawing: (drawingId: string, center: Point, radius: number) => void
  setDrawColor: (color: string) => void
  setDrawWidth: (width: number) => void
  setDrawFilled: (filled: boolean) => void
  setDrawFillAlpha: (fillAlpha: number) => void
  setDrawFontSize: (size: number) => void
  setDrawFontFamily: (fontFamily: string) => void
  setPathColor: (color: string) => void
  setPathWidthCells: (widthCells: number) => void
  setPolygonSides: (sides: number) => void
  setWallKind: (kind: NonNullable<Wall['wallKind']>) => void
  setDoorKind: (kind: DoorKind) => void
  addDrawing: (drawing: Drawing) => void
  /** Tinta do balde do Pincel: entra por baixo dos traços, logo depois da
   *  última tinta (`inserirPinturaDeBalde`). */
  pintarComBalde: (pintura: Drawing) => void
  removeDrawing: (id: string) => void
  setCamera: (camera: Camera) => void
  /** Substitui o conjunto inteiro — clique simples (`selectionOfItem`),
   *  Shift+clique (`toggleSelectionItem`) ou limpar (`EMPTY_SELECTION`),
   *  sempre decididos no CHAMADOR (pixi/PixiCanvas.tsx); o store só grava.
   *  Fase 4: um pino ou uma zona SOZINHOS abrem no painel deles
   *  (`selectedPinId` / `selectedConcealZoneId`) e o conjunto fica vazio. */
  setSelection: (selection: SelectionSet) => void
  /** Shift+clique: soma ou tira `item` do conjunto, contando o pino e a zona
   *  abertos no painel como parte dele (Fase 4). Tirar o último fecha tudo. */
  alternarNaSelecao: (item: SelectionItem) => void
  /** Shift+laço: soma `itens` ao conjunto, com o pino e a zona abertos (Fase 4). */
  somarNaSelecao: (itens: readonly SelectionItem[]) => void
  /**
   * Grupos do editor (Ctrl+G), por id de mapa — cada cena guarda os seus.
   * É o ESPELHO de `MapData.grupos` (18/11/2026, `lib/gruposSalvos.ts`): o
   * grupo é salvo no arquivo, volta com o Ctrl+Z e acompanha Ctrl+D e Ctrl+V.
   * O `set` da store acerta o espelho a cada mapa novo (`comGruposEspelhados`).
   * Nunca vai ao jogador (`lib/fogFilter.ts` tira o campo). Mapa sem grupo
   * não tem chave (ausência = nenhum grupo).
   */
  itemGroups: Readonly<Record<string, ItemGroups>>
  /** Junta a seleção atual num grupo do mapa aberto. `false` = menos de 2
   *  itens, nada mudou. */
  groupSelected: () => boolean
  /** Desfaz o grupo de quem está selecionado. `false` = nenhum grupo tocado. */
  ungroupSelected: () => boolean
  /** Onda 4, item 24 — apaga TODOS os itens do conjunto (não só um), numa
   *  única entrada de histórico. Sem efeito se a seleção estiver vazia. */
  removeSelected: () => void
  /**
   * Onda 3, item 13 (Ctrl+D) — clona TODOS os itens da seleção (Onda 4, item
   * 24: "operações passam a valer para o conjunto inteiro"), cada um
   * deslocado por `map.grid` em X e Y (um quadrado abaixo e à direita —
   * permite apertar Ctrl+D várias vezes seguidas e ver a fileira de cópias
   * se afastando, sem empilhar exatamente em cima do original), insere no
   * mapa e SELECIONA o conjunto de cópias. Com histórico (1 entrada —
   * inserção e deslocamento de todo o conjunto juntos). Sem efeito se não há
   * seleção; item cujo id não existe mais no mapa é pulado, sem quebrar os
   * outros.
   */
  duplicateSelected: () => void
  /**
   * Área de transferência do editor (Ctrl+C/Ctrl+X/Ctrl+V). Guarda o MAPA de
   * origem inteiro (referência imutável, custo zero) e os itens copiados: a
   * colagem clona dali, então ela sobrevive à troca de cena e de mapa —
   * `loadMap` e a troca de cena de `adventureStore` não tocam neste campo.
   */
  clipboard: MapClipboard | null
  /** Ctrl+C — guarda a seleção sem mudar o mapa. `false` (e a área de
   *  transferência intacta) sem nada selecionado. */
  copySelected: () => boolean
  /** Ctrl+X — guarda a seleção e a tira do mapa (1 entrada de histórico).
   *  `false`, sem efeito, sem nada selecionado. */
  cutSelected: () => boolean
  /**
   * Ctrl+V — cola a área de transferência com o CENTRO do conjunto no ponto
   * dado (px de mundo), ajustado à grade do mapa aberto, e seleciona as
   * cópias. 1 entrada de histórico. `false`, sem efeito, se não há nada
   * copiado ou se nada do que foi copiado existia no mapa de origem.
   */
  pasteClipboardAt: (point: Point) => boolean
  /**
   * Par de `duplicateSelected`, para o Alt+arrastar (`pixi/PixiCanvas.tsx`):
   * insere uma entidade JÁ CLONADA (offset {0,0} — nasce exatamente sobre o
   * original) e seleciona-a, SEM HISTÓRICO — o gesto de arrasto que já está
   * em andamento fecha com `commitDragHistory(snapshotDeAntesDoClone)` no
   * pointerup, então "clonar" + "arrastar até a posição final" viram UMA
   * entrada de undo só, não duas.
   */
  insertClonedEntityLive: (cloned: CloneableEntity, sourceRegionId?: string) => void
  /**
   * Esc no meio de um arrasto (`*Live`, sem histórico): o mapa volta ao de `before`, com o que os jogadores mexeram no
   * meio, sem gastar passo nem apagar o refazer. A cópia do Alt+arrastar some, e a seleção perde o que sumiu.
   */
  cancelDragLive: (before: MapData) => void
  /** A próxima mudança abre outro passo do Ctrl+Z, mesmo no mesmo campo ou na mesma ponta (um arrasto novo). */
  encerrarEdicaoContinua: () => void
  setActiveTool: (tool: DrawingTool) => void
  /** "Criar sala dentro": a próxima Sala desenhada tenta virar filha desta.
   *  Estado de UI, sem histórico. Limpo ao criar a sala e ao trocar para
   *  ferramenta que não cria Sala. */
  pendingParentRoomId: string | null
  setPendingParentRoom: (regionId: string | null) => void
  setSnapTarget: (kind: SnapTargetKind, on: boolean) => void
  /**
   * Compat: aplica o mesmo booleano aos 3 `snapTargets` de uma vez. Mantida
   * só porque `client/e2e/task-ctrl-reto.spec.ts`, `task-vertex-magnet.spec.ts`
   * e `task4-drawing-tools.spec.ts` chamam esta action direto pela store —
   * nenhuma UI nova a usa (GridControls fala só `snapTargets`/`setSnapTarget`).
   */
  setSnapEnabled: (enabled: boolean) => void
}
