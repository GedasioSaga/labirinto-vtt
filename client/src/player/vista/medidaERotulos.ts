/** A régua, os rótulos do DOM sobre o canvas, a revisita, o véu da chegada, os caminhos e a prévia do arrasto (saíram do `PlayerView.tsx`, Fase 3). */
import { writeMeasureText } from '../PlayerMeasureLabel'
import type { Bounds, Point } from '../../pixi/world'
import { measureWorldToScreen, playerMeasureLabel, playerMeasureReducer, type PlayerMeasure, type PlayerMeasureEvent } from '../playerMeasure'
import {
  drawCaminhosAndados,
  drawMedidaEmBatalha,
  drawPlayerMeasure,
  drawPlayerTokenDrag,
  drawPlayerTokenDragCaminho,
  LADO_MINIMO_DO_NUMERO_PX,
  type CasasNaTela,
  type TrilhaNaTela,
} from '../drawPlayerMeasure'
import { numerosDaTrilha, trechosDaTrilha } from '../../lib/batalha/caminhoAndado'
import { tokenFillColor } from '../../lib/tokenColor'
import { lerMedida, medidaDoGesto, medidaVazia, textoBlocos, type GradeDoMapa, type MedidaCompartilhada } from '../../lib/batalha/ferramentasDoJogador'
import { centroDaCasa, type Casa } from '../../lib/batalha/blocos'
import { previaDoPassoEmBatalha } from '../../lib/batalha/previaDoPasso'
import { drawSharedRoute, sharedRouteLabel } from '../drawSharedRoute'
import { zoomLimits } from '../playerZoom'
import { numeroDeCasas } from '../../regras/movimento/rotulo'
import { foraDoChao } from '../../regras/relevo/altura'
import { comOVoo } from '../../regras/veiculo/noAr'
import { terrenoDaCena } from '../../regras/movimento/terreno'
import { conhecidoDaJogadora, contornoDoFolego, previaComFolego, previewTokenDrag } from '../playerTokenDrag'
import { passoMaximoDaFicha } from '../../lib/movementRules'
import { guardarCaminhoDoDisco, levarAMao } from './volanteNaMao'
import { REVISIT_NOTE, REVISIT_PAD_PX } from '../revisitPulse'
import { MEASURE_LABEL_OFFSET_PX, prefersReducedMotion, VEIL_KEYFRAMES, VEIL_TIMING } from './constantes'
import type { MapData } from '../../types/map'
import type { Drag, Scene } from './cena'
import { obstaculosDasLuzes } from './chaoNaCena'
import type { ContextoDaVista } from './contexto'

/** Os olhos de quem está em cima da ponte ou no ar nesta casa; `undefined` = ninguém, e a Visão mede do chão dela. */
function olhoNaCasa(map: MapData, { col, row }: Casa): number | undefined {
  for (const t of map.tokens) if (Math.floor(t.x / map.grid) === col && Math.floor(t.y / map.grid) === row) {
    const fora = foraDoChao(map, comOVoo(map, t))
    if (fora !== undefined) return fora.olho
  }
  return undefined
}

