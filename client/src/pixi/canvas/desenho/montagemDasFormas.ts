import { useDocumentosDoMestreStore } from '../../../components/documentos/documentosDoMestreStore'
import { areaSelectionBounds } from '../../../lib/areaSelection'
import { areaTriggerAreas } from '../../../lib/areaTriggers'
import { conveyorMarks, NO_CONVEYOR_MARKS } from '../../../lib/conveyorMarks'
import { versaoDoEstilo } from '../../../lib/estiloDoMapa'
import { versaoDaSombraPintada } from '../../../lib/sombra'
import { pinturaDeFaccoes } from '../../../lib/faccoes'
import { hazardAreas } from '../../../lib/hazards'
import { visibleDrawings, visibleRegions } from '../../../lib/layers'
import { lugaresComNome, nomesDosLugaresLigados, regioesSemPilula } from '../../../lib/nomesDosLugares'
import { nuvensLigadas } from '../../../lib/nuvens'
import { regioesDaTerra, relevoLigado } from '../../../lib/relevo'
import { selectionSingle, selectionToAreaSelection } from '../../../lib/selectionModel'
import { useAdventureStore } from '../../../stores/adventureStore'
import { useDocumentosStore } from '../../../stores/documentosStore'
import { useDonosDasFichasStore } from '../../../stores/donosDasFichasStore'
import { useLivroDoMestreStore } from '../../../stores/livroDoMestreStore'
import { useMapStore } from '../../../stores/mapStore'
import { usePatrulhaAndandoStore } from '../../../stores/patrulhaAndandoStore'
import { useTerritorioStore } from '../../../stores/territorioStore'
import type { MapData, MapFrame } from '../../../types/map'
import { drawAreaTriggers } from '../../drawAreaTriggers'
import type { CarimbosComCopas } from '../../copas/carimbosComCopas'
import type { createConcealZonesRenderer } from '../../drawConcealZones'
import { drawConveyorMarks } from '../../drawConveyors'
import { drawFaccoes } from '../../drawFaccoes'
import type { PerigosDasSalas } from '../../gasDoPerigo'
import type { createNomesDosLugaresRenderer } from '../../drawNomesDosLugares'
import { drawPatrolRoutes } from '../../drawNpcPatrol'
import { drawWatchCones } from '../../drawNpcWatch'
import type { createNuvensRenderer } from '../../drawNuvens'
import { drawPerigos } from '../../drawPerigos'
import type { createRelevoRenderer, EntradaDoRelevo } from '../../drawRelevo'
import { type createRoomNamesRenderer, roomLabelText } from '../../drawRoomNames'
import { drawAreaSelectionOutline } from '../../drawSelectionMarquee'
import type { createTextLabelsRenderer } from '../../drawTextLabels'
import type { createTexturasRenderer, EntradaDasTexturas } from '../../drawTexturas'
import { createMontadorEmFatias } from '../../montagemEmFatias'
import { type criarPilha, nosCriadosDasFaixas } from '../../pilhaDeCamadas'
import { contornoDoGrupoAparece, createShapesRedrawer, paintedTextLayer, type ShapesLayer, type ShapesSnapshot } from '../../shapesRedraw'
import type { Camera } from '../../world'
import { type Application, Container, type Graphics, type ContainerChild } from 'pixi.js'
import type { createRoomRotateGesture } from '../../roomRotateGesture'
import type { MapStoreState } from '../../../stores/mapa/estado'

/**
 * A MONTAGEM DAS FORMAS do editor (`PixiCanvas.tsx`, Fase 3 da arrumação): o
 * retrato do que as camadas vetoriais leem (`shapesSnapshot`), as entradas do
 * relevo e das texturas, a montagem da cena em fatias (`montagemDaCena`) e o
 * redesenho por camada (`redrawShapeLayers` e os atalhos dele). Saiu do
 * `useEffect` gigante sem mudar o comportamento: `criarMontagemDasFormas` roda
 * no mesmo lugar e devolve as funções de antes.
 */

