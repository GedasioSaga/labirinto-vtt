// Sessão do jogador (`main.tsx`), tela da mesa: o painel do jogador (`PlayerPanel`) com tudo o que ele liga.

import type { usarMedidaEConversa } from './usarMedidaEConversa'
import type { usarFichasEInventario } from './usarFichasEInventario'
import type { usarEstadoEFerramentas } from './usarEstadoEFerramentas'
import type { usarPinoAbertoEPuzzle } from './usarPinoAbertoEPuzzle'
import type { usarMenusNotasECaminho } from './usarMenusNotasECaminho'
import type { SessionProps, EstadoNaMesa } from './tipos'
import type { calcularTelaDaMesa } from './calcularTelaDaMesa'
import type { usarDocumentos } from './usarDocumentos'
import { PlayerPanel } from '../PlayerPanel'
import { OWN_TOKEN_CSS } from '../PlayerView'
import { NO_PINS, NO_PLACES, NO_DESTINATIONS, NO_CLUES, NO_DICE_ROLLS } from './constantes'
import { blocosQueEleAndou } from '../../lib/batalha/caminhoAndado'
import { buildTokenPhotoData } from '../../lib/tokenPhoto'
import type { ImagemNoChat } from '../imagemNoCampo'
import { folhaNaTela } from '../conexao/despachoDoMundo'
import type { MundoDeLonge } from '../mundo/usarMundoDeLonge'
import type { SussurroNoChat } from '../PlayerSussurro'

/** Sem conversa ainda: a mesma lista vazia a cada render. */
const SEM_SUSSURROS: SussurroNoChat['sussurros'] = []

type EntradaDePainelDoJogador = Pick<ReturnType<typeof usarMedidaEConversa>, 'panelRef' | 'barRef' | 'trocarCompartilhar' | 'sendChat' | 'readChat' | 'pedidoDeChat' | 'setChatNaTela'> & Pick<ReturnType<typeof usarFichasEInventario>, 'characters' | 'focusToken' | 'ownHidden' | 'backpack' | 'inventoryList' | 'canOpenInventory' | 'setInventory' | 'map' | 'chatFaces' | 'servePersonagens' | 'setFicha'> & Pick<ReturnType<typeof usarEstadoEFerramentas>, 'settings' | 'placeNames' | 'renamePlace' | 'signalArmed' | 'setSignalArmed' | 'setMeasureArmed' | 'setLaserArmed' | 'setDestinationArmed' | 'ferramenta' | 'setFerramenta' | 'compartilhar' | 'measureArmed' | 'laserArmed' | 'destinationArmed' | 'setOpenClueId' | 'vistaDBT'> & Pick<ReturnType<typeof usarPinoAbertoEPuzzle>, 'changeSettings'> & Pick<ReturnType<typeof usarMenusNotasECaminho>, 'focusOnPoint' | 'setNoteArmed' | 'noteArmed'> & Pick<SessionProps, 'connection' | 'onSignOut'> & Pick<ReturnType<typeof calcularTelaDaMesa>, 'chatLog'> & Pick<ReturnType<typeof usarDocumentos>, 'novosDocumentos' | 'gavetaDeDocumentos' | 'alternarGavetaDeDocumentos'> & {
  state: EstadoNaMesa
  mundoDeLonge: MundoDeLonge
}

/**
 * O `PlayerPanel` da mesa, com as mesmas props de antes.
 */
export function painelDoJogador(ctx: EntradaDePainelDoJogador) {
  const {
    panelRef, barRef, characters, settings, changeSettings, focusToken, focusOnPoint, state, placeNames, renamePlace, signalArmed, setSignalArmed,
    setMeasureArmed, setLaserArmed, setDestinationArmed, setNoteArmed, ferramenta, setFerramenta, compartilhar, trocarCompartilhar, measureArmed,
    laserArmed, destinationArmed, noteArmed, connection, ownHidden, setOpenClueId, backpack, inventoryList, canOpenInventory, setInventory, map,
    chatLog, chatFaces, sendChat, readChat, pedidoDeChat, setChatNaTela, onSignOut, servePersonagens, setFicha, novosDocumentos, gavetaDeDocumentos, alternarGavetaDeDocumentos,
    vistaDBT, mundoDeLonge,
  } = ctx
  const sussurro: SussurroNoChat = {
    sussurros: state.sussurros ?? SEM_SUSSURROS,
    envio: state.sussurroEnvio,
    naoLidos: state.sussurrosNaoLidos ?? 0,
    onSend: (para, text) => connection.sendSussurro(para, text),
    onRead: () => connection.markSussurrosLidos(),
  }
  const imagem: ImagemNoChat | undefined =
    state.imagensDoChat === undefined
      ? undefined
      : {
          ...state.imagensDoChat,
          semConexao: state.reconnecting !== undefined,
          onMandar: (destino, legenda, foto) => connection.mandarImagemNoChat(destino, legenda, foto),
          onLargar: () => connection.largarImagemDoChat(),
        }
  return (
    <PlayerPanel
      panelRef={panelRef}
      barRef={barRef}
      characters={characters}
      characterColor={OWN_TOKEN_CSS}
      settings={settings}
      gradeDoMestre={state.map.showGrid}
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
      // Com a folha por cima, sinalizar, medir e apontar não alcançam o mapa de baixo.
      noMundo={folhaNaTela(state) !== undefined || mundoDeLonge.aberto}
      mundos={mundoDeLonge.botoes}
      onAbrirMundo={mundoDeLonge.abrir}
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
          : { log: chatLog, unread: state.chatUnread, status: state.chatSend, selfName: state.selfName, faces: chatFaces, onSend: sendChat, onRead: readChat, sussurro, imagem, pedido: pedidoDeChat, aoMostrar: setChatNaTela }
      }
      onRollDice={(request, soMestre) => connection.rollDice(request, soMestre)}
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
  )
}
