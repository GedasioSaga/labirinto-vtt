import type { AltMeasure } from '../../lib/altMeasure'
import type { AreaBounds } from '../../lib/areaSelection'
import type { PontaQueCresce } from '../../lib/encostarParede'
import type { HoverTarget } from '../../lib/hoverHitTest'
import type { Corner } from '../../lib/objectTransform'
import { ROOM_CIRCLE_SIDES } from '../../lib/roomCircle'
import type { RoomCorner } from '../../lib/roomOps'
import type { SelectionItem } from '../../lib/selectionModel'
import type { GuideOverlay } from '../../lib/smartGuides'
import type { MapData, Wall } from '../../types/map'
import type { HoverKind, ResizeCorner } from '../cursorPolicy'
import type { ModoDoGesto } from '../modoDoGesto'
import type { Point } from '../world'
import type { CoisaNoPonto } from './ponteiro/descerNaOrdem'
import type { PinceladaDaZona } from './ponteiro/pincelDaZona'
import type { BodyGuideDrag, DraftGuide, PendingAltClone } from './tiposDoGesto'

/**
 * O ESTADO VIVO DO GESTO do editor (`PixiCanvas.tsx`, Fase 3 da arrumação):
 * o modo do gesto, os arrastos, os rascunhos, o hover, o Espaço segurado, o
 * rótulo em edição e as anotações do clique direito. Antes eram cerca de 100
 * `let` soltos dentro do `useEffect` gigante; agora são os campos de UM
 * objeto, criado uma vez por montagem do canvas (`criarEstadoDoGesto`), no
 * mesmo lugar onde o primeiro `let` nascia.
 *
 * Quem lê e quem escreve é o mesmo de antes: o canvas usa `gesto.nome` onde
 * usava `nome`, e os contextos de `canvas/` recebem o objeto inteiro
 * (`ctx.gesto.nome`). Os valores iniciais são os mesmos dos `let`.
 */
