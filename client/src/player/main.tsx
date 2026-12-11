import { useCallback, useEffect, useRef, useState } from 'react'
import type { ReactNode } from 'react'
import { latestActionNotice } from './moveNotice'
import { textoDaRecusaDaPesca } from './estadoDaPesca'
import { textoDaRecusaDoTiro } from './estadoDoTiro'
import { textoDaRecusaDoFogo } from './estadoDoFogo'
import { textoDaRecusaDaBolha } from './estadoDaBolha'
import { textoDaRecusaDaAlavanca } from './estadoDaAlavanca'
import { themeCss } from '../theme'
import { chatOf, contaLembrada, createPlayerConnection, esquecerContaLembrada } from './playerConnection'
import type { PlayerConnectionOptions } from './playerConnection'
import { rotuloDoNavegador } from './rotuloDoAparelho'
import { instalarSonsDoJogador } from './sonsDoJogador'
import { instalarSonsAoVivo, type SonsAoVivo } from './sonsAoVivoDoJogador'
import { FaixaTocarParaOuvir } from './FaixaTocarParaOuvir'
import { pedeGzip } from '../net/pacoteComprimido'
import type { PlayerConnection } from './playerConnection'
import { travelNoticeText } from './travelNoticeText'
import { OWN_TOKEN_CSS, PlayerView } from './PlayerView'
import { PlayerPanel } from './PlayerPanel'
import { PlayerPinCard } from './PlayerPinCard'
import { PlayerItemCard } from './PlayerItemCard'
import { PlayerPinChooser } from './PlayerPinChooser'
import { ARRIVAL_CARD_TITLE, PlayerNoteCard } from './PlayerNoteCard'
import { formatNoteTime } from './PlayerNotebook'
import { PlayerMarkCard } from './PlayerMarkCard'
import { PlayerPeek } from './PlayerPeek'
import { PlayerFerrolho } from './PlayerFerrolho'
import { PlayerTokenCard } from './PlayerTokenCard'
import { PlayerInventory } from './PlayerInventory'
import { BotaoLerPapel, GavetaDeDocumentos, LeituraDoDocumento } from './PlayerDocumentos'
import { AquecimentoDoPapel } from '../documentos/Papel'
import { textoDaRecusaDoDocumento } from '../net/protocoloDoDocumento'
import { PlayerFicha } from './PlayerFicha'
import { escolherImagemNoAparelho } from './imagemDoAparelho'
import { actedOnTitle, giveChoiceFor, tokenActionNoticeText, tokenActionReply } from './tokenCard'
import { PlayerClueCard } from './PlayerClues'
import { mapSharedNoticeText } from './PlayerMapShare'
import { PlayerRouteShare, PlayerSharedRouteNotice } from './PlayerRouteShare'
import { PlayerZoomControls } from './PlayerZoomControls'
import { PlayerScreenAwake } from './PlayerScreenAwake'
import { PlayerWhereAmI } from './PlayerWhereAmI'
import { PlayerEscada } from './PlayerEscada'
import { PlayerVeiculo } from './PlayerVeiculo'
import { PlayerAlarmBanner } from './PlayerAlarmBanner'
import { PlayerDoorNotice, doorRequestText } from './PlayerDoorNotice'
import { PlayerCallButton } from './PlayerCallButton'
import { PointActionMenu } from './PointActionMenu'
import { MenuDaFichaDoJogador } from './MenuDaFichaDoJogador'
import { isPointInsideMap, pointNoticeText } from '../lib/pointActions'
import { PlayerSecretCheckCard, SECRET_CHECK_NOTICE_TEXT } from './PlayerSecretCheckCard'
import { PlayerNoiseCue } from './PlayerNoiseCue'
import { PeekDoorButton } from './PeekDoorButton'
import { FechaduraDoJogador } from './fechadura/FechaduraDoJogador'
import { EmpurrarEstatua } from './puzzle/EmpurrarEstatua'
import { blocosQueEleAndou } from '../lib/batalha/caminhoAndado'
import { PlayerErrorBoundary } from './ErrorBoundary'
import { ControleDeSom } from '../components/ControleDeSom'
import { TransicaoOverlay } from '../transicoes/TransicaoOverlay'
import { AberturaDeBatalhaOverlay } from '../transicoes/AberturaDeBatalhaOverlay'
import { CutsceneDeVideoOverlay } from '../transicoes/CutsceneDeVideoOverlay'
import { FaixaDoJogador } from '../components/batalha/FaixaDoJogador'
import { EscolhaDosCompanions } from '../components/caracteristicas/EscolhaDosCompanions'
import { BatalhaDoJogador } from '../components/batalha/BatalhaDoJogador'
import { BatalhaDoJogadorDBT } from '../components/dbt/batalha/BatalhaDoJogadorDBT'
import { FaixaDoJogadorDBT } from '../components/dbt/batalha/FaixaDoJogadorDBT'
import { EfeitosDoJogadorDBT } from '../components/dbt/batalha/EfeitosDBT'
import { tremer } from '../components/batalha/EfeitosDaBatalha'
import { vezTokenIdDoJogador } from '../components/batalha/dadosDaFaixa'
import { ultimoGestoDoJudge } from '../pixi/judgeDoMapa'
import { DancaOverlay } from '../minigames/danca/tela/DancaOverlay'
import { PescaOverlay } from '../minigames/pesca/tela/PescaOverlay'
import { JogoDeMesaNaTela, textoDaRecusaDaMesa } from './JogoDeMesaNaTela'
import { FogoOverlay } from '../minigames/fogo/tela/FogoOverlay'
import { BolhaOverlay } from '../minigames/bolha/tela/BolhaOverlay'
import { AlavancaOverlay } from '../minigames/alavanca/tela/AlavancaOverlay'
import { TiroOverlay } from '../minigames/tiro/tela/TiroOverlay'
import { JogoDeAbrirOverlay } from '../minigames/abrir/tela/JogoDeAbrirOverlay'
import { textoDaRecusaDoObjeto } from '../net/protocoloDoObjeto'
import { textoDaRecusaDoPuzzle } from '../net/protocoloDoPuzzle'
import { PorCimaDoPuzzle, PuzzleNaRede } from './puzzle/PuzzleNaRede'
import { CenarioOverlay } from '../cenario/CenarioOverlay'
import { revelacaoDoPino } from '../cenario/revelacao/doPino'
import { chaveDaRevelacao } from './cenarioNaTela'
import { isPlayerSafePinImage } from '../lib/pins'
import { PERIODO_PADRAO } from '../lib/periodo'
import { RolagensDoCanto } from './RolagensDoCanto'
import { CamadaDeRolagens } from '../components/dados3d/CamadaDeRolagens'
import { buildTokenPhotoData } from '../lib/tokenPhoto'
import { PlayerTradeCard } from './PlayerTradeCard'
import { AvisoDoItem } from './AvisoDoItem'
import { compraNoticeText } from './compraNotice'
import { HIDE_NOTICE_TEXT } from './hideNotice'
import { leverNoticeText } from './leverNotice'
import { hazardNoticeText } from '../lib/hazards'
import { letterTitle } from '../lib/correio'
import { PersonalNoteDraft } from './PlayerPersonalNotes'
import { addPersonalNote, newPersonalNoteId } from './personalNotes'
import { floorShown, PlayerFloorTabs } from './PlayerFloorTabs'
import { textoDoFimDaEspera } from '../lib/encontroMarcado'
import type { SessionProps, Notice, ScreenAction } from './pagina/tipos'
import { REASON_TEXT, type LastJoin, readLastJoin, resumeStorageOrNull, JOIN_NOTICE, hasResumeFor, rememberLastJoin, socketUrl, observeSocket, welcomeName, forgetResume } from './pagina/memoriaDaEntrada'
import { HANDSHAKE_DEADLINE_MS, NO_TOKENS, NO_VISION, IGNORE_MOVE, NO_SIGNALS, NO_DESTINATIONS, NO_PLAYER_LASERS, RECARGA_NA_VEZ_NAO_SAIU, NO_PINS, NO_PLACES, NO_CLUES, NO_DICE_ROLLS, SEM_ATRIBUTOS, NO_STAIRS, withGive, RECARGA_SEM_A_FICHA, RECARGA_NA_BATALHA, PADRAO_SEM_A_FICHA, PASSAGE_OPENED_TEXT } from './pagina/constantes'
import { AwayScreen, WaitingScreen, NO_SEAT_OPTIONS, Screen, JoinForm } from './pagina/telasDeEntrada'
import { type ConviteNaUrl, conviteDoFragmento, type Convite, CONVITE_VENCEU, apagarConviteDaUrl, CONVITE_SEM_RESPOSTA, conviteSemResposta, CONVITE_SEM_CONEXAO, EntrandoComo, EntradaPeloConvite } from './pagina/convite'
import { usarEstadoEFerramentas } from './pagina/usarEstadoEFerramentas'
import { usarMenusNotasECaminho } from './pagina/usarMenusNotasECaminho'
import { usarFichasEInventario } from './pagina/usarFichasEInventario'
import { usarPinoAbertoEPuzzle } from './pagina/usarPinoAbertoEPuzzle'
import { usarDocumentos } from './pagina/usarDocumentos'
import { usarRevelacaoECartoes } from './pagina/usarRevelacaoECartoes'
import { usarMedidaEConversa } from './pagina/usarMedidaEConversa'
import './player.css'
export { welcomeName } from './pagina/memoriaDaEntrada'

// Página do jogador: entra com código + nome, espera o mestre e mostra o mapa.
// Quem monta a página é `boot.tsx`: importar este módulo não desenha nada, e a
// janela da Visão de jogador (`visaoDeTeste/entrada.tsx`) reusa o `Session`.

// Mesmas custom properties `--lb-*` do editor (ver main.tsx da raiz), antes do primeiro render.
const themeStyle = document.createElement('style')
themeStyle.id = 'lb-theme'
themeStyle.textContent = themeCss()
document.head.prepend(themeStyle)

