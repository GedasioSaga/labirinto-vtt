import type { PorForma } from './porForma'
import type { EstadoDoGesto } from '../estadoDoGesto'
import { CORRIDOR_DISCARDED_TEXT, FORMA_LIVRE_DESCARTADA_TEXT } from '../../../components/labels'
import type { PapelDesenhado } from '../../../documentos/noMapa'
import { corridorDraftOnShapeChange } from '../../../lib/floorTool'
import { findBoxCornerHandleAt } from '../../../lib/handleHitArea'
import type { HoverHit } from '../../../lib/hoverHitTest'
import type { PinosNoToque } from '../../../lib/marcadorDeContinente'
import { pinSizeFloor, pinSizeScale } from '../../../lib/pins'
import { hoverNoPiso } from '../../../lib/pisoEmEdicao'
import { isOnPropRotateHandle } from '../../../lib/roomRotation'
import { selectionSingle, selectionToAreaSelection } from '../../../lib/selectionModel'
import { useContaGotasStore } from '../../../stores/contaGotasStore'
import { useFerramentaDaCaverna } from '../../../stores/ferramentaDaCaverna'
import { useFerramentaDoRelevo } from '../../../stores/ferramentaDoRelevo'
import { useFerramentaDoBairro } from '../../../stores/ferramentaDoBairro'
import { isLaserArmed, useLaserStore } from '../../../stores/laserStore'
import { useManchaEscolhida } from '../../../stores/manchaEscolhida'
import { useMapStore } from '../../../stores/mapStore'
import { useNoiseStore } from '../../../stores/noiseStore'
import { useToastStore } from '../../../stores/toastStore'
import type { MapData, Pin } from '../../../types/map'
import type { criarGestoDaAgua } from '../../aguaNoEditor'
import type { GestoDosTrilhos } from '../../trilhosNoEditor'
import type { GestoDoBairroNoEditor } from '../../bairroNoEditor'
import type { GestoDaCavernaNoEditor } from '../../cavernaNoEditor'
import type { GestoDasManchas } from '../../manchas/gestoDasManchas'
import type { GestoDoRelevoNoEditor } from '../../relevoNoEditor'
import { resolveCursor } from '../../cursorPolicy'
import { caixaDoPapel } from '../../drawDocumentos'
import { drawPolygonDraft } from '../../drawDraft'
import { caixaDoSelo, seloParaGirar } from '../../drawPins'
import type { SnapTargetKind } from '../../grid'
import type { criarGestoDoMuroDeFogo } from '../../muroDeFogoNoEditor'
import type { Camera, Point } from '../../world'
import { TRACADO_DE_OUTRO_LUGAR_TEXT } from '../apoioDoCanvas'
import type { criarAlvoDoClique } from './alvoDoClique'
import { FECHAMENTO_DOIS_TOQUES_JANELA_MS, FECHAMENTO_DOIS_TOQUES_TOLERANCIA_PX } from './folgas'
import type { criarGuiasDoArrasto } from './guiasDoArrasto'
import { ligarRascunhoDaZona } from './pincelDaZona'
import type { criarRascunhosDoTracado } from './rascunhosDoTracado'
import type { Graphics } from 'pixi.js'

/**
 * O CURSOR E O RASCUNHO no editor (`PixiCanvas.tsx`, Fase 3 da arrumação): o
 * segundo toque no mesmo ponto, tirar o último ponto do rascunho, o cursor vivo
 * (`updateCursor`) com as assinaturas do laser, do ruído e do conta-gotas, o
 * destaque sob o ponteiro (`resolveHoverAtIdle`) e o rascunho que some ao
 * trocar de ferramenta, de forma, de cena ou de piso. Saiu do `useEffect`
 * gigante sem mudar o comportamento: `criarCursorERascunho` roda no mesmo
 * lugar, assina na mesma ordem e devolve as funções e os `unsubscribe*` de antes.
 */

