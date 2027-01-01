/**
 * Mapa PURO (sem React) ferramenta ativa + seleção → quais seções do painel
 * de propriedades (`PropertiesPanel.tsx`) são relevantes agora. Existe pra
 * resolver o bug real documentado em `docs/DOSSIE-FEEDBACK-F4.md`,
 * "inventario painel contextual": 6 seções (Grade, Medição, Alinhar grade,
 * Camadas, Cenário, Seleção) renderizam **sempre**, e `GridControls` +
 * `GridAlignControls` sozinhas somam ~15 controles antes de chegar em
 * "Medição" — por isso ela fica cortada embaixo. `PropertiesPanel.tsx`
 * (integrador) troca os `show*` booleanos espalhados hoje (linhas 108-121)
 * por uma chamada só a `relevantPropertyGroups`, checando cada seção com
 * `groups.has('...')` — ver CONTRATO no relatório do agente F4-N2.
 *
 * Cada `PropertyGroupId` espelha 1:1 uma seção existente de
 * `PropertiesPanel.tsx`, MAIS 3 grupos novos desta fase (pedido literal do
 * usuário — ver ROADMAP.md "Fase 4"): `lineCap` (ponta da linha, campo
 * `Drawing.cap` do agente F4-0), `fill` (tirar o fundo — cobre Region.filled,
 * também novo do F4-0, e o `Drawing.filled` que já existia mas não tinha UI
 * de EDIÇÃO pra forma já selecionada) e `stairSize` (tipo de escada P/M/G —
 * previsto aqui, UI real é de outro agente: `StairControls.tsx` não está no
 * meu escopo de arquivos nesta fase).
 */
import type { Drawing } from '../types/map'
import type { DrawingTool, RoomFreeKind } from '../types/tools'

export type PropertyGroupId =
  | 'drawingStyle'
  | 'lineCap'
  | 'fill'
  | 'regionStyle'
  | 'polygonSides'
  | 'textLabel'
  | 'wallStyle'
  | 'wallDoor'
  | 'doorKind'
  | 'portal'
  | 'itemTransform'
  | 'tokenImage'
  | 'lightControls'
  /** Luz L3: o preset (Luz, Tocha, Lampião, Fogueira) da PRÓXIMA luz da ferramenta Luz (`PresetDeLuzControls`). */
  | 'lightPreset'
  | 'stairControls'
  | 'stairSize'
  | 'room'
  /** Camadas (e o acesso rápido da grade). Grade, Medição, Alinhar grade e
   *  Link de cenário deixaram de ser grupos do painel: são configuração do
   *  mapa inteiro e vão para a janela "Configurações do mapa". */
  | 'layers'
  | 'selection'
  /** Chão por peças: controles da peça selecionada (FloorPieceControls). */
  | 'floorPiece'
  /** Chão por peças: estilo do chão do mapa (FloorStyleControls). */
  | 'floorStyle'
  /** A5 — "Oculto para jogadores" de Região/Escada/Desenho selecionado
   *  (Token e Objeto têm o toggle dentro de `itemTransform`). */
  | 'playerVisibility'
  /** A5 — Nome, "Revelar para jogadores" e excluir da zona oculta aberta. */
  | 'concealZone'
  /** Tipo (! / ?), descrição e imagem do ponto de interesse. */
  | 'pin'
  /** Cor e largura do PRÓXIMO caminho (ferramenta "Caminho"), escolhidas
   *  ANTES do primeiro ponto — é o que separa um caminho de terra de um de
   *  pedra. Não é dual como `regionStyle`: caminho JÁ traçado se edita pelo
   *  `drawingStyle` do desenho selecionado, que já cobre cor e espessura. */
  | 'pathStyle'
  /** Pincel de revelar: "Revelar | Esconder" e a largura do PRÓXIMO traço. */
  | 'revealBrush'
  /** Penhasco: "Riscar | Apagar" e a largura do PRÓXIMO risco (`PenhascoControls`). */
  | 'penhasco'
  /** Barranco: o modo (Risco | Área alta | Rampa), a altura e o risco escolhido (`BarrancoControls`). */
  | 'barranco'
  /** Relevo: o modo da mão, a próxima forma ou a escolhida, e a cara do relevo do andar (`FichaDoRelevo`). */
  | 'relevo'
  /** Abismo: o brilho do fundo do PRÓXIMO abismo, ou do escolhido (`AbismoControls`). */
  | 'abismo'
  /** Texturas: o modo (Pincel | Balde | Borracha), a biblioteca, tamanho e força do PRÓXIMO gesto (`TexturasControls`). */
  | 'texturas'
  /** Neblina: a chave do mapa inteiro e o pincel (Pincel | Borracha, tamanho e força do PRÓXIMO gesto) (`NeblinaControls`). */
  | 'neblina'
  /** Carimbos: o modo (Carimbo | Borracha), a biblioteca, tamanho, largura e densidade do PRÓXIMO gesto (`CarimbosControls`). */
  | 'carimbos'
  /** Água: o tipo, a cor e as medidas do PRÓXIMO traço, ou a água escolhida (`AguaControls`). */
  | 'agua'
  /** Trilhos (28/12/2026): o que o PRÓXIMO arrasto faz, ou a linha escolhida (`TrilhosControls`). */
  | 'trilhos'
  /** Bairro (P30): as escolhas do PRÓXIMO, ou o bairro e a casa escolhidos (`CartaoDoBairro`). */
  | 'bairro'
  /** Construtor de cidade: a ficha do que está escolhido, do bairro à casa (`FichaDoConstrutor`). */
  | 'construtor'
  /** Caverna: o modo da mão, a próxima pincelada, salão ou túnel, e a cara da caverna do andar (`FichaDaCaverna`). */
  | 'caverna'
  | 'poca'
  | 'gas'
  /** Pincel de zona (Cidade viva, B4): a zona da campanha que a PRÓXIMA pincelada põe nas salas (`ZonaControls`). */
  | 'zona'
  /** Pincel de conjunto (22/12/2026, item 18): o conjunto que o PRÓXIMO clique põe (`ConjuntoControls`). */
  | 'conjunto'
  /** PAREDES AO REDOR do desenho selecionado (`ParedesAoRedorControls`). */
  | 'paredesAoRedor'
  /** Parede presa a um desenho selecionada: o aviso (`AvisoParedePresa`) no lugar dos controles de parede. */
  | 'paredePresa'

