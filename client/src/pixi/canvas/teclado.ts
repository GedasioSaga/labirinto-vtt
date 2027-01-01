import type { PorForma } from './ponteiro/porForma'
import type { EstadoDoGesto } from './estadoDoGesto'
import type { Container, Graphics } from 'pixi.js'
import { ATRIBUTO_COLA_IMAGEM } from '../../components/PinImageDrop'
import { selectEntitiesInArea, type AreaRect } from '../../lib/areaSelection'
import { ehSoRealceNoMapa } from '../../lib/batalha/realceNoMapa'
import { resolveShortcut, type ShortcutEvent } from '../../lib/keymap'
import { LASER_KEY_TAP_MS, isLaserKey } from '../../lib/laser'
import { pinKindAfterShortcut } from '../../lib/pins'
import { mapaDoPiso } from '../../lib/pisos'
import { isSelectionEmpty, selectionFromAreaSelection } from '../../lib/selectionModel'
import { comFichaPropriaNasCopias } from '../../stores/fichaPropriaDoToken'
import { useFechaduraDoMestreStore } from '../../stores/fechaduraDoMestreStore'
import type { CameraOrigin } from '../../stores/followStore'
import { useLaserStore } from '../../stores/laserStore'
import { runClipboardShortcut } from '../../stores/mapClipboard'
import { useFerramentaDosTrilhos } from '../../stores/ferramentaDosTrilhos'
import { useFerramentaDoBairro } from '../../stores/ferramentaDoBairro'
import { useMapStore } from '../../stores/mapStore'
import { alternarPausaDosNpcs } from '../../stores/npcsAndando'
import type { PinKind, MapData } from '../../types/map'
import type { DrawingTool } from '../../types/tools'
import type { criarGestoDaAgua } from '../aguaNoEditor'
import type { GestoDosTrilhos } from '../trilhosNoEditor'
import type { GestoDoBairroNoEditor } from '../bairroNoEditor'
import { useFerramentaDoRelevo } from '../../stores/ferramentaDoRelevo'
import { guardarABorracha } from '../../stores/borrachaDoMato'
import { andarComOEscolhido } from '../../stores/escolhidoDoTerreno'
import { fecharAsEscolhas, useManchaEscolhida } from '../../stores/manchaEscolhida'
import { useSoltaEscolhida } from '../../stores/soltaEscolhida'
import type { GestoDaCavernaNoEditor } from '../cavernaNoEditor'
import type { GestoDoRelevoNoEditor } from '../relevoNoEditor'
import type { criarGestoDoBarranco } from '../barrancoNoEditor'
import type { createCarimboAlcaGesture } from '../carimboAlcaGesture'
import { tracadoDaTecla, useTracadoDaParede } from '../../stores/tracadoDaParede'
import type { createCercaCurvaGesture } from '../cercaCurvaGesture'
import type { createParedeCurvaGesture } from '../paredeCurvaGesture'
import type { TracoCurvo } from './ponteiro/tracoCurvo'
import type { createDoorEndGesture } from '../doorEndGesture'
import type { createDimensionLabelRenderer, WorldViewport } from '../drawDimensionLabel'
import type { createMarqueeHintRenderer } from '../drawSelectionMarquee'
import type { criarEscolhaNoCanvas } from '../escolhaDoEditor'
import type { createJudgeGesture } from '../judgeGesture'
import type { criarGestoDoMuroDeFogo } from '../muroDeFogoNoEditor'
import type { ArrastoDaEstacao } from '../ferrovia/arrastoDaEstacao'
import type { ArrastoDoTrem } from '../ferrovia/arrastoDoTrem'
import type { createPapelNoMapaGesture } from '../papelNoMapaGesture'
import type { createRoomRotateGesture } from '../roomRotateGesture'
import type { createSeloNoMapaGesture } from '../seloNoMapaGesture'
import type { createStairHandleGesture } from '../stairHandleGesture'
import type { Point } from '../world'
import { paradaPeloTeclado } from './ponteiro/paradasDoArrasto'

/**
 * O TECLADO DO EDITOR (`PixiCanvas.tsx`, Fase 3 da arrumação, pedaço 1): o
 * `keydown` (atalhos, Esc no meio dos gestos, laser, Espaço = pan, Enter que
 * fecha o traçado), o `keydown` de captura que tira o último ponto do rascunho
 * e o `keyup`. Saiu do `useEffect` gigante sem mudar o comportamento; o que o
 * closure usava chega pelo `ContextoDoTeclado`, montado uma vez no canvas.
 *
 * O estado que o teclado lê e troca (`mode`, `spaceHeld`, o temporizador do
 * laser...) é o `gesto` (`estadoDoGesto.ts`) e os get/set do contexto, então
 * o pointerdown e o teclado veem sempre o mesmo valor.
 */

type Acao = NonNullable<ReturnType<typeof resolveShortcut>>

/** Retângulo que cobre qualquer mapa: Ctrl+A reusa o filtro da seleção por área. */
export const SELECT_ALL_RECT: AreaRect = { x1: -1e9, y1: -1e9, x2: 1e9, y2: 1e9 }