/** O que o grupo usa do `useEffect` do canvas. Campo sem `readonly` = o grupo escreve nele. */
export interface ContextoDoCursorERascunho {
  /** O estado vivo do gesto (`canvas/estadoDoGesto.ts`): o canvas e os módulos leem e trocam o mesmo objeto. */
  readonly gesto: EstadoDoGesto
  readonly laserPointer: Point | null
  readonly applySnap: (point: Point, gridSize: number, target: SnapTargetKind, altKey: boolean, tokenCells?: number) => Point
  readonly draftGraphics: Graphics
  readonly drawRegionDraftPreview: ReturnType<typeof criarRascunhosDoTracado>['drawRegionDraftPreview']
  readonly esconderPontaPuxada: ReturnType<typeof criarGuiasDoArrasto>['esconderPontaPuxada']
  readonly drawPathPreview: ReturnType<typeof criarRascunhosDoTracado>['drawPathPreview']
  readonly forgetLastPathPoint: ReturnType<typeof criarRascunhosDoTracado>['forgetLastPathPoint']
  readonly drawCorridorDraft: ReturnType<typeof criarRascunhosDoTracado>['drawCorridorDraft']
  readonly gestoDaAgua: ReturnType<typeof criarGestoDaAgua>
  readonly gestoDosTrilhos: GestoDosTrilhos
  readonly gestoDoBairro: GestoDoBairroNoEditor
  readonly gestoDaCaverna: GestoDaCavernaNoEditor
  readonly gestoDasManchas: Pick<GestoDasManchas, 'cursorDoPonto'>
  readonly porForma: Pick<PorForma, 'tirarUltimo'>
  readonly gestoDoRelevo: GestoDoRelevoNoEditor
  readonly gestoDoMuroDeFogo: ReturnType<typeof criarGestoDoMuroDeFogo>
  readonly contaGotasArmado: () => boolean
  readonly el: HTMLDivElement
  readonly hoverGraphics: Graphics
  readonly papelEscolhidoNoPiso: (map: MapData) => PapelDesenhado | undefined
  readonly camera: Camera
  readonly seloEscolhidoNoPiso: (map: MapData) => Pin | undefined
  readonly papelAt: ReturnType<typeof criarAlvoDoClique>['papelAt']
  readonly seloAt: ReturnType<typeof criarAlvoDoClique>['seloAt']
  readonly pinosNoToque: (map: MapData) => PinosNoToque | undefined
  readonly clearDrafts: ReturnType<typeof criarRascunhosDoTracado>['clearDrafts']
  readonly endTextEditing: () => void
  readonly redrawShapes: () => void
  readonly finishCorridor: ReturnType<typeof criarRascunhosDoTracado>['finishCorridor']
  readonly hasPointDraft: ReturnType<typeof criarRascunhosDoTracado>['hasPointDraft']
}

