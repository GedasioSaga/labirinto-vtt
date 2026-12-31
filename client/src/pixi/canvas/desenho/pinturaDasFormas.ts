import { useDocumentosDoMestreStore } from '../../../components/documentos/documentosDoMestreStore'
import { papeisDoMestre } from '../../../documentos/noMapa'
import { papeisDaBiblioteca } from '../../../documentos/recorte'
import { contextoDeCamadas } from '../../../lib/camadas/consulta'
import { abrivelNoMapa, trancadosPeloPuzzle } from '../../../regras/puzzleNaTampa'
import { rochasDoMapa, type RochaDePe } from '../../../regras/caverna/paredes'
import { relevosDoMapa, type RelevoDePe } from '../../../regras/relevo/dePe'
import { casasDoMapa, type CidadeDePe } from '../../../regras/cidade/paredes'
import { semOsPortoesDePe } from '../../../regras/cidade/portoes'
import { chaoDoMapaComCalor } from '../../../regras/calor/derrete'
import { semAsRuasPintadas } from '../../../regras/cidade/ruas'
import { mapaComVaoDasPortas, paredesComVaoDasPortas } from '../../../regras/vaoDaPorta'
import { ehCofreAberto } from '../../cofresAbertos'
import { pinosDosDesafios } from '../../../lib/desafios'
import { desenhoFicaSobAsSalas } from '../../../lib/desenhoSobAsSalas'
import { mapFloorClip } from '../../../lib/floorContour'
import { visibleDrawings, visibleLights, visiblePins, visibleProps, visibleRegions, visibleStairs, visibleWalls } from '../../../lib/layers'
import { ehLuzDeItem, luzesDosItensLembradas } from '../../../lib/luzDoItem'
import { chaoQueLimita } from '../../../lib/offFloor'
import { pinNameScale, pinSizeFloor, pinSizeFloorFor, pinSizeScale } from '../../../lib/pins'
import { roomHasRoof } from '../../../lib/roomOps'
import { casasAbertas } from '../../../regras/cidade/abertas'
import { propRotateHandle } from '../../../lib/roomRotation'
import { selectionSingle } from '../../../lib/selectionModel'
import { pecasLisas } from '../../../lib/terrenoDoChao'
import { type Segment, visionSegments } from '../../../lib/visibility'
import { tocarSomDePorta } from '../../../portas/somDePorta'
import { periodoDaSessao, unlinkedTravelPinIds, useAdventureStore } from '../../../stores/adventureStore'
import { useDesafiosStore } from '../../../stores/desafiosStore'
import { useDocumentosStore } from '../../../stores/documentosStore'
import { useLivroDoMestreStore } from '../../../stores/livroDoMestreStore'
import { useMapStore } from '../../../stores/mapStore'
import { useTelhadosNoEditor } from '../../../stores/telhadosNoEditor'
import { useTintaNoEditor } from '../../../stores/tintaNoEditor'
import type { Drawing, Light, MapData, Pin, Region, Stair, Wall } from '../../../types/map'
import { createAnimadorDePortas } from '../../animadorDePortas'
import type { criarCaminhosDesenhados } from '../../caminhoDesenhado'
import { createCarimboAlcaGesture } from '../../carimboAlcaGesture'
import { createCercaCurvaGesture } from '../../cercaCurvaGesture'
import type { criarDesenhoSobPedido } from '../../desenhoSobPedido'
import { createDoorEndGesture } from '../../doorEndGesture'
import { createParedeCurvaGesture } from '../../paredeCurvaGesture'
import { drawDocumentos, drawPapelSelecionado } from '../../drawDocumentos'
import { drawDrawings } from '../../drawDrawings'
import { drawEditHandles, drawRotateHandle } from '../../drawEditHandles'
import type { createFloorRenderer } from '../../drawFloor'
import type { createLightsRenderer } from '../../drawLights'
import { drawMapLines, drawMapMarkers } from '../../drawMapLines'
import { drawWallCurveDraft } from '../../drawDraft'
import { drawMarcas } from '../../drawMarcas'
import { type createPinsRenderer, drawSeloSelecionado, seloParaGirar } from '../../drawPins'
import { type createRegionsRenderer, resolveHighlightedRegionId } from '../../drawRegions'
import { drawStairs } from '../../drawStairs'
import { createPapelNoMapaGesture } from '../../papelNoMapaGesture'
import { criarPintorDeParedes, type PintorDeParedes } from '../../paredesDesenhadas'
import type { PrediosDoEditor } from '../../predios/prediosNoEditor'
import { alfaDoTelhadoNoEditor, type criarPilha, criarPorNo, distribuir, noDoItem } from '../../pilhaDeCamadas'
import { type ContextoDoPiso, type criarCamadaDePiso, formasDoPisoDoChao } from '../../pisoDesenhado'
import { createRoomRotateGesture } from '../../roomRotateGesture'
import { createSeloNoMapaGesture } from '../../seloNoMapaGesture'
import { type criarSelosDosObjetos, selosAcimaDosObjetos } from '../../selosDosObjetos'
import { createStairHandleGesture } from '../../stairHandleGesture'
import type { createTelhadosRenderer } from '../../telhadosRenderer'
import { entradaDaPinturaDeCima } from '../../entradasDaPintura'
import type { PinturaDeCima } from '../../pinturaDeCima'
import type { criarTerrenoDoChao } from '../../terrenoDoChao'
import type { Camera } from '../../world'
import { EMPTY_FLOOR, prefersReducedMotion } from '../apoioDoCanvas'
import { TRAVEL_CLICK_SLOP_PX } from '../ponteiro/folgas'
import { luzesDaHora } from './luzesDaHora'
import { type Application, Container, Graphics, type ContainerChild } from 'pixi.js'
import type { MapStoreState } from '../../../stores/mapa/estado'
import { temEstilo, vistaDaJogadora, vistaDoMestre } from '../../../regras/pinos/vista'
import type { CamadaDePinos } from '../../pinos/camadaDePinos'