// Exportada só para o teste montar a sessão sem o formulário de entrada.
export function Session(props: SessionProps) {
  const { connection, code, typedName, hostName, onLeave, onQuit, onSignOut, onAcaoNoOlhar, ajustesDaDanca, ajustesDaPesca, ajustesDoTiro } = props
  const estadoEFerramentas = usarEstadoEFerramentas({ ...props })
  const {
    state, vistaDBT, measureArmed, laserArmed, destinationArmed, setMeasureArmed, setLaserArmed, setDestinationArmed, focus, sistemaDoJogador,
    setOpenPinId, puzzleFechado, revelacao, setOpenClueId, compartilhar, mapaQueTreme, settings, campoDaBatalha, alcanceDaVez, fotoDaForma,
    selosNasFichas, signalArmed, setSignalArmed, ferramenta, consultaDaFicha, mirandoNaBatalha, escolherNoMapa, consultaEstavel, alvoDoMapa,
    setMirandoNaBatalha, enviarNaBatalhaDBT, recusaDaBatalhaDBT, tecnicaDoPersonagemDBT, placeNames, renamePlace, setFerramenta, measuredRoute,
    musicaDaSala,
  } = estadoEFerramentas
  /** BILHETE NO LUGAR: bilhete aberto no cartão; `null` = fechado. */
  const [openMarkId, setOpenMarkId] = useState<string | null>(null)
  const menusNotasECaminho = usarMenusNotasECaminho({ ...estadoEFerramentas, ...props })
  const {
    setOpenTokenId, pointMenu, ultimaFichaArrastada, floorTab, cliqueFechouMenu, setPointMenu, closePointMenu, setMenuDaFicha, sceneNotes, removeNote,
    noteArmed, setNoteArmed, setNoteDraft, pointFocus, zoomStep, setZoomLimits, focusOnPoint, setFloorTab, screenAwake, zoomLimits, requestZoomStep,
    noteDraft, changePersonalNotes, cancelNoteDraft, pointMenuLegs, fecharMenuDaFicha, handshakeOverdue, setAttempt,
  } = menusNotasECaminho

  const fichasEInventario = usarFichasEInventario({ ...estadoEFerramentas })
  const {
    map, ownTokens, servePersonagens, vistaDeBaixo, filtroDaAltura, espelhoDaCamera, visaoNaTela, waitingTokens, ownLaserColor, fichasDeCima,
    meusNaBatalha, aliadosNaBatalha, characters, focusToken, ownHidden, backpack, inventoryList, canOpenInventory, setInventory, chatFaces, setFicha,
    where, fichaDoToken, acaoFerrolho, inventory, closeInventory, itemTexts, ficha, closeFicha, inventarioDoPersonagem, tradeStock,
  } = fichasEInventario

  const pinoAbertoEPuzzle = usarPinoAbertoEPuzzle({ ...estadoEFerramentas, ...fichasEInventario, ...props })
  const {
    openPin, changeSettings, itemAberto, itemAbertoLonge, openPinFar, openPinCongelado, openPinABordo, pinTravelers, alcancaPinoAberto,
    examinarPuzzle, avisoCongelado, euNoPuzzle, pvNoPuzzle, agirNoPuzzle, sairDoPuzzle, puzzleFoiFechado,
  } = pinoAbertoEPuzzle

  const documentos = usarDocumentos({ ...estadoEFerramentas, ...fichasEInventario, ...pinoAbertoEPuzzle, ...props })
  const {
    tocarPapel, novosDocumentos, gavetaDeDocumentos, alternarGavetaDeDocumentos, papelAoAlcance, lerPapel, linhasDosDocumentos, lerDaLista,
    fecharGavetaDeDocumentos, documentoAberto, pedidoDeLeitura, nomeDoItemQueLeu, fecharLeituraDoDocumento,
  } = documentos
  const revelacaoECartoes = usarRevelacaoECartoes({ ...estadoEFerramentas, ...props, ...menusNotasECaminho, ...fichasEInventario, ...pinoAbertoEPuzzle })
  const {
    openClue, semPinoNaTela, openToken, openPinCard, openTokenCard, openItemNoChao, openPinChoice, shownPin, closeShownPin, pinChoice, choosePin,
    closePinChoice, closeItemCard, closePinPeloCartao, abrirRevelacao, closePeek, closeTokenCard, closeClue, closeShownClue, awayNotes,
    closeAwayNotes, closeNote, closeActionReply, closeDoorReply, closeActedOn, closeRoomText, fecharRevelacao,
  } = revelacaoECartoes
  const closeMark = useCallback(() => setOpenMarkId(null), [])
  const medidaEConversa = usarMedidaEConversa({ ...props, ...estadoEFerramentas, ...menusNotasECaminho })
  const {
    settleMeasure, medidaMudou, mapObstacles, panelRef, barRef, trocarCompartilhar, sendChat, readChat, askCluePeers, closeArrival,
    dismissSharedRoute, askRoutePeers, openPointMenu, menuDaFichaAberto, auraDoMenu, closeWaitEnded, reconnecting,
  } = medidaEConversa

  // VOLTO JÁ: fora da mesa, a tela é só o aviso e o "Voltar" — o mapa não fica
  // aberto no celular largado. Expulsão e sala encerrada passam na frente.
  if (state.away === true && (state.status === 'playing' || state.status === 'waiting')) {
    return <AwayScreen onBack={() => connection.setAway(false)} />
  }

  if (state.status === 'playing' && state.map && state.vision) {
    const actionNotice = latestActionNotice(state.doorNotice, state.moveNotice)
    // O aviso mais novo é o do movimento (o `id` dos dois sai do mesmo contador).
    const moveNoticeShown = actionNotice !== null && state.moveNotice?.id === actionNotice.id
    // ANDAR ATÉ AQUI e CLICAR PARA ANDAR: quem anda é a última ficha dele que ele
    // arrastou nesta cena (o NPC emprestado, se foi ele), senão a primeira. Sem
    // nenhuma, não há quem ande, e o menu do toque longo vem sem o item.
    const playingMap = state.map
    const fichasDele = ownTokens.flatMap((id) => playingMap.tokens.filter((t) => t.id === id))
    const walkerId = (fichasDele.find((t) => t.id === ultimaFichaArrastada.current) ?? fichasDele.at(0))?.id ?? null
    // CHAT: só de quem joga com ficha; sem ela, a aba nem aparece.
    const chatLog = chatOf(state)
    // Cartão de pista na tela: o Escape é dele, e um toque não pode fechar também o recado.
    const clueCardOpen = openClue !== null || (state.shownClue !== undefined && semPinoNaTela)
    // Cartão do pino (ou a escolha entre pinos) ou da ficha aberto: o Escape é dele, e não fecha junto os cartões de baixo.
    const noCardOnTop = semPinoNaTela && openToken === null
    // Resposta do mestre com texto: vira cartão, no lugar do aviso curto.
    const actionReply = state.tokenAction === undefined ? null : tokenActionReply(state.tokenAction)
    // Outro andar: a memória dele de lá, sem visão, sem ficha e sem toque que peça algo ao mestre.
    const otherFloor = floorTab === null ? null : floorShown(state.andares, floorTab)
    return (
      <PlayerErrorBoundary onReconnect={() => connection.reconnect()}>
        {/* BATALHA F2 (S8): o invólucro que treme. Absoluto e sem z-index: não muda a pilha nem o bloco das peças fixas do mapa. */}
        <div ref={mapaQueTreme} className="pp-mapa-tremor">
        {otherFloor !== null ? (
          <PlayerView
            map={otherFloor.map}
            vision={NO_VISION}
            explored={otherFloor.explored}
            concealed={otherFloor.concealed}
            ownTokens={NO_TOKENS}
            settings={settings}
            focusTokenId={null}
            focusSeq={focus.seq}
            onMove={IGNORE_MOVE}
            measureArmed={measureArmed}
            // A chegada é a do mapa AO VIVO: olhar a memória de outro andar não é chegar (sem véu).
            arrivalKey={state.map.id}
            onAcaoNoOlhar={onAcaoNoOlhar}
          />
        ) : (
          <>
          {/* TERRENO ALTO: o piso de baixo, só desenho, borrado e escurecido pela altura, por trás da tela dele (DOM antes = embaixo). */}
          {vistaDeBaixo !== undefined && filtroDaAltura !== null && (
            <PlayerView
              map={vistaDeBaixo.map}
              vision={vistaDeBaixo.vision}
              concealed={vistaDeBaixo.concealed}
              ownTokens={NO_TOKENS}
              // TEMA DO AMBIENTE: o piso de baixo na tinta dele quando é outra (o host manda); senão, a do piso de cima.
              luz={vistaDeBaixo.luz ?? state.luz}
              settings={settings}
              focusTokenId={null}
              focusSeq={0}
              onMove={IGNORE_MOVE}
              arrivalKey={state.map.id}
              vistaDeBaixo={{ filtro: filtroDaAltura }}
              espelhoDaCamera={espelhoDaCamera}
            />
          )}
          <PlayerView
            map={state.map}
            vision={visaoNaTela ?? state.vision}
            explored={state.explored}
            concealed={state.concealed}
            peek={state.peek}
            glimpses={state.glimpses}
            hazards={state.hazards}
            gatilhos={state.gatilhos}
            porAtravessar={state.porAtravessar}
            // QUEDA DO ALCANCE (peça D das sombras): o andar de memória acima fica sem (não há visão lá).
            olhares={state.olhares}
            // CEGUEIRA: onde está quem a ficha cega dele sente (só a posição).
            ondas={state.ondas}
            ownTokens={ownTokens}
            // A tinta do período da cena dele (Luz L4b); o andar de memória acima fica sem.
            luz={state.luz}
            // MODO BATALHA (B5): a grade de batalha só no andar da cena dele.
            batalha={state.batalha === true}
            // L7 (MUR): a Muralha de pé que o host mandou, para a prévia do passo contar como ele.
            muralhas={state.batalhaEstado?.muralhas}
            armadilhas={state.batalhaEstado?.armadilhas}
            // MODO BATALHA (B6): o caminho andado (o dele numerado, o dos colegas à vista).
            caminhos={state.caminhos}
            // BATALHA F1 (S4): a ficha da vez que ele vê ganha o anel com o pulso de chegada.
            // BATALHA DBT: sem batalha One Piece na cena, a vez do recorte DBT (só ficha que a tela dele tem).
            // CAMPO DE BATALHA: no contra-ataque o anel cheio vai em quem contra-ataca (a vez dele espera, tracejada).
            vezTokenId={campoDaBatalha.quemAge ?? vezTokenIdDoJogador(state.batalhaEstado) ?? vistaDBT?.vez ?? null}
            campo={campoDaBatalha}
            alcanceDaVez={alcanceDaVez}
            // BATALHA F3 (fatia J): o Judge do `batalha.estado` e o gesto da fila (o desfazer do mestre ergue a carta).
            judge={state.batalhaEstado?.judge ?? vistaDBT?.judge ?? null}
            gestoDoJudge={ultimoGestoDoJudge(state.batalhaEfeitos)}
            // BATALHA F3 (fatia T): a forma no lugar da foto e os selos acima do disco.
            fotoDaForma={fotoDaForma}
            selosNasFichas={selosNasFichas}
            waitingTokens={waitingTokens}
            settings={settings}
            focusTokenId={focus.tokenId}
            focusSeq={focus.seq}
            focusAnimate={focus.animate}
            focusSnap={focus.snap}
            arrivalKey={state.map.id}
            onMove={(id, x, y) => {
              ultimaFichaArrastada.current = id
              connection.requestMove(id, x, y)
            }}
            onFloorClick={(x, y) => {
              // O clique que só fechou o menu do toque longo não anda.
              if (cliqueFechouMenu.current) return
              if (walkerId !== null && isPointInsideMap(playingMap, x, y)) connection.walkTo(walkerId, x, y)
            }}
            destinoDaCaminhada={state.caminhada?.destino ?? null}
            signals={state.signals ?? NO_SIGNALS}
            laser={state.laser}
            signalArmed={signalArmed}
            onSignal={(x, y) => {
              connection.sendSignal(x, y)
              // Modo de um toque: sinalizou, desliga.
              setSignalArmed(false)
            }}
            onLongPress={(x, y, screenX, screenY) => {
              // O mestre vê o ponto já no gesto (e o jogador, o eco). Os colegas
              // só se ele escolher Sinalizar: o "Chamar o mestre aqui" fica discreto.
              connection.sendSignal(x, y, 'master')
              // A câmera arrasta além da borda: fora do mapa não há o que procurar.
              if (map !== undefined && isPointInsideMap(map, x, y)) setPointMenu({ x, y, screenX, screenY, sceneEpoch: state.sceneEpoch, tokenId: walkerId })
            }}
            onMapPointerDown={() => {
              cliqueFechouMenu.current = pointMenu !== null
              closePointMenu()
            }}
            onMenuDaFicha={(tokenId, screenX, screenY) => {
              // Um menu por vez: o do ponto fecha.
              closePointMenu()
              setMenuDaFicha({ tokenId, screenX, screenY, sceneEpoch: state.sceneEpoch })
            }}
            destinations={state.destinations ?? NO_DESTINATIONS}
            destinationArmed={destinationArmed}
            onDestination={(x, y) => {
              connection.markDestination(x, y)
              // Modo de um toque, como o Sinalizar: marcou, desliga.
              setDestinationArmed(false)
            }}
            measureArmed={measureArmed}
            onMeasureSettle={settleMeasure}
            ferramenta={state.batalha === true ? ferramenta : 'regua'}
            onMedidaMudou={medidaMudou}
            sharedRoute={state.sharedRoute}
            laserArmed={laserArmed}
            ownLaserColor={ownLaserColor}
            onLaserMove={(x, y) => connection.laserMove(x, y)}
            onLaserEnd={() => connection.laserOff()}
            playerLasers={state.playerLasers ?? NO_PLAYER_LASERS}
            onDoorToggle={(wallId) => connection.toggleDoor(wallId)}
            onPinOpen={openPinCard}
            onTokenOpen={openTokenCard}
            onItemNoChaoOpen={openItemNoChao}
            onObjetoAbrir={(propId) => connection.abrirObjeto(propId)}
            onMesaTocar={(propId) => connection.abrirMesaDeJogo(propId)}
            onPinsChoose={openPinChoice}
            onRoomOpen={(regionId) => connection.openRoomText(regionId)}
            onMarkOpen={setOpenMarkId}
            onPapelTocar={tocarPapel}
            focusObstacles={mapObstacles}
            personalNotes={sceneNotes}
            onNoteLongPress={removeNote}
            noteArmed={noteArmed}
            onNotePlace={(x, y) => {
              // Modo de um toque, como o Marcar destino: marcou o ponto, desliga e pede o texto. Nada vai ao mestre.
              setNoteArmed(false)
              setNoteDraft({ mapId: playingMap.id, x, y })
            }}
            focusPoint={pointFocus}
            zoomStep={zoomStep}
            onZoomLimitsChange={setZoomLimits}
            onAcaoNoOlhar={onAcaoNoOlhar}
            // BATALHA F2 (S4): a posição das fichas para os efeitos e a mira; com a mira aberta, tocar na ficha a escolhe.
            onFichaNaTela={(consulta) => {
              consultaDaFicha.current = consulta
            }}
            aoEscolherFicha={mirandoNaBatalha && (state.batalhaEstado !== undefined || vistaDBT !== undefined) ? escolherNoMapa : undefined}
            // TERRENO ALTO: com a vista do piso de baixo por trás, o fundo desta tela some e a câmera é publicada para ela.
            fundoTransparente={vistaDeBaixo !== undefined}
            espelhoDaCamera={espelhoDaCamera}
            fichasDeCima={fichasDeCima}
          />
          </>
        )}
        </div>
        {/*
          BATALHA F2 (S3): efeitos sobre o mapa (com o tremor do invólucro),
          o menu da vez, o botão e a caixa REAÇÃO e a escolha de armas. Só
          com a batalha ligada na cena dele.
        */}
        {state.batalhaEstado !== undefined && otherFloor === null && (
          <BatalhaDoJogador
            estado={state.batalhaEstado}
            efeitos={state.batalhaEfeitos}
            meus={meusNaBatalha}
            aliados={aliadosNaBatalha}
            fichas={state.map.tokens}
            sistema={state.sistemaDeRpg ?? null}
            conexao={{
              agir: (vez, pedido) => connection.agirNaBatalha(vez, pedido),
              reagir: (pedido) => connection.reagirNaBatalha(pedido),
              escolherArmas: (personagemId, armas) => connection.escolherArmasNaBatalha(personagemId, armas),
              passarVez: (cartaId, rodada) => connection.passarVezNaBatalha(cartaId, rodada),
              zerarCarga: (personagemId) => connection.zerarCargaNaBatalha(personagemId),
              recarregar: (vez, armaId, balaId) => (connection.recarregarNaBatalha(vez, armaId, balaId) ? null : RECARGA_NA_VEZ_NAO_SAIU),
              passiva: (pedido) => connection.passivaNaBatalha(pedido),
              evoluir: (pedido) => connection.evoluirNaBatalha(pedido),
              invocar: (pedido) => connection.invocarNaBatalha(pedido),
              agirComInvocado: (vez, tokenId, pedido) => connection.agirComInvocadoNaBatalha(vez, tokenId, pedido),
              marcar: (pedido) => connection.marcarNaBatalha(pedido),
              ajuda: (pedido) => connection.ajudaNaBatalha(pedido),
              mirar: (msg) => connection.mirarNaBatalha(msg),
            }}
            tamanhoDaCasa={state.map.grid}
            mapa={state.map}
            mirasDaMesa={state.mirasDaMesa}
            consulta={consultaEstavel}
            alvoDoMapa={alvoDoMapa}
            onMirando={setMirandoNaBatalha}
            onTremor={() => tremer(mapaQueTreme.current)}
            recusa={state.recusaDaBatalha}
            onEquiparArma={(tokenId, vagaId, equipado) => connection.pedirNaMochila({ type: 'mochila.equipar', tokenId, vagaId, equipado })}
          />
        )}
        {/*
          BATALHA DBT: o menu da vez, as respostas que esperam por ele e a
          caixa de reação da batalha Dragon Ball, só com o recorte DBT da cena
          dele (a cena nunca está nas duas batalhas). A mira é a mesma do mapa.
          Os efeitos (golpe, dano, Ki, forma) cobrem a janela, por baixo do menu.
        */}
        {vistaDBT !== undefined && otherFloor === null && (
          <>
            <EfeitosDoJogadorDBT vista={vistaDBT} efeitos={state.batalhaDBTEfeitos} consulta={consultaEstavel} />
            <BatalhaDoJogadorDBT
              vista={vistaDBT}
              enviar={enviarNaBatalhaDBT}
              recusa={recusaDaBatalhaDBT}
              mira={{ ligada: mirandoNaBatalha, onLigar: setMirandoNaBatalha, alvo: alvoDoMapa }}
              tecnicaDoPersonagem={tecnicaDoPersonagemDBT}
            />
          </>
        )}
        <PlayerPanel
          panelRef={panelRef}
          barRef={barRef}
          characters={characters}
          characterColor={OWN_TOKEN_CSS}
          settings={settings}
          onSettingsChange={changeSettings}
          onFocusToken={focusToken}
          onFocusPoint={(point) => focusOnPoint(point.x, point.y)}
          pins={state.map.pins ?? NO_PINS}
          places={state.places ?? NO_PLACES}
          currentPlace={state.place}
          placeNames={placeNames}
          onRenamePlace={renamePlace}
          signalArmed={signalArmed}
          onToggleSignal={() => {
            // Sinalizar, Medir e Laser disputam o mesmo toque no mapa: ligar um desliga os outros.
            setSignalArmed((armed) => !armed)
            setMeasureArmed(false)
            setLaserArmed(false)
            setDestinationArmed(false)
            setNoteArmed(false)
          }}
          batalha={state.batalha === true}
          andou={blocosQueEleAndou(state.caminhos)}
          ferramenta={ferramenta}
          onFerramenta={setFerramenta}
          compartilharComMestre={{ ligado: compartilhar, onChange: trocarCompartilhar }}
          measureArmed={measureArmed}
          onToggleMeasure={() => {
            setMeasureArmed((armed) => !armed)
            setSignalArmed(false)
            setLaserArmed(false)
            setDestinationArmed(false)
            setNoteArmed(false)
          }}
          laserArmed={laserArmed}
          onToggleLaser={() => {
            setLaserArmed((armed) => !armed)
            setSignalArmed(false)
            setMeasureArmed(false)
            setDestinationArmed(false)
            setNoteArmed(false)
          }}
          destinationArmed={destinationArmed}
          onToggleDestination={() => {
            setDestinationArmed((armed) => !armed)
            setSignalArmed(false)
            setMeasureArmed(false)
            setLaserArmed(false)
            setNoteArmed(false)
          }}
          party={state.party}
          noteArmed={noteArmed}
          onToggleNote={() => {
            setNoteArmed((armed) => !armed)
            setSignalArmed(false)
            setMeasureArmed(false)
            setLaserArmed(false)
            setDestinationArmed(false)
          }}
          hasDestination={(state.destinations ?? NO_DESTINATIONS).some((mark) => mark.mine)}
          onClearDestination={() => connection.clearDestination()}
          onRenameToken={(tokenId, name) => connection.setOwnTokenName(tokenId, name)}
          onChangeTokenPhoto={async (tokenId, file) => {
            // A foto é reduzida AQUI, antes de sair da máquina do jogador: é
            // quem escolhe que paga o custo, e o que viaja já cabe no teto.
            // A FOTO SEGUE A FICHA (achado 13): o retrato da ficha ligada vence a foto do token no mapa, então
            // o HOST põe a foto também no retrato (`fichaComAFoto`, net/hostSession.ts), inclusive com a pasta no Lobby.
            connection.setOwnTokenPhoto(tokenId, await buildTokenPhotoData(file))
          }}
          hide={{ hidden: ownHidden, waiting: state.hide?.phase === 'waiting', onRequest: (tokenId) => connection.requestHide(tokenId) }}
          clues={state.clues ?? NO_CLUES}
          colecoes={state.colecoes}
          onOpenClue={(clueId) => {
            // Outra pista aberta: a lista de colegas e o resultado eram dela.
            connection.resetClueShare()
            setOpenClueId(clueId)
          }}
          backpack={{
            ...backpack,
            onGive: (itemId, toTokenId) => void connection.giveItem(itemId, toTokenId),
            onPay: (toTokenId, moedas) => void connection.giveCoins(toTokenId, moedas),
            onAcender: (tokenId, itemId, acesa) => void connection.acenderItem(tokenId, itemId, acesa),
            // INVENTÁRIO NO PAINEL (04/12/2026): a faixa tem as ações da tela grande, pelas mesmas fichas e mensagens;
            // o expandir abre a tela grande (o botão "Inventário" saiu da barra; a tecla I continua); arrastar ao mapa larga na casa.
            fichas: inventoryList,
            onPedir: (pedido) => connection.pedirNaMochila(pedido),
            onUsar: (tokenId, vagaId, alvoTokenId) => connection.usarItemFora(tokenId, vagaId, alvoTokenId),
            notice: state.item,
            onExpandir: canOpenInventory ? (byKeyboard) => setInventory({ instant: byKeyboard }) : undefined,
            mapa: map,
          }}
          chat={
            chatLog === undefined
              ? undefined
              : { log: chatLog, unread: state.chatUnread, status: state.chatSend, selfName: state.selfName, faces: chatFaces, onSend: sendChat, onRead: readChat }
          }
          onRollDice={(request) => connection.rollDice(request)}
          diceRolls={state.diceRolls ?? NO_DICE_ROLLS}
          elsewhere={state.elsewhere}
          // A câmera da cena nova é a da chegada (`PlayerView`, mapa novo): a mesma da viagem.
          onSwitchView={(tokenId) => connection.switchView(tokenId)}
          mapShare={{
            peers: state.mapPeers,
            result: state.mapShare,
            onAskPeers: () => connection.askMapPeers(),
            onShare: (name) => connection.shareMap(name),
            onClose: () => connection.resetMapShare(),
          }}
          markForm={{
            result: state.markPlace,
            onPlace: (intent) => connection.placeMark(intent),
            onClose: () => connection.resetMarkPlace(),
          }}
          onStepAway={() => {
            if (!connection.setAway(true)) return
            // Quem saiu não deixa um modo de toque armado para a volta.
            setSignalArmed(false)
            setMeasureArmed(false)
            setLaserArmed(false)
          }}
          onSignOut={onSignOut}
          onOpenFicha={servePersonagens ? (byKeyboard) => setFicha({ instant: byKeyboard }) : undefined}
          documentos={servePersonagens ? { novos: novosDocumentos, aberto: gavetaDeDocumentos !== null, onAbrir: alternarGavetaDeDocumentos } : undefined}
          barraDaBatalha={state.batalhaEstado !== undefined || vistaDBT !== undefined}
        />
        {/*
          BATALHA F1: a faixa da ordem dos turnos, no alto e no meio, entre o
          painel e o canto da direita (player.css). Só com a batalha ligada na
          cena dele; o recorte (vez, cartas, registro, regras) é do host.
        */}
        {state.batalhaEstado !== undefined && (
          <FaixaDoJogador
            className="pp-batalha-faixa"
            estado={state.batalhaEstado}
            meus={state.personagens?.personagens}
            aliados={state.aliados}
            fichas={state.map.tokens}
            sistema={state.sistemaDeRpg ?? null}
            onDesfazer={(linhaId) => connection.desfazerNaBatalha(linhaId)}
            onAbrirMinhaFicha={servePersonagens ? () => setFicha({ instant: false }) : undefined}
            onMeDarDano={(tokenId, valor) => connection.darDanoEmMim(tokenId, valor)}
            onZerarMinhaCarga={(personagemId) => connection.zerarCargaNaBatalha(personagemId)}
            onPassiva={(pedido) => connection.passivaNaBatalha(pedido)}
            onAjustar={(pedido) => connection.ajustarNaBatalha(pedido)}
            onCarregar={(tokenId, cartaoId) => connection.ganharContadorNaBatalha(tokenId, cartaoId)}
          />
        )}
        {/* COMPANION: "Quem vai com a Aira?" enquanto o host diz que a escolha espera este jogador. */}
        {state.batalhaEstado?.companions?.[0] !== undefined && (
          <EscolhaDosCompanions
            key={state.batalhaEstado.companions[0].donoPersonagemId}
            donoNome={state.batalhaEstado.companions[0].donoNome}
            grupos={state.batalhaEstado.companions[0].grupos}
            quem="jogador"
            onEntrar={(escolhidos) => {
              const escolha = state.batalhaEstado?.companions?.[0]
              if (escolha !== undefined) connection.escolherCompanionsNaBatalha(escolha.donoPersonagemId, escolhidos)
            }}
          />
        )}
        {/*
          BATALHA DBT: a faixa da ordem Dragon Ball no mesmo lugar, com PV e Ki só dele e dos aliados.
          A recusa do host aparece num lugar só: no menu da batalha quando ele está na tela; olhando
          outro andar (sem o menu), aqui na faixa.
        */}
        {vistaDBT !== undefined && (
          <FaixaDoJogadorDBT
            className="pp-batalha-faixa"
            vista={vistaDBT}
            enviar={enviarNaBatalhaDBT}
            meus={state.personagens?.personagens}
            aliados={state.batalhaDBTAliados}
            fichas={state.map.tokens}
            sistema={state.sistemaDeRpg ?? null}
            recusa={otherFloor === null ? null : recusaDaBatalhaDBT}
          />
        )}
        {/*
          CANTO DA DIREITA: abas de andar, "Onde estou" (a cena e a sala, num
          selo só), o selo de estado e, no pé, as rolagens, numa coluna só
          que desce do alto até logo acima do alto-falante. Antes cada um se
          prendia sozinho e um cobria o outro. Na coluna, quem cede lugar são
          as rolagens (player.css). Depois do painel no DOM: o Tab
          segue a leitura (painel no alto à esquerda, esta coluna à direita,
          zoom embaixo à direita).
        */}
        <div className="pp-canto">
          {state.andares && <PlayerFloorTabs andares={state.andares} selected={floorTab ?? state.andares.atual} onSelect={setFloorTab} />}
          <PlayerWhereAmI sceneName={state.sceneName} where={where} showTokenName={ownTokens.length > 1} onFocus={focusToken} />
          {/*
            SELO DE ESTADO: "Tela acesa". Só informa. No notebook fica no fim
            desta coluna; no celular, no canto de baixo à esquerda (player.css).
            `data-periodo`: o período da cena dele (Dia/Tarde/Noite, ausente =
            dia), sem texto na tela — a tinta do período é da L4b; o selo da
            hora saiu com o relógio de campanha (Luz L1).
          */}
          <div className="pp-estado" data-periodo={state.luz?.periodo ?? PERIODO_PADRAO}>
            <PlayerScreenAwake active={screenAwake} />
          </div>
          {/*
            DADO ROLADO NA SALA: as últimas rolagens da mesa, no pé da coluna,
            logo acima do alto-falante. A caixa em volta ocupa o que sobra da
            coluna e diz à lista quantas rolagens cabem inteiras (player.css).
            Não é controle: fora da ordem do Tab. Cada rolagem sai sozinha
            depois de uns segundos, com o clique ou com o Escape (`RolagensDoCanto`).
          */}
          <RolagensDoCanto rolls={state.diceRolls ?? NO_DICE_ROLLS} />
        </div>
        {/*
          DADOS 3D (E6): a rolagem que chega rola na mesa 3D no pé do mapa, no meio, e sai sozinha. Fora da coluna
          do canto: ela não empurra as rolagens nem o selo. Uma só por tela; a aba Dados (PlayerPanel) só tem a lista.
        */}
        <CamadaDeRolagens rolls={state.diceRolls ?? NO_DICE_ROLLS} tela="jogador" />
        <PlayerZoomControls canZoomIn={zoomLimits.canZoomIn} canZoomOut={zoomLimits.canZoomOut} onZoom={requestZoomStep} />
        {/* SOM DA MESA: volume e mudo dos sons de clima, na pilha do canto (`.pp-som`); logo depois do zoom na ordem do Tab. */}
        <ControleDeSom variante="flutuante" className="pp-som" />
        {/*
          AÇÕES DO LUGAR: o que a ficha pode fazer onde está — espiar e trancar
          a porta em que encosta, subir ou descer a escada. Uma coluna só (no
          notebook e no celular em pé, à esquerda, na altura do som; deitado,
          embaixo da barra), em vez de três botões presos cada um num canto: a
          escada morava no lugar da mão do "Chamar o mestre" e sumia atrás dela.
        */}
        <div className="pp-lugar">
          <PeekDoorButton map={state.map} ownTokens={ownTokens} onPeek={(wallId) => connection.peekDoor(wallId)} />
          {/* FECHADURAS: "Tentar abrir" a porta trancada com fechadura em que a ficha encosta, e a moldura do minigame. */}
          <FechaduraDoJogador
            map={state.map}
            ownTokens={ownTokens}
            resposta={state.fechaduraResposta}
            onJogar={(wallId, tokenId, jogada) => connection.jogarNaFechadura(wallId, tokenId, jogada)}
            onSair={(wallId) => connection.sairDaFechadura(wallId)}
            fichaDoToken={fichaDoToken}
            atributosDoSistema={sistemaDoJogador?.atributos ?? SEM_ATRIBUTOS}
          />
          {/* Com cartão aberto por cima, o botão sai: um toque nele não pode fechar o cartão e trancar junto. */}
          {noCardOnTop && (
            <PlayerFerrolho
              acao={acaoFerrolho}
              revisao={`${state.rev}|${state.doorNotice?.id ?? ''}`}
              onAct={(wallId, on) => connection.barDoor(wallId, on)}
            />
          )}
          {/* PISOS NA MESMA CENA: só com a ficha dele encostada numa escada que liga pisos, e fora das travas do passo. */}
          <PlayerEscada
            map={state.map}
            ownTokens={ownTokens}
            paused={state.paused === true}
            onTrocar={(tokenId, stairId) => connection.changeFloor(tokenId, stairId)}
          />
          {/* VEÍCULO: "Subir" com a ficha encostada num veículo que ele vê; a bordo, o rótulo e o "Descer". */}
          <PlayerVeiculo
            map={state.map}
            ownTokens={ownTokens}
            paused={state.paused === true}
            aviso={state.moveNotice?.id}
            onSubir={(tokenId, vehicleId) => connection.boardVehicle(tokenId, vehicleId)}
            onDescer={(tokenId) => connection.leaveVehicle(tokenId)}
          />
          {/* DOCUMENTOS: "Ler “Título”" com a ficha dele encostada num papel do recorte; com cartão aberto por cima, sai (como o ferrolho). */}
          {noCardOnTop && papelAoAlcance !== null && (
            <BotaoLerPapel
              titulo={papelAoAlcance.papel.titulo}
              onLer={(byKeyboard, de) => lerPapel(papelAoAlcance.papel.id, papelAoAlcance.tokenId, de, byKeyboard)}
            />
          )}
        </div>
        {noteDraft && (
          <PersonalNoteDraft
            onSave={(text) => {
              const { mapId, x, y } = noteDraft
              changePersonalNotes((notes) => addPersonalNote(notes, { id: newPersonalNoteId(), mapId, x, y, text }))
              setNoteDraft(null)
            }}
            onCancel={cancelNoteDraft}
          />
        )}
        {/* O pino pode sumir do recorte enquanto o cartão está aberto (o token
            andou, o mestre escondeu): sem pino no mapa novo, o cartão fecha
            sozinho em vez de mostrar um texto que o jogador não pode mais ver. */}
        {/* "Mostrar agora a…": o mestre abriu este cartão aqui. Só lê — chega
            sem posição (`PinCard`), então não oferece passar, pegar nem
            comprar; `key` no id remonta a cada envio (e o foco vai de novo ao
            "Fechar"). Fica no lugar do cartão do pino, da escolha e da ficha. */}
        {shownPin && <PlayerPinCard key={`mostrado-${shownPin.id}`} pin={shownPin.pin} stairs={NO_STAIRS} onClose={closeShownPin} />}
        {/* DOIS PINOS NO MESMO PONTO: a escolha sai do recorte, a mesma fonte que desenha. */}
        {!shownPin && openPin === null && pinChoice.length > 0 && (
          <PlayerPinChooser pins={pinChoice} stairs={state.map.stairs} onChoose={choosePin} onClose={closePinChoice} />
        )}
        {!shownPin && itemAberto !== null && (
          <PlayerItemCard
            key={itemAberto.id}
            item={itemAberto.item}
            textoDoPino={itemAberto.forma === 'pino' ? itemAberto.pin.description : undefined}
            onClose={closeItemCard}
            longe={itemAbertoLonge}
            takeWaiting={state.item?.phase === 'sent' && !state.item.direct}
            onTake={() => {
              // Mesma regra do "Pegar" do pino: enviado, o cartão sai e a espera fica no aviso.
              if (connection.takePin(itemAberto.id)) closeItemCard()
            }}
          />
        )}
        {!shownPin && openPin && itemAberto === null && (
          <PlayerPinCard
            pin={openPin}
            stairs={state.map.stairs}
            onClose={closePinPeloCartao}
            onRead={(pinId) => connection.markPinRead(pinId)}
            onVerAnimacao={
              openPin.kind === 'exclamacao' && openPin.cenario && isPlayerSafePinImage(openPin.image)
                ? () => {
                    // Sem `pinId`: rever a animação não é ler de novo (fechar não avisa o host).
                    const dados = revelacaoDoPino(openPin)
                    if (dados !== null) abrirRevelacao(dados)
                  }
                : undefined
            }
            travelWaiting={state.travel?.phase === 'waiting'}
            watching={(state.passageWatch ?? []).includes(openPin.id)}
            onWatch={(on) => connection.watchPassage(openPin.id, on)}
            longe={openPinFar}
            congelado={openPinCongelado}
            aBordo={openPinABordo}
            travelers={pinTravelers}
            onRequestTravel={(exitId, tokenIds) => {
              // Pedido enviado, o cartão sai: a espera fica no aviso de baixo,
              // e o mapa volta inteiro à vista enquanto o mestre decide.
              if (connection.requestTravel(openPin.id, exitId, tokenIds)) setOpenPinId(null)
            }}
            takeWaiting={state.item?.phase === 'sent' && !state.item.direct}
            onTakeItem={() => {
              // Mesma regra do pedido de passagem: enviado, o cartão sai e a espera fica no aviso.
              if (connection.takePin(openPin.id)) setOpenPinId(null)
            }}
            // CABINE DE TRANSPORTE: o cartão fica aberto — ele diz que a cabine foi chamada.
            onChamarCabine={() => connection.callCabine(openPin.id)}
            onPullLever={() => {
              // Puxou, o cartão sai: o mapa volta inteiro à vista para o jogador ver a porta mexer.
              if (connection.pullLever(openPin.id)) setOpenPinId(null)
            }}
            // FECHADURA COM SEGREDO: o cartão fica aberto; a resposta do host aparece nele.
            onTryLock={(tentativa) => connection.answerLock(openPin.id, tentativa)}
            lockPhase={state.lockAnswer?.pinId === openPin.id ? state.lockAnswer.phase : undefined}
            // LOJA COM PREÇOS: o cartão fica aberto — quem compra continua olhando a banca, e o pedido aparece nela.
            onBuy={(itemId) => connection.buy(openPin.id, itemId)}
            compra={state.compra?.pinId === openPin.id ? state.compra : undefined}
            peekWaiting={state.pinPeek?.phase === 'waiting'}
            onPeek={() => {
              // ESPIAR: o cartão sai para o quadro do outro lado tomar o lugar
              // dele; a recusa, se vier, aparece no aviso de baixo.
              if (connection.peek(openPin.id)) setOpenPinId(null)
            }}
            // O cartão fica aberto: a barra aparece (ou some) nele quando o recorte novo chega.
            onBarrar={alcancaPinoAberto ? (on) => connection.barPin(openPin.id, on) : undefined}
            // PESCA "Jogador toca no pino": pedido enviado, o cartão sai; o convite volta e abre a tela da pesca.
            onPescar={() => {
              if (connection.pedirPesca(openPin.id)) setOpenPinId(null)
            }}
            // TIRO "Jogador toca no pino": o mesmo caminho; o convite volta e abre a barraca.
            onAtirar={() => {
              if (connection.pedirTiro(openPin.id)) setOpenPinId(null)
            }}
            // FOGO "Apagar o fogo": o mesmo caminho; o convite volta (sozinho) e abre a tela do fogo.
            onApagarFogo={() => {
              if (connection.pedirFogo(openPin.id)) setOpenPinId(null)
            }}
            // BOLHA "Apagar com bolhas": o mesmo caminho; o convite volta (sozinho) e abre a tela da bolha.
            onApagarComBolhas={() => {
              if (connection.pedirBolha(openPin.id)) setOpenPinId(null)
            }}
            // ALAVANCA "Girar a alavanca": o mesmo caminho; o convite volta (sozinho) e abre a tela da alavanca.
            onGirarAlavanca={() => {
              if (connection.pedirAlavanca(openPin.id)) setOpenPinId(null)
            }}
            // PUZZLE "Examinar": pedido enviado, o cartão sai; a vista volta e abre a tela do puzzle.
            onExaminar={() => examinarPuzzle(openPin.id)}
          />
        )}
        {/* ESPIAR PELA PASSAGEM: o recorte do outro lado, por alguns segundos. Nunca entra no mapa. */}
        {state.pinPeek?.phase === 'showing' && (
          <PlayerPeek
            key={state.pinPeek.id}
            view={state.pinPeek.view}
            durationMs={state.pinPeek.durationMs}
            onClose={closePeek}
            floorColor={state.map.floorStyle.fillColor}
          />
        )}
        {state.pinPeek?.phase === 'rejected' && (
          <p key={state.pinPeek.id} className="pp-notice" role="status" aria-live="polite">
            {state.pinPeek.reason === 'too_soon'
              ? 'Espere um instante para espiar de novo.'
              : state.pinPeek.reason === 'failed'
                ? 'Não deu para ver o outro lado. Tente de novo.'
                : 'Não dá para espiar daqui. Encoste a ficha na passagem.'}
          </p>
        )}
        {/* AGIR SOBRE UMA FICHA: o cartão da ficha alheia. Enviado, ele sai: a
            espera e a resposta ficam no aviso de baixo, e o mapa volta à vista. */}
        {!shownPin && openToken && map && (
          <PlayerTokenCard
            key={openToken.id}
            token={openToken}
            onClose={closeTokenCard}
            waiting={state.tokenAction?.phase === 'waiting'}
            give={withGive(giveChoiceFor(map, ownTokens, openToken.id), (itemId) => {
              if (connection.giveItem(itemId, openToken.id)) setOpenTokenId(null)
            })}
            onSend={(action, text) => {
              if (connection.requestTokenAction(openToken.id, action, text)) setOpenTokenId(null)
            }}
          />
        )}
        {/* DOCUMENTOS (tecla D): a lista para reler, debaixo do botão da barra. Fica aberta embaixo da leitura. */}
        {gavetaDeDocumentos !== null && servePersonagens && (
          <GavetaDeDocumentos linhas={linhasDosDocumentos} instant={gavetaDeDocumentos.instant} onLer={lerDaLista} onClose={fecharGavetaDeDocumentos} />
        )}
        {/* INVENTÁRIO (tecla I): acima dos cartões e dos avisos, abaixo do alarme e da
            reconexão. "Dar a…" e "Pagar a…" são as mesmas mensagens do "Comigo"; a
            recusa do host (`state.item`) aparece dentro dele, porque o aviso de baixo fica atrás do véu. */}
        {inventory !== null && canOpenInventory && (
          <PlayerInventory
            characters={inventoryList}
            instant={inventory.instant}
            notice={state.item}
            onClose={closeInventory}
            onGive={(itemId, toTokenId) => connection.giveItem(itemId, toTokenId)}
            onPay={(toTokenId, moedas) => connection.giveCoins(toTokenId, moedas)}
            onAcender={(tokenId, itemId, acesa) => connection.acenderItem(tokenId, itemId, acesa)}
            onPedir={(pedido) => connection.pedirNaMochila(pedido)}
            onUsar={(tokenId, vagaId, alvoTokenId) => connection.usarItemFora(tokenId, vagaId, alvoTokenId)}
            itemTexts={itemTexts}
          />
        )}
        {/* FICHA DE PERSONAGEM em tela cheia: no mesmo andar do inventário (abaixo do alarme e da reconexão). */}
        {ficha !== null && state.personagens !== undefined && (
          <PlayerFicha
            quemEditaAMecanica="dono"
            sistema={state.sistemaDeRpg}
            personagens={state.personagens.personagens}
            tokens={state.personagens.tokens}
            envio={state.envioDePersonagem}
            instant={ficha.instant}
            onCriar={(tokenId) => connection.criarPersonagem(tokenId)}
            onSalvar={(base, rascunho) => connection.salvarPersonagem(base, rascunho)}
            ajustesPendentes={state.ajustesPendentes}
            ajusteFalhou={state.ajusteFalhou === true}
            onAjustar={(personagemId, ajuste) => connection.ajustarPersonagem(personagemId, ajuste)}
            // Rodada 2 (rede-1): na ordem da batalha, a forma vai só pelo menu da batalha (o host recusa o "Ativar" da ficha).
            personagensNaBatalha={state.batalhaEstado?.cartas.flatMap((carta) => (carta.personagemId === undefined ? [] : [carta.personagemId]))}
            onClose={closeFicha}
            escolherImagem={escolherImagemNoAparelho}
            resumoDoLivro={state.resumoDoLivro}
            livroDeRegras={state.livroDeRegras}
            onPedirLivro={() => connection.pedirLivro()}
            inventarioDe={inventarioDoPersonagem}
            // A sala LAN não manda a mochila da ficha (`paraOFio`): a do jogador é a do boneco.
            mochilaNoBoneco
            onDarItem={(itemId, toTokenId) => void connection.giveItem(itemId, toTokenId)}
            onAcenderItem={(tokenId, itemId, acesa) => void connection.acenderItem(tokenId, itemId, acesa)}
            onUsarItem={(tokenId, vagaId, alvoTokenId) => connection.usarItemFora(tokenId, vagaId, alvoTokenId)}
            // O Recarregar do cartão da arma equipada: o mesmo pedido do inventário (o host recusa na batalha e confere o resto).
            onRecarregarArma={(tokenId, armaVagaId, balaVagaId) =>
              tokenId === undefined ? Promise.resolve(RECARGA_SEM_A_FICHA) : connection.pedirNaMochila({ type: 'mochila.recarregar', tokenId, armaVagaId, balaVagaId })
            }
            motivoDoRecarregar={state.batalhaEstado !== undefined ? RECARGA_NA_BATALHA : null}
            // Bugs de 28/11/2026: a "Arma padrão" pela tela do dono; o host confere que a arma é dele e está equipada.
            onMarcarArmaPadrao={(tokenId, vagaId, marcar) =>
              tokenId === undefined ? Promise.resolve(PADRAO_SEM_A_FICHA) : connection.pedirNaMochila({ type: 'mochila.padrao', tokenId, vagaId, marcar })
            }
          />
        )}
        {/* MINHAS PISTAS: a pista reaberta do Caderno, com "Mostrar para…".
            Some sozinha se sair do caderno (o `clues.book` da volta não a tem). */}
        {openClue && (
          <PlayerClueCard
            key={openClue.id}
            clue={openClue}
            title={openClue.title}
            onClose={closeClue}
            escapeCloses={noCardOnTop}
            share={{
              peers: state.cluePeers,
              result: state.clueShow,
              onAskPeers: askCluePeers,
              onShow: (name) => connection.showClue(openClue.id, name),
            }}
          />
        )}
        {/* O que um colega mostrou: espera a pista aberta fechar, um cartão por vez no mesmo lugar. */}
        {state.shownClue && !openClue && semPinoNaTela && (
          <PlayerClueCard
            key={state.shownClue.id}
            clue={state.shownClue.clue}
            title={`${state.shownClue.from} mostrou: ${state.shownClue.clue.title}`}
            onClose={closeShownClue}
            escapeCloses={noCardOnTop}
            arrivedUnasked
          />
        )}
        {state.lever && (
          <p key={state.lever.id} className="pp-notice" role="status" aria-live="polite">
            {leverNoticeText(state.lever.phase)}
          </p>
        )}
        {/* `key` no id: aviso novo remonta a linha (anima e anuncia de novo). */}
        {state.item && <AvisoDoItem key={state.item.id} notice={state.item} />}
        {/* LOJA: com o cartão da banca aberto, o pedido aparece nele; fechado, aqui. */}
        {state.compra && openPin?.id !== state.compra.pinId && (
          <p key={state.compra.id} className="pp-notice" role="status" aria-live="polite">
            {compraNoticeText(state.compra)}
          </p>
        )}
        {state.alarm && (
          // `key` no id: alarme novo remonta a faixa (anima, anuncia e vibra de novo).
          <PlayerAlarmBanner key={state.alarm.id} text={state.alarm.text} vibrationTarget={typeof navigator === 'undefined' ? undefined : navigator} />
        )}
        {state.arrival ? (
          // TEXTO DE CHEGADA: o mesmo cartão, no mesmo lugar do recado. Os
          // outros esperam, guardados, até este fechar.
          <PlayerNoteCard
            key={`chegada-${state.arrival.id}`}
            title={ARRIVAL_CARD_TITLE}
            text={state.arrival.text}
            onClose={closeArrival}
            escapeCloses={noCardOnTop && !clueCardOpen}
          />
        ) : awayNotes.length > 0 ? (
          // ENQUANTO VOCÊ ESTEVE FORA: os recados que chegaram com ele fora do
          // ar, em ordem. O recado e o texto da Sala esperam ele fechar, um
          // cartão de cada vez no mesmo lugar.
          <PlayerNoteCard
            title={`Enquanto você esteve fora (${awayNotes.length})`}
            onClose={closeAwayNotes}
            escapeCloses={noCardOnTop && !clueCardOpen}
          >
            <ol className="pp-notebook">
              {awayNotes.map((note) => (
                <li key={note.id} className="pp-notebook__item">
                  <span className="pp-notebook__meta">{formatNoteTime(note.at)} · Mestre:</span> {note.text}
                </li>
              ))}
            </ol>
          </PlayerNoteCard>
        ) : (
          state.note && (
            // `key` no id: recado novo com outro aberto remonta o cartão (e a entrada anima de novo).
            // ABALO: o mesmo cartão, com a seta e a vibração de quem está na cena da origem.
            // CORREIO: o bilhete de um colega diz de quem é e por onde veio, no lugar de "Recado do mestre".
            <PlayerNoteCard
              key={state.note.id}
              title={state.note.from !== undefined && state.note.via !== undefined ? letterTitle(state.note.from, state.note.via) : undefined}
              text={state.note.text}
              onClose={closeNote}
              escapeCloses={noCardOnTop && !clueCardOpen}
              onlyYou={state.note.onlyYou === true}
              seta={state.note.seta}
              forte={state.note.forte === true}
            />
          )
        )}
        {/* AGIR SOBRE UMA FICHA: a resposta do mestre em TEXTO (o que o NPC
            responde), só a quem pediu. O mesmo cartão do recado, e a mesma
            fila: espera a chegada, os recados de fora e o recado fecharem, e o
            texto da sala espera por ela. */}
        {actionReply !== null && state.tokenAction && !state.note && !state.arrival && awayNotes.length === 0 && (
          <PlayerNoteCard
            key={state.tokenAction.id}
            title={tokenActionNoticeText(state.tokenAction)}
            text={actionReply}
            onClose={closeActionReply}
            escapeCloses={noCardOnTop && !clueCardOpen}
          />
        )}
        {/* PORTA TRANCADA (caça J3): a "Resposta só para <jogador>" do mestre
            ao pedido da porta. O mesmo cartão da resposta da ação de ficha, com
            o veredito no alto ("O mestre abriu", "A porta não abre"), na mesma
            fila, logo depois dela. */}
        {state.doorReply && actionReply === null && !state.note && !state.arrival && awayNotes.length === 0 && (
          <PlayerNoteCard
            key={state.doorReply.id}
            title={doorRequestText(state.doorReply.answer)}
            text={state.doorReply.reply}
            onClose={closeDoorReply}
            escapeCloses={noCardOnTop && !clueCardOpen}
          />
        )}
        {/* AGIR SOBRE UMA FICHA, do outro lado: o mestre deixou um colega
            fazer algo com a ficha DELE. Mesma fila do cartão da resposta,
            logo depois dela (e da resposta da porta). */}
        {state.actedOn && actionReply === null && !state.doorReply && !state.note && !state.arrival && awayNotes.length === 0 && (
          <PlayerNoteCard
            key={state.actedOn.id}
            title={actedOnTitle(state.actedOn)}
            text={state.actedOn.text}
            onClose={closeActedOn}
            escapeCloses={noCardOnTop && !clueCardOpen}
          />
        )}
        {/* TEXTO DA SALA: o mesmo cartão, com o nome da Sala no alto. Um
            cartão de cada vez no mesmo lugar: com recado aberto, o texto da
            sala espera o recado fechar em vez de ficar por baixo dele. */}
        {state.roomText && !state.note && !state.arrival && awayNotes.length === 0 && actionReply === null && !state.doorReply && !state.actedOn && (
          <PlayerNoteCard
            key={state.roomText.id}
            title={state.roomText.title || 'Ao entrar'}
            text={state.roomText.text}
            onClose={closeRoomText}
            escapeCloses={noCardOnTop && !clueCardOpen}
          />
        )}
        {state.troca && (
          // MOEDAS E TROCA: a oferta do mestre, embaixo, sem brigar com o recado no alto.
          // `key` no offerId: oferta nova remonta o cartão (a contraproposta aberta não sobra).
          <PlayerTradeCard
            key={state.troca.offerId}
            troca={state.troca}
            mochila={tradeStock.items}
            moedas={tradeStock.moedas}
            onAnswer={(accept) => void connection.answerTrade(accept)}
            onCounter={(itemIds, moedas) => void connection.counterTrade(itemIds, moedas)}
            onDismiss={() => connection.dismissTrade()}
          />
        )}
        {state.paused && (
          // Fixo enquanto durar a pausa: é o que explica por que a ficha volta ao lugar.
          <p className="pp-notice pp-notice--pause" role="status" aria-live="polite">
            O mestre está com o outro grupo
          </p>
        )}
        {!state.paused && avisoCongelado !== null && (
          // CONGELAR FICHA: fixo enquanto o mestre segura a ficha dele, no lugar
          // da pausa — com a cena pausada, o aviso dela já diz que nada anda.
          <p className="pp-notice pp-notice--congelado" role="status" aria-live="polite">
            {avisoCongelado}
          </p>
        )}
        <PlayerCallButton call={state.call} onRaise={(reason, text) => connection.raiseHand(reason, text)} onLower={() => connection.lowerHand()} />
        {state.secretCheck && (
          // `key` no id: pedido novo com outro aberto começa com o campo vazio.
          <PlayerSecretCheckCard key={state.secretCheck.id} label={state.secretCheck.label} onAnswer={(result) => connection.answerSecretCheck(result)} />
        )}
        {state.secretCheckNotice && !state.secretCheck && (
          // No lugar do cartão que acabou de fechar; um pedido novo toma o lugar do aviso.
          <p key={state.secretCheckNotice.id} className="pp-notice pp-notice--secret" role="status" aria-live="polite">
            {SECRET_CHECK_NOTICE_TEXT[state.secretCheckNotice.kind]}
          </p>
        )}
        {state.noise && (
          // `key` no id: ruído novo remonta o aviso, e a entrada e o prazo da saída recomeçam.
          <PlayerNoiseCue key={state.noise.id} dir={state.noise.dir} />
        )}
        {/* BILHETE NO LUGAR: o bilhete tocado no mapa, no mesmo cartão do recado.
            Espera chegada, recados de fora, recado e texto de Sala fecharem: um cartão de cada vez no mesmo lugar. */}
        <PlayerMarkCard
          marcas={state.map.marcas}
          openMarkId={openMarkId}
          aguardando={Boolean(state.arrival) || awayNotes.length > 0 || Boolean(state.note) || actionReply !== null || Boolean(state.doorReply) || Boolean(state.roomText)}
          onClose={closeMark}
          escapeCloses={noCardOnTop && !clueCardOpen}
        />
        {/* CAMINHO DA RÉGUA: "Mostrar a…" com uma medida solta, e o aviso do
            caminho que um colega mostrou. Acima dos avisos de baixo, sem cobri-los (`pilhaDoPe.ts`).
            Olhando outro andar, a medida solta é do andar atual: o "Mostrar a…" espera a volta. */}
        {((measureArmed && measuredRoute !== null && otherFloor === null) || state.sharedRoute) && (
          <div className="pp-route-dock">
            {state.sharedRoute && <PlayerSharedRouteNotice key={state.sharedRoute.id} from={state.sharedRoute.from} onDismiss={dismissSharedRoute} />}
            {measureArmed && measuredRoute !== null && otherFloor === null && (
              <PlayerRouteShare
                peers={state.routePeers}
                result={state.routeShow}
                onAskPeers={askRoutePeers}
                onShow={(name) => connection.showRoute(name, measuredRoute)}
              />
            )}
          </div>
        )}
        {/* PESCA no pino: o host não deixou (o cartão já fechou ao pedir). Some sozinho. */}
        {state.objetoRecusado && (
          <p key={state.objetoRecusado.id} className="pp-notice pp-notice--travel" role="status" aria-live="polite">
            {textoDaRecusaDoObjeto(state.objetoRecusado.motivo)}
          </p>
        )}
        {/* ESTÁTUAS NO MAPA (01/12): com a ficha encostada numa estátua que anda, Empurrar e Puxar; a resposta do host some sozinha. */}
        {state.map && (
          <EmpurrarEstatua
            props={state.map.props}
            tokens={state.map.tokens}
            minhas={ownTokens}
            grid={state.map.grid}
            {...(state.estatuaAviso === undefined ? {} : { aviso: state.estatuaAviso })}
            empurrar={(propId, tokenId, direcao, puxar) => connection.empurrarEstatua(propId, tokenId, direcao, puxar)}
          />
        )}
        {/* PUZZLE: o host não deixou entrar (o cartão já fechou ao pedir), ou o mestre fechou a tela. Somem sozinhos. */}
        {state.puzzleRecusado && (
          <p key={`recusa-${state.puzzleRecusado.id}`} className="pp-notice pp-notice--travel" role="status" aria-live="polite">
            {textoDaRecusaDoPuzzle(state.puzzleRecusado.motivo)}
          </p>
        )}
        {/* DOCUMENTOS: o host não deixou ler (longe, já pegaram, o mestre apagou). Some sozinho. */}
        {state.documentoRecusado && (
          <p key={`documento-${state.documentoRecusado.id}`} className="pp-notice pp-notice--travel" role="status" aria-live="polite">
            {textoDaRecusaDoDocumento(state.documentoRecusado.motivo)}
          </p>
        )}
        {puzzleFechado && !state.puzzleRecusado && (
          <p key={`fechado-${puzzleFechado.id}`} className="pp-notice pp-notice--travel" role="status" aria-live="polite">
            {puzzleFechado.texto}
          </p>
        )}
        {state.pescaRecusada && (
          <p key={state.pescaRecusada.id} className="pp-notice pp-notice--travel" role="status" aria-live="polite">
            {textoDaRecusaDaPesca(state.pescaRecusada.motivo)}
          </p>
        )}
        {/* JOGOS DE MESA: o host não abriu a mesa (longe, sem jogo, ocupada). Some sozinho. */}
        {state.jogoDeMesaRecusada && (
          <p key={state.jogoDeMesaRecusada.id} className="pp-notice pp-notice--travel" role="status" aria-live="polite">
            {textoDaRecusaDaMesa(state.jogoDeMesaRecusada.motivo)}
          </p>
        )}
        {/* TIRO no pino: o host não deixou (o cartão já fechou ao pedir). Some sozinho. */}
        {state.tiroRecusado && (
          <p key={state.tiroRecusado.id} className="pp-notice pp-notice--travel" role="status" aria-live="polite">
            {textoDaRecusaDoTiro(state.tiroRecusado.motivo)}
          </p>
        )}
        {/* FOGO no pino: o host não deixou (o cartão já fechou ao pedir). Some sozinho. */}
        {state.fogoRecusado && (
          <p key={state.fogoRecusado.id} className="pp-notice pp-notice--travel" role="status" aria-live="polite">
            {textoDaRecusaDoFogo(state.fogoRecusado.motivo)}
          </p>
        )}
        {/* BOLHA no pino: o host não deixou (o cartão já fechou ao pedir). Some sozinho. */}
        {state.bolhaRecusado && (
          <p key={state.bolhaRecusado.id} className="pp-notice pp-notice--travel" role="status" aria-live="polite">
            {textoDaRecusaDaBolha(state.bolhaRecusado.motivo)}
          </p>
        )}
        {/* ALAVANCA no pino: o host não deixou (o cartão já fechou ao pedir). Some sozinho. */}
        {state.alavancaRecusado && (
          <p key={state.alavancaRecusado.id} className="pp-notice pp-notice--travel" role="status" aria-live="polite">
            {textoDaRecusaDaAlavanca(state.alavancaRecusado.motivo)}
          </p>
        )}
        {state.travel && (
          <p key={state.travel.id} className="pp-notice pp-notice--travel" role="status" aria-live="polite">
            {travelNoticeText(state.travel)}
            {/* DESISTIR: só quem espera o MESTRE (o pino livre não espera ninguém). */}
            {state.travel.phase === 'waiting' && !state.travel.direct && (
              <button type="button" className="pp-notice__action" disabled={state.travel.cancelling === true} onClick={() => connection.cancelTravel()}>
                {state.travel.cancelling === true ? 'Desistindo…' : 'Desistir'}
              </button>
            )}
          </p>
        )}
        {state.passageOpened && (
          // "Me avise quando der": a passagem que ele marcou abriu. Não diz
          // para onde leva — só que agora dá para tentar de novo.
          <p key={state.passageOpened.id} className="pp-notice pp-notice--opened" role="status" aria-live="polite">
            {PASSAGE_OPENED_TEXT}
          </p>
        )}
        {openPointMenu && (
          <PointActionMenu
            screenX={openPointMenu.screenX}
            screenY={openPointMenu.screenY}
            onSignal={() => {
              // O mesmo ponto do gesto: o host estende aos colegas o sinal que só o mestre viu.
              connection.sendSignal(openPointMenu.x, openPointMenu.y)
              setPointMenu(null)
            }}
            onChoose={(action) => {
              connection.sendPointAction(action, openPointMenu.x, openPointMenu.y)
              setPointMenu(null)
            }}
            walk={
              openPointMenu.tokenId === null
                ? undefined
                : {
                    canWalk: pointMenuLegs !== null,
                    onWalk: () => {
                      // Cada trecho vai ao mestre como um movimento comum, validado lá; a recusa aparece no aviso de baixo.
                      if (pointMenuLegs !== null && openPointMenu.tokenId !== null) connection.requestWalk(openPointMenu.tokenId, pointMenuLegs)
                      setPointMenu(null)
                    },
                  }
            }
            onClose={closePointMenu}
          />
        )}
        {menuDaFichaAberto !== null && auraDoMenu !== null && (
          <MenuDaFichaDoJogador
            // Outra ficha (ou a mesma de novo) remonta o menu, e o foco volta ao item.
            key={`${menuDaFichaAberto.tokenId}-${menuDaFichaAberto.screenX}-${menuDaFichaAberto.screenY}`}
            screenX={menuDaFichaAberto.screenX}
            screenY={menuDaFichaAberto.screenY}
            aura={auraDoMenu}
            onAura={(ligada) => {
              connection.setOwnTokenAura(menuDaFichaAberto.tokenId, ligada)
              setMenuDaFicha(null)
            }}
            onClose={fecharMenuDaFicha}
          />
        )}
        {state.pointNotice && (
          <p key={state.pointNotice.id} className="pp-notice pp-notice--point" role="status" aria-live="polite">
            {pointNoticeText(state.pointNotice)}
          </p>
        )}
        {/* MODO BATALHA (B6): o host parou a ficha antes da prévia; o número é o real. */}
        {state.esbarrou && (
          <p key={state.esbarrou.id} className="pp-notice pp-notice--esbarrou" role="status" aria-live="polite">
            {state.esbarrou.texto}
          </p>
        )}
        {/* MODO BATALHA (B6, decisão 3): só o mestre zera os caminhos; o jogador fica sabendo. */}
        {state.caminhosZerados && !state.esbarrou && (
          <p key={state.caminhosZerados.id} className="pp-notice" role="status" aria-live="polite">
            O mestre zerou os caminhos.
          </p>
        )}
        {/* Porta e movimento avisam no mesmo lugar: vale o mais novo (`latestActionNotice`).
            A porta "Trancada" traz o "Pedir ao mestre" com o "o que você faz?" (e o "Usar <chave>" de quem a tem). */}
        {state.doorNotice && !moveNoticeShown && (
          <PlayerDoorNotice
            key={state.doorNotice.id}
            notice={state.doorNotice}
            onRequest={(wallId, how, texto) => connection.requestDoor(wallId, how, texto)}
            onUseKey={(wallId) => connection.useDoorKey(wallId)}
            onClose={() => connection.dismissDoorNotice()}
          />
        )}
        {state.doorRequest && (
          <p key={state.doorRequest.id} className="pp-notice" role="status" aria-live="polite">
            {doorRequestText(state.doorRequest.phase)}
          </p>
        )}
        {state.tokenAction && actionReply === null && (
          <p key={state.tokenAction.id} className="pp-notice pp-notice--action" role="status" aria-live="polite">
            {tokenActionNoticeText(state.tokenAction)}
          </p>
        )}
        {state.hide?.phase === 'rejected' && (
          <p key={state.hide.id} className="pp-notice" role="status" aria-live="polite">
            {HIDE_NOTICE_TEXT[state.hide.reason]}
          </p>
        )}
        {actionNotice && moveNoticeShown && (
          // `key` no id: o mesmo aviso repetido reinicia a animação de entrada.
          <p key={actionNotice.id} className="pp-notice" role="status" aria-live="polite">
            {actionNotice.text}
          </p>
        )}
        {/* Mesmo lugar do aviso de ação: com uma recusa na tela, ela vale mais (é do gesto de agora). */}
        {state.mapShared && !actionNotice && (
          <p key={state.mapShared.id} className="pp-notice" role="status" aria-live="polite">
            {mapSharedNoticeText(state.mapShared.from)}
          </p>
        )}
        {state.hazardNotice && (
          // ZONA DE PERIGO: "Você entrou no fogo!". `key` no id reanuncia a cada entrada.
          <p key={state.hazardNotice.id} className="pp-notice" role="alert">
            {hazardNoticeText(state.hazardNotice.kind)}
          </p>
        )}
        {/* ENCONTRO MARCADO: "Bia chegou" / "O prazo acabou". Quem espera costuma olhar a mesa: fica até fechar ou 1 min. */}
        {state.waitEnded && (
          <div key={state.waitEnded.id} className="pp-notice pp-notice--wait" role="status" aria-live="polite">
            <span>{textoDoFimDaEspera(state.waitEnded.end)}</span>
            <button type="button" className="pp-notice__close" onClick={closeWaitEnded}>
              Fechar
            </button>
          </div>
        )}
        {/* ANIMAÇÃO DO CENÁRIO: por cima do cartão do pino "!", até o "Pular" ou o fim. `key` por leitura: cada uma recomeça com o próprio texto. */}
        {revelacao && (
          <CenarioOverlay key={chaveDaRevelacao(revelacao)} imagem={revelacao.imagem} nome={revelacao.nome} descricao={revelacao.descricao} onFim={fecharRevelacao} />
        )}
        {/* DANÇA: o convite do mestre abre a tela da dança por cima do mapa, até o resultado ou o encerramento. */}
        {state.danca && <DancaOverlay danca={state.danca} playerId={state.playerId} acoes={connection} fontesDaMusica={musicaDaSala} {...ajustesDaDanca} />}
        {state.pesca && <PescaOverlay pesca={state.pesca} playerId={state.playerId} acoes={connection} {...ajustesDaPesca} />}
        {/* JOGOS DE MESA (F6): escolha, convites e a janela da partida, por cima do mapa. */}
        {state.jogoDeMesa && <JogoDeMesaNaTela jogo={state.jogoDeMesa} eu={state.selfName ?? ''} acoes={connection} />}
        {state.fogo && <FogoOverlay fogo={state.fogo} playerId={state.playerId} acoes={connection} />}
        {/* BOLHA D'ÁGUA: o convite (do mestre ou do pino) abre por cima do mapa, até o resultado ou o encerramento. */}
        {state.bolha && <BolhaOverlay bolha={state.bolha} playerId={state.playerId} acoes={connection} />}
        {/* ALAVANCA DA PONTE: o convite (do mestre ou do pino) abre por cima do mapa, até o resultado ou o encerramento. */}
        {state.alavanca && <AlavancaOverlay alavanca={state.alavanca} playerId={state.playerId} acoes={connection} />}
        {/* TIRO: o convite da barraca abre por cima do mapa, até o jogador sair. */}
        {/* BAÚ, CAIXA E BARRIL: o minigame do objeto que o mestre abriu nesta tela, até o Fechar. */}
        {state.objeto && (
          <JogoDeAbrirOverlay
            key={state.objeto.sessao}
            jogo={state.objeto.jogo}
            nomeDoObjeto={state.objeto.nome}
            semente={state.objeto.semente}
            dificuldade={state.objeto.dificuldade}
            aoVencer={() => connection.venceuObjeto()}
            aoFechar={() => connection.fecharObjeto()}
            desfecho={state.objeto.desfecho}
            recusa={state.objeto.recusa === null ? null : textoDaRecusaDoObjeto(state.objeto.recusa)}
          />
        )}
        {state.tiro && <TiroOverlay tiro={state.tiro} playerId={state.playerId} acoes={connection} {...ajustesDoTiro} />}
        {/* DOCUMENTOS: com papel no chão ou documento na lista, a 1ª leitura não pode travar; o aquecimento pinta as camadas do papel antes, com a tela parada. */}
        {servePersonagens && ((map?.papeisNoChao?.length ?? 0) > 0 || linhasDosDocumentos.length > 0) && <AquecimentoDoPapel />}
        {/* DOCUMENTOS: o papel aberto, como o host o montou para ELE. Remonta a cada leitura (a página volta para a primeira). */}
        {/* Com a tela do puzzle aberta (o "Ler" da dica), o papel sobe para cima dela. */}
        {documentoAberto && (
          <PorCimaDoPuzzle ativo={state.puzzle !== undefined}>
            <LeituraDoDocumento
              key={documentoAberto.id}
              aberto={documentoAberto}
              de={pedidoDeLeitura?.de ?? null}
              instant={pedidoDeLeitura?.instant ?? false}
              nomeDoItem={nomeDoItemQueLeu}
              onClose={fecharLeituraDoDocumento}
            />
          </PorCimaDoPuzzle>
        )}
        {/* PUZZLE: a vista do host abre a tela do puzzle por cima do mapa, até o "Sair" ou o mestre fechar. */}
        {state.puzzle && (
          <PuzzleNaRede
            key={state.puzzle.desafioId}
            puzzle={state.puzzle}
            eu={euNoPuzzle}
            pv={pvNoPuzzle}
            onAgir={agirNoPuzzle}
            onSair={sairDoPuzzle}
            onFechado={puzzleFoiFechado}
            onLerDica={lerDaLista}
            porBaixo={documentoAberto !== undefined}
          />
        )}
        {/* TRANSIÇÃO ESPECIAL: por cima de tudo, até o "Pular" ou o fim da animação. */}
        {state.transicao && <TransicaoOverlay nonce={state.transicao.nonce} escolha={state.transicao.escolha} antes={state.transicao.mapaNovo} nome={state.transicao.nome} />}
        {/* MODO BATALHA (B5): a abertura que o mestre escolheu ao ligar a batalha, no volume e no movimento deste aparelho. */}
        <AberturaDeBatalhaOverlay
          abertura={state.batalhaIniciada}
          aoFicarPronta={(preparo) => connection.informarCutscenePronta(preparo)}
          aoCarregar={(preparo) => connection.informarCutsceneCarregando(preparo)}
        />
        {/* CUTSCENE EM VÍDEO: o vídeo do mestre, no volume deste aparelho; sem pular. */}
        <CutsceneDeVideoOverlay cutscene={state.cutsceneVideo} aoTerminar={(exibicao) => connection.terminarCutsceneVideo(exibicao)} aoFalhar={(exibicao) => connection.falharCutsceneVideo(exibicao)} />
        {reconnecting}
      </PlayerErrorBoundary>
    )
  }

  // `playing` sem mapa é o intervalo entre o resume e o primeiro snapshot: mesma espera.
  if (state.status === 'waiting' || state.status === 'playing') {
    return (
      <>
        {reconnecting}
        <WaitingScreen
          code={code}
          typedName={typedName}
          hostName={hostName}
          seatOptions={state.seatOptions ?? NO_SEAT_OPTIONS}
          seatClaim={state.seatClaim}
          onClaimSeat={(tokenId) => connection.claimSeat(tokenId)}
          // Trocar de nome NÃO esquece o resume: o mestre reaproveita o mesmo
          // registro e só troca o nome, sem virar um segundo jogador na lista.
          onRename={() => onLeave({ text: 'Escolha outro nome e entre de novo.', tone: 'info' })}
          onLeave={onQuit}
        />
        <PlayerScreenAwake active={screenAwake} />
        {/* CUTSCENE EM VÍDEO: quem ainda espera um personagem também está na conta da mesa (baixa e avisa "pronta"); tem de ver o vídeo. */}
        <CutsceneDeVideoOverlay cutscene={state.cutsceneVideo} aoTerminar={(exibicao) => connection.terminarCutsceneVideo(exibicao)} aoFalhar={(exibicao) => connection.falharCutsceneVideo(exibicao)} />
      </>
    )
  }

  let message: string
  let tone: Notice['tone'] = 'info'
  /** O que a frase não cabe: explicação, prova de vida, lista do que conferir. */
  let detail: ReactNode = null
  const actions: ScreenAction[] = []
  switch (state.status) {
    case 'connecting':
      if (handshakeOverdue) {
        // Sem `bad_code` nem `close`: o mestre simplesmente não respondeu. A
        // tela não tem como saber QUAL das causas é, então lista as três e
        // deixa o jogador conferir — chutar uma delas seria mentir.
        tone = 'error'
        message = `A mesa online ${code} não respondeu.`
        detail = (
          <div className="pe-explain">
            <p className="pe-hint">
              A conexão com o computador do mestre abriu, mas ninguém respondeu em{' '}
              {Math.round(HANDSHAKE_DEADLINE_MS / 1000)} segundos.
            </p>
            <ul className="pe-checklist">
              <li>O Labirinto precisa estar aberto no computador do mestre, com a mesa online no ar.</li>
              <li>Você e ele precisam estar na mesma rede — o mesmo Wi-Fi da casa.</li>
              <li>Confira o código com ele: você entrou com {code}.</li>
            </ul>
          </div>
        )
        actions.push({
          label: 'Reconectar',
          primary: true,
          // Reinicia o prazo: sem isto a tela voltaria a "Conectando…" e ficaria
          // lá para sempre, porque o estado já era `connecting` antes do clique.
          run: () => {
            setAttempt((n) => n + 1)
            connection.reconnect()
          },
        })
        actions.push({ label: 'Entrar em outra mesa online', run: () => onQuit() })
      } else {
        message = 'Conectando…'
        detail = (
          <p className="pe-live">
            <span className="pe-dot" aria-hidden="true" />
            <span>Procurando a mesa online {code} na rede.</span>
          </p>
        )
        // Desistir no meio da espera é direito dele, e volta ao formulário com
        // código e nome preenchidos. Discreto de propósito: a ação esperada é esperar.
        actions.push({ label: 'Cancelar', run: () => onLeave() })
      }
      break
    case 'kicked':
      message = 'Você foi removido da mesa online pelo mestre.'
      actions.push({ label: 'Voltar', primary: true, run: () => onLeave() })
      break
    case 'closed':
      // Sem Reconectar: a sala não existe mais.
      message = 'O mestre encerrou a mesa online.'
      actions.push({ label: 'Voltar', primary: true, run: () => onLeave() })
      break
    case 'replaced':
      // A mesma pessoa, noutra aba: a mesa segue lá. "Usar aqui" traz a
      // sessão para esta aba (e a outra recebe este mesmo aviso). Sair não
      // esquece o resume: ele é o da outra aba também.
      message = 'Você abriu a mesa online em outra aba ou aparelho.'
      detail = <p className="pe-hint">Sua ficha e o que você já explorou continuam lá. Para jogar por esta tela, toque em Usar aqui.</p>
      actions.push({ label: 'Usar aqui', primary: true, run: () => connection.reconnect() })
      actions.push({ label: 'Sair', run: () => onLeave() })
      break
    case 'error': {
      const reason = state.error ?? 'unknown'
      tone = 'error'
      message = REASON_TEXT[reason] ?? `Erro: ${reason}`
      if (reason === 'connection_lost') {
        actions.push({ label: 'Reconectar', primary: true, run: () => connection.reconnect() })
        // Beco sem saída até aqui: o único botão tentava a MESMA sala, e quando
        // ela não existe mais (o mestre fechou o app, o Wi-Fi do celular mudou)
        // o jogador ficava preso na mensagem, sem caminho de volta. Esquece o
        // resume: retomar aquela sessão é justamente o que não funciona mais.
        actions.push({ label: 'Entrar em outra mesa online', run: () => onQuit() })
      } else {
        // Código errado volta ao formulário COM o que ele digitou: o nome estava certo.
        actions.push({
          label: 'Corrigir e entrar de novo',
          primary: true,
          run: () => onLeave({ text: message, tone: 'error', reason }),
        })
      }
      break
    }
  }

  return (
    <Screen>
      <p role="status" aria-live="polite" className={tone === 'error' ? 'pe-notice pe-notice--error' : 'pe-notice'}>
        {message}
      </p>
      {detail}
      {actions.length > 0 && (
        <div className="pe-actions">
          {actions.map((action) => (
            <button
              key={action.label}
              type="button"
              className={action.primary === true ? 'pe-btn pe-btn--primary' : 'pe-btn'}
              onClick={action.run}
            >
              {action.label}
            </button>
          ))}
        </div>
      )}
    </Screen>
  )
}