export interface EstadoDoGesto {
  mode: ModoDoGesto
  /** Cidade viva, B4 e B5: a pincelada de zona em curso, nas salas ou na rua (`ponteiro/pincelDaZona.ts`); `null` = nenhuma. */
  pinceladaDaZona: PinceladaDaZona | null
  /** Onde a pincelada de conjunto em curso já pôs uma cópia (`ponteiro/pincelDoConjunto.ts`); `null` = nenhuma. */
  pinceladaDoConjunto: Point[] | null
  lastPoint: { x: number; y: number }
  draggingTokenId: string | null
  draggingPinId: string | null
  /**
   * Distância entre a PONTA do pino e o ponto onde o dedo o pegou. Sem ela
   * o pino saltaria para debaixo do cursor no primeiro pointermove: a
   * pessoa quase sempre pega pela CABEÇA, que fica `PIN_HEAD_OFFSET` px de
   * mundo acima da ponta cravada (lib/pins.ts).
   */
  pinDragOffset: Point | null
  /**
   * Pino de VIAGEM apertado com a Selecionar, em px de tela. Enquanto o
   * ponteiro não passa de `TRAVEL_CLICK_SLOP_PX`, o pino não se move; se o
   * botão sobe ali, o clique atravessa (`onTravelPin`). `moved` = o gesto
   * já virou arrasto e não atravessa mais.
   */
  travelPress: { pinId: string; x: number; y: number; moved: boolean } | null
  wallDraftStart: Point | null
  regionDraftPoints: Point[]
  // Ferramenta Região: o pointerdown NÃO decide mais nada sozinho. Guarda
  // o ponto (snapado, para virar vértice; e bruto, para medir o arrasto) e
  // quem decide entre "um ponto do traçado" e "um retângulo inteiro" é o
  // pointerup, pela distância percorrida — mesmo padrão de decisão tardia
  // que a ferramenta Luz já usa (lightDraftRawStart/LIGHT_CLICK_THRESHOLD).
  // Antes, arrastar com a Região só deixava um pontinho no início e nada
  // ao soltar: 0 de 2 tentativas no passeio cego de 16/09/2026.
  regionDraftStart: Point | null
  regionDraftRawStart: Point | null
  /** Os cantos da Sala livre clicados com o Ctrl: ali nada encosta (28/12/2026). */
  regionDraftSoltos: readonly Point[]
  freehandDraftPoints: Point[]
  lineDraftStart: Point | null
  circleDraftCenter: Point | null
  rectDraftStart: Point | null
  ellipseDraftCenter: Point | null
  polygonDraftPoints: Point[]
  /**
   * Caminho: os pontos já clicados da trilha em construção. Sem `mode`,
   * pelo mesmo motivo de `regionDraftPoints`/`polygonDraftPoints` — cada
   * clique é um pointerdown independente, e quem fecha é o duplo clique
   * ou o Enter.
   */
  pathDraftPoints: Point[]
  // A guia do Caminho em curso (conferência guias-4e5): as candidatas e as
  // guias do último ponto clicado, refeitas a cada clique. O Caminho é
  // feito de cliques soltos, e o `draftGuide` dos outros desenhos morre no
  // pointerup de cada um. `null` fora de um Caminho.
  pathGuide: DraftGuide | null
  lightDraftCenter: Point | null
  // Ponto bruto (sem snap) do pointerdown da ferramenta Luz — usado SO para
  // medir dragDistance no pointerup. lightDraftCenter e sempre snapado (para
  // preview e para o centro final da luz); comparar worldPoint bruto do
  // pointerup contra um lightDraftCenter snapado inflava dragDistance em ate
  // ~metade da diagonal da celula, fazendo clique simples virar "arrasto".
  lightDraftRawStart: Point | null
  curveDraftPoints: Point[]
  draggingCurveId: string | null
  draggingCurvePointIndex: number
  // `map` capturado no pointerdown de um arrasto de ponto ou corpo de
  // Curva, ANTES de qualquer mutação do gesto — usado só pra fechar um
  // Ctrl+Z único no pointerup/pointerupoutside (ver commitDragHistory no
  // mapStore). Fica null quando o "arrasto" na verdade começou com um
  // insertCurvePoint (midpoint), que já empurra seu próprio snapshot de
  // undo no pointerdown; nesse caso o gesto de arrastar o ponto recém-
  // inserido não deve gerar uma SEGUNDA entrada de histórico.
  curveDragSnapshot: MapData | null
  // Alça de ponto-chave do traço do Pincel e do polígono (lib/pontosChave.ts).
  draggingKeyPointDrawingId: string | null
  // Índice em `pontosChaveDoDesenho`, não em `points`.
  draggingKeyPointIndex: number
  // Mapa de quando o arrasto começou (já com o ponto novo, se veio da
  // bolinha vazada): cada pointermove recalcula a partir dele, senão o
  // peso suave do trecho se acumularia passo a passo.
  keyPointDragBase: MapData | null
  // Mapa de ANTES do gesto, para o Ctrl+Z único no pointerup. `null` quando
  // o gesto começou criando o ponto: `insertDrawingKeyPoint` já foi o passo.
  keyPointDragSnapshot: MapData | null
  // Alça menos ponteiro no pointerdown: a alça não pula para baixo do cursor.
  keyPointGrabOffset: Point
  // Polígono anda na grade e nas guias como o vértice da sala livre; o
  // traço do Pincel nasce sem grade e continua sem.
  keyPointDragSnaps: boolean
  roomDraftStart: Point | null
  // Ferramenta Token: ponto do clique. O campo de nome só abre no
  // pointerup — aberto no pointerdown, o mousedown seguinte no canvas
  // tirava o foco do campo e confirmava o nome sugerido na hora.
  tokenPlacementPoint: Point | null
  // A5 — canto inicial (com snap) e ponto bruto do clique da Zona oculta.
  concealDraftStart: Point | null
  concealDraftRawStart: Point | null
  polygonDraftCenter: Point | null
  polygonDraftSides: number
  stairDraftStart: Point | null
  // Chão por peças: início do arrasto (retângulo/elipse/polígono) e os
  // pontos do corredor em construção — este sem `mode`, como
  // regionDraftPoints: cada clique é um pointerdown independente.
  floorDraftStart: Point | null
  corridorDraftPoints: Point[]
  // CAMINHO do Chão (CHÃO E CAMINHO, 12/11/2026): os mesmos pontos do corredor, mas o
  // botão apertado arrastando também traça; soltar depois de arrastar termina o caminho.
  caminhoArrastando: boolean
  caminhoPontosNoArrasto: number
  // Estado do arrasto de canto de Sala retangular (resize) — mesmo padrão
  // de curveDragSnapshot/lightRadiusDragSnapshot: `roomCornerDragSnapshot`
  // é o `map` de ANTES do gesto (pointerdown), usado só pra fechar um
  // Ctrl+Z único no pointerup/pointerupoutside, já que os pointermoves do
  // meio usam resizeRoomCornerLive (sem histórico).
  resizingRoomId: string | null
  resizingCorner: RoomCorner | null
  roomCornerDragSnapshot: MapData | null
  // Ponto inicial do arrasto da ferramenta "Medir" — régua efêmera, não
  // nasce entidade nenhuma. Independente de `mode` de propósito (mesmo
  // padrão de regionDraftPoints/polygonDraftPoints no fim do pointermove):
  // pointerdown/move/up checam `activeTool === 'measure'` direto.
  measureDraftStart: Point | null
  // Onde a ficha ESTAVA quando o arrasto começou — a origem de "quantos
  // quadrados ela já andou". Guarda a posição da PEÇA, não a do ponteiro:
  // quem pega o disco pela borda não pode ver um quadrado a mais.
  tokenDragOrigin: Point | null
  // As paradas pousadas no meio do arrasto da ficha (22/12/2026, item 30), na ordem. Vazia = arrasto direto.
  tokenDragParadas: Point[]
  // O veículo com corpo (29/12/2026): a corda esticada atrás dele no arrasto que saiu de `origem`; o soltar acaba a curva por ela.
  // Presa à origem, a do arrasto de antes não vale no seguinte.
  tokenDragCorda: { origem: Point; ponta: Point } | null
  // MAPA DE CONTINENTE: de onde o ponteiro pegou o pino (ficha − ponteiro,
  // em mundo). O pino se pega pela cabeça, bem acima do ponto da ficha; sem
  // isto o pé pulava para baixo do ponteiro no primeiro passo. Disco segue
  // centrado no ponteiro, como sempre: `{0, 0}`.
  tokenDragPegada: Point
  // Último rótulo+ponto já desenhados, para o pointermove não remexer em
  // Graphics/Text quando o snap devolve a mesma célula — arrastar ficha é
  // o gesto mais usado do app e a maioria dos moves não muda nada aqui.
  tokenDragLastShown: string | null
  // A ficha deste arrasto já saiu da célula de origem e foi levantada da
  // mesa (`tokensRenderer.levantar`). Clique sem arrasto nunca levanta:
  // selecionar uma ficha é a ação mais frequente do mapa e não pulsa.
  tokenDragLifted: boolean
  draggingWallPointId: string | null
  draggingWallPointIndex: 0 | 1
  draggingRegionId: string | null
  draggingRegionPointIndex: number
  // Arrasto de ponta de parede e de vértice de sala (17/11/2026): o `map`
  // de ANTES do gesto, para fechar UM Ctrl+Z no pointerup — os pointermoves
  // usam `updateWallPointLive`/`updateRegionPointLive`, sem histórico. Fica
  // `null` quando o gesto começou criando o vértice (o `insertRegionPoint`
  // já é o passo). `pointDragAnchors`: de onde o traço puxado sai — a outra
  // ponta da parede, ou os dois vizinhos do vértice —, parados o gesto inteiro.
  pointDragSnapshot: MapData | null
  pointDragAnchors: Point[]
  /** As pontas soltas de outras paredes que crescem até a ponta puxada: prévia no arrasto, mapa ao soltar. */
  pontasQueChegam: readonly PontaQueCresce[]
  draggingWallBodyId: string | null
  draggingRegionBodyId: string | null
  // Alt+arrastar de Sala: id da sala original da cópia arrastada (senão `null`).
  altDragRegionSource: string | null
  // Alt+arrastar armado no pointerdown e ainda sem cópia (`PendingAltClone`). `null` fora disso.
  pendingAltClone: PendingAltClone | null
  // Arrasto de corpo com guias (pedido 3): sala, parede, escada, desenho,
  // objeto, chão e seleção de vários. `null` fora do gesto.
  bodyGuideDrag: BodyGuideDrag | null
  // Arrasto de ponto com guias (ponta, vértice, ficha): as candidatas do
  // gesto, montadas no pointerdown. Vazia fora do gesto.
  pointGuideBoxes: AreaBounds[]
  // Desenho com guias (fatia 4): as candidatas do traço em curso e as
  // guias do ponto de partida. `null` fora de um desenho.
  draftGuide: DraftGuide | null
  // O que a camada das guias mostra agora (guias e vãos), e em que zoom (ver `showGuides`).
  guidesShown: GuideOverlay
  guidesShownScale: number
  // A medida do Alt segurado (fatia 5) usa a MESMA camada e os mesmos números
  // das guias: as duas nunca estão na tela juntas, porque a medida só existe
  // com o canvas parado e o clique que começa um gesto a cancela. `null` =
  // a camada não está com a medida (ver `refreshAltMeasure`).
  altMeasureShown: AltMeasure | null
  altMeasureShownScale: number
  draggingLineId: string | null
  draggingLinePointIndex: 0 | 1
  draggingLightId: string | null
  // `map` capturado no pointerdown do arrasto da alça de raio da Luz, ANTES
  // da mutação — mesmo padrão de curveDragSnapshot acima, pra fechar o
  // gesto inteiro (pointermove usa updateLightRadiusLive, sem histórico)
  // num Ctrl+Z só no pointerup/pointerupoutside.
  lightRadiusDragSnapshot: MapData | null
  // B3 (bug3 "mover e redimensionar") — resize por canto, mesmo padrão de
  // roomCornerDragSnapshot acima: snapshot de ANTES do gesto, pra fechar
  // um Ctrl+Z só no pointerup/pointerupoutside (pointermove usa as
  // variantes *Live, sem histórico).
  resizingDrawingId: string | null
  resizingDrawingCorner: Corner | null
  resizingDrawingSnapshot: MapData | null
  resizingTokenId: string | null
  resizingTokenSnapshot: MapData | null
  resizingPropId: string | null
  resizingPropCorner: Corner | null
  resizingPropSnapshot: MapData | null
  // N3 "ferramenta de seleção de área" — ponto inicial do marquee
  // (coordenadas de mundo), e o snapshot do arrasto do grupo já fechado,
  // mesmo padrão de roomCornerDragSnapshot (o passo é do `bodyGuideDrag`).
  areaMarqueeStart: Point | null
  // Peça sob o cursor quando o laço abriu com Ctrl em cima dela: um
  // Ctrl+clique parado a seleciona, como o clique comum (pointerup).
  areaMarqueeClickItem: SelectionItem | null
  // CIDADE (P45): o laço abriu em cima de um telhado; o clique parado pega a casa, no ponto em que ele começou.
  casaNoClique: boolean
  // A ORDEM DO CLIQUE (`ponteiro/ordemDoClique.ts`): onde e quando a seta apertou, se foi no lugar do aperto de antes, e o que o clique parado pega
  // quando é de novo ali.
  apertoDaSeta: { readonly x: number; readonly y: number; readonly em: number } | null
  noMesmoLugar: boolean
  descerNoClique: CoisaNoPonto | null
  // A ficha sob o aperto com Ctrl (`ctrlPressPicksToken`): o gesto nasce
  // laço, e o clique parado segue sendo dele; passada a folga de arrasto
  // vira o arrasto DESTA ficha, que atravessa parede. `pegouEm` é o ponto
  // de mundo do aperto, para a pegada do pino.
  ctrlTokenPress: { tokenId: string; pressScreen: Point; pegouEm: Point } | null
  areaSelectionDragBefore: MapData | null
  // Onda 1, item 3 (Frente F, "rede de segurança do undo") — snapshot de
  // ANTES do gesto pra fechar mover-corpo de Token/Prop/Wall/Region/
  // Stair/Drawing num Ctrl+Z só, mesmo padrão de curveDragSnapshot/
  // roomCornerDragSnapshot acima. `bodyDragSnapshot` é COMPARTILHADO
  // pelos modos `dragging-{wall,region,stair,line,floor}-body` — espelha
  // `bodyGuideDrag`, que o arquivo já compartilha entre eles.
  tokenDragSnapshot: MapData | null
  propDragSnapshot: MapData | null
  bodyDragSnapshot: MapData | null
  pinDragSnapshot: MapData | null
  // Onda 1, item 1 (cursor vivo) — estado de hover em `mode === 'idle'`,
  // recalculado a cada pointermove ocioso (ver `resolveHoverAtIdle`
  // abaixo). Item 8 (pan universal) — Espaço pressionado, maior
  // prioridade que qualquer ferramenta/hover.
  hoverKind: HoverKind
  hoverCorner: ResizeCorner | null
  // Onda 2, item 15 (Frente B) — entidade (kind+id) sob o cursor em
  // `mode === 'idle'`, `null` fora dela ou quando já é a seleção atual.
  hoverTarget: HoverTarget | null
  /**
   * Onde o hover ocioso caiu dentro da caixa de uma seleção de vários
   * ('area-selection': o clique ali arrasta o grupo, e o hover não aponta
   * peça nenhuma). Só a medida do Alt olha por baixo desse atalho
   * (`altMeasureTarget`), e só quando mede: guardar o ponto, e não a peça,
   * poupa o hit-test a quem não segura o Alt. Zerado junto com
   * `hoverTarget`, nos mesmos lugares: hover que não vale mais não mede.
   */
  hoverGroupPoint: Point | null
  spaceHeld: boolean
  // 17/09/2026 — a pessoa já moveu a vista pelo botão do meio ou por
  // Espaço+arrastar pelo menos uma vez nesta sessão do canvas. A dica
  // dentro do marquee ("Espaço ou botão do meio move a vista") existe
  // porque o arrasto no vazio deixou de panar; quem já achou o caminho
  // não precisa mais dela, e dica que insiste depois de aprendida vira
  // ruído em cima do próprio gesto.
  panPathLearned: boolean
  /**
   * RÓTULO RECÉM-CRIADO RECEBENDO O TECLADO (achado 2 do passeio de
   * 20/09/2026; jornada `texto-recebe-o-que-se-digita`). Com a ferramenta
   * Texto, clicar no mapa criava um rótulo escrito "Rótulo" e NADA ligava
   * o teclado a ele: cada letra caía em `resolveShortcut` e virava atalho
   * de ferramenta (S=Escada, A=Polígono). Quem digitava `SAIDA` escrevia
   * nada e trocava de ferramenta quatro vezes, sem aviso nenhum.
   *
   * A trava mora AQUI e não em `lib/keymap.ts` de propósito: a guarda de
   * lá (`isEditableTarget`) só reconhece INPUT/TEXTAREA/SELECT, e o rótulo
   * é um `PIXI.Text` desenhado no canvas, não um campo do DOM. Quem sabe
   * que existe um rótulo em edição é este módulo — e só enquanto ele
   * souber disso a letra deixa de ser atalho. Fora da edição
   * (`textEditingId === null`, o estado normal), nada muda: a tecla segue
   * exatamente o mesmo caminho de antes.
   */
  textEditingId: string | null
  /**
   * O conteúdo com que o rótulo nasceu ("Rótulo") ainda está inteiro
   * "selecionado": a próxima letra o SUBSTITUI, em vez de se somar a ele.
   * É a convenção de Excalidraw e Figma — quem crava e digita `SAIDA`
   * termina com `SAIDA`, não com `RótuloSAIDA`.
   */
  textEditingReplacesAll: boolean
  /**
   * O último toque SOLTO sobre o canvas com uma ferramenta de traçado
   * ponto a ponto na mão: onde ele caiu (px de tela) e quando o botão
   * subiu. É contra ele que o toque seguinte se mede para virar, ou não,
   * um fechamento — ver `FECHAMENTO_DOIS_TOQUES_JANELA_MS`.
   */
  ultimoToqueDoTracado: { x: number; y: number; soltoEmMs: number } | null
  /**
   * Quando o gesto de dois toques, ou o clique no primeiro canto, fechou a
   * forma pela última vez: o segundo toque ali é eco do primeiro. O
   * `dblclick` do navegador chega LOGO DEPOIS do segundo toque (a janela
   * dele, ~500 ms, cabe inteira dentro da nossa) e não pode repetir o
   * fechamento nem descartar o rascunho que a pessoa já começou a seguir.
   * O evento nativo continua ligado de propósito: é a rede de segurança
   * para o caso de o gesto daqui não reconhecer o toque.
   */
  fechadoPorDoisToquesEmMs: number
  /**
   * Já havia um traçado aberto quando o botão desceu? O que nasceu e acabou
   * no mesmo arrasto (a ponte da caverna) não fechou por clique: o aperto
   * seguinte ali, na ponta dela, é outro gesto.
   */
  tinhaTracadoAoApertar: boolean
  /**
   * O botão DIREITO apaga com o pincel de blocos (decisão do usuário,
   * 15/09/2026). O menu de contexto do navegador nasce do mesmo botão e
   * abriria por cima do gesto — some só onde o gesto existe, para o clique
   * direito continuar normal em toda outra ferramenta.
   *
   * Porta também é parede: o mesmo clique acordaria os dois menus (o da
   * porta, aqui, e o "Abrir vão / Desabar" de `ligarMenuDaParede`, logo
   * abaixo). Este ouvinte é registrado ANTES e anota a porta que abriu;
   * o da parede consulta a anotação e cede — na porta, manda o menu dela.
   */
  portaDoCliqueDireito: Wall | null
  tokenDoCliqueDireito: boolean
  selecaoDoCliqueDireito: boolean
}

