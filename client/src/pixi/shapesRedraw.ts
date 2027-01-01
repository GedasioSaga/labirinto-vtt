import type { MapData } from '../types/map'
import type { DrawingTool, SelectionKind } from '../types/tools'
import { selectionSingle, type SelectionSet } from '../lib/selectionModel'
import { pinNameScale, pinSizeFloor, pinSizeFloorFor, pinSizeScale } from '../lib/pins'
import { desafiosDo, tamanhoDoSelo } from '../lib/desafios'
import { abrivelParaJogador } from '../lib/conteudoDoObjeto'
import { ehCofreAberto } from './cofresAbertos'
import { resolveHighlightedRegionId } from './drawRegions'
import { contextoDeCamadas } from '../lib/camadas/consulta'
import { hazardsOf } from '../lib/hazards'
import { conveyorsOf } from '../lib/conveyors'
import { tokenWatchOf } from '../lib/npcWatch'
import { chaoQueLimita } from '../lib/offFloor'
import { luzesDosItensLembradas } from '../lib/luzDoItem'
import { tokenPatrolOf } from '../lib/npcPatrol'
import { rondaDaVidaDe, type PontoDaRotaAberto } from './drawNpcPatrol'
import { chaoDoMapaComCalor } from '../regras/calor/derrete'
import { pecasDaRocha } from '../regras/caverna/paredes'
import { pecasDoRelevo } from '../regras/relevo/dePe'
import { relevoLigado } from '../lib/relevo'
import { nomesDosLugaresLigados } from '../lib/nomesDosLugares'
import { nuvensLigadas } from '../lib/nuvens'
import { alcasAparecem } from './drawEditHandles'
import { assinaturaDasSalasNoTerreno } from './entradasDaPintura'

/**
 * Camadas vetoriais do mapa no editor, NA ORDEM de pintura do PixiCanvas.
 * `gridMask` vem depois de `floor` porque lê os polígonos que o chão acabou
 * de montar (`floorRenderer.polygons()`).
 */
export const SHAPES_LAYERS = [
  'floor',
  'gridMask',
  'floorSelection',
  'mapLines',
  'mapFrame',
  'regions',
  'perigos',
  'drawings',
  'texturas',
  'relevo',
  'carimbos',
  'hazards',
  'areaTriggers',
  'faccoes',
  'conveyors',
  'terrenoDificil',
  'roomNames',
  'nomesDosLugares',
  'walls',
  'stairs',
  'nuvens',
  'lights',
  'watchCones',
  'patrolRoutes',
  'concealZones',
  'pins',
  'textLabels',
  'handles',
  'areaOutline',
] as const

export type ShapesLayer = (typeof SHAPES_LAYERS)[number]

/**
 * Os tipos que, sozinhos na seleção, só têm o contorno do grupo como destaque
 * (sem alça própria) e andam pelo arrasto da seleção (`moveSelectionLive`).
 */
export const TIPOS_SO_COM_CONTORNO: ReadonlySet<SelectionKind> = new Set<SelectionKind>(['carimbo', 'pin', 'zone', 'agua', 'barranco', 'abismo', 'trilho', 'poca', 'plataforma', 'gente'])

/**
 * O contorno do grupo (`areaOutline`) aparece: com 2+ itens, ou com um sozinho
 * que não tem outro destaque (`TIPOS_SO_COM_CONTORNO`). O mesmo teste decide o
 * que pintar e quando o portão abre: com só o de 2+ no portão, o abismo ou o
 * carimbo escolhido sozinho nunca acordava a camada (16/11/2026).
 */
export function contornoDoGrupoAparece(selection: SelectionSet): boolean {
  if (selection.length > 1) return true
  const sozinho = selectionSingle(selection)
  return sozinho !== null && TIPOS_SO_COM_CONTORNO.has(sozinho.kind)
}

/** Camadas que criam ou mexem em `Text`: pintar uma delas pede sincronizar a resolução dos textos. */
const TEXT_LAYERS: ReadonlySet<ShapesLayer> = new Set<ShapesLayer>(['mapFrame', 'roomNames', 'nomesDosLugares', 'concealZones', 'pins', 'textLabels'])