interface ActiveSession {
  connection: PlayerConnection
  code: string
  typedName: string
  /** ENTRAR PELO LOBBY: entrou com o bilhete; até o `welcome`, a tela é "Entrando como…". */
  peloConvite: boolean
}

export function PlayerApp() {
  // Só leitura aqui (o StrictMode chama o inicializador duas vezes); quem apaga a URL é o efeito de abertura.
  const [conviteNaUrl] = useState<ConviteNaUrl>(() => conviteDoFragmento(window.location.hash))
  /** O convite ainda não virou conexão: o primeiro quadro já diz "Entrando como…", sem piscar o formulário. */
  const [conviteAguardando, setConviteAguardando] = useState<Convite | null>(() => (conviteNaUrl.tipo === 'convite' ? conviteNaUrl.convite : null))
  const [lastJoin, setLastJoin] = useState<LastJoin>(readLastJoin)
  /** CONTAS: a conta lembrada neste aparelho (só o nome; o segredo fica com a conexão). */
  const [remembered, setRemembered] = useState<string | null>(() => contaLembrada(resumeStorageOrNull()))
  const [session, setSession] = useState<ActiveSession | null>(null)
  /** Nome com que o mestre registrou o jogador; `null` até o `welcome` chegar. */
  const [hostName, setHostName] = useState<string | null>(null)
  const [notice, setNotice] = useState<Notice>(() => (conviteNaUrl.tipo === 'torto' ? CONVITE_VENCEU : JOIN_NOTICE))
  /**
   * A retomada é UMA por abertura de página. O ref (e não um estado) porque o
   * StrictMode monta o efeito duas vezes no desenvolvimento: sem ele seriam
   * dois WebSocket e o mestre veria o mesmo amigo entrar como "Ana" e "Ana (2)".
   */
  const rejoined = useRef(false)

  /**
   * Tira a tela de abertura de `player.html` assim que o app existe. Ela é
   * fixa e opaca, e sai depois da primeira pintura — por isso nunca aparecem
   * as duas juntas nem pisca preto entre uma e outra. Se este efeito nunca
   * rodar (módulo que não chega, render que explode no primeiro quadro), a
   * tela de abertura FICA, e ela mesma diz o que fazer: é a rede de segurança
   * mais rasteira do produto.
   */
  useEffect(() => {
    document.getElementById('lb-boot')?.remove()
  }, [])

  useEffect(() => () => session?.connection.close(), [session])

  // SONS DE CLIMA: nascem e morrem com a conexão da sessão. A conexão nasce no
  // `join()`, fora de efeito, e cada entrada troca a sessão: o efeito tira os
  // ouvintes da anterior antes de pôr os da nova, e nunca há duas tocando.
  useEffect(() => (session === null ? undefined : instalarSonsDoJogador(session.connection)), [session])

  // SONS AO VIVO (F5): o que o mestre toca, preso à mesma conexão; a faixinha lê a instalação de agora.
  const [sonsAoVivo, setSonsAoVivo] = useState<SonsAoVivo | null>(null)
  useEffect(() => {
    if (session === null) return undefined
    const sons = instalarSonsAoVivo(session.connection)
    setSonsAoVivo(sons)
    return () => {
      sons.desinstalar()
      setSonsAoVivo(null)
    }
  }, [session])

  // Recarregou a página (ou abriu o QR numa aba nova) com a sessão deste
  // aparelho ainda viva: volta direto para a sala, sem passar pelo formulário
  // e como a mesma pessoa. `join` é declaração de função (içada).
  useEffect(() => {
    if (rejoined.current) return
    rejoined.current = true
    // ENTRAR PELO LOBBY: o convite (bom ou torto) sai da URL antes de tudo, e
    // vence a retomada — quem clicou no Lobby agora quer entrar por ele.
    if (conviteNaUrl.tipo !== 'nenhum') apagarConviteDaUrl()
    if (conviteNaUrl.tipo === 'torto') return
    if (conviteNaUrl.tipo === 'convite') {
      const { code, nome, bilhete } = conviteNaUrl.convite
      setConviteAguardando(null)
      join(code, nome, { bilhete })
      return
    }
    const { code, name } = lastJoin
    if (!hasResumeFor(code)) return
    // CONTAS: o aparelho lembrado volta como a conta, não pelo nome digitado da última vez.
    if (remembered !== null) join(code, remembered, 'aparelho')
    else if (name.trim().length > 0) join(code, name)
  }, [])

  function join(code: string, name: string, conta?: PlayerConnectionOptions['conta']) {
    setHostName(null)
    const peloConvite = typeof conta === 'object' && 'bilhete' in conta
    // Com conta (PIN ou aparelho lembrado): a próxima abertura do formulário já mostra o PIN.
    // Pelo convite, não: quem entra pelo Lobby pode nem ter PIN, e o caminho de volta é o Lobby.
    const ultima: LastJoin = { code, name, conta: conta !== undefined && !peloConvite }
    setLastJoin(ultima)
    rememberLastJoin(ultima)
    const connection = createPlayerConnection({
      url: socketUrl(),
      code,
      name,
      createSocket: (url) =>
        observeSocket(new WebSocket(url), (data) => {
          const registered = welcomeName(data)
          if (registered !== null) setHostName(registered)
        }),
      storage: resumeStorageOrNull(),
      isHidden: () => document.visibilityState === 'hidden',
      // Pelo link público (4G), o mapa chega comprimido; na rede local, texto como sempre.
      aceitaGzip: pedeGzip(window.location.hostname),
      ...(conta === undefined ? {} : { conta }),
    })
    setSession({ connection, code, typedName: name, peloConvite })
  }

  /** Recusado antes do `welcome`: o formulário, com o código e o nome do convite, diz para voltar ao Lobby. */
  function recusarConvite(reason: string) {
    if (reason === CONVITE_SEM_RESPOSTA) leave(conviteSemResposta(lastJoin.code))
    else leave(reason === 'connection_lost' ? CONVITE_SEM_CONEXAO : CONVITE_VENCEU)
  }

  /** CONTAS: com PIN, entra com a conta (e o aparelho fica lembrado); sem PIN, só pelo nome, como sempre. */
  function joinFromForm(code: string, name: string, pin: string) {
    if (pin.length === 0) join(code, name)
    else join(code, name, { pin, rotulo: rotuloDoNavegador(navigator.userAgent, navigator.maxTouchPoints > 1) })
  }

  function leave(next?: Notice) {
    setNotice(next ?? JOIN_NOTICE)
    setHostName(null)
    setSession(null)
    // A conexão pode ter guardado o aparelho (entrou com PIN) ou esquecido (o mestre o esqueceu).
    setRemembered(contaLembrada(resumeStorageOrNull()))
  }

  function quit() {
    forgetResume()
    leave()
  }

  /** "Sair": deixa a sala E a conta deste aparelho — a próxima entrada pede nome (e PIN) de novo. */
  function signOut() {
    esquecerContaLembrada(resumeStorageOrNull())
    quit()
  }

  if (!session) {
    if (conviteAguardando !== null) return <EntrandoComo nome={conviteAguardando.nome} />
    return (
      <JoinForm
        initial={lastJoin}
        notice={notice}
        remembered={remembered}
        onJoin={joinFromForm}
        onJoinRemembered={(code) => {
          if (remembered !== null) join(code, remembered, 'aparelho')
        }}
        onForgetAccount={() => {
          esquecerContaLembrada(resumeStorageOrNull())
          setRemembered(null)
        }}
      />
    )
  }
  const sessao = (
    <Session
      connection={session.connection}
      code={session.code}
      typedName={session.typedName}
      hostName={hostName}
      onLeave={leave}
      onQuit={quit}
      onSignOut={signOut}
    />
  )
  return (
    <>
      {session.peloConvite ? (
        <EntradaPeloConvite connection={session.connection} nome={session.typedName} onRecusa={recusarConvite} onCancel={() => leave()}>
          {sessao}
        </EntradaPeloConvite>
      ) : (
        sessao
      )}
      <FaixaTocarParaOuvir sons={sonsAoVivo} />
    </>
  )
}
