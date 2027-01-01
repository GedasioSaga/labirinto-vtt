import type { ComponentProps, Dispatch, ReactNode, RefObject, SetStateAction } from 'react'
import { AbrirAMesaDaBatalha, MenuDaVezSobPedido, TelaDaBatalhaNoApp } from '../batalhaJanela/TelaDaBatalhaNoApp'
import { AvisoDaRotina } from '../components/AvisoDaRotina'
import { EfeitosDoMestre, ReacaoDoMestreNoCentro } from '../components/batalha/BatalhaDoMestre'
import { QuedaDoMestreNoCentro } from '../components/batalha/QuedasDoMestre'
import { escolherCasaDoMestre } from '../components/batalha/colocacaoDoMestre'
import { tremer } from '../components/batalha/EfeitosDaBatalha'
import { FaixaDoMestre } from '../components/batalha/FaixaDoMestre'
import { AvisoDaColocacao } from '../components/batalha/InvocacoesDoMestre'
import { AvisoDoFalo, LegendaDaGente } from '../components/gente/GenteNoMapa'
import { LigarAoEventoNoMapa } from '../components/aoAcionar/LigarAoEventoNoMapa'
import { CartaoDosGuardas, soltarDoMenu } from '../components/vida/CartaoDosGuardas'
import { SonsDaMesaNoMapa } from '../components/SonsDaMesaNoMapa'
import { consultaDoMestre, escolherFichaDoMestre, guardarConsultaDoMestre } from '../components/batalha/miraDoMestre'
import { BotaoDaVisaoDosJogadores } from '../components/BotaoDaVisaoDosJogadores'
import { CamadaDeRolagens } from '../components/dados3d/CamadaDeRolagens'
import { DesempateDoMestre } from '../components/dados3d/DesempateDoMestre'
import { EfeitosDoMestreDBT } from '../components/dbt/batalha/EfeitosDBT'
import { FaixaDoMestreDBT } from '../components/dbt/batalha/FaixaDoMestreDBT'
import { escolherFichaDoMestreDBT } from '../components/dbt/batalha/miraDBT'
import { PaginaDaBatalhaDBT } from '../components/dbt/batalha/PaginaDaBatalhaDBT'
import { DiceDock } from '../components/DiceDock'
import { ExportImageDialog } from '../components/ExportImageDialog'
import { ComSaida } from '../components/grimorio/ComSaida'
import { ChipDaCena } from '../components/livro/ChipDaCena'
import { AvisoDosNpcs, LivroDaMesa } from '../components/livro/LivroDaMesa'
import { PaginaDaBatalha } from '../components/livro/PaginaDaBatalha'
import { PaginaMesa } from '../components/livro/PaginaMesa'
import { TopoDaSala } from '../components/livro/TopoDaSala'
import { OpenRoom } from '../components/painelDaSala/AbrirSala'
import { AtalhoDoCronometro, VigiaDoCronometro } from './cronometroDoMestre'
import { VigiaDaLava } from './vigiaDaLava'
import { VigiaDasPocas } from './vigiaDasPocas'
import { VigiaDosRastros } from './vigiaDosRastros'
import { VigiaDaViagem } from './vigiaDaViagem'
import { ConsoleDoTrem } from '../components/ferrovia/ConsoleDoTrem'
import { VigiaDosTrens } from './vigiaDosTrens'
import { AreasDeRaiosNoMapa } from '../components/atmosfera/AreasDeRaiosNoMapa'
import { ConjuntoNoMapa } from '../components/conjunto/ConjuntoNoMapa'
import { LugarInteiroNoMapa } from '../components/lugares/LugarInteiroNoMapa'
import { SombraDoLugarNoMapa } from '../components/lugares/SombraDoLugarNoMapa'
import { BarraNoEditor, ConstrutorNoMapa } from '../components/construtor/naTelaDoEditor'
import { BarrinhaDaForma } from '../components/relevo/BarrinhaDaForma'
import { BarrinhaDaParte } from '../components/caverna/BarrinhaDaParte'
import { BarrinhaDaMancha } from '../components/manchas/BarrinhaDaMancha'
import { BarrinhaDaSolta } from '../components/soltas/BarrinhaDaSolta'
import { CanhaoNoEditor } from './canhaoNoEditor'
import { CassinoNoEditor } from './cassinoNoEditor'
import { LojaNoEditor } from './lojaNoEditor'
import { BarraDoLugarNoEditor, BarraDoMundoNoEditor, MapaDoMundoNoEditor, ZoomDoMundoNoEditor } from './mundoNoEditor'
import { DetectorNoEditor } from './detectorNoEditor'
import { AlcaDaAlturaNoEditor } from './alcaDaAlturaNoEditor'
import { EcoNoEditor } from './ecoNoEditor'
import { VigiaDaFeira } from './vigiaDaFeira'
import { VigiaDoGas } from './vigiaDoGas'
import { VigiaDaPassagem } from './vigiaDaPassagem'
import { VigiaDaPlaca } from './vigiaDaPlaca'
import { ruidoDoMestre, VigiaDosJogadoresDaVida } from './vidaNoEditor'
import type { useFichaAFrente } from '../components/livro/useFichaAFrente'
import { MundoDoLivro } from '../components/livros/MundoDoLivro'
import type { ChatUnread } from '../components/MasterChatPanel'
import { BotaoDoLivroDeRegras } from '../components/PersonagensSection'
import { PisoHud } from '../components/PisoHud'
import { RoomPanel, type RoomPanelProps } from '../components/RoomPanel'
import { RpgDialogs } from '../components/RpgDialogs'
import { SceneOverviewDialog } from '../components/SceneOverview'
import { ShortcutsDialog } from '../components/ShortcutsDialog'
import { TokenContextMenu } from '../components/TokenContextMenu'
import { Toolbar } from '../components/Toolbar'
import { TurnoForaDaBatalha } from '../components/TurnoForaDaBatalha'
import { ZoomHud } from '../components/ZoomHud'
import { estaCongelada } from '../lib/congelar'
import type { GridAlignResult } from '../lib/gridAlign'
import { contarPedindo } from '../lib/grupoPorCena'
import { PAUSE_NPCS_SHORTCUT } from '../lib/keymap'
import { fundoTrazSegredo, type MapImageExporter } from '../lib/mapImageExport'
import { PixiCanvas } from '../pixi/PixiCanvas'
import type { Bounds } from '../pixi/world'
import { BotaoDoPreludioAoLado, PreludioAoLado } from '../preludio/aoLado/PreludioAoLado'
import { ParaPosicionarNoEditor } from '../preludio/mesa/ParaPosicionarNoEditor'
import { sceneMaps } from '../stores/adventureStore'
import type { AdventureState } from '../stores/aventura/estado'
import type { MapStoreState } from '../stores/mapa/estado'
import { useMapStore } from '../stores/mapStore'
import { registrarFabricanteDeMiniatura } from '../stores/miniaturasDasCenas'
import { consertarNaAventura } from '../stores/revisaoAventura'
import { useMundoDoLivroStore } from '../stores/mundoDoLivroStore'
import { useNoiseStore } from '../stores/noiseStore'
import { alternarPausaDosNpcs } from '../stores/npcsAndando'
import type { Token } from '../types/map'
import type { DrawingTool } from '../types/tools'
import type { AcoesDoArquivo, EstadoDaExportacao } from './arquivoDoEditor'
import type { AcoesDasCenas } from './cenasDoEditor'
import { renderSceneSettings, type ContextoDaConfiguracaoDaCena } from './configuracaoDaCena'
import { livroDoMestreNoEditor, type ContextoDoLivroDoMestre } from './livroDoMestreNoEditor'
import type { AcoesDaSala } from './salaDoEditor'
import { secaoDasCenas, type ContextoDaSecaoDasCenas } from './secaoDasCenasDoApp'
import type { BatalhaNaCenaAberta } from './useBatalhaNaCenaAberta'
import type { useMesaDaBatalhaNoEditor } from './useMesaDaBatalhaNoEditor'
import { BarraDoMestre } from '../components/barraDoMestre/BarraDoMestre'
import { AvisoDaPuxadaNoMapa } from '../components/puxar/AvisoDaPuxadaNoMapa'
import { PuxarTela } from '../components/puxar/PuxarTela'
import { JanelasDaMesaNoEditor } from '../janelasDaMesa/JanelasDaMesaNoEditor'
import { puxarNasPontes } from './puxarNasPontes'
import { AcoesDosPinosNoEditor, BandejaNoEditor, CartaoNoEditor, type PonteDosPinos } from './pinosNoEditor'
import { VigiaDasAreas } from './vigiaDasAreas'

