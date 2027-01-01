import type { DrawingTool } from '../types/tools'
import type { ModoDoBairro } from '../stores/ferramentaDoBairro'
import type { ModoDaCaverna } from '../stores/ferramentaDaCaverna'
import type { ModoDoRelevo } from '../stores/ferramentaDoRelevo'

/**
 * FRENTE A (ONDA 1, item #1 do PLANO-REFINAMENTO.md) — política de cursor.
 *
 * Problema medido: `el.style.cursor` em `pixi/PixiCanvas.tsx:645-647` só
 * conhece 2 estados (`'crosshair'` pra Borracha, `'default'` pro resto) —
 * as outras 20 ferramentas e os 33 valores de `mode` (a state machine de
 * gesto local ao `useEffect`, `PixiCanvas.tsx:384-420`) nunca tocam o
 * cursor. Cursor parado é o único feedback que existe a 60fps sem clique
 * nenhum; congelado, é a definição visual de "travado" (ver diagnóstico
 * textual no cabeçalho do plano).
 *
 * Este módulo é PURO por regra de arquitetura da onda (nenhuma frente edita
 * `PixiCanvas.tsx` — cada uma entrega `(estado) → decisão`, o integrador
 * pluga com uma chamada de 1 linha). `resolveCursor` não lê `PixiJS`, DOM,
 * nem a store — só a assinatura abaixo.
 *
 * ## `GestureMode` é uma cópia deliberada, não um import
 *
 * O `mode` de `PixiCanvas.tsx` é um `let` local à closure do `useEffect`,
 * nunca exportado — e nem poderia: é o próprio estado proibido de tocar.
 * `GestureMode` abaixo replica os 33 literais de `PixiCanvas.tsx:385-420`
 * byte a byte. Isso é uma FEATURE, não uma duplicação acidental: como os
 * dois tipos são literais de string, o TypeScript compara estruturalmente —
 * se algum dia `PixiCanvas.tsx` ganhar um `mode` novo sem essa cópia ser
 * atualizada, o `mode` local passa a ter um literal que `GestureMode` não
 * cobre, e `tsc --noEmit` recusa a chamada `resolveCursor({ mode, ... })`
 * no ponto de integração — o mesmo truque de "parâmetro obrigatório força o
 * compilador a listar os call sites" que `applySnap` já usa nesse arquivo
 * (comentário em `PixiCanvas.tsx:521-525`). Se `PixiCanvas.tsx` mudar esse
 * union, sincronize aqui — o erro do `tsc` vai apontar exatamente onde.
 */