/** O que o grupo usa do `useEffect` do canvas. Campo sem `readonly` = o grupo escreve nele. */
export interface ContextoDaMontagemDasFormas {
  readonly sceneState: () => MapStoreState
  readonly seloAberto: () => string | null
  readonly exportScene: { map: MapData; viewport: { left: number; top: number; right: number; bottom: number }; paraJogadores: boolean } | null
  readonly miniaturasLigadas: () => boolean
  readonly versaoDasMiniaturas: number
  readonly camera: Camera
  readonly app: Application
  readonly roomRotateGesture: ReturnType<typeof createRoomRotateGesture>
  readonly pilha: ReturnType<typeof criarPilha<Container>>
  readonly paintFloor: () => void
  readonly redrawGridMask: () => void
  readonly paintFloorSelection: () => void
  readonly paintMapLines: () => void
  readonly redrawMapFrame: (frame: MapFrame | null) => void
  readonly paintRegions: () => void
  readonly perigosGraphics: Graphics
  readonly paintDrawings: () => void
  readonly relevo: ReturnType<typeof createRelevoRenderer>
  readonly carimbos: CarimbosComCopas
  readonly texturas: ReturnType<typeof createTexturasRenderer>
  readonly perigosDasSalas: PerigosDasSalas
  readonly hazardsGraphics: Container
  readonly areaTriggersGraphics: Graphics
  readonly faccoesGraphics: Graphics
  readonly conveyorsGraphics: Graphics
  readonly roomNamesRenderer: ReturnType<typeof createRoomNamesRenderer>
  readonly roomNamesContainer: Container
  readonly nomesDosLugares: ReturnType<typeof createNomesDosLugaresRenderer>
  readonly paintWallsAndDoors: () => void
  readonly paintStairs: () => void
  readonly nuvens: ReturnType<typeof createNuvensRenderer>
  readonly paintLights: () => void
  readonly watchConesGraphics: Graphics
  readonly patrolRoutesGraphics: Graphics
  readonly concealZonesRenderer: ReturnType<typeof createConcealZonesRenderer>
  readonly concealZonesContainer: Container
  readonly paintPins: () => void
  readonly textLabelsRenderer: ReturnType<typeof createTextLabelsRenderer>
  readonly textLabelsContainer: Container
  readonly paintEditHandles: () => void
  readonly areaSelectionOutlineGraphics: Graphics
  readonly floorSelectionGraphics: Graphics
  readonly drawingsGraphics: Graphics
  readonly secretDrawingsGraphics: Graphics
  readonly pathsContainer: Container<ContainerChild>
  readonly secretPathsContainer: Container<ContainerChild>
  readonly relevoContainer: Container
  readonly nomesDosLugaresContainer: Container
  readonly nuvensContainer: Container
  readonly lightsContainer: Container
  readonly pinsContainer: Container
  readonly handlesGraphics: Graphics
  readonly destroyed: boolean
  readonly syncTextResolution: () => void
  readonly el: HTMLDivElement
  readonly atualizarPilha: () => { readonly formas: boolean; readonly moveis: boolean; }
  readonly redrawProps: () => void
}