export function paintedTextLayer(painted: readonly ShapesLayer[]): boolean {
  return painted.some((layer) => TEXT_LAYERS.has(layer))
}

/** Tudo de que as camadas vetoriais dependem, lido da store e da câmera no momento do redesenho. */
export interface ShapesSnapshot {
  map: MapData
  selection: SelectionSet
  activeTool: DrawingTool
  selectedConcealZoneId: string | null
  selectedPinId: string | null
  /** O papel no chão escolhido no editor (`documentosDoMestreStore`). Ausente === nenhum. */
  papelSelecionado?: string | null
  /** O selo do desafio aberto na página Jogos, o que ganha os chips de canto (`seloNoMapaGesture.ts`). Ausente === nenhum. */
  seloEscolhido?: string | null
  /**
   * DOCUMENTOS: o que o papel no chão lê FORA do mapa — a lista da biblioteca
   * (o tipo de papel de cada documento) e o documento aberto na página (o anel).
   * Sem isto, mudar o papel na ficha não repintava o mapa. Ausente === nada.
   */
  documentosDoPapel?: readonly unknown[]
  /**
   * MINIATURA NO PINO (09/12/2026): se a imagem aparece na cabeça (some no
   * "Ver como jogador" e na imagem exportada) e quantas miniaturas já
   * carregaram. A textura chega depois do desenho: sem isto, o repinte que ela
   * pede parava no portão. Ausente === nada.
   */
  miniaturasDosPinos?: readonly unknown[]
  /**
   * Referências da aventura que decidem se um pino de viagem está ligado (o
   * par mora em OUTRA cena): `[cache, adventure, activeSceneId]`.
   */
  travel: readonly unknown[]
  cameraScale: number
  rendererResolution: number
  /** Sala sendo girada pela alça: a alça de girar aparece acesa. */
  rotatingRoom: boolean
  /**
   * MAPA DE CONTINENTE: a posse da sala (`stores/donosDasFichasStore.ts`, que
   * só troca a referência quando a posse muda). Ficha que vira pino perde a
   * alça de canto, então as alças repintam com ela. Ausente === sem sala.
   */
  posseDasFichas?: unknown
  /** Filtro "Quem manda aqui" ligado (`stores/territorioStore.ts`). Ausente === desligado. */
  filtroFaccoes?: boolean
  /** O ponto da patrulha com a macro aberta no painel (`stores/patrulhaAndandoStore.ts`). Ausente === nenhum. */
  pontoDaPatrulhaAberto?: PontoDaRotaAberto | null
  /**
   * CAMADAS: que camadas desenham em que nó da pilha, POR FAIXA
   * (`pilhaDeCamadas.ts`, `assinaturaDa`). Muda quando um par (faixa, camada)
   * daquela faixa ganha ou perde nó, nunca na troca de ordem pura nem na de
   * opacidade: mover camada não repinta, e separar os móveis não repinta as
   * luzes. Ausente === pilha de hoje.
   */
  camadas?: (faixa: string) => string
  /**
   * ESTILO DO MAPA (`versaoDoEstilo()`, `lib/estiloDoMapa.ts`): os renderers o
   * leem na hora de pintar, não do mapa, então nenhuma dependência abaixo o vê.
   * Trocar abre o portão de TODAS as camadas uma vez. Ausente === sempre o mesmo.
   */
  estilo?: string
}

/**
 * Portão de redesenho: devolve `true` na primeira chamada e sempre que alguma
 * dependência mudar de referência (`Object.is`) ou a lista mudar de tamanho;
 * `false` quando tudo é igual à chamada anterior. A store é imutável, então
 * "mesma referência" = "mesmo conteúdo" — é o que permite pular a camada.
 */
export function createChangeGate(): (deps: readonly unknown[]) => boolean {
  let last: readonly unknown[] | null = null
  return (deps) => {
    const prev = last
    last = deps
    return prev === null || prev.length !== deps.length || deps.some((dep, i) => !Object.is(dep, prev[i]))
  }
}

/**
 * Do que cada camada depende. Só entra a escala da câmera onde ela muda a
 * pintura: traço fino em px de tela (paredes, portas, escadas), marcador da
 * luz, alças e o contorno de seleção — este último só existe com algo
 * selecionado, então sala e desenho só dependem da escala quando há um deles
 * selecionado. Nomes de sala e fichas seguem o zoom por `setCameraScale`, sem
 * repintar.
 */