export type GestureMode =
  | 'idle'
  | 'panning'
  | 'dragging-token'
  | 'dragging-prop'
  // Pino de ponto de interesse arrastado depois de cravado.
  | 'dragging-pin'
  | 'drawing-wall'
  | 'drawing-freehand'
  | 'drawing-line'
  | 'drawing-circle'
  | 'drawing-rect'
  | 'drawing-ellipse'
  | 'drawing-polygon'
  | 'drawing-light'
  | 'drawing-curve'
  | 'dragging-curve-point'
  | 'dragging-curve-body'
  // Alça de ponto-chave do traço do Pincel e do polígono (lib/pontosChave.ts).
  | 'dragging-drawing-key-point'
  | 'dragging-light-radius'
  // Alça que vira o cone da luz (22/12/2026).
  | 'rotating-light'
  | 'erasing'
  | 'drawing-room'
  | 'drawing-polygon-room'
  | 'drawing-stair'
  | 'resizing-room-corner'
  | 'dragging-wall-point'
  | 'dragging-region-point'
  | 'dragging-wall-body'
  | 'dragging-region-body'
  | 'dragging-stair-body'
  // Alças da escada: ponta, lateral e meio (pixi/stairHandleGesture.ts).
  | 'resizing-stair'
  // Alça de curvar da cerca (pixi/cercaCurvaGesture.ts).
  | 'curving-fence'
  // Alça de curvar da parede (pixi/paredeCurvaGesture.ts).
  | 'curving-wall'
  // Alça de ponta da porta (pixi/doorEndGesture.ts).
  | 'resizing-door'
  | 'dragging-line-point'
  | 'dragging-line-body'
  | 'resizing-drawing-corner'
  // Onda 3, item 18 (Frente B) — alça de raio do Drawing 'circle'. PixiCanvas
  // ganhou este `mode` novo; sincronizado aqui (ver docstring do tipo acima).
  | 'resizing-drawing-radius'
  | 'resizing-token'
  | 'resizing-prop-corner'
  // Chip de canto do carimbo selecionado (pixi/carimboAlcaGesture.ts).
  | 'resizing-carimbo'
  // Papel no chão (pixi/papelNoMapaGesture.ts): segurar/arrastar o corpo e o chip de canto.
  | 'dragging-papel'
  | 'resizing-papel'
  // Trem (pixi/ferrovia/arrastoDoTrem.ts): segurar/arrastar pela linha.
  | 'dragging-trem'
  | 'dragging-estacao'
  // Selo do desafio (pixi/seloNoMapaGesture.ts): segurar/arrastar o corpo e o chip de canto.
  | 'dragging-selo'
  | 'resizing-selo'
  | 'rotating-selo'
  | 'area-marquee-drag'
  | 'dragging-area-selection'
  // Chão por peças: arrasto de criação (retângulo/elipse/polígono) e mover
  // o corpo de uma peça selecionada.
  | 'drawing-floor'
  | 'dragging-floor-body'
  // Pincel de blocos: arrasto que pinta ou apaga célula da grade.
  | 'painting-floor-blocks'
  // A4 — arrastar só o nome da Sala.
  | 'dragging-room-label'
  // A5 — arrasto de criação da Zona oculta.
  | 'drawing-conceal-zone'
  // Pincel de revelar: arrasto que revela (ou esconde) um pedaço da zona oculta.
  | 'painting-reveal-brush'
  // Penhasco: arrasto que risca (ou apaga) penhasco na costa.
  | 'painting-penhasco'
  // Barranco: arrasto que risca a beira ou pinta a área alta.
  | 'painting-barranco'
  // Abismo: o contorno da boca à mão.
  | 'painting-abismo'
  // Água: o traço do rio ou o contorno do lago e do mar.
  | 'painting-agua'
  | 'painting-trilhos'
  | 'painting-bairro'
  | 'painting-caverna'
  | 'painting-relevo'
  | 'painting-solta'
  | 'painting-mancha'
  | 'painting-forma'
  | 'painting-poca'
  | 'painting-gas'
  // Zona (Cidade viva, B4): o pincel que leva a zona às salas tocadas.
  | 'painting-zona'
  // Conjunto (22/12/2026): o pincel que põe o conjunto salvo.
  | 'painting-conjunto'
  // Muro de fogo: o traço à mão ou o canto do ponto a ponto.
  | 'painting-muro-de-fogo'
  // Texturas: arrasto do pincel (ou da borracha) de textura.
  | 'painting-textura'
  // Neblina: arrasto do pincel (ou da borracha) de neblina.
  | 'painting-neblina'
  // Carimbos: o spray (ou a borracha) de objetos.
  | 'painting-carimbo'
  // Girar sala pela alça (bolinha acima da sala selecionada).
  | 'rotating-room'

/**
 * O que está sob o ponteiro em `mode === 'idle'`, achado por um hit-test
 * leve que o integrador roda no `pointermove` ocioso (reaproveitando
 * `findSelectableAt`/`findBoxCornerAt`/`findRoomCornerAt`/
 * `findLightRadiusHandleAt`/`findCurveControlPointAt`, todos já importados
 * em `PixiCanvas.tsx`). Este módulo não faz hit-test — só decide o cursor a
 * partir do resultado.
 *
 * `'resize-corner'` / `'vertex'` / `'radius'` / `'area-selection'` só fazem
 * sentido quando `activeTool === 'select'`, porque só ali `PixiCanvas.tsx`
 * liga as alças (todo o bloco `PixiCanvas.tsx:826-1032` é gated em
 * `activeTool === 'select'`). `resolveCursor` não valida essa precondição —
 * é o integrador quem só deve produzir esses valores nesse contexto, mesmo
 * padrão de confiança que o resto do arquivo já usa entre os `if`s da
 * cadeia de `pointerdown`.
 */
export type HoverKind = 'none' | 'selectable' | 'resize-corner' | 'vertex' | 'radius' | 'area-selection' | 'rotate'