/** Todos os IDs, na mesma ordem do type acima — usado pelo teste pra
 *  conferir exaustão sem precisar listar os valores de novo lá. */
export const PROPERTY_GROUP_IDS: readonly PropertyGroupId[] = [
  'drawingStyle', 'lineCap', 'fill', 'regionStyle', 'polygonSides', 'textLabel',
  'wallStyle', 'wallDoor', 'doorKind', 'portal', 'itemTransform', 'tokenImage',
  'lightControls', 'lightPreset', 'stairControls', 'stairSize', 'room',
  'layers', 'selection',
  'floorPiece', 'floorStyle', 'playerVisibility', 'concealZone', 'pin', 'pathStyle',
  'revealBrush', 'penhasco', 'barranco', 'relevo', 'abismo', 'texturas', 'neblina', 'carimbos', 'agua', 'trilhos', 'bairro', 'construtor', 'caverna', 'poca', 'gas', 'zona', 'conjunto', 'paredesAoRedor', 'paredePresa',
]

/**
 * O que está selecionado agora, no grão que as condições de
 * `PropertiesPanel.tsx` (linhas 108-190) já usam — não precisa do objeto
 * inteiro (`Wall`/`Region`/...), só do "tem ou não" e do único detalhe que
 * cada seção mais checa. Todos os campos são opcionais e default pra "nada
 * selecionado" — chamar `relevantPropertyGroups(tool)` sem seleção é válido.
 */