/**
 * A PINTURA DAS FORMAS do editor (`PixiCanvas.tsx`, Fase 3 da arrumação):
 * paredes e portas (com o animador das portas), luzes, regiões, telhados,
 * desenhos e caminhos, escadas, alças do item escolhido (e os gestos delas),
 * pinos, selos, papéis, chão e linhas do mapa, cada uma pela pilha de camadas.
 * Saiu do `useEffect` gigante sem mudar o comportamento: `criarPinturaDasFormas`
 * roda no mesmo lugar e devolve as funções de antes.
 */

/** O que o grupo usa do `useEffect` do canvas. Campo sem `readonly` = o grupo escreve nele. */
export interface ContextoDaPinturaDasFormas {
  readonly desenho: ReturnType<typeof criarDesenhoSobPedido>
  readonly doorsGraphics: Graphics
  readonly aoDescartarNo: ((no: Container) => void)[]
  readonly wallsGraphics: Container
  readonly caminhos: ReturnType<typeof criarCaminhosDesenhados>
  readonly sceneState: () => MapStoreState
  readonly app: Application
  readonly pilha: ReturnType<typeof criarPilha<Container>>
  readonly camera: Camera
  readonly luzesSemHalo: boolean
  readonly luzesPorNo: ReturnType<typeof criarPorNo<Container, ReturnType<typeof createLightsRenderer>>>
  readonly el: HTMLDivElement
  readonly regionsRenderer: ReturnType<typeof createRegionsRenderer>
  readonly regionLayers: { fills: Container<ContainerChild>; strokes: Container<ContainerChild>; }
  readonly exportScene: { map: MapData; viewport: { left: number; top: number; right: number; bottom: number }; paraJogadores: boolean } | null
  readonly telhadosContainer: Container
  readonly telhadosRenderer: ReturnType<typeof createTelhadosRenderer>
  readonly prediosNoEditor: PrediosDoEditor
  readonly contextoDoPiso: () => ContextoDoPiso | null
  readonly handlesGraphics: Graphics
  readonly draftGraphics: Graphics
  readonly pinosDaCena: (map: MapData) => ReadonlyMap<string, string>
  readonly pinosPorNo: ReturnType<typeof criarPorNo<Container, ReturnType<typeof createPinsRenderer>>>
  readonly pinosNovos: CamadaDePinos
  readonly marksGraphics: Graphics
  readonly pinsContainer: Container
  readonly documentosGraphics: Graphics
  readonly selosDosObjetosDoMestre: ReturnType<typeof criarSelosDosObjetos>
  readonly floorGraphics: Graphics
  readonly redrawMapRaster: (map: MapData) => void
  readonly pisoDoChao: ReturnType<typeof criarCamadaDePiso>
  readonly terreno: ReturnType<typeof criarTerrenoDoChao>
  readonly pinturaDeCima: PinturaDeCima
  readonly clearMapRaster: () => void
  readonly floorRenderer: ReturnType<typeof createFloorRenderer>
  readonly floorSelectionGraphics: Graphics
}