export function shapesLayerDeps(layer: ShapesLayer, snapshot: ShapesSnapshot): readonly unknown[] {
  const { map, selection, cameraScale, rendererResolution } = snapshot
  const hidden = map.hiddenLayers
  const single = selectionSingle(selection)
  const selectedId = (kind: string): string | null => (single !== null && single.kind === kind ? single.id : null)
  const rasterMode = map.floorStyle.renderMode === 'raster'
  // O olho do mestre de Chão (fatia 6): no mapa antigo segue Salas; no v2 é dele.
  const camadas = contextoDeCamadas(map)
  const floorHidden = !camadas.mestreVe('chao')
  // Só as camadas que dividem os itens pelos nós da pilha (paredes, portas, escadas, linhas, desenhos, luzes), cada uma pelas faixas dela.
  const nos = (faixa: string): string => snapshot.camadas?.(faixa) ?? ''

  switch (layer) {
    case 'floor':
      // O tamanho entra nos dois modos: o chão é recortado na borda do mapa (`mapFloorClip`).
      return rasterMode
        ? ['raster', map.floor, map.lines, map.markers, map.floorStyle, hidden, map.width, map.height, map.grid]
        : // O gerador que mudou de lugar ou apagou muda a mancha de calor: a lista só é outra quando a mancha é outra.
          ['vetor', floorHidden, floorHidden ? null : chaoDoMapaComCalor(map, map.floor), map.floorStyle, map.bordas, map.width, map.height, map.grid, assinaturaDasSalasNoTerreno(map)]
    case 'gridMask':
      // Lê os polígonos do chão, que o `floorStyle` também molda (amostragem). Da opacidade de Salas e de Chão, só
      // se é 0%: entre 1% e 100% a silhueta é a mesma, e arrastar o slider não a refaz.
      return [rasterMode, hidden, map.regions, map.walls, rasterMode || floorHidden ? null : map.floor, map.floorStyle, camadas.aparece('salas'), camadas.aparece('chao'), map.width, map.height, map.grid]
    case 'floorSelection': {
      const floorId = selectedId('floor')
      const piece = floorId !== null && !floorHidden ? (map.floor.find((p) => p.id === floorId) ?? null) : null
      return [piece, map.floorStyle.sampleStep]
    }
    case 'mapLines':
      // `hidden` inteiro: a pintura filtra cada linha e marcador pela camada DELE (`mestreVe`), não só Paredes e Portas.
      return [rasterMode, hidden, map.lines, map.markers, nos('mapLinesGraphics')]
    case 'mapFrame':
      return [map.frame]
    case 'regions': {
      const highlighted = resolveHighlightedRegionId(map.walls, single)
      // Os telhados saem com esta camada, e os prédios com eles: a fachada tem as portas da parede (só com prédio na cena).
      const paredesDosPredios = map.regions.some((r) => r.room?.predio !== undefined) ? map.walls : null
      return [map.regions, hidden, highlighted, highlighted === null ? null : cameraScale, map.predios, map.epoca, paredesDosPredios]
    }
    case 'perigos':
      // Desenha por cima do polígono da sala: mover a sala move o fogo junto.
      // Sem perigo no mapa, arrastar sala não acorda esta camada.
      return map.perigos === undefined ? ['sem perigo'] : [map.perigos, map.regions, hidden]
    case 'drawings': {
      const drawingId = selectedId('drawing')
      return [map.drawings, hidden, drawingId, drawingId === null ? null : cameraScale, nos('drawingsGraphics'), nos('secretDrawingsGraphics'), nos('pathsGraphics'), nos('secretPathsGraphics')]
    }
    case 'texturas':
      // TEXTURAS (`lib/texturas.ts`): os passos e as importadas; com balde, também
      // a forma que ele enche (regiões e desenhos). Sem textura no mapa, mexer
      // em sala não acorda a camada; quem espera a mão parar é o renderer.
      return map.texturas === undefined
        ? ['sem texturas']
        : [
            'texturas',
            map.id,
            map.texturas,
            map.texturasImportadas,
            // A sala por cima da textura (passo `sala`) também segue a forma da sala.
            map.texturas.some((p) => p.tipo === 'balde' || p.tipo === 'sala' || p.tipo === 'esvaziar') ? [map.regions, map.drawings, hidden] : null,
            // MANCHAS DO CHÃO (Meio-Termo): trocar a chave repinta o chão na hora.
            map.manchasDoChao === true,
            // BORDAS (22/12/2026, itens 6 e 7): a emenda de um chão no outro é pintada com a textura.
            map.bordas,
            map.width,
            map.height,
            map.grid,
          ]
    case 'relevo':
      // RELEVO (`lib/relevo.ts`): sai da terra e dos desenhos que a pintam. Desligado,
      // arrastar sala não acorda a camada; ligado, quem espera a mão parar (e
      // ignora o rabisco que não pinta o chão) é o próprio renderer (`drawRelevo.ts`).
      // As texturas só escolhem a linha de cima da borda do penhasco Desenhado: o renderer repinta a malha, não a textura.
      return relevoLigado(map) ? ['relevo', map.id, map.regions, map.drawings, map.penhascos, map.texturas, hidden, map.width, map.height, map.grid] : ['sem relevo']
    case 'carimbos':
      // CARIMBOS (`lib/carimbos.ts`): os objetos e os importados. Sem objeto no
      // mapa, mexer em sala não acorda a camada.
      return map.carimbos === undefined
        ? ['sem carimbos']
        : ['carimbos', map.id, map.carimbos, map.carimbosImportados, map.width, map.height, map.grid, map.coberturas]
    case 'hazards':
      // ZONA DE PERIGO: a cor pinta a sala tomada. Sem perigo no mapa, nada a repintar.
      return hazardsOf(map).length === 0 ? ['sem perigo'] : [map.hazards, map.regions, hidden]
    case 'areaTriggers':
      // GATILHO DE ÁREA: pinta a região marcada. Sem gatilho no mapa, nada a repintar.
      return (map.gatilhos ?? []).length === 0 ? ['sem gatilho'] : [map.gatilhos, map.regions, hidden]
    case 'faccoes':
      // FILTRO "QUEM MANDA AQUI": desligado, arrastar sala não repinta a camada.
      return snapshot.filtroFaccoes === true ? ['filtro', map.regions, hidden] : ['sem filtro']
    case 'conveyors':
      // ESTEIRA e CABINE: setas na sala, linha de pino a pino e anel no pino
      // de viagem. Traço de 1 px de tela, então o zoom também repinta.
      return conveyorsOf(map).length === 0 && !map.pins.some((p) => p.cabineContinua !== undefined)
        ? ['sem esteira']
        : [map.conveyors, map.regions, map.pins, hidden, map.grid, cameraScale, rendererResolution]
    case 'terrenoDificil':
      // TERRENO DIFÍCIL: triângulos na área com custo, com traço de 1 px de tela. Sem área assim, nada a repintar.
      return map.regions.some((r) => r.custoDeAndar !== undefined) ? [map.regions, hidden, map.grid, cameraScale, rendererResolution] : ['sem terreno difícil']
    case 'roomNames':
      // Com "Nomes dos lugares" ligada, o nome com pílula sai da plaquinha (`regioesSemPilula`).
      return [map.regions, hidden, map.grid, nomesDosLugaresLigados(map)]
    case 'nomesDosLugares':
      // NOMES DOS LUGARES (`lib/nomesDosLugares.ts`): a cor da pílula é a do chão
      // no lugar, que os desenhos com fundo pintam. O zoom não repinta: a
      // pílula segue a câmera por `setCameraScale`. Desligada, nada acorda.
      return nomesDosLugaresLigados(map) ? ['pílulas', map.id, map.regions, map.drawings, hidden] : ['sem pílulas']
    case 'nuvens':
      // NUVENS (`lib/nuvens.ts`): saem só do tamanho do mapa, do chão pintado (o
      // céu é o retângulo dele) e do relógio. O zoom e a sala arrastada não
      // acordam a camada; quem anda a cada quadro é o relógio do renderer
      // (`drawNuvens.ts`), mexendo só em posição e opacidade.
      return nuvensLigadas(map) ? ['nuvens', map.id, map.width, map.height, map.grid, map.floor, map.background] : ['sem nuvens']
    case 'walls':
      // O grid entra pelo Desenhado: a espessura da parede lá é do mundo (12, 20, 32 px a 64 por casa).
      return [map.walls, hidden, selectedId('wall'), selectedId('region'), cameraScale, rendererResolution, map.grid, nos('wallsGraphics'), nos('doorsGraphics')]
    case 'stairs':
      return [map.stairs, hidden, selectedId('stair'), cameraScale, rendererResolution, nos('stairsGraphics'), nos('secretStairsGraphics')]
    case 'lights':
      // Paredes, chão e a rocha da caverna barram a luz (`visionSegments`): mudou um deles, o recorte muda.
      // O chão que LIMITA (`chaoQueLimita`): trocar o "Fora do Chão" da cena também refaz.
      // ITEM QUE ILUMINA: a lista lembrada (`luzesDosItensLembradas`) muda só quando o claro de um item muda.
      return [map.lights, luzesDosItensLembradas(map), hidden, selectedId('light'), cameraScale, map.walls, chaoQueLimita(map), nos('lightsContainer'), ...pecasDaRocha(map), ...pecasDoRelevo(map)]
    case 'watchCones':
      // OLHOS DO GUARDA: o cone segue o guarda (fichas) e é cortado por paredes, chão e rocha.
      return map.tokens.some((t) => tokenWatchOf(t) !== null) ? [map.tokens, map.walls, chaoQueLimita(map), hidden, map.grid, ...pecasDaRocha(map), ...pecasDoRelevo(map)] : ['sem guarda']
    case 'patrolRoutes':
      // ROTA DE PATRULHA: a rota mora na ficha (marcar ponto, avançar), e a camada Fichas esconde junto.
      // O ponto aberto no painel ganha o anel de destaque. A ronda do dia da ficha com vida (R2.4) entra junto.
      return map.tokens.some((t) => tokenPatrolOf(t) !== null || rondaDaVidaDe(t) !== null) ? [map.tokens, hidden, map.grid, snapshot.pontoDaPatrulhaAberto ?? null] : ['sem patrulha']
    case 'concealZones':
      return [map.concealZones, map.grid, snapshot.selectedConcealZoneId]
    case 'pins':
      // `map.marcas`: o bilhete que um jogador deixou é desenhado junto dos pinos.
      // O zoom só entra pelo fator de tamanho mínimo: 1 de perto (o zoom não
      // repinta), maior que 1 de longe (o pino cresce para não sumir). O piso do
      // pino reduzido (fatia 14) só entra quando há pino reduzido no mapa.
      // DESAFIOS: o selo também é desenhado aqui; o posto num objeto anda com ele (`map.props`).
      // DOCUMENTOS: o papel no chão também (o posto num objeto anda com ele, e o tamanho segue a grade).
      // BAÚ, CAIXA E BARRIL: o selo do objeto com o minigame ligado e fechado anda com o objeto.
      // A vista 3/4 sobe a peça, e o selo dela junto; no estilo Simples ela se desenha de cima.
      return [
        map.pins,
        // PINOS NOVOS: o fio da trilha e as chaves das camadas de pinos.
        map.trilhasDePinos,
        map.pinosDoMapa,
        map.marcas,
        map.desafios,
        map.vistaDosMoveis,
        map.estiloVisual,
        map.desafios?.some((desafio) => desafio.lugar.tipo === 'objeto' || desafio.outrosLugares?.some(({ lugar }) => lugar.tipo === 'objeto') === true) === true ||
        map.documentos?.some((documento) => documento.lugar.tipo === 'objeto') === true ||
        map.props.some((prop) => abrivelParaJogador(prop) === 'fechado' || ehCofreAberto(prop))
          ? map.props
          : null,
        map.documentos,
        map.documentos === undefined ? null : map.grid,
        ...(map.documentos === undefined ? [] : (snapshot.documentosDoPapel ?? [])),
        ...(snapshot.miniaturasDosPinos ?? []),
        hidden,
        snapshot.selectedPinId,
        pinSizeScale(cameraScale),
        // O piso de tela do nome do pino (26/11/2026), em degraus: repinta só ao passar de um.
        pinNameScale(cameraScale),
        // O selo reduzido (`Desafio.tamanho` < 1) também tem piso, como o pino reduzido.
        pinSizeFloorFor(map.pins, cameraScale) > 0 || desafiosDo(map).some((desafio) => tamanhoDoSelo(desafio) < 1) ? pinSizeFloor(cameraScale) : 0,
        ...snapshot.travel,
      ]
    case 'textLabels':
      return [map.drawings, hidden, selectedId('drawing')]
    case 'handles':
      // Alças só existem com UM item selecionado, na ferramenta que as mostra
      // (`alcasAparecem`: Selecionar, ou Objeto com objeto); o item pode estar
      // em qualquer lista do mapa, então elas seguem o mapa. A ferramenta entra
      // na chave: trocar Selecionar por Objeto com o mesmo objeto repinta.
      if (single !== null && alcasAparecem(snapshot.activeTool, single.kind)) {
        return ['alças', snapshot.activeTool, single.kind, single.id, map, cameraScale, rendererResolution, snapshot.rotatingRoom, snapshot.posseDasFichas]
      }
      // PAPEL NO CHÃO escolhido (20/11/2026): o contorno e os chips de canto
      // dele, fora de `selection`. Seguem o papel (o lugar, o objeto onde ele
      // está e a grade) e o zoom, como toda alça.
      if (snapshot.papelSelecionado !== undefined && snapshot.papelSelecionado !== null) {
        return ['papel', snapshot.papelSelecionado, snapshot.activeTool, map.documentos, map.props, map.grid, cameraScale]
      }
      // SELO DO DESAFIO aberto na página Jogos (21/11/2026): o contorno e os chips
      // de canto dele. Seguem o desafio (lugar, tamanho, o objeto onde ele está) e o zoom.
      return snapshot.seloEscolhido !== undefined && snapshot.seloEscolhido !== null
        ? ['selo', snapshot.seloEscolhido, snapshot.activeTool, map.desafios, map.props, map.vistaDosMoveis, cameraScale]
        : ['sem alças']
    case 'areaOutline':
      // O item sozinho só com contorno (o abismo, o carimbo, a água...) também: escolher, arrastar e soltar repintam.
      return contornoDoGrupoAparece(selection) ? ['grupo', selection, map] : ['sem grupo']
  }
}