/** O menu do clique direito num token de jogador, em px da caixa do canvas. */
export interface MenuDoTokenAberto {
  tokenId: string
  x: number
  y: number
}

/** O que a tela do editor lê do App: os dois livros, as cenas, a batalha da cena aberta e o resto da tela. */
export type ContextoDaTelaDoEditor = ContextoDoLivroDoMestre &
  Pick<PonteDosPinos, 'visaoDeTeste'> &
  Omit<ContextoDaSecaoDasCenas, 'consertarNaAventura'> &
  ContextoDaConfiguracaoDaCena &
  Pick<
    BatalhaNaCenaAberta,
    | 'chaveDaCenaAberta'
    | 'batalhaNaCenaAberta'
    | 'batalhaDBTNaCenaAberta'
    | 'vezTokenId'
    | 'esperandoNaBatalha'
    | 'judgeNaCenaAberta'
    | 'gestoDoJudge'
    | 'fotoDaForma'
    | 'selosNasFichas'
    | 'soltarJudge'
    | 'miraDoMestreLigada'
    | 'miraDBTLigada'
    | 'batalhaDBTNaTela'
    | 'paginaDaBatalhaDBT'
    | 'judgeDBT'
  > &
  Pick<ReturnType<typeof useMesaDaBatalhaNoEditor>, 'mestreEmBatalha' | 'lugarDaMesa' | 'mesaAVista' | 'colocandoInvocado'> &
  Pick<MapStoreState, 'updateToken' | 'lastDrawingTool'> &
  Pick<AcoesDasCenas, 'handleGoBack'> &
  Pick<AcoesDaSala, 'chatDaMesa'> &
  Pick<AcoesDoArquivo, 'handleExportImage'> & {
    rightOpen: boolean
    setRightOpen: (aberto: boolean) => void
    editorRootRef: RefObject<HTMLDivElement | null>
    canvasHostRef: RefObject<HTMLDivElement | null>
    editorTopRef: RefObject<HTMLDivElement | null>
    editorBaseRef: RefObject<HTMLDivElement | null>
    rightColumnRef: RefObject<HTMLElement | null>
    toastStack: ReactNode
    apertarNoMapa: ReturnType<typeof useFichaAFrente>['apertarNoMapa']
    gridAlignPreview: GridAlignResult | null
    setBackgroundImageSize: Dispatch<SetStateAction<{ width: number; height: number } | null>>
    resetZoomRequest: number
    setResetZoomRequest: Dispatch<SetStateAction<number>>
    sceneCameraRequest: AdventureState['cameraRequest']
    canvasObstacles: () => Bounds[]
    tokenMenu: MenuDoTokenAberto | null
    setTokenMenu: Dispatch<SetStateAction<MenuDoTokenAberto | null>>
    tokenDoMenu: Token | undefined
    jogadoresDoMenu: { playerId: string; name: string }[]
    closeTokenMenu: () => void
    imageExporterRef: RefObject<MapImageExporter | null>
    esperasDoMapaRef: RefObject<(() => void)[]>
    fantasmaDaVisao: ComponentProps<typeof PixiCanvas>['fantasmaDeTeste']
    fichaDoFantasma: ComponentProps<typeof PixiCanvas>['fichaDoFantasma']
    canGoBackToScene: boolean
    cenasExpandidas: boolean
    setCenasExpandidas: Dispatch<SetStateAction<boolean>>
    sala: RoomPanelProps | undefined
    armarPelaBarra: (tool: DrawingTool) => void
    chatUnread: ChatUnread
    algumNpcAndando: boolean
    npcsPausados: boolean
    configuringSceneId: string | null
    mapaTemPisos: boolean
    mundoNoEditor: boolean
    garantirAventuraDoMapa: ComponentProps<typeof RpgDialogs>['garantirAventura']
    exportImageState: EstadoDaExportacao
    diceRolls: ComponentProps<typeof DiceDock>['rolls']
  }