/**
 * O que `resolveShortcut` precisa saber de ONDE a tecla caiu: a tag e, num
 * INPUT, o tipo — interruptor e rádio não recebem texto, então a letra
 * continua sendo atalho com o foco neles (achado 10 do passeio de 20/09/2026).
 * `instanceof` em vez de cast: o alvo de um `keydown` de `window` pode ser o
 * próprio `document` ou a janela, que não têm tag.
 */
function alvoDoAtalho(target: EventTarget | null): Pick<ShortcutEvent, 'targetTagName' | 'targetInputType' | 'targetContentEditable'> {
  if (!(target instanceof HTMLElement)) return { targetTagName: '' }
  return {
    targetTagName: target.tagName,
    targetInputType: target instanceof HTMLInputElement ? target.type : undefined,
    // A área de imagem do pino recebe o Ctrl+V como um campo de texto: lá a
    // tecla cola a imagem copiada, não os itens do mapa.
    targetContentEditable: target.isContentEditable || target.closest(`[${ATRIBUTO_COLA_IMAGEM}]`) !== null,
  }
}

/** Campo de texto do DOM: Espaço e Enter ali são do campo, não do mapa. */
function ehCampoEditavel(target: EventTarget | null): boolean {
  return target instanceof HTMLElement && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.tagName === 'SELECT')
}

/**
 * Onda 1, item 7 (nudge por seta) — move TODO o conjunto selecionado
 * (Onda 4, item 24: "operações passam a valer para o conjunto
 * inteiro") por `dx`/`dy` já na unidade certa (célula de grade sem
 * modificador, 10 células com Shift, px cru com Alt — `lib/keymap.ts`
 * já resolveu essa conta; aqui só falta multiplicar célula→px quando
 * `fine` é falso). Cada tecla é UM Ctrl+Z (não é gesto contínuo de
 * arrasto) — `moveSelectionBy` (mapStore.ts) reusa `moveAreaSelection`
 * (lib/areaSelection.ts), que já resolve os 7 kinds e respeita
 * `canInteract` item a item; luz agora move por nudge também (antes
 * declarado "sem capacidade" só porque o switch aqui não a cobria —
 * `moveAreaSelection` sempre soube mover luz, ver CONTRATO N3).
 */
function nudgeSelected(dx: number, dy: number, fine: boolean): void {
  const { selection, map } = useMapStore.getState()
  const scale = fine ? 1 : map.grid
  if (isSelectionEmpty(selection)) {
    // A planta, a mancha, a parte da caverna e a forma do relevo moram fora da seleção.
    andarComOEscolhido(dx * scale, dy * scale)
    return
  }
  useMapStore.getState().moveSelectionBy(dx * scale, dy * scale)
  // Uma ficha só: se ela encostou numa porta trancada que chama, o convite aparece, como ao soltar o arrasto.
  const [item, ...outros] = selection
  if (item?.kind === 'token' && outros.length === 0) useFechaduraDoMestreStore.getState().mexeu(item.id)
}

/**
 * O pino que o `?` alterna AGORA: o selecionado, se ainda existe no mapa
 * (o `undo` deixa o id velho para trás, ver `deleteSelected` abaixo) e se
 * o tipo dele tem troca (o de viagem não tem, `pinKindAfterShortcut`).
 * Sem ele o `?` abre a tela de atalhos em vez de sumir sem efeito.
 */
function pinoDoAtalho(): { id: string; proximo: PinKind } | null {
  const { map: mapaAtual, selectedPinId: pinoId } = useMapStore.getState()
  const pino = pinoId === null ? undefined : mapaAtual.pins.find((p) => p.id === pinoId)
  if (pino === undefined) return null
  const proximo = pinKindAfterShortcut(pino.kind)
  return proximo === null ? null : { id: pino.id, proximo }
}

/** O que o teclado usa do canvas. O estado do gesto vem em `gesto`; os campos com get/set são o resto do estado vivo. */
export interface ContextoDoTeclado {
  /** O estado vivo do gesto (`canvas/estadoDoGesto.ts`): o canvas e os módulos leem e trocam o mesmo objeto. */
  readonly gesto: EstadoDoGesto
  laserKeyTimer: ReturnType<typeof setTimeout> | null
  laserKeyTap: ShortcutEvent | null
  readonly laserPointer: Point | null
  /** Zera a guia do corpo e a cópia do Alt do arrasto do objeto (o Esc no meio do arrasto). */
  soltarGuiaECopiaDoArrasto: () => void
  /** Zera o começo do marquee e o Ctrl+clique na ficha (o Esc no meio do marquee). */
  soltarComecoDoMarquee: () => void

  readonly aoEscolherFichaRef: { readonly current: ((tokenId: string) => void) | undefined }
  readonly onShowShortcutsRef: { readonly current: (() => void) | undefined }