/**
 * Redesenho PARCIAL das camadas vetoriais: cada camada só repinta quando uma
 * das entradas DELA muda. Antes, arrastar uma sala repintava o mapa inteiro a
 * cada pointermove, selecionar e desfazer também, e cada passo de zoom refazia
 * paredes, salas, escadas e luzes (medido na torre).
 *
 * `only` pede um subconjunto (quem só mexeu nas alças, por exemplo) — pelo
 * MESMO portão, então uma pintura avulsa nunca deixa o redesenho inteiro com
 * uma memória velha. Devolve as camadas pintadas, na ordem.
 */
export function createShapesRedrawer(
  paint: Readonly<Record<ShapesLayer, () => void>>,
): (snapshot: ShapesSnapshot, only?: readonly ShapesLayer[]) => ShapesLayer[] {
  const gates = new Map<ShapesLayer, (deps: readonly unknown[]) => boolean>(SHAPES_LAYERS.map((layer) => [layer, createChangeGate()]))
  // Por camada, e não um só: o redesenho parcial (`only`) não pode gastar a troca das camadas que ele não pinta.
  const estiloPintado = new Map<ShapesLayer, string>()

  return (snapshot, only) => {
    const painted: ShapesLayer[] = []
    const estilo = snapshot.estilo ?? ''
    for (const layer of only ?? SHAPES_LAYERS) {
      const gate = gates.get(layer)
      if (gate === undefined) continue
      // O portão sempre olha (guarda as dependências desta vez), mesmo quando o estilo já obriga a pintar.
      const mudou = gate(shapesLayerDeps(layer, snapshot))
      const estiloMudou = estiloPintado.has(layer) && estiloPintado.get(layer) !== estilo
      estiloPintado.set(layer, estilo)
      if (!mudou && !estiloMudou) continue
      paint[layer]()
      painted.push(layer)
    }
    return painted
  }
}
