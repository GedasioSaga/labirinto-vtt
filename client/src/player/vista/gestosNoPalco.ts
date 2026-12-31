/** Os gestos no palco da tela do jogador: toque, arrasto da câmera e da ficha, pinça, roda, sinal, laser, régua, nota, botão direito e toque longo (saíram do efeito do `PlayerView.tsx`, Fase 3). */
import type { FederatedPointerEvent } from 'pixi.js'
import { escolhaDoToque } from '../pinChooser'
import { tocarNosPinos } from '../pinos/pinosNaCena'
import { panBy, zoomAt } from '../../pixi/world'
import { resolveMapWheel } from '../../pixi/wheelGesture'
import { fireLongPress } from '../playerLongPress'
import { useMiraNoMapa } from '../../stores/batalha/miraNoMapa'
import { SIGNAL_LONG_PRESS_MS, SIGNAL_LONG_PRESS_TOLERANCE_PX } from '../../lib/signals'
import { followsOwnToken } from '../PlayerPanel'
import { measurePointFromScreen } from '../playerMeasure'
import { resolveTokenRelease } from '../tokenRelease'
import { holdBecomesSignal } from '../tapTarget'
import { fingerDown, fingerMove, fingerUp } from '../playerZoom'
import { personalNoteAtScreen } from '../personalNotes'
import { tokenRadius, TOKEN_HELD_CURSOR, showCursorNow } from './fichas'
import type { Drag, Scene } from './cena'
import { applyCamera, releaseTokenLift } from './cameraDaCena'
import { devolverOVeiculo } from './veiculoNaMao'
import { soltarOVeiculo } from './volanteNaMao'
import type { ligarRelogiosDaCena } from './relogiosDaCena'
import { passagemFechada } from '../../regras/abreEFecha/estado'
import type { ContextoDaVista } from './contexto'
import type { criarMedidaERotulos } from './medidaERotulos'
import type { criarToquesNaTela } from './toquesNaTela'
import type { criarGestos } from './gestos'

/** O que os gestos usam do `setup` do efeito do `PlayerViewDoCanvas`. */
export interface PalcoDosGestos {
  app: Scene['app']
  scene: Scene
  pointOwnLaser: ReturnType<typeof ligarRelogiosDaCena>['pointOwnLaser']
}