/** As funções da régua e dos rótulos de tela; leem as props de agora por `latestRef`. */
export function criarMedidaERotulos(
  ctx: Pick<ContextoDaVista, 'latestRef' | 'containerRef' | 'measureLabelRef' | 'tokenDragLabelRef' | 'measureAnnouncerRef' | 'revisitNoteRef' | 'routeLabelRef' | 'veilRef' | 'reportedZoomLimitsRef'>,
) {
  const { latestRef, containerRef, measureLabelRef, tokenDragLabelRef, measureAnnouncerRef, revisitNoteRef, routeLabelRef, veilRef, reportedZoomLimitsRef } = ctx

  /** Avisa os botões só quando o limite muda — a pinça chama isto a cada passo do dedo, e re-render por passo não se paga. */
  function reportZoomLimits(scale: number): void {
    const next = zoomLimits(scale)
    const last = reportedZoomLimitsRef.current
    if (last !== null && last.canZoomIn === next.canZoomIn && last.canZoomOut === next.canZoomOut) return
    reportedZoomLimitsRef.current = next
    latestRef.current.onZoomLimitsChange?.(next)
  }

  /** O que cobre o mapa agora, em px do CANVAS (a prop fala em px da janela). */
  function readObstacles(): Bounds[] {
    const read = latestRef.current.focusObstacles
    const el = containerRef.current
    if (!read || !el) return []
    const base = el.getBoundingClientRect()
    return read().map((b) => ({ minX: b.minX - base.left, minY: b.minY - base.top, maxX: b.maxX - base.left, maxY: b.maxY - base.top }))
  }

  /**
   * Pinta a régua (linha no canvas + rótulo no DOM) a partir de `scene.measure`.
   * Chamada no gesto e no ticker — este por causa do zoom e do arrasto de
   * câmera, que mudam a posição de tela sem mudar a medida. A chave evita
   * repintar e tocar no DOM quando nada mudou.
   *
   * O rótulo é TEXTO do DOM, não letra do Pixi: leitor de tela e busca por
   * texto o encontram, e ele fica nítido em qualquer zoom.
   */
  function syncMeasure(scene: Scene): void {
    reportSettledMeasure(scene)
    reportarMedida(scene)
    const measure = scene.measure.measure
    const label = measureLabelRef.current
    const announcer = measureAnnouncerRef.current
    if (measure === null) {
      if (scene.lastMeasureKey === null) return
      scene.lastMeasureKey = null
      scene.measureLayer.clear()
      scene.numerosDaMedida.mostrar([])
      if (label && announcer) writeMeasureText({ label, announcer }, null)
      return
    }
    if (latestRef.current.batalha) {
      syncMedidaEmBatalha(scene, measure, label, announcer)
      return
    }
    const start = measureWorldToScreen(scene.camera, measure.start)
    const end = measureWorldToScreen(scene.camera, measure.end)
    const text = playerMeasureLabel(latestRef.current.map, measure)
    const key = JSON.stringify([start, end, text])
    if (key === scene.lastMeasureKey) return
    scene.lastMeasureKey = key
    scene.numerosDaMedida.mostrar([])
    drawPlayerMeasure(scene.measureLayer, start, end)
    if (label && announcer) writeMeasureText({ label, announcer }, text)
    if (label) showScreenLabel(scene, label, text, end)
  }

  /**
   * MODO BATALHA (B6): Medir em blocos (casa a casa, numerada), Círculo
   * quadrado, Cone em 8 direções e Visão contra as paredes que ELE conhece (o
   * recorte: parede invisível não corta a medição). Mesma chave da régua: só
   * repinta quando a medida ou a câmera mudam.
   */
  function syncMedidaEmBatalha(scene: Scene, measure: PlayerMeasure, label: HTMLDivElement | null, announcer: HTMLDivElement | null): void {
    const { map, ferramenta: peca } = latestRef.current
    const grade: GradeDoMapa = { colunas: map.width, linhas: map.height, grid: map.grid }
    const medida = medidaDoGesto(peca ?? 'regua', measure.start, measure.end, grade)
    const key = JSON.stringify([medida, scene.camera.x, scene.camera.y, scene.camera.scale])
    if (key === scene.lastMeasureKey) return
    scene.lastMeasureKey = key
    const leitura = medida.ferramenta === 'visao' ? lerMedida(medida, grade, obstaculosDasLuzes(scene, map), olhoNaCasa(map, medida.de)) : lerMedida(medida, grade, [])
    const ponto = (p: Point): Point => measureWorldToScreen(scene.camera, p)
    const lado = map.grid * scene.camera.scale
    const tela: CasasNaTela = {
      canto: (casa) => ponto({ x: casa.col * map.grid, y: casa.row * map.grid }),
      centro: (casa) => ponto(centroDaCasa(casa, map.grid)),
      lado,
    }
    drawMedidaEmBatalha(scene.measureLayer, medida, leitura, tela, ponto)
    scene.numerosDaMedida.mostrar(
      leitura.numerada && lado >= LADO_MINIMO_DO_NUMERO_PX ? leitura.casas.map((casa, i) => ({ centro: tela.centro(casa), numero: i + 1 })) : [],
    )
    if (label && announcer) writeMeasureText({ label, announcer }, leitura.texto)
    if (label) showScreenLabel(scene, label, leitura.texto, ponto(leitura.ancora))
  }

  /**
   * COMPARTILHAR COM O MESTRE (B6): a medida de agora, na forma que vai ao
   * mestre, avisada só quando muda. Medida vazia (um toque sem arrastar) é
   * "nenhuma". Fora da batalha, a régua de sempre, com as pontas presas no mapa
   * (ponta fora dele o host descartaria, e a marca velha ficaria no mestre).
   */
  function reportarMedida(scene: Scene): void {
    const { map, ferramenta: peca, batalha: emBatalha } = latestRef.current
    const measure = scene.measure.measure
    let medida: MedidaCompartilhada | null = null
    if (measure !== null && emBatalha) {
      const grade = { colunas: map.width, linhas: map.height, grid: map.grid }
      const candidata = medidaDoGesto(peca ?? 'regua', measure.start, measure.end, grade)
      medida = medidaVazia(candidata, map.grid) ? null : candidata
      // VISÃO: vai junto a leitura que o jogador vê na tela dele (só as paredes que ele conhece).
      if (medida !== null && medida.ferramenta === 'visao') {
        const visao = lerMedida(medida, grade, obstaculosDasLuzes(scene, map), olhoNaCasa(map, medida.de)).visao
        medida = { ...medida, ve: visao === null || visao.livre }
      }
    } else if (measure !== null && (measure.start.x !== measure.end.x || measure.start.y !== measure.end.y)) {
      const largura = map.width * map.grid
      const altura = map.height * map.grid
      const preso = (p: Point): Point => ({ x: Math.min(largura, Math.max(0, p.x)), y: Math.min(altura, Math.max(0, p.y)) })
      medida = { ferramenta: 'regua', de: preso(measure.start), ate: preso(measure.end) }
    }
    const key = JSON.stringify(medida)
    if (key === scene.lastMedidaKey) return
    scene.lastMedidaKey = key
    latestRef.current.onMedidaMudou?.(medida)
  }

  /** Escreve o rótulo acima e à direita de `end` (pontos de tela), como o do mestre, preso dentro da tela. */
  function showScreenLabel(scene: Scene, label: HTMLDivElement, text: string, end: Point): void {
    if (label.textContent !== text) label.textContent = text
    label.hidden = false
    const x = Math.min(Math.max(0, end.x + MEASURE_LABEL_OFFSET_PX), scene.app.screen.width - label.offsetWidth)
    const y = Math.min(Math.max(0, end.y - MEASURE_LABEL_OFFSET_PX - label.offsetHeight), scene.app.screen.height - label.offsetHeight)
    label.style.transform = `translate(${Math.round(x)}px, ${Math.round(y)}px)`
  }

  /** Área de mundo em px de TELA, pela câmera de agora. */
  function revisitAreaOnScreen(scene: Scene, area: Bounds): Bounds {
    const min = scene.world.toGlobal({ x: area.minX, y: area.minY })
    const max = scene.world.toGlobal({ x: area.maxX, y: area.maxY })
    return { minX: min.x, minY: min.y, maxX: max.x, maxY: max.y }
  }

  /** Aviso centrado acima da primeira área que pisca (px de tela), preso dentro da tela. */
  function placeRevisitNote(scene: Scene, label: HTMLDivElement, area: Bounds): void {
    const centerX = (area.minX + area.maxX) / 2
    const x = Math.min(Math.max(0, centerX - label.offsetWidth / 2), scene.app.screen.width - label.offsetWidth)
    const y = Math.min(Math.max(0, area.minY - REVISIT_PAD_PX - MEASURE_LABEL_OFFSET_PX - label.offsetHeight), scene.app.screen.height - label.offsetHeight)
    label.style.transform = `translate(${Math.round(x)}px, ${Math.round(y)}px)`
  }

  /**
   * MAPA LEMBRADO: o que mudou desde a última visita começa a piscar. O aviso
   * é TEXTO do DOM (como o rótulo da régua), para o leitor de tela anunciar.
   */
  function startRevisitPulse(scene: Scene, areas: Bounds[], mapId: string): void {
    scene.revisit = { areas, mapId, startedAt: performance.now(), reducedMotion: prefersReducedMotion() }
    const label = revisitNoteRef.current
    if (!label) return
    label.textContent = REVISIT_NOTE
    label.hidden = false
    placeRevisitNote(scene, label, revisitAreaOnScreen(scene, areas[0]))
  }

  /**
   * VÉU DA CHEGADA (`VEIL_STYLE`): cobre o mapa de uma vez e some, e o lugar
   * novo surge do escuro. Movimento reduzido: a troca fica seca, como antes.
   * Uma chegada no meio do véu anterior o recomeça coberto, sobre o lugar mais novo.
   */
  function playArrivalVeil(): void {
    const veil = veilRef.current
    // jsdom e WebView antiga não têm Web Animations: sem véu, fica o corte de antes.
    if (veil === null || typeof veil.animate !== 'function' || prefersReducedMotion()) return
    veil.animate(VEIL_KEYFRAMES, VEIL_TIMING)
  }

  function stopRevisitPulse(scene: Scene): void {
    scene.revisit = null
    scene.revisitLayer.clear()
    const label = revisitNoteRef.current
    if (label) {
      // Texto vazio, e não só escondido: o aviso que acabou não fica legível para ninguém.
      label.textContent = ''
      label.hidden = true
    }
    const el = containerRef.current
    if (el) el.dataset.revisitPulses = '0'
  }

  /**
   * Pinta o arrasto da própria ficha: trajeto desde onde ela saiu, contorno do
   * alcance (cena com passo máximo) e "N quadrados" junto ao dedo — o mesmo
   * rótulo e o mesmo traço da régua Medir. Sem arrasto de ficha, apaga tudo.
   * Chamada no gesto e no ticker (zoom pela roda no meio do arrasto).
   */
  function syncTokenDrag(scene: Scene): void {
    const drag = scene.drag
    const label = tokenDragLabelRef.current
    if (drag?.kind !== 'token' || drag.label === null) {
      if (scene.lastTokenDragKey === null) return
      scene.alturas.dizerAQueda(latestRef.current.map, null, scene.camera.scale)
      scene.lastTokenDragKey = null
      scene.tokenDragLayer.clear()
      if (label) {
        label.textContent = ''
        label.hidden = true
      }
      return
    }
    const start = measureWorldToScreen(scene.camera, drag.origin)
    const end = measureWorldToScreen(scene.camera, { x: drag.x, y: drag.y })
    // A câmera entra na chave: o contorno é refeito só quando a tela muda.
    const key = JSON.stringify([start, end, drag.label, scene.camera.scale, drag.reach === null, drag.caminho?.length ?? 0])
    if (key === scene.lastTokenDragKey) return
    scene.lastTokenDragKey = key
    scene.alturas.dizerAQueda(latestRef.current.map, drag, scene.camera.scale)
    // MODO BATALHA (B6): o caminho da prévia, casa a casa, no lugar da reta (e sem o contorno do alcance: o passo máximo já corta o caminho).
    const alcance = drag.reach?.map((p) => measureWorldToScreen(scene.camera, p)) ?? null
    if (drag.caminho === null) drawPlayerTokenDrag(scene.tokenDragLayer, start, end, alcance)
    else drawPlayerTokenDragCaminho(scene.tokenDragLayer, drag.caminho.map((p) => measureWorldToScreen(scene.camera, p)), drag.volante === undefined ? undefined : { alcance })
    if (label) showScreenLabel(scene, label, drag.label, end)
  }

  /**
   * Avisa a tela de cima quando a medida fica solta (o dedo saiu, com início e
   * fim diferentes) ou deixa de existir: é ela que oferece "Mostrar a…". Só
   * chama quando os pontos de mundo mudam — o ticker passa aqui a cada quadro.
   */
  function reportSettledMeasure(scene: Scene): void {
    const measure = scene.measure.measure
    const settled = measure !== null && !measure.dragging && (measure.start.x !== measure.end.x || measure.start.y !== measure.end.y) ? measure : null
    const key = settled === null ? null : JSON.stringify([settled.start, settled.end])
    if (key === scene.lastSettledKey) return
    scene.lastSettledKey = key
    latestRef.current.onMeasureSettle?.(settled === null ? null : [{ x: settled.start.x, y: settled.start.y }, { x: settled.end.x, y: settled.end.y }])
  }

  /**
   * MODO BATALHA (B6): o caminho andado — o das fichas dele em latão, com o
   * número de cada bloco; o dos colegas na cor da ficha, mais apagado e sem
   * número (decisão 4). O host já recortou o do colega às casas à vista. No
   * ticker, como a régua: só repinta quando os caminhos ou a câmera mudam.
   */
  function syncCaminhosAndados(scene: Scene): void {
    const { caminhos, map, campo } = latestRef.current
    // CAMPO DE BATALHA: na batalha a trilha andada só aparece na hora de andar, a da ficha que tem a vez.
    const soDaVez = campo !== null && campo !== undefined && campo.fichas.size > 0 ? campo.quemAge : undefined
    const camera = `${scene.camera.x}|${scene.camera.y}|${scene.camera.scale}|${map.grid}|${soDaVez === undefined ? '*' : (soDaVez ?? '-')}`
    const ultimo = scene.lastCaminhos
    if (ultimo !== null && ultimo.caminhos === caminhos && (caminhos === undefined || ultimo.camera === camera)) return
    scene.lastCaminhos = { caminhos, camera }
    const ponto = (casa: Casa): Point => measureWorldToScreen(scene.camera, centroDaCasa(casa, map.grid))
    const comNumero = map.grid * scene.camera.scale >= LADO_MINIMO_DO_NUMERO_PX
    const trilhas: TrilhaNaTela[] = []
    const numeros: { centro: Point; numero: number }[] = []
    for (const ficha of caminhos?.fichas ?? []) {
      if (soDaVez !== undefined && ficha.tokenId !== soDaVez) continue
      const trechos = trechosDaTrilha(ficha.casas)
      if (trechos.length === 0) continue
      // Só a ficha DELE vem com a conta (`caminhosParaJogador`): latão e numerada.
      if (ficha.blocos !== undefined) {
        trilhas.push({ trechos: trechos.map((trecho) => trecho.map(ponto)), cor: null })
        if (comNumero) for (const n of numerosDaTrilha(trechos, ficha.blocos)) numeros.push({ centro: ponto(n.casa), numero: n.numero })
        continue
      }
      const token = map.tokens.find((t) => t.id === ficha.tokenId)
      if (token !== undefined) trilhas.push({ trechos: trechos.map((trecho) => trecho.map(ponto)), cor: tokenFillColor(token) })
    }
    drawCaminhosAndados(scene.caminhosLayer, trilhas)
    scene.numerosDoCaminho.mostrar(numeros)
  }

  /**
   * Pinta o caminho que um colega mostrou (tracejado no canvas + etiqueta no
   * DOM, perto da chegada). Chamada no ticker, como a régua: zoom e arrasto de
   * câmera mudam a posição de tela sem mudar o caminho. A chave evita repintar.
   */
  function syncSharedRoute(scene: Scene): void {
    const route = latestRef.current.sharedRoute
    const label = routeLabelRef.current
    if (route === undefined) {
      if (scene.lastRouteKey === null) return
      scene.lastRouteKey = null
      scene.routeLayer.clear()
      if (label) {
        label.textContent = ''
        label.hidden = true
      }
      return
    }
    const points = route.points.map((p) => measureWorldToScreen(scene.camera, p))
    const key = JSON.stringify([route.id, points])
    if (key === scene.lastRouteKey) return
    scene.lastRouteKey = key
    drawSharedRoute(scene.routeLayer, points, route.color)
    const end = points[points.length - 1]
    if (!label || end === undefined) return
    const text = sharedRouteLabel(route.from)
    if (label.textContent !== text) label.textContent = text
    // A cor já passou pelo `#rrggbb` do parser: vai direto para a borda.
    label.style.borderColor = route.color
    label.hidden = false
    const x = Math.min(Math.max(0, end.x + MEASURE_LABEL_OFFSET_PX), scene.app.screen.width - label.offsetWidth)
    const y = Math.min(Math.max(0, end.y + MEASURE_LABEL_OFFSET_PX), scene.app.screen.height - label.offsetHeight)
    label.style.transform = `translate(${Math.round(x)}px, ${Math.round(y)}px)`
  }

  /**
   * Onde a ficha arrastada fica e o que o rótulo diz. MODO BATALHA (B6): a
   * prévia faz a conta do host sobre o recorte (`previaDoPassoEmBatalha`): a
   * ficha encaixa na casa onde o host vai parar, o caminho dá a volta nas
   * paredes que ele conhece e o rótulo diz "N blocos" ou por que não dá. A
   * conta só refaz quando o dedo muda de casa.
   */
  function preverArrasto(drag: Extract<Drag, { kind: 'token' }>, wanted: Point): void {
    const { map, batalha: emBatalha } = latestRef.current
    if (!emBatalha) {
      // LENTO (Fase 3): a ficha lenta anda metade do passo; a prévia mostra o mesmo corte que o host faz ao soltar.
      // TERRENO CUSTA MAIS (22/12/2026, item 22): idem, com o custo do que ela conhece.
      const ficha = map.tokens.find((t) => t.id === drag.tokenId)
      const terreno = ficha === undefined ? undefined : terrenoDaCena(map, ficha, conhecidoDaJogadora(latestRef.current))
      // O FÔLEGO (23/12/2026): refeito a cada movimento do dedo, porque ele volta enquanto ela segura a ficha.
      const resta = latestRef.current.folegoDa?.(drag.tokenId) ?? Number.POSITIVE_INFINITY
      const preview = previaComFolego(map, previewTokenDrag(map, drag.origin, wanted, ficha, terreno), drag.origin, ficha ?? drag.origin, resta, terreno)
      if (Number.isFinite(resta) && passoMaximoDaFicha(map, ficha ?? {}) === null) drag.reach = contornoDoFolego(map, ficha ?? drag.origin, resta)
      // QUEM DIRIGE: a mão vai na frente, e o carro anda atrás dela a cada quadro (`tickVeiculoNaMao`).
      if (levarAMao(drag, latestRef.current, preview.at)) return
      drag.x = preview.at.x
      drag.y = preview.at.y
      drag.label = preview.label
      drag.caminho = null
      guardarCaminhoDoDisco(drag, map)
      return
    }
    // Entrou em batalha no meio do arrasto: agora são as casas que mandam.
    delete drag.volante
    delete drag.caminhoDoDisco
    const chave = `${Math.floor(wanted.x / map.grid)},${Math.floor(wanted.y / map.grid)}`
    if (chave === drag.previaChave) return
    drag.previaChave = chave
    const previa = previaDoPassoEmBatalha(map, drag.tokenId, wanted, latestRef.current.muralhas, conhecidoDaJogadora(latestRef.current))
    if (!previa.ok) {
      drag.x = wanted.x
      drag.y = wanted.y
      drag.label = previa.reason === 'occupied' ? 'Casa ocupada' : previa.reason === 'outside_floor' ? 'Fora do chão' : previa.reason === 'wall' || previa.reason === 'agua' || previa.reason === 'abismo' ? 'Sem caminho' : previa.reason === 'objeto' ? 'Objeto no caminho' : null
      drag.caminho = null
      return
    }
    drag.x = previa.x
    drag.y = previa.y
    const blocos = previa.blocos ?? 0
    drag.label = blocos === 0 ? null : previa.custo === undefined ? textoBlocos(blocos) : `${textoBlocos(blocos)} · custo ${numeroDeCasas(previa.custo)}`
    const casas = previa.caminho ?? []
    drag.caminho = casas.length > 1 ? casas.map((casa) => centroDaCasa(casa, map.grid)) : null
  }

  function applyMeasureEvent(scene: Scene, event: PlayerMeasureEvent): void {
    scene.measure = playerMeasureReducer(scene.measure, event)
    syncMeasure(scene)
  }

  return {
    reportZoomLimits, readObstacles, syncMeasure, syncMedidaEmBatalha, reportarMedida, showScreenLabel, revisitAreaOnScreen,
    placeRevisitNote, startRevisitPulse, playArrivalVeil, stopRevisitPulse, syncTokenDrag, reportSettledMeasure,
    syncCaminhosAndados, syncSharedRoute, preverArrasto, applyMeasureEvent,
  }
}