export function criarCursorERascunho(ctx: ContextoDoCursorERascunho) {
  const eSegundoToqueNoMesmoPonto = (x: number, y: number): boolean => {
    const anterior = ctx.gesto.ultimoToqueDoTracado
    if (anterior === null) return false
    if (performance.now() - anterior.soltoEmMs > FECHAMENTO_DOIS_TOQUES_JANELA_MS) return false
    return Math.hypot(x - anterior.x, y - anterior.y) <= FECHAMENTO_DOIS_TOQUES_TOLERANCIA_PX
  }

  /**
   * Ctrl+Z/Backspace com rascunho aberto: tira o último ponto e redesenha a
   * prévia até o cursor. Sem ponto sobrando o rascunho some. Nunca mexe no
   * histórico do mapa — o ponto ainda não é mapa.
   */
  const undoDraftPoint = () => {
    const { map, drawColor, drawWidth, drawFilled, drawFillAlpha } = useMapStore.getState()
    const cursor = ctx.laserPointer ? ctx.applySnap(ctx.laserPointer, map.grid, 'wall', false) : null
    ctx.draftGraphics.clear()
    if (ctx.gesto.regionDraftPoints.length > 0) {
      const sobram = ctx.gesto.regionDraftPoints.slice(0, -1)
      ctx.gesto.regionDraftPoints = sobram
      // O canto que saiu leva o Ctrl dele: senão a parede perto dali continuaria sem encostar.
      ctx.gesto.regionDraftSoltos = ctx.gesto.regionDraftSoltos.filter((solto) => sobram.some((p) => p.x === solto.x && p.y === solto.y))
      if (ctx.gesto.regionDraftPoints.length > 0) ctx.drawRegionDraftPreview(cursor)
      // O rótulo media do canto que saiu; o próximo passo do mouse o refaz do canto de agora.
      ctx.esconderPontaPuxada()
    }
    if (ctx.gesto.polygonDraftPoints.length > 0) {
      ctx.gesto.polygonDraftPoints = ctx.gesto.polygonDraftPoints.slice(0, -1)
      if (ctx.gesto.polygonDraftPoints.length > 0) drawPolygonDraft(ctx.draftGraphics, ctx.gesto.polygonDraftPoints, cursor, drawColor, drawWidth, drawFilled, drawFillAlpha)
    }
    if (ctx.gesto.pathDraftPoints.length > 0) {
      ctx.gesto.pathDraftPoints = ctx.gesto.pathDraftPoints.slice(0, -1)
      if (ctx.gesto.pathDraftPoints.length > 0) ctx.drawPathPreview(cursor)
      ctx.forgetLastPathPoint()
    }
    if (ctx.gesto.corridorDraftPoints.length > 0) {
      ctx.gesto.corridorDraftPoints = ctx.gesto.corridorDraftPoints.slice(0, -1)
      if (ctx.gesto.corridorDraftPoints.length > 0) ctx.drawCorridorDraft(cursor)
    }
    ctx.gestoDaAgua.tirarUltimoCanto()
    ctx.gestoDosTrilhos.tirarUltimoPonto()
    ctx.gestoDoBairro.tirarUltimaQuina()
    ctx.gestoDaCaverna.tirarUltimoPonto()
    ctx.gestoDoRelevo.tirarUltimoPonto()
    ctx.porForma.tirarUltimo()
    ctx.gestoDoMuroDeFogo.tirarUltimoPonto()
  }

  // Onda 1, item 1 (Frente A, "cursor vivo") — `updateCursor` não recebe
  // mais `tool`: sempre lê `activeTool` fresco de `useMapStore.getState()`,
  // e delega toda a tabela de decisão pra `resolveCursor` (pixi/
  // cursorPolicy.ts, módulo puro com teste próprio), que cobre os 33
  // `mode` e os 21 `DrawingTool` — antes só conhecia 2 estados
  // ('crosshair' pra Borracha, 'default' pro resto).
  const updateCursor = () => {
    // B2 — laser ou ruído armado fora de pan: mira, qualquer que seja a ferramenta.
    // Conta-gotas armado: a mesma mira — o próximo clique é da pipeta.
    if ((isLaserArmed(useLaserStore.getState()) || useNoiseStore.getState().armed || ctx.contaGotasArmado()) && ctx.gesto.mode === 'idle' && !ctx.gesto.spaceHeld) {
      ctx.el.style.cursor = 'crosshair'
      return
    }
    const doPonto = ctx.gesto.mode === 'idle' || ctx.gesto.mode === 'painting-mancha' ? ctx.gestoDasManchas.cursorDoPonto() : null
    if (doPonto !== null && !ctx.gesto.spaceHeld) {
      ctx.el.style.cursor = doPonto
      return
    }
    ctx.el.style.cursor = resolveCursor({
      mode: ctx.gesto.mode,
      // No "Escolher" das manchas o clique pega, não pinta: a seta de sempre.
      activeTool: useManchaEscolhida.getState().escolhendo ? 'select' : useMapStore.getState().activeTool,
      hoverKind: ctx.gesto.hoverKind,
      corner: ctx.gesto.hoverCorner,
      spaceHeld: ctx.gesto.spaceHeld,
      modoDoBairro: useFerramentaDoBairro.getState().modo,
      modoDaCaverna: useFerramentaDaCaverna.getState().modo,
      modoDoRelevo: useFerramentaDoRelevo.getState().modo,
      cursorDaAlcaDoRelevo: useFerramentaDoRelevo.getState().cursorDaAlca,
      cursorDaAlcaDaCaverna: useFerramentaDaCaverna.getState().cursorDaAlca,
    })
  }
  updateCursor()
  const unsubscribeLaserCursor = useLaserStore.subscribe((state, previous) => {
    if (isLaserArmed(state) === isLaserArmed(previous)) return
    ctx.hoverGraphics.clear()
    ctx.gesto.hoverTarget = null
    ctx.gesto.hoverGroupPoint = null
    updateCursor()
  })
  const unsubscribeNoiseCursor = useNoiseStore.subscribe((state, previous) => {
    if (state.armed === previous.armed) return
    ctx.hoverGraphics.clear()
    ctx.gesto.hoverTarget = null
    ctx.gesto.hoverGroupPoint = null
    updateCursor()
  })
  const unsubscribeModoDoBairro = useFerramentaDoBairro.subscribe((state, previous) => {
    if (state.modo !== previous.modo) updateCursor()
  })
  const unsubscribeModoDaCaverna = useFerramentaDaCaverna.subscribe((state, previous) => {
    if (state.modo !== previous.modo || state.cursorDaAlca !== previous.cursorDaAlca) updateCursor()
  })
  const unsubscribeModoDoRelevo = useFerramentaDoRelevo.subscribe((state, previous) => {
    if (state.modo !== previous.modo || state.cursorDaAlca !== previous.cursorDaAlca) updateCursor()
  })
  // O anel de hover sai também por isto: ele é desenhado no stage e a
  // pipeta leria a cor dele em vez da do mapa.
  const unsubscribeContaGotasCursor = useContaGotasStore.subscribe((state, previous) => {
    if ((state.donoId === null) === (previous.donoId === null)) return
    ctx.hoverGraphics.clear()
    ctx.gesto.hoverTarget = null
    ctx.gesto.hoverGroupPoint = null
    updateCursor()
  })

  /**
   * Hit-test LEVE de hover em `mode === 'idle'` — só o suficiente pra
   * `resolveCursor` escolher entre alça de resize (cursor direcional) e
   * "algo clicável" (cursor `pointer`); não desenha anel de hover (isso é
   * o item #15, Onda 2). Espelha a MESMA cadeia de prioridade do
   * `pointerdown` logo abaixo (alça de resize de drawing/token/prop >
   * vértice/raio > canto de sala > grupo de área > `findSelectableAt`
   * genérico) — reaproveita as funções já importadas no topo do arquivo,
   * nenhuma nova.
   */
  // Onda 2, item 15 (Frente B) — a cadeia de prioridade inteira foi
  // extraída pra `lib/hoverHitTest.ts` (`resolveHoverHit`, módulo puro
  // com teste próprio) e ganhou o campo `target` (kind+id sob o cursor,
  // usado por `drawHover` pra desenhar o anel). Este wrapper só junta o
  // estado da store com o `worldPoint` do gesto.
  const resolveHoverAtIdle = (worldPoint: Point): HoverHit => {
    const { map, activeTool: tool } = useMapStore.getState()
    // PAPEL NO CHÃO: o chip de canto do escolhido e o corpo de qualquer papel
    // prometem no cursor o gesto que o clique faz (redimensionar, mover).
    const papelEscolhido = tool === 'select' ? ctx.papelEscolhidoNoPiso(map) : undefined
    const cantoDoPapel = papelEscolhido === undefined ? null : findBoxCornerHandleAt(caixaDoPapel(papelEscolhido, map.grid), worldPoint, ctx.camera.scale)
    if (cantoDoPapel !== null) return { kind: 'resize-corner', corner: cantoDoPapel, target: null }
    // SELO DO DESAFIO: o chip de canto do selo aberto na página Jogos promete o redimensionar, como o do papel.
    const seloEscolhido = tool === 'select' ? ctx.seloEscolhidoNoPiso(map) : undefined
    if (seloEscolhido !== undefined && isOnPropRotateHandle(seloParaGirar(seloEscolhido, pinSizeScale(ctx.camera.scale), pinSizeFloor(ctx.camera.scale)), worldPoint, ctx.camera.scale)) {
      return { kind: 'rotate', corner: null, target: null }
    }
    const cantoDoSelo = seloEscolhido === undefined ? null : findBoxCornerHandleAt(caixaDoSelo(seloEscolhido, pinSizeScale(ctx.camera.scale), pinSizeFloor(ctx.camera.scale)), worldPoint, ctx.camera.scale)
    if (cantoDoSelo !== null) return { kind: 'resize-corner', corner: cantoDoSelo, target: null }
    const noPiso = resolveHoverNoPiso(worldPoint)
    // CIDADE (P45): o telhado cobre o chão e a sala; quem acende é a casa (`bairroNoEditor.ts`), nunca a grama debaixo dela.
    if (tool === 'select' && (noPiso.kind === 'none' || noPiso.kind === 'selectable') && (ctx.gestoDoBairro.telhadoNaSeta(worldPoint) || ctx.gestoDoBairro.pecaNaSeta(worldPoint))) return { kind: 'selectable', corner: null, target: null }
    if (noPiso.kind === 'none' && tool === 'select' && (ctx.papelAt(map, worldPoint) !== undefined || ctx.seloAt(map, worldPoint) !== null)) return { kind: 'selectable', corner: null, target: null }
    return noPiso
  }

  const resolveHoverNoPiso = (worldPoint: Point): HoverHit => {
    const { map, pisoAtivo, selection, activeTool: tool } = useMapStore.getState()
    // Onda 4, item 24 — `resolveHoverHit` (fora da minha lista) só
    // entende "um item" (alça de resize/vértice) e "grupo por campo
    // plural" (bbox do grupo pra cursor de arrastar-tudo); os dois vêm
    // do mesmo `selection` agora, convertidos na borda.
    // Só o piso em edição: o item de outro piso não se vê e o clique não o pega.
    return hoverNoPiso(
      {
        map,
        selection: selectionSingle(selection),
        areaSelection: selection.length > 1 ? selectionToAreaSelection(selection) : null,
        activeTool: tool,
        worldPoint,
        cameraScale: ctx.camera.scale,
        pinos: ctx.pinosNoToque(map),
      },
      pisoAtivo,
    )
  }

  const unsubscribeActiveTool = useMapStore.subscribe((state) => state.activeTool, () => {
    ctx.clearDrafts()
    // Trocar de ferramenta é sair de vez do rótulo: com a Escada na mão,
    // a próxima tecla tem de voltar a ser atalho.
    ctx.endTextEditing()
    updateCursor()
    ctx.redrawShapes()
  })

  // Trocar de forma no menu do Chão com um Corredor ABERTO (achado 7 do
  // passeio de 20/09/2026): o traço ficava pendurado e morria calado no
  // `clearDrafts()` da próxima troca de ferramenta. Agora a troca resolve
  // o traço na hora — vira chão se já é corredor (a mesma saída do Enter),
  // ou some COM aviso se tinha um ponto só. A regra é pura e testada em
  // `corridorDraftOnShapeChange`.
  const unsubscribeFloorShape = useMapStore.subscribe((state) => state.floorShapeKind, (_forma, formaAnterior) => {
    const decisao = corridorDraftOnShapeChange(ctx.gesto.corridorDraftPoints, formaAnterior)
    if (decisao === 'finalizar') {
      ctx.finishCorridor(formaAnterior)
      return
    }
    if (decisao === 'descartar') {
      ctx.gesto.corridorDraftPoints = []
      ctx.draftGraphics.clear()
      useToastStore.getState().push('info', formaAnterior === 'livre' ? FORMA_LIVRE_DESCARTADA_TEXT : CORRIDOR_DISCARDED_TEXT)
    }
  })

  // RASCUNHO PONTO A PONTO É DA CENA E DO PISO EM QUE NASCEU (análise de
  // 18/11/2026): só a troca de ferramenta o limpava. Trocar de cena ou de
  // piso com cantos já marcados e apertar Enter criava a sala (o polígono,
  // o corredor, a água) com os cantos de antes, no lugar errado. Saiu da
  // cena ou do piso: o traçado some, com aviso quando havia cantos.
  const descartarRascunhoDeOutroLugar = () => {
    const haviaTracado = ctx.hasPointDraft()
    ctx.clearDrafts()
    ctx.redrawShapes()
    if (haviaTracado) useToastStore.getState().push('info', TRACADO_DE_OUTRO_LUGAR_TEXT)
  }
  const unsubscribeCenaDoRascunho = useMapStore.subscribe((state) => state.map.id, descartarRascunhoDeOutroLugar)
  const unsubscribePisoDoRascunho = useMapStore.subscribe((state) => state.pisoAtivo, descartarRascunhoDeOutroLugar)
  const unsubscribeRascunhoDaZona = ligarRascunhoDaZona(ctx)
  return {
    eSegundoToqueNoMesmoPonto, undoDraftPoint, updateCursor, unsubscribeLaserCursor, unsubscribeNoiseCursor, unsubscribeModoDoBairro, unsubscribeModoDaCaverna, unsubscribeModoDoRelevo,
    unsubscribeContaGotasCursor, resolveHoverAtIdle, unsubscribeActiveTool, unsubscribeFloorShape,
    unsubscribeCenaDoRascunho, unsubscribePisoDoRascunho, unsubscribeRascunhoDaZona,
  }
}