/**
 * Índice de canto de alça de resize — MESMA convenção de `Corner`
 * (`lib/objectTransform.ts:27`) e `RoomCorner` (`lib/roomOps.ts:12`):
 * 0 topo-esquerda, 1 topo-direita, 2 baixo-direita, 3 baixo-esquerda.
 * Tipo próprio (não importado) pelo mesmo motivo de `GestureMode`: manter
 * este módulo sem dependência de arquivo de produção além de `types/tools`
 * — os 3 tipos são `0 | 1 | 2 | 3`, estruturalmente idênticos, então um
 * `resizingCorner`/`resizingDrawingCorner`/`resizingPropCorner` já existente
 * no integrador encaixa aqui sem cast nenhum.
 */
export type ResizeCorner = 0 | 1 | 2 | 3

export interface ResolveCursorInput {
  mode: GestureMode
  activeTool: DrawingTool
  /** Ignorado fora de `mode === 'idle'`. */
  hoverKind: HoverKind
  /**
   * Canto sendo redimensionado — usado em 2 situações: (a) `mode` é um dos
   * 4 modos `resizing-*`, onde é o canto que o gesto já travou no
   * `pointerdown`; (b) `mode === 'idle'` com `hoverKind === 'resize-corner'`,
   * onde é o canto que o hit-test de hover acabou de achar. Nas outras
   * combinações é ignorado — passe `null`.
   */
  corner: ResizeCorner | null
  /**
   * Espaço pressionado (item #8 do plano, "pan universal") — maior
   * prioridade que qualquer ferramenta/hover quando `mode === 'idle'`,
   * porque Espaço+arrastar funciona em QUALQUER ferramenta. Uma vez que o
   * arrasto começa, `mode` já virou `'panning'` e este campo deixa de
   * importar (mas continue passando o valor real; não force `false`).
   */
  spaceHeld: boolean
  /** O modo do cartão da ferramenta Bairro: Mover e Apagar não traçam nada. */
  modoDoBairro?: ModoDoBairro
  /** O modo do cartão da ferramenta Caverna: o Mover não cava. */
  modoDaCaverna?: ModoDaCaverna
  /** O modo do cartão da ferramenta Relevo: o Mover não ergue nada, e o Apagar aponta. */
  modoDoRelevo?: ModoDoRelevo
  /** O cursor da alça da forma do relevo debaixo do mouse; `null` = não há alça ali. */
  cursorDaAlcaDoRelevo?: string | null
  /** Idem, do que está escolhido na caverna. */
  cursorDaAlcaDaCaverna?: string | null
}

const CURSOR_DEFAULT = 'default'
const CURSOR_CROSSHAIR = 'crosshair'
const CURSOR_POINTER = 'pointer'
const CURSOR_MOVE = 'move'
const CURSOR_GRAB = 'grab'
const CURSOR_GRABBING = 'grabbing'
/**
 * Cursor próprio da Borracha (plano, linha do item #1: "um cursor proprio
 * se fizer sentido"). `crosshair` já é o cursor de TODA ferramenta de
 * criação (mira de precisão pra desenhar); usar o mesmo pra apagar
 * confundiria "vou criar" com "vou destruir" — o único sinal que os
 * distingue hoje seria a barra de ferramentas, fora do campo de visão
 * enquanto o mouse está sobre o canvas. `'cell'` (o retângulo cortado que
 * os spreadsheets usam pra "célula alvo de uma ação") é o cursor CSS
 * padrão mais próximo de "isto aqui é o alvo de uma operação destrutiva"
 * sem cair em `not-allowed` (que sinaliza "proibido", o oposto do que a
 * Borracha faz).
 */
const CURSOR_ERASE = 'cell'
const CURSOR_NWSE = 'nwse-resize'
const CURSOR_NESW = 'nesw-resize'

/**
 * Seta curva de GIRAR, para a alça da sala. O CSS não tem cursor de girar
 * entre os nomes padrão, e a mão (`grab`) diria "arrastar", não "girar" — a
 * pessoa só descobriria o que a bolinha faz depois de puxar. Desenho próprio:
 * arco de ~320° no sentido horário com a ponta no fim, traço preto sobre halo
 * branco como os cursores do sistema, para ler no chão claro e no fundo
 * escuro. Ponto quente no meio do arco. O `grab` depois da vírgula vale se o
 * navegador recusar a imagem.
 */
