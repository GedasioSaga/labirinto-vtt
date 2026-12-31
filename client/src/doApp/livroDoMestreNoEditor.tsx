import { memo, type ComponentProps, type Dispatch, type RefObject, type SetStateAction } from 'react'
import { AgendaSection } from '../components/AgendaSection'
import { FichaForaDoMapa } from '../components/foraDoMapa/FichaForaDoMapa'
import { LivroDoMestre } from '../components/livro/LivroDoMestre'
import { PaginaJogos, sessoesAoVivo } from '../components/livro/PaginaJogos'
import { MapObjectsSection } from '../components/MapObjectsSection'
import { MapSettingsButton } from '../components/MapSettingsDialog'
import { MarcasDaCena } from '../components/MarcasDaCena'
import { avisoDaParedePresa, paredesAoRedorDoPainel } from '../components/paredesAoRedorNoPainel'
import { PerigoDaSalaControls } from '../components/PerigoDaSalaControls'
import { EnchenteDaSalaControls } from '../components/EnchenteDaSalaControls'
import { PlataformaDaSalaControls } from '../components/PlataformaDaSalaControls'
import { nomeForaDaPlataforma } from '../pixi/plataformasNoEditor'
import { PinsSection } from '../components/PinsSection'
import { PlaceTreeSection } from '../components/PlaceTreeSection'
import { PropertiesPanel } from '../components/PropertiesPanel'
import type { ToolVariantBindings } from '../components/ToolVariantMenu'
import { WorldStateSection } from '../components/WorldStateSection'
import { PercebemDoMundoFicha } from '../components/livro/PercebemDoMundoFicha'
import { PERCEBEM_PADRAO } from '../regras/mundoQueMuda'
import type { selectionSecretState } from '../lib/batchSecret'
import { contarItensPorCamada } from '../lib/camadas/estado'
import { amarradosPorEstado } from '../lib/estadoDoMundo'
import { sendCandidates } from '../lib/gatherParty'
import type { GridAlignResult } from '../lib/gridAlign'
import { isSingleGroup } from '../lib/itemGroups'
import * as mapFactory from '../lib/mapFactory'
import type { currentObjectKey } from '../lib/mapObjects'
import { isContinente } from '../lib/marcadorDeContinente'
import { partyMembers } from '../lib/party'
import type { PinDirectoryEntry } from '../lib/pinDirectory'
import { EMPTY_SELECTION, selectionToAreaSelection } from '../lib/selectionModel'
import type { relevantPropertyGroups } from '../lib/toolProperties'
import { faceRangeCellsOrNull } from '../lib/tokenVulto'
import { hostPlayerChanges } from '../net/playerChanges'
import type { PuzzleAoVivo } from '../net/puzzleNoHost'
import { RoteiroNoLivro, type usePaginasDoPreludioNoLivro } from '../preludio/roteiro/RoteiroNoLivro'
import { sceneMaps, useAdventureStore, type sceneList } from '../stores/adventureStore'
import { irAoAchado, mandarFichaPara, type fontesDaBusca } from '../stores/buscaDoMestre'
import type { MapStoreState } from '../stores/mapa/estado'
import { framePlace, goToMapObject } from '../stores/mapObjectNavigation'
import { useMapStore } from '../stores/mapStore'
import { irAoConjunto, trazerEMostrar } from '../stores/oQueFicouFora'
import { useConfiguracoesDoMapaStore } from '../stores/configuracoesDoMapaStore'
import { useRotinaAndandoStore } from '../stores/rotinaAndandoStore'
import type { useArrivalTextSettings } from '../stores/useArrivalTextSettings'
import type { acoesDoModeloDeCamadasCom } from '../stores/virarAventura'
import type { Prop } from '../types/map'
import { ACOES_DAS_PAREDES_AO_REDOR } from './ajudantesDoEditor'
import type { AcoesDoArquivo, EstadoDaExportacao } from './arquivoDoEditor'
import { propsDosEstadosNoPainel, type ContextoDosEstadosNoPainel } from './estadosNoPainel'
import type { AcoesDoFundo } from './fundoDoMapa'
import { propsDoIconeDoPino, propsDoPino, type ContextoDoMinigame, type ContextoDoPainelDoPino } from './painelDoPino'
import { propsDaCenaNoPainel, type ContextoDaCenaNoPainel } from './propsDaCenaNoPainel'
import { propsDaEscadaNoPainel, type ContextoDaEscadaNoPainel } from './propsDaEscada'
import { propsDaFichaNoPainel, type ContextoDaFichaNoPainel } from './propsDaFicha'
import { propsDaLuzNoPainel, type ContextoDaLuzNoPainel } from './propsDaLuz'
import { propsDaParedeNoPainel, type ContextoDaParedeNoPainel } from './propsDaParede'
import { propsDaRegiaoNoPainel, type ContextoDaRegiaoNoPainel } from './propsDaRegiao'
import { propsDoAcervoNoPainel, type ContextoDoAcervoNoPainel } from './propsDoAcervoNoPainel'
import { propsDoChaoNoPainel, type ContextoDoChaoNoPainel } from './propsDoChao'
import { baixarImagemDoMundo, paginasDoMundo } from './mundoNoEditor'
import { propsDoDesenhoNoPainel, type ContextoDoDesenhoNoPainel } from './propsDoDesenho'
import { propsDoObjetoNoPainel } from './propsDoObjeto'
import { propsDoSegredoNoPainel, type ContextoDoSegredoNoPainel } from './propsDoSegredo'

