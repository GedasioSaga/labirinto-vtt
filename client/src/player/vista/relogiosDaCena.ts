/** Os relógios (`app.ticker`) da tela do jogador: zoom, deslize da câmera, anel da vez, sinais, laser, régua, pulso, revisita, mapa de luz e penumbra (saíram do efeito do `PlayerView.tsx`, Fase 3). */
import { Container } from 'pixi.js'
import { visibleLights } from '../../lib/layers'
import { cameraGlideFrame, edgeScrollCamera, startCameraGlide } from '../edgeFollow'
import { drawOwnerPulse, ownerRingOuterPx } from '../ownerMarker'
import { carimbosComOsAbismos } from '../../lib/abismo'
import { tintaDoJogador, type FichaComContorno } from '../../pixi/mapaDeLuz'
import { definirPeriodoDaSombra } from '../../lib/sombra'
import { definirHoraDaCena } from '../../pixi/horaDaCena'
import { horaQueSeMostra } from '../../regras/relogio'
import { porNoMundo } from '../../pixi/luz/noMundo'
import { criarLuzesDaCena } from '../../pixi/cidade/luzesDaCena'
import { janelasComAtmosfera, tintaComAtmosfera } from '../../pixi/atmosfera/tinta'
import { escuroDaCaverna } from '../../regras/caverna/escuro'
import { foraDaRocha } from '../../regras/caverna/luzNaRocha'
import { corDaHoraDaCena } from '../../regras/luz/corDaHora'
import { luzesDaLava } from '../../regras/luz/lavaQueClareia'
import { anelSemACabeca } from '../../pixi/fichas/moldura/vistaDaMoldura'
import { registrarCameraDaBatalha } from '../../pixi/cameraDaBatalha'
import { registrarFichasDoImpacto } from '../../pixi/impactoNasFichas'
import { desenharMarcaDaCaminhada } from '../../pixi/drawMarcaDaCaminhada'
import { createLaserPool, createLaserRenderer } from '../../pixi/drawLaser'
import { appendLaserPoints, pruneLaserTrail } from '../../lib/laser'
import { stepGlides } from '../tokenGlide'
import { zoomAnimationFrame } from '../playerZoom'
import { stepTurns } from '../tokenTurn'
import { apontarCorpo } from '../../pixi/fichas/corpoDoVeiculo'
import { createPersonalNotesRenderer } from '../drawPersonalNotes'
import { drawRevisitPulse } from '../revisitPulse'
import { prefersReducedMotion, NO_OWN_LASER, OWN_LASER_LABEL } from './constantes'
import { girarMarcadores } from './fichas'
import type { Scene } from './cena'
import { passoDoAnelDaVez } from './batalhaNaCena'
import { applyCamera, syncZoomLayers, setCameraFromApp } from './cameraDaCena'
import { levarOVeiculo } from './veiculoNaMao'
import { andarAtrasDaMao } from './volanteNaMao'
import { obstaculosDasLuzes, pecasDaLuz } from './chaoNaCena'
import type { ContextoDaVista } from './contexto'
import type { criarMedidaERotulos } from './medidaERotulos'
import type { criarCamadasDoMapa } from './camadasDoMapa'

/** O que os relógios usam do `setup` do efeito do `PlayerViewDoCanvas`. */
export interface PalcoDosRelogios {
  app: Scene['app']
  el: HTMLDivElement
  desenho: Scene['desenho']
  scene: Scene
  world: Scene['world']
  signalsLayer: Scene['signalsLayer']
  laserLayer: Container
  pulseLayer: Scene['pulseLayer']
  revisitLayer: Scene['revisitLayer']
  personalNotesLayer: Container
}