export function criarPinturaDasFormas(ctx: ContextoDaPinturaDasFormas) {
  /**
   * Paredes e portas têm espessura fixa em px de TELA (drawWalls.ts,
   * drawDoors.ts): recebem escala e resolução e redesenham quando qualquer
   * uma muda. Camada `walls` de `redrawShapes`: no zoom é das poucas que
   * repinta (ver `shapesLayerDeps` em shapesRedraw.ts).
   *
   * PORTA ANIMADA: as portas passam pelo animador, que toca a animação
   * escolhida quando `open` muda e repinta sozinho no relógio do Pixi
   * enquanto alguma anda (`animadorDePortas.ts`).
   */
  const movimentoDasPortas = { ticker: ctx.desenho.relogio, reducedMotion: prefersReducedMotion, som: tocarSomDePorta }
  const animadorDePortas = createAnimadorDePortas(movimentoDasPortas, { comParedeDesenhada: true })
  // CAMADAS: o animador guarda o último Graphics que pintou; nó criado tem o dele.
  const animadoresDePortas = criarPorNo<Container, ReturnType<typeof createAnimadorDePortas>>(
    ctx.doorsGraphics,
    animadorDePortas,
    () => createAnimadorDePortas(movimentoDasPortas, { comParedeDesenhada: true }),
    (animador) => animador.cancelar(),
  )
  ctx.aoDescartarNo.push((no) => animadoresDePortas.soltar(no))
  const paredesPorNo = criarPorNo<Container, PintorDeParedes>(ctx.wallsGraphics, criarPintorDeParedes(), criarPintorDeParedes, (pintor) => pintor.destroy())
  ctx.aoDescartarNo.push((no) => paredesPorNo.soltar(no))
  ctx.aoDescartarNo.push((no) => ctx.caminhos.soltar(no))
  const paintWallsAndDoors = () => {
    const { map, selection } = ctx.sceneState()
    const single = selectionSingle(selection)
    const camadas = contextoDeCamadas(map)
    const deParede = (w: Wall) => camadas.camadaDe('parede', w)
    const selectedWallId = single?.kind === 'wall' ? single.id : null
    // A parede da sala vizinha não corta a porta ao meio. A escolhida aparece inteira: é ela que o mestre está mexendo.
    const comVao = paredesComVaoDasPortas(map.walls, selectedWallId === null ? undefined : { portaAbre: () => true, paredeCede: (w) => w.id !== selectedWallId })
    // O portão da muralha é desenhado por cima da passarela dela, na faixa da cidade.
    const walls = semOsPortoesDePe(visibleWalls(comVao, map), map)
    const res = ctx.app.renderer.resolution
    // Cada nó da faixa com as paredes da camada dele; mapa de hoje = um nó, a mesma lista.
    for (const { no, itens } of distribuir(walls, ctx.pilha.nosDaFaixa('wallsGraphics'), deParede)) {
      // Sala selecionada: o contorno segue as paredes (sob elas o da Região some).
      paredesPorNo.de(no).desenhar(no, { walls: itens, selectedWallId, cameraScale: ctx.camera.scale, rendererResolution: res, highlightedRegionId: single?.kind === 'region' ? single.id : null, marcarPassagem: true, grid: map.grid })
    }
    for (const { no, itens } of distribuir(walls, ctx.pilha.nosDaFaixa('doorsGraphics'), deParede)) {
      if (no instanceof Graphics) animadoresDePortas.de(no).desenhar(no, itens, selectedWallId, ctx.camera.scale, res)
    }
  }

  /**
   * Obstáculos que barram a luz, memorizados por REFERÊNCIA de `walls` e
   * `floor` (a store é imutável). `visionSegments` devolve um array novo a
   * cada chamada, e `paintLights` roda em todo passo de zoom: sem este
   * memo, o recorte por raycast de cada luz seria refeito a cada quadro do
   * zoom, com o mapa parado. A mesma referência é o que deixa o renderer
   * de luzes pular o halo inteiro e refazer só o marcador.
   */
  const SEM_OBSTACULOS_DE_LUZ: Segment[] = []
  let lightOccluders: { walls: MapData['walls']; floor: MapData['floor']; props: MapData['props']; casas: CidadeDePe | null; rochas: readonly RochaDePe[]; relevos: readonly RelevoDePe[]; segments: Segment[] } | null = null
  const lightOccludersOf = (map: MapData): Segment[] => {
    // O chão que LIMITA (`chaoQueLimita`): trocar o "Fora do Chão" da cena troca a referência e refaz.
    const floor = chaoQueLimita(map)
    // CONSTRUÇÕES (12/11/2026): a construção que tapa a visão segura a luz; mexer num objeto (a chave, o lugar) refaz.
    const casas = casasDoMapa(map)
    const rochas = rochasDoMapa(map)
    const relevos = relevosDoMapa(map)
    if (lightOccluders !== null && lightOccluders.relevos === relevos && lightOccluders.walls === map.walls && lightOccluders.floor === floor && lightOccluders.props === map.props && lightOccluders.casas === casas && lightOccluders.rochas === rochas) {
      return lightOccluders.segments
    }
    const segments = visionSegments(mapaComVaoDasPortas(map))
    lightOccluders = { walls: map.walls, floor, props: map.props, casas, rochas, relevos, segments }
    return segments
  }

  /** Luz com gradiente e marcador de tamanho fixo na tela: no zoom, o renderer refaz só o marcador. */
  const paintLights = () => {
    const { map, selection } = ctx.sceneState()
    const single = selectionSingle(selection)
    const camadas = contextoDeCamadas(map)
    // Mesmos obstáculos da visão: a luz para onde o olho pararia.
    // ITEM QUE ILUMINA (`lib/luzDoItem.ts`): o item no chão e o aceso na mochila, com halo e sem marcador.
    const dosItens = luzesDosItensLembradas(map)
    const aVista = dosItens.length === 0 ? visibleLights(map.lights, map) : [...visibleLights(map.lights, map), ...visibleLights(dosItens, map)]
    // "ACESA EM": a luz fora da hora fica sem halo. Na prévia de um período (painel "Ambiente da cena"), a hora é a dela.
    const { previa } = useTintaNoEditor.getState()
    const luzes = luzesDaHora(aVista, previa === null ? map : { externa: map.externa, periodoFixo: previa }, periodoDaSessao(useAdventureStore.getState()))
    // DESEMPENHO (F8): sem luz, nada recorta a luz; os obstáculos (contorno do chão) não são calculados ao abrir.
    const opcoes = {
      selectedLightId: single?.kind === 'light' ? single.id : null,
      cameraScale: ctx.camera.scale,
      occluders: luzes.length === 0 ? SEM_OBSTACULOS_DE_LUZ : lightOccludersOf(map),
      semHalo: ctx.luzesSemHalo,
      semMarcador: ehLuzDeItem,
      // A bolinha é marca do editor: a imagem dos jogadores leva só o claro.
      showMarkers: ctx.exportScene?.paraJogadores !== true,
    }
    for (const { no, itens } of distribuir(luzes,ctx.pilha.nosDaFaixa('lightsContainer'), (l: Light) => camadas.camadaDe('luz', l))) {
      ctx.luzesPorNo.de(no).draw(no, itens, opcoes)
    }
    // Para o e2e: gradientes vivos (1 textura cada) não podem crescer com trocas de intensidade.
    ctx.el.dataset.lightGradients = String(ctx.luzesPorNo.todos().reduce((soma, renderer) => soma + renderer.liveGradients(), 0))
  }

  /**
   * Regiões e desenhos recebem `camera.scale` para o contorno de seleção
   * manter espessura fixa na tela. O renderer de regiões só repinta a sala
   * que mudou (referência, destaque ou, na selecionada, a espessura).
   */
  const paintRegions = () => {
    const { map, selection } = ctx.sceneState()
    const single = selectionSingle(selection)
    const regioes = visibleRegions(map.regions, map.hiddenLayers)
    ctx.regionsRenderer.draw(ctx.regionLayers, regioes, resolveHighlightedRegionId(map.walls, single), ctx.camera.scale)
    paintTelhados(regioes, map.id)
  }

  /** TELHADOS no editor: o olho do mestre da camada Telhados e o atalho Transparente (`stores/telhadosNoEditor.ts`). */
  const paintTelhados = (regioes: Region[], mapaId: string) => {
    const { transparentes } = useTelhadosNoEditor.getState()
    const camadas = contextoDeCamadas(ctx.sceneState().map)
    // IMAGEM PARA OS JOGADORES (decisão 31 do mestre, 12/11/2026): o telhado sai CHEIO, como na tela de quem está
    // fora — o olho e a opacidade dos jogadores, sem o "Transparente" do editor, tudo no container dos Telhados
    // (a `exportImage` o deixa à mostra). O interior já saiu do mapa da imagem (`lib/mapImageExport.ts`).
    const paraJogadores = ctx.exportScene?.paraJogadores === true
    const ligados = paraJogadores ? camadas.jogadorVe('telhados') : camadas.mestreVe('telhados')
    ctx.telhadosContainer.visible = ligados
    // Opacidade da camada Telhados vezes o atalho "Transparente" (a pilha usa a mesma conta).
    ctx.telhadosContainer.alpha = paraJogadores ? camadas.alfa('telhados') : alfaDoTelhadoNoEditor(camadas.alfa('telhados'), transparentes)
    // CAMADAS (fatia 3b): o telhado de camada escolhida desenha no nó dela, com o olho do mestre dela.
    const daSala = (r: Region) => camadas.camadaDe('telhado', r)
    const noDoTelhado = noDoItem(ctx.pilha.nosDaFaixa('telhadosContainer'), daSala)
    // CIDADE (P31): a casa que o mestre abriu mostra os cômodos a ele; coberta de novo, o telhado é o da cidade.
    const abertas = new Set(paraJogadores ? [] : casasAbertas(ctx.sceneState().map).map((a) => a.sala))
    const salas = regioes.filter(
      (r) => !abertas.has(r.id) && roomHasRoof(r.room) && r.points.length >= 3 && (paraJogadores ? camadas.jogadorVeItem('telhado', r) : camadas.mestreVe(daSala(r))),
    )
    // PRÉDIO POR FORA (27/12/2026): o desenhista dos prédios diz onde cada telhado pousa.
    const camadaDoTelhado = (r: Region) => (noDoTelhado === undefined || paraJogadores ? ctx.telhadosContainer : noDoTelhado(r))
    const telhados = ctx.prediosNoEditor.desenhar(salas, camadaDoTelhado, ctx.telhadosContainer)
    ctx.telhadosRenderer.desenhar(telhados, mapaId, ctx.sceneState().map.grid)
  }

  const paintDrawings = () => {
    const { map, selection } = ctx.sceneState()
    const single = selectionSingle(selection)
    const camadas = contextoDeCamadas(map)
    const drawings = visibleDrawings(map.drawings, map)
    const selectedDrawingId = single?.kind === 'drawing' ? single.id : null
    // Os do botão Desenho por baixo da borda da sala; o Caminho por cima
    // dela (o Texto tem renderer próprio e `drawDrawings` o pula).
    const sobAsSalas = drawings.filter(desenhoFicaSobAsSalas)
    const sobreAsSalas = drawings.filter((d) => !desenhoFicaSobAsSalas(d))
    const pintar = (faixa: string, lista: Drawing[]) => {
      for (const { no, itens } of distribuir(lista, ctx.pilha.nosDaFaixa(faixa), (d: Drawing) => camadas.camadaDe('desenho', d))) {
        if (no instanceof Graphics) drawDrawings(no, itens, selectedDrawingId, ctx.camera.scale)
      }
    }
    // O Caminho: o traço chapado e, no Desenhado, a trilha do pacote por cima (`caminhoDesenhado.ts`).
    const pintarCaminhos = (faixa: string, lista: Drawing[]) => {
      const contexto = ctx.contextoDoPiso()
      for (const { no, itens } of distribuir(lista, ctx.pilha.nosDaFaixa(faixa), (d: Drawing) => camadas.camadaDe('desenho', d))) {
        ctx.caminhos.pintar(no, itens, (traco) => drawDrawings(traco, itens, selectedDrawingId, ctx.camera.scale), contexto)
      }
    }
    pintar('drawingsGraphics', sobAsSalas.filter((d) => !d.secret))
    pintar('secretDrawingsGraphics', sobAsSalas.filter((d) => d.secret))
    pintarCaminhos('pathsGraphics', sobreAsSalas.filter((d) => !d.secret))
    pintarCaminhos('secretPathsGraphics', sobreAsSalas.filter((d) => d.secret))
  }

  /** Escadas também têm contorno de seleção em px de tela: redesenham no zoom. */
  const paintStairs = () => {
    const { map, selection } = ctx.sceneState()
    const single = selectionSingle(selection)
    const camadas = contextoDeCamadas(map)
    const stairs = visibleStairs(map.stairs, map)
    const selectedStairId = single?.kind === 'stair' ? single.id : null
    const res = ctx.app.renderer.resolution
    const pintar = (faixa: string, lista: Stair[]) => {
      for (const { no, itens } of distribuir(lista, ctx.pilha.nosDaFaixa(faixa), (s: Stair) => camadas.camadaDe('escada', s))) {
        if (no instanceof Graphics) drawStairs(no, itens, selectedStairId, ctx.camera.scale, res)
      }
    }
    pintar('stairsGraphics', stairs.filter((s) => !s.secret))
    pintar('secretStairsGraphics', stairs.filter((s) => s.secret))
  }

  // Girar sala pela alça (bolinha acima da sala selecionada). Nasce antes do
  // redesenho das alças porque ele pergunta se o giro está em curso.
  const roomRotateGesture = createRoomRotateGesture()
  // Alças da escada selecionada: ponta (comprimento), lateral (largura) e meio (curva).
  const stairHandleGesture = createStairHandleGesture()
  // Alça de curvar da cerca selecionada (meio do fio), o mesmo gesto da curva da escada.
  const cercaCurvaGesture = createCercaCurvaGesture()
  // Alças de ponta da porta selecionada: alargam ou estreitam o vão ao longo da parede.
  const doorEndGesture = createDoorEndGesture()
  const paredeCurvaGesture = createParedeCurvaGesture((linha) => (linha === null ? ctx.draftGraphics.clear() : drawWallCurveDraft(ctx.draftGraphics, linha, [])))
  // Chips de canto do carimbo selecionado: mudam o tamanho (o giro é do `roomRotateGesture`).
  const carimboAlcaGesture = createCarimboAlcaGesture()
  // PAPEL NO CHÃO (20/11/2026): segurar o corpo (toque abre a ficha, arrasto move) e o chip de canto (tamanho).
  const papelGesture = createPapelNoMapaGesture(TRAVEL_CLICK_SLOP_PX)
  // SELO DO DESAFIO (21/11/2026): o mesmo molde do papel — segurar o corpo (toque abre a ficha, arrasto move) e o chip de canto (tamanho).
  const seloGesture = createSeloNoMapaGesture(TRAVEL_CLICK_SLOP_PX)

  /**
   * Alças de edição (os quadradinhos amarelos) da seleção de UM item.
   *
   * Mora numa função própria porque as alças seguem TRÊS assinaturas
   * diferentes da store — formas, tokens e props —, e antes só o redraw de
   * formas as redesenhava. Resultado medido no passeio cego de 16/09/2026:
   * depois de arrastar um token, as quatro alças continuavam desenhadas na
   * posição ANTIGA (144 pixels amarelos fantasma) até a pessoa clicar fora.
   * Quem chama é `redrawEditHandles`, pelo portão da camada `handles`.
   */
  const paintEditHandles = () => {
    const { map, selection, activeTool } = ctx.sceneState()
    drawEditHandles(ctx.handlesGraphics, map, selectionSingle(selection), activeTool, {
      cameraScale: ctx.camera.scale,
      rendererResolution: ctx.app.renderer.resolution,
      rotating: roomRotateGesture.isActive(),
      pinos: ctx.pinosDaCena(map),
    })
    // O papel no chão escolhido: contorno e chips de canto por cima (só com o Selecionar, como as alças).
    const papel = activeTool === 'select' && ctx.exportScene === null ? papelEscolhidoNoPiso(map) : undefined
    if (papel !== undefined) drawPapelSelecionado(ctx.handlesGraphics, papel, map.grid, ctx.camera.scale)
    // O selo do desafio aberto na página Jogos: contorno e chips de canto, do mesmo jeito.
    const selo = activeTool === 'select' && ctx.exportScene === null ? seloEscolhidoNoPiso(map) : undefined
    if (selo !== undefined) {
      drawSeloSelecionado(ctx.handlesGraphics, selo, pinSizeScale(ctx.camera.scale), pinSizeFloor(ctx.camera.scale), ctx.camera.scale)
      // A alça de girar (pedido de 21/11/2026: "e até o ângulo"), a mesma do objeto, em cima da caixa girada do selo.
      const caixaGirada = seloParaGirar(selo, pinSizeScale(ctx.camera.scale), pinSizeFloor(ctx.camera.scale))
      drawRotateHandle(ctx.handlesGraphics, propRotateHandle(caixaGirada, ctx.camera.scale), { cameraScale: ctx.camera.scale, rendererResolution: ctx.app.renderer.resolution, rotating: seloGesture.girando() })
    }
  }

  /** O papel escolhido como o canvas o desenha agora (o piso em edição; o objeto onde ele está pode ter andado). */
  const papelEscolhidoNoPiso = (map: MapData) => {
    const id = useDocumentosDoMestreStore.getState().papelSelecionado
    if (id === null) return undefined
    return papeisDoMestre(map, papeisDaBiblioteca(useDocumentosStore.getState().documentos), useMapStore.getState().pisoAtivo, null).find((papel) => papel.id === id)
  }

  /**
   * Pinos do mestre. Pino "Oculto no editor" some daqui como qualquer outro
   * item do mestre; pino de viagem sem par sai apagado — e o par mora em
   * OUTRA cena, então quem pede este redesenho é também a assinatura da
   * aventura (ver `unsubscribeTravelLinks`), não só `map.pins`.
   */
  /** O desafio aberto na ficha da página Jogos, com a página à vista: o selo dele acende. */
  const seloAberto = (): string | null => (useLivroDoMestreStore.getState().pagina === 'jogos' ? useDesafiosStore.getState().aberto : null)
  /** Os selos dos desafios do piso em edição, como pinos derivados (`lib/desafios.ts`). */
  const selosDoPiso = (map: MapData): Pin[] => {
    const piso = useMapStore.getState().pisoAtivo
    return pinosDosDesafios(map, 'mestre').filter((pin) => (pin.piso ?? 0) === piso)
  }
  /** O selo do desafio aberto na página Jogos, como o canvas o desenha agora (o piso em edição): é o que ganha os chips de canto. */
  const seloEscolhidoNoPiso = (map: MapData): Pin | undefined => {
    const id = seloAberto()
    if (id === null) return undefined
    return visiblePins(selosDoPiso(map), map).find((pin) => pin.id === id && !pin.hidden)
  }

  const paintPins = () => {
    const { map, selectedPinId } = ctx.sceneState()
    const camadas = contextoDeCamadas(map)
    // O pino sem par sai apagado: aviso do mestre, que a imagem dos jogadores não leva.
    const semPar = ctx.exportScene?.paraJogadores === true ? new Set<string>() : unlinkedTravelPinIds(useAdventureStore.getState(), map)
    // CAMADAS (fatia 3b): o pino de camada escolhida desenha no nó dela, com renderer próprio.
    // DESAFIOS: o selo de cada desafio com lugar no mapa sai junto, com o nome do mestre (`lib/desafios.ts`).
    const pinos = visiblePins([...map.pins, ...selosDoPiso(map)], map).filter((pin) => !pin.hidden)
    // PINO NOVO (`Pin.estilo`): sai pela camada dele, logo abaixo; o de antes segue por aqui.
    const novos = pinos.filter(temEstilo)
    const deAntes = novos.length === 0 ? pinos : pinos.filter((pin) => pin.estilo === undefined)
    for (const { no, itens } of distribuir(deAntes, ctx.pilha.nosDaFaixa('pinsContainer'), (p: Pin) => camadas.camadaDe('pino', p))) {
      // O piso do pino reduzido segue o da assinatura (`shapesRedraw`): só com pino reduzido no mapa.
      ctx.pinosPorNo.de(no).draw(no, itens, selectedPinId ?? seloAberto(), semPar, pinSizeScale(ctx.camera.scale), pinSizeFloorFor(pinos, ctx.camera.scale), pinNameScale(ctx.camera.scale))
    }
    if (ctx.pinosNovos.no.parent !== ctx.pinsContainer) ctx.pinsContainer.addChild(ctx.pinosNovos.no)
    const paraEles = ctx.exportScene?.paraJogadores === true
    ctx.pinosNovos.mostrar(paraEles ? vistaDaJogadora(map, novos) : vistaDoMestre(map, novos, selectedPinId), map.grid, ctx.exportScene !== null)
    // BILHETE NO LUGAR: o mestre vê toda marca que os jogadores deixaram,
    // por baixo dos pinos (índice 0 do mesmo container).
    if (ctx.marksGraphics.parent !== ctx.pinsContainer) ctx.pinsContainer.addChildAt(ctx.marksGraphics, 0)
    drawMarcas(ctx.marksGraphics, map.marcas ?? [])
    // DOCUMENTOS: o papel no chão, por baixo dos pinos e das marcas. O pego sai apagado; o aberto na página acende.
    if (ctx.documentosGraphics.parent !== ctx.pinsContainer) ctx.pinsContainer.addChildAt(ctx.documentosGraphics, 0)
    const docAceso = useLivroDoMestreStore.getState().pagina === 'documentos' ? useDocumentosDoMestreStore.getState().aberto : null
    drawDocumentos(
      ctx.documentosGraphics,
      papeisDoMestre(map, papeisDaBiblioteca(useDocumentosStore.getState().documentos), useMapStore.getState().pisoAtivo, docAceso),
      map.grid,
    )
    // BAÚ, CAIXA E BARRIL (21/11/2026, "não aparece o ícone do diamante... para mim
    // e para o jogador"): o mesmo selo que o jogador vê sobre o objeto com o minigame
    // ligado e ainda fechado (`abrivelNoMapa`, a regra do recorte). Aqui sem a
    // regra da visão: o mestre vê o piso em edição inteiro.
    if (ctx.selosDosObjetosDoMestre.camada.parent !== ctx.pinsContainer) ctx.pinsContainer.addChild(ctx.selosDosObjetosDoMestre.camada)
    const kDoSelo = pinSizeScale(ctx.camera.scale)
    const objetosVisiveis = visibleProps(map.props, map)
    const comPuzzlePorResolver = trancadosPeloPuzzle(map)
    const objetosComSelo = objetosVisiveis.filter((prop) => abrivelNoMapa(prop, comPuzzlePorResolver) === 'fechado')
    ctx.selosDosObjetosDoMestre.desenhar(selosAcimaDosObjetos(objetosComSelo, kDoSelo, { vistaDosMoveis: map.vistaDosMoveis, estiloVisual: map.estiloVisual, props: objetosVisiveis, pinos }), kDoSelo, objetosVisiveis.filter(ehCofreAberto))
  }

  // Chão por peças fica na camada 'salas', junto das Regiões.
  const paintFloor = () => {
    const { map } = ctx.sceneState()
    // A peça posta depois de uma pincelada de cima é desenhada de novo por cima dela.
    if (ctx.exportScene === null) ctx.pinturaDeCima.atualizar(entradaDaPinturaDeCima(map, useMapStore.getState().pisoAtivo))
    if (map.floorStyle.renderMode === 'raster') {
      ctx.floorGraphics.clear()
      ctx.redrawMapRaster(map)
      ctx.pisoDoChao.atualizar([], null)
      ctx.terreno.atualizar(null)
    } else {
      ctx.clearMapRaster()
      const chaoVisivel = contextoDeCamadas(map).mestreVe('chao') ? map.floor : EMPTY_FLOOR
      // O Liso aqui embaixo; a peça com material vai para o terreno, acima das texturas.
      ctx.floorRenderer.draw(ctx.floorGraphics, pecasLisas(chaoVisivel), map.floorStyle, mapFloorClip(map))
      // A exportação pinta o terreno da imagem à parte (`exportImage`), como as texturas.
      if (ctx.exportScene === null) {
        ctx.terreno.atualizar({ cena: `${map.id}|${useMapStore.getState().pisoAtivo}`, mapa: map, floor: chaoDoMapaComCalor(map, semAsRuasPintadas(chaoVisivel)), importadas: map.texturasImportadas })
      }
      // Desenhado: o mesmo contorno e as mesmas camadas de cor, agora com o piso tingido.
      const contexto = ctx.contextoDoPiso()
      ctx.pisoDoChao.atualizar(contexto === null ? [] : formasDoPisoDoChao(ctx.floorRenderer.polygons(), ctx.floorRenderer.camadas(), map.floorStyle.fillColor), contexto)
    }
  }

  const paintFloorSelection = () => {
    const { map, selection } = ctx.sceneState()
    const single = selectionSingle(selection)
    ctx.floorRenderer.drawSelection(
      ctx.floorSelectionGraphics,
      single?.kind === 'floor' && contextoDeCamadas(map).mestreVe('chao') ? map.floor.find((p) => p.id === single.id) ?? null : null,
      map.floorStyle.sampleStep,
    )
  }

  const paintMapLines = () => {
    const { map } = ctx.sceneState()
    const rasterMode = map.floorStyle.renderMode === 'raster'
    const camadas = contextoDeCamadas(map)
    const daLinha = (linha: MapData['lines'][number]) => camadas.camadaDe('linha', linha)
    const doMarcador = (marcador: MapData['markers'][number]) => camadas.camadaDe('marcador', marcador)
    // Linhas e marcadores dividem a faixa; cada nó dela leva os da camada dele.
    const nos = ctx.pilha.nosDaFaixa('mapLinesGraphics')
    // Nada oculto: o mestre vê toda camada, então a lista vai inteira (sem filtro, sem perguntar a camada de cada item).
    const nadaOculto = map.hiddenLayers.length === 0
    const linhas = rasterMode ? [] : nadaOculto ? map.lines : map.lines.filter((l) => camadas.mestreVe(daLinha(l)))
    const marcadores = rasterMode ? [] : nadaOculto ? map.markers : map.markers.filter((m) => camadas.mestreVe(doMarcador(m)))
    const baldesDeLinhas = distribuir(linhas, nos, daLinha)
    const baldesDeMarcadores = distribuir(marcadores, nos, doMarcador)
    nos.forEach(({ no }, i) => {
      if (!(no instanceof Graphics)) return
      no.clear()
      if (baldesDeLinhas[i].itens.length > 0) drawMapLines(no, baldesDeLinhas[i].itens)
      if (baldesDeMarcadores[i].itens.length > 0) drawMapMarkers(no, baldesDeMarcadores[i].itens)
    })
  }
  return { animadorDePortas, paredesPorNo, paintWallsAndDoors, lightOccludersOf, paintLights, paintRegions, paintTelhados, paintDrawings, paintStairs, roomRotateGesture, stairHandleGesture, cercaCurvaGesture, paredeCurvaGesture, doorEndGesture, carimboAlcaGesture, papelGesture, seloGesture, paintEditHandles, papelEscolhidoNoPiso, seloAberto, selosDoPiso, seloEscolhidoNoPiso, paintPins, paintFloor, paintFloorSelection, paintMapLines }
}