/**
 * A TELA DO EDITOR: o canvas e o que flutua sobre ele, o chip da cena, a barra
 * de ferramentas, os dois livros e as janelas. Saiu do App como estava (a
 * mesma árvore, as mesmas props, lidas do App a cada render); o estado e os
 * efeitos continuam no App.
 */
export function telaDoEditor(ctx: ContextoDaTelaDoEditor) {
  const {
    rightOpen, lugarDaMesa, mesaAVista, editorRootRef, toastStack, colocandoInvocado, canvasHostRef, apertarNoMapa, gridAlignPreview, batalhaNaCenaAberta,
    batalhaDBTNaCenaAberta, vezTokenId, judgeNaCenaAberta, batalhaDBTNaTela, judgeDBT, gestoDoJudge, soltarJudge, fotoDaForma, selosNasFichas, setBackgroundImageSize,
    resetZoomRequest, sceneCameraRequest, canvasObstacles, handleTravelPin, roomPlayers, setTokenMenu, hostBridgeRef, handleAddToken, setShortcutsOpen, imageExporterRef,
    esperasDoMapaRef, fantasmaDaVisao, fichaDoFantasma, miraDoMestreLigada, miraDBTLigada, chaveDaCenaAberta, tokenMenu, tokenDoMenu, jogadoresDoMenu, updateToken, room,
    closeTokenMenu, editorTopRef, scenesPanel, handleSelectScene, canGoBackToScene, handleGoBack, setCenasExpandidas, sala, editorBaseRef, activeTool,
    armarPelaBarra, lastDrawingTool, variantBindings, mestreEmBatalha, setRightOpen, rightColumnRef, chatUnread, algumNpcAndando, npcsPausados, chatDaMesa,
    paginaDaBatalhaDBT, map, adventure, esperandoNaBatalha, activeSceneId, sceneCache, pisoAtivo, handleCreateScene, handleCriarMundo, scenePeople, waitingSince, notificarPontes,
    handleDuplicateScene, handleDeleteScene, sceneAlarm, setSceneAlarm, soarAlarme, pausedScenes, handleToggleScenePause, setConfiguringSceneId, configuringSceneId,
    andarDaCena, configuringSecao, setConfiguringSecao, setSceneVisionCells, setSceneDark, setSceneOffFloor, setMapSize, setTipoDeMapa, setWorldMap, setRelevo,
    setNomesDosLugares, setNuvens, definirTemaDoAndar, usarTemaDoAndarEmTodos, cenasExpandidas, setResetZoomRequest, mapaTemPisos, shortcutsOpen, mundoNoEditor,
    aplicarItensDoMestre, garantirAventuraDoMapa, exportImageState, handleExportImage, setExportImageState, diceRolls,
    paginasDoPreludio, abrirNaMesaPeloRoteiro, currentMapPath,
  } = ctx
  /**
   * "Pausar NPCs": congela rotina e patrulha andando para o mestre narrar. Na
   * barra de cima (fora do fluxo dela, para não pular de lugar quando aparece)
   * com o livro da mesa recolhido; aberto, ele mora no alto da página Grupo
   * (`AvisoDosNpcs`) e no "Mais da sala".
   */
  const npcsPauseButton = (): ReactNode =>
    algumNpcAndando && (
      <button
        type="button"
        className="lb-btn lb-npcs-pausa"
        aria-pressed={npcsPausados}
        aria-keyshortcuts={PAUSE_NPCS_SHORTCUT}
        title={`${npcsPausados ? 'Retomar' : 'Pausar'} os NPCs que andam sozinhos (${PAUSE_NPCS_SHORTCUT})`}
        onClick={alternarPausaDosNpcs}
      >
        {npcsPausados ? 'Retomar NPCs' : 'Pausar NPCs'}
      </button>
    )
  const comPreludioAoLado = paginasDoPreludio !== undefined
  const emMundo = map.mundo !== undefined
  const pausaNoAlto = (!rightOpen || sala === undefined) && npcsPauseButton()
  return (
    <div
      className="lb-editor"
      ref={editorRootRef}
      data-coldir={rightOpen ? 'aberta' : 'escondida'}
      data-mesa={lugarDaMesa === 'doca' ? 'doca' : undefined}
      data-batalha={mesaAVista ? 'mestre' : undefined}
    >
      {/* Os avisos vêm PRIMEIRO no DOM, antes do trilho. A posição na tela é do
          CSS (absoluto, z-index 30), mas a ordem do texto conta: com os avisos
          depois do painel Grupo, o texto do editor lia "Bruno … Ana quer passar
          por …" e uma busca pela frase do pedido de Bruno achava o editor
          inteiro depois de o pedido dele já ter sido respondido. Primeiro no
          DOM também põe os avisos que esperam resposta no começo do Tab. */}
      {toastStack}
      {/* Em captura, antes do mapa: o gesto que seleciona traz a Ficha animada (`useFichaAFrente`). */}
      <div
        className={colocandoInvocado ? 'lb-editor__canvas lb-editor__canvas--colocando' : 'lb-editor__canvas'}
        ref={canvasHostRef}
        onPointerDownCapture={(event) => apertarNoMapa(event)}
      >
        <PixiCanvas
          gridAlignPreview={gridAlignPreview}
          batalhaLigada={batalhaNaCenaAberta || batalhaDBTNaCenaAberta}
          vezTokenId={vezTokenId}
          // BATALHA DBT: o Judge Dragon Ball no lugar do One Piece (a DBT não tem fila de gestos do Judge).
          judge={judgeNaCenaAberta ?? (batalhaDBTNaTela ? judgeDBT.judge : null)}
          gestoDoJudge={gestoDoJudge}
          onJudgeSolto={batalhaDBTNaTela ? judgeDBT.soltar : soltarJudge}
          fotoDaForma={fotoDaForma}
          selosNasFichas={selosNasFichas}
          onBackgroundImageSizeChange={setBackgroundImageSize}
          resetZoomRequest={resetZoomRequest}
          cameraRequest={sceneCameraRequest}
          focusObstacles={canvasObstacles}
          onTravelPin={handleTravelPin}
          menuDoToken={{
            // Só o token que um jogador da sala controla tem o menu; nos outros fica o de sempre.
            tem: (tokenId) => roomPlayers.some((player) => player.tokenIds.includes(tokenId)),
            abrir: (tokenId, x, y) => setTokenMenu({ tokenId, x, y }),
          }}
          onLaserMove={(x, y) => hostBridgeRef.current?.laserMove(x, y)}
          // Sala fechada: o ruído não sai aos jogadores e o aviso diz por quê; numa cena com vida, os NPCs ouvem igual (R3.3).
          onNoise={(x, y) => ruidoDoMestre({ x, y, alcance: useNoiseStore.getState().rangeCells, bridge: hostBridgeRef.current, jogadores: roomPlayers })}
          onPlaceToken={handleAddToken}
          onShowShortcuts={() => setShortcutsOpen(true)}
          onImageExporterChange={(exporter) => {
            imageExporterRef.current = exporter
            if (exporter !== null) for (const seguir of esperasDoMapaRef.current.splice(0)) seguir()
          }}
          // MINIATURAS DA LISTA DE CENAS: pintadas por este canvas, guardadas e enfileiradas em `stores/miniaturasDasCenas.ts`.
          aoMudarFabricanteDeMiniatura={registrarFabricanteDeMiniatura}
          fantasmaDeTeste={fantasmaDaVisao}
          fichaDoFantasma={fichaDoFantasma}
          // BATALHA F2 (S4): a posição das fichas para os efeitos e a mira; "Escolher no mapa" ligado na aba Batalha = o clique mira.
          onFichaNaTela={guardarConsultaDoMestre}
          // BATALHA DBT: a mira do painel Dragon Ball, só com a cena aberta numa batalha DBT (a cena nunca está nas duas).
          aoEscolherFicha={
            miraDoMestreLigada && batalhaNaCenaAberta ? escolherFichaDoMestre : miraDBTLigada && batalhaDBTNaTela ? escolherFichaDoMestreDBT : undefined
          }
          aoEscolherCasa={colocandoInvocado ? escolherCasaDoMestre : undefined}
        />
        {/* BATALHA F2 (S5, S8): corte do golpe, d20, número do dano; o tremor mexe no invólucro do canvas. */}
        {batalhaNaCenaAberta && <EfeitosDoMestre sceneKey={chaveDaCenaAberta} onTremor={() => tremer(canvasHostRef.current)} />}
        {/* DADOS 3D, E9: o desempate de iniciativa na mesa 3D, só do mestre. Fora do `batalhaNaCenaAberta` de propósito: o
            Iniciar cria a batalha já com os d20 gravados, e quem nasce junto com ela os veria como "já estavam lá". */}
        <DesempateDoMestre sceneKey={chaveDaCenaAberta} />
        {/* BATALHA (pedido de 09/11, item 5): a vez do NPC no menu do centro, o mesmo do jogador. */}
        {/* Com a mesa à vista, o menu do centro só abre quando ela pede (o golpe que pede escolha a mais). */}
        {batalhaNaCenaAberta && <MenuDaVezSobPedido sceneKey={chaveDaCenaAberta} mesaAVista={mesaAVista} />}
        {/* BATALHA (pedido de 10/11): a carta REAÇÃO dos NPCs no centro do campo, na frente do menu da vez. */}
        {batalhaNaCenaAberta && <ReacaoDoMestreNoCentro sceneKey={chaveDaCenaAberta} />}
        {/* A peça "De pé": o NPC que caiu a 0 pergunta ao mestre no meio do mapa. */}
        {batalhaNaCenaAberta && <QuedaDoMestreNoCentro sceneKey={chaveDaCenaAberta} />}
        {/* BATALHA DBT: golpe, dano, Ki, forma e condição sobre o mapa, só na batalha Dragon Ball da cena aberta. */}
        {batalhaDBTNaTela && <EfeitosDoMestreDBT sceneKey={chaveDaCenaAberta} consulta={consultaDoMestre} />}
        {/* INVOCAÇÃO F3: "Clique na casa onde o Lobo nasce", com o Cancelar (Esc). */}
        {colocandoInvocado && <AvisoDaColocacao />}
        {/* ROTINA DE NPC (R1.2 e R1.4): o "Falo com aquele ali" armado (Esc cancela) e a legenda de 3 linhas. */}
        <AvisoDoFalo />
        <AvisoDaPuxadaNoMapa />
        {/* AUTOMAÇÃO (fatia d1): o "Ligar a um evento" armado (Esc cancela) e o menu de frases junto do alvo. */}
        <LigarAoEventoNoMapa />
        <LegendaDaGente />
        {/* ROTINA DE NPC (R4.2): o cartão dos guardas (alcance, presa, caçada), no canto de cima à esquerda. */}
        <CartaoDosGuardas />
        {/* SOM PELA PORTA: as pausas da cena e das salas em cima do mapa, e o que sai e o que fica embaixo dele. */}
        <SonsDaMesaNoMapa fichasDosJogadores={roomPlayers.flatMap((player) => player.tokenIds)} />
        {/* Fechado, o menu ainda sai em 120 ms com os rótulos de quando fechou (`ComSaida`). */}
        <ComSaida>
        {tokenMenu !== null && tokenDoMenu !== undefined && jogadoresDoMenu.length > 0 && (
          <TokenContextMenu
            // Outro token (ou o mesmo de novo) remonta o menu, e o foco volta ao primeiro item.
            key={`${tokenMenu.tokenId}-${tokenMenu.x}-${tokenMenu.y}`}
            tokenId={tokenDoMenu.id}
            tokenName={tokenDoMenu.name}
            x={tokenMenu.x}
            y={tokenMenu.y}
            congelado={estaCongelada(tokenDoMenu)}
            // O mesmo caminho do "Congelar" do painel do token: Ctrl+Z desfaz, e o jogador recebe o floco no broadcast.
            onCongelar={(congelado) => updateToken(tokenDoMenu.id, { congelado })}
            jogadores={jogadoresDoMenu}
            // O "Recado" do Grupo, só para ele: sem sala não há quem leia.
            onMensagem={room === null ? undefined : (playerId, text) => hostBridgeRef.current?.playerNote(playerId, text) ?? null}
            soltar={soltarDoMenu(tokenDoMenu.id, tokenDoMenu.name)}
            onClose={closeTokenMenu}
          />
        )}
        </ComSaida>
        {/* MAPA DO MUNDO: a folha do continente ou do planeta, por cima do canvas, com a barra, o zoom e as páginas dela. */}
        {emMundo && <MapaDoMundoNoEditor key={map.id} obstaculos={canvasObstacles} soarAlarme={soarAlarme} />}
      </div>

      <div className="lb-editor__top" ref={editorTopRef}>
        {/* CHIP DA CENA (fatia 3): Voltar, o nome da cena aberta e o menu de cenas, acima da barra. */}
        <ChipDaCena
          cenas={scenesPanel}
          onTrocar={handleSelectScene}
          onVoltar={canGoBackToScene ? handleGoBack : undefined}
          onVerTodas={() => setCenasExpandidas(true)}
        />
        <BarraDoLugarNoEditor ponte={hostBridgeRef} salaAberta={room !== null} />
        {/* BATALHA F1: a faixa da ordem dos turnos, abaixo do chip, só com a batalha ligada na cena aberta. */}
        {/* Com a mesa à vista a ordem mora nela: as faixas ficam montadas (elas arrumam a cena) e escondidas (mesaDaBatalha.css). */}
        <div className="mb-faixas">
          {batalhaNaCenaAberta && <FaixaDoMestre sceneKey={chaveDaCenaAberta} />}
          {/* BATALHA DBT: a faixa da ordem Dragon Ball no mesmo lugar, só na batalha DBT da cena aberta. */}
          {batalhaDBTNaTela && <FaixaDoMestreDBT sceneKey={chaveDaCenaAberta} />}
        </div>
        {/* PAUSA GERAL DOS NPCS: congela rotina e patrulha andando para o
            mestre narrar; fora do fluxo da barra, para ela não pular de lugar
            quando o botão aparece. */}
        {/* Com o livro da mesa aberto ele mora no alto da página Grupo (e no "Mais da sala"). No
            navegador puro, sem sala nem página Grupo, fica aqui também com o livro aberto. */}
        {/* PRELÚDIO AO LADO DO MAPA (P7): o botão mora no mesmo canto, em que o painel nasce; só com o Prelúdio ligado. */}
        {!comPreludioAoLado ? (
          pausaNoAlto
        ) : (
          <div className="lb-topo-direita">
            {pausaNoAlto}
            <BotaoDoPreludioAoLado />
          </div>
        )}
        {/* VISÃO DOS JOGADORES: só com a mesa online aberta (fora dela ninguém é dono de ficha). */}
        {room !== null && <BotaoDaVisaoDosJogadores />}
      </div>

      {/* BARRA DE FERRAMENTAS (fatia 6 do design consolidado): no pé do mapa, entre os dois livros. */}
      <div className="lb-editor__base" ref={editorBaseRef}>
        {/* BARRA DE ATALHOS (22/12/2026, item 45): em cima da de ferramentas, na mesma coluna. */}
        {/* BANDEJA DE PINOS: só com a ferramenta Pino na mão. */}
        {!emMundo && <BandejaNoEditor canvasRef={canvasHostRef} />}
        <BarraDoMestre irACena={handleSelectScene} rolar={room === null ? null : (pedido, escondida) => hostBridgeRef.current?.rollDice(pedido, escondida)} />
        {/* CONSTRUTOR DE CIDADE: a barra dele fica em cima da de ferramentas, enquanto o botão Cidade está na mão. */}
        {!emMundo && <BarraNoEditor />}
        {emMundo ? <BarraDoMundoNoEditor /> : <Toolbar activeTool={activeTool} onSelectTool={armarPelaBarra} lastDrawingTool={lastDrawingTool} variantBindings={variantBindings} />}
      </div>

      {/* AVISO AO MESTRE (caminhos, F0): NPC andando sozinho parado por porta trancada. */}
      <AvisoDaRotina />

      {/* MESA DA BATALHA (protótipo aprovado em 19/11): encostada na direita do mapa durante a batalha. */}
      <TelaDaBatalhaNoApp emBatalha={mestreEmBatalha} />
      {/* PRELÚDIO AO LADO DO MAPA (P7): roteiro, quadro, fluxo e teia sem sair do mapa. Nada baixa antes da primeira abertura. */}
      {comPreludioAoLado && <PreludioAoLado aoAbrirNaMesa={abrirNaMesaPeloRoteiro} livroDaMesaAberto={rightOpen} abrirLivroDaMesa={setRightOpen} emBatalha={mestreEmBatalha} />}

      {/* LIVRO DO MESTRE (fatia 2 do design consolidado): a lombada com
          Ficha, Cena, Aventura e Acervo e o topo com as ações do mapa (a
          antiga barra de ações). Grupo, Chat, Cenas e Mesa moram no livro da mesa. */}
      <AcoesDosPinosNoEditor room={room} hostBridgeRef={hostBridgeRef} visaoDeTeste={ctx.visaoDeTeste}>
        {livroDoMestreNoEditor(ctx)}
      </AcoesDosPinosNoEditor>
      {/* PINO NOVO ABERTO: o cartão de papel preso a ele, e a tira de quando há vários escolhidos. */}
      <CartaoNoEditor canvasRef={canvasHostRef} obstaculos={canvasObstacles} aoEscolherImagem={(pinId) => void ctx.handleChoosePinImage(pinId)} />

      {/* LIVRO DA MESA (fatia 4 do design consolidado): a lombada com Grupo,
          Chat, Cenas e Mesa e o topo da Sala. Fora do Tauri não há sala
          possível: o livro fica só com as Cenas. */}
      <LivroDaMesa
        aberto={rightOpen}
        onAbertoChange={setRightOpen}
        obstaculoRef={rightColumnRef}
        pedidos={contarPedindo(roomPlayers, sala?.party?.members)}
        naoLidas={chatUnread}
        topo={
          sala === undefined ? undefined : (
            <>
              <TopoDaSala {...sala} npcs={algumNpcAndando ? { pausados: npcsPausados, onAlternar: alternarPausaDosNpcs } : undefined} />
              {/* CRONÔMETRO: o atalho no topo da sala (o painel abre num pop). */}
              <AtalhoDoCronometro cenaAberta={activeSceneId} estados={adventure?.estados ?? []} />
            </>
          )
        }
        grupo={
          sala === undefined ? undefined : (
            <>
              {/* Fase C: o "Passar turno" fora da batalha, no topo do Grupo (some com batalha na cena). */}
              <TurnoForaDaBatalha sceneKey={chaveDaCenaAberta} />
              {algumNpcAndando && <AvisoDosNpcs pausados={npcsPausados} onAlternar={alternarPausaDosNpcs} atalho={PAUSE_NPCS_SHORTCUT} />}
              <RoomPanel {...sala} />
            </>
          )
        }
        chat={sala === undefined ? undefined : chatDaMesa()}
        abrirSala={sala === undefined || sala.room !== null ? undefined : <OpenRoom convite savedTableNames={sala.savedTableNames} onStart={sala.onStart} />}
        mesa={
          sala === undefined ? undefined : (
            <PaginaMesa
              {...sala}
              livroDeRegras={<BotaoDoLivroDeRegras />}
              puxarTela={
                <PuxarTela
                  salaAberta={room !== null}
                  visaoAberta={sala.visaoDeJogador?.aberta === true}
                  onPuxar={(x, y, casas) =>
                    puxarNasPontes({ notificarPontes, ponteDaSala: hostBridgeRef.current, telasDaMesa: sala.table?.screens ?? 0 }, x, y, casas)
                  }
                />
              }
            />
          )
        }
        // BATALHA DBT: a página pelo motor do sistema da mesa; uma página só = um Shift+B só.
        // A batalha que a cena JÁ tem manda: nenhuma fica sem página para encerrar (a mesa trocou de sistema no meio).
        batalha={
          <>
            {/* Pedido de 18/11: a mesa da batalha própria, no meio do app ou numa janela à parte. */}
            {(batalhaNaCenaAberta || batalhaDBTNaCenaAberta) && <AbrirAMesaDaBatalha comMenuDoJogador={batalhaNaCenaAberta} />}
            {paginaDaBatalhaDBT ? (
              <PaginaDaBatalhaDBT sceneKey={chaveDaCenaAberta} gridShape={map.gridShape} aventuraId={adventure?.id ?? null} />
            ) : (
              <PaginaDaBatalha sceneKey={chaveDaCenaAberta} gridShape={map.gridShape} aventuraId={adventure?.id ?? null} />
            )}
          </>
        }
        // BATALHA F2 (S9, Q7): vez de NPC ou reação de NPC esperando acende o contador do marcador Batalha.
        esperandoNaBatalha={esperandoNaBatalha}
        cenas={
          secaoDasCenas({
            map,
            adventure,
            activeSceneId,
            sceneCache,
            pisoAtivo,
            scenesPanel,
            handleSelectScene,
            handleCreateScene,
            handleCriarMundo,
            scenePeople,
            waitingSince,
            room,
            roomPlayers,
            hostBridgeRef,
            notificarPontes,
            handleDuplicateScene,
            handleDeleteScene,
            sceneAlarm,
            setSceneAlarm,
            soarAlarme,
            pausedScenes,
            handleToggleScenePause,
            consertarNaAventura,
            setConfiguringSceneId,
          })
        }
      />
      {configuringSceneId !== null &&
        renderSceneSettings(
          {
            map,
            adventure,
            activeSceneId,
            sceneCache,
            pisoAtivo,
            scenesPanel,
            andarDaCena,
            configuringSecao,
            setConfiguringSceneId,
            setConfiguringSecao,
            setSceneVisionCells,
            setSceneDark,
            setSceneOffFloor,
            setMapSize,
            setTipoDeMapa,
            setWorldMap,
            setRelevo,
            setNomesDosLugares,
            setNuvens,
            definirTemaDoAndar,
            usarTemaDoAndarEmTodos,
          },
          configuringSceneId,
        )}
      {cenasExpandidas && (
        <SceneOverviewDialog
          expandida
          scenes={scenesPanel}
          maps={sceneMaps({ adventure, activeSceneId, cache: sceneCache }, map)}
          pisoAberto={pisoAtivo}
          onPick={(sceneId) => {
            setCenasExpandidas(false)
            if (scenesPanel.find((scene) => scene.id === sceneId)?.active === false) handleSelectScene(sceneId)
          }}
          onClose={() => setCenasExpandidas(false)}
        />
      )}

      {/* O HUD lê a escala da câmera direto da store: o zoom não re-renderiza o App. */}
      {emMundo ? <ZoomDoMundoNoEditor /> : <ZoomHud onReset={() => setResetZoomRequest((n) => n + 1)} />}
      {/* PISOS NA MESMA CENA: só aparece quando a cena tem pisos (ou o mestre já saiu do térreo) — mapa de um piso não ganha controle à toa. */}
      {!emMundo && (pisoAtivo !== 0 || mapaTemPisos) && (
        <PisoHud piso={pisoAtivo} andarDaCena={andarDaCena(activeSceneId, map)} onPisoChange={(piso) => useMapStore.getState().setPisoAtivo(piso)} />
      )}
      {shortcutsOpen && <ShortcutsDialog onClose={() => setShortcutsOpen(false)} />}
      {/* MUNDO DO LIVRO pelo atalho do livro do mestre: por cima do mapa; fechar volta a ele. Antes das janelas: a ficha aberta dele vem por cima. */}
      {mundoNoEditor && <MundoDoLivro onFechar={() => useMundoDoLivroStore.getState().fechar()} />}
      {/* Grade de sistemas de RPG e ficha de personagem: uma vez só, abertas pelo `rpgStore`. */}
      <RpgDialogs aplicarItens={aplicarItensDoMestre} garantirAventura={garantirAventuraDoMapa} />
      {exportImageState !== null && (
        <ExportImageDialog
          defaultGrid={map.showGrid}
          busy={exportImageState.busy}
          esperandoPecas={exportImageState.esperandoPecas === true}
          fundoComSegredo={pisoAtivo === 0 && fundoTrazSegredo(map)}
          error={exportImageState.error}
          onExport={(options) => void handleExportImage(options)}
          onClose={() => {
            if (!exportImageState.busy) setExportImageState(null)
          }}
        />
      )}
      {/* Dado rolado na sala: só com a sala aberta — sem mesa, não há quem veja a rolagem. */}
      {room !== null && <DiceDock rolls={diceRolls} onRoll={(request, hidden) => hostBridgeRef.current?.rollDice(request, hidden)} />}
      {/* A rolagem que chega rola em 3D no pé do mapa (E6 dos dados 3D); a escondida só existe nesta tela. */}
      {room !== null && <CamadaDeRolagens rolls={diceRolls} tela="mestre" />}
      <VigiaDasPocas />
      <VigiaDaLava />
      <VigiaDosRastros />
      <VigiaDaViagem />
      {/* GÁS PINTADO: a ficha de jogador que entra no gás faz a Caixa perguntar (dano, condição ou nada). */}
      <VigiaDoGas />
      <VigiaDaPassagem />
      <VigiaDaPlaca />
      <VigiaDasAreas />
      <VigiaDaFeira />
      <VigiaDosJogadoresDaVida jogadores={roomPlayers} />
      {/* CRONÔMETRO: o vigia do zero (sem desenho), montado sempre: o zero vale com o livro fechado. */}
      <VigiaDoCronometro
        hostBridgeRef={hostBridgeRef}
        pausarCena={(sceneId) => handleToggleScenePause(sceneId, true)}
        fichasDosJogadores={() => new Set(roomPlayers.flatMap((player) => player.tokenIds))}
      />
      <VigiaDosTrens pausadas={pausedScenes} />
      <ConsoleDoTrem caminhoDoMapa={currentMapPath} />
      {/* CANHÃO QUE ATIRA (ideia 18): a mira do canhão pego, a bala, a queda e a carta do tiro. */}
      <CanhaoNoEditor hostBridgeRef={hostBridgeRef} />
      {/* RAIOS NUMA ÁREA: o contorno, as alças e o Parar de cada uma. */}
      <AreasDeRaiosNoMapa />
      <SombraDoLugarNoMapa />
      {/* O LUGAR INTEIRO: o contorno, a barrinha e a pergunta do que é do mestre em cima dele. */}
      <LugarInteiroNoMapa />
      <ConjuntoNoMapa />
      {/* CONSTRUTOR DE CIDADE: o traço, as alças e a barrinha por cima do mapa. */}
      <ConstrutorNoMapa />
      {/* O RELEVO: a barrinha ao lado da forma escolhida. */}
      <BarrinhaDaForma />
      {/* A CAVERNA: a barrinha ao lado do salão, túnel, nível ou abismo escolhido. */}
      <BarrinhaDaParte />
      {/* A PLANTA E A PEDRA do relevo e da caverna, uma de cada vez. */}
      <BarrinhaDaSolta />
      {/* A MANCHA PINTADA: textura, neblina, clima ou gás, uma de cada vez. */}
      <BarrinhaDaMancha />
      {/* CASSINO: a festa de quem ganhou numa máquina desta cena. */}
      <CassinoNoEditor />
      {/* A LOJA: a vitrine do ponto aberto, por cima do mapa; fechar volta a ele. */}
      <LojaNoEditor />
      {/* O ECO DO MECANISMO: a poeira onde a alavanca moveu algo pesado. */}
      <EcoNoEditor />
      {/* O PÓRTICO DETECTOR: a luz e o apito quando uma ficha passa entre os postes. */}
      <DetectorNoEditor />
      {/* A ALÇA DA ALTURA: pousado, baixo ou alto, ao lado do que voa e está escolhido. */}
      <AlcaDaAlturaNoEditor />
      <JanelasDaMesaNoEditor />
      {/* A MOLDURA VIRA MAPA: o que veio da moldura do Prelúdio com este mapa e ainda falta pôr nele. */}
      <ParaPosicionarNoEditor />
    </div>
  )
}