/** Liga os relógios na ordem de sempre e devolve cada um (o efeito os tira do `app.ticker` na desmontagem). */
export function ligarRelogiosDaCena(
  ctx: Pick<ContextoDaVista, 'latestRef' | 'revisitNoteRef'>,
  deps: Pick<ReturnType<typeof criarMedidaERotulos>, 'readObstacles' | 'syncMeasure' | 'revisitAreaOnScreen' | 'placeRevisitNote' | 'stopRevisitPulse' | 'syncTokenDrag' | 'syncCaminhosAndados' | 'syncSharedRoute' | 'preverArrasto'> &
    Pick<ReturnType<typeof criarCamadasDoMapa>, 'redrawPortasNoTelhado' | 'redrawLights' | 'syncLastSeen'>,
  palco: PalcoDosRelogios,
) {
  const { latestRef, revisitNoteRef } = ctx
  const {
    readObstacles, syncMeasure, revisitAreaOnScreen, placeRevisitNote, stopRevisitPulse, syncTokenDrag, syncCaminhosAndados,
    syncSharedRoute, preverArrasto, redrawPortasNoTelhado, redrawLights, syncLastSeen,
  } = deps
  const {
    app, el, desenho, scene, world, signalsLayer, laserLayer, pulseLayer, revisitLayer, personalNotesLayer,
  } = palco

  // Degrau dos botões + e −. Primeiro ticker de propósito: sinais, laser e
  // régua do mesmo quadro já se desenham com a câmera nova.
  const tickZoom = () => {
    const animation = scene.zoomAnimation
    if (animation === null) return
    const frame = zoomAnimationFrame(animation, performance.now())
    scene.camera = frame.camera
    if (frame.done) scene.zoomAnimation = null
    applyCamera(scene)
  }
  app.ticker.add(tickZoom)

  // Recentrar na ficha solta perto da borda. Logo depois do degrau, pelo mesmo motivo.
  const tickCameraGlide = () => {
    const glide = scene.cameraGlide
    if (glide === null) return
    const frame = cameraGlideFrame(glide, performance.now())
    scene.camera = frame.camera
    if (frame.done) scene.cameraGlide = null
    applyCamera(scene)
  }
  app.ticker.add(tickCameraGlide)

  // Roda e pinça (`applyCamera(scene, 'noQuadro')`): o que tem tamanho em px
  // de tela se refaz aqui, uma vez por quadro, antes do render (o Pixi o põe
  // no ticker com prioridade baixa). Depois do degrau e do deslize, que já
  // refazem no próprio passo: com eles, não sobra nada para cá.
  const tickZoomLayers = () => syncZoomLayers(scene)
  app.ticker.add(tickZoomLayers)

  // BATALHA F1: o anel da vez. Sem vez, sai na primeira linha; com vez parada, só confere o relógio da batida.
  const tickAnelDaVez = () => {
    const agora = performance.now()
    passoDoAnelDaVez(scene, agora)
    scene.campo.passo(agora, prefersReducedMotion())
  }
  app.ticker.add(tickAnelDaVez)
  // D4 e D7 da batalha: o recuo e o tombo da ficha atingida; a ficha da vez fora da tela ou na borda vem para a vista.
  const soltarImpactoDasFichas = registrarFichasDoImpacto((tokenId) => scene.tokenViews.get(tokenId)?.wrapper ?? null, desenho.relogio)
  const soltarCameraDaBatalha = registrarCameraDaBatalha({
    pontoDaFicha: (tokenId) => {
      const ficha = scene.tokenViews.get(tokenId)?.wrapper ?? null
      return ficha === null || ficha.destroyed ? null : ficha.getGlobalPosition()
    },
    camera: () => scene.camera,
    tela: () => ({ width: app.screen.width, height: app.screen.height }),
    // T4: à vista = sem a interface do jogador por cima da ficha.
    elemento: () => app.canvas,
    irPara: (alvo) => {
      if (prefersReducedMotion()) {
        setCameraFromApp(scene, alvo)
        return
      }
      scene.zoomAnimation = null
      scene.cameraGlide = startCameraGlide(scene.camera, alvo, performance.now())
    },
    // Parada (sem deslize) é o caso comum: a câmera da mira compara com a câmera de agora.
    destino: () => (scene.cameraGlide === null ? null : scene.cameraGlide.to),
  })

  // PORTA POR CIMA DO TELHADO: enquanto um telhado desbota, as portas dele
  // são refeitas a cada quadro, e mais um quadro depois do fim — o telhado
  // que acabou de sumir solta a porta. Parado, não faz nada.
  const tickPortasNoTelhado = () => {
    const noFade = scene.telhados.animando() > 0
    if (noFade || scene.portasNoTelhadoNoFade) redrawPortasNoTelhado(scene)
    scene.portasNoTelhadoNoFade = noFade
  }
  app.ticker.add(tickPortasNoTelhado)

  // Ficha arrastada na faixa da borda: o mapa rola a cada quadro, com o dedo parado ou não,
  // e a ficha continua sob o dedo. Só a câmera desta tela — nada vai pela rede até soltar.
  const tickEdgeScroll = () => {
    const drag = scene.drag
    if (drag?.kind !== 'token' || !drag.edgeArmed) return
    // Pinça em curso manda na câmera (o dedo da ficha nem é dela, mas não disputa).
    if (scene.touch.pinch !== null) return
    const now = performance.now()
    const elapsed = drag.edgeAt === null ? 0 : now - drag.edgeAt
    drag.edgeAt = now
    const current = latestRef.current.map
    const mapBounds = { minX: 0, minY: 0, maxX: current.width * current.grid, maxY: current.height * current.grid }
    const viewport = { width: app.screen.width, height: app.screen.height }
    // A borda é a da área que o painel deixa livre, a mesma do recentrar ao soltar.
    const next = edgeScrollCamera(scene.camera, { x: drag.screenX, y: drag.screenY }, viewport, mapBounds, elapsed, readObstacles())
    if (next === null) return
    // A borda assume a câmera: o degrau do + para onde está.
    scene.zoomAnimation = null
    scene.camera = next
    applyCamera(scene)
    // Passo máximo vale também com a borda rolando: a ficha para no alcance.
    preverArrasto(drag, {
      x: (drag.screenX - next.x) / next.scale + drag.offsetX,
      y: (drag.screenY - next.y) / next.scale + drag.offsetY,
    })
    scene.tokenViews.get(drag.tokenId)?.wrapper.position.set(drag.x, drag.y)
    syncTokenDrag(scene)
  }
  app.ticker.add(tickEdgeScroll)

  let signalsDrawn = 0
  const tickSignals = () => {
    const current = latestRef.current.signals
    // Sem sinal agora nem no quadro anterior: nada a limpar, poupa o quadro.
    if (current.length === 0 && signalsDrawn === 0) return
    const viewport = { width: app.screen.width, height: app.screen.height }
    const drawn = scene.signalsRenderer.draw(signalsLayer, current, scene.camera, viewport, Date.now())
    // Para o e2e: quantos sinais o renderer desenhou de fato (o estado sozinho não prova o desenho).
    if (drawn !== signalsDrawn) el.dataset.signalsDrawn = String(drawn)
    signalsDrawn = drawn
  }
  app.ticker.add(tickSignals)

  // Marcas "vamos para cá": sem animação, mas presas à tela (tamanho fixo,
  // seta na borda), então acompanham a câmera quadro a quadro.
  let destinationsDrawn = 0
  const tickDestinations = () => {
    const current = latestRef.current.destinations
    if (current.length === 0 && destinationsDrawn === 0) return
    const viewport = { width: app.screen.width, height: app.screen.height }
    const drawn = scene.destinationsRenderer.draw(scene.destinationsLayer, current, scene.camera, viewport)
    // Para o e2e: quantas bandeirinhas o renderer desenhou de fato.
    if (drawn !== destinationsDrawn) el.dataset.destinationsDrawn = String(drawn)
    destinationsDrawn = drawn
  }
  app.ticker.add(tickDestinations)

  // CLICAR PARA ANDAR: a marca no destino da caminhada, de tamanho fixo na
  // tela. Desenhada uma vez; por quadro só muda onde fica (a câmera anda).
  const marcaDaCaminhada = desenharMarcaDaCaminhada()
  signalsLayer.addChild(marcaDaCaminhada)
  let destinoMarcado = ''
  el.dataset.destinoDaCaminhada = destinoMarcado
  const tickMarcaDaCaminhada = () => {
    const destino = latestRef.current.destinoDaCaminhada
    const chave = destino === null || destino === undefined ? '' : `${destino.x},${destino.y}`
    // Para o e2e: o destino marcado (canvas WebGL não é legível pelo DOM).
    if (chave !== destinoMarcado) {
      el.dataset.destinoDaCaminhada = chave
      destinoMarcado = chave
    }
    marcaDaCaminhada.visible = destino !== null && destino !== undefined
    if (destino === null || destino === undefined) return
    const naTela = scene.world.toGlobal(destino)
    marcaDaCaminhada.position.set(naTela.x, naTela.y)
  }
  app.ticker.add(tickMarcaDaCaminhada)

  // Anotações pessoais: paradas, mas presas à tela como as bandeirinhas, então acompanham a câmera.
  const personalNotesRenderer = createPersonalNotesRenderer()
  let personalNotesDrawn = 0
  const tickPersonalNotes = () => {
    const current = latestRef.current.personalNotes
    if (current.length === 0 && personalNotesDrawn === 0) return
    const viewport = { width: app.screen.width, height: app.screen.height }
    const drawn = personalNotesRenderer.draw(personalNotesLayer, current, scene.camera, viewport)
    // Para o e2e: quantas notas estão à vista de fato.
    if (drawn !== personalNotesDrawn) el.dataset.personalNotesDrawn = String(drawn)
    personalNotesDrawn = drawn
  }
  app.ticker.add(tickPersonalNotes)

  const laserRenderer = createLaserRenderer()
  let laserDrawn = 0
  el.dataset.laserDrawn = '0'
  const tickLaser = () => {
    const current = latestRef.current.laser
    if (current === undefined && laserDrawn === 0) return
    const drawn = laserRenderer.draw(laserLayer, current, scene.camera, Date.now())
    // Para o e2e: quantos pontos do rastro estão na tela agora (0 = sumiu).
    if (drawn !== laserDrawn) el.dataset.laserDrawn = String(drawn)
    laserDrawn = drawn
  }
  app.ticker.add(tickLaser)

  // Laser dos JOGADORES: o dos outros da cena (um rastro por jogador) e o próprio, desenhado na hora.
  const playerLaserPool = createLaserPool()
  const ownLaserRenderer = createLaserRenderer({ color: latestRef.current.ownLaserColor, label: OWN_LASER_LABEL })
  let playerLasersDrawn = 0
  el.dataset.playerLasersDrawn = '0'
  const tickPlayerLasers = () => {
    const others = latestRef.current.playerLasers
    const own = scene.ownLaser
    if (others.length === 0 && own.points.length === 0 && playerLasersDrawn === 0) return
    const now = Date.now()
    ownLaserRenderer.restyle({ color: latestRef.current.ownLaserColor, label: OWN_LASER_LABEL })
    const drawn = playerLaserPool.draw(laserLayer, others, scene.camera, now) + ownLaserRenderer.draw(laserLayer, own, scene.camera, now)
    if (drawn !== playerLasersDrawn) el.dataset.playerLasersDrawn = String(drawn)
    playerLasersDrawn = drawn
    // Próprio rastro todo apagado e sem gesto: esvazia para o ticker voltar a pular o quadro.
    if (!own.on && own.points.length > 0 && pruneLaserTrail(own.points, now).length === 0) scene.ownLaser = NO_OWN_LASER
  }
  app.ticker.add(tickPlayerLasers)

  /** Ponto do próprio laser: entra no rastro local e sai pelo socket. */
  const pointOwnLaser = (screenX: number, screenY: number) => {
    const point = scene.world.toLocal({ x: screenX, y: screenY })
    const now = Date.now()
    scene.ownLaser = { points: appendLaserPoints(pruneLaserTrail(scene.ownLaser.points, now), [{ x: point.x, y: point.y }], now), on: true }
    latestRef.current.onLaserMove?.(point.x, point.y)
  }

  // Zoom e arrasto de câmera mudam a posição de tela da régua sem mudar a medida.
  const tickMeasure = () => {
    syncMeasure(scene)
    syncTokenDrag(scene)
  }
  app.ticker.add(tickMeasure)
  // Idem para o caminho de um colega e o caminho andado em batalha.
  const tickSharedRoute = () => {
    syncSharedRoute(scene)
    syncCaminhosAndados(scene)
  }
  app.ticker.add(tickSharedRoute)

  // Leva cada ficha em deslize um passo adiante; parada, não custa nada.
  // Mexe só na posição de quem anda: o resto da cena não é refeito.
  const tickTokenGlides = () => {
    if (scene.tokenGlides.size > 0) {
      for (const { id, x, y } of stepGlides(scene.tokenGlides, performance.now())) scene.tokenViews.get(id)?.wrapper.position.set(x, y)
    }
    scene.embaixoDoCasco.acompanhar(scene.tokenViews, scene.camera.scale)
  }
  app.ticker.add(tickTokenGlides)

  // Gira o bico de cada ficha que o mestre virou; parado, não custa nada.
  // Mexe só no ângulo do bico: a ficha, o aro e o nome não são refeitos.
  const tickTokenTurns = () => {
    if (scene.tokenTurns.size === 0) return
    for (const { id, angle } of stepTurns(scene.tokenTurns, performance.now())) {
      const view = scene.tokenViews.get(id)
      if (view?.corpo) apontarCorpo(view.corpo, angle)
      else if (view) view.facingNib.rotation = angle
    }
  }
  app.ticker.add(tickTokenTurns)

  // O VEÍCULO NA MÃO (26/12/2026): depois do deslize e do giro, que ele substitui enquanto ela o leva.
  const tickVeiculoNaMao = () => {
    const drag = scene.drag
    if (drag?.kind !== 'token') return
    // Até a mão passar da tremida de um toque ele não sai do lugar: tocar num pino por baixo não anda o carro.
    if (drag.volante !== undefined && drag.edgeArmed) {
      andarAtrasDaMao(drag, latestRef.current, app.ticker.deltaMS)
      scene.tokenViews.get(drag.tokenId)?.wrapper.position.set(drag.x, drag.y)
      syncTokenDrag(scene)
    }
    levarOVeiculo(scene, latestRef.current.map, drag.tokenId, drag, app.ticker.deltaMS, drag.volante?.volante.pose.rotation)
  }
  app.ticker.add(tickVeiculoNaMao)

  // Pulso "você está aqui": segue a ficha na tela (arrasto, zoom) até acabar sozinho.
  const tickPulse = () => {
    const pulse = scene.pulse
    if (pulse === null) return
    const view = scene.tokenViews.get(pulse.tokenId)
    if (view === undefined || !view.wrapper.visible) {
      scene.pulse = null
      pulseLayer.clear()
      return
    }
    const at = world.toGlobal(view.wrapper.position)
    const from = ownerRingOuterPx(view.radius, scene.camera.scale)
    if (!drawOwnerPulse(pulseLayer, at.x, at.y, from, performance.now() - pulse.startedAt)) scene.pulse = null
  }
  app.ticker.add(tickPulse)

  // MAPA DE CONTINENTE: o pino gira e flutua (`girarMarcadores`). O conjunto
  // vazio é conferido antes de perguntar ao navegador pelo movimento reduzido.
  const tickMarcadores = () => {
    if (scene.marcadores.size === 0) return
    girarMarcadores(scene.tokenViews, scene.marcadores, performance.now(), prefersReducedMotion())
  }
  app.ticker.add(tickMarcadores)

  // Trecho que mudou: pisca e o aviso segue a área na tela (arrasto, zoom) até acabar sozinho.
  const tickRevisit = () => {
    const revisit = scene.revisit
    if (revisit === null) return
    const onScreen = revisit.areas.map((area) => revisitAreaOnScreen(scene, area))
    if (!drawRevisitPulse(revisitLayer, onScreen, performance.now() - revisit.startedAt, revisit.reducedMotion)) {
      stopRevisitPulse(scene)
      return
    }
    const label = revisitNoteRef.current
    if (label && !label.hidden) placeRevisitNote(scene, label, onScreen[0])
  }
  app.ticker.add(tickRevisit)

  // "Há N s" anda com o relógio e o contorno vence sozinho; sem contorno, não custa nada.
  const tickLastSeen = () => {
    if (scene.lastSeenMemory.ghosts.size === 0 && scene.lastSeenCount === 0) return
    syncLastSeen(scene, Date.now())
  }
  app.ticker.add(tickLastSeen)

  // MAPA DE LUZ (Luz L4b), depois de câmera e fichas do quadro: o mapa só
  // se refaz quando muda luz, parede, tinta ou vista (chave dentro dele).
  const luzesDaCidade = criarLuzesDaCena()
  const tickMapaDeLuz = () => {
    const { map: m, luz, ownTokens: own } = latestRef.current
    const daHora = tintaDoJogador(luz)
    // ATMOSFERA (31/12/2026): a luz dela por cima da hora, inteira; a tempestade também escurece o dia, e acende as janelas.
    const tinta = tintaComAtmosfera(daHora, daHora?.periodo ?? 'dia', scene.clima.atmosfera, 1, corDaHoraDaCena(m))
    // A SOMBRA ÚNICA (Fase 6, `lib/sombra.ts`): mais fraca à tarde e à noite; sem tinta é dia.
    definirPeriodoDaSombra(tinta?.periodo ?? 'dia')
    // NEBLINA: a cor da bruma segue o período; de dia ela é o último filho do mundo.
    scene.neblina.setPeriodo(tinta?.periodo ?? null)
    scene.agua.setPeriodo(tinta?.periodo ?? null)
    scene.areiaDoFundo.agua.setPeriodo(tinta?.periodo ?? null)
    // A troca de período ligou ou desligou a tinta: o halo de sempre volta ou some junto.
    if ((tinta !== null) !== scene.lightsSemHalo) redrawLights(scene)
    // O SOL DO QUADRO (22/12/2026): a sombra e o claro da janela seguem o período e, com calendário, a hora solar da luz.
    const periodo = tinta?.periodo ?? 'dia'
    definirHoraDaCena(horaQueSeMostra({ periodo, hora: luz?.horaSolar }))
    const vista = { x: world.position.x, y: world.position.y, escala: world.scale.x, largura: app.screen.width, altura: app.screen.height }
    scene.sombras.quadro({ mapa: m, periodo, hora: luz?.horaSolar, vista })
    scene.clarosDasJanelas.atualizar(m, { periodo, hora: luz?.horaSolar })
    // AS JANELAS DO TELHADO acendem com a hora da cena dela; o espiado e o da casa em que ela está, com o buraco da visão, não dão luz.
    scene.telhados.acenderJanelas(janelasComAtmosfera(tinta?.periodo, scene.clima.atmosfera))
    const janelas = scene.telhados.luzesDasJanelas(scene.peekedRoofs, scene.tetosDeDentro.miolo)
    // A caverna dela é escura a qualquer hora: sem tinta, o mapa de luz liga só para dentro dela.
    const escuro = escuroDaCaverna(m, 0)
    // RITMO DA LUZ: de dia quem bate é o halo de cada luz; com tinta, o mapa de luz.
    if (tinta === null) for (const renderer of scene.luzesPorNo.todos()) renderer.bater(prefersReducedMotion())
    if (tinta === null && escuro === null) {
      scene.mapaDeLuz.atualizar(null)
      if (world.children[world.children.length - 1] !== scene.neblina.camada) world.addChild(scene.neblina.camada)
      return
    }
    // Sempre os últimos filhos do mundo (tinta, neblina, contorno): a pilha pode ter criado um nó de camada depois deles.
    porNoMundo(world, [...scene.mapaDeLuz.nos, scene.neblina.camada, scene.mapaDeLuz.contorno], null)
    const fichas: FichaComContorno[] = []
    // O contorno é o da noite: de dia, só com a caverna escura, a ficha fica como sempre.
    for (const id of tinta === null ? [] : own) {
      const view = scene.tokenViews.get(id)
      if (view !== undefined && view.wrapper.visible && view.pino === null) fichas.push({ x: view.wrapper.x, y: view.wrapper.y, raio: view.radius, arcos: anelSemACabeca(view.moldura) })
    }
    const refeitosAntes = scene.mapaDeLuz.medidas.refeitos
    const comFundo = latestRef.current.fundoDaCena !== undefined
    // Só do que ela recebeu: a casa que ela não conhece não veio, e a janela dela não acende.
    const daCidade = luzesDaCidade(m, tinta?.fatorDaLuz ?? 0, { telhados: true, chao: true })
    scene.mapaDeLuz.atualizar({
      tinta,
      escuro,
      revisao: scene.revisaoDoMapaDeLuz.de([...pecasDaLuz(m), janelas]),
      // A da lava sai só da lava que ela recebeu.
      luzes: () => [...visibleLights(m.lights, m.hiddenLayers), ...luzesDaLava(m.aguas, m, 0)],
      janelas,
      deOnde: (peca) => foraDaRocha(peca, m, 0),
      obstaculos: () => obstaculosDasLuzes(scene, m),
      mapa: { largura: m.width * m.grid, altura: m.height * m.grid },
      alemDaBorda: comFundo,
      vista,
      fichas,
      // O Fogo à vista acende luz de fogo; o que a visão cortou nem chega aqui.
      fogos: m.props,
      vistaDosMoveis: m.vistaDosMoveis,
      // Os carimbos que iluminam, dos que ele recebeu (`carimbosParaJogador`): o que não chegou não ilumina.
      // ABISMO: o fundo que brilha, dos que ele recebeu, empresta a luz dos carimbos (`carimbosComOsAbismos`).
      carimbos: carimbosComOsAbismos(m.carimbos, m.abismos, m.grid, m.abismos?.[0]?.piso ?? 0),
      daCidade,
      casa: m.grid,
      luzViva: m.luzViva,
      // Com a penumbra: o claro só no conhecido (o nunca visto sai numa cor só) e a beira macia (peça E).
      // Com fundo também, sempre: além da borda não há névoa que tape o claro que ela não conhece.
      // E com a caverna escura: o escuro também acaba onde acaba o que ela conhece. E com a cidade acesa: o clarão da última casa que
      // ela conhece não desenha a rua seguinte.
      conhecido: scene.penumbra === null && !comFundo && escuro === null && daCidade === null ? null : { contexto: scene.knownMask.context, revisao: scene.revisaoDaNevoa },
      luzMacia: scene.penumbra !== null,
    })
    const { refeitos, ultimoMs, maiorMs } = scene.mapaDeLuz.medidas
    // Para o e2e medir o refazer; só quando refez (atributo por quadro custaria à toa).
    if (refeitos !== refeitosAntes) {
      el.dataset.mapaDeLuzRefeitos = String(refeitos)
      el.dataset.mapaDeLuzMs = ultimoMs.toFixed(2)
      el.dataset.mapaDeLuzMaiorMs = maiorMs.toFixed(2)
    }
  }
  app.ticker.add(tickMapaDeLuz)

  // PENUMBRA, depois da câmera do quadro: segue a vista (refaz os campos só
  // se ela saiu da caixa) e anda a troca do passo, que só muda um número.
  let penumbraRefeitosPublicados = -1
  let contasDoEscuroPublicadas = 0
  const tickPenumbra = () => {
    const { escuroDeDentro } = scene
    if (escuroDeDentro.quadro(performance.now())) desenho.pedir()
    const { contas, ultimaMs, maiorMs: maiorDoEscuro } = escuroDeDentro.medidas
    if (contas !== contasDoEscuroPublicadas) {
      contasDoEscuroPublicadas = contas
      el.dataset.escuroDeDentroMs = ultimaMs.toFixed(2)
      el.dataset.escuroDeDentroMaiorMs = maiorDoEscuro.toFixed(2)
    }
    const p = scene.penumbra
    if (p === null) return
    // A troca de 200 ms só muda um número do shader, que o Pixi não vê: pede o quadro.
    if (p.quadro(performance.now())) desenho.pedir()
    const { refeitos, ultimoMs, maiorMs } = p.medidas
    // Para o e2e medir o refazer (como `data-mapa-de-luz-*`); só quando refez.
    if (refeitos !== penumbraRefeitosPublicados) {
      penumbraRefeitosPublicados = refeitos
      el.dataset.penumbraRefeitos = String(refeitos)
      el.dataset.penumbraTrocas = String(p.medidas.trocas)
      el.dataset.penumbraMs = ultimoMs.toFixed(2)
      el.dataset.penumbraMaiorMs = maiorMs.toFixed(2)
    }
  }
  app.ticker.add(tickPenumbra)

  return {
    tickZoom, tickCameraGlide, tickZoomLayers, tickAnelDaVez, soltarImpactoDasFichas, soltarCameraDaBatalha, tickPortasNoTelhado,
    tickEdgeScroll, tickSignals, tickDestinations, tickMarcaDaCaminhada, tickPersonalNotes, tickLaser, tickPlayerLasers,
    pointOwnLaser, tickMeasure, tickSharedRoute, tickTokenGlides, tickTokenTurns, tickPulse, tickMarcadores, tickRevisit,
    tickMapaDeLuz, tickPenumbra,
  }
}
