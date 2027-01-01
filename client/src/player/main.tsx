import './pagina/ordemDosEstilos'
import { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { themeCss } from '../theme'
import { contaLembrada, createPlayerConnection, esquecerContaLembrada } from './playerConnection'
import type { PlayerConnectionOptions } from './playerConnection'
import { rotuloDoNavegador } from './rotuloDoAparelho'
import { instalarSonsDoJogador } from './sonsDoJogador'
import { instalarSonsAoVivo, type SonsAoVivo } from './sonsAoVivoDoJogador'
import { instalarSonsDosObjetos } from './sonsDosObjetosDoJogador'
import { FaixaTocarParaOuvir } from './FaixaTocarParaOuvir'
import { pedeGzip } from '../net/pacoteComprimido'
import type { PlayerConnection } from './playerConnection'
import { PlayerView } from './PlayerView'
import { CanhaoDaJogadora } from './vista/CanhaoDaJogadora'
import { faixasDaRocha } from './vista/facesDaRocha'
import { ColheitaDaJogadora } from './vista/ColheitaDaJogadora'
import { PassagemDaJogadora } from './vista/PassagemDaJogadora'
import { PecasDeUsoDaJogadora } from './quadro/PecasDeUsoDaJogadora'
import { QuadroDaJogadora } from './quadro/QuadroDaJogadora'
import { fichasNoRetrato, VistaDoPredioNaTela } from './vista/VistaDoPredioNaTela'
import { CampanhaDoJogador } from './pagina/CampanhaDoJogador'
import { jogoPorCima } from './AvisoDeViagem'
import { ImagemMostrada } from './imagemMostrada/ImagemMostrada'
import { NarracaoNaTela } from './narracao/NarracaoNaTela'
import { PlayerMarkCard } from './PlayerMarkCard'
import { isPointInsideMap } from '../lib/pointActions'
import { PlayerErrorBoundary } from './ErrorBoundary'
import { FurtividadeDaJogadora } from './vista/FurtividadeDaJogadora'
import { folegoDoMostrador } from './conexao/folegoDaFicha'
import { folhaNaTela } from './conexao/despachoDoMundo'
import { usarMundoDeLonge, ZOOM_LIVRE } from './mundo/usarMundoDeLonge'
import { PedraNoMapa } from './vista/PedraNoMapa'
import { DetectorNoMapa } from '../components/detector/DetectorNoMapa'
import { EcoNoMapa } from '../components/eco/EcoNoMapa'
import { usarPedra } from './vista/usarPedra'
import { AvisoDoTremNaTela } from './vista/AvisoDoTremNaTela'
import { MAPA_DA_JOGADORA } from './vista/seletorDoMapa'
import { vezTokenIdDoJogador } from '../components/batalha/dadosDaFaixa'
import { ultimoGestoDoJudge } from '../pixi/judgeDoMapa'
import { estaNaMesa, type SessionProps, type Notice } from './pagina/tipos'
import { type LastJoin, readLastJoin, resumeStorageOrNull, JOIN_NOTICE, hasResumeFor, rememberLastJoin, socketUrl, observeSocket, welcomeName, forgetResume } from './pagina/memoriaDaEntrada'
import { NO_TOKENS, NO_VISION, IGNORE_MOVE, NO_SIGNALS, NO_DESTINATIONS, NO_PLAYER_LASERS, SEM_ECOS, SEM_OBJETOS } from './pagina/constantes'
import { AwayScreen, JoinForm } from './pagina/telasDeEntrada'
import { type ConviteNaUrl, conviteDoFragmento, type Convite, CONVITE_VENCEU, apagarConviteDaUrl, CONVITE_SEM_RESPOSTA, conviteSemResposta, CONVITE_SEM_CONEXAO, EntrandoComo, EntradaPeloConvite } from './pagina/convite'
import { usarEstadoEFerramentas } from './pagina/usarEstadoEFerramentas'
import { usarMenusNotasECaminho } from './pagina/usarMenusNotasECaminho'
import { usarFichasEInventario } from './pagina/usarFichasEInventario'
import { usarPinoAbertoEPuzzle } from './pagina/usarPinoAbertoEPuzzle'
import { usarDocumentos } from './pagina/usarDocumentos'
import { usarRevelacaoECartoes } from './pagina/usarRevelacaoECartoes'
import { usarMedidaEConversa } from './pagina/usarMedidaEConversa'
import { calcularTelaDaMesa } from './pagina/calcularTelaDaMesa'
import { batalhaNoMapa } from './pagina/batalhaNoMapa'
import { painelDoJogador } from './pagina/painelDoJogador'
import { faixasECantos } from './pagina/faixasECantos'
import { cartoesDaMesa } from './pagina/cartoesDaMesa'
import { recadosERespostas } from './pagina/recadosERespostas'
import { avisosERecusas } from './pagina/avisosERecusas'
import { telasPorCima } from './pagina/telasPorCima'
import { telaForaDaMesa } from './pagina/telaForaDaMesa'
import { CorpoNaTela } from './efeitosDaTela/CorpoNaTela'
import { SomDaViagemDela } from './efeitosDaTela/SomDaViagemDela'
import { SomDoTremDela } from './efeitosDaTela/SomDoTremDela'
import { fundoDaCenaDe, fundoDoPisoDela } from './vista/fundoDoPiso'
import { viagemNaTelaDela } from './vista/viagemNaTela'
import { efeitosDaJogadora, SEM_EFEITOS_DO_CORPO } from '../regras/corpoNaTela'
import { efeitosDoCorpoLigados } from './painel/ajustes'
import './player.css'
export { welcomeName } from './pagina/memoriaDaEntrada'

// Página do jogador: entra com código + nome, espera o mestre e mostra o mapa.
// Quem monta a página é `boot.tsx`: importar este módulo não desenha nada, e a
// janela da Visão de jogador (`visaoDeTeste/entrada.tsx`) reusa o `Session`.

// Mesmas custom properties `--lb-*` do editor (ver main.tsx da raiz), antes do primeiro render.
/** O mapa do mundo traz o pintor inteiro: só baixa em quem entra num. */
const MundoNaPagina = lazy(() => import('./mundo/MundoNaPagina'))

const themeStyle = document.createElement('style')
themeStyle.id = 'lb-theme'
themeStyle.textContent = themeCss()
document.head.prepend(themeStyle)

// Exportada só para o teste montar a sessão sem o formulário de entrada.
export function Session(props: SessionProps) {
  const { connection, onAcaoNoOlhar } = props
  const estadoEFerramentas = usarEstadoEFerramentas(props)
  const {
    state, vistaDBT, measureArmed, laserArmed, destinationArmed, setMeasureArmed, setLaserArmed, setDestinationArmed, focus, mapaQueTreme, settings, campoDaBatalha, alcanceDaVez,
    fotoDaForma, selosNasFichas, signalArmed, setSignalArmed, ferramenta, consultaDaFicha, mirandoNaBatalha, escolherNoMapa,
  } = estadoEFerramentas
  /** BILHETE NO LUGAR: bilhete aberto no cartão; `null` = fechado. */
  const [openMarkId, setOpenMarkId] = useState<string | null>(null)
  const menusNotasECaminho = usarMenusNotasECaminho({ ...estadoEFerramentas, ...props })
  const {
    pointMenu, ultimaFichaArrastada, cliqueFechouMenu, setPointMenu, closePointMenu, setMenuDaFicha, sceneNotes, removeNote, noteArmed, setNoteArmed,
    setNoteDraft, pointFocus, zoomStep, setZoomLimits,
  } = menusNotasECaminho
  const mundoDeLonge = usarMundoDeLonge(state, zoomStep)

  const fichasEInventario = usarFichasEInventario({ ...estadoEFerramentas })
  const { map, ownTokens, vistaDeBaixo, exploradoDeBaixo, filtroDaAltura, espelhoDaCamera, visaoNaTela, waitingTokens, ownLaserColor, fichasDeCima } = fichasEInventario

  const pinoAbertoEPuzzle = usarPinoAbertoEPuzzle({ ...estadoEFerramentas, ...fichasEInventario, ...props })

  const documentos = usarDocumentos({ ...estadoEFerramentas, ...fichasEInventario, ...pinoAbertoEPuzzle, ...props })
  const { tocarPapel } = documentos
  const revelacaoECartoes = usarRevelacaoECartoes({ ...estadoEFerramentas, ...props, ...menusNotasECaminho, ...fichasEInventario, ...pinoAbertoEPuzzle })
  const { openPinCard, openTokenCard, openItemNoChao, openPinChoice, awayNotes } = revelacaoECartoes
  const closeMark = useCallback(() => setOpenMarkId(null), [])
  const medidaEConversa = usarMedidaEConversa({ ...props, ...estadoEFerramentas, ...menusNotasECaminho })
  const { settleMeasure, medidaMudou, mapObstacles } = medidaEConversa
  // A PEDRA (23/12/2026): a mira dela divide o toque do mapa com o Sinalizar; uma ferramenta por vez.
  const furtividade = state.avisosDaVida?.furtividade
  const comOCanhao = state.canhao?.naMao !== undefined
  const pedra = usarPedra(furtividade, state.pedra, connection, comOCanhao || signalArmed || measureArmed || laserArmed || destinationArmed || noteArmed)
  const desarmarFerramentas = useCallback(() => {
    setSignalArmed(false)
    setMeasureArmed(false)
    setLaserArmed(false)
    setDestinationArmed(false)
    setNoteArmed(false)
  }, [setSignalArmed, setMeasureArmed, setLaserArmed, setDestinationArmed, setNoteArmed])
  const alternarPedra = () => {
    desarmarFerramentas()
    pedra.alternar()
  }
  useEffect(() => {
    // Pegou o canhão: o toque no mapa é da mira dele.
    if (comOCanhao) desarmarFerramentas()
  }, [comOCanhao, desarmarFerramentas])

  // A VIAGEM: o balanço para na batalha, para a mira não tremer, e segue a chave "Efeitos do corpo". Um objeto só para as duas telas.
  const paisagemLaFora = state.vistaDoPredio?.fora?.paisagem
  const balanca = efeitosDoCorpoLigados(settings) && state.batalha !== true
  const viagem = useMemo(() => viagemNaTelaDela(state.viagem, paisagemLaFora, balanca), [state.viagem, paisagemLaFora, balanca])

  // VOLTO JÁ: fora da mesa, a tela é só o aviso e o "Voltar" — o mapa não fica
  // aberto no celular largado. Expulsão e sala encerrada passam na frente.
  if (state.away === true && (state.status === 'playing' || state.status === 'waiting')) {
    return <AwayScreen onBack={() => connection.setAway(false)} />
  }

  if (estaNaMesa(state)) {
    const telaDaMesa = calcularTelaDaMesa({ ...fichasEInventario, ...menusNotasECaminho, ...revelacaoECartoes, state })
    const { otherFloor, walkerId, playingMap, noCardOnTop, clueCardOpen, actionReply } = telaDaMesa
    const folhaDoMundo = folhaNaTela(state)
    // O CORPO NA TELA: o efeito sai só das fichas DELA (o recorte já não traz a vida de outra), com o que o mestre ligou.
    const quemJoga = pedra.mirando ? state.map.tokens.find((t) => t.id === furtividade?.t) : undefined
    const alcanceDaPedra = quemJoga === undefined || furtividade?.pd === undefined ? null : { x: quemJoga.x, y: quemJoga.y, casas: furtividade.pd[0] }
    const fora = state.vistaDoPredio?.fora
    const fundoDaCena = fundoDaCenaDe(fora)
    const efeitosDoCorpo = efeitosDoCorpoLigados(settings) ? efeitosDaJogadora(state.map.tokens, ownTokens, state.corpoNaTela) : SEM_EFEITOS_DO_CORPO
    return (
      <PlayerErrorBoundary onReconnect={() => connection.reconnect()}>
        {/* BATALHA F2 (S8): o invólucro que treme. Absoluto e sem z-index: não muda a pilha nem o bloco das peças fixas do mapa. */}
        {/* Com o mapa do mundo aberto por cima, a cena some inteira: os efeitos e os botões dela passariam por cima dele. */}
        <div ref={mapaQueTreme} className={mundoDeLonge.aberto ? 'pp-mapa-tremor pp-mapa-tremor--coberto' : 'pp-mapa-tremor'}>
        {/* CANHÃO QUE ATIRA (ideia 18): os tiros, já cortados pela luz dela, e o canhão que ela pega, mira e atira. */}
        <CanhaoDaJogadora map={otherFloor === null ? state.map : null} grid={state.map.grid} minhasFichas={ownTokens} canhao={state.canhao} connection={connection} espelho={espelhoDaCamera} obstaculos={mapObstacles} onIr={menusNotasECaminho.focusOnPoint} />
        {/* O QUE SE COLHE AQUI: o "Colher" de quem encosta e a lista que o mestre mandou. */}
        <ColheitaDaJogadora map={otherFloor === null ? state.map : null} minhasFichas={ownTokens} colheita={state.colheita} connection={connection} />
        {/* A GRADE, A JAULA E O PORTÃO: o "Abrir" de quem encosta e o "Está trancado". */}
        <PassagemDaJogadora map={otherFloor === null ? state.map : null} minhasFichas={ownTokens} aviso={state.passagem} connection={connection} />
        {/* AS PEÇAS QUE SE USAM: "Olhar o quadro" e "Usar o extintor" de quem encosta, e os recados. */}
        <PecasDeUsoDaJogadora map={otherFloor === null ? state.map : null} minhasFichas={ownTokens} usos={state.pecasDeUso} connection={connection} />
        {/* A VISTA DO JOGADOR (item 10): o retrato do prédio, as vistas do alto e as aberturas, já cortados para ela. */}
        <VistaDoPredioNaTela vista={state.vistaDoPredio} fichas={fichasNoRetrato(state.map.tokens, ownTokens)} />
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
              explored={exploradoDeBaixo}
              concealed={vistaDeBaixo.concealed}
              trens={state.trensDeBaixo}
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
              corpoNaTela={efeitosDoCorpo}
              fundoDaCena={fundoDaCena}
              viagem={viagem}
            />
          )}
          <PlayerView
            map={state.map}
            // A IMAGEM DE FUNDO DO MESTRE (22/12/2026, item 27): só os pedaços que o host mandou, e só no lugar deles.
            fundo={state.fundo?.lugar === state.place ? state.fundo : undefined}
            vision={visaoNaTela ?? state.vision}
            explored={state.explored}
            exploradoDeBaixo={exploradoDeBaixo}
            rochaDeBaixo={vistaDeBaixo === undefined ? undefined : faixasDaRocha(vistaDeBaixo.map)}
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
            // A VIDA (R0.3): a gente de fundo à vista dele, desenhada como gente.
            gente={state.gente}
            trens={state.trens}
            avisosDaVida={state.avisosDaVida}
            rastros={state.rastros}
            semMarca={state.semMarca}
            aberturasDaVista={state.vistaDoPredio?.baixo}
            // O FUNDO DA CENA: atrás do piso mais baixo que ela vê, e no lugar do escuro só quando este é o mais baixo.
            {...fundoDoPisoDela(fora, vistaDeBaixo !== undefined)}
            // A VIAGEM: o veículo em que ela está anda; o fundo corre e a tela balança.
            viagem={viagem}
            // SOM PELA PORTA: os arcos do lado de onde vem o som, em volta da ficha dela.
            somPelaPorta={state.somPelaPorta}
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
            onMove={(id, x, y, trilha) => {
              ultimaFichaArrastada.current = id
              connection.requestMove(id, x, y, trilha)
            }}
            // ROTA COM PARADAS (22/12/2026, item 30): o arrasto que pousou no meio do caminho.
            onRota={(id, pontos) => {
              ultimaFichaArrastada.current = id
              connection.requestRota(id, pontos)
            }}
            folegoDa={(tokenId) => connection.folegoDa(tokenId)}
            onFloorClick={(x, y) => {
              // O clique que só fechou o menu do toque longo não anda.
              if (cliqueFechouMenu.current) return
              if (walkerId !== null && isPointInsideMap(playingMap, x, y)) connection.walkTo(walkerId, x, y)
            }}
            destinoDaCaminhada={state.caminhada?.destino ?? null}
            signals={state.signals ?? NO_SIGNALS}
            laser={state.laser}
            signalArmed={signalArmed || pedra.mirando}
            onSignal={(x, y) => {
              if (pedra.mirando) {
                pedra.jogarEm(x, y)
                return
              }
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
            onObjetoAcionar={(propId) => connection.acionarObjeto(propId)}
            onCanhaoTocar={(propId) => void connection.pegarCanhao(propId)}
            onColheitaTocar={(propId) => void connection.abrirColheita(propId)}
            onPassagemTocar={(propId, abrir) => void connection.moverPassagem(propId, abrir)}
            onPecaTocar={(propId) => void (state.map.props.find((p) => p.id === propId)?.quadroNaTela === true ? connection.olharQuadro(propId) : connection.usarExtintor(propId))}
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
            zoomStep={mundoDeLonge.zoomDaCena}
            onZoomLimitsChange={setZoomLimits}
            onAcaoNoOlhar={onAcaoNoOlhar}
            // BATALHA F2 (S4): a posição das fichas para os efeitos e a mira; com a mira aberta, tocar na ficha a escolhe.
            onFichaNaTela={(consulta) => {
              consultaDaFicha.current = consulta
            }}
            aoEscolherFicha={mirandoNaBatalha && (state.batalhaEstado !== undefined || vistaDBT !== undefined) ? escolherNoMapa : undefined}
            // TERRENO ALTO: com a vista do piso de baixo por trás, o fundo desta tela some e a câmera é publicada para ela.
            // As três vistas do alto também: o céu fica por baixo do canvas e aparece onde não há chão (a névoa continua valendo).
            fundoTransparente={vistaDeBaixo !== undefined || (fora !== undefined && fundoDaCena === undefined)}
            espelhoDaCamera={espelhoDaCamera}
            fichasDeCima={fichasDeCima}
            corpoNaTela={efeitosDoCorpo}
          />
          </>
        )}
        {/* MAPA DO MUNDO: a folha cortada no que o grupo conhece, por cima do papel vazio da cena. */}
        {otherFloor === null && folhaDoMundo !== undefined && (
          <Suspense fallback={null}>
            <MundoNaPagina mundo={folhaDoMundo} zoomStep={zoomStep} />
          </Suspense>
        )}
        <CorpoNaTela efeitos={efeitosDoCorpo} />
        <SomDaViagemDela viagem={state.viagem} paisagem={fora?.paisagem} />
        <SomDoTremDela trens={state.trens} apito={state.apitoDoTrem} aviso={state.avisoDoTrem} map={state.map} minhasFichas={ownTokens} />
        <AvisoDoTremNaTela aviso={state.avisoDoTrem} />
        {/* R5.2: a furtividade da ficha dela (o anel, o medidor, "Te viram", a borda), por cima do mapa; só os botões têm toque. */}
        <PedraNoMapa alcance={alcanceDaPedra} pedra={state.pedra} grid={state.map.grid} />
        {/* O ECO DO MECANISMO: a poeira no lugar que ela viu se mexer, só no andar em que ela joga. */}
        <EcoNoMapa seletorDoMapa={MAPA_DA_JOGADORA} ecos={otherFloor === null ? state.ecos ?? SEM_ECOS : SEM_ECOS} grid={state.map.grid} />
        {/* O PÓRTICO DETECTOR: acende e apita pelas fichas que ela vê, só no andar em que ela joga. */}
        <DetectorNoMapa
          seletorDoMapa={MAPA_DA_JOGADORA}
          mapId={state.map.id}
          props={otherFloor === null ? state.map.props : SEM_OBJETOS}
          fichas={state.map.tokens}
          grid={state.map.grid}
          vistaDosMoveis={state.map.vistaDosMoveis}
          apito={state.pecasDeUso?.apito}
        />
        <FurtividadeDaJogadora
          furtividade={furtividade}
          folego={folegoDoMostrador(state)}
          nomeDe={(id) => state.map.tokens.find((t) => t.id === id)?.name}
          botoes={{ pedra: { ...pedra, alternar: alternarPedra }, onLanterna: (acesa) => void connection.acenderLanterna(acesa) }}
        />
        </div>
        {mundoDeLonge.elemento}
        {/* Fora do mapa que treme, e antes da batalha: a caixa de REAÇÃO fica por cima da cortiça. */}
        <QuadroDaJogadora map={otherFloor === null ? state.map : null} minhasFichas={ownTokens} usos={state.pecasDeUso} verbetes={state.verbetes} caiu={state.reconnecting !== undefined} connection={connection} />
        {batalhaNoMapa({ ...telaDaMesa, ...fichasEInventario, ...props, ...estadoEFerramentas, state })}
        {painelDoJogador({ ...medidaEConversa, ...fichasEInventario, ...estadoEFerramentas, ...pinoAbertoEPuzzle, ...menusNotasECaminho, ...props, ...telaDaMesa, ...documentos, state, mundoDeLonge })}
        {faixasECantos({ ...props, ...fichasEInventario, ...estadoEFerramentas, ...telaDaMesa, ...menusNotasECaminho, ...documentos, state, ...(mundoDeLonge.aberto && { zoomLimits: ZOOM_LIVRE }) })}
        {cartoesDaMesa({ ...menusNotasECaminho, ...revelacaoECartoes, ...pinoAbertoEPuzzle, ...props, ...estadoEFerramentas, ...fichasEInventario, ...documentos, ...telaDaMesa, ...medidaEConversa, state })}
        {recadosERespostas({ ...estadoEFerramentas, ...medidaEConversa, ...telaDaMesa, ...revelacaoECartoes, ...fichasEInventario, ...props, ...pinoAbertoEPuzzle, state })}
        {/* BILHETE NO LUGAR: o bilhete tocado no mapa, no mesmo cartão do recado.
            Espera chegada, recados de fora, recado e texto de Sala fecharem: um cartão de cada vez no mesmo lugar. */}
        <PlayerMarkCard
          marcas={state.map.marcas}
          openMarkId={openMarkId}
          aguardando={Boolean(state.arrival) || awayNotes.length > 0 || Boolean(state.note) || actionReply !== null || Boolean(state.doorReply) || Boolean(state.roomText)}
          onClose={closeMark}
          escapeCloses={noCardOnTop && !clueCardOpen}
        />
        {avisosERecusas({ ...estadoEFerramentas, ...telaDaMesa, ...medidaEConversa, ...props, ...fichasEInventario, ...menusNotasECaminho, state })}
        {telasPorCima({ ...estadoEFerramentas, ...revelacaoECartoes, ...props, ...fichasEInventario, ...documentos, ...pinoAbertoEPuzzle, ...medidaEConversa, state })}
        <CampanhaDoJogador campanha={state.campanha} acoes={connection} />
        <NarracaoNaTela narracoes={state.narracoes} comJogo={jogoPorCima(state)} acoes={connection} />
        <ImagemMostrada mostradas={state.imagensMostradas} comJogo={jogoPorCima(state)} abaixoDoPlacar={state.bolha !== undefined || state.fogo !== undefined} antesDeVer={revelacaoECartoes.fecharRevelacao} acoes={connection} />
      </PlayerErrorBoundary>
    )
  }

  return telaForaDaMesa({ ...estadoEFerramentas, ...medidaEConversa, ...props, ...menusNotasECaminho })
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
  // SONS DOS OBJETOS (0.6.41): o alarme, o gerador, a goteira perto da ficha dele.
  useEffect(() => (session === null ? undefined : instalarSonsDosObjetos(session.connection)), [session])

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