/** Um estado novo, com os valores iniciais de antes (nenhum gesto em curso). */
export function criarEstadoDoGesto(): EstadoDoGesto {
  return {
    mode: 'idle',
    pinceladaDaZona: null,
    pinceladaDoConjunto: null,
    lastPoint: { x: 0, y: 0 },
    draggingTokenId: null,
    draggingPinId: null,
    pinDragOffset: null,
    travelPress: null,
    wallDraftStart: null,
    regionDraftPoints: [],
    regionDraftStart: null,
    regionDraftRawStart: null,
    regionDraftSoltos: [],
    freehandDraftPoints: [],
    lineDraftStart: null,
    circleDraftCenter: null,
    rectDraftStart: null,
    ellipseDraftCenter: null,
    polygonDraftPoints: [],
    pathDraftPoints: [],
    pathGuide: null,
    lightDraftCenter: null,
    lightDraftRawStart: null,
    curveDraftPoints: [],
    draggingCurveId: null,
    draggingCurvePointIndex: 0,
    curveDragSnapshot: null,
    draggingKeyPointDrawingId: null,
    draggingKeyPointIndex: 0,
    keyPointDragBase: null,
    keyPointDragSnapshot: null,
    keyPointGrabOffset: { x: 0, y: 0 },
    keyPointDragSnaps: false,
    roomDraftStart: null,
    tokenPlacementPoint: null,
    concealDraftStart: null,
    concealDraftRawStart: null,
    polygonDraftCenter: null,
    polygonDraftSides: ROOM_CIRCLE_SIDES,
    stairDraftStart: null,
    floorDraftStart: null,
    corridorDraftPoints: [],
    caminhoArrastando: false,
    caminhoPontosNoArrasto: 0,
    resizingRoomId: null,
    resizingCorner: null,
    roomCornerDragSnapshot: null,
    measureDraftStart: null,
    tokenDragOrigin: null,
    tokenDragParadas: [],
    tokenDragCorda: null,
    tokenDragPegada: { x: 0, y: 0 },
    tokenDragLastShown: null,
    tokenDragLifted: false,
    draggingWallPointId: null,
    draggingWallPointIndex: 0,
    draggingRegionId: null,
    draggingRegionPointIndex: 0,
    pointDragSnapshot: null,
    pointDragAnchors: [],
    pontasQueChegam: [],
    draggingWallBodyId: null,
    draggingRegionBodyId: null,
    altDragRegionSource: null,
    pendingAltClone: null,
    bodyGuideDrag: null,
    pointGuideBoxes: [],
    draftGuide: null,
    guidesShown: { guides: [], gaps: [] },
    guidesShownScale: 0,
    altMeasureShown: null,
    altMeasureShownScale: 0,
    draggingLineId: null,
    draggingLinePointIndex: 0,
    draggingLightId: null,
    lightRadiusDragSnapshot: null,
    resizingDrawingId: null,
    resizingDrawingCorner: null,
    resizingDrawingSnapshot: null,
    resizingTokenId: null,
    resizingTokenSnapshot: null,
    resizingPropId: null,
    resizingPropCorner: null,
    resizingPropSnapshot: null,
    areaMarqueeStart: null,
    areaMarqueeClickItem: null,
    casaNoClique: false,
    apertoDaSeta: null,
    noMesmoLugar: false,
    descerNoClique: null,
    ctrlTokenPress: null,
    areaSelectionDragBefore: null,
    tokenDragSnapshot: null,
    propDragSnapshot: null,
    bodyDragSnapshot: null,
    pinDragSnapshot: null,
    hoverKind: 'none',
    hoverCorner: null,
    hoverTarget: null,
    hoverGroupPoint: null,
    spaceHeld: false,
    panPathLearned: false,
    textEditingId: null,
    textEditingReplacesAll: false,
    ultimoToqueDoTracado: null,
    fechadoPorDoisToquesEmMs: Number.NEGATIVE_INFINITY,
    tinhaTracadoAoApertar: false,
    portaDoCliqueDireito: null,
    tokenDoCliqueDireito: false,
    selecaoDoCliqueDireito: false,
  }
}