/** Caça 12/11 (O6): a seção dos pinos só se refaz quando a lista ou o "ir" mudam, não a cada mapa novo. */
const PinsSectionSemRefazer = memo(PinsSection)

/** O que o livro do mestre lê do App: o que cada pedaço do painel lê, mais o topo, o Arquivo e as Configurações do mapa. */
export type ContextoDoLivroDoMestre = ContextoDaFichaNoPainel &
  ContextoDoPainelDoPino &
  ContextoDoSegredoNoPainel &
  ContextoDaRegiaoNoPainel &
  ContextoDoDesenhoNoPainel &
  ContextoDaParedeNoPainel &
  ContextoDoAcervoNoPainel &
  ContextoDaCenaNoPainel &
  ContextoDosEstadosNoPainel &
  ContextoDaLuzNoPainel &
  Omit<ContextoDaEscadaNoPainel, 'cena'> &
  ContextoDoChaoNoPainel &
  Pick<ContextoDoMinigame, 'danca' | 'pescas' | 'tiros' | 'fogo' | 'bolha' | 'alavanca'> &
  Pick<
    MapStoreState,
    | 'selection'
    | 'selectedPinId'
    | 'undo'
    | 'redo'
    | 'setMapScale'
    | 'setMeasurementMode'
    | 'setMovementRules'
    | 'setSceneFloor'
    | 'setFaceRangeCells'
    | 'setGridOffset'
    | 'setGridCellSize'
    | 'setScenarioLink'
    | 'setMapSize'
    | 'toggleLayerVisibility'
    | 'alternarOlhoDosJogadores'
    | 'toggleLayerLock'
    | 'definirOpacidadeDaCamada'
    | 'setSelectionSecret'
    | 'removeSelected'
    | 'pinIcon'
  > &
  Pick<AcoesDoArquivo, 'handleSave' | 'handleOpen' | 'handleImportFolder' | 'handleImportUvtt' | 'handleExportFolder' | 'handleImportBackground' | 'handleGoHome' | 'abrirNaMesaPeloRoteiro'> &
  Pick<AcoesDoFundo, 'handleFloorFromBackground' | 'handleDetailsFromBackground' | 'handleMinimapFromBackground'> & {
    editorRailRef: RefObject<HTMLElement | null>
    paginasExtras: ComponentProps<typeof LivroDoMestre>['paginasExtras']
    canUndo: boolean
    canRedo: boolean
    setExportImageState: Dispatch<SetStateAction<EstadoDaExportacao>>
    shortcutsOpen: boolean
    setShortcutsOpen: Dispatch<SetStateAction<boolean>>
    procurarNoMapa: () => void
    gridControls: ComponentProps<typeof MapSettingsButton>['grid'] & ComponentProps<typeof PropertiesPanel>['grid']
    gridShape: MapStoreState['map']['gridShape']
    arrivalTextSettings: ReturnType<typeof useArrivalTextSettings>
    backgroundImageSize: { width: number; height: number } | null
    setGridAlignPreview: Dispatch<SetStateAction<GridAlignResult | null>>
    entradasDosPinos: PinDirectoryEntry[]
    irAoPino: (entry: PinDirectoryEntry) => void
    scenesPanel: ReturnType<typeof sceneList>
    soarAlarme: ((sceneIds: string[], text: string) => number | null) | undefined
    variantBindings: ToolVariantBindings
    currentMapObjectKey: ReturnType<typeof currentObjectKey>
    objectSearchRequest: number
    otherSceneSources: ReturnType<typeof fontesDaBusca>
    propertyGroups: ReturnType<typeof relevantPropertyGroups>
    mapGroups: Parameters<typeof isSingleGroup>[0]
    alignableCount: number
    acoesDoModeloDeCamadas: ReturnType<typeof acoesDoModeloDeCamadasCom>
    selectionSecret: ReturnType<typeof selectionSecretState> | null
    handleAddToken: (name: string, at?: { x: number; y: number }) => void
    selectedProp: Prop | null
    puzzles: PuzzleAoVivo[]
    paginasDoPreludio: ReturnType<typeof usePaginasDoPreludioNoLivro>
    /** De onde o mapa aberto veio; `null` = ainda sem arquivo. */
    currentMapPath: string | null
  }