export interface ToolPropertiesSelection {
  /** Espelha `selectedWall !== null`. */
  wall?: boolean
  /** Espelha `selectedWall?.door !== null` — só importa quando `wall` é true. */
  wallHasDoor?: boolean
  /** Espelha `selectedWall?.desenhoId !== undefined` (parede presa a um desenho) — só importa quando `wall` é true. */
  wallPresa?: boolean
  /** Espelha `selectedProp !== null`. */
  prop?: boolean
  /** Espelha `selectedToken !== null`. */
  token?: boolean
  /** Espelha `selectedTextLabel !== null` (rótulo de texto já colocado). */
  textLabel?: boolean
  /** Espelha `selectedRegion !== null`. */
  region?: boolean
  /** Espelha `selectedRegion?.room !== undefined` — só importa quando `region` é true. */
  regionIsRoom?: boolean
  /** Espelha `selectedLight !== null`. */
  light?: boolean
  /** Espelha `selectedStair !== null`. */
  stair?: boolean
  /**
   * `Drawing.kind` do desenho selecionado, quando NÃO é texto (texto já é
   * coberto por `textLabel` acima — evita contar a mesma seleção duas vezes).
   * Granularidade que nenhum boolean acima cobre: decide `lineCap`
   * (freehand/line/curve) vs `fill` (circle/rect/ellipse/polygon).
   * `null`/`undefined` = nenhum desenho não-texto selecionado.
   */
  drawingKind?: Exclude<Drawing['kind'], 'text'> | null
  /** Espelha `selectedFloorPiece !== null` (peça de chão selecionada). */
  floorPiece?: boolean
  /** A5 — zona oculta aberta no painel (`selectedConcealZoneId` existente no mapa). */
  concealZone?: boolean
  /** Ponto de interesse aberto no painel (`selectedPinId` existente no mapa). */
  pin?: boolean
}

/**
 * Ferramenta de desenho → `Drawing.kind` que ela produz, quando o desenho é
 * texto, `undefined` (tratado à parte). Espelha `DRAWING_TOOLS` de
 * `components/labels.ts` — não importado de lá de propósito: `lib/` não
 * depende de `components/` em nenhum outro arquivo do projeto (mesma direção
 * de dependência do resto da árvore). `toolProperties.test.ts` confere que as
 * duas listas continuam batendo, pra esta duplicação não apodrecer.
 */
const DRAWING_TOOL_KIND: Partial<Record<DrawingTool, Exclude<Drawing['kind'], 'text'>>> = {
  brush: 'freehand',
  line: 'line',
  circle: 'circle',
  curve: 'curve',
  rect: 'rect',
  ellipse: 'ellipse',
  polygon: 'polygon',
}

/** Ferramentas que mostram `DrawingStyleControls` (cor/espessura/preench./
 *  fonte do PRÓXIMO desenho) — mesmo conjunto de `DRAWING_TOOLS`. */
const DRAWING_STYLE_TOOLS: ReadonlySet<DrawingTool> = new Set([
  'brush', 'line', 'circle', 'ellipse', 'rect', 'polygon', 'curve',
])

/** `Drawing.kind` com traço visível — os 3 que ganharam `cap` no F4-0. */
const CAP_KINDS: ReadonlySet<Exclude<Drawing['kind'], 'text'>> = new Set(['freehand', 'line', 'curve'])

/** `Drawing.kind` preenchível — os 4 com `filled`/`fillAlpha` no schema. */
const FILL_KINDS: ReadonlySet<Exclude<Drawing['kind'], 'text'>> = new Set(['circle', 'rect', 'ellipse', 'polygon'])

/** `Drawing.kind` que ganha "Paredes ao redor" — mesma lista de `aceitaParedesAoRedor` (`lib/paredesDoDesenho.ts`). */
const PAREDES_AO_REDOR_KINDS: ReadonlySet<Exclude<Drawing['kind'], 'text'>> = new Set([
  'freehand', 'line', 'curve', 'circle', 'ellipse', 'rect', 'polygon',
])

const EMPTY_SELECTION: ToolPropertiesSelection = {}

/**
 * De qual ferramenta é a ficha da página Ficha (fatia 7 do design
 * consolidado): a cabeça dela vem antes de qualquer seção, com o nome que o
 * botão tem na barra — `null` quando a página não é de ferramenta nenhuma.
 * Puro: só decide QUEM é nomeado; o texto visível sai de `TOOL_LABELS`
 * (`components/labels.ts`, a mesma fonte do rótulo do botão da barra — é o
 * chamador quem traduz, porque `lib/` não depende de `components/`).
 *
 * Sem a cabeça, as seções compartilhadas falavam pela ferramenta: com Sala
 * ativa o primeiro título era "REGIÃO", o nome de OUTRA ferramenta da barra
 * (passeio cego, jornada `task-jornada-painel-com-nome-certo.spec.ts`), e
 * Escada/Peça/Luz abriam em "SELEÇÃO DE ÁREA". Agora toda ferramenta tem a
 * cabeça, inclusive Parede e Região, cujas seções também diziam o nome.
 *
 * Duas exceções:
 * - `hasSelection` — com algo selecionado a ficha é do ITEM selecionado
 *   (Sala/Token/Parede… já abrem com o nome do item no topo), não da
 *   ferramenta que por acaso está armada.
 * - `select` — Selecionar não cria nada: a página mostra o "Nada selecionado".
 */
