import { comOsDeCima } from '../../../regras/interior/oQueEstaEmCima'
import { useDocumentosDoMestreStore } from '../../../components/documentos/documentosDoMestreStore'
import { isFreeMoveModifier } from '../../../lib/alignmentGuides'
import { areaSelectionBounds, ctrlPressPicksToken, ctrlStartsMarquee } from '../../../lib/areaSelection'
import { avisarCamadaTravada } from '../../../lib/avisoCamadaTravada'
import { camadaTravada, gestoNoPino } from '../../../lib/camadas/trava'
import { carimboDestravado, carimboPorId } from '../../../lib/carimbos'
import { seloDoPonto } from '../../../lib/desafios'
import { donoTapado } from '../../../lib/donoTapado'
import { canInteract } from '../../../lib/itemTransform'
import { visibleRegions } from '../../../lib/layers'
import { nomesDosLugaresLigados, regioesSemPilula } from '../../../lib/nomesDosLugares'
import { tokenBoundingBox } from '../../../lib/objectTransform'
import { pinSizeFloor, pinSizeScale, pinTapTolerance } from '../../../lib/pins'
import { camadaTravadaNoPiso, trilhoNoClique } from '../../../lib/pisoEmEdicao'
import { findConcealZoneForSelect, findSelectableAt } from '../../../lib/selectionHitTest'
import { EMPTY_SELECTION, selectionHas, selectionOfItem, selectionToAreaSelection, type SelectionItem, type SelectionSet } from '../../../lib/selectionModel'
import { isStairPin } from '../../../lib/stairTravel'
import { useDesafiosStore } from '../../../stores/desafiosStore'
import { useFerramentaDosTrilhos } from '../../../stores/ferramentaDosTrilhos'
import { useLivroDoMestreStore } from '../../../stores/livroDoMestreStore'
import { useMapStore } from '../../../stores/mapStore'
import type { MapData, Pin } from '../../../types/map'
import type { DrawingTool } from '../../../types/tools'
import { findRoomLabelAt } from '../../drawRoomNames'
import { tremNoPonto } from '../../ferrovia/trensNoMapa'
import type { Point } from '../../world'
import { pegarAlcaDaSelecaoUnica } from './alcasDaSelecao'
import { segurarNoArrasto } from './arrastoDaFicha'
import type { ContextoDoPonteiro } from './contexto'
import { PIN_TAP_TOLERANCE_PX, SELECTED_TOKEN_GRAB_SLOP } from './folgas'
import { aGenteVaiComAMao, anotarOAperto, chaoNoClique, levarOEscolhido, pegarAlcaDoTerreno, soltarOQueNaoEstaNoDedo } from './ordemDoClique'
import type { FederatedPointerEvent } from 'pixi.js'

/**
 * A CONTINUAÇÃO DO POINTERDOWN (`PixiCanvas.tsx`, Fase 3 da arrumação): o aperto
 * que nenhuma ferramenta de desenho pegou cai aqui. Alça do item escolhido,
 * nome da Sala arrastado, arrasto da seleção inteira e do corpo, camada
 * travada, laço e a escolha pelo clique. É o fim do pointerdown de
 * `apertar.ts`, movido sem mudar o comportamento: os locais que o começo já
 * leu chegam em `ApertoNaSelecao`, e o resto do closure, pelo
 * `ContextoDoPonteiro`. Teste: os `PixiCanvas.*.test.tsx` que escolhem e
 * arrastam (alças, camada travada, guias, movimento, objetos).
 */

/** O que o começo do pointerdown já leu e a continuação usa. */
export interface ApertoNaSelecao {
  readonly worldPoint: Point
  readonly map: MapData
  readonly activeTool: DrawingTool
  readonly selection: SelectionSet
  readonly setSelection: (selection: SelectionSet) => void
  readonly single: SelectionItem | null
}