  readonly judgeGesture: Pick<ReturnType<typeof createJudgeGesture>, 'arrastando' | 'cancel'>
  readonly doorEndGesture: Pick<ReturnType<typeof createDoorEndGesture>, 'cancel'>
  readonly cercaCurvaGesture: Pick<ReturnType<typeof createCercaCurvaGesture>, 'cancel'>
  readonly paredeCurvaGesture: Pick<ReturnType<typeof createParedeCurvaGesture>, 'cancel'>
  readonly tracoCurvo: Pick<TracoCurvo, 'cancelar' | 'deixarReta'>
  readonly stairHandleGesture: Pick<ReturnType<typeof createStairHandleGesture>, 'cancel'>
  readonly carimboAlcaGesture: Pick<ReturnType<typeof createCarimboAlcaGesture>, 'cancel'>
  readonly arrastoDoTrem: Pick<ArrastoDoTrem, 'cancelar'>
  readonly arrastoDaEstacao: Pick<ArrastoDaEstacao, 'cancelar'>
  readonly papelGesture: Pick<ReturnType<typeof createPapelNoMapaGesture>, 'cancelar'>
  readonly seloGesture: Pick<ReturnType<typeof createSeloNoMapaGesture>, 'cancelar'>
  readonly roomRotateGesture: Pick<ReturnType<typeof createRoomRotateGesture>, 'cancel' | 'setShift' | 'setLivre'>
  readonly gestoDaAgua: Pick<ReturnType<typeof criarGestoDaAgua>, 'teclas' | 'cantosDoTracado' | 'fecharPontoAPonto'>
  readonly gestoDosTrilhos: Pick<GestoDosTrilhos, 'pontosDoTracado'>
  readonly gestoDoBairro: Pick<GestoDoBairroNoEditor, 'quinasDoTracado'>
  readonly gestoDaCaverna: Pick<GestoDaCavernaNoEditor, 'pontosDoTracado'>
  readonly porForma: Pick<PorForma, 'quantosCantos'>
  readonly gestoDoRelevo: Pick<GestoDoRelevoNoEditor, 'pontosDoTracado'>
  readonly gestoDoMuroDeFogo: Pick<ReturnType<typeof criarGestoDoMuroDeFogo>, 'pontosDoTracado'>
  readonly gestoDoBarranco: Pick<ReturnType<typeof criarGestoDoBarranco>, 'virarEscolhido'>
  readonly escolhaNoCanvas: Pick<ReturnType<typeof criarEscolhaNoCanvas>, 'soltarTerrenoNoEsc' | 'soltarPainelNoEsc' | 'apagar' | 'copiar'>
  readonly dimensionLabelRenderer: Pick<ReturnType<typeof createDimensionLabelRenderer>, 'show' | 'hide'>
  readonly marqueeHint: Pick<ReturnType<typeof createMarqueeHintRenderer>, 'hide'>
  readonly areaMarqueeGraphics: Graphics
  readonly angleIndicatorContainer: Container

  readonly refazerPassoDaFichaPeloTeclado: (event: KeyboardEvent) => void
  readonly updateCursor: () => void
  readonly redrawEditHandles: () => void
  readonly computeViewport: () => WorldViewport
  readonly endGuides: () => void
  readonly endTextEditing: () => void
  readonly handleTextEditingKey: (event: KeyboardEvent) => boolean
  readonly activateLaserKey: () => void
  readonly releaseLaserKey: (allowTap: boolean) => void
  readonly hasPointDraft: () => boolean
  readonly clearDrafts: () => void
  readonly undoDraftPoint: () => void
  readonly finishCorridor: () => void
  readonly finishPolygon: () => void
  readonly finishPath: () => void
  readonly finishRegion: () => void
  readonly fecharTracadoPontoAPonto: (tool: DrawingTool) => void
  readonly fitToContent: (origin: CameraOrigin) => void
  readonly resetZoom: () => void
  readonly hitTestMap: (map: MapData) => MapData
}

export interface TecladoDoCanvas {
  onKeyDown: (event: KeyboardEvent) => void
  /** Fase de CAPTURA: tira o último ponto do rascunho antes do Ctrl+Z global e do Backspace = apagar. */
  onDraftKeyDown: (event: KeyboardEvent) => void
  onKeyUp: (event: KeyboardEvent) => void
  /** Roda a ação de um atalho já resolvido (o toque curto do L chega por aqui). */
  runShortcut: (action: Acao) => void
}

/** O mapa de antes do arrasto de corpo em curso, a que o Esc volta. `null` = o gesto não é um deles. */
function mapaDeAntesDoArrasto(gesto: EstadoDoGesto): MapData | null {
  switch (gesto.mode) {
    case 'dragging-token':
      return gesto.tokenDragSnapshot
    case 'dragging-pin':
      return gesto.pinDragSnapshot
    case 'dragging-area-selection':
      return gesto.areaSelectionDragBefore
    case 'dragging-curve-body':
      return gesto.curveDragSnapshot
    case 'dragging-wall-body':
    case 'dragging-region-body':
    case 'dragging-stair-body':
    case 'dragging-line-body':
    case 'dragging-floor-body':
      return gesto.bodyDragSnapshot
    case 'dragging-light-radius':
    case 'rotating-light':
      return gesto.lightRadiusDragSnapshot
    default:
      return null
  }
}