export function panelHeadingTool(activeTool: DrawingTool, hasSelection: boolean): DrawingTool | null {
  if (hasSelection) return null
  if (activeTool === 'select') return null
  return activeTool
}

/**
 * Decide quais seções aparecem para `activeTool` + o que está selecionado.
 * Pura: mesma entrada sempre devolve o mesmo `Set`, sem ler DOM/store/React.
 *
 * Camadas (e Chão) aparecem só num "momento de mapa" — ferramenta Selecionar
 * ativa E nada selecionado — nunca enquanto uma ferramenta de DESENHO está
 * ativa, que é quando empurravam as seções da ferramenta pra fora da tela
 * (DOSSIE-FEEDBACK-F4.md), nem com um item selecionado, quando o painel é do
 * item (a Sala selecionada mostrava "Chão do mapa" como se fosse dela). Grade, Medição,
 * Alinhar grade e Link de cenário não são mais grupos daqui: são
 * configuração do mapa e saem do painel. `selection` (SelectionControls) fica de fora dessa
 * regra: tem o botão "Adicionar token", que não depende de haver seleção —
 * escondê-la removeria a única forma de adicionar token pelo painel.
 *
 * `preferencias` é o que a ferramenta armada vai criar, quando isso muda o
 * painel. Hoje só a Sala livre: no modo Parede ela cria parede solta, que não
 * tem cor de Região nem preenchimento, então `regionStyle` e `fill` saem.
 * `wallStyle` também não entra — Janela, Espessura e Ponta não chegam à parede
 * solta, e controle que não faz nada é pior que controle nenhum.
 */