export function criarMontagemDasFormas(ctx: ContextoDaMontagemDasFormas) {
  /** O que as camadas vetoriais leem, no momento do redesenho (store, aventura, câmera, gesto). */
  const shapesSnapshot = (): ShapesSnapshot => {
    const { map, selection, activeTool, selectedConcealZoneId, selectedPinId } = ctx.sceneState()
    const adventure = useAdventureStore.getState()
    return {
      map,
      selection,
      activeTool,
      selectedConcealZoneId,
      // O desafio aberto na página Jogos acende o selo como o pino selecionado.
      selectedPinId: selectedPinId ?? ctx.seloAberto(),
      papelSelecionado: ctx.exportScene === null ? useDocumentosDoMestreStore.getState().papelSelecionado : null,
      seloEscolhido: ctx.exportScene === null ? ctx.seloAberto() : null,
      // O tipo do papel mora na biblioteca e o anel no documento aberto: os dois repintam o papel no chão (`paintPins`).
      documentosDoPapel: [
        useDocumentosStore.getState().documentos,
        useLivroDoMestreStore.getState().pagina === 'documentos' ? useDocumentosDoMestreStore.getState().aberto : null,
      ],
      travel: [adventure.cache, adventure.adventure, adventure.activeSceneId],
      miniaturasDosPinos: [ctx.miniaturasLigadas(), ctx.versaoDasMiniaturas],
      cameraScale: ctx.camera.scale,
      rendererResolution: ctx.app.renderer.resolution,
      rotatingRoom: ctx.roomRotateGesture.isActive(),
      posseDasFichas: useDonosDasFichasStore.getState().posse,
      filtroFaccoes: useTerritorioStore.getState().filtroLigado,
      pontoDaPatrulhaAberto: usePatrulhaAndandoStore.getState().pontoAberto,
      camadas: ctx.pilha.assinaturaDa,
      // A sombra pintada junto da forma (22/12/2026, item 1): a cena que troca de sombra repinta as formas.
      estilo: versaoDoEstilo() + versaoDaSombraPintada(),
    }
  }

  // Onda 4, item 24 — `selection` é um SelectionSet; o destaque POR
  // ENTIDADE só faz sentido pro caso de 1 item (`selectionSingle`). Grupo
  // (2+ itens) ganha o contorno de bounding-box (`areaOutline`). Onda 3,
  // item 22 — a sala acende também quando a selecionada é a PAREDE-dona
  // (`resolveHighlightedRegionId`, drawRegions.ts).
  //
  // Redesenho PARCIAL: cada camada passa pelo portão dela e só repinta
  // quando uma entrada DELA muda (shapesRedraw.ts). Arrastar uma sala
  // repinta a sala, o nome, as paredes, a máscara da grade e a luz que ela
  // barra; selecionar repinta o destaque; o zoom repinta só o que tem
  // espessura em px de tela.
  /** O que o relevo desenha deste mapa: as salas e os desenhos à vista, e os riscos de penhasco. */
  const entradaDoRelevo = (map: MapData): EntradaDoRelevo => ({
    cena: map.id,
    mapa: map,
    // ÁGUA: fora do continente, região de água não é terra (`regioesDaTerra`).
    regioes: regioesDaTerra(map, visibleRegions(map.regions, map.hiddenLayers)),
    desenhos: visibleDrawings(map.drawings, map),
    // PENHASCO: os riscos do mestre; a parede nasce na costa debaixo deles.
    penhascos: map.penhascos,
    // TEXTURAS: o chão do alto da borda do penhasco Desenhado (só a malha; a textura do relevo não muda).
    texturas: map.texturas,
  })
  /** O que a camada das texturas pinta deste mapa: os passos e as formas que o balde enche. */
  const entradaDasTexturas = (map: MapData): EntradaDasTexturas => ({
    // PISOS: cada piso é uma pintura própria. Trocar de piso cai em "cena nova" e
    // a pintura do piso anterior sai NA HORA, em vez de ficar ~250 ms por cima da
    // planta do outro (a espera é da edição, não da troca).
    cena: `${map.id}|${useMapStore.getState().pisoAtivo}`,
    mapa: map,
    passos: map.texturas,
    importadas: map.texturasImportadas,
    regioes: visibleRegions(map.regions, map.hiddenLayers),
    desenhos: visibleDrawings(map.drawings, map),
  })
  const redrawLayers = createShapesRedrawer({
    floor: ctx.paintFloor,
    gridMask: ctx.redrawGridMask,
    floorSelection: ctx.paintFloorSelection,
    mapLines: ctx.paintMapLines,
    mapFrame: () => ctx.redrawMapFrame(ctx.sceneState().map.frame),
    regions: ctx.paintRegions,
    perigos: () => {
      const { map } = ctx.sceneState()
      drawPerigos(ctx.perigosGraphics, visibleRegions(map.regions, map.hiddenLayers), map.perigos ?? [])
    },
    drawings: ctx.paintDrawings,
    // RELEVO: gerado das mesmas salas e dos mesmos desenhos que esta tela
    // desenha (os preenchidos sobre a terra dão as divisas pintadas); o
    // renderer espera a mão parar e solta a textura da cena anterior na hora.
    relevo: () => {
      // A exportação não mexe no relevo do palco: a imagem leva um gerado à
      // parte (`exportImage`), e o do mestre fica onde está.
      if (ctx.exportScene !== null) return
      const { map } = ctx.sceneState()
      ctx.relevo.atualizar(relevoLigado(map) ? entradaDoRelevo(map) : null)
    },
    // CARIMBOS: síncrono (os desenhos já estão prontos na tela do mestre), então
    // a exportação SEM os itens do mestre também desenha o mapa dela
    // (`mapForImageExport` já tirou o objeto da sala secreta e da zona oculta).
    carimbos: () => {
      const { map } = ctx.sceneState()
      ctx.carimbos.atualizar(map.carimbos === undefined ? null : { cena: map.id, mapa: map, carimbos: map.carimbos, importados: map.carimbosImportados, copa: map.coberturas?.copa })
    },
    // TEXTURAS: das mesmas salas e desenhos que esta tela desenha (o balde
    // enche a forma deles); o renderer espera a mão parar e troca de cena na hora.
    texturas: () => {
      // A exportação não repinta as texturas: o renderer é assíncrono (espera a mão
      // parar) e o PNG sai na mesma chamada. Ver o `exportImage`.
      if (ctx.exportScene !== null) return
      const { map } = ctx.sceneState()
      ctx.texturas.atualizar(map.texturas === undefined ? null : entradaDasTexturas(map))
    },
    // ZONA DE PERIGO: camada Salas escondida esconde a sala; o perigo dela vai junto.
    hazards: () => {
      const { map } = ctx.sceneState()
      ctx.perigosDasSalas.desenhar({ areas: map.hiddenLayers.includes('salas') ? [] : hazardAreas(map), grid: map.grid, animar: true })
    },
    // GATILHO DE ÁREA: gatilho de região em camada escondida sai junto com ela.
    areaTriggers: () => {
      const { map } = ctx.sceneState()
      drawAreaTriggers(ctx.areaTriggersGraphics, areaTriggerAreas({ gatilhos: map.gatilhos, regions: visibleRegions(map.regions, map.hiddenLayers) }))
    },
    faccoes: () => {
      const { map } = ctx.sceneState()
      drawFaccoes(ctx.faccoesGraphics, useTerritorioStore.getState().filtroLigado ? pinturaDeFaccoes(map) : [])
    },
    // ESTEIRA: a camada Salas escondida esconde a sala e a esteira dela junto.
    conveyors: () => {
      const { map } = ctx.sceneState()
      drawConveyorMarks(ctx.conveyorsGraphics, map.hiddenLayers.includes('salas') ? NO_CONVEYOR_MARKS : conveyorMarks(map), ctx.camera.scale, ctx.app.renderer.resolution)
    },
    roomNames: () => {
      const { map } = ctx.sceneState()
      // Com "Nomes dos lugares" ligada, o nome com pílula não sai também na plaquinha.
      const regioes = regioesSemPilula(visibleRegions(map.regions, map.hiddenLayers), nomesDosLugaresLigados(map))
      ctx.roomNamesRenderer.draw(ctx.roomNamesContainer, regioes, map.grid, ctx.camera.scale)
    },
    // NOMES DOS LUGARES: das salas e dos desenhos que esta tela mostra (a cor
    // da pílula é a do chão pintado no lugar). O mestre vê o olho de "ver
    // através das paredes" junto do nome, como na plaquinha.
    nomesDosLugares: () => {
      const { map } = ctx.sceneState()
      ctx.nomesDosLugares.setCameraScale(ctx.camera.scale)
      ctx.nomesDosLugares.atualizar(
        nomesDosLugaresLigados(map)
          ? {
              cena: map.id,
              lugares: lugaresComNome(visibleRegions(map.regions, map.hiddenLayers), visibleDrawings(map.drawings, map), {
                textoDe: roomLabelText,
              }),
              animar: true,
            }
          : null,
      )
    },
    walls: ctx.paintWallsAndDoors,
    stairs: ctx.paintStairs,
    // NUVENS: só a medida (o tamanho do mapa) e a chave; o andar é do relógio do renderer.
    nuvens: () => {
      const { map } = ctx.sceneState()
      ctx.nuvens.setTela(ctx.camera.scale, ctx.app.screen.width)
      ctx.nuvens.atualizar(nuvensLigadas(map) ? { cena: map.id, mapa: map } : null)
    },
    lights: ctx.paintLights,
    // OLHOS DO GUARDA: parede nova, porta aberta ou guarda andando mudam o cone.
    watchCones: () => drawWatchCones(ctx.watchConesGraphics, ctx.sceneState().map),
    // ROTA DE PATRULHA: a rota muda junto com a ficha (marcar ponto, avançar patrulha).
    patrolRoutes: () => drawPatrolRoutes(ctx.patrolRoutesGraphics, ctx.sceneState().map, usePatrulhaAndandoStore.getState().pontoAberto),
    concealZones: () => {
      const { map, selectedConcealZoneId } = ctx.sceneState()
      ctx.concealZonesRenderer.draw(ctx.concealZonesContainer, map.concealZones, map.grid, selectedConcealZoneId)
    },
    pins: ctx.paintPins,
    textLabels: () => {
      const { map, selection } = ctx.sceneState()
      const single = selectionSingle(selection)
      ctx.textLabelsRenderer.draw(ctx.textLabelsContainer, visibleDrawings(map.drawings, map), single?.kind === 'drawing' ? single.id : null)
    },
    handles: ctx.paintEditHandles,
    // N3 (agora genérico, não só marquee): contorno do GRUPO — só com 2+
    // itens (1 item já tem o próprio destaque; 0 não desenha nada).
    areaOutline: () => {
      const { map, selection } = ctx.sceneState()
      // O CARIMBO sozinho também (Fase 2): ele não tem alça nem destaque próprio.
      // Fase 4: o pino, a zona, a água e o risco do Barranco da seleção comum, idem; e o abismo.
      // O mesmo teste abre o portão da camada (`shapesRedraw.ts`), senão o item sozinho nunca a acordava.
      drawAreaSelectionOutline(
        ctx.areaSelectionOutlineGraphics,
        contornoDoGrupoAparece(selection) ? areaSelectionBounds(map, selectionToAreaSelection(selection)) : null,
      )
    },
  })

  /**
   * TROCA DE CENA RÁPIDA: o que cada camada adiada desenha. Enquanto a
   * camada espera o quadro dela, fica escondida — senão os nomes e pinos
   * da cena anterior apareceriam por cima das paredes da nova. As camadas
   * da primeira fatia (chão, salas, paredes, escadas) nunca se escondem.
   */
  const objetosDaCamada: Partial<Record<ShapesLayer, readonly Container[]>> = {
    floorSelection: [ctx.floorSelectionGraphics],
    perigos: [ctx.perigosGraphics],
    drawings: [ctx.drawingsGraphics, ctx.secretDrawingsGraphics, ctx.pathsContainer, ctx.secretPathsContainer],
    texturas: [ctx.texturas.camada],
    carimbos: [ctx.carimbos.camada, ctx.carimbos.copas],
    relevo: [ctx.relevoContainer],
    hazards: [ctx.hazardsGraphics],
    areaTriggers: [ctx.areaTriggersGraphics],
    roomNames: [ctx.roomNamesContainer],
    nomesDosLugares: [ctx.nomesDosLugaresContainer],
    nuvens: [ctx.nuvensContainer],
    lights: [ctx.lightsContainer],
    watchCones: [ctx.watchConesGraphics],
    patrolRoutes: [ctx.patrolRoutesGraphics],
    concealZones: [ctx.concealZonesContainer],
    pins: [ctx.pinsContainer],
    textLabels: [ctx.textLabelsContainer],
    handles: [ctx.handlesGraphics],
    areaOutline: [ctx.areaSelectionOutlineGraphics],
  }
  /** As faixas das camadas adiadas que distribuem itens por nó da pilha (os outros tipos ficam no container de hoje). */
  const faixasDividasDaCamada: Partial<Record<ShapesLayer, readonly string[]>> = {
    drawings: ['drawingsGraphics', 'secretDrawingsGraphics', 'pathsGraphics', 'secretPathsGraphics'],
    lights: ['lightsContainer'],
    pins: ['pinsContainer'],
  }
  // Andar denso: o clique pinta paredes e salas, o resto chega uma fatia
  // por quadro (montagemEmFatias.ts). `aria-busy` no editor enquanto monta.
  const montagemDaCena = createMontadorEmFatias(redrawLayers, {
    ler: shapesSnapshot,
    agendar: (tarefa) => {
      const pedido = requestAnimationFrame(() => {
        // O componente pode ter desmontado entre o agendamento e o quadro.
        if (!ctx.destroyed) tarefa()
      })
      return () => cancelAnimationFrame(pedido)
    },
    esconder: (camada, oculta) => {
      // Só as camadas adiadas estão no mapa; a primeira fatia não tem o que esconder.
      for (const objeto of objetosDaCamada[camada] ?? []) objeto.visible = !oculta
      // E os nós criados da pilha nas faixas dela (camada livre, faixa separada): o par que existe nas duas cenas mostraria a anterior.
      for (const no of nosCriadosDasFaixas(ctx.pilha, faixasDividasDaCamada[camada] ?? [])) no.visible = !oculta
    },
    aoPintar: (pintadas) => {
      if (paintedTextLayer(pintadas)) ctx.syncTextResolution()
    },
    aoMudarMontagem: (montando) => {
      if (montando) ctx.el.setAttribute('aria-busy', 'true')
      else ctx.el.removeAttribute('aria-busy')
    },
  })

  /** Pinta as camadas pedidas (todas, sem `only`) que mudaram; Text novo nasce na resolução do renderer e é ajustado ao zoom atual. */
  const redrawShapeLayers = (only?: readonly ShapesLayer[]) => {
    // Par que ganhou ou perdeu nó: as camadas daqui repintam pelo portão da faixa; os móveis, logo depois, só se o nó deles mudou.
    const { moveis } = ctx.atualizarPilha()
    if (paintedTextLayer(montagemDaCena.redesenhar(shapesSnapshot(), only))) ctx.syncTextResolution()
    if (moveis) ctx.redrawProps()
  }

  const redrawShapes = () => redrawShapeLayers()
  // Mesmo portão das camadas do redesenho inteiro: quem só mexe nas alças
  // (arrasto de ficha, giro de sala) ou nos pinos não repinta o resto.
  const redrawEditHandles = () => redrawShapeLayers(['handles'])
  const redrawPins = () => redrawShapeLayers(['pins'])
  return { entradaDoRelevo, entradaDasTexturas, montagemDaCena, redrawShapeLayers, redrawShapes, redrawEditHandles, redrawPins }
}