/**
 * LIVRO DO MESTRE (fatia 2 do design consolidado): a lombada com Ficha, Cena,
 * Aventura e Acervo e o topo com as ações do mapa (a antiga barra de ações).
 * Grupo, Chat, Cenas e Mesa moram no livro da mesa. Saiu do App como estava:
 * a mesma árvore, as mesmas props, lidas do App a cada render.
 */
export function livroDoMestreNoEditor(ctx: ContextoDoLivroDoMestre) {
  const {
    currentMapPath, editorRailRef, paginasExtras, selection, selectedPinId, selectedConcealZone, undo, redo, canUndo, canRedo, handleSave, handleOpen, handleImportFolder, handleImportUvtt,
    handleExportFolder, setExportImageState, map, handleImportBackground, handleFloorFromBackground, handleDetailsFromBackground, handleMinimapFromBackground,
    handleGoHome, setShortcutsOpen, shortcutsOpen, procurarNoMapa, gridControls, setMapScale, setMeasurementMode, gridShape, setMovementRules,
    arrivalTextSettings, setSceneFloor, setFaceRangeCells, backgroundImageSize, setGridOffset, setGridCellSize, setGridAlignPreview, setScenarioLink, setMapSize,
    entradasDosPinos, irAoPino, adventure, scenesPanel, soarAlarme, avancarEsteiras, activeSceneId, sceneCache, roomPlayers, selectedPin, amarrarAoEstado,
    selectedWall, selectedLight, selectedToken, rotinasAndando, selectedRegion, variantBindings, currentMapObjectKey, objectSearchRequest, otherSceneSources,
    room, roomPanelWorld, hostBridgeRef, periodoAtual, liveSliderChange, setConfiguringSecao, setConfiguringSceneId, filtroFaccoes, legendaFaccoes, activeTool,
    propertyGroups, selectedDrawing, selectedTextLabel, drawCap, drawDash, regionFillEnabled, drawColor, drawWidth, drawFilled, drawFillAlpha, drawFontSize,
    drawFontFamily, pathColor, pathWidthCells, setSelection, mapGroups, alignableCount, toggleLayerVisibility, alternarOlhoDosJogadores, toggleLayerLock,
    definirOpacidadeDaCamada, acoesDoModeloDeCamadas, selectionSecret, setSelectionSecret, handleAddToken, removeSelected, doorKind, doorMode, wallKind, wallFeitio,
    wallThickness, wallLineStyle, wallMaterial, wallAcabamento, selectedProp, selectedTokenCarry, updateToken, setTokenImage, setLightAttachment,
    handleChangeTokenImage, handleTokenImageBlob, handleSaveTokenToLibrary, mochilaQueAcende, acenderItemDaFicha, patrulhasAndando, pontoDaPatrulhaAberto,
    secretRevealFor, temRpg, personagensEmUso, roomFillColor, regionFillColor, regionFillPattern, regionStrokeWidth, regionStrokeJoin, conveyorRadii,
    selectedStair, pinAudiences, revealBrushMode, revealBrushWidth, pinKind, gatherListFor, handleGather, handleShowPinNow, currentMapPath, handleTravelPin,
    handleChoosePinImage, handlePinImageBlob, minigamePanel, pinIcon, acervoItens, acervoPastas, acervoAviso, acervoPodeOrganizar, fichasDoAcervo,
    marcarSelecaoDoAcervo, acervo, aplicarItensDoMestre, pisoAtivo, polygonSides, selectedFloorPiece, selectedFloorIndex, pincelNasCamadas, danca, pescas,
    tiros, fogo, bolha, alavanca, puzzles, paginasDoPreludio, abrirNaMesaPeloRoteiro,
  } = ctx
  return (
      <LivroDoMestre
        obstaculoRef={editorRailRef}
        paginasExtras={paginasExtras}
        temSelecao={selection.length > 0 || selectedPinId !== null || selectedConcealZone !== null}
        onDesfazer={undo}
        onRefazer={redo}
        podeDesfazer={canUndo}
        podeRefazer={canRedo}
        onSalvar={handleSave}
        arquivo={{
          onAbrir: handleOpen,
          onImportarPasta: handleImportFolder,
          onImportarUvtt: handleImportUvtt,
          onExportarPasta: handleExportFolder,
          onExportarImagem: () => (map.mundo === undefined ? setExportImageState({ busy: false, error: null }) : void baixarImagemDoMundo()),
          temImagemDeFundo: map.background.type === 'image' && map.background.src !== '',
          onImportarFundo: handleImportBackground,
          onChaoDoFundo: () => void handleFloorFromBackground(),
          onLinhasDoFundo: () => void handleDetailsFromBackground(),
          onRecriarMinimapa: () => void handleMinimapFromBackground(),
          onInicio: handleGoHome,
        }}
        onAtalhos={() => setShortcutsOpen(true)}
        atalhosAbertos={shortcutsOpen}
        onProcurar={procurarNoMapa}
        configuracoes={
          <MapSettingsButton
            aparencia="livro"
            grid={gridControls}
            onImportarFundo={() => void handleImportBackground()}
            mapScale={{
              scale: map.scale,
              onScaleChange: (patch) => setMapScale({ ...map.scale, ...patch }),
              measurementMode: map.measurementMode,
              onMeasurementModeChange: setMeasurementMode,
              gridShape,
            }}
            movement={{ movement: map.movement, onMovementChange: setMovementRules }}
            arrivalText={arrivalTextSettings}
            sceneFloor={{ andar: map.andar, onChange: setSceneFloor }}
            faceRange={{
              faceRangeCells: faceRangeCellsOrNull(map.faceRangeCells),
              onFaceRangeCellsChange: setFaceRangeCells,
            }}
            gridAlign={{
              backgroundFilename:
                map.background.type === 'image' && map.background.src
                  ? (map.background.src.split(/[\\/]/).pop() ?? null)
                  : null,
              imageWidth: backgroundImageSize?.width ?? null,
              imageHeight: backgroundImageSize?.height ?? null,
              cellSize: map.grid,
              offset: map.gridOffset ?? { x: 0, y: 0 },
              onOffsetChange: setGridOffset,
              // 2 chamadas = 2 entradas de histórico (Ctrl+Z desfaz offset e
              // cellSize separadamente) — aceito de propósito, mesma decisão
              // já documentada no CONTRATO do agente C5: sem ação combinada,
              // é o preço de reusar as duas actions atômicas que já existem.
              onApply: (cellSize, offset) => {
                setGridCellSize(cellSize)
                setGridOffset(offset)
              },
              onPreviewChange: setGridAlignPreview,
            }}
            scenarioLink={{
              scenarioLink: map.scenarioLink,
              onScenarioLinkChange: setScenarioLink,
            }}
            mapSize={{
              width: map.width,
              height: map.height,
              onApply: setMapSize,
              fora: {
                mapa: map,
                piso: pisoAtivo,
                onIr: (conjunto) => {
                  // A janela cobre o mapa: ir até lá com ela aberta não mostraria nada.
                  useConfiguracoesDoMapaStore.getState().fechar()
                  irAoConjunto(conjunto)
                },
                onTrazer: trazerEMostrar,
              },
            }}
          />
        }
      >
          <PropertiesPanel
            doMundo={map.mundo === undefined ? undefined : paginasDoMundo({ caminhoDoMapa: currentMapPath, ponte: hostBridgeRef, salaAberta: room !== null })}
            scenes={
              <>
              {/* Todos os pinos da aventura pelo nome só do mestre: tocar abre a cena com o pino selecionado. */}
              <PinsSectionSemRefazer entries={entradasDosPinos} onGo={irAoPino} />
              {/* Agenda da campanha: mora na aventura, então só aparece com ela; ao jogador só vai o alarme de um evento, no disparo. */}
              {adventure !== null && (
                <AgendaSection
                  agenda={adventure.agenda}
                  onChange={(agenda) => useAdventureStore.getState().setAgenda(agenda)}
                  cenas={scenesPanel}
                  onAlarm={soarAlarme}
                  onApito={avancarEsteiras}
                />
              )}
              </>
            }
            // ESTADO DO MUNDO: só com aventura (o estado cruza cenas). O jogador recebe o efeito pelo broadcast de sempre.
            worldState={
              adventure === null ? undefined : (
                <>
                  <WorldStateSection
                    estados={adventure.estados ?? []}
                    // Conta só quando há estado: sem estado, nenhuma passada pelas cenas.
                    amarrados={(adventure.estados ?? []).length === 0 ? new Map() : amarradosPorEstado(sceneMaps({ adventure, activeSceneId, cache: sceneCache }, map).values())}
                    onCriar={(nome, valores) => useAdventureStore.getState().criarEstadoDoMundo(nome, valores)}
                    // ROTINA DO NPC: a troca é também o apito. Ficha na mão de um jogador (a dele ou o ajudante) não é arrancada.
                    onTrocar={(estadoId, valor) =>
                      useAdventureStore.getState().trocarEstadoDoMundo(estadoId, valor, new Set(roomPlayers.flatMap((player) => player.tokenIds)))
                    }
                    // CAMINHOS F4: o apito faz andar; o pulo de uma vez é só este botão, com a mesma regra da mão do jogador.
                    onPular={(estadoId) => useRotinaAndandoStore.getState().pularParaOPosto(estadoId, new Set(roomPlayers.flatMap((player) => player.tokenIds)))}
                  />
                  {/* O MUNDO QUE MUDA: o que os jogadores percebem só aparece com um estado (sem ele, nenhuma alavanca muda nada). */}
                  {(adventure.estados ?? []).length > 0 && (
                    <PercebemDoMundoFicha
                      percebem={adventure.percebemDoMundo ?? PERCEBEM_PADRAO}
                      onChange={(percebem) => useAdventureStore.getState().setPercebemDoMundo(percebem)}
                    />
                  )}
                </>
              )
            }
            // ESTADO DO MUNDO: "Depende do estado" do elemento aberto no painel —
            // é daqui que a regra `porEstado` nasce, sem editar o map.json à mão.
            {...propsDosEstadosNoPainel({ adventure, activeSceneId, selectedPin, roomPlayers, amarrarAoEstado, selectedWall, selectedConcealZone, selectedLight, selectedToken, rotinasAndando })}
            regionSplit={
              selectedRegion?.room === undefined
                ? undefined
                : { split: selectedRegion.split, onChange: (split) => useMapStore.getState().setRegionSplit(selectedRegion.id, split) }
            }
            // "É água": só fora do continente, onde tira a região do relevo (`regioesDaTerra`).
            regionAgua={
              selectedRegion === null || isContinente(map)
                ? undefined
                : { agua: selectedRegion.agua === true, onAguaChange: (agua) => useMapStore.getState().setRegionAgua(selectedRegion.id, agua) }
            }
            perigoDaSala={
              selectedRegion?.room === undefined ? undefined : (
                <PerigoDaSalaControls
                  map={map}
                  salaId={selectedRegion.id}
                  onPor={(tipo) => useMapStore.getState().porPerigoNaSala(selectedRegion.id, tipo)}
                  onAvancar={(perigoId) => useMapStore.getState().avancarPerigo(perigoId)}
                  onApagar={(perigoId) => useMapStore.getState().apagarPerigo(perigoId)}
                />
              )
            }
            // A SALA QUE INUNDA (6a): a água que sobe na sala, com tempo, até onde e limiar.
            enchenteDaSala={
              selectedRegion?.room === undefined ? undefined : (
                <EnchenteDaSalaControls
                  aguas={map.aguas}
                  salaId={selectedRegion.id}
                  onPor={() => useMapStore.getState().porEnchenteNaSala(selectedRegion.id)}
                  onMudar={(aguaId, mudanca, juntar) => useMapStore.getState().mudarEnchente(aguaId, mudanca, juntar)}
                  onCor={(aguaId, cor, corPronta, juntar) => useMapStore.getState().mudarAgua(aguaId, { cor, corPronta }, juntar)}
                  onComecar={(aguaId) => useMapStore.getState().comecarEnchente(aguaId)}
                  onPausar={(aguaId) => useMapStore.getState().pausarEnchente(aguaId)}
                  onEsvaziar={(aguaId) => useMapStore.getState().esvaziarEnchente(aguaId)}
                  onTirar={(aguaId) => useMapStore.getState().tirarEnchente(aguaId)}
                />
              )
            }
            // PLATAFORMAS (mecânica 3b): o elevador da sala, que sobe e desce entre os pisos com quem está em cima.
            plataformaDaSala={
              selectedRegion?.room === undefined ? undefined : (
                <PlataformaDaSalaControls
                  plataformas={map.plataformas}
                  salaId={selectedRegion.id}
                  grid={map.grid}
                  onPor={() => useMapStore.getState().porPlataformaNaSala(selectedRegion.id, nomeForaDaPlataforma)}
                  onMudar={(id, mudanca, juntar) => useMapStore.getState().mudarPlataforma(id, mudanca, juntar)}
                  onAcionar={(id, sentido) => useMapStore.getState().acionarPlataforma(id, sentido)}
                  onTirar={(id) => useMapStore.getState().tirarPlataforma(id)}
                />
              )
            }
            nesteMapa={{ map, onIr: goToMapObject }}
            variantes={variantBindings}
            foraDoMapa={
              // O livro fica na página Cena, com a lista à vista: a peça escolhida abriria a Ficha a cada linha.
              <FichaForaDoMapa
                map={map}
                onIr={(conjunto) => {
                  marcarSelecaoDoAcervo()
                  irAoConjunto(conjunto)
                }}
                onTrazer={(itens) => {
                  marcarSelecaoDoAcervo()
                  trazerEMostrar(itens)
                }}
              />
            }
            objects={
              <>
                <MapObjectsSection
                  map={map}
                  currentKey={currentMapObjectKey}
                  onGoTo={goToMapObject}
                  searchRequest={objectSearchRequest}
                  otherScenes={otherSceneSources}
                  onGoToOther={(hit) => void irAoAchado(hit)}
                  // "Mandar ficha para cá" só com a sala aberta: sem sala não há jogador para mandar.
                  senders={room === null ? undefined : sendCandidates(partyMembers(roomPlayers, roomPanelWorld()))}
                  onSendHere={(playerId, target) => {
                    const bridge = hostBridgeRef.current
                    if (bridge === null) return { ok: false, mensagem: 'A mesa online não está aberta.' }
                    return mandarFichaPara(playerId, target, bridge)
                  }}
                />
                {/* BILHETE NO LUGAR: reler e apagar a marca de um jogador depois que o aviso some. */}
                <MarcasDaCena marcas={map.marcas ?? []} onApagar={hostPlayerChanges.removeMark} />
                <PlaceTreeSection regions={map.regions} currentId={selectedRegion?.id ?? null} onFrame={framePlace} />
              </>
            }
            mapName={map.name}
            mapWidth={map.width}
            mapHeight={map.height}
            mapGrid={Math.round(map.grid)}
            {...propsDaCenaNoPainel({ map, activeSceneId, periodoAtual, liveSliderChange, setConfiguringSecao, setConfiguringSceneId, filtroFaccoes, legendaFaccoes })}
            activeTool={activeTool}
            groups={propertyGroups}
            {...propsDoDesenhoNoPainel({ activeTool, selectedDrawing, selectedTextLabel, selectedRegion, liveSliderChange, drawCap, drawDash, regionFillEnabled, drawColor, drawWidth, drawFilled, drawFillAlpha, drawFontSize, drawFontFamily, pathColor, pathWidthCells })}
            // PAREDES AO REDOR: as do desenho selecionado e, se uma parede
            // presa ficar selecionada, o aviso no lugar dos controles dela.
            paredesAoRedor={paredesAoRedorDoPainel(map, selectedDrawing, ACOES_DAS_PAREDES_AO_REDOR)}
            paredePresa={avisoDaParedePresa(map, selectedWall, ACOES_DAS_PAREDES_AO_REDOR)}
            // Onda 4, item 24 — resumo de grupo só aparece com 2+ itens: com
            // exatamente 1, o painel de propriedade do item já cobre (ver
            // singleSelection acima); mostrar os dois ao mesmo tempo pra 1
            // item seria redundante. `onClear` limpa o conjunto inteiro.
            areaSelection={{
              selection: selection.length > 1 ? selectionToAreaSelection(selection) : null,
              onClear: () => setSelection(EMPTY_SELECTION),
              grouped: isSingleGroup(mapGroups, selection),
              onGroup: () => useMapStore.getState().groupSelected(),
              onUngroup: () => useMapStore.getState().ungroupSelected(),
            }}
            alignDistribute={{
              count: alignableCount,
              onAlign: (edge) => useMapStore.getState().alignSelection(edge),
              onDistribute: (axis) => useMapStore.getState().distributeSelection(axis),
            }}
            grid={gridControls}
            layers={{
              camadas: map,
              counts: contarItensPorCamada(map),
              onToggleLayer: toggleLayerVisibility,
              onTogglePlayers: alternarOlhoDosJogadores,
              onToggleLock: toggleLayerLock,
              onOpacity: definirOpacidadeDaCamada,
              modelo: acoesDoModeloDeCamadas,
            }}
            selection={{
              // SelectionControls (Onda 4, item 24) só precisa de um resumo:
              // `kind` do primeiro item (só importa quando count === 1) +
              // quantos itens no total. `null` = seleção vazia (botão desabilita).
              selection: selection.length > 0 ? { kind: selection[0].kind, count: selection.length } : null,
              // "Oculto para jogadores" em lote: só com 2+ itens (um item só
              // tem o próprio toggle no painel dele).
              secret: selectionSecret === null ? undefined : { ...selectionSecret, onChange: setSelectionSecret },
              defaultTokenName: mapFactory.nextTokenName(map.tokens),
              onAddToken: handleAddToken,
              onRemoveSelected: removeSelected,
            }}
            {...propsDaParedeNoPainel({ map, selectedWall, doorKind, doorMode, wallKind, wallThickness, wallLineStyle, wallMaterial, wallAcabamento, wallFeitio })}
            {...propsDoObjetoNoPainel(selectedProp)}
            {...propsDaFichaNoPainel({
              map,
              currentMapPath,
              selectedToken,
              selectedTokenCarry,
              updateToken,
              setTokenImage,
              setLightAttachment,
              setSelection,
              handleChangeTokenImage,
              handleTokenImageBlob,
              handleSaveTokenToLibrary,
              roomPanelWorld,
              room,
              hostBridgeRef,
              mochilaQueAcende,
              acenderItemDaFicha,
              patrulhasAndando,
              pontoDaPatrulhaAberto,
              secretRevealFor,
              temRpg,
              personagensEmUso,
            })}
            {...propsDaRegiaoNoPainel({ map, selectedRegion, activeTool, roomFillColor, regionFillColor, regionFillPattern, regionStrokeWidth, regionStrokeJoin, conveyorRadii, legendaFaccoes, liveSliderChange, avancarEsteiras })}
            {...propsDoSegredoNoPainel({ selectedRegion, selectedStair, selectedDrawing, selectedPin, selectedConcealZone, room, roomPlayers, roomPanelWorld, pinAudiences, hostBridgeRef, secretRevealFor, revealBrushMode, revealBrushWidth })}
            pin={propsDoPino({
              selectedPin,
              pinKind,
              room,
              roomPlayers,
              gatherListFor,
              handleGather,
              roomPanelWorld,
              handleShowPinNow,
              setSelection,
              map,
              adventure,
              activeSceneId,
              sceneCache,
              currentMapPath,
              handleTravelPin,
              handleChoosePinImage,
              handlePinImageBlob,
              conveyorRadii,
              avancarEsteiras,
              minigamePanel,
            })}
            pinIcon={propsDoIconeDoPino(selectedPin, pinIcon)}
            pinSelected={selectedPin !== null}
            {...propsDoAcervoNoPainel({ acervoItens, acervoPastas, acervoAviso, acervoPodeOrganizar, fichasDoAcervo, marcarSelecaoDoAcervo, acervo, roomPanelWorld, personagensEmUso, aplicarItensDoMestre })}
            {...propsDaLuzNoPainel({ map, selectedLight, activeTool, liveSliderChange })}
            {...propsDaEscadaNoPainel({ map, selectedStair, liveSliderChange, cena: { adventure, activeSceneId, cache: sceneCache }, pisoAtivo })}
            {...propsDoChaoNoPainel({ map, polygonSides, selectedFloorPiece, selectedFloorIndex, pincelNasCamadas })}
          />
          <PaginaJogos
            painelDoDesafio={(desafio) => minigamePanel(desafio, (patch) => useMapStore.getState().updateDesafio(desafio.id, patch))}
            aoVivo={sessoesAoVivo({ danca, pescas, tiros, fogo, bolha, alavanca, puzzles, mapaId: map.id })}
          />
          {paginasDoPreludio !== undefined && <RoteiroNoLivro aoAbrirNaMesa={abrirNaMesaPeloRoteiro} />}
      </LivroDoMestre>
  )
}