export function relevantPropertyGroups(
  activeTool: DrawingTool,
  selection: ToolPropertiesSelection = EMPTY_SELECTION,
  preferencias: { roomFreeKind?: RoomFreeKind } = {},
): Set<PropertyGroupId> {
  const {
    wall = false,
    wallHasDoor = false,
    wallPresa = false,
    prop = false,
    token = false,
    textLabel = false,
    region = false,
    regionIsRoom = false,
    light = false,
    stair = false,
    drawingKind = null,
    floorPiece = false,
    concealZone = false,
    pin = false,
  } = selection

  const groups = new Set<PropertyGroupId>()
  const toolDrawingKind = DRAWING_TOOL_KIND[activeTool] ?? null

  // Estilo de desenho: cor/espessura/preenchimento/fonte do PRÓXIMO desenho
  // (ferramenta de desenho ou Texto sem rótulo selecionado) OU cor/espessura
  // de um desenho não-texto JÁ SELECIONADO — auditoria 14/09: retângulo,
  // linha e pincel desenhados não tinham Cor nem Espessura no painel. Quem
  // renderiza (App.tsx) escolhe a fonte: desenho selecionado primeiro.
  if (DRAWING_STYLE_TOOLS.has(activeTool) || (activeTool === 'text' && !textLabel) || drawingKind !== null) {
    groups.add('drawingStyle')
  }

  // Ponta da linha — NOVO (F4-N2, campo `Drawing.cap` do F4-0). Dual, mesmo
  // padrão de RegionStyleControls: ferramenta que PRODUZ freehand/line/curve
  // (preferência do próximo desenho) OU um desses três JÁ SELECIONADO
  // (editar o existente) — o componente `LineCapControls` não decide a
  // fonte, o chamador escolhe qual das duas ligar.
  if (
    (toolDrawingKind !== null && CAP_KINDS.has(toolDrawingKind)) ||
    (drawingKind !== null && CAP_KINDS.has(drawingKind))
  ) {
    groups.add('lineCap')
  }

  // Região/Sala: cor + hachurado (RegionStyleControls, já existe) — mesma
  // condição de `showRegionStyle`, PropertiesPanel.tsx:110-115. A Sala livre
  // só conta no modo Sala: no modo Parede ela não cria região nenhuma.
  const showRegionGroup =
    activeTool === 'region' ||
    activeTool === 'room' ||
    activeTool === 'roomCircle' ||
    activeTool === 'roomPolygon' ||
    (activeTool === 'roomFree' && preferencias.roomFreeKind !== 'parede') ||
    region
  if (showRegionGroup) groups.add('regionStyle')

  // Travar a Região/Sala SELECIONADA — pedido de 18/09/2026 ("eu fui clicar
  // em um coisa e eu acabei movendo a ilha"). Diferente de `regionStyle`
  // acima, NÃO é dual: não existe "travar a próxima região", só a que está
  // selecionada — por isso `region`, não `showRegionGroup`.
  if (region) groups.add('itemTransform')

  // Tirar o fundo — NOVO (F4-N2). Dois casos, doc no relatório do F4-0:
  // (a) Região/Sala — schema `Region.filled` é novo, NÃO tinha UI nenhuma,
  //     nem pra próxima região nem pra selecionada: mesma condição de
  //     `showRegionGroup` acima, o componente `FillControls` fica ao lado de
  //     `RegionStyleControls`.
  // (b) forma preenchível (rect/ellipse/circle/polygon) JÁ SELECIONADA —
  //     `Drawing.filled`/`fillAlpha` já existem e já tinham UI pra a PRÓXIMA
  //     forma (`DrawingStyleControls`, inalterado), mas nenhuma pra editar
  //     uma forma já desenhada: as actions `setDrawingFilled`/
  //     `setDrawingFillAlpha` existem na store e não são usadas em nenhum
  //     componente (`rg` confirmou) — é exatamente a "lição 2" do prompt
  //     desta fase. Por isso aqui NÃO entra `toolDrawingKind` (ferramenta
  //     rect/ellipse/circle/polygon ativa): esse caso já é 100% coberto por
  //     `DrawingStyleControls`, duplicar aqui geraria dois toggles
  //     "Preenchido" ao mesmo tempo.
  if (showRegionGroup || (drawingKind !== null && FILL_KINDS.has(drawingKind))) {
    groups.add('fill')
  }

  // PolygonSidesControls — mesma condição de PropertiesPanel.tsx:140.
  if (activeTool === 'roomPolygon') groups.add('polygonSides')

  // TextLabelControls — mesma condição de PropertiesPanel.tsx:141.
  if (textLabel) groups.add('textLabel')

  // PAREDES AO REDOR — só o desenho JÁ selecionado (não é preferência do
  // próximo traço: as paredes nascem do contorno do que foi desenhado) e só
  // os tipos que aceitam paredes (`aceitaParedesAoRedor`): Caminho e Texto não.
  if (drawingKind !== null && PAREDES_AO_REDOR_KINDS.has(drawingKind)) groups.add('paredesAoRedor')

  // Parede presa a um desenho: anda, muda e some com ele, então os controles
  // de parede não fariam nada — o aviso leva ao desenho ou solta as paredes.
  const paredeComum = wall && !wallPresa
  if (wall && wallPresa) groups.add('paredePresa')

  // Parede/Porta — mesmas condições de `showWallStyle`/`showDoorKind`,
  // PropertiesPanel.tsx:116-121.
  if (activeTool === 'wall' || paredeComum) groups.add('wallStyle')
  if (paredeComum) groups.add('wallDoor')
  if (activeTool === 'door' || (paredeComum && wallHasDoor)) groups.add('doorKind')

  // Objeto (Prop) / Token — mesmas condições de PropertiesPanel.tsx:158-177.
  if (prop) {
    groups.add('portal')
    groups.add('itemTransform')
  }
  if (token) {
    groups.add('tokenImage')
    groups.add('itemTransform')
  }

  if (light) groups.add('lightControls')
  // Luz L3: preferência da PRÓXIMA luz, como `lineCap` da ferramenta de traço.
  if (activeTool === 'light') groups.add('lightPreset')

  // Escada — `stairControls` é a seção de hoje (direção); `stairSize` é NOVA
  // (P/M/G, pedido do usuário) e sempre acompanha a mesma condição — quem
  // implementar a UI de tamanho (fora do meu escopo de arquivos) só precisa
  // renderizar dentro deste grupo, a visibilidade já está correta aqui.
  if (stair) {
    groups.add('stairControls')
    groups.add('stairSize')
  }

  // RoomControls (nome/dimensões da Sala) — mesma condição de
  // PropertiesPanel.tsx:180.
  if (region && regionIsRoom) groups.add('room')

  if (floorPiece) groups.add('floorPiece')

  // A5 — texto conta como desenho: também pode ser "Oculto para jogadores".
  // O pino entra pelo mesmo motivo: o recorte já sabe escondê-lo do jogador,
  // e sem esta linha o toggle não teria onde aparecer.
  if (region || stair || textLabel || drawingKind !== null || pin) groups.add('playerVisibility')
  if (concealZone) groups.add('concealZone')
  // Pino: com a ferramenta na mão aparece só o tipo do PRÓXIMO pino; com um
  // pino aberto no painel, o tipo dele mais descrição e imagem.
  if (activeTool === 'pin' || pin) groups.add('pin')

  // Caminho: com a ferramenta na mão, a cor e a largura do PRÓXIMO caminho.
  // Sem `drawingKind === 'path'` de propósito — o caminho já traçado e
  // selecionado cai em `drawingStyle` (cor + espessura do desenho
  // selecionado), e duplicar aqui poria dois seletores de cor na mesma tela.
  if (activeTool === 'path') groups.add('pathStyle')

  // Pincel de revelar: preferência do PRÓXIMO traço (revelar ou esconder, e a
  // largura). Não há "pincel selecionado" — o que ele pinta é da zona.
  if (activeTool === 'revealBrush') groups.add('revealBrush')

  // Penhasco: o mesmo molde — o que o PRÓXIMO risco faz e a largura dele.
  if (activeTool === 'penhasco') groups.add('penhasco')
  // Barranco: o mesmo molde — o modo, a altura e o risco escolhido.
  if (activeTool === 'barranco') groups.add('barranco')
  if (activeTool === 'relevo') groups.add('relevo')
  // Abismo: o mesmo molde — o brilho do fundo e o abismo escolhido.
  if (activeTool === 'abismo') groups.add('abismo')
  // Texturas: o mesmo molde — a biblioteca e o que o PRÓXIMO gesto faz.
  if (activeTool === 'texturas') groups.add('texturas')
  // Neblina: idem — a chave do mapa inteiro e o que o PRÓXIMO gesto do pincel faz.
  if (activeTool === 'neblina') groups.add('neblina')
  // Carimbos: idem — a biblioteca de objetos e o que o PRÓXIMO gesto faz.
  if (activeTool === 'carimbos') groups.add('carimbos')
  // Água: idem — o próximo traço ou a água escolhida.
  if (activeTool === 'agua') groups.add('agua')
  if (activeTool === 'trilhos') groups.add('trilhos')
  if (activeTool === 'bairro') groups.add('bairro')
  if (activeTool === 'construtor') groups.add('construtor')
  if (activeTool === 'caverna') groups.add('caverna')
  if (activeTool === 'poca') groups.add('poca')
  if (activeTool === 'gas') groups.add('gas')
  if (activeTool === 'zona') groups.add('zona')
  if (activeTool === 'conjunto') groups.add('conjunto')

  // Pino e zona oculta abertos contam: o painel é o cartão deles, e o mapa
  // inteiro embaixo seria o mesmo vazamento da Sala.
  const hasAnySelection =
    wall || prop || token || textLabel || region || light || stair || drawingKind !== null || floorPiece ||
    concealZone || pin
  // Momento de mapa = Selecionar com NADA selecionado. Com um item
  // selecionado o painel é DO ITEM (pedido 03/10/2026: "com a Sala
  // selecionada aparece categorias que não são da Sala, como o chão do
  // mapa"): Chão do mapa, Camadas e Território saem.
  const isMapWideMoment = activeTool === 'select' && !hasAnySelection

  // Estilo do chão é configuração do MAPA (como Grade): aparece no momento
  // de mapa e também com a ferramenta Chão ativa, que é quem mais precisa dele.
  if (isMapWideMoment || activeTool === 'floor') groups.add('floorStyle')

  if (isMapWideMoment) groups.add('layers')

  // Sempre — ver docstring da função ("Adicionar token" independe de seleção).
  groups.add('selection')

  return groups
}