export function apertarNaSelecao(ctx: ContextoDoPonteiro, event: FederatedPointerEvent, aperto: ApertoNaSelecao): void {
  const { worldPoint, map, activeTool, selection, setSelection, single } = aperto
  anotarOAperto(ctx, worldPoint, activeTool === 'select' && event.button === 0 && !event.shiftKey && !event.altKey && !isFreeMoveModifier(event))
  // Aperto numa alça do item escolhido sozinho (canto, raio, ponto, ponta, chip, bolinha de girar, alças da Sala):
  // o gesto da alça, antes do arrasto do corpo. Mora em `canvas/ponteiro/alcasDaSelecao.ts`.
  if (pegarAlcaDaSelecaoUnica(ctx.alcasDaSelecao, { activeTool, single, button: event.button, worldPoint, map })) return

  // A alça do que está escolhido na caverna ou no relevo, e o pincel de aumentar e tirar um pedaço dele.
  const daAlca = activeTool === 'select' && event.button === 0 ? pegarAlcaDoTerreno(ctx, worldPoint, event.altKey) : null
  if (daAlca !== null) {
    ctx.gesto.mode = daAlca
    ctx.gesto.lastPoint = { x: event.global.x, y: event.global.y }
    ctx.updateCursor()
    return
  }

  // O vagão do trem: segura. Solto sem andar abre a barra dele; arrastado, corre pela linha (`arrastoDoTrem.ts`). A ficha em cima ganha
  // o clique (`tremNoPonto`).
  const trem = activeTool === 'select' && event.button === 0 && !event.shiftKey && !event.ctrlKey ? tremNoPonto(map, worldPoint) : null
  if (trem !== null && ctx.arrastoDoTrem.apertar(trem, worldPoint, { x: event.global.x, y: event.global.y })) {
    ctx.gesto.mode = 'dragging-trem'
    ctx.gesto.lastPoint = { x: event.global.x, y: event.global.y }
    ctx.updateCursor()
    return
  }

  // A placa ou a plataforma da estação: abre a ficha dela e, arrastada, corre pela linha. Antes do corpo da linha já escolhida, que levaria
  // tudo junto; dentro de um conjunto com a linha, o arrasto é do conjunto.
  const naLinha = activeTool === 'select' && event.button === 0 && !event.shiftKey && !event.altKey && !isFreeMoveModifier(event) ? trilhoNoClique(map, useMapStore.getState().pisoAtivo, worldPoint, ctx.pinosNoToque(map)) : null
  const noConjunto = naLinha !== null && selection.length > 1 && selectionHas(selection, { kind: naLinha.kind, id: naLinha.id })
  if (naLinha?.estacao !== undefined && naLinha.travada === null && !noConjunto && ctx.arrastoDaEstacao.apertar(naLinha.estacao, worldPoint, { x: event.global.x, y: event.global.y })) {
    ctx.gesto.mode = 'dragging-estacao'
    ctx.gesto.lastPoint = { x: event.global.x, y: event.global.y }
    ctx.updateCursor()
    return
  }
  // O clique na própria linha é dela: a ficha de uma estação aberta antes fecha.
  if (naLinha !== null) useFerramentaDosTrilhos.getState().abrirEstacao(null)

  /** O pino ou o selo sob o clique tapa o meio do dono, e o dono ainda não está escolhido: este clique é do dono. */
  const cedeAoDono = (preso: Pin): boolean => {
    if (event.button !== 0 || event.shiftKey) return false
    const escala = ctx.camera.scale
    const dono = donoTapado(map, preso, pinTapTolerance(PIN_TAP_TOLERANCE_PX, escala), pinSizeScale(escala), pinSizeFloor(escala))
    if (dono === null || (single?.kind === dono.kind && single.id === dono.id)) return false
    const embaixo = findSelectableAt(ctx.clickSelectMap(map), worldPoint, ctx.pinosNoToque(map))
    return embaixo?.kind === dono.kind && embaixo.id === dono.id
  }

  // A4 — arrastar o nome da Sala move só o rótulo, e só quando a Sala
  // JÁ ESTÁ SELECIONADA. Vem antes do hit-test de corpo: o nome fica
  // dentro da sala, e sem esta exceção o gesto arrastaria a sala.
  //
  // A condição "já selecionada" é nova (passeio de 17/09/2026). O nome
  // nasce no MEIO da sala, então quem pega o cômodo pelo meio para
  // levá-lo a outro canto — o gesto que a dica da ferramenta promete,
  // "Arraste o corpo do item para mover" — caía aqui: a sala ficava
  // parada e só marcada de amarelo, enquanto o nome escapulia dela e
  // ia parar por cima do cômodo vizinho. Só um SEGUNDO arrasto movia,
  // e movia porque o nome já tinha saído de baixo do cursor. Agora o
  // primeiro arrasto seleciona E move a sala no mesmo gesto (cai no
  // `dragging-region-body` lá embaixo), e o ajuste fino do rótulo
  // continua sendo o segundo gesto, com a sala destacada.
  //
  // Com grupo (2+) o arrasto do grupo continua valendo, e Shift
  // continua sendo "somar à seleção".
  if (activeTool === 'select' && !event.shiftKey && single?.kind === 'region') {
    // Nome em pílula não tem plaquinha a arrastar: o arrasto ali move a sala.
    const labelRegion = findRoomLabelAt(
      regioesSemPilula(visibleRegions(ctx.doPisoEmEdicao(map).regions, map.hiddenLayers), nomesDosLugaresLigados(map)),
      worldPoint,
      map.grid,
      ctx.camera.scale,
    )
    if (labelRegion?.room && labelRegion.id === single.id) {
      setSelection(selectionOfItem({ kind: 'region', id: labelRegion.id }))
      if (canInteract(labelRegion)) {
        ctx.gesto.mode = 'dragging-room-label'
        ctx.arrastoDoRotulo.comecar(labelRegion.id, map, worldPoint, labelRegion.room.labelOffset ?? { x: 0, y: 0 })
      } else {
        ctx.gesto.mode = 'idle'
      }
      ctx.gesto.lastPoint = { x: event.global.x, y: event.global.y }
      ctx.updateCursor()
      return
    }
  }

  // N3 "ferramenta de seleção de área": clicar DENTRO do bounding box
  // de um grupo já fechado por um marquee anterior arrasta o grupo
  // inteiro — tem prioridade sobre o hit-test de item único logo
  // abaixo, mesmo quando o clique cai exatamente sobre uma das
  // entidades do grupo (é assim que "arrastar o grupo" continua
  // funcionando clicando em qualquer parte dele, não só no vazio entre
  // os itens).
  // Onda 4, item 24 — clicar DENTRO do bounding box de um grupo (2+
  // itens JÁ selecionados, Shift+clique ou marquee mesclado) arrasta o
  // grupo inteiro. Tem prioridade sobre o hit-test de item único logo
  // abaixo, mesmo quando o clique cai exatamente sobre uma das
  // entidades do grupo (é assim que "arrastar o grupo" continua
  // funcionando clicando em qualquer parte dele, não só no vazio entre
  // os itens). Com 0 ou 1 item selecionado não há "grupo" — cai direto
  // no hit-test normal.
  if (activeTool === 'select' && selection.length > 1) {
    const bounds = areaSelectionBounds(map, selectionToAreaSelection(selection))
    if (
      bounds &&
      worldPoint.x >= bounds.minX &&
      worldPoint.x <= bounds.maxX &&
      worldPoint.y >= bounds.minY &&
      worldPoint.y <= bounds.maxY
    ) {
      ctx.gesto.mode = 'dragging-area-selection'
      ctx.gesto.areaSelectionDragBefore = map
      segurarNoArrasto(selection)
      ctx.gesto.bodyGuideDrag = ctx.startSelectionGuideDrag(worldPoint)
      ctx.gesto.lastPoint = { x: event.global.x, y: event.global.y }
      return
    }
  }

  // CIDADE (P45): o telhado cobre o chão e a sala. O clique nele pega a casa, e o arrasto é o laço: nunca leva a grama debaixo.
  const noTelhado = activeTool === 'select' && event.button === 0 && ctx.gestoDoBairro.telhadoNaSeta(worldPoint)
  if (activeTool === 'select' && event.button === 0 && !event.shiftKey && !noTelhado) ctx.gestoDoBairro.soltarEscolhido()
  if (activeTool === 'select' && event.button === 0 && !event.shiftKey) soltarOQueNaoEstaNoDedo(ctx, worldPoint)

  // A peça que a cidade pinta na praça: o clique a escolhe, e o arrasto a leva. O calçamento debaixo dela fica.
  if (activeTool === 'select' && event.button === 0 && !event.shiftKey && !noTelhado && !isFreeMoveModifier(event) && ctx.gestoDoBairro.pegarNaSeta(worldPoint)) {
    const estado = useMapStore.getState()
    if (selection.length > 0) estado.setSelection(EMPTY_SELECTION)
    if (estado.selectedPinId !== null) estado.setSelectedPin(null)
    if (estado.selectedConcealZoneId !== null) estado.setSelectedConcealZone(null)
    ctx.gesto.mode = 'painting-bairro'
    ctx.gesto.lastPoint = { x: event.global.x, y: event.global.y }
    return
  }

  // Ctrl (Cmd) segurado: o laço de seleção abre mesmo em cima de sala,
  // caminho, pino ou zona — o mapa cheio quase não deixa vazio para
  // começar o retângulo. Em cima do que já está selecionado o gesto segue
  // sendo mover livre das guias (`ctrlStartsMarquee`). Depois das alças
  // e do arrasto de grupo de propósito: esses só pegam o que já está
  // selecionado. Em cima de FICHA não selecionada o laço abre, mas o
  // arrasto é dela (`ctrlPressPicksToken`, pedido do mestre de 10/11/2026).
  if (activeTool === 'select' && isFreeMoveModifier(event)) {
    const trilho = trilhoNoClique(map, useMapStore.getState().pisoAtivo, worldPoint, ctx.pinosNoToque(map))
    const ctrlHit: SelectionItem | null =
      trilho !== null ? { kind: trilho.kind, id: trilho.id } : (findSelectableAt(ctx.clickSelectMap(map), worldPoint, ctx.pinosNoToque(map)) ?? ctx.floorHitAt(map, worldPoint))
    const pressedOnSelected = ctrlHit ? selectionHas(selection, { kind: ctrlHit.kind, id: ctrlHit.id }) : false
    if (ctrlStartsMarquee(event, pressedOnSelected)) {
      const travada = camadaTravadaNoPiso(map, useMapStore.getState().pisoAtivo, worldPoint, ctx.pinosNoToque(map)) !== null
      ctx.gesto.areaMarqueeClickItem = ctrlHit && !travada && !noTelhado ? { kind: ctrlHit.kind, id: ctrlHit.id } : null
      ctx.gesto.casaNoClique = noTelhado && !event.shiftKey && camadaTravada(map, 'telhados') === null
      const fichaSobCtrl = ctrlHit?.kind === 'token' && !travada ? map.tokens.find((t) => t.id === ctrlHit.id) : undefined
      ctx.gesto.ctrlTokenPress =
        fichaSobCtrl !== undefined && ctrlPressPicksToken(event, canInteract(fichaSobCtrl))
          ? { tokenId: fichaSobCtrl.id, pressScreen: { x: event.global.x, y: event.global.y }, pegouEm: worldPoint }
          : null
      ctx.gesto.mode = 'area-marquee-drag'
      ctx.gesto.areaMarqueeStart = worldPoint
      ctx.gesto.lastPoint = { x: event.global.x, y: event.global.y }
      ctx.updateCursor()
      return
    }
  }

  // Pino antes do hit-test geral: ele é desenhado POR CIMA de tudo, e o
  // que está por cima é o que o dedo acerta. Fica fora de `selection`
  // (igual à zona oculta), então abre o painel — e, destravado, o gesto
  // segue como arrasto do próprio pino em vez de encerrar aqui.
  if (activeTool === 'select') {
    // PAPEL NO CHÃO (20/11/2026): o chip de canto do papel escolhido muda o
    // tamanho. Antes do selo e do pino: o chip é desenhado por cima de tudo,
    // na camada das alças, e só existe no papel que o mestre escolheu.
    const papelEscolhido = useDocumentosDoMestreStore.getState().papelSelecionado
    const cantoDoPapel = papelEscolhido !== null && event.button === 0 ? ctx.papelGesture.comecarAlca(papelEscolhido, worldPoint, map.grid, ctx.camera.scale) : null
    if (cantoDoPapel !== null) {
      ctx.gesto.mode = 'resizing-papel'
      ctx.gesto.hoverCorner = cantoDoPapel
      ctx.gesto.lastPoint = { x: event.global.x, y: event.global.y }
      ctx.updateCursor()
      return
    }
    // SELO DO DESAFIO (21/11/2026, "não consigo mudar de lugar... aumentar e
    // diminuir de tamanho"): o chip de canto do selo aberto na página Jogos
    // muda o tamanho. Antes do corpo: o chip é desenhado na camada das alças.
    const seloEscolhido = event.button === 0 ? ctx.seloEscolhidoNoPiso(map) : undefined
    // A alça de girar do selo escolhido, antes do chip (fica acima da caixa, sem disputa).
    if (seloEscolhido !== undefined && ctx.seloGesture.comecarGiro(seloEscolhido.id, worldPoint, pinSizeScale(ctx.camera.scale), pinSizeFloor(ctx.camera.scale), ctx.camera.scale)) {
      ctx.gesto.mode = 'rotating-selo'
      ctx.gesto.lastPoint = { x: event.global.x, y: event.global.y }
      ctx.updateCursor()
      ctx.redrawEditHandles()
      return
    }
    const cantoDoSelo =
      seloEscolhido === undefined ? null : ctx.seloGesture.comecarAlca(seloEscolhido.id, worldPoint, pinSizeScale(ctx.camera.scale), pinSizeFloor(ctx.camera.scale), ctx.camera.scale)
    if (cantoDoSelo !== null) {
      ctx.gesto.mode = 'resizing-selo'
      ctx.gesto.hoverCorner = cantoDoSelo
      ctx.gesto.lastPoint = { x: event.global.x, y: event.global.y }
      ctx.updateCursor()
      return
    }
    // DESAFIOS: o selo também é desenhado por cima de tudo. Como o papel no
    // chão: o botão esquerdo SEGURA o selo posto num ponto; soltar sem andar
    // é o toque, que abre a ficha na página Jogos, e andar além da folga é
    // arrasto, que leva o selo e não abre nada (`seloNoMapaGesture.ts`). O
    // selo num objeto anda com o objeto: o clique abre a ficha na hora.
    const selo = ctx.seloAt(map, worldPoint)
    // O DONO VEM PRIMEIRO (`lib/donoTapado.ts`): o que tapa o meio do objeto pequeno cede o primeiro clique a ele. Na
    // página Jogos o mestre está mexendo nos jogos, e o selo segue na frente.
    if (selo !== null && !(useLivroDoMestreStore.getState().pagina !== 'jogos' && cedeAoDono(selo))) {
      // O selo é exclusivo, como o papel escolhido: o conjunto, o pino e o papel soltam.
      const escolha = useMapStore.getState()
      if (escolha.selection.length > 0) escolha.setSelection(EMPTY_SELECTION)
      if (escolha.selectedPinId !== null) escolha.setSelectedPin(null)
      useDocumentosDoMestreStore.getState().selecionarPapel(null)
      ctx.gesto.lastPoint = { x: event.global.x, y: event.global.y }
      if (event.button === 0 && ctx.seloGesture.apertar(selo.id, worldPoint, { x: event.global.x, y: event.global.y })) {
        ctx.gesto.mode = 'dragging-selo'
        ctx.updateCursor()
        return
      }
      // O selo do ponto 2 ou 3 da cooperação abre a ficha do desafio dele.
      useDesafiosStore.getState().abrir(seloDoPonto(selo.id).desafioId)
      useLivroDoMestreStore.getState().abrirPagina('jogos')
      ctx.updateCursor()
      return
    }
    if (event.button === 0 && ctx.tocarNosPinos(worldPoint)) {
      ctx.gesto.mode = 'idle'
      ctx.gesto.descerNoClique = null
      ctx.updateCursor()
      return
    }
    const pin = ctx.pinAt(map, worldPoint)
    // FASE 4: Shift+clique no pino o soma (ou tira) da seleção comum, como
    // qualquer item: pino, água e carimbo num conjunto só. O pino da
    // escada anda com a escada e fica de fora; a camada travada barra.
    if (pin && event.shiftKey && event.button === 0) {
      const gesto = gestoNoPino(map, pin)
      if (gesto.tipo === 'barrado') avisarCamadaTravada(gesto.camada)
      else if (!isStairPin(pin)) useMapStore.getState().alternarNaSelecao({ kind: 'pin', id: pin.id })
      ctx.gesto.mode = 'idle'
      ctx.gesto.lastPoint = { x: event.global.x, y: event.global.y }
      ctx.updateCursor()
      return
    }
    if (pin && !cedeAoDono(pin)) {
      const abriu = ctx.abrirETalvezArrastarPino(map, pin, worldPoint)
      if (!abriu) ctx.gesto.descerNoClique = null
      // Pino de viagem: soltar sem arrastar atravessa a passagem (no
      // pointerup); arrastar continua movendo o pino, como qualquer pino.
      ctx.gesto.travelPress = abriu && pin.kind === 'viagem' && event.button === 0 ? { pinId: pin.id, x: event.global.x, y: event.global.y, moved: false } : null
      ctx.gesto.lastPoint = { x: event.global.x, y: event.global.y }
      ctx.updateCursor()
      return
    }
    // DOCUMENTOS: o papel no chão. Depois do pino: o papel é desenhado por baixo dele.
    // Pedido de 20/11/2026 ("não consigo mover o documento"): o botão esquerdo
    // ESCOLHE o papel (contorno e chips de canto; o Delete o tira do mapa) e o
    // segura. Soltar sem andar é o toque, que abre a ficha do documento na
    // página Documentos, como o selo abre a do desafio em Jogos; andar além
    // da folga é arrasto, que leva o papel e não abre nada (`papelNoMapaGesture.ts`).
    const papel = ctx.papelAt(map, worldPoint)
    if (papel !== undefined && event.button === 0 && ctx.papelGesture.apertar(papel.id, worldPoint, { x: event.global.x, y: event.global.y })) {
      // O papel escolhido é exclusivo, como o pino aberto: o conjunto e o pino soltam.
      const escolha = useMapStore.getState()
      if (escolha.selection.length > 0) escolha.setSelection(EMPTY_SELECTION)
      if (escolha.selectedPinId !== null) escolha.setSelectedPin(null)
      useDocumentosDoMestreStore.getState().selecionarPapel(papel.id)
      ctx.gesto.mode = 'dragging-papel'
      ctx.gesto.lastPoint = { x: event.global.x, y: event.global.y }
      ctx.updateCursor()
      return
    }
    // Clique fora do papel escolhido o solta (o conjunto solta pelo caminho de sempre, abaixo).
    useDocumentosDoMestreStore.getState().selecionarPapel(null)
    if (papel !== undefined) {
      useDocumentosDoMestreStore.getState().abrir(papel.docId)
      useLivroDoMestreStore.getState().abrirPagina('documentos')
      ctx.gesto.lastPoint = { x: event.global.x, y: event.global.y }
      ctx.updateCursor()
      return
    }
  }

  // Zona oculta na frente da sala e do chão: o clique no "tapete" abre a
  // ZONA no painel ("Zona oculta"), sem trocar para a ferramenta Zona.
  // Ficha, objeto, parede e escada dentro dela seguem ganhando o clique
  // (`findConcealZoneForSelect`). Antes da camada travada: a zona não
  // mora em camada, então uma sala travada embaixo não a esconde.
  // Shift segue construindo o conjunto — a zona fica fora de `selection`.
  if (activeTool === 'select' && event.button === 0 && !event.shiftKey) {
    const zona = findConcealZoneForSelect(ctx.doPisoEmEdicao(map), worldPoint, ctx.pinosNoToque(map))
    if (zona !== null) {
      useMapStore.getState().setSelectedConcealZone(zona.id)
      ctx.gesto.mode = 'idle'
      ctx.gesto.lastPoint = { x: event.global.x, y: event.global.y }
      ctx.updateCursor()
      return
    }
  }

  // NOMES DOS LUGARES: a pílula fica por cima do chão (só ficha, zona e pino
  // por cima dela), então o clique nela é no LUGAR que ela nomeia: seleciona
  // a sala e abre o painel. Arrastar não move nada — a pílula não é alça, e
  // um continente arrastado pelo nome seria um susto. Shift segue somando.
  if (activeTool === 'select' && event.button === 0 && !event.shiftKey) {
    const naPilula = ctx.nomesDosLugares.lugarEm(event.global.x, event.global.y)
    const fichaPorCima = naPilula !== null && findSelectableAt(ctx.clickSelectMap(map), worldPoint, ctx.pinosNoToque(map))?.kind === 'token'
    if (naPilula !== null && !fichaPorCima) {
      if (map.lockedLayers.includes('salas')) avisarCamadaTravada('salas')
      else setSelection(selectionOfItem({ kind: 'region', id: naPilula }))
      ctx.gesto.mode = 'idle'
      ctx.gesto.lastPoint = { x: event.global.x, y: event.global.y }
      ctx.updateCursor()
      return
    }
  }

  if (noTelhado) {
    if (camadaTravada(map, 'telhados') !== null) {
      ctx.gesto.mode = 'idle'
      avisarCamadaTravada('telhados')
    } else {
      ctx.gesto.mode = 'area-marquee-drag'
      ctx.gesto.areaMarqueeStart = worldPoint
      ctx.gesto.areaMarqueeClickItem = null
      ctx.gesto.casaNoClique = !event.shiftKey
      ctx.gesto.ctrlTokenPress = null
    }
    ctx.gesto.lastPoint = { x: event.global.x, y: event.global.y }
    ctx.updateCursor()
    return
  }

  // Camada travada barra o GESTO, não só a seleção.
  //
  // `clickSelectMap`/`hitTestMap` tiram do mapa os itens de camada
  // travada ANTES do hit-test — e com o item fora do array a cadeia de
  // prioridade seguia em frente e acertava o que estava EMBAIXO dele.
  // Quem travava a camada Tokens justamente para não esbarrar num token
  // arrastava a SALA inteira por baixo dele: luz, escada e rótulo iam
  // junto, sem aviso nenhum (jornada e2e/task-jornada-camada-travada).
  // `findLockedLayerAt` pergunta, no mapa CRU do piso em edição, quem
  // está por cima neste ponto (item de outro piso não se vê e não barra); se a camada desse item estiver travada, o gesto para aqui:
  // `mode` fica 'idle' (nenhum branch de pointermove reage), a seleção
  // de antes continua de pé e o aviso diz POR QUE nada aconteceu.
  //
  // Só no caminho do hit-test genérico de propósito: alça de resize,
  // vértice de sala e arrasto de grupo, acima, trabalham sobre itens JÁ
  // selecionados — e travar uma camada remove os itens dela da seleção
  // (mapStore.toggleLayerLock), então nenhum deles alcança item travado.
  const lockedLayer = camadaTravadaNoPiso(map, useMapStore.getState().pisoAtivo, worldPoint, ctx.pinosNoToque(map))
  if (lockedLayer !== null) {
    ctx.gesto.mode = 'idle'
    // O que está embaixo do travado também não se pega clicando de novo.
    ctx.gesto.descerNoClique = null
    avisarCamadaTravada(lockedLayer)
    ctx.gesto.lastPoint = { x: event.global.x, y: event.global.y }
    ctx.updateCursor()
    return
  }

  // TRILHO, PLATAFORMA E POÇA: por cima da sala e do chão na tela, e no clique também. Ele cai no ramo do vazio, lá embaixo, como a água: o clique o
  // escolhe, e já escolhido ele anda no arrasto.
  const noTrilho = trilhoNoClique(map, useMapStore.getState().pisoAtivo, worldPoint, ctx.pinosNoToque(map)) !== null
  const hit = noTrilho ? null : (findSelectableAt(ctx.clickSelectMap(map), worldPoint, ctx.pinosNoToque(map)) ?? chaoNoClique(ctx, map, worldPoint))
  // O QUE JÁ ESTÁ ESCOLHIDO no terreno vai com a mão: a planta, a mancha, a montanha, o salão. O que ainda não está espera o clique parado
  // (`soltar.ts`): o arrasto em cima dele é o laço.
  const comAMao = activeTool === 'select' && event.button === 0 && !event.shiftKey && !event.altKey && !noTrilho && !noTelhado ? levarOEscolhido(ctx, worldPoint, hit) : null
  if (comAMao !== null) {
    ctx.gesto.mode = comAMao
    ctx.gesto.lastPoint = { x: event.global.x, y: event.global.y }
    ctx.updateCursor()
    return
  }
  // A GENTE DA RUA já escolhida, do mesmo jeito: ela é do tamanho da rua.
  if (activeTool === 'select' && event.button === 0 && !event.shiftKey && !event.altKey && !noTrilho && !noTelhado && aGenteVaiComAMao(worldPoint, hit)) {
    ctx.gesto.mode = 'dragging-area-selection'
    ctx.gesto.areaSelectionDragBefore = map
    segurarNoArrasto([])
    ctx.gesto.bodyGuideDrag = ctx.startSelectionGuideDrag(worldPoint)
    ctx.gesto.lastPoint = { x: event.global.x, y: event.global.y }
    ctx.updateCursor()
    return
  }
  // A PLANTA E A PEDRA do relevo e da caverna: por cima do chão e da sala, e embaixo de tudo o que o mestre pôs.
  const soNoChao = hit === null || hit.kind === 'region' || hit.kind === 'floor'
  if (activeTool === 'select' && soNoChao && !noTrilho && event.button === 0 && !event.shiftKey && !event.altKey && ctx.gestoDasSoltas.pegar(worldPoint, true)) {
    ctx.gesto.mode = 'painting-solta'
    ctx.gesto.lastPoint = { x: event.global.x, y: event.global.y }
    return
  }
  if (hit && event.shiftKey) {
    // Onda 4, item 24 — Shift+clique soma/tira ESTE item da seleção,
    // sem iniciar nenhum arrasto neste gesto (o gesto de Shift+clique é
    // "construir o conjunto"; mover o conjunto é um clique separado,
    // dentro do bounding box acima, ou Shift+arrastar pra somar uma
    // área inteira — ver 'area-marquee-drag' mais abaixo). `mode` fica
    // 'idle': nenhum branch de pointermove reage a um clique parado.
    // Fase 4: o pino e a zona abertos no painel entram no conjunto (`alternarNaSelecao`).
    useMapStore.getState().alternarNaSelecao({ kind: hit.kind, id: hit.id })
    ctx.gesto.mode = 'idle'
    ctx.gesto.lastPoint = { x: event.global.x, y: event.global.y }
    ctx.updateCursor()
    return
  }
  // Agrupar objetos (Ctrl+G): um clique num membro pega o grupo inteiro,
  // e o mesmo gesto já arrasta todos juntos — o arrasto da seleção de
  // vários logo acima, só que sem precisar laçar de novo. Alt+arrastar
  // segue duplicando só o item (Onda 3, item 13).
  if (hit && !event.altKey) {
    const grupo = ctx.selectionOnClick(map, { kind: hit.kind, id: hit.id })
    if (grupo.length > 1) {
      setSelection(grupo)
      ctx.gesto.mode = 'dragging-area-selection'
      ctx.gesto.areaSelectionDragBefore = map
      segurarNoArrasto(grupo)
      ctx.gesto.bodyGuideDrag = ctx.startSelectionGuideDrag(worldPoint)
      ctx.gesto.lastPoint = { x: event.global.x, y: event.global.y }
      ctx.updateCursor()
      return
    }
  }
  if (hit) {
    // Seleciona SEMPRE, mesmo travado — é como o usuário alcança o
    // toggle "Travado" em ItemTransformControls pra destravar. Só o
    // MODO de arrasto abaixo é condicionado a `canInteract` (F3,
    // contrato do agente C4): item travado permanece com `mode`
    // parado em 'idle' (valor já vigente entre gestos), então nenhum
    // branch de pointermove reage e o item não se move. Clique SEM
    // Shift SUBSTITUI o conjunto por este item só (mesmo comportamento
    // de sempre) — o caso Shift já retornou acima.
    setSelection(selectionOfItem({ kind: hit.kind, id: hit.id }))
    if (hit.kind === 'token') {
      const token = map.tokens.find((t) => t.id === hit.id)
      if (token && canInteract(token)) {
        ctx.gesto.mode = 'dragging-token'
        // Onda 1, item 3 (Frente F) — snapshot de ANTES do gesto (e de
        // qualquer clonagem por Alt logo abaixo), pra fechar o arrasto
        // inteiro (40 pointermove) num Ctrl+Z só no pointerup/
        // pointerupoutside (moveTokenLive não empurra histórico).
        ctx.gesto.tokenDragSnapshot = map
        // Origem do contador de quadrados: onde a PEÇA está agora. Vale
        // igual no Alt+arrastar — a cópia nasce exatamente aqui.
        ctx.gesto.tokenDragOrigin = { x: token.x, y: token.y }
        ctx.gesto.tokenDragParadas = []
        ctx.gesto.tokenDragPegada = ctx.pinosDaCena(map).has(token.id) ? { x: token.x - worldPoint.x, y: token.y - worldPoint.y } : { x: 0, y: 0 }
        ctx.gesto.tokenDragLastShown = null
        ctx.gesto.tokenDragLifted = false
        // Onda 3, item 13 (Alt+arrastar duplica) — o Alt arma a cópia, e
        // o gesto arrasta a CÓPIA assim que passa da folga de clique; o
        // original fica onde estava (`startPieceDrag`). Ver
        // `cloneForAltDrag` para a nota sobre Alt="inverter snap".
        ctx.startPieceDrag(event, hit.id, { kind: 'token', entity: token }, (id) => {
          ctx.gesto.draggingTokenId = id
          segurarNoArrasto([{ kind: 'token', id }])
          ctx.startTokenGuides(id)
        })
      }
    } else if (hit.kind === 'prop') {
      const prop = map.props.find((p) => p.id === hit.id)
      if (prop && canInteract(prop)) {
        ctx.gesto.mode = 'dragging-prop'
        ctx.gesto.propDragSnapshot = map
        ctx.startPieceDrag(event, hit.id, { kind: 'prop', entity: prop }, (id) => {
          // O que está em cima dele anda junto (22/12/2026, item 15). A cópia do Alt+arrastar (outro id) sai sozinha.
          const juntos = id === hit.id ? comOsDeCima(map, [id]).filter((outro) => outro !== id) : []
          ctx.gesto.bodyGuideDrag = ctx.startPropGuideDrag(id, worldPoint, juntos)
        })
      }
    } else if (hit.kind === 'wall') {
      // Travada (22/12/2026, item 26): é selecionada, para o cadeado se soltar, e não anda. A escada, abaixo, igual.
      const wall = map.walls.find((w) => w.id === hit.id)
      if (wall && canInteract(wall)) {
        ctx.gesto.mode = 'dragging-wall-body'
        ctx.gesto.bodyDragSnapshot = map
        ctx.startPieceDrag(event, hit.id, { kind: 'wall', entity: wall }, (id) => {
          ctx.gesto.draggingWallBodyId = id
          // Parede de sala leva a sala inteira (`moveWall` → `moveRegion`): o
          // arrasto é o da sala, com guias pela caixa dela. A cópia do
          // Alt+arrastar (outro id) nasce solta (`cloneWall`) e segue como parede solta.
          const salaDaParede = id === hit.id ? wall.regionId : undefined
          ctx.gesto.bodyGuideDrag = salaDaParede === undefined ? ctx.startWallGuideDrag(id, worldPoint) : ctx.startRoomGuideDrag(salaDaParede, worldPoint)
        })
      }
    } else if (hit.kind === 'region') {
      // `canInteract`: desde que `clickSelectMap` passou a deixar a
      // Região travada chegar no hit-test, é ESTE ponto que segura o
      // "não move" — mesmo padrão das alças de Token/Prop acima. Sem a
      // checagem aqui, travar só teria tirado o item do clique, que é
      // exatamente o defeito que estamos consertando.
      const region = map.regions.find((r) => r.id === hit.id)
      if (region && canInteract(region)) {
        ctx.gesto.mode = 'dragging-region-body'
        ctx.gesto.bodyDragSnapshot = map
        ctx.gesto.altDragRegionSource = null
        ctx.startPieceDrag(event, hit.id, { kind: 'region', entity: region }, (id) => {
          ctx.gesto.draggingRegionBodyId = id
          // A cópia (outro id) lembra de que sala veio: no pointerup ela não vira filha da original.
          if (id !== hit.id) ctx.gesto.altDragRegionSource = region.id
          ctx.gesto.bodyGuideDrag = ctx.startRoomGuideDrag(id, worldPoint)
        })
      }
    } else if (hit.kind === 'stair') {
      // B3 (bug3 "mover e redimensionar"): wiring que faltava — a ação
      // já existia na store (moveStair), só não tinha gesto nenhum a
      // chamando (selectionHitTest.ts documenta isso explicitamente).
      const stair = map.stairs.find((s) => s.id === hit.id)
      if (stair && canInteract(stair)) {
        ctx.gesto.mode = 'dragging-stair-body'
        ctx.gesto.bodyDragSnapshot = map
        ctx.startPieceDrag(event, hit.id, { kind: 'stair', entity: stair }, (id) => {
          ctx.gesto.bodyGuideDrag = ctx.startStairGuideDrag(id, worldPoint)
        })
      }
    } else if (hit.kind === 'floor') {
      // Mesmo esquema de corpo de wall/region/stair: snapshot de antes
      // do gesto, pointermove com moveFloorPieceLive, 1 undo no pointerup.
      ctx.gesto.mode = 'dragging-floor-body'
      ctx.gesto.bodyDragSnapshot = map
      const piece = map.floor.find((p) => p.id === hit.id)
      ctx.startPieceDrag(event, hit.id, piece === undefined ? null : { kind: 'floor', entity: piece }, (id) => {
        ctx.gesto.bodyGuideDrag = ctx.startFloorGuideDrag(id, worldPoint)
      })
    } else if (hit.kind === 'carimbo') {
      // CARIMBO (Fase 2, 15/11/2026): anda pelo MESMO arrasto da seleção de
      // vários (`moveSelectionLive`), um passo no Ctrl+Z ao soltar. O
      // travado é selecionado (o cadeado está na ficha) mas não anda.
      const carimbo = carimboPorId(map.carimbos, hit.id)
      if (carimbo !== undefined && carimboDestravado(carimbo)) {
        ctx.gesto.mode = 'dragging-area-selection'
        ctx.gesto.areaSelectionDragBefore = map
        segurarNoArrasto([])
        ctx.gesto.bodyGuideDrag = ctx.startSelectionGuideDrag(worldPoint)
      }
    } else if (hit.kind === 'drawing') {
      // Caça 12/11 (E2): desenho travado é selecionado (o interruptor está na ficha) mas não anda.
      const drawing = map.drawings.find((d) => d.id === hit.id && canInteract(d))
      if (drawing && drawing.kind === 'curve') {
        ctx.gesto.mode = 'dragging-curve-body'
        ctx.gesto.curveDragSnapshot = map
        ctx.startPieceDrag(event, hit.id, { kind: 'drawing', entity: drawing }, (id) => {
          ctx.gesto.bodyGuideDrag = ctx.startDrawingGuideDrag(id, worldPoint, useMapStore.getState().moveCurveLive)
        })
      } else if (drawing) {
        // line/circle/text/freehand/rect/ellipse/polygon: todos movem
        // via moveDrawing genérico (mapFactory.ts) — B3 (bug3 "mover e
        // redimensionar"), mesmo mecanismo que só 'line' usava antes
        // desta fase. Nome do mode/variáveis ficou "line-body" por não
        // tocar a union `mode` mais do que o necessário.
        ctx.gesto.mode = 'dragging-line-body'
        ctx.gesto.bodyDragSnapshot = map
        ctx.startPieceDrag(event, hit.id, { kind: 'drawing', entity: drawing }, (id) => {
          ctx.gesto.bodyGuideDrag = ctx.startDrawingGuideDrag(id, worldPoint, useMapStore.getState().moveDrawingLive)
        })
      } else {
        ctx.gesto.mode = 'idle'
      }
    } else {
      ctx.gesto.mode = 'idle'
    }
    // Clique SEM Shift já substituiu `selection` por este item só,
    // logo acima — nada a mais a invalidar aqui (antes disto existia
    // um segundo campo `areaSelection` paralelo que precisava ser
    // limpo à parte; não existe mais).
  } else {
    // Clique/arrasto em espaço vazio (o caso "dentro do grupo já
    // fechado" já foi resolvido ANTES do hit-test, acima).
    //
    // 17/09/2026 — com a ferramenta Selecionar, ESTE gesto é o
    // retângulo de seleção, com ou sem Shift. Antes, o retângulo só
    // nascia com Shift no pointerdown e o mesmo arrasto sem Shift
    // panava a câmera E limpava a seleção; ninguém descobria o Shift
    // sozinho, e o pedido do usuário era literalmente "capacidade de
    // selecionar tudo com mouse".
    //
    // O que cada um significa é decidido no pointerup, por
    // `classifyMarqueeGesture` (lib/areaSelection.ts) — aqui o gesto
    // ainda não tem tamanho: quase parado = clique no vazio (larga a
    // seleção, como sempre foi); arrasto sem Shift = a área SUBSTITUI
    // a seleção; arrasto com Shift = a área SOMA. Por isso este bloco
    // NÃO chama mais `setSelection(EMPTY_SELECTION)`: limpar aqui
    // apagaria a seleção que um Shift+arrasto vem justamente somar.
    //
    // Mover a vista não morreu e não mudou de lugar: botão do meio e
    // Espaço+arrastar continuam panando em QUALQUER ferramenta, os dois
    // lá em cima, antes de qualquer if de ferramenta (cobertos por
    // e2e/task-middle-button-pan.spec.ts). Enquanto o retângulo está
    // aberto, `marqueeHint` diz isso dentro dele.
    //
    // Errar o token JÁ selecionado por poucos px não pode custar a
    // seleção nem o enquadramento (passeio cego de 16/09/2026: virava
    // arrasto da vista E limpava a seleção, sem aviso). Dentro da folga,
    // o gesto é o que a pessoa quis — arrastar o token destacado.
    const selectedToken = single?.kind === 'token' ? map.tokens.find((t) => t.id === single.id) ?? null : null
    const grabBox = selectedToken ? tokenBoundingBox(selectedToken, map.grid) : null
    const nearSelectedToken =
      grabBox !== null &&
      worldPoint.x >= grabBox.minX - SELECTED_TOKEN_GRAB_SLOP &&
      worldPoint.x <= grabBox.maxX + SELECTED_TOKEN_GRAB_SLOP &&
      worldPoint.y >= grabBox.minY - SELECTED_TOKEN_GRAB_SLOP &&
      worldPoint.y <= grabBox.maxY + SELECTED_TOKEN_GRAB_SLOP

    if (
      activeTool === 'select' &&
      !event.shiftKey &&
      selectedToken &&
      nearSelectedToken &&
      canInteract(selectedToken)
    ) {
      // Shift continua tendo prioridade sobre a folga do token (era a
      // ordem de antes: o `if` do Shift vinha primeiro) — com Shift o
      // gesto é sempre construir conjunto, nunca arrastar um item.
      ctx.gesto.mode = 'dragging-token'
      ctx.gesto.tokenDragSnapshot = map
      ctx.gesto.draggingTokenId = selectedToken.id
      segurarNoArrasto([{ kind: 'token', id: selectedToken.id }])
      // Mesma origem do ramo de cima: pegar a ficha pela folga em volta
      // do disco não pode contar quadrado que ela não andou.
      ctx.gesto.tokenDragOrigin = { x: selectedToken.x, y: selectedToken.y }
      ctx.gesto.tokenDragParadas = []
      ctx.gesto.tokenDragLastShown = null
      ctx.gesto.tokenDragLifted = false
      ctx.startTokenGuides(selectedToken.id)
    } else if (activeTool === 'select') {
      // FASE 4: a água, o risco do Barranco, o trilho e (com Shift) a zona debaixo do
      // ponto. São áreas grandes: arrastar em cima deles continua sendo o
      // laço; o CLIQUE os seleciona (`areaMarqueeClickItem`, no pointerup).
      // Já selecionado sozinho, apertar nele e arrastar o move (um Ctrl+Z).
      const doTerreno = ctx.itemDoTerrenoNoClique(map, worldPoint, event.shiftKey)
      const jaEscolhido = doTerreno !== null && single !== null && single.kind === doTerreno.kind && single.id === doTerreno.id
      if (jaEscolhido && !event.shiftKey) {
        ctx.gesto.mode = 'dragging-area-selection'
        ctx.gesto.areaSelectionDragBefore = map
        segurarNoArrasto([])
        ctx.gesto.bodyGuideDrag = ctx.startSelectionGuideDrag(worldPoint)
      } else {
        ctx.gesto.mode = 'area-marquee-drag'
        ctx.gesto.areaMarqueeStart = worldPoint
        ctx.gesto.areaMarqueeClickItem = doTerreno
        ctx.gesto.ctrlTokenPress = null
      }
    } else {
      // Nenhuma ferramenta de desenho chega aqui (todas saem com
      // `return` bem acima); sobra a Selecionar. Este ramo é a rede de
      // segurança pra uma ferramenta futura sem gesto próprio no vazio.
      ctx.gesto.mode = 'panning'
      setSelection(EMPTY_SELECTION)
    }
  }
  ctx.gesto.lastPoint = { x: event.global.x, y: event.global.y }
  ctx.updateCursor()
}