/** Liga os ouvintes do palco e do canvas, na ordem de sempre; devolve os que o efeito solta na desmontagem. */
export function ligarGestosNoPalco(
  ctx: Pick<ContextoDaVista, 'latestRef' | 'direitoNaFichaRef'>,
  deps: Pick<ReturnType<typeof criarMedidaERotulos>, 'syncMeasure' | 'syncTokenDrag' | 'preverArrasto' | 'applyMeasureEvent'> &
    Pick<ReturnType<typeof criarToquesNaTela>, 'tapTargetAtScreen' | 'pinAtScreen' | 'markAtScreen' | 'papelAtScreen' | 'papelNaTela' | 'otherTokenAtScreen' | 'portaNaFichaAtScreen' | 'fichaDaMiraAtScreen' | 'itemNoChaoAtScreen' | 'objetoAbrivelAtScreen' | 'objetoAcionavelAtScreen' | 'canhaoAtScreen' | 'colheitaAtScreen' | 'passagemAtScreen' | 'pecaDeUsoAtScreen' | 'mesaDeJogoAtScreen' | 'pinsAtScreen' | 'roomTextAtScreen' | 'toqueAcionaria'> &
    Pick<ReturnType<typeof criarGestos>, 'endOwnLaser' | 'recenterOnDrop'>,
  palco: PalcoDosGestos,
) {
  const { latestRef, direitoNaFichaRef } = ctx
  const {
    syncMeasure, syncTokenDrag, preverArrasto, applyMeasureEvent, tapTargetAtScreen, pinAtScreen, markAtScreen, papelAtScreen,
    papelNaTela, otherTokenAtScreen, portaNaFichaAtScreen, fichaDaMiraAtScreen, itemNoChaoAtScreen, objetoAbrivelAtScreen, objetoAcionavelAtScreen, canhaoAtScreen, colheitaAtScreen, passagemAtScreen, pecaDeUsoAtScreen, mesaDeJogoAtScreen,
    pinsAtScreen, roomTextAtScreen, toqueAcionaria, endOwnLaser, recenterOnDrop,
  } = deps
  const {
    app, scene, pointOwnLaser,
  } = palco

  const sendSignalAt =(screenX: number, screenY: number) => {
    const point = scene.world.toLocal({ x: screenX, y: screenY })
    latestRef.current.onSignal?.(point.x, point.y)
  }
  /** "Segurar parado": dispara depois de `SIGNAL_LONG_PRESS_MS` se o ponteiro não andou. */
  let longPress: { timer: ReturnType<typeof setTimeout>; pointerId: number; x: number; y: number } | null = null
  const cancelLongPress = () => {
    if (longPress === null) return
    clearTimeout(longPress.timer)
    longPress = null
  }

  /**
   * O gesto de um dedo acaba SEM efeito — o toque virou pinça, ou o
   * sistema cancelou o dedo: a ficha volta ao lugar do mapa, a medida
   * volta à de antes do toque, o sinal de "segurar parado" não sai, e o
   * laser apaga a ponta (quem está na cena não fica com ela acesa).
   */
  const abandonDrag = () => {
    cancelLongPress()
    const drag = scene.drag
    scene.drag = null
    if (drag?.kind === 'token') {
      releaseTokenLift(scene, drag.tokenId)
      const token = latestRef.current.map.tokens.find((t) => t.id === drag.tokenId)
      if (token) scene.tokenViews.get(drag.tokenId)?.wrapper.position.set(token.x, token.y)
      devolverOVeiculo(scene, latestRef.current.map, drag.tokenId)
    } else if (drag?.kind === 'measure') {
      scene.measure = drag.before
      syncMeasure(scene)
    } else if (drag?.kind === 'laser') {
      endOwnLaser(scene)
    }
  }

  /** Dedo que sobrou da pinça: arrasta a câmera, e soltá-lo não é toque em porta ou pino. */
  const carryPan = (carry: { id: number; at: { x: number; y: number } } | null): Drag | null =>
    carry === null ? null : { kind: 'pan', pointerId: carry.id, lastX: carry.at.x, lastY: carry.at.y, startX: carry.at.x, startY: carry.at.y, canTap: false }

  /**
   * Todo toque passa aqui ANTES da ficha e do chão (fase de captura do
   * Pixi). O segundo dedo vira pinça, e o gesto que o primeiro tinha
   * começado acaba sem efeito. Sem isto o segundo dedo era ignorado e a
   * pinça virava arrasto do primeiro: a ficha andava, ou a câmera corria.
   */
  app.stage.on('pointerdowncapture', (event: FederatedPointerEvent) => {
    if (event.pointerType !== 'touch') return
    // Primeiro dedo de um gesto novo com um gesto velho pendurado: é de um toque que o navegador cancelou sem avisar.
    if (event.isPrimary && scene.drag !== null) abandonDrag()
    const { state, role } = fingerDown(scene.touch, event.pointerId, { x: event.global.x, y: event.global.y }, event.isPrimary, scene.camera)
    scene.touch = state
    if (role === 'single') return
    // Segundo dedo (pinça) ou terceiro (ignorado): nem a ficha nem o chão recebem este toque.
    event.stopPropagation()
    if (role !== 'pinch') return
    abandonDrag()
    // A pinça partiu da câmera deste instante: o degrau dos botões e o recentrar param aqui, senão puxariam o mapa de volta.
    scene.zoomAnimation = null
    scene.cameraGlide = null
  })

  app.stage.on('pointerdown', (event: FederatedPointerEvent) => {
    // Dedo que a captura já fez pinça. Quando o alvo é o próprio palco, parar a propagação
    // lá não impede este ouvinte (o Pixi avisa captura e alvo na mesma volta).
    if (event.pointerType === 'touch' && scene.touch.pinch !== null) return
    // Toque novo no mapa: o botão direito de antes na ficha, que não virou menu, não vale mais.
    direitoNaFichaRef.current = null
    latestRef.current.onMapPointerDown?.()
    if (scene.drag) return
    const { x, y } = event.global
    const pointerId = event.pointerId
    // Botão direito ou do meio do mouse: só arrasta a câmera (sem toque, sinal, medida nem marca). O Pixi avisa
    // qualquer botão aqui, e procurar um menu no chão fazia a ficha andar até lá.
    if (event.button > 0) {
      cancelLongPress()
      scene.drag = { kind: 'pan', pointerId, lastX: x, lastY: y, startX: x, startY: y, canTap: false }
      return
    }
    // MODO OLHAR: Alt+clique é o sinal do jogador. O arrasto comum segue abaixo: é a câmera.
    const olhar = latestRef.current.onAcaoNoOlhar
    if (olhar !== undefined && event.altKey) {
      cancelLongPress()
      olhar()
      return
    }
    if (latestRef.current.measureArmed) {
      // Com o modo Medir, o arrasto mede: nem câmera, nem sinal, nem cartão de pino.
      cancelLongPress()
      scene.drag = { kind: 'measure', pointerId, before: scene.measure }
      applyMeasureEvent(scene, { type: 'press', at: measurePointFromScreen(scene.camera, { x, y }, latestRef.current.map, event.altKey, latestRef.current.batalha) })
      return
    }
    if (latestRef.current.laserArmed) {
      // Com o modo Laser, apertar e arrastar aponta: nem câmera, nem sinal, nem cartão de pino.
      cancelLongPress()
      scene.drag = { kind: 'laser', pointerId }
      pointOwnLaser(x, y)
      return
    }
    if (latestRef.current.destinationArmed) {
      // Com "Marcar destino", o toque põe a marca: nem câmera, nem sinal, nem cartão de pino.
      cancelLongPress()
      const point = scene.world.toLocal({ x, y })
      latestRef.current.onDestination?.(point.x, point.y)
      return
    }
    if (latestRef.current.noteArmed) {
      // Com "Anotar", o toque marca onde vai a nota: nem câmera, nem sinal, nem cartão de pino.
      cancelLongPress()
      const point = scene.world.toLocal({ x, y })
      latestRef.current.onNotePlace?.(point.x, point.y)
      return
    }
    if (event.altKey || latestRef.current.signalArmed) {
      sendSignalAt(x, y)
      return
    }
    scene.drag = { kind: 'pan', pointerId, lastX: x, lastY: y, startX: x, startY: y, canTap: true }
    cancelLongPress()
    // BATALHA F2 (S4): mirando, segurar não vira sinal nem menu — o toque é para escolher o alvo.
    if (latestRef.current.aoEscolherFicha !== undefined) return
    // Dedo em cima de um PINO ou de uma PORTA não arma o sinal. São
    // controles: quem aperta ali quer ler o cartão ou abrir a porta, e
    // demorar meio segundo para soltar (tela engasgada) não muda a
    // intenção — sem esta guarda, a mesma pressão virava ping de mapa e o
    // cartão ou a porta nunca respondia (medido no toque lento).
    if (!holdBecomesSignal(tapTargetAtScreen(scene, x, y))) return
    // O bilhete no chão é controle do mesmo jeito: segurar em cima dele é querer ler.
    if (markAtScreen(scene, x, y) !== null) return
    // Idem a ficha alheia: o toque nela é para abrir o cartão.
    if (otherTokenAtScreen(scene, x, y) !== null) return
    // E o item no chão: segurar em cima dele é querer ver o item, não pingar o mapa.
    if (itemNoChaoAtScreen(scene, x, y) !== null) return
    const timer = setTimeout(() => {
      longPress = null
      // Virou sinal: o gesto não continua como arrasto de câmera.
      if (scene.drag?.kind === 'pan') scene.drag = null
      // MODO OLHAR: segurar é o sinal e o menu de ações do jogador — o recado no lugar dos dois.
      const olharAgora = latestRef.current.onAcaoNoOlhar
      if (olharAgora !== undefined) {
        olharAgora()
        return
      }
      // Segurou em cima da própria anotação: o gesto é dela (apagar), sem sinal e sem menu do ponto.
      const note = personalNoteAtScreen(latestRef.current.personalNotes, { x, y }, scene.camera)
      if (note !== null && latestRef.current.onNoteLongPress !== undefined) {
        latestRef.current.onNoteLongPress(note)
        return
      }
      // Com o menu do ponto montado, o gesto é dele (sinal e menu); sem ele, o sinal.
      // A tela vai em px da janela: é onde o menu abre.
      const rect = app.canvas.getBoundingClientRect()
      fireLongPress(scene.world.toLocal({ x, y }), { x: rect.left + x, y: rect.top + y }, latestRef.current)
    }, SIGNAL_LONG_PRESS_MS)
    longPress = { timer, pointerId, x, y }
  })
  app.stage.on('globalpointermove', (event: FederatedPointerEvent) => {
    // Fase E do alcance: com golpe na mira, o mouse diz a casa em foco e o lado da forma (a store só muda quando eles mudam).
    if (event.pointerType !== 'touch' && useMiraNoMapa.getState().local !== null) {
      const noMundo = scene.world.toLocal(event.global)
      // Sobre um painel por cima do mapa (a própria mira, indo ao Lançar), a forma não vira (conserto de 27/11/2026).
      useMiraNoMapa.getState().apontar(noMundo.x, noMundo.y, event.nativeEvent.target === app.canvas)
    }
    if (event.pointerType === 'touch') {
      const { state, camera } = fingerMove(scene.touch, event.pointerId, { x: event.global.x, y: event.global.y })
      scene.touch = state
      if (camera !== null) {
        scene.camera = camera
        // Um evento por dedo, vários por quadro: o mundo escala já, e paredes,
        // portas e nomes refazem a largura de tela uma vez, no quadro (`tickZoomLayers`).
        applyCamera(scene, 'noQuadro')
      }
      // Durante a pinça nenhum dedo arrasta nada sozinho.
      if (state.pinch !== null) return
    }
    if (
      longPress !== null &&
      event.pointerId === longPress.pointerId &&
      Math.hypot(event.global.x - longPress.x, event.global.y - longPress.y) > SIGNAL_LONG_PRESS_TOLERANCE_PX
    ) {
      cancelLongPress()
    }
    const drag = scene.drag
    if (!drag) {
      // Mouse parado sobre porta: cursor de mão (no celular não existe hover).
      if (latestRef.current.measureArmed || latestRef.current.laserArmed || latestRef.current.destinationArmed || latestRef.current.noteArmed) {
        app.stage.cursor = 'crosshair'
        return
      }
      const overTappable =
        !latestRef.current.signalArmed &&
        (tapTargetAtScreen(scene, event.global.x, event.global.y).kind !== 'map' ||
          markAtScreen(scene, event.global.x, event.global.y) !== null ||
          papelAtScreen(scene, event.global.x, event.global.y) !== null ||
          otherTokenAtScreen(scene, event.global.x, event.global.y) !== null ||
          itemNoChaoAtScreen(scene, event.global.x, event.global.y) !== null ||
          roomTextAtScreen(scene, event.global.x, event.global.y) !== null)
      app.stage.cursor = overTappable ? 'pointer' : 'default'
      return
    }
    // Outro ponteiro (um dedo que ficou de fora do gesto): não é com este.
    if (event.pointerId !== drag.pointerId) return
    if (drag.kind === 'measure') {
      applyMeasureEvent(scene, { type: 'move', at: measurePointFromScreen(scene.camera, event.global, latestRef.current.map, event.altKey, latestRef.current.batalha) })
      return
    }
    if (drag.kind === 'laser') {
      pointOwnLaser(event.global.x, event.global.y)
      return
    }
    if (drag.kind === 'pan') {
      // Arrastar o mapa assume a câmera: o degrau dos botões e o recentrar param onde estão (tocar sem arrastar, não).
      scene.zoomAnimation = null
      scene.cameraGlide = null
      scene.camera = panBy(scene.camera, event.global.x - drag.lastX, event.global.y - drag.lastY)
      drag.lastX = event.global.x
      drag.lastY = event.global.y
      applyCamera(scene)
      return
    }
    const world = scene.world.toLocal(event.global)
    // Passo máximo: a ficha para no último ponto do alcance e o dedo segue
    // sozinho; o rótulo conta os quadrados até onde a FICHA está.
    preverArrasto(drag, { x: world.x + drag.offsetX, y: world.y + drag.offsetY })
    drag.screenLast = { x: event.global.x, y: event.global.y }
    drag.screenX = event.global.x
    drag.screenY = event.global.y
    // Andou mais que a tremida de um toque: a partir daqui a borda rola o mapa (tickEdgeScroll).
    if (!drag.edgeArmed && Math.hypot(drag.screenX - drag.startX, drag.screenY - drag.startY) > SIGNAL_LONG_PRESS_TOLERANCE_PX) {
      drag.edgeArmed = true
    }
    scene.tokenViews.get(drag.tokenId)?.wrapper.position.set(drag.x, drag.y)
    // Segurando, a mão fica fechada. O Pixi acaba de pôr o cursor do que está
    // sob o mouse, e pode não ser a ficha: ela parou no alcance, ou o mouse
    // correu na frente dela, e a seta do chão piscaria no meio do arrasto.
    showCursorNow(event, TOKEN_HELD_CURSOR)
    syncTokenDrag(scene)
  })
  const endDrag = (event: FederatedPointerEvent) => {
    cancelLongPress()
    const drag = scene.drag
    scene.drag = null
    // Soltou a própria ficha (andando, no lugar ou num pino): ela volta ao tamanho e à mão aberta.
    if (drag?.kind === 'token') {
      releaseTokenLift(scene, drag.tokenId)
      // A mão abre já, com o mouse parado: vale o cursor do que está sob ele (a
      // ficha, de mão aberta de novo, ou o chão). `target` vazio apesar do tipo:
      // solto fora do canvas, o Pixi não acha nada sob o ponteiro, e recalcula quando o mouse volta.
      showCursorNow(event, event.target?.cursor)
    }
    // Soltou: trajeto, alcance e "N quadrados" somem junto com o gesto.
    syncTokenDrag(scene)
    if (drag?.kind === 'measure') {
      // Solta: a medida fica na tela até o próximo toque ou Escape.
      applyMeasureEvent(scene, { type: 'release' })
      return
    }
    if (drag?.kind === 'laser') {
      endOwnLaser(scene)
      return
    }
    if (drag?.kind === 'pan') {
      // Toque curto e parado: primeiro o pino (desenhado por cima de tudo),
      // depois a porta. Segurar mais que `SIGNAL_LONG_PRESS_MS` já virou
      // sinal de mapa lá em cima e nem chega aqui — abrir o cartão é o
      // toque RÁPIDO, não o demorado. O dedo que sobrou de uma pinça nunca é toque.
      if (!drag.canTap) return
      if (Math.hypot(drag.lastX - drag.startX, drag.lastY - drag.startY) > SIGNAL_LONG_PRESS_TOLERANCE_PX) return
      // MODO OLHAR: o toque que abriria cartão ou porta vira o recado; no chão vazio, nada.
      const olhar = latestRef.current.onAcaoNoOlhar
      if (olhar !== undefined) {
        if (toqueAcionaria(scene, drag.startX, drag.startY)) olhar()
        return
      }
      // BATALHA F2 (S4): mirando, o toque escolhe a ficha como alvo; fora de ficha não faz nada (nem pino, porta, sala ou andar).
      const mira = latestRef.current.aoEscolherFicha
      if (mira !== undefined) {
        const alvo = fichaDaMiraAtScreen(scene, drag.startX, drag.startY)
        if (alvo !== null) mira(alvo)
        return
      }
      // PINOS NOVOS: o monte abre em leque; com o leque aberto, o toque fora dele só o fecha.
      if (tocarNosPinos(scene, drag.startX, drag.startY)) return
      // Mais de um pino sob o dedo: o jogador escolhe ("Aqui há 2 coisas").
      const escolha = escolhaDoToque(pinsAtScreen(scene, drag.startX, drag.startY))
      if (escolha.tipo === 'escolher' && latestRef.current.onPinsChoose !== undefined) {
        latestRef.current.onPinsChoose(escolha.pinIds)
        return
      }
      if (escolha.tipo !== 'nada') {
        latestRef.current.onPinOpen?.(escolha.tipo === 'abrir' ? escolha.pinId : escolha.pinIds[0])
        return
      }
      // Bilhete depois do pino (o pino é desenhado por cima) e antes da porta.
      const markId = latestRef.current.onMarkOpen === undefined ? null : markAtScreen(scene, drag.startX, drag.startY)
      if (markId !== null) {
        latestRef.current.onMarkOpen?.(markId)
        return
      }
      // O papel no chão fica por baixo do pino e do bilhete (a mesma camada): vem depois deles, e antes da ficha.
      const papelId = papelAtScreen(scene, drag.startX, drag.startY)
      if (papelId !== null) {
        const naTela = papelNaTela(scene, papelId)
        if (naTela !== null) latestRef.current.onPapelTocar?.(papelId, naTela)
        return
      }
      // A ficha é desenhada por cima da porta e do nome da Sala: vem antes
      // deles — mas com porta sob o dedo, só o miolo da ficha abre o cartão.
      const tokenId = otherTokenAtScreen(scene, drag.startX, drag.startY)
      if (tokenId !== null) {
        latestRef.current.onTokenOpen?.(tokenId)
        return
      }
      // ITEM NO CHÃO: desenhado na camada dos objetos, abaixo das fichas e
      // dos pinos — vem depois deles, e antes da porta e do nome da Sala.
      const itemNoChao = itemNoChaoAtScreen(scene, drag.startX, drag.startY)
      if (itemNoChao !== null) {
        latestRef.current.onItemNoChaoOpen?.(itemNoChao)
        return
      }
      // BAÚ, CAIXA E BARRIL (15/11/2026): o objeto que se abre, depois do item no chão (mesma camada) e antes da porta.
      const objetoAbrivel = objetoAbrivelAtScreen(scene, drag.startX, drag.startY)
      if (objetoAbrivel !== null) {
        latestRef.current.onObjetoAbrir?.(objetoAbrivel)
        return
      }
      // O MUNDO QUE MUDA (ideia 8): a alavanca, a roda ou o disjuntor, na mesma camada do baú.
      const objetoAcionavel = objetoAcionavelAtScreen(scene, drag.startX, drag.startY)
      if (objetoAcionavel !== null) {
        latestRef.current.onObjetoAcionar?.(objetoAcionavel)
        return
      }
      const canhao = canhaoAtScreen(scene, drag.startX, drag.startY)
      if (canhao !== null) {
        latestRef.current.onCanhaoTocar?.(canhao)
        return
      }
      const colheita = colheitaAtScreen(scene, drag.startX, drag.startY)
      if (colheita !== null) {
        latestRef.current.onColheitaTocar?.(colheita)
        return
      }
      const passagem = passagemAtScreen(scene, drag.startX, drag.startY)
      const peca = passagem === null ? undefined : latestRef.current.map.props.find((p) => p.id === passagem)
      if (peca !== undefined) {
        latestRef.current.onPassagemTocar?.(peca.id, passagemFechada(peca))
        return
      }
      const pecaDeUso = pecaDeUsoAtScreen(scene, drag.startX, drag.startY)
      if (pecaDeUso !== null) {
        latestRef.current.onPecaTocar?.(pecaDeUso)
        return
      }
      // JOGOS DE MESA (F6): a mesa de jogo, depois do baú e antes da porta.
      const mesaDeJogo = mesaDeJogoAtScreen(scene, drag.startX, drag.startY)
      if (mesaDeJogo !== null) {
        latestRef.current.onMesaTocar?.(mesaDeJogo)
        return
      }
      const target = tapTargetAtScreen(scene, drag.startX, drag.startY)
      if (target.kind === 'door') {
        latestRef.current.onDoorToggle?.(target.doorId)
        return
      }
      // O nome da Sala fica no MEIO dela, longe das portas: a porta vem
      // antes só para o toque na parede nunca virar leitura de texto.
      const roomId = roomTextAtScreen(scene, drag.startX, drag.startY)
      if (roomId !== null) {
        latestRef.current.onRoomOpen?.(roomId)
        return
      }
      // CLICAR PARA ANDAR: sobrou o chão vazio. Só o mouse (PC): o toque curto do dedo fica como está.
      if (event.pointerType === 'touch') return
      const chao = scene.world.toLocal({ x: drag.startX, y: drag.startY })
      latestRef.current.onFloorClick?.(chao.x, chao.y)
      return
    }
    if (drag?.kind !== 'token') return
    const token = latestRef.current.map.tokens.find((t) => t.id === drag.tokenId) ?? null
    // QUEM DIRIGE: o carro fica onde parou, e não onde a mão soltou.
    const trilha = drag.edgeArmed ? soltarOVeiculo(drag) : undefined
    const release = resolveTokenRelease(
      { startScreen: drag.screenStart, endScreen: drag.screenLast, drop: { x: drag.x, y: drag.y } },
      token,
      pinAtScreen(scene, drag.screenStart.x, drag.screenStart.y),
      token === null ? null : portaNaFichaAtScreen(scene, token, drag.screenStart.x, drag.screenStart.y),
      SIGNAL_LONG_PRESS_TOLERANCE_PX,
    )
    if (release.kind === 'move') {
      if (trilha === undefined) latestRef.current.onMove(drag.tokenId, release.x, release.y)
      else latestRef.current.onMove(drag.tokenId, release.x, release.y, trilha)
      // "Câmera segue minha ficha" (Painel): desligado, a câmera fica onde o jogador a deixou.
      if (token !== null && followsOwnToken(latestRef.current.settings)) {
        recenterOnDrop(scene, { x: release.x, y: release.y, radius: tokenRadius(token, latestRef.current.map.grid) })
      }
      return
    }
    // Toque, ou arrasto que não mudou nada: a ficha volta para onde o mapa diz.
    scene.tokenViews.get(drag.tokenId)?.wrapper.position.set(token?.x ?? drag.x, token?.y ?? drag.y)
    devolverOVeiculo(scene, latestRef.current.map, drag.tokenId)
    if (release.kind === 'openPin') latestRef.current.onPinOpen?.(release.pinId)
    if (release.kind === 'toggleDoor') latestRef.current.onDoorToggle?.(release.doorId)
  }

  /**
   * Tira o dedo da conta. `true` = a pinça cuidou dele: ela acabou (e o
   * dedo que sobrou segue arrastando a câmera) ou continua com outros
   * dois — nada mais a fazer com este ponteiro.
   */
  const releaseFinger = (pointerId: number): boolean => {
    const up = fingerUp(scene.touch, pointerId, scene.camera)
    scene.touch = up.state
    if (up.pinchEnded) {
      scene.drag = carryPan(up.carry)
      return true
    }
    return up.state.pinch !== null
  }
  const onPointerUp = (event: FederatedPointerEvent) => {
    if (event.pointerType === 'touch' && releaseFinger(event.pointerId)) return
    // Soltou um dedo que não é o dono do gesto em curso: o gesto continua.
    if (scene.drag !== null && scene.drag.pointerId !== event.pointerId) return
    endDrag(event)
  }
  app.stage.on('pointerup', onPointerUp)
  app.stage.on('pointerupoutside', onPointerUp)
  // O Pixi não repassa `pointercancel` (o sistema tomou o toque): sem isto o
  // dedo ficaria na conta e a ficha meio arrastada. Gesto cancelado acaba
  // sem efeito — nem movimento, nem porta, nem pino.
  const onPointerCancel = (event: PointerEvent) => {
    if (event.pointerType !== 'touch' || releaseFinger(event.pointerId)) return
    if (scene.drag?.pointerId === event.pointerId) abandonDrag()
  }
  app.canvas.addEventListener('pointercancel', onPointerCancel)
  // A mira no chão: o mouse saiu do mapa (para fora da janela), o lado volta ao firme (conserto de 09/12/2026).
  const onPointerLeave = () => useMiraNoMapa.getState().soltarPonteiro()
  app.canvas.addEventListener('pointerleave', onPointerLeave)
  // AURA DA FICHA: o botão direito na própria ficha com aura abre o menu dela, no lugar do menu do navegador.
  const onContextMenu = (event: MouseEvent) => {
    const direito = direitoNaFichaRef.current
    direitoNaFichaRef.current = null
    if (direito === null) return
    event.preventDefault()
    const rect = app.canvas.getBoundingClientRect()
    // No Windows o `contextmenu` vem ao soltar: soltou longe de onde apertou, não foi um clique na ficha.
    if (Math.hypot(event.clientX - rect.left - direito.x, event.clientY - rect.top - direito.y) > SIGNAL_LONG_PRESS_TOLERANCE_PX) return
    latestRef.current.onMenuDaFicha?.(direito.tokenId, event.clientX, event.clientY)
  }
  app.canvas.addEventListener('contextmenu', onContextMenu)

  const onWheel = (event: WheelEvent) => {
    event.preventDefault()
    // A roda assume a câmera: o degrau dos botões e o recentrar param onde estão.
    scene.zoomAnimation = null
    scene.cameraGlide = null
    const rect = app.canvas.getBoundingClientRect()
    // A mesma regra do editor (`resolveMapWheel`): roda aproxima, Ctrl+roda e pinça também;
    // Shift+roda desce e sobe a vista e a roda lateral anda de lado (o touchpad do notebook).
    const gesture = resolveMapWheel({
      deltaX: event.deltaX,
      deltaY: event.deltaY,
      deltaMode: event.deltaMode,
      ctrlKey: event.ctrlKey,
      shiftKey: event.shiftKey,
    })
    scene.camera =
      gesture.kind === 'zoom'
        ? zoomAt(scene.camera, { x: event.clientX - rect.left, y: event.clientY - rect.top }, gesture.deltaY)
        : panBy(scene.camera, -gesture.dx, -gesture.dy)
    // O trackpad manda vários eventos por quadro: o mundo escala já, e paredes,
    // portas e nomes refazem a largura de tela uma vez, no quadro (`tickZoomLayers`).
    applyCamera(scene, 'noQuadro')
  }
  app.canvas.addEventListener('wheel', onWheel, { passive: false })

  return {
    cancelLongPress, onPointerCancel, onPointerLeave, onContextMenu, onWheel,
  }
}