export function criarTecladoDoCanvas(ctx: ContextoDoTeclado): TecladoDoCanvas {
  const { dimensionLabelRenderer, roomRotateGesture, gestoDaAgua, escolhaNoCanvas } = ctx

  /** Giro da sala com Shift ou Ctrl trocado: o rótulo do ângulo acompanha na hora, sem o mouse andar. */
  const mostrarGiro = (giro: { label: string } | null) => {
    if (giro && ctx.laserPointer) dimensionLabelRenderer.show(ctx.angleIndicatorContainer, ctx.laserPointer, giro.label, ctx.computeViewport())
  }

  /** Esc no meio de um gesto de alça: o gesto volta como estava, o rótulo some e o modo volta a `idle`. */
  const cancelarGestoNoEsc = (event: KeyboardEvent, cancelar: () => void, esconderRotulo: boolean) => {
    event.preventDefault()
    cancelar()
    if (esconderRotulo) dimensionLabelRenderer.hide()
    ctx.gesto.mode = 'idle'
    ctx.updateCursor()
  }

  /** Ctrl ou Shift no meio do traço da água (09/12/2026): a reta do rio e o círculo redondo mudam sem esperar o mouse andar. */
  const refazerAguaPeloTeclado = (event: KeyboardEvent) => {
    if (ctx.gesto.mode !== 'painting-agua' || (event.key !== 'Control' && event.key !== 'Shift')) return
    gestoDaAgua.teclas({ shift: event.shiftKey, ctrl: event.ctrlKey })
  }

  /**
   * Esc e modificadores no meio de um gesto do ponteiro. Devolve `true`
   * quando consumiu a tecla — aí o `onKeyDown` para ali.
   */
  const teclaNoMeioDoGesto = (event: KeyboardEvent): boolean => {
    const mode = ctx.gesto.mode
    // A PARADA no caminho da ficha (22/12/2026, item 30) vem antes do Espaço da câmera e do Esc que cancela o arrasto.
    if (mode === 'dragging-token' && paradaPeloTeclado(ctx, event)) return true
    // No meio do giro da sala, Esc devolve a sala ao ângulo do começo — e
    // só isso: o botão ainda está apertado, então largar a seleção aqui
    // (o que o Esc faz fora do gesto) tiraria a sala da mão da pessoa.
    // Shift apertado agora já trava de 15 em 15°, sem esperar o mouse andar.
    // No meio do arrasto da alça da escada, Esc devolve a escada como
    // estava — e só isso, pelo mesmo motivo do giro da sala abaixo.
    if (mode === 'resizing-door' && event.key === 'Escape') {
      cancelarGestoNoEsc(event, () => ctx.doorEndGesture.cancel(), false)
      return true
    }
    if (mode === 'curving-fence' && event.key === 'Escape') {
      cancelarGestoNoEsc(event, () => ctx.cercaCurvaGesture.cancel(), true)
      return true
    }
    if (mode === 'curving-wall' && event.key === 'Escape') {
      cancelarGestoNoEsc(event, () => ctx.paredeCurvaGesture.cancel(), true)
      return true
    }
    // A parede na mão, à espera da barriga: Esc desiste dela, e só isso; Enter a deixa reta.
    if (mode === 'idle' && !ehCampoEditavel(event.target) && ((event.key === 'Escape' && ctx.tracoCurvo.cancelar()) || (event.key === 'Enter' && ctx.tracoCurvo.deixarReta()))) {
      event.preventDefault()
      return true
    }
    if (mode === 'resizing-stair' && event.key === 'Escape') {
      cancelarGestoNoEsc(event, () => ctx.stairHandleGesture.cancel(), true)
      return true
    }
    // Papel no chão seguro ou no chip: Esc o devolve como estava — e só isso, como no carimbo.
    if ((mode === 'dragging-papel' || mode === 'resizing-papel') && event.key === 'Escape') {
      cancelarGestoNoEsc(event, () => ctx.papelGesture.cancelar(), true)
      return true
    }
    // O trem na mão: Esc o devolve ao lugar na linha.
    if (mode === 'dragging-trem' && event.key === 'Escape') {
      cancelarGestoNoEsc(event, () => ctx.arrastoDoTrem.cancelar(), true)
      return true
    }
    if (mode === 'dragging-estacao' && event.key === 'Escape') {
      cancelarGestoNoEsc(event, () => ctx.arrastoDaEstacao.cancelar(), true)
      return true
    }
    // Selo do desafio seguro ou no chip: Esc o devolve como estava, igual ao papel.
    if ((mode === 'dragging-selo' || mode === 'resizing-selo' || mode === 'rotating-selo') && event.key === 'Escape') {
      cancelarGestoNoEsc(event, () => ctx.seloGesture.cancelar(), true)
      return true
    }
    // Chip de canto do carimbo: Esc devolve o tamanho do começo — e só isso, como na escada.
    if (mode === 'resizing-carimbo' && event.key === 'Escape') {
      cancelarGestoNoEsc(event, () => ctx.carimboAlcaGesture.cancel(), true)
      return true
    }
    // No meio de MOVER um objeto, Esc o devolve ao lugar de antes (a cópia do Alt some) e
    // nada vai para o histórico — e só isso, como no giro. Sem isto o Esc só largava a
    // seleção, o arrasto seguia e o soltar gravava o objeto fora do lugar (prova de 11/11/2026).
    const propDragSnapshot = ctx.gesto.propDragSnapshot
    if (mode === 'dragging-prop' && event.key === 'Escape' && propDragSnapshot !== null) {
      event.preventDefault()
      useMapStore.getState().cancelPropDragLive(propDragSnapshot)
      ctx.gesto.propDragSnapshot = null
      ctx.soltarGuiaECopiaDoArrasto()
      ctx.endGuides()
      ctx.gesto.mode = 'idle'
      ctx.updateCursor()
      return true
    }
    // O mesmo na sala, na parede, na escada, no desenho, na ficha, no pino e no conjunto (22/12/2026).
    const antesDoArrasto = event.key === 'Escape' ? mapaDeAntesDoArrasto(ctx.gesto) : null
    if (antesDoArrasto !== null) {
      event.preventDefault()
      useMapStore.getState().cancelDragLive(antesDoArrasto)
      ctx.soltarGuiaECopiaDoArrasto()
      // A conta de quadrados andados e a medida do arrasto somem junto (as guias, no `endGuides`).
      ctx.clearDrafts()
      ctx.endGuides()
      ctx.gesto.mode = 'idle'
      ctx.updateCursor()
      return true
    }
    if (mode === 'rotating-room') {
      if (event.key === 'Escape') {
        event.preventDefault()
        roomRotateGesture.cancel()
        dimensionLabelRenderer.hide()
        ctx.gesto.mode = 'idle'
        ctx.redrawEditHandles()
        ctx.updateCursor()
        return true
      }
      if (event.key === 'Shift') {
        mostrarGiro(roomRotateGesture.setShift(true))
        return true
      }
      // Ctrl (ou Cmd) apertado com o ponteiro parado: o grude do quarto de volta solta na hora.
      if (event.key === 'Control' || event.key === 'Meta') {
        mostrarGiro(roomRotateGesture.setLivre(true))
        return true
      }
    }
    return false
  }

  const onKeyDown = (event: KeyboardEvent) => {
    // Ctrl apertado no meio do arrasto da ficha: o atravessar liga já, sem esperar o mouse andar.
    ctx.refazerPassoDaFichaPeloTeclado(event)
    refazerAguaPeloTeclado(event)
    // BATALHA F3: Esc no meio do arrasto do Judge o devolve para onde estava, e só isso.
    if (event.key === 'Escape' && ctx.judgeGesture.arrastando()) {
      event.preventDefault()
      ctx.judgeGesture.cancel()
      return
    }
    if (teclaNoMeioDoGesto(event)) return

    // Rótulo recém-criado em edição: enquanto ele recebe o teclado, letra
    // é letra e não atalho de ferramenta. Vem ANTES de tudo — inclusive do
    // laser (L) e do Espaço=pan — porque esses também são teclas que
    // alguém pode querer escrever dentro do rótulo.
    //
    // Com o foco DENTRO de um campo do DOM quem manda é o campo: digitar
    // no painel lateral fecha a edição no mapa em vez de escrever duas
    // vezes no mesmo rótulo.
    if (ctx.gesto.textEditingId !== null) {
      if (ehCampoEditavel(event.target)) ctx.endTextEditing()
      else if (ctx.handleTextEditingKey(event)) return
    }

    // B2 — L com o ponteiro sobre o canvas: segurar liga o laser; o toque
    // curto vira o atalho da Linha só no keyup (releaseLaserKey). Fora do
    // canvas, L segue direto para `resolveShortcut` como antes.
    const laserKey = {
      key: event.key,
      ctrlKey: event.ctrlKey,
      metaKey: event.metaKey,
      shiftKey: event.shiftKey,
      altKey: event.altKey,
      targetTagName: event.target instanceof HTMLElement ? event.target.tagName : '',
    }
    if (isLaserKey(laserKey) && (ctx.laserPointer !== null || ctx.laserKeyTimer !== null || useLaserStore.getState().held)) {
      event.preventDefault()
      if (event.repeat || ctx.laserKeyTimer !== null || useLaserStore.getState().held) return
      ctx.laserKeyTap = laserKey
      ctx.laserKeyTimer = setTimeout(ctx.activateLaserKey, LASER_KEY_TAP_MS)
      return
    }

    // Item #8 (pan universal) — Espaço arma o pan; tratado à parte de
    // `resolveShortcut` porque não é uma "ação" de conteúdo do mapa, é um
    // MODIFICADOR contínuo (segurar/soltar), na mesma classe de Ctrl/Alt/
    // Shift que os outros gestos já leem direto de `event.*Key`. Mesmo
    // guard de campo editável que `resolveShortcut` aplica às letras —
    // sem isso, digitar espaço num campo de texto (nome de token, rótulo)
    // armaria pan por engano.
    if (event.key === ' ') {
      if (ehCampoEditavel(event.target)) return
      if (!ctx.gesto.spaceHeld) {
        ctx.gesto.spaceHeld = true
        if (ctx.gesto.mode === 'idle') ctx.updateCursor()
      }
      event.preventDefault()
      return
    }

    // Enter fecha o traçado ponto a ponto em construção — corredor de Chão,
    // Região/Sala livre ou Polígono do Desenho (mesma saída do duplo
    // clique). preventDefault: o foco pode estar no botão da barra, e o
    // Enter "clicaria" nele de novo.
    //
    // O Polígono entrou aqui em 18/09/2026: `hasPointDraft()` já contava os
    // TRÊS rascunhos, mas esta condição só olhava dois, então o Polígono era
    // a única ferramenta de clique-a-clique sem fim — e o rascunho que não
    // vira mapa morre no `clearDrafts()` da próxima troca de ferramenta.
    if (event.key === 'Enter' && ctx.hasPointDraft()) {
      if (!ehCampoEditavel(event.target)) {
        event.preventDefault()
        if (ctx.porForma.quantosCantos() > 0) ctx.fecharTracadoPontoAPonto(useMapStore.getState().activeTool)
        else if (ctx.gesto.corridorDraftPoints.length > 0) ctx.finishCorridor()
        // Água: com menos de 3 cantos o Enter avisa e deixa o traçado aberto, como o do Polígono.
        else if (gestoDaAgua.cantosDoTracado() > 0) gestoDaAgua.fecharPontoAPonto()
        else if (ctx.gestoDosTrilhos.pontosDoTracado() > 0) ctx.fecharTracadoPontoAPonto('trilhos')
        else if (ctx.gestoDoBairro.quinasDoTracado() > 0) ctx.fecharTracadoPontoAPonto('bairro')
        else if (ctx.gestoDaCaverna.pontosDoTracado() > 0) ctx.fecharTracadoPontoAPonto('caverna')
        else if (ctx.gestoDoRelevo.pontosDoTracado() > 0) ctx.fecharTracadoPontoAPonto('relevo')
        // Muro de fogo: pela saída única do traçado (com 1 canto só, avisa o que faltou e descarta).
        else if (ctx.gestoDoMuroDeFogo.pontosDoTracado() > 0) ctx.fecharTracadoPontoAPonto('mobilia')
        else if (ctx.gesto.polygonDraftPoints.length > 0) ctx.finishPolygon()
        else if (ctx.gesto.pathDraftPoints.length > 0) ctx.finishPath()
        else ctx.finishRegion()
        return
      }
    }

    // BATALHA F2 (S4): mirando, o teclado é da mira (setas trocam o alvo, Espaço marca):
    // nenhum atalho do editor roda por baixo — a seta não empurra a ficha selecionada.
    if (ctx.aoEscolherFichaRef.current !== undefined) return

    // PAREDE CURVA: com a ferramenta Parede na mão, Shift+1, 2 e 3 escolhem Reta, Curva ou À mão.
    const tracado = useMapStore.getState().activeTool === 'wall' && !ehCampoEditavel(event.target) ? tracadoDaTecla(event) : null
    if (tracado !== null) {
      event.preventDefault()
      ctx.tracoCurvo.cancelar()
      useTracadoDaParede.getState().setTracado(tracado)
      return
    }

    const action = resolveShortcut({
      key: event.key,
      ctrlKey: event.ctrlKey,
      metaKey: event.metaKey,
      shiftKey: event.shiftKey,
      altKey: event.altKey,
      ...alvoDoAtalho(event.target),
      canTogglePinType: pinoDoAtalho() !== null,
    })
    if (action === null) return
    // Seta que um controle próprio já atendeu (as abas da ficha, a paleta de carimbos: `preventDefault` sem parar a
    // propagação) é dele. Só a seta: as outras teclas seguem como sempre.
    if (action.kind === 'nudge' && event.defaultPrevented) return
    // Segunda auditoria da batalha (09/11/2026, achado 3): a seleção posta só para ACENDER uma ficha (o mouse
    // parado numa carta da faixa da ordem ou numa linha de lista) não é escolha do mestre: apagar e recortar não agem nela.
    if ((action.kind === 'deleteSelected' || action.kind === 'cut') && ehSoRealceNoMapa(useMapStore.getState().selection)) return
    // Sem isto o navegador também seleciona o texto da interface (laranja).
    if (action.kind === 'selectAll') event.preventDefault()
    // Ctrl+C/X/V: cola perto do ponteiro (ou no meio da vista, com ele
    // fora do mapa). No meio de um arrasto a tecla não faz nada — recortar
    // o item que está na mão deixaria o gesto segurando um id que sumiu.
    // Tratado pelo app, o copiar/colar do navegador não roda junto.
    if (action.kind === 'copy' || action.kind === 'cut' || action.kind === 'paste') {
      if (ctx.gesto.mode !== 'idle') return
      const vista = ctx.computeViewport()
      const alvo = { cursor: ctx.laserPointer, fallback: { x: (vista.left + vista.right) / 2, y: (vista.top + vista.bottom) / 2 } }
      if (runClipboardShortcut(action.kind, alvo)) event.preventDefault()
      return
    }
    // Ctrl+G / Ctrl+Shift+G são "achar próximo/anterior" do navegador.
    if (action.kind === 'group' || action.kind === 'ungroup') event.preventDefault()
    runShortcut(action)
  }

  /**
   * Esc fora de gesto. Convenção dos editores (Figma, Excalidraw): o primeiro Esc
   * cancela o gesto, a escolha ou o rascunho; o Esc sem nada disso
   * larga a ferramenta. Sem isto, com o Objeto na mão o próximo
   * clique continuava pondo móvel. Medido ANTES de limpar.
   */
  const cancelarNoEsc = () => {
    // A borracha do mato na mão: o Esc só a guarda, e a água ou a trilha da ficha aberta continua escolhida.
    if (ctx.gesto.mode === 'idle' && guardarABorracha()) return
    // As escolhas do Trocar abertas: o primeiro Esc só as fecha, e a mancha continua escolhida.
    if (ctx.gesto.mode === 'idle' && fecharAsEscolhas()) return
    const estadoNoEsc = useMapStore.getState()
    const nadaParaCancelar =
      estadoNoEsc.activeTool !== 'select' &&
      ctx.gesto.mode === 'idle' &&
      !ctx.hasPointDraft() &&
      estadoNoEsc.selection.length === 0 &&
      estadoNoEsc.selectedPinId === null &&
      estadoNoEsc.barrancoEscolhido === null &&
      useSoltaEscolhida.getState().natural === null &&
      useManchaEscolhida.getState().mancha === null &&
      (estadoNoEsc.activeTool !== 'trilhos' || useFerramentaDosTrilhos.getState().escolhido === null) &&
      (estadoNoEsc.activeTool !== 'bairro' || useFerramentaDoBairro.getState().escolhido === null) &&
      (estadoNoEsc.activeTool !== 'relevo' || useFerramentaDoRelevo.getState().escolhido === null)
    ctx.clearDrafts()
    // O risco do Barranco e a água escolhidos soltam.
    escolhaNoCanvas.soltarTerrenoNoEsc()
    // Onda 4, item 24 — Esc cancela um marquee aberto e limpa a
    // seleção, de QUALQUER tamanho (o porquê mora em `escolhaDoEditor.ts`).
    if (ctx.gesto.mode === 'area-marquee-drag') {
      ctx.soltarComecoDoMarquee()
      ctx.areaMarqueeGraphics.clear()
      ctx.marqueeHint.hide()
      ctx.gesto.mode = 'idle'
    }
    // O conjunto e o pino aberto soltam; a zona aberta fica.
    escolhaNoCanvas.soltarPainelNoEsc()
    if (!nadaParaCancelar) return
    // BAIRRO (P35): primeiro solta o modo, e a mão volta a andar no mapa; só depois a ferramenta.
    const { modo, setModo } = useFerramentaDoBairro.getState()
    if (estadoNoEsc.activeTool === 'bairro' && modo !== 'mover') setModo('mover')
    else estadoNoEsc.setActiveTool('select')
  }

  const runShortcut = (action: Acao) => {
    switch (action.kind) {
      case 'cancel':
        cancelarNoEsc()
        break
      // Apagar é o gesto mais barato de fazer e o mais caro de errar:
      // Ctrl+A seguido de Delete varria o mapa inteiro em silêncio, sem
      // dizer o que sumiu nem que dá para voltar (passeio cego de
      // 16/09/2026). O aviso NOMEIA o que foi apagado e mostra a saída —
      // mesma função do toast de desfazer da referência do nicho.
      case 'deleteSelected': {
        // A ordem (risco, abismo, água, pino, zona, conjunto) e os avisos moram em `escolhaDoEditor.ts`.
        escolhaNoCanvas.apagar()
        break
      }
      case 'selectTool':
        useMapStore.getState().setActiveTool(action.tool)
        break
      // `?` (achado 11 do passeio de 20/09/2026): alterna "!"/"?" do pino
      // SELECIONADO — o mapa de teclas só manda isto quando `pinoDoAtalho`
      // achou um, e é ele de novo que diz qual pino e para que tipo. O
      // `destino: null` é o mesmo do painel (`App.tsx`, `onKindChange`):
      // tipo que não é viagem não leva destino.
      case 'togglePinType': {
        const pino = pinoDoAtalho()
        if (pino !== null) useMapStore.getState().updatePin(pino.id, { kind: pino.proximo, destino: null })
        break
      }
      // `?` sem pino para alternar: a tela de atalhos, que mora no App.
      case 'showShortcuts':
        ctx.onShowShortcutsRef.current?.()
        break
      // Shift+P — o mesmo "Pausar NPCs" da barra de cima: congela (ou
      // retoma) toda rotina e patrulha andando. Sem ninguém andando, nada.
      case 'pauseNpcs':
        alternarPausaDosNpcs()
        break
      case 'nudge':
        nudgeSelected(action.dx, action.dy, action.fine)
        break
      case 'fitAll':
        // Barranco: com um risco escolhido na ferramenta, F vira o lado alto na hora; sem risco, F enquadra como sempre.
        if (useMapStore.getState().activeTool === 'barranco' && ctx.gestoDoBarranco.virarEscolhido()) break
        ctx.fitToContent('gesto')
        break
      case 'zoomReset':
        ctx.resetZoom()
        break
      // Onda 3, item 13 — Ctrl+D duplica a entidade selecionada
      // (duplicateSelected já clona+insere+seleciona a cópia, com
      // histórico — ver mapStore.ts).
      case 'duplicate':
        // RELEVO: a forma escolhida é escolha exclusiva, como no Delete.
        if (escolhaNoCanvas.copiar()) break
        // Token de NPC duplicado ganha ficha própria no mesmo passo do Ctrl+Z (`comFichaPropriaNasCopias`).
        comFichaPropriaNasCopias(() => useMapStore.getState().duplicateSelected())
        break
      // Ctrl+A: tudo das camadas visíveis e destravadas, pelas mesmas
      // regras da seleção por área (item travado e token oculto ficam de fora).
      case 'selectAll': {
        const { map, setSelection, pisoAtivo } = useMapStore.getState()
        // As salas cruas: `hitTestMap` tira a travada, e é por ela que o laço sabe que paredes e móveis ficam com a casa.
        const alcance = { ...ctx.hitTestMap(map), regions: mapaDoPiso(map, pisoAtivo).regions }
        // `pisoAtivo`: os riscos do Barranco do piso em edição (o mapa do piso não os recorta).
        setSelection(selectionFromAreaSelection(selectEntitiesInArea(alcance, SELECT_ALL_RECT, undefined, pisoAtivo)))
        break
      }
      // Agrupar objetos: o store guarda o grupo e avisa o que fez; o clique
      // que pega o grupo inteiro fica no pointerdown (`selectionOnClick`).
      case 'group':
        useMapStore.getState().groupSelected()
        break
      case 'ungroup':
        useMapStore.getState().ungroupSelected()
        break
      // save/open/undo/redo têm handler próprio em App.tsx, com o MESMO
      // mapeamento de tecla — tratar aqui de novo disparava a ação DUAS
      // vezes por tecla.
      case 'save':
      case 'open':
      case 'undo':
      case 'redo':
        break
      // Ctrl+C/X/V precisam do evento (preventDefault) e do ponteiro:
      // tratados em `onKeyDown`, antes de chegar aqui.
      case 'copy':
      case 'cut':
      case 'paste':
        break
    }
  }

  // Fase de CAPTURA: roda antes do Ctrl+Z global de App.tsx e do
  // Backspace=apagar seleção de `onKeyDown` (os dois na bolha do window).
  // Sem isto o Ctrl+Z com rascunho aberto desfazia a última Sala e o
  // rascunho continuava na tela.
  const onDraftKeyDown = (event: KeyboardEvent) => {
    if (!ctx.hasPointDraft()) return
    // Janela modal aberta por cima (a tela de atalhos abre com `?` no meio
    // de um traço, justo quando a pessoa quer saber como fechá-lo): a tecla
    // é da janela. Sem isto, Backspace lá dentro tirava um ponto do traço
    // atrás dela, sem ninguém ver. O Prelúdio ao lado do mapa, igual: o
    // Backspace é do roteiro.
    if (event.target instanceof Element && event.target.closest('[aria-modal="true"], [data-preludio-ao-lado]') !== null) return
    const action = resolveShortcut({
      key: event.key,
      ctrlKey: event.ctrlKey,
      metaKey: event.metaKey,
      shiftKey: event.shiftKey,
      altKey: event.altKey,
      ...alvoDoAtalho(event.target),
      hasPointDraft: true,
    })
    if (action?.kind !== 'undoDraftPoint') return
    event.preventDefault()
    event.stopImmediatePropagation()
    ctx.undoDraftPoint()
  }

  const onKeyUp = (event: KeyboardEvent) => {
    // Soltou o Ctrl no meio do arrasto da ficha: a parede volta a barrar dali em diante, sem puxar a ficha de volta.
    ctx.refazerPassoDaFichaPeloTeclado(event)
    refazerAguaPeloTeclado(event)
    if (event.key === 'l' || event.key === 'L') {
      ctx.releaseLaserKey(true)
      return
    }
    // Soltou o Shift no meio do giro: volta ao grau solto na hora.
    if (event.key === 'Shift' && ctx.gesto.mode === 'rotating-room') {
      mostrarGiro(roomRotateGesture.setShift(false))
      return
    }
    // Soltou o Ctrl (ou Cmd) no meio do giro: a sala volta a grudar no quarto de volta.
    if ((event.key === 'Control' || event.key === 'Meta') && ctx.gesto.mode === 'rotating-room') {
      mostrarGiro(roomRotateGesture.setLivre(false))
      return
    }
    if (event.key !== ' ') return
    ctx.gesto.spaceHeld = false
    if (ctx.gesto.mode === 'idle') ctx.updateCursor()
  }

  return { onKeyDown, onDraftKeyDown, onKeyUp, runShortcut }
}