const ROTATE_CURSOR_SVG =
  "<svg xmlns='http://www.w3.org/2000/svg' width='24' height='24' viewBox='0 0 24 24'>" +
  "<g fill='none' stroke-linecap='round' stroke-linejoin='round'>" +
  "<path d='M14.4 5.9A7 7 0 1 1 9.6 5.9M7.8 3.9L11.5 5.2L9.5 8.6' stroke='white' stroke-width='4.5'/>" +
  "<path d='M14.4 5.9A7 7 0 1 1 9.6 5.9M7.8 3.9L11.5 5.2L9.5 8.6' stroke='black' stroke-width='2'/>" +
  '</g></svg>'
export const CURSOR_ROTATE = `url("data:image/svg+xml,${encodeURIComponent(ROTATE_CURSOR_SVG)}") 12 12, grab`

/**
 * As 18 ferramentas de CRIAÇÃO (colocam algo novo no mapa a partir de um
 * clique/arrasto) — `activeTool` ocioso nelas é `crosshair`, mira de
 * precisão. Todo o resto de `DrawingTool` (21 valores, `types/tools.ts`)
 * se resolve nos outros 2 ramos de `resolveIdleCursor`: `'eraser'`
 * (constante própria, ver `CURSOR_ERASE`) e `'select'`/`'token'` (ramo
 * "hover-driven" abaixo). `cursorPolicy.test.ts` prova que os 21 valores
 * de `DrawingTool` caem em exatamente um desses 3 grupos.
 */
const CREATION_TOOLS = new Set<DrawingTool>([
  'wall',
  'door',
  'light',
  'region',
  'room',
  'roomCircle',
  'roomPolygon',
  'roomFree',
  'stair',
  'prop',
  'brush',
  'line',
  'circle',
  'ellipse',
  'rect',
  'polygon',
  'curve',
  'text',
  'measure',
  'floor',
  'path',
  'concealZone',
  'revealBrush',
  'penhasco',
  'barranco',
  // Abismo: o arrasto contorna a boca, o clique escolhe.
  'abismo',
  // Água: o arrasto traça, o clique escolhe.
  'agua',
  // Trilhos: idem.
  'trilhos',
  // Bairro: nos modos que traçam; Mover e Apagar têm a mão deles (`modoDoBairro`).
  'bairro',
  // Caverna: idem; o Mover tem a mão dele (`modoDaCaverna`).
  'caverna',
  // Relevo: idem (`modoDoRelevo`).
  'relevo',
  // Poça: o clique põe, o arrasto abre o raio.
  'poca',
  // Gás: o pincel pinta casas.
  'gas',
  // Zona: o clique ou o arrasto leva a zona às salas.
  'zona',
  // Conjunto: o clique põe um, o arrasto põe vários.
  'conjunto',
  // Texturas: o clique pinta (pincel) ou enche (balde).
  'texturas',
  // Carimbos: o clique solta um objeto (ou apaga, com a borracha).
  'carimbos',
  // Objetos: o clique põe um móvel novo no ponto.
  'mobilia',
  // Construção: o clique põe uma construção nova no ponto.
  'construcao',
])

function resizeCursorForCorner(corner: ResizeCorner | null): string {
  // `corner === null` só acontece se o integrador chamar um modo de resize
  // sem rastrear o canto — não deveria acontecer com o wiring do CONTRATO,
  // mas a função é pura e não lança por estado incompleto (regra de não
  // travar o app por um cursor errado); cai no mais comum das 2 diagonais.
  if (corner === null) return CURSOR_NWSE
  // 0 (topo-esquerda) e 2 (baixo-direita) são a MESMA diagonal NW↔SE;
  // 1 (topo-direita) e 3 (baixo-esquerda) são a diagonal NE↔SW — convenção
  // de `Corner`/`RoomCorner` documentada no docstring de `ResizeCorner` acima.
  return corner === 0 || corner === 2 ? CURSOR_NWSE : CURSOR_NESW
}

function resolveIdleCursor(activeTool: DrawingTool, hoverKind: HoverKind, corner: ResizeCorner | null, spaceHeld: boolean): string {
  if (spaceHeld) return CURSOR_GRAB
  if (activeTool === 'eraser') return CURSOR_ERASE
  if (CREATION_TOOLS.has(activeTool)) return CURSOR_CROSSHAIR

  // A sobra de DrawingTool é exatamente 'select' e 'token'. 'token' NÃO tem
  // branch própria no `if (activeTool === ...)` de `pointerdown`
  // (`PixiCanvas.tsx:656-824`) — cai direto no hit-test genérico de
  // seleção/pan do fim da cadeia (`PixiCanvas.tsx:1034`, incondicional),
  // que SELECIONA e arrasta corpo de item normalmente. Por isso herda a
  // MESMA tabela de cursor de 'select' aqui; a diferença entre as duas
  // ferramentas (alças de resize/vértice/raio só existem sob 'select',
  // `PixiCanvas.tsx:826-1032`) é responsabilidade do hit-test que o
  // integrador roda pra produzir `hoverKind` — sob 'token' ele nunca deve
  // produzir 'resize-corner'/'vertex'/'radius'/'area-selection', só
  // 'selectable' ou 'none'. Ver docstring de `HoverKind`.
  switch (hoverKind) {
    case 'resize-corner':
      return resizeCursorForCorner(corner)
    case 'rotate':
      return CURSOR_ROTATE
    case 'vertex':
    case 'radius':
    case 'selectable':
    case 'area-selection':
      return CURSOR_POINTER
    case 'none':
      return CURSOR_DEFAULT
    default:
      return assertNeverHoverKind(hoverKind)
  }
}

function assertNeverMode(value: never): never {
  throw new Error(`cursorPolicy: GestureMode sem cursor definido: ${JSON.stringify(value)}`)
}

function assertNeverHoverKind(value: never): never {
  throw new Error(`cursorPolicy: HoverKind sem cursor definido: ${JSON.stringify(value)}`)
}

/**
 * Decide o valor de `el.style.cursor` (CSS puro: `'default' | 'crosshair' |
 * 'pointer' | 'move' | 'grab' | 'grabbing' | 'cell' | 'nwse-resize' |
 * 'nesw-resize'`, mais a seta de girar `CURSOR_ROTATE`) a partir do estado
 * do gesto. Função total: todo
 * `GestureMode` e todo `HoverKind` tem um `case` explícito no `switch`
 * (o `default` de cada um força `never`, então remover um `case` sem
 * atualizar os dois quebra `tsc --noEmit`, não só o teste em runtime).
 *
 * Tabela por `mode` (prioridade sobre `activeTool`/`hoverKind`, que só
 * importam quando `mode === 'idle'`):
 *  - `panning` → `grabbing` (câmera sendo arrastada)
 *  - `drawing-*` (12 modos) e `area-marquee-drag` → `crosshair` (mesmo
 *    cursor do início do gesto, mantém consistência do começo ao fim)
 *  - `erasing` → `cell`
 *  - `dragging-token`/`dragging-prop`/`dragging-*-body`/
 *    `dragging-area-selection` (8 modos) → `move` (corpo inteiro em
 *    movimento livre)
 *  - `dragging-*-point`/`dragging-light-radius` (5 modos) → `grabbing`
 *    (mão fechada: você está segurando um PONTO específico, não o objeto
 *    inteiro — distingue de `move` acima)
 *  - `resizing-*` (4 modos) → `nwse-resize`/`nesw-resize` conforme `corner`
 *  - `idle` → `resolveIdleCursor` (ver tabela no docstring de cada tipo)
 */
export function resolveCursor(input: ResolveCursorInput): string {
  const { mode, activeTool, hoverKind, corner, spaceHeld, modoDoBairro, modoDaCaverna, modoDoRelevo, cursorDaAlcaDoRelevo = null, cursorDaAlcaDaCaverna = null } = input

  if (activeTool === 'bairro' && !spaceHeld && (mode === 'idle' || mode === 'painting-bairro')) {
    if (modoDoBairro === 'mover') return CURSOR_GRAB
    if (modoDoBairro === 'apagar') return CURSOR_POINTER
  }
  if (activeTool === 'relevo' && !spaceHeld && (mode === 'idle' || mode === 'painting-relevo')) {
    if (cursorDaAlcaDoRelevo !== null) return cursorDaAlcaDoRelevo
    if (modoDoRelevo === 'mover') return CURSOR_GRAB
    if (modoDoRelevo === 'apagar') return CURSOR_POINTER
  }
  if (activeTool === 'caverna' && !spaceHeld && (mode === 'idle' || mode === 'painting-caverna')) {
    if (cursorDaAlcaDaCaverna !== null) return cursorDaAlcaDaCaverna
    if (modoDaCaverna === 'mover') return CURSOR_GRAB
    if (modoDaCaverna === 'luz' || modoDaCaverna === 'apagar') return CURSOR_POINTER
  }
  // Com a seta, a alça do que está escolhido no relevo ou na caverna acende, e o arrasto o leva como qualquer peça.
  if (activeTool === 'select' && !spaceHeld && (mode === 'idle' || mode === 'painting-relevo' || mode === 'painting-caverna')) {
    const daAlca = cursorDaAlcaDoRelevo ?? cursorDaAlcaDaCaverna
    if (daAlca !== null) return daAlca
    if (mode !== 'idle') return CURSOR_MOVE
  }
  switch (mode) {
    case 'idle':
      return resolveIdleCursor(activeTool, hoverKind, corner, spaceHeld)

    case 'panning':
      return CURSOR_GRABBING

    case 'drawing-wall':
    case 'drawing-freehand':
    case 'drawing-line':
    case 'drawing-circle':
    case 'drawing-rect':
    case 'drawing-ellipse':
    case 'drawing-polygon':
    case 'drawing-light':
    case 'drawing-curve':
    case 'drawing-room':
    case 'drawing-polygon-room':
    case 'drawing-stair':
    case 'drawing-floor':
    // O pincel é gesto de criação como qualquer outro: a mira não muda do
    // começo ao fim do traço (nem quando ele apaga — o que apaga é o botão,
    // e trocar o cursor no meio do arrasto seria dizer que a ferramenta mudou).
    case 'painting-floor-blocks':
    case 'drawing-conceal-zone':
    // Pincel de revelar: mesma mira do começo ao fim, revelando ou escondendo.
    case 'painting-reveal-brush':
    // Penhasco: idem, riscando ou apagando.
    case 'painting-penhasco':
    case 'painting-barranco':
    case 'painting-abismo':
    case 'painting-agua':
    case 'painting-trilhos':
    case 'painting-bairro':
    case 'painting-caverna':
    case 'painting-relevo':
    case 'painting-solta':
    case 'painting-mancha':
    case 'painting-forma':
    case 'painting-poca':
    case 'painting-gas':
    case 'painting-zona':
    case 'painting-conjunto':
    case 'painting-muro-de-fogo':
    case 'painting-textura':
    case 'painting-neblina':
    case 'painting-carimbo':
    case 'area-marquee-drag':
      return CURSOR_CROSSHAIR

    case 'erasing':
      return CURSOR_ERASE

    case 'dragging-token':
    case 'dragging-prop':
    // O pino vai inteiro atrás do ponteiro, como Token e Objeto: `move`, não
    // `grabbing` (que é para quem segura um PONTO de um objeto maior).
    case 'dragging-pin':
    case 'dragging-papel':
    case 'dragging-trem':
    case 'dragging-estacao':
    case 'dragging-selo':
    case 'dragging-wall-body':
    case 'dragging-region-body':
    case 'dragging-stair-body':
    case 'dragging-curve-body':
    case 'dragging-line-body':
    case 'dragging-floor-body':
    case 'dragging-area-selection':
    case 'dragging-room-label':
      return CURSOR_MOVE

    case 'dragging-wall-point':
    case 'dragging-region-point':
    case 'dragging-curve-point':
    case 'dragging-drawing-key-point':
    case 'dragging-line-point':
    case 'dragging-light-radius':
    case 'rotating-light':
    // Alça da escada: mão fechada segurando a alça, como a ponta da linha.
    case 'resizing-stair':
    // Alça de curvar da cerca: a mesma mão fechada da alça de curvar da escada.
    case 'curving-fence':
    case 'curving-wall':
    // Alça de ponta da porta: a mesma mão fechada, segurando a ponta.
    case 'resizing-door':
    // Onda 3, item 18 — mesma leitura de `dragging-light-radius`: mão
    // fechada segurando a alça de raio, não o objeto inteiro (`move`).
    case 'resizing-drawing-radius':
      return CURSOR_GRABBING

    case 'resizing-room-corner':
    case 'resizing-drawing-corner':
    case 'resizing-token':
    case 'resizing-prop-corner':
    case 'resizing-carimbo':
    case 'resizing-papel':
    case 'resizing-selo':
      return resizeCursorForCorner(corner)

    // O mesmo cursor do pairar sobre a alça, do começo ao fim do giro — como
    // o de redimensionar, que não muda entre pairar e arrastar.
    case 'rotating-room':
    case 'rotating-selo':
      return CURSOR_ROTATE

    default:
      return assertNeverMode(mode)
  }
}
