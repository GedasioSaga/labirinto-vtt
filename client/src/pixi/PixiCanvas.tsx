

import { useCallback, useEffect, useLayoutEffect, useRef, useState, type CSSProperties } from 'react'
import { DoorContextMenu } from '../components/DoorContextMenu'
import { MenuDaSelecao } from '../components/MenuDaSelecao'
import { ComSaida } from '../components/grimorio/ComSaida'
import { Application, Rectangle } from 'pixi.js'

import { registrarNaSonda } from '../lib/sondaDeDesempenho'
import { criarDesenhoSobPedido, type DesenhoSobPedido } from './desenhoSobPedido'

import { currentRendererResolution } from './rendererResolution'
import type { MapData, Wall } from '../types/map'
import type { DrawingTool } from '../types/tools'
import { ligarSinalDeGesto, useMapStore } from '../stores/mapStore'
import { definirEstiloDaCena, estiloDoMapa } from '../lib/estiloDoMapa'


import { mapaDoPiso } from '../lib/pisos'
import { pecaDeChaoNoPiso } from '../lib/pisoEmEdicao'












import { useMiraNoMapa } from '../stores/batalha/miraNoMapa'






import { esperarAGpuSossegar, preaquecerContornoDoChao, proximaTarefa } from './aberturaDoEditor'





import { panBy, zoomAt, type Bounds, type Camera, type Point } from './world'
import { type HoverKind, type ResizeCorner } from './cursorPolicy'
import { resolveMapWheel } from './wheelGesture'
import { resolveShortcut } from '../lib/keymap'
import { ROOM_CIRCLE_SIDES } from '../lib/roomCircle'
// Onda 2, item 15 (Frente B) — hit-test + desenho do anel de hover.
import type { HoverTarget } from '../lib/hoverHitTest'
import { drawHover } from './drawHover'
// Onda 2, item 16 (Frente C) — número ao vivo durante o arrasto de forma.

// Onda 2, item 14 (Frente E) — Shift trava proporção em rect/room/ellipse.





import { type GridAlignResult } from '../lib/gridAlign'














import { raioDoPincelDeTextura } from '../lib/texturas'

import { raioDoSpray } from '../lib/carimbos'
import { unidadeDoRelevo } from '../lib/relevo'



import { abismoNoPonto } from '../lib/abismo'

import { abismosDoMapa } from '../lib/abismoPintado'




import { gestoMexeNoMapa, type ModoDoGesto } from './modoDoGesto'
import { criarGestoDaTextura, criarGestoDoPenhasco, criarGestoDoPincelDeRevelar } from './pinceisNoEditor'
import { criarGestoDoCarimbo } from './carimboNoEditor'

import { criarTecladoDoCanvas } from './canvas/teclado'
import { type ContextoDasAlcas } from './canvas/ponteiro/alcasDaSelecao'
import type { BodyGuideDrag, DraftGuide, NameEditorState, PendingAltClone } from './canvas/tiposDoGesto'
import { soltarOPonteiro } from './canvas/ponteiro/soltar'
import { soltarForaDoCanvas } from './canvas/ponteiro/soltarFora'
import { moverOPonteiro } from './canvas/ponteiro/mover'
import type { ContextoDoPonteiro } from './canvas/ponteiro/contexto'
import { apertarOPonteiro } from './canvas/ponteiro/apertar'
import { duploCliqueNoMapa } from './canvas/ponteiro/duploClique'
import { cliqueDireitoNoMapa } from './canvas/ponteiro/cliqueDireito'
import { criarGuiasDoArrasto, type ContextoDasGuias } from './canvas/ponteiro/guiasDoArrasto'
import { criarRascunhosDoTracado, type ContextoDosRascunhos } from './canvas/ponteiro/rascunhosDoTracado'
import { criarBorracha, type ContextoDaBorracha } from './canvas/ponteiro/borracha'
import { criarAlvoDoClique, type ContextoDoAlvoDoClique } from './canvas/ponteiro/alvoDoClique'
import { criarRascunhoComGuia, type ContextoDoRascunhoComGuia } from './canvas/ponteiro/rascunhoComGuia'
import { criarPassoDaFicha, type ContextoDoPassoDaFicha } from './canvas/ponteiro/passoDaFicha'
import { criarGestoDosBlocos } from './blocosNoEditor'
import { criarArrastoDoRotulo } from './rotuloDaSalaNoEditor'
import { criarPassadaDaBorracha } from './passadaDaBorracha'



import { raioDoPincelDeNeblina } from './neblinaNoEditor'
import { usePincelDaNeblina } from '../stores/pincelDaNeblina'







import { roomLabelEditorLook, roomLabelFontSize, type RoomLabelEditorLook } from './drawRoomNames'




















// Onda 3, item 21 (Frente E) — moldura do mapa (contorno + sombra fora dela).















import { useLaserStore } from '../stores/laserStore'







import { createNoiseGesture } from './noiseGesture'
import { useContaGotasStore } from '../stores/contaGotasStore'
import { createContaGotasGesture } from './contaGotasGesture'
import { pixelDaTela, rgbaParaHex } from '../lib/contaGotas'



import { createLaserGesture } from './laserGesture'

import { snapPointForTarget } from './tokenInteraction'





import { createJudgeGesture } from './judgeGesture'

























import { nextTokenName } from '../lib/mapFactory'




import { findSelectableAt, type SelectableHit } from '../lib/selectionHitTest'

// Área de clique das alças no mesmo tamanho de TELA do desenho, em qualquer zoom.
import { type DesenhoPorPontos } from '../lib/pontosChave'
// Pedido de 17/11/2026 ("nunca sei quando uma parede ta alinhada"): a ponta
// puxada gruda na reta, o traço reto fica verde e as paredes tortas, laranja.



// Pedido 3 (guias estilo Figma): o que anda encaixa pela CAIXA (borda e
// centro) das vizinhas, com tolerância em px de tela. Fatia 1: a sala; fatia
// 2: todo arrasto de corpo e de ponto; fatia 3: espaçamento igual e o número
// de cada vão; fatia 4: o ponto de partida e o ponto puxado ao DESENHAR;
// fatia 5: o Alt segurado mede da seleção até a peça sob o mouse.
import { type GuideOverlay } from '../lib/smartGuides'
import { type AltMeasure } from '../lib/altMeasure'

// Onda 3, item 13 (Frente A) — clonagem pura por tipo de entidade, usada só
// pelo Alt+arrastar (Ctrl+D chama `duplicateSelected`, que já embute a
// clonagem dentro da store — ver mapStore.ts).
import { useToastStore } from '../stores/toastStore'
import { WallGestureMenuHost } from '../components/WallGestureMenuHost'
import { ligarMenuDaParede, type MenuDaParede } from './wallGesture'
import { visibleRegions, visibleTokens } from '../lib/layers'



import { FAIXAS_EDITOR } from '../lib/camadas/ordem'

import { nosCriadosDasFaixas, nosDeTrabalho } from './pilhaDeCamadas'

// `eraseDecisionForRegion` saiu da lista de propósito: a borracha "Só uma
// parte" decide Região/Sala por `circleTouchesRegionOutline` (contorno, não
// interior — ver a docstring de `eraseAt`). A função segue exportada e testada
// em lib/eraseGeometry.ts para quem precise da leitura "contido conta".
import { type RoomCorner } from '../lib/roomOps'








import { tokenRadiusOf } from '../lib/doorReach'
// Integrador I8 (F4): B3 "mover e redimensionar" — geometria de bounding-box
// pra resize por canto de Drawing rect/ellipse/polygon, Token e Prop.
import { type Corner } from '../lib/objectTransform'
// N3 "ferramenta de seleção de área" — geometria pura de marquee + mover grupo.
import { type AreaBounds } from '../lib/areaSelection'
import { EDITOR_BACKGROUND_COLOR } from './canvas/apoioDoCanvas'
import type { PixiCanvasProps } from './canvas/propsDoCanvas'

// Onda 4, item 24 — modelo canônico de seleção (lib/selectionModel.ts).
// `useMapStore.getState().selection` agora é um SelectionSet (conjunto);
// estes helpers convertem na borda pros consumidores que só entendem "um
// item" (drawEditHandles, resolveHoverHit, resolveHighlightedRegionId — os
// três fora da minha lista de arquivos) ou "grupo por campo plural"
// (areaSelectionBounds, moveAreaSelection — de lib/areaSelection.ts, também
// fora da minha lista, CONTRATO diz "nenhuma mudança de assinatura").
import { selectionOfItem, selectionHas, type SelectionItem } from '../lib/selectionModel'
import { criarImagemDaCena, type ContextoDaImagemDaCena } from './canvas/imagemDaCena'
import { criarGradeDoMapa, type ContextoDaGradeDoMapa } from './canvas/desenho/gradeDoMapa'
import { criarPinturaDasFormas, type ContextoDaPinturaDasFormas } from './canvas/desenho/pinturaDasFormas'
import { criarMontagemDasFormas, type ContextoDaMontagemDasFormas } from './canvas/desenho/montagemDasFormas'
import { criarFichasNoMapa, type ContextoDasFichasNoMapa } from './canvas/desenho/fichasNoMapa'
import { criarRenderersDoMapa, type ContextoDosRenderersDoMapa } from './canvas/desenho/renderersDoMapa'
import { criarCenaDoMapa, type ContextoDaCenaDoMapa } from './canvas/desenho/cenaDoMapa'
import { ligarAsReacoesDoMapa, type ContextoDasReacoesDoMapa } from './canvas/reacoesDoMapa'
import { criarCameraDoEditor, type ContextoDaCameraDoEditor } from './canvas/cameraDoEditor'
import { criarCamadasDaSessao, type ContextoDasCamadasDaSessao } from './canvas/camadasDaSessao'
import { criarConsultasDoMapa, type ContextoDasConsultasDoMapa } from './canvas/consultasDoMapa'
import { criarCamadasDoMapa, type ContextoDasCamadasDoMapa } from './canvas/camadasDoMapa'
import { criarApoioDoGesto, type ContextoDoApoioDoGesto } from './canvas/ponteiro/apoioDoGesto'
import { criarCursorERascunho, type ContextoDoCursorERascunho } from './canvas/ponteiro/cursorERascunho'

const MIN_ROOM_NAME_EDITOR_FONT = 12

/**
 * O campo de nome de SALA vestido como a etiqueta dela no mapa (achado visual
 * de 30/09/2026: um campo escuro com borda por cima da plaquinha bege, duas
 * caixas encaixadas a cada sala criada). Pílula de pedra clara — ou nada, na
 * sala sem plaquinha —, sem borda, na cor, fonte e orientação da sala; a
 * etiqueta do mapa sai de baixo enquanto o campo está aberto
 * (`setEditingRegion`). Só o anel de foco diz que ali se digita.
 */
function roomPlateInputStyle(look: RoomLabelEditorLook, cameraScale: number): CSSProperties {
  return {
    transform: look.vertical ? 'translate(-50%, -50%) rotate(-90deg)' : 'translate(-50%, -50%)',
    minWidth: `${look.plateMinWidthEm}em`,
    height: `${look.plateHeightEm}em`,
    padding: `0 ${look.platePadXEm}em`,
    border: 0,
    borderRadius: 'var(--lb-radius-full)',
    background: look.plateColor ?? 'transparent',
    color: look.color,
    fontFamily: look.fontFamily,
    fontStyle: look.italic ? 'italic' : 'normal',
    fontSize: Math.max(MIN_ROOM_NAME_EDITOR_FONT, look.fontSize * cameraScale),
    boxShadow: 'var(--lb-shadow-focus)',
  }
}

/**
 * Quantas perdas de contexto WebGL seguidas, dentro de `JANELA_DAS_PERDAS_MS`,
 * o editor aguenta remontando o mapa (a mesma régua da tela do jogador,
 * `player/PlayerView.tsx`). Acima disso a placa de vídeo não segura o WebGL:
 * remontar de novo só faria o mapa piscar, então o editor mostra o aviso.
 */
const MAX_PERDAS_DE_CONTEXTO = 3
const JANELA_DAS_PERDAS_MS = 60_000

/**
 * CONTEXTO WEBGL PERDIDO e PIXI QUE NÃO SOBE (bug de 29/10/2026, "fica tudo
 * preto", achado na tela do jogador). Perder o contexto deixava o mapa do
 * editor apagado para sempre: o Pixi não se recupera sozinho. Aqui a perda
 * troca a chave do canvas: o Pixi inteiro é desmontado e um novo nasce, com
 * canvas e contexto novos (o mapa mora na store, nada se perde). Sem WebGL, ou
 * com perdas demais, vem o aviso no lugar do mapa preto.
 */
export function PixiCanvas(props: PixiCanvasProps) {
  const [geracao, setGeracao] = useState(0)
  const perdas = useRef<number[]>([])
  const [falha, setFalha] = useState<string | null>(null)
  const perdeuContexto = useCallback(() => {
    const agora = Date.now()
    perdas.current = [...perdas.current.filter((quando) => agora - quando < JANELA_DAS_PERDAS_MS), agora]
    if (perdas.current.length > MAX_PERDAS_DE_CONTEXTO) setFalha('O contexto WebGL do mapa foi perdido repetidas vezes')
    else setGeracao((g) => g + 1)
  }, [])
  const naoIniciou = useCallback((motivo: string) => setFalha(motivo), [])
  const tentarDeNovo = () => {
    perdas.current = []
    setFalha(null)
    setGeracao((g) => g + 1)
  }
  if (falha !== null) return <AvisoSemDesenho motivo={falha} onTentarDeNovo={tentarDeNovo} />
  return <PixiCanvasDoContexto key={geracao} {...props} onContextoPerdido={perdeuContexto} onNaoIniciou={naoIniciou} />
}

/**
 * O mapa do editor não pôde ser desenhado. Sem "Recarregar" de propósito:
 * recarregar a janela do mestre derrubaria a sessão dos jogadores e o que não
 * foi salvo. "Tentar de novo" monta um Pixi novo; se o navegador do programa
 * continua sem WebGL, só reabrir o Labirinto resolve.
 */
function AvisoSemDesenho({ motivo, onTentarDeNovo }: { motivo: string; onTentarDeNovo: () => void }) {
  return (
    <div className="lb-semdesenho">
      <div className="lb-semdesenho__card" role="alert">
        <p className="lb-semdesenho__titulo">O mapa parou de ser desenhado.</p>
        <p className="lb-semdesenho__texto">
          A aceleração de vídeo deste computador está desligada ou travou, e o mapa precisa dela. Seu mapa continua aberto:
          salve e reabra o Labirinto — costuma resolver.
        </p>
        <button type="button" className="lb-btn lb-btn--primary" onClick={onTentarDeNovo}>
          Tentar de novo
        </button>
        <p className="lb-semdesenho__detalhe">{motivo}</p>
      </div>
    </div>
  )
}

function PixiCanvasDoContexto({
  onContextoPerdido,
  onNaoIniciou,
  gridAlignPreview = null,
  batalhaLigada = false,
  vezTokenId = null,
  judge = null,
  gestoDoJudge = null,
  onJudgeSolto,
  fotoDaForma = null,
  selosNasFichas = null,
  onFichaNaTela,
  aoEscolherFicha,
  aoEscolherCasa,
  onBackgroundImageSizeChange,
  resetZoomRequest,
  cameraRequest = null,
  onRoomCreated,
  onPlaceToken,
  onLaserMove,
  onNoise,
  onTravelPin,
  menuDoToken,
  focusObstacles,
  onShowShortcuts,
  onImageExporterChange,
  aoMudarFabricanteDeMiniatura,
  fantasmaDeTeste = null,
  fichaDoFantasma = null,
}: PixiCanvasProps & { onContextoPerdido: () => void; onNaoIniciou: (motivo: string) => void }) {
  const containerRef = useRef<HTMLDivElement | null>(null)
  const onImageExporterChangeRef = useRef(onImageExporterChange)
  useEffect(() => {
    onImageExporterChangeRef.current = onImageExporterChange
  }, [onImageExporterChange])
  const aoMudarFabricanteDeMiniaturaRef = useRef(aoMudarFabricanteDeMiniatura)
  useEffect(() => {
    aoMudarFabricanteDeMiniaturaRef.current = aoMudarFabricanteDeMiniatura
  }, [aoMudarFabricanteDeMiniatura])
  const onLaserMoveRef = useRef(onLaserMove)
  useEffect(() => {
    onLaserMoveRef.current = onLaserMove
  }, [onLaserMove])
  const onNoiseRef = useRef(onNoise)
  useEffect(() => {
    onNoiseRef.current = onNoise
  }, [onNoise])
  const onTravelPinRef = useRef(onTravelPin)
  useEffect(() => {
    onTravelPinRef.current = onTravelPin
  }, [onTravelPin])
  const menuDoTokenRef = useRef(menuDoToken)
  useEffect(() => {
    menuDoTokenRef.current = menuDoToken
  }, [menuDoToken])
  // BATALHA F2 (S4): a mira (o `pointerdown` lê o valor vivo) e a consulta da ficha na tela, montada no `setup()`.
  const aoEscolherFichaRef = useRef(aoEscolherFicha)
  aoEscolherFichaRef.current = aoEscolherFicha
  const aoEscolherCasaRef = useRef(aoEscolherCasa)
  aoEscolherCasaRef.current = aoEscolherCasa
  const onFichaNaTelaRef = useRef(onFichaNaTela)
  const consultaDaFichaRef = useRef<((tokenId: string) => { x: number; y: number; raio: number } | null) | null>(null)
  useEffect(() => {
    onFichaNaTelaRef.current = onFichaNaTela
    // Callback nova com o canvas já pronto: ela recebe a consulta de agora (a da montagem foi à antiga).
    const consulta = consultaDaFichaRef.current
    if (consulta !== null) onFichaNaTela?.(consulta)
  }, [onFichaNaTela])
  const focusObstaclesRef = useRef(focusObstacles)
  useEffect(() => {
    focusObstaclesRef.current = focusObstacles
  }, [focusObstacles])
  // Mesma ponte de ref das outras props: o setup roda uma vez só e precisa
  // enxergar sempre a callback mais recente do App.
  const onRoomCreatedRef = useRef(onRoomCreated)
  useEffect(() => {
    onRoomCreatedRef.current = onRoomCreated
  }, [onRoomCreated])

  const onPlaceTokenRef = useRef(onPlaceToken)
  useEffect(() => {
    onPlaceTokenRef.current = onPlaceToken
  }, [onPlaceToken])

  const onShowShortcutsRef = useRef(onShowShortcuts)
  useEffect(() => {
    onShowShortcutsRef.current = onShowShortcuts
  }, [onShowShortcuts])

  const [nameEditor, setNameEditor] = useState<NameEditorState | null>(null)
  // Clique direito numa porta: Abrir/Fechar e Trancar/Destrancar ali mesmo.
  const [doorMenu, setDoorMenu] = useState<{ wallId: string; x: number; y: number } | null>(null)
  const closeDoorMenu = useCallback(() => setDoorMenu(null), [])
  // Clique direito em cima da seleção: "Mover para camada" (fase 3 das camadas, fatia 8).
  const [menuDaSelecao, setMenuDaSelecao] = useState<{ x: number; y: number } | null>(null)
  const fecharMenuDaSelecao = useCallback(() => setMenuDaSelecao(null), [])
  // Clique direito numa parede: o menu "Abrir vão aqui / Desabar parede"
  // (WallGestureMenu). `ponto` é o clique em px de MUNDO, para o vão abrir
  // onde o mestre apontou; `x`/`y` e `limite` são px do contêiner.
  const [menuDaParede, setMenuDaParede] = useState<MenuDaParede | null>(null)
  const fecharMenuDaParede = useCallback(() => setMenuDaParede(null), [])
  // Enter e Esc desmontam o campo, e o navegador pode disparar blur depois;
  // sem esta trava o blur gravaria o nome que o Esc acabou de cancelar.
  const nameEditorOpenRef = useRef(false)
  const editorCamera = useMapStore((state) => (nameEditor ? state.camera : null))
  const editorRegion = useMapStore((state) =>
    nameEditor?.kind === 'room' ? state.map.regions.find((r) => r.id === nameEditor.regionId) ?? null : null,
  )
  const editorGrid = useMapStore((state) => state.map.grid)
  // A cena inteira só com o campo de SALA aberto: a etiqueta desvia das salas
  // filhas, e o campo precisa abrir no mesmo lugar dela. Referências da store,
  // sem montar nada no seletor (um array novo por leitura faria o React
  // renderizar sem parar).
  const editorScene = useMapStore((state) => (nameEditor?.kind === 'room' ? state.map : null))
  const editorPiso = useMapStore((state) => state.pisoAtivo)
  const editingRoomId = nameEditor?.kind === 'room' ? nameEditor.regionId : null

  // Só usa ref e setter estáveis: o setup() do Pixi, que roda uma vez, pode chamar.
  const openNameEditor = (next: NameEditorState) => {
    nameEditorOpenRef.current = true
    setNameEditor(next)
  }

  const closeNameEditor = (commit: boolean) => {
    if (!nameEditorOpenRef.current || !nameEditor) return
    nameEditorOpenRef.current = false
    // Nome vazio não é gravado (caça 12/11, E5, decisão 14): fica o nome de antes.
    if (commit && nameEditor.kind === 'room' && editorRegion?.room && nameEditor.value.trim() !== '' && editorRegion.room.name !== nameEditor.value) {
      useMapStore.getState().setRoomName(nameEditor.regionId, nameEditor.value)
    }
    if (commit && nameEditor.kind === 'token') {
      // Mesmo contrato do "Adicionar token": nome vazio vira o nome sugerido.
      const name = nameEditor.value.trim()
      onPlaceTokenRef.current?.(name === '' ? nextTokenName(useMapStore.getState().map.tokens) : name, nameEditor.at)
    }
    setNameEditor(null)
  }
  // Ponte entre a prop `gridAlignPreview` (muda a cada render) e o redraw que
  // vive DENTRO do `setup()` assíncrono do efeito abaixo (`[]` de
  // dependência, roda uma vez só) — mesmo problema que motiva
  // `redrawTokens`/`redrawShapes` serem funções fechadas sobre `useMapStore`
  // em vez de props: aqui a fonte é uma prop, não a store, então a ponte é
  // um ref em vez de uma subscription. `null` até o `setup()` terminar.
  const gridAlignOverlayRedrawRef = useRef<((draft: GridAlignResult | null) => void) | null>(null)
  // Mesma ponte, para o pedido de "resetar zoom" vindo de fora (o clique no
  // ZoomHud, que o App repassa; o Ctrl+0 é resolvido aqui dentro, pelo
  // atalho `zoomReset`) — ver docstring de `resetZoomRequest` acima.
  const resetZoomRequestRef = useRef<(() => void) | null>(null)
  // Mesma ponte para a batalha: a prop muda fora do `setup()`; o valor vivo fica no ref para o primeiro desenho.
  const batalhaLigadaRef = useRef(batalhaLigada)
  batalhaLigadaRef.current = batalhaLigada
  const gradeDaBatalhaRedrawRef = useRef<((ligada: boolean) => void) | null>(null)
  useEffect(() => {
    gradeDaBatalhaRedrawRef.current?.(batalhaLigada)
  }, [batalhaLigada])
  // A vez da batalha: o valor vivo no ref (o primeiro desenho já sai com o anel) e o redesenho das fichas quando troca.
  const vezTokenIdRef = useRef(vezTokenId)
  vezTokenIdRef.current = vezTokenId
  const redrawTokensRef = useRef<(() => void) | null>(null)
  // BATALHA F3 (fatia T): a imagem da forma e os selos vivem na sessão, não no mapa; a mesma ponte da vez.
  const fotoDaFormaRef = useRef(fotoDaForma)
  fotoDaFormaRef.current = fotoDaForma
  const selosNasFichasRef = useRef(selosNasFichas)
  selosNasFichasRef.current = selosNasFichas
  useEffect(() => {
    redrawTokensRef.current?.()
  }, [vezTokenId, fotoDaForma, selosNasFichas])
  // BATALHA F3 (fatia J): o Judge vive na sessão, não no mapa; a ponte é o ref (valor vivo) + o redesenho dele.
  const judgeRef = useRef(judge)
  judgeRef.current = judge
  const redrawJudgeRef = useRef<(() => void) | null>(null)
  useEffect(() => {
    redrawJudgeRef.current?.()
  }, [judge])
  const gestoDoJudgeRef = useRef(gestoDoJudge)
  gestoDoJudgeRef.current = gestoDoJudge
  const lerFilaDoJudgeRef = useRef<((seq: number | null) => void) | null>(null)
  useEffect(() => {
    lerFilaDoJudgeRef.current?.(gestoDoJudge)
  }, [gestoDoJudge])
  const onJudgeSoltoRef = useRef(onJudgeSolto)
  onJudgeSoltoRef.current = onJudgeSolto

  useEffect(() => {
    gridAlignOverlayRedrawRef.current?.(gridAlignPreview)
  }, [gridAlignPreview])

  useEffect(() => {
    if (resetZoomRequest !== undefined) resetZoomRequestRef.current?.()
  }, [resetZoomRequest])

  // Mesma ponte, para o fantasma da ficha de teste. Aqui o VALOR fica no ref, e
  // não só a função: o fantasma que chega antes do `setup()` terminar é o que
  // a montagem desenha, em vez de se perder até o próximo passo do teste. A
  // ficha dele entra no mesmo efeito: os dois mudam juntos quando o teste leva
  // a ficha para outra cena, e o fantasma redesenha uma vez só.
  const fantasmaDeTesteRef = useRef(fantasmaDeTeste)
  const fichaDoFantasmaRef = useRef(fichaDoFantasma)
  const redrawFantasmaRef = useRef<(() => void) | null>(null)
  /** O10: o desenho sob pedido do palco montado (`desenhoSobPedido.ts`); `null` antes de montar e depois de desmontar. */
  const desenhoRef = useRef<DesenhoSobPedido | null>(null)
  useEffect(() => {
    fantasmaDeTesteRef.current = fantasmaDeTeste
    fichaDoFantasmaRef.current = fichaDoFantasma
    redrawFantasmaRef.current?.()
  }, [fantasmaDeTeste, fichaDoFantasma])

  // Mesma ponte, para a câmera de cada cena. Pedido que chega antes do
  // `setup()` terminar é descartado: a montagem já enquadra o mapa aberto.
  const cameraRequestRef = useRef<((request: { camera: Camera | null; focus?: Point; fit?: Bounds }) => void) | null>(null)
  useEffect(() => {
    if (cameraRequest !== null) cameraRequestRef.current?.(cameraRequest)
  }, [cameraRequest])

  // Mesma ponte, para a etiqueta da sala sair do mapa enquanto o campo de
  // nome, que imita a própria etiqueta, está aberto por cima dela. Antes da
  // pintura (layout effect): o campo nasce ou some no MESMO quadro em que a
  // etiqueta some ou volta — o campo é aberto pelo pointerup do Pixi, fora do
  // evento do React, e com `useEffect` sobraria um quadro com as duas.
  const editingRoomRef = useRef<((regionId: string | null) => void) | null>(null)
  useLayoutEffect(() => {
    editingRoomRef.current?.(editingRoomId)
  }, [editingRoomId])

  useEffect(() => {
    const el = containerRef.current
    if (!el) return

    let destroyed = false
    let initialized = false
    const app = new Application()
    // ESTILO DO MAPA: o da cena aberta, antes da primeira pintura (a troca chega pela assinatura em `setup`).
    definirEstiloDaCena(estiloDoMapa(useMapStore.getState().map))

    const setup = async () => {
      // Densidade do monitor (125%/150%): o backbuffer tem pixels físicos e o
      // canvas fica no tamanho CSS; event.global e app.screen seguem em px CSS.
      // DESEMPENHO (F8, abrir): o contorno do chão sai numa tarefa própria enquanto o Pixi
      // inicia, e o resto da montagem começa noutra tarefa (`proximaTarefa`): a primeira
      // pintura acha o contorno guardado e a montagem não soma tudo numa tarefa longa só.
      // Mapa sem chão para contornar: nenhuma tarefa a mais (a montagem segue como antes).
      const contorno = preaquecerContornoDoChao(() => useMapStore.getState().map)
      // DESEMPENHO (abrir o editor, 01/12/2026): o `init` só depois de a GPU dar conta da tela
      // nova; antes, a 1ª pergunta síncrona ao WebGL travava a página 400-650 ms esperando por ela
      // (docs/performance/pixi-abertura-do-editor.md). O contorno acima corre durante a espera.
      await esperarAGpuSossegar()
      const [, preaqueceu] = await Promise.all([
        app.init({
          // SÓ WebGL: sem ele o Pixi cairia sozinho no WebGPU ou no Canvas2D,
          // que não desenham este mapa (máscara inversa ignorada, cena quebrada).
          // Sem WebGL o init lança e o `catch` de `setup` mostra o aviso.
          preference: ['webgl'],
          backgroundColor: EDITOR_BACKGROUND_COLOR,
          resizeTo: el,
          resolution: currentRendererResolution(),
          autoDensity: true,
          antialias: true,
        }),
        contorno,
      ])
      if (preaqueceu) await proximaTarefa()
      if (destroyed) {
        app.destroy({ removeView: true }, { children: true }) // `true` limparia o TexturePool GLOBAL e quebraria Text de outro app vivo
        return
      }
      initialized = true
      registrarNaSonda('appMestre', app)
      // O10 (caça de 12/11/2026): parado, a tela não redesenha; o relógio
      // continua batendo. Logo depois do init: o desenho fica no mesmo lugar do tique.
      const desenho = criarDesenhoSobPedido(app)
      desenhoRef.current = desenho
      registrarNaSonda('desenhoMestre', desenho.medidas)
      // Contexto perdido: quem está em volta (`PixiCanvas`) troca este Pixi por
      // um novo. `onContextoPerdido` é estável (useCallback) e cada geração
      // monta este efeito uma vez só, então a referência do fechamento serve.
      app.canvas.addEventListener('webglcontextlost', () => {
        if (!destroyed) onContextoPerdido()
      })
      // Bloco, não o `inline` padrão do <canvas>: inline, ele mora numa linha de
      // texto que reserva embaixo o espaço das letras que descem, e com o
      // contêiner de 100% de altura essa sobra (5 px) vazava até o `.lb-editor`.
      // O editor tem `overflow: hidden`, mas ainda rola por foco: escolher uma
      // forma no menu "Opções de Desenho" o rolava 5 px, e ele subia inteiro com
      // uma faixa preta embaixo (conferência guias-4e5).
      app.canvas.style.display = 'block'
      el.appendChild(app.canvas)

      // A grade tem chão para recortar? (`redrawGridMask` escreve; a grade lê.)
      let gridHasFloor = false
      const contextoDasCamadasDoMapa: ContextoDasCamadasDoMapa = {
        app,
        get sceneState() { return sceneState },
        el,
        desenho,
        get camera() { return camera },
        get clearDrafts() { return clearDrafts },
      }
      const {
        world, signalsLayer, backgroundSprite, pisoDeBaixo, mapBoundsGraphics, gridGraphics, gridOutsideGraphics,
        gridFloorMask, gridOutsideMask, gridAlignOverlayGraphics, floorGraphics, pisoDoChao, pisosNaVista,
        contextoDoPiso, mapFrameContainer, mapRasterSprite, regionLayers, relevo, relevoContainer, desenhoDoAbismo,
        desenhoDoBarranco, texturas, terreno, chaoMolhadoContainer, aguaDoMapa, cachoeiraDoMapa, fogos, judgeDoMapa,
        carimbos, nuvens, nuvensContainer, perigosGraphics, roomNamesContainer, nomesDosLugares,
        nomesDosLugaresContainer, wallsGraphics, doorsGraphics, drawingsGraphics, secretDrawingsGraphics, caminhos,
        pathsContainer, secretPathsContainer, textLabelsContainer, propsContainer, lightsContainer, watchConesGraphics,
        patrolRoutesGraphics, gradeDaBatalha, fiosDaBatalha, alcanceDaBatalha, alcanceDoGolpe, aurasDaBatalha,
        calcularAlcance, tokensContainer, concealZonesContainer, hazardsGraphics, areaTriggersGraphics,
        faccoesGraphics, conveyorsGraphics, pinsContainer, telhadosContainer, fantasmaDeTesteContainer,
        straightenGhostGraphics, handlesGraphics, floorSelectionGraphics, hoverGraphics, draftGraphics,
        gestoDoBarranco, gestoDoAbismo, gestoDaNeblina, gestoDaAgua, escolhaNoCanvas, gestoDoMuroDeFogo,
        anelDoPincelGraphics, angleIndicatorContainer, guidesGraphics, paredesTortasGraphics, tracosRetosGraphics,
        areaSelectionOutlineGraphics, areaMarqueeGraphics, baseDaFaixa, aoDescartarNo, pilha, marqueeHint, guideLabels,
      } = criarCamadasDoMapa(contextoDasCamadasDoMapa)
      let camera: Camera = useMapStore.getState().camera
      const contextoDaCameraDoEditor: ContextoDaCameraDoEditor = {
        app,
        world,
        get camera() { return camera }, set camera(valor) { camera = valor },
        texturas,
        fogos,
        judgeDoMapa,
        pisosNaVista,
        get destroyed() { return destroyed },
        el,
        resetZoomRequestRef,
        focusObstaclesRef,
        cameraRequestRef,
        get glideDaCamera() { return glideDaCamera },
      }
      const { positionWorld, syncTextResolution, textResolutionTask, umaVezPorQuadro, applyCamera, resetZoom, cenaAberta, fitToContent } = criarCameraDoEditor(contextoDaCameraDoEditor)

      const contextoDasCamadasDaSessao: ContextoDasCamadasDaSessao = {
        signalsLayer,
        get camera() { return camera },
        app,
        el,
        world,
      }
      const { tickSignals, tickDestinations, laserLayer, tickLaser, tickPlayerLasers, tickMedidasDosJogadores, visaoDosJogadores } = criarCamadasDaSessao(contextoDasCamadasDaSessao)
      /** Último ponto do ponteiro sobre o canvas (px de mundo); `null` com o ponteiro fora dele. */
      let laserPointer: Point | null = null
      /** L apertado há menos de `LASER_KEY_TAP_MS`, ainda sem decidir entre atalho da Linha e laser. */
      let laserKeyTimer: ReturnType<typeof setTimeout> | null = null
      let laserKeyTap: Parameters<typeof resolveShortcut>[0] | null = null
      const laserGesture = createLaserGesture((point) => {
        useLaserStore.getState().addPoint(point.x, point.y)
        onLaserMoveRef.current?.(point.x, point.y)
      })
      const noiseGesture = createNoiseGesture((point) => onNoiseRef.current?.(point.x, point.y))
      /**
       * BATALHA F3: o mestre arrasta o Judge (`judgeGesture.ts`). No arrasto só
       * esta tela anda; ao soltar, encaixa no centro da casa (a regra da ficha,
       * sempre, mesmo com o ímã desligado) dentro do mapa e vai à sessão.
       */
      const judgeGesture = createJudgeGesture({
        posicao: () => judgeDoMapa.posicao(),
        // L7f (b): o corpo do Judge passa por cima da casa de cima (ele fica de pé atrás da ficha); ali a ficha debaixo do
        // dedo ganha dele. Antes, o 1º arrasto do mestre na ficha levava o Judge, e só o 2º pegava a ficha.
        acertou: (ponto) => {
          if (!judgeDoMapa.acertou(ponto)) return false
          const { map } = sceneState()
          return findSelectableAt(clickSelectMap(map), ponto, pinosNoToque(map))?.kind !== 'token'
        },
        mostrar: (ponto) => judgeDoMapa.arrastar(ponto),
        encaixar: (ponto) => {
          const { map } = sceneState()
          const meia = map.grid / 2
          const x = Math.min(Math.max(ponto.x, meia), Math.max(meia, map.width * map.grid - meia))
          const y = Math.min(Math.max(ponto.y, meia), Math.max(meia, map.height * map.grid - meia))
          return snapPointForTarget('token', map.gridShape, x, y, map.grid)
        },
        soltar: (ponto) => {
          onJudgeSoltoRef.current?.(ponto.x, ponto.y)
          // Já na casa nova, antes de a prop voltar pela sessão: sem um quadro na posição velha.
          judgeRef.current = { x: ponto.x, y: ponto.y }
          redrawJudge()
        },
      })
      /**
       * CONTA-GOTAS — a cor do pixel desenhado sob o ponto (px CSS da tela).
       * O stage inteiro é desenhado de novo num alvo 1×1 (`extract.pixels`):
       * a câmera (zoom/pan) é a transformação do `world` dentro do stage, e a
       * densidade do monitor não entra porque o quadro está em px CSS. Saem
       * as camadas de trabalho do editor — seleção, alças, hover, guias,
       * sinais e laser, as mesmas que a "Exportar imagem" tira — para a
       * pipeta pegar a cor do MAPA, não a do contorno de seleção por cima.
       * Sai também a planta borrada do piso de baixo (TERRENO ALTO): é guia,
       * e no 1º piso sem chão a pipeta pegaria a cor borrada do térreo.
       */
      const lerCorDoPonto = (x: number, y: number): string | null => {
        const pixel = pixelDaTela(x, y, app.screen.width, app.screen.height)
        if (pixel === null) return null
        const camadasDeTrabalho = [
          gridAlignOverlayGraphics,
          pisoDeBaixo.camada,
          // Pelo nome da faixa, não pela altura no `world`: a lista de camadas pode descer Anotações.
          ...nosDeTrabalho(FAIXAS_EDITOR, baseDaFaixa),
          // E o telhado de camada escolhida (fatia 3b), que mora num nó criado da mesma faixa.
          ...nosCriadosDasFaixas(pilha, ['telhadosContainer']),
          signalsLayer,
          laserLayer,
        ]
        const estavamVisiveis = camadasDeTrabalho.map((camada) => camada.visible)
        try {
          for (const camada of camadasDeTrabalho) camada.visible = false
          const { pixels } = app.renderer.extract.pixels({
            target: app.stage,
            frame: new Rectangle(pixel.x, pixel.y, 1, 1),
            resolution: 1,
            clearColor: EDITOR_BACKGROUND_COLOR,
          })
          return rgbaParaHex(pixels[0], pixels[1], pixels[2], pixels[3])
        } finally {
          camadasDeTrabalho.forEach((camada, i) => {
            camada.visible = estavamVisiveis[i]
          })
        }
      }
      const contaGotasGesture = createContaGotasGesture(lerCorDoPonto)
      const contaGotasArmado = () => useContaGotasStore.getState().donoId !== null
      /** Arma o laser pela tecla: nada é desenhado nem enviado até o botão esquerdo. */
      const activateLaserKey = () => {
        if (laserKeyTimer !== null) clearTimeout(laserKeyTimer)
        laserKeyTimer = null
        laserKeyTap = null
        useLaserStore.getState().setHeld(true)
      }
      /** Soltou L. Com `allowTap`, um toque curto sem mexer o mouse ainda seleciona a ferramenta Linha. */
      const releaseLaserKey = (allowTap: boolean) => {
        if (laserKeyTimer !== null) {
          clearTimeout(laserKeyTimer)
          laserKeyTimer = null
          const tap = laserKeyTap
          laserKeyTap = null
          const action = allowTap && tap !== null ? resolveShortcut(tap) : null
          if (action !== null) runShortcut(action)
          return
        }
        useLaserStore.getState().setHeld(false)
      }
      const onCanvasPointerLeave = () => {
        laserPointer = null
        // Fora do canvas o pincel de textura não está em lugar nenhum.
        anelDoPincelGraphics.clear()
        // A medida do Alt segurado vai até a peça sob o mouse: fora do canvas não há peça sob ele.
        hideAltMeasure()
        // A mira no chão: saiu do mapa (a Mesa da batalha em janela à parte), o lado volta ao firme (conserto de 09/12/2026).
        useMiraNoMapa.getState().soltarPonteiro()
      }
      el.addEventListener('pointerleave', onCanvasPointerLeave)
      // Alt+Tab com L ou o botão apertado: keyup/pointerup nunca chegam e o laser ficaria preso ligado.
      const onWindowBlur = () => {
        judgeGesture.cancel()
        noiseGesture.cancel()
        contaGotasGesture.cancel()
        laserGesture.cancel()
        releaseLaserKey(false)
      }
      window.addEventListener('blur', onWindowBlur)

      /**
       * "Exportar imagem": enquanto a cena é desenhada para o PNG, os redesenhos
       * leem ESTE mapa (já com as opções do diálogo aplicadas), sem seleção, e
       * a vista é o mapa inteiro. `null` fora da exportação — e a exportação é
       * síncrona do começo ao fim (ver `exportImage`), então nenhum quadro da
       * tela do mestre chega a ser pintado com ela.
       */
      // `paraJogadores`: a imagem sem "Incluir objetos só do mestre" (o telhado sai cheio, `paintTelhados`).
      let exportScene: { map: MapData; viewport: { left: number; top: number; right: number; bottom: number }; paraJogadores: boolean } | null = null
      /**
       * MINIATURA NO PINO (pedido de 09/12/2026, "Painel + pino do mestre"): no
       * mapa do mestre, o "!" com imagem mostra a imagem na cabeça
       * (`pixi/drawPins.ts`). Some no "Ver como jogador" e em qualquer imagem
       * exportada: o jogador não vê a imagem antes de abrir o pino. Cada
       * textura que chega pede UM repinte por quadro (trinta pinos carregando
       * juntos repintam uma vez), e a versão abre o portão da camada.
       */
      let versaoDasMiniaturas = 0
      let repinteDasMiniaturas: number | null = null
      const contextoDasConsultasDoMapa: ContextoDasConsultasDoMapa = {
        get exportScene() { return exportScene },
        get repinteDasMiniaturas() { return repinteDasMiniaturas }, set repinteDasMiniaturas(valor) { repinteDasMiniaturas = valor },
        get destroyed() { return destroyed },
        get versaoDasMiniaturas() { return versaoDasMiniaturas }, set versaoDasMiniaturas(valor) { versaoDasMiniaturas = valor },
        get redrawPins() { return redrawPins },
        get camera() { return camera },
        menuDoTokenRef,
        get clickSelectMap() { return clickSelectMap },
        get pinAt() { return pinAt },
        gestoDoMuroDeFogo,
        get applySnap() { return applySnap },
        get mode() { return mode }, set mode(valor) { mode = valor },
        get updateCursor() { return updateCursor },
        pilha,
        el,
        world,
      }
      const { miniaturasLigadas, miniaturasDosPinos, doPisoEmEdicao, pinosDaCena, aurasDasFormasDoMapaAgora, vidasDoMapa, pinosNoToque, tokenComMenuEm, objetoPrendeOCliqueDePor, comecarMuroDeFogo, tipoQueOCliquePoe, sceneState, atualizarPilha } = criarConsultasDoMapa(contextoDasConsultasDoMapa)

      const contextoDaGradeDoMapa: ContextoDaGradeDoMapa = {
        get exportScene() { return exportScene },
        get camera() { return camera },
        app,
        sceneState,
        gridGraphics,
        gridOutsideGraphics,
        get gridHasFloor() { return gridHasFloor }, set gridHasFloor(valor) { gridHasFloor = valor },
        get floorRenderer() { return floorRenderer },
        gridFloorMask,
        gridOutsideMask,
        calcularAlcance,
        batalhaLigadaRef,
        alcanceDoGolpe,
        alcanceDaBatalha,
        aurasDaBatalha,
        fiosDaBatalha,
        nomesDosLugares,
        gradeDaBatalha,
        mapBoundsGraphics,
        gridAlignOverlayGraphics,
      }
      const { computeViewport, redrawGrid, redrawGridMask, campoDaCena, redesenharAlcance, pararDeOuvirAMira, redesenharFios, redrawMapBounds, redrawGridAlignOverlay } = criarGradeDoMapa(contextoDaGradeDoMapa)
      /** Tarde e noite com tinta (Luz L4b): quem acende o mapa é o mapa de luz, e o halo de sempre some. */
      let luzesSemHalo = false

      const contextoDaPinturaDasFormas: ContextoDaPinturaDasFormas = {
        desenho,
        doorsGraphics,
        aoDescartarNo,
        wallsGraphics,
        caminhos,
        sceneState,
        app,
        pilha,
        get camera() { return camera },
        get luzesSemHalo() { return luzesSemHalo },
        get luzesPorNo() { return luzesPorNo },
        el,
        get regionsRenderer() { return regionsRenderer },
        regionLayers,
        get exportScene() { return exportScene },
        telhadosContainer,
        get telhadosRenderer() { return telhadosRenderer },
        contextoDoPiso,
        handlesGraphics,
        pinosDaCena,
        get pinosPorNo() { return pinosPorNo },
        get marksGraphics() { return marksGraphics },
        pinsContainer,
        get documentosGraphics() { return documentosGraphics },
        get selosDosObjetosDoMestre() { return selosDosObjetosDoMestre },
        floorGraphics,
        get redrawMapRaster() { return redrawMapRaster },
        pisoDoChao,
        terreno,
        get clearMapRaster() { return clearMapRaster },
        get floorRenderer() { return floorRenderer },
        floorSelectionGraphics,
      }
      const { animadorDePortas, paredesPorNo, paintWallsAndDoors, lightOccludersOf, paintLights, paintRegions, paintDrawings, paintStairs, roomRotateGesture, stairHandleGesture, cercaCurvaGesture, doorEndGesture, carimboAlcaGesture, papelGesture, seloGesture, paintEditHandles, papelEscolhidoNoPiso, seloAberto, selosDoPiso, seloEscolhidoNoPiso, paintPins, paintFloor, paintFloorSelection, paintMapLines } = criarPinturaDasFormas(contextoDaPinturaDasFormas)

      const contextoDaMontagemDasFormas: ContextoDaMontagemDasFormas = {
        sceneState,
        seloAberto,
        get exportScene() { return exportScene },
        miniaturasLigadas,
        get versaoDasMiniaturas() { return versaoDasMiniaturas },
        get camera() { return camera },
        app,
        roomRotateGesture,
        pilha,
        paintFloor,
        redrawGridMask,
        paintFloorSelection,
        paintMapLines,
        get redrawMapFrame() { return redrawMapFrame },
        paintRegions,
        perigosGraphics,
        paintDrawings,
        relevo,
        carimbos,
        texturas,
        hazardsGraphics,
        areaTriggersGraphics,
        faccoesGraphics,
        conveyorsGraphics,
        get roomNamesRenderer() { return roomNamesRenderer },
        roomNamesContainer,
        nomesDosLugares,
        paintWallsAndDoors,
        paintStairs,
        nuvens,
        paintLights,
        watchConesGraphics,
        patrolRoutesGraphics,
        get concealZonesRenderer() { return concealZonesRenderer },
        concealZonesContainer,
        paintPins,
        get textLabelsRenderer() { return textLabelsRenderer },
        textLabelsContainer,
        paintEditHandles,
        areaSelectionOutlineGraphics,
        floorSelectionGraphics,
        drawingsGraphics,
        secretDrawingsGraphics,
        pathsContainer,
        secretPathsContainer,
        relevoContainer,
        nomesDosLugaresContainer,
        nuvensContainer,
        lightsContainer,
        pinsContainer,
        handlesGraphics,
        get destroyed() { return destroyed },
        syncTextResolution,
        el,
        atualizarPilha,
        get redrawProps() { return redrawProps },
      }
      const { entradaDoRelevo, entradaDasTexturas, montagemDaCena, redrawShapeLayers, redrawShapes, redrawEditHandles, redrawPins } = criarMontagemDasFormas(contextoDaMontagemDasFormas)

      const contextoDasFichasNoMapa: ContextoDasFichasNoMapa = {
        get exportScene() { return exportScene },
        sceneState,
        vezTokenIdRef,
        judgeDoMapa,
        judgeRef,
        atualizarPilha,
        redrawShapes,
        get redrawProps() { return redrawProps },
        cenaAberta,
        pilha,
        campoDaCena,
        aurasDasFormasDoMapaAgora,
        get tokensRenderer() { return tokensRenderer },
        tokensContainer,
        get camera() { return camera },
        pinosDaCena,
        vidasDoMapa,
        fotoDaFormaRef,
        selosNasFichasRef,
        redesenharFios,
        redesenharAlcance,
        redrawShapeLayers,
        redrawEditHandles,
        syncTextResolution,
        fichaDoFantasmaRef,
        get fantasmaRenderer() { return fantasmaRenderer },
        fantasmaDeTesteRef,
      }
      const { redrawJudge, redrawTokens, redrawFantasma } = criarFichasNoMapa(contextoDasFichasNoMapa)

      const contextoDosRenderersDoMapa: ContextoDosRenderersDoMapa = {
        app,
        el,
        pisosNaVista,
        desenho,
        propsContainer,
        aoDescartarNo,
        sceneState,
        contextoDoPiso,
        get camera() { return camera },
        editingRoomRef,
        nomesDosLugares,
        miniaturasDosPinos,
        pinsContainer,
        lightsContainer,
        world,
        chaoMolhadoContainer,
        fantasmaDeTesteContainer,
        aguaDoMapa,
        cachoeiraDoMapa,
        get luzesSemHalo() { return luzesSemHalo }, set luzesSemHalo(valor) { luzesSemHalo = valor },
        paintLights,
        lightOccludersOf,
      }
      const { estrelasDosItens, propsRenderer, propsPorNo, textLabelsRenderer, angleIndicatorRenderer, measurementIndicatorRenderer, tokenDragDistanceRenderer, regionsRenderer, telhadosRenderer, roomNamesRenderer, concealZonesRenderer, pinosPorNo, marksGraphics, documentosGraphics, selosDosObjetosDoMestre, floorRenderer, lightsRenderer, luzesPorNo, mapaDeLuz, neblinaDoEditor, particulasDoMapa, tickMapaDeLuz } = criarRenderersDoMapa(contextoDosRenderersDoMapa)
      const contextoDaCenaDoMapa: ContextoDaCenaDoMapa = {
        mapRasterSprite,
        mapFrameContainer,
        desenho,
        app,
        fantasmaDeTesteContainer,
        redrawFantasmaRef,
        redrawFantasma,
        sceneState,
        propsPorNo,
        cenaAberta,
        get exportScene() { return exportScene },
        atualizarPilha,
        redrawShapes,
        get camera() { return camera },
        pilha,
        fogos,
        redrawEditHandles,
        backgroundSprite,
        get onBackgroundImageSizeChange() { return onBackgroundImageSizeChange },
        redrawGrid,
        redrawMapBounds,
        redrawTokens,
        pisoDeBaixo,
      }
      const { clearMapRaster, redrawMapRaster, redrawMapFrame, tokensRenderer, soltarImpactoDasFichas, fantasmaRenderer, dimensionLabelRenderer, hasDrawnFurniture, redrawProps, redrawBackground, redrawPisoDeBaixo, redrawScene } = criarCenaDoMapa(contextoDaCenaDoMapa)
      redrawGrid()
      redrawMapBounds()
      redrawShapes()
      redrawTokens()
      redrawProps()
      void redrawBackground()
      gridAlignOverlayRedrawRef.current = redrawGridAlignOverlay
      redrawGridAlignOverlay(gridAlignPreview)
      gradeDaBatalhaRedrawRef.current = (ligada) => gradeDaBatalha.definir(ligada, sceneState().map)
      redrawTokensRef.current = redrawTokens
      redrawJudgeRef.current = redrawJudge
      // A primeira leitura da fila é só a base: entrar no meio da batalha não reprisa a carta.
      judgeDoMapa.lerFila(gestoDoJudgeRef.current)
      lerFilaDoJudgeRef.current = (seq) => judgeDoMapa.lerFila(seq)

      const contextoDaImagemDaCena: ContextoDaImagemDaCena = {
        relevo,
        entradaDoRelevo,
        texturas,
        entradaDasTexturas,
        terreno,
        get destroyed() { return destroyed },
        montagemDaCena,
        syncTextResolution,
        get camera() { return camera }, set camera(valor) { camera = valor },
        mapBoundsGraphics,
        gridAlignOverlayGraphics,
        baseDaFaixa,
        telhadosContainer,
        pilha,
        signalsLayer,
        laserLayer,
        visaoDosJogadores,
        nuvensContainer,
        mapaDeLuz,
        neblinaDoEditor,
        chaoMolhadoContainer,
        aguaDoMapa,
        cachoeiraDoMapa,
        particulasDoMapa,
        backgroundSprite,
        telhadosRenderer,
        get exportScene() { return exportScene }, set exportScene(valor) { exportScene = valor },
        relevoContainer,
        world,
        roomNamesRenderer,
        tokensRenderer,
        nomesDosLugares,
        redrawScene,
        positionWorld,
        doPisoEmEdicao,
        app,
        onImageExporterChangeRef,
        roomNamesContainer,
        nomesDosLugaresContainer,
        textLabelsContainer,
        aoMudarFabricanteDeMiniaturaRef,
      }
      criarImagemDaCena(contextoDaImagemDaCena)
      // BATALHA F2 (S4): onde a ficha da cena aberta está na tela, pela câmera de agora. A
      // posição é a da store: a ficha do jogador que ainda desliza já responde no ponto final.
      const fichaNaTela = (tokenId: string): { x: number; y: number; raio: number } | null => {
        if (destroyed) return null
        const map = doPisoEmEdicao(useMapStore.getState().map)
        const token = visibleTokens(map.tokens, map.hiddenLayers).find((candidato) => candidato.id === tokenId)
        if (token === undefined) return null
        const caixa = app.canvas.getBoundingClientRect()
        return { x: caixa.left + camera.x + token.x * camera.scale, y: caixa.top + camera.y + token.y * camera.scale, raio: tokenRadiusOf(token, map.grid) * camera.scale }
      }
      consultaDaFichaRef.current = fichaNaTela
      onFichaNaTelaRef.current?.(fichaNaTela)
      // TERRENO ALTO: o relógio da folga da planta das fichas (`unsubscribeFichasDaPlanta`); a limpeza o cancela.
      let plantaDasFichasTimer: ReturnType<typeof setTimeout> | null = null
      const contextoDasReacoesDoMapa: ContextoDasReacoesDoMapa = {
        umaVezPorQuadro,
        redrawGrid,
        redrawMapBounds,
        app,
        get destroyed() { return destroyed },
        texturas,
        get camera() { return camera },
        fogos,
        judgeDoMapa,
        pisosNaVista,
        el,
        positionWorld,
        redrawShapes,
        hasDrawnFurniture,
        redrawProps,
        textResolutionTask,
        desenhoDoBarranco,
        gestoDoBarranco,
        desenhoDoAbismo,
        gestoDoAbismo,
        redrawPins,
        redrawEditHandles,
        paintRegions,
        paredesTortasGraphics,
        redrawShapeLayers,
        redrawTokens,
        redrawBackground,
        get redrawHover() { return redrawHover },
        redrawFantasma,
        applyCamera,
        desenho,
        tokensRenderer,
        roomNamesRenderer,
        nomesDosLugares,
        fantasmaRenderer,
        nuvens,
        sceneState,
        relevoContainer,
        carimbos,
        nuvensContainer,
        redrawScene,
        atualizarPilha,
        redrawPisoDeBaixo,
        get plantaDasFichasTimer() { return plantaDasFichasTimer }, set plantaDasFichasTimer(valor) { plantaDasFichasTimer = valor },
        straightenGhostGraphics,
      }
      const { unsubscribeGrid, containerResizeObserver, stopWatchingResolution, unsubscribeShapes, unsubscribeBarranco, unsubscribeAbismo, unsubscribeEscolhaDoAbismo, unsubscribeTravelLinks, unsubscribeSeloAberto, unsubscribePaginaDoSelo, unsubscribeBibliotecaDosDocumentos, unsubscribeMiniaturasComoJogador, unsubscribeDocumentoAberto, unsubscribePapelEscolhido, unsubscribeTelhados, unsubscribeParedesTortas, unsubscribeParedesTortasDoMapa, unsubscribeTerritorio, unsubscribePontoAberto, unsubscribeTokens, unsubscribeAwayTokens, unsubscribeCampo, unsubscribeContinente, unsubscribeDonos, unsubscribeOlharDoGuarda, unsubscribeVidaDasFichas, unsubscribeSistemas, unsubscribeCondicoesCriadas, unsubscribeProps, unsubscribeBackground, unsubscribeGridOffset, zoomDaRoda, glideDaCamera, soltarCameraDaBatalha, unsubscribeCameraScaleForWalls, unsubscribeHiddenLayersForTokensAndProps, unsubscribeVistaDosMoveis, unsubscribeEstiloDoMapa, unsubscribeCamadas, unsubscribePisoAtivo, unsubscribeAlturaDoPiso, unsubscribeFichasDaPlanta, straightenGhost, unsubscribeStraightenGhost } = ligarAsReacoesDoMapa(contextoDasReacoesDoMapa)
      let mode: ModoDoGesto = 'idle'
      // SINAL DE GESTO EM CURSO (análise de 18/11/2026): com o botão apertado num
      // arrasto, a store barra Ctrl+Z, Ctrl+Y, Delete, Ctrl+D e as setas — o
      // desfazer no meio do arrasto tirava a ação ANTERIOR e, ao soltar, o
      // arrasto empilhava o mapa de antes e zerava o refazer. Mover a vista
      // (`panning`) não mexe no mapa e não barra nada.
      const desligarSinalDeGesto = ligarSinalDeGesto(() => gestoMexeNoMapa(mode))
      let lastPoint = { x: 0, y: 0 }
      let draggingTokenId: string | null = null
      let draggingPinId: string | null = null
      /**
       * Distância entre a PONTA do pino e o ponto onde o dedo o pegou. Sem ela
       * o pino saltaria para debaixo do cursor no primeiro pointermove: a
       * pessoa quase sempre pega pela CABEÇA, que fica `PIN_HEAD_OFFSET` px de
       * mundo acima da ponta cravada (lib/pins.ts).
       */
      let pinDragOffset: Point | null = null
      /**
       * Pino de VIAGEM apertado com a Selecionar, em px de tela. Enquanto o
       * ponteiro não passa de `TRAVEL_CLICK_SLOP_PX`, o pino não se move; se o
       * botão sobe ali, o clique atravessa (`onTravelPin`). `moved` = o gesto
       * já virou arrasto e não atravessa mais.
       */
      let travelPress: { pinId: string; x: number; y: number; moved: boolean } | null = null
      let wallDraftStart: Point | null = null
      let regionDraftPoints: Point[] = []
      /**
       * As duas ferramentas que desenham canto a canto com `regionDraftPoints`:
       * Região e Sala livre. A Sala livre reusa o MESMO rascunho de propósito —
       * a prévia até o cursor, o Enter/duplo clique que fecha e o
       * Backspace/Ctrl+Z que tira o último canto já moram nele, e duas receitas
       * de "traçado ponto a ponto" divergiriam na primeira correção. O que
       * muda entre as duas é só o que NASCE no fim (ver `finishRegion`).
       */
      const usaTracadoPontoAPonto = (tool: DrawingTool): boolean => tool === 'region' || tool === 'roomFree'
      // Ferramenta Região: o pointerdown NÃO decide mais nada sozinho. Guarda
      // o ponto (snapado, para virar vértice; e bruto, para medir o arrasto) e
      // quem decide entre "um ponto do traçado" e "um retângulo inteiro" é o
      // pointerup, pela distância percorrida — mesmo padrão de decisão tardia
      // que a ferramenta Luz já usa (lightDraftRawStart/LIGHT_CLICK_THRESHOLD).
      // Antes, arrastar com a Região só deixava um pontinho no início e nada
      // ao soltar: 0 de 2 tentativas no passeio cego de 16/09/2026.
      let regionDraftStart: Point | null = null
      let regionDraftRawStart: Point | null = null
      let freehandDraftPoints: Point[] = []
      let lineDraftStart: Point | null = null
      let circleDraftCenter: Point | null = null
      let rectDraftStart: Point | null = null
      let ellipseDraftCenter: Point | null = null
      let polygonDraftPoints: Point[] = []
      /**
       * Caminho: os pontos já clicados da trilha em construção. Sem `mode`,
       * pelo mesmo motivo de `regionDraftPoints`/`polygonDraftPoints` — cada
       * clique é um pointerdown independente, e quem fecha é o duplo clique
       * ou o Enter.
       */
      let pathDraftPoints: Point[] = []
      // A guia do Caminho em curso (conferência guias-4e5): as candidatas e as
      // guias do último ponto clicado, refeitas a cada clique. O Caminho é
      // feito de cliques soltos, e o `draftGuide` dos outros desenhos morre no
      // pointerup de cada um. `null` fora de um Caminho.
      let pathGuide: DraftGuide | null = null
      let lightDraftCenter: Point | null = null
      // Ponto bruto (sem snap) do pointerdown da ferramenta Luz — usado SO para
      // medir dragDistance no pointerup. lightDraftCenter e sempre snapado (para
      // preview e para o centro final da luz); comparar worldPoint bruto do
      // pointerup contra um lightDraftCenter snapado inflava dragDistance em ate
      // ~metade da diagonal da celula, fazendo clique simples virar "arrasto".
      let lightDraftRawStart: Point | null = null
      let curveDraftPoints: Point[] = []
      let draggingCurveId: string | null = null
      let draggingCurvePointIndex = 0
      // `map` capturado no pointerdown de um arrasto de ponto ou corpo de
      // Curva, ANTES de qualquer mutação do gesto — usado só pra fechar um
      // Ctrl+Z único no pointerup/pointerupoutside (ver commitDragHistory no
      // mapStore). Fica null quando o "arrasto" na verdade começou com um
      // insertCurvePoint (midpoint), que já empurra seu próprio snapshot de
      // undo no pointerdown; nesse caso o gesto de arrastar o ponto recém-
      // inserido não deve gerar uma SEGUNDA entrada de histórico.
      let curveDragSnapshot: MapData | null = null
      // Alça de ponto-chave do traço do Pincel e do polígono (lib/pontosChave.ts).
      let draggingKeyPointDrawingId: string | null = null
      // Índice em `pontosChaveDoDesenho`, não em `points`.
      let draggingKeyPointIndex = 0
      // Mapa de quando o arrasto começou (já com o ponto novo, se veio da
      // bolinha vazada): cada pointermove recalcula a partir dele, senão o
      // peso suave do trecho se acumularia passo a passo.
      let keyPointDragBase: MapData | null = null
      // Mapa de ANTES do gesto, para o Ctrl+Z único no pointerup. `null` quando
      // o gesto começou criando o ponto: `insertDrawingKeyPoint` já foi o passo.
      let keyPointDragSnapshot: MapData | null = null
      // Alça menos ponteiro no pointerdown: a alça não pula para baixo do cursor.
      let keyPointGrabOffset: Point = { x: 0, y: 0 }
      // Polígono anda na grade e nas guias como o vértice da sala livre; o
      // traço do Pincel nasce sem grade e continua sem.
      let keyPointDragSnaps = false
      let roomDraftStart: Point | null = null
      // Ferramenta Token: ponto do clique. O campo de nome só abre no
      // pointerup — aberto no pointerdown, o mousedown seguinte no canvas
      // tirava o foco do campo e confirmava o nome sugerido na hora.
      let tokenPlacementPoint: Point | null = null
      // A5 — canto inicial (com snap) e ponto bruto do clique da Zona oculta.
      let concealDraftStart: Point | null = null
      let concealDraftRawStart: Point | null = null
      let polygonDraftCenter: Point | null = null
      let polygonDraftSides = ROOM_CIRCLE_SIDES
      let stairDraftStart: Point | null = null
      // Chão por peças: início do arrasto (retângulo/elipse/polígono) e os
      // pontos do corredor em construção — este sem `mode`, como
      // regionDraftPoints: cada clique é um pointerdown independente.
      let floorDraftStart: Point | null = null
      let corridorDraftPoints: Point[] = []
      // CAMINHO do Chão (CHÃO E CAMINHO, 12/11/2026): os mesmos pontos do corredor, mas o
      // botão apertado arrastando também traça; soltar depois de arrastar termina o caminho.
      let caminhoArrastando = false
      let caminhoPontosNoArrasto = 0
      // Estado do arrasto de canto de Sala retangular (resize) — mesmo padrão
      // de curveDragSnapshot/lightRadiusDragSnapshot: `roomCornerDragSnapshot`
      // é o `map` de ANTES do gesto (pointerdown), usado só pra fechar um
      // Ctrl+Z único no pointerup/pointerupoutside, já que os pointermoves do
      // meio usam resizeRoomCornerLive (sem histórico).
      let resizingRoomId: string | null = null
      let resizingCorner: RoomCorner | null = null
      let roomCornerDragSnapshot: MapData | null = null
      // Ponto inicial do arrasto da ferramenta "Medir" — régua efêmera, não
      // nasce entidade nenhuma. Independente de `mode` de propósito (mesmo
      // padrão de regionDraftPoints/polygonDraftPoints no fim do pointermove):
      // pointerdown/move/up checam `activeTool === 'measure'` direto.
      let measureDraftStart: Point | null = null
      // Onde a ficha ESTAVA quando o arrasto começou — a origem de "quantos
      // quadrados ela já andou". Guarda a posição da PEÇA, não a do ponteiro:
      // quem pega o disco pela borda não pode ver um quadrado a mais.
      let tokenDragOrigin: Point | null = null
      // MAPA DE CONTINENTE: de onde o ponteiro pegou o pino (ficha − ponteiro,
      // em mundo). O pino se pega pela cabeça, bem acima do ponto da ficha; sem
      // isto o pé pulava para baixo do ponteiro no primeiro passo. Disco segue
      // centrado no ponteiro, como sempre: `{0, 0}`.
      let tokenDragPegada: Point = { x: 0, y: 0 }
      // Último rótulo+ponto já desenhados, para o pointermove não remexer em
      // Graphics/Text quando o snap devolve a mesma célula — arrastar ficha é
      // o gesto mais usado do app e a maioria dos moves não muda nada aqui.
      let tokenDragLastShown: string | null = null
      // A ficha deste arrasto já saiu da célula de origem e foi levantada da
      // mesa (`tokensRenderer.levantar`). Clique sem arrasto nunca levanta:
      // selecionar uma ficha é a ação mais frequente do mapa e não pulsa.
      let tokenDragLifted = false
      let draggingWallPointId: string | null = null
      let draggingWallPointIndex: 0 | 1 = 0
      let draggingRegionId: string | null = null
      let draggingRegionPointIndex = 0
      // Arrasto de ponta de parede e de vértice de sala (17/11/2026): o `map`
      // de ANTES do gesto, para fechar UM Ctrl+Z no pointerup — os pointermoves
      // usam `updateWallPointLive`/`updateRegionPointLive`, sem histórico. Fica
      // `null` quando o gesto começou criando o vértice (o `insertRegionPoint`
      // já é o passo). `pointDragAnchors`: de onde o traço puxado sai — a outra
      // ponta da parede, ou os dois vizinhos do vértice —, parados o gesto inteiro.
      let pointDragSnapshot: MapData | null = null
      let pointDragAnchors: Point[] = []
      let draggingWallBodyId: string | null = null
      let draggingRegionBodyId: string | null = null
      // Alt+arrastar de Sala: id da sala original da cópia arrastada (senão `null`).
      let altDragRegionSource: string | null = null
      // Alt+arrastar armado no pointerdown e ainda sem cópia (`PendingAltClone`). `null` fora disso.
      let pendingAltClone: PendingAltClone | null = null
      // Arrasto de corpo com guias (pedido 3): sala, parede, escada, desenho,
      // objeto, chão e seleção de vários. `null` fora do gesto.
      let bodyGuideDrag: BodyGuideDrag | null = null
      // Arrasto de ponto com guias (ponta, vértice, ficha): as candidatas do
      // gesto, montadas no pointerdown. Vazia fora do gesto.
      let pointGuideBoxes: AreaBounds[] = []
      // Desenho com guias (fatia 4): as candidatas do traço em curso e as
      // guias do ponto de partida. `null` fora de um desenho.
      let draftGuide: DraftGuide | null = null
      // O que a camada das guias mostra agora (guias e vãos), e em que zoom (ver `showGuides`).
      let guidesShown: GuideOverlay = { guides: [], gaps: [] }
      let guidesShownScale = 0
      // A medida do Alt segurado (fatia 5) usa a MESMA camada e os mesmos números
      // das guias: as duas nunca estão na tela juntas, porque a medida só existe
      // com o canvas parado e o clique que começa um gesto a cancela. `null` =
      // a camada não está com a medida (ver `refreshAltMeasure`).
      let altMeasureShown: AltMeasure | null = null
      let altMeasureShownScale = 0
      let draggingLineId: string | null = null
      let draggingLinePointIndex: 0 | 1 = 0
      let draggingLightId: string | null = null
      // `map` capturado no pointerdown do arrasto da alça de raio da Luz, ANTES
      // da mutação — mesmo padrão de curveDragSnapshot acima, pra fechar o
      // gesto inteiro (pointermove usa updateLightRadiusLive, sem histórico)
      // num Ctrl+Z só no pointerup/pointerupoutside.
      let lightRadiusDragSnapshot: MapData | null = null
      // B3 (bug3 "mover e redimensionar") — resize por canto, mesmo padrão de
      // roomCornerDragSnapshot acima: snapshot de ANTES do gesto, pra fechar
      // um Ctrl+Z só no pointerup/pointerupoutside (pointermove usa as
      // variantes *Live, sem histórico).
      let resizingDrawingId: string | null = null
      let resizingDrawingCorner: Corner | null = null
      let resizingDrawingSnapshot: MapData | null = null
      let resizingTokenId: string | null = null
      let resizingTokenSnapshot: MapData | null = null
      let resizingPropId: string | null = null
      let resizingPropCorner: Corner | null = null
      let resizingPropSnapshot: MapData | null = null
      // N3 "ferramenta de seleção de área" — ponto inicial do marquee
      // (coordenadas de mundo), e o snapshot do arrasto do grupo já fechado,
      // mesmo padrão de roomCornerDragSnapshot (o passo é do `bodyGuideDrag`).
      let areaMarqueeStart: Point | null = null
      // Peça sob o cursor quando o laço abriu com Ctrl em cima dela: um
      // Ctrl+clique parado a seleciona, como o clique comum (pointerup).
      let areaMarqueeClickItem: SelectionItem | null = null
      // A ficha sob o aperto com Ctrl (`ctrlPressPicksToken`): o gesto nasce
      // laço, e o clique parado segue sendo dele; passada a folga de arrasto
      // vira o arrasto DESTA ficha, que atravessa parede. `pegouEm` é o ponto
      // de mundo do aperto, para a pegada do pino.
      let ctrlTokenPress: { tokenId: string; pressScreen: Point; pegouEm: Point } | null = null
      let areaSelectionDragBefore: MapData | null = null
      // A4 — arrasto do nome da Sala (`rotuloDaSalaNoEditor.ts`): preso à sala, um Ctrl+Z por arrasto.
      const arrastoDoRotulo = criarArrastoDoRotulo()

      // Onda 1, item 3 (Frente F, "rede de segurança do undo") — snapshot de
      // ANTES do gesto pra fechar mover-corpo de Token/Prop/Wall/Region/
      // Stair/Drawing num Ctrl+Z só, mesmo padrão de curveDragSnapshot/
      // roomCornerDragSnapshot acima. `bodyDragSnapshot` é COMPARTILHADO
      // pelos modos `dragging-{wall,region,stair,line,floor}-body` — espelha
      // `bodyGuideDrag`, que o arquivo já compartilha entre eles.
      let tokenDragSnapshot: MapData | null = null
      let propDragSnapshot: MapData | null = null
      let bodyDragSnapshot: MapData | null = null
      let pinDragSnapshot: MapData | null = null

      // Onda 1, item 1 (cursor vivo) — estado de hover em `mode === 'idle'`,
      // recalculado a cada pointermove ocioso (ver `resolveHoverAtIdle`
      // abaixo). Item 8 (pan universal) — Espaço pressionado, maior
      // prioridade que qualquer ferramenta/hover.
      let hoverKind: HoverKind = 'none'
      let hoverCorner: ResizeCorner | null = null
      // Onda 2, item 15 (Frente B) — entidade (kind+id) sob o cursor em
      // `mode === 'idle'`, `null` fora dela ou quando já é a seleção atual.
      let hoverTarget: HoverTarget | null = null
      /**
       * Onde o hover ocioso caiu dentro da caixa de uma seleção de vários
       * ('area-selection': o clique ali arrasta o grupo, e o hover não aponta
       * peça nenhuma). Só a medida do Alt olha por baixo desse atalho
       * (`altMeasureTarget`), e só quando mede: guardar o ponto, e não a peça,
       * poupa o hit-test a quem não segura o Alt. Zerado junto com
       * `hoverTarget`, nos mesmos lugares: hover que não vale mais não mede.
       */
      let hoverGroupPoint: Point | null = null
      /**
       * O anel de hover no alvo de agora, com a espessura do zoom de agora (px
       * de tela, `drawHover`). Chamado no pointermove ocioso e quando a
       * geometria que depende da escala é refeita: a roda não dispara
       * pointermove, e sem isto o anel ficaria com a espessura do zoom antigo
       * até o mouse se mexer.
       */
      const redrawHover = () => {
        const map = doPisoEmEdicao(useMapStore.getState().map)
        drawHover(hoverGraphics, map, hoverTarget, camera.scale, pinosNoToque(map))
        // CAMPO DE BATALHA: a vida da ficha sob o mouse aparece (na batalha, só na hora).
        tokensRenderer.mostrarVidaDe?.(hoverTarget?.kind === 'token' ? hoverTarget.id : null)
      }
      let spaceHeld = false
      // 17/09/2026 — a pessoa já moveu a vista pelo botão do meio ou por
      // Espaço+arrastar pelo menos uma vez nesta sessão do canvas. A dica
      // dentro do marquee ("Espaço ou botão do meio move a vista") existe
      // porque o arrasto no vazio deixou de panar; quem já achou o caminho
      // não precisa mais dela, e dica que insiste depois de aprendida vira
      // ruído em cima do próprio gesto.
      let panPathLearned = false

      /**
       * RÓTULO RECÉM-CRIADO RECEBENDO O TECLADO (achado 2 do passeio de
       * 20/09/2026; jornada `texto-recebe-o-que-se-digita`). Com a ferramenta
       * Texto, clicar no mapa criava um rótulo escrito "Rótulo" e NADA ligava
       * o teclado a ele: cada letra caía em `resolveShortcut` e virava atalho
       * de ferramenta (S=Escada, A=Polígono). Quem digitava `SAIDA` escrevia
       * nada e trocava de ferramenta quatro vezes, sem aviso nenhum.
       *
       * A trava mora AQUI e não em `lib/keymap.ts` de propósito: a guarda de
       * lá (`isEditableTarget`) só reconhece INPUT/TEXTAREA/SELECT, e o rótulo
       * é um `PIXI.Text` desenhado no canvas, não um campo do DOM. Quem sabe
       * que existe um rótulo em edição é este módulo — e só enquanto ele
       * souber disso a letra deixa de ser atalho. Fora da edição
       * (`textEditingId === null`, o estado normal), nada muda: a tecla segue
       * exatamente o mesmo caminho de antes.
       */
      let textEditingId: string | null = null
      /**
       * O conteúdo com que o rótulo nasceu ("Rótulo") ainda está inteiro
       * "selecionado": a próxima letra o SUBSTITUI, em vez de se somar a ele.
       * É a convenção de Excalidraw e Figma — quem crava e digita `SAIDA`
       * termina com `SAIDA`, não com `RótuloSAIDA`.
       */
      let textEditingReplacesAll = false
      const contextoDoApoioDoGesto: ContextoDoApoioDoGesto = {
        get textEditingId() { return textEditingId }, set textEditingId(valor) { textEditingId = valor },
        get textEditingReplacesAll() { return textEditingReplacesAll }, set textEditingReplacesAll(valor) { textEditingReplacesAll = valor },
        get camera() { return camera },
        get bodyGuideDrag() { return bodyGuideDrag }, set bodyGuideDrag(valor) { bodyGuideDrag = valor },
        get pendingAltClone() { return pendingAltClone }, set pendingAltClone(valor) { pendingAltClone = valor },
      }
      const { endTextEditing, handleTextEditingKey, toWorldPoint, direitoApagaBlocos, snapLigado, applySnap, startPieceDrag, startAltCloneOnceDragging } = criarApoioDoGesto(contextoDoApoioDoGesto)
      const contextoDasGuias: ContextoDasGuias = {
        app,
        angleIndicatorContainer,
        guidesGraphics,
        tracosRetosGraphics,
        guideLabels,
        get camera() { return camera },
        get laserPointer() { return laserPointer },
        doPisoEmEdicao,
        pinosNoToque,
        computeViewport,
        angleIndicatorRenderer,
        get mode() { return mode },
        get pointDragSnapshot() { return pointDragSnapshot }, set pointDragSnapshot(valor) { pointDragSnapshot = valor },
        get pointDragAnchors() { return pointDragAnchors }, set pointDragAnchors(valor) { pointDragAnchors = valor },
        get bodyGuideDrag() { return bodyGuideDrag }, set bodyGuideDrag(valor) { bodyGuideDrag = valor },
        get pointGuideBoxes() { return pointGuideBoxes }, set pointGuideBoxes(valor) { pointGuideBoxes = valor },
        get draftGuide() { return draftGuide }, set draftGuide(valor) { draftGuide = valor },
        get guidesShown() { return guidesShown }, set guidesShown(valor) { guidesShown = valor },
        get guidesShownScale() { return guidesShownScale }, set guidesShownScale(valor) { guidesShownScale = valor },
        get altMeasureShown() { return altMeasureShown }, set altMeasureShown(valor) { altMeasureShown = valor },
        get altMeasureShownScale() { return altMeasureShownScale }, set altMeasureShownScale(valor) { altMeasureShownScale = valor },
        get hoverTarget() { return hoverTarget },
        get hoverGroupPoint() { return hoverGroupPoint },
        applySnap,
      }
      const { showGuides, endGuides, hideAltMeasure, refreshAltMeasure, pararDeOuvirOAlt, guideReach, moveBodyWithGuides, startRoomGuideDrag, startWallGuideDrag, startStairGuideDrag, startDrawingGuideDrag, startPropGuideDrag, startFloorGuideDrag, startSelectionGuideDrag, startPointGuides, startTokenGuides, pointWithGuides, pontoComGrude, pontaComGuiaEGrude, strokeLabel, mostrarPontaPuxada, esconderPontaPuxada, fecharArrastoDePonta } = criarGuiasDoArrasto(contextoDasGuias)
      const contextoDoPassoDaFicha: ContextoDoPassoDaFicha = {
        angleIndicatorContainer,
        areaMarqueeGraphics,
        marqueeHint,
        syncTextResolution,
        get laserPointer() { return laserPointer },
        pinosDaCena,
        tokenDragDistanceRenderer,
        tokensRenderer,
        get mode() { return mode }, set mode(valor) { mode = valor },
        get draggingTokenId() { return draggingTokenId }, set draggingTokenId(valor) { draggingTokenId = valor },
        get tokenDragOrigin() { return tokenDragOrigin }, set tokenDragOrigin(valor) { tokenDragOrigin = valor },
        get tokenDragPegada() { return tokenDragPegada }, set tokenDragPegada(valor) { tokenDragPegada = valor },
        get tokenDragLastShown() { return tokenDragLastShown }, set tokenDragLastShown(valor) { tokenDragLastShown = valor },
        get tokenDragLifted() { return tokenDragLifted }, set tokenDragLifted(valor) { tokenDragLifted = valor },
        get pendingAltClone() { return pendingAltClone },
        get areaMarqueeStart() { return areaMarqueeStart }, set areaMarqueeStart(valor) { areaMarqueeStart = valor },
        get areaMarqueeClickItem() { return areaMarqueeClickItem }, set areaMarqueeClickItem(valor) { areaMarqueeClickItem = valor },
        get tokenDragSnapshot() { return tokenDragSnapshot }, set tokenDragSnapshot(valor) { tokenDragSnapshot = valor },
        applySnap,
        startTokenGuides,
        pointWithGuides,
        get updateCursor() { return updateCursor },
      }
      const { passoDoArrastoDaFicha, refazerPassoDaFichaPeloTeclado, pegarFichaDoApertoComCtrl } = criarPassoDaFicha(contextoDoPassoDaFicha)

      /**
       * Começa o arrasto de uma alça de ponto-chave (traço do Pincel, polígono).
       * `snapshot` é o mapa de antes do gesto, ou `null` quando o gesto começou
       * criando o ponto pela bolinha vazada (a criação já foi o passo de
       * desfazer). A base do arrasto é o mapa da store AGORA — depois da criação.
       */
      const startKeyPointDrag = (drawing: DesenhoPorPontos, chave: number, alca: Point, pegouEm: Point, snapshot: MapData | null): void => {
        mode = 'dragging-drawing-key-point'
        draggingKeyPointDrawingId = drawing.id
        draggingKeyPointIndex = chave
        keyPointDragBase = useMapStore.getState().map
        keyPointDragSnapshot = snapshot
        keyPointGrabOffset = { x: alca.x - pegouEm.x, y: alca.y - pegouEm.y }
        keyPointDragSnaps = drawing.kind === 'polygon'
        if (keyPointDragSnaps) pointGuideBoxes = startPointGuides({ drawings: [drawing.id] }, 'wall-ends')
      }
      const contextoDoRascunhoComGuia: ContextoDoRascunhoComGuia = {
        get camera() { return camera },
        doPisoEmEdicao,
        get draftGuide() { return draftGuide }, set draftGuide(valor) { draftGuide = valor },
        applySnap,
        showGuides,
        guideReach,
        pontoComGrude,
      }
      const { vertexMagnetTolerance, draftGuideMode, drawingGuideBoxes, startStrokeDraft, startShapeDraft, draftPointWithGuides, strokeDraftEnd, shapeDraftEnd, showDraftGuides, addRoomWithNesting } = criarRascunhoComGuia(contextoDoRascunhoComGuia)
      const contextoDoAlvoDoClique: ContextoDoAlvoDoClique = {
        get camera() { return camera },
        doPisoEmEdicao,
        pinosNoToque,
        selosDoPiso,
        get mode() { return mode }, set mode(valor) { mode = valor },
        get draggingPinId() { return draggingPinId }, set draggingPinId(valor) { draggingPinId = valor },
        get pinDragOffset() { return pinDragOffset }, set pinDragOffset(valor) { pinDragOffset = valor },
        get pinDragSnapshot() { return pinDragSnapshot }, set pinDragSnapshot(valor) { pinDragSnapshot = valor },
      }
      const { hitTestMap, seloAt, papelAt, marcarDesafioNoClique, marcarPapelNoClique, pinAt, abrirETalvezArrastarPino, itemDoTerrenoNoClique, clickSelectMap, selectionOnClick } = criarAlvoDoClique(contextoDoAlvoDoClique)
      const contextoDaBorracha: ContextoDaBorracha = {
        doPisoEmEdicao,
        pinosNoToque,
        hitTestMap,
        get passadaDaBorracha() { return passadaDaBorracha },
        get floorHitAt() { return floorHitAt },
      }
      const { eraseAt } = criarBorracha(contextoDaBorracha)

      // BORRACHA (`passadaDaBorracha.ts`): uma passada = um Ctrl+Z; o corte no ponto é o `eraseAt` acima.
      const passadaDaBorracha = criarPassadaDaBorracha({ apagar: (ponto) => eraseAt(ponto) })

      /** Mostra o aviso de um gesto, se ele já não estiver na tela. */
      const avisarSemRepetir = (texto: string) => {
        const toasts = useToastStore.getState()
        if (!toasts.toasts.some((toast) => toast.text === texto)) toasts.push('instrucao', texto)
      }

      // PINCEL DE REVELAR e PENHASCO (`pinceisNoEditor.ts`): o traço em curso fica no gesto e só vira mapa ao soltar.
      const gestoDoPincelDeRevelar = criarGestoDoPincelDeRevelar({ rascunho: draftGraphics, avisar: avisarSemRepetir })
      const gestoDoPenhasco = criarGestoDoPenhasco({ rascunho: draftGraphics, avisar: avisarSemRepetir })

      /**
       * Anel do pincel de Texturas: o tamanho do pincel em volta do ponteiro,
       * escuro por fora e claro por dentro (lê-se na neve e na floresta). Some
       * com o balde (que não tem tamanho) e fora da ferramenta.
       */
      const desenharAnelDoPincel = (centro: Point | null) => {
        anelDoPincelGraphics.clear()
        if (centro === null) return
        const { activeTool, texturaModo, texturaTamanho, carimboLargura, carimboModo, map } = useMapStore.getState()
        // Carimbos: o anel é a largura do spray (e da borracha) — onde os objetos vão cair. No Traço os
        // objetos caem no caminho da mão, sem largura: o anel só aparece na borracha do Alt, durante o gesto.
        const apagandoNoTraco = mode === 'painting-carimbo' && gestoDoCarimbo.semSpray()
        const raio =
          activeTool === 'carimbos'
            ? carimboModo === 'traco' && !apagandoNoTraco
              ? null
              : raioDoSpray(unidadeDoRelevo(map), carimboLargura)
            : activeTool === 'texturas' && texturaModo !== 'balde'
              ? raioDoPincelDeTextura(unidadeDoRelevo(map), texturaTamanho)
              : activeTool === 'neblina'
                ? raioDoPincelDeNeblina(map, usePincelDaNeblina.getState().tamanho)
                : activeTool === 'agua'
                  ? // Água: o pincel da escolhida (Mais/Menos água, areia); sem pincel, as bolinhas, sem anel.
                    gestoDaAgua.raioDoPincel()
                  : activeTool === 'abismo'
                    ? // Abismo: o pincel que cava (e tapa com Alt); no Contornar, sem anel.
                      gestoDoAbismo.raioDoPincel()
                    : null
        if (raio === null) return
        const px = 1 / camera.scale
        anelDoPincelGraphics.circle(centro.x, centro.y, raio).stroke({ width: 3 * px, color: 0x000000, alpha: 0.4 })
        anelDoPincelGraphics.circle(centro.x, centro.y, raio).stroke({ width: 1.25 * px, color: 0xffffff, alpha: 0.85 })
      }

      // TEXTURAS (`pinceisNoEditor.ts`): a pincelada (ou o balde); o anel do pincel segue a mão.
      const gestoDaTextura = criarGestoDaTextura({
        rascunho: draftGraphics,
        avisar: avisarSemRepetir,
        ladrilhoParaPrevia: (id, importadas) => texturas.ladrilhoParaPrevia(id, importadas),
        anel: (p) => desenharAnelDoPincel(p),
      })
      // CARIMBOS (`carimboNoEditor.ts`): o clique, o spray, o traço ou a borracha; a prévia mora no renderer dos carimbos.
      const gestoDoCarimbo = criarGestoDoCarimbo({
        previa: { mostrar: (novos, apagando, importados) => carimbos.mostrarPrevia(novos, apagando, importados), limpar: () => carimbos.limparPrevia() },
        doPiso: doPisoEmEdicao,
        anel: (p) => desenharAnelDoPincel(p),
        avisar: avisarSemRepetir,
      })
      // PINCEL DE BLOCOS do Chão (`blocosNoEditor.ts`): as células do traço só viram mapa ao soltar.
      const gestoDosBlocos = criarGestoDosBlocos({ rascunho: draftGraphics })

      /**
       * Chão fica por baixo de tudo: só vira alvo de clique quando nada acima
       * dele (`findSelectableAt`) foi acertado. Camada/hidden/locked já são
       * tratados em `findFloorPieceAt`.
       */
      const floorHitAt = (map: MapData, point: Point): SelectableHit | null => {
        const pisoAtivo = useMapStore.getState().pisoAtivo
        // ABISMO: a boca é um buraco no chão; o clique nela é do abismo (`itemDoTerrenoNoClique`), não da peça de baixo.
        // Vale para o contornado e para o pintado por pincel (a ilha dele é chão: o clique nela é da peça).
        if (abismoNoPonto(abismosDoMapa(map), pisoAtivo, point) !== null) return null
        // Só o chão do piso em edição: a peça do térreo não se vê do 1º piso.
        const piece = pecaDeChaoNoPiso(map, pisoAtivo, point)
        return piece ? { kind: 'floor', id: piece.id, draggable: true } : null
      }
      const contextoDosRascunhos: ContextoDosRascunhos = {
        onRoomCreatedRef,
        openNameEditor,
        hoverGraphics,
        draftGraphics,
        gestoDoBarranco,
        gestoDoAbismo,
        gestoDaNeblina,
        gestoDaAgua,
        gestoDoMuroDeFogo,
        anelDoPincelGraphics,
        angleIndicatorContainer,
        get camera() { return camera },
        computeViewport,
        angleIndicatorRenderer,
        measurementIndicatorRenderer,
        tokenDragDistanceRenderer,
        dimensionLabelRenderer,
        get mode() { return mode }, set mode(valor) { mode = valor },
        get wallDraftStart() { return wallDraftStart }, set wallDraftStart(valor) { wallDraftStart = valor },
        get regionDraftPoints() { return regionDraftPoints }, set regionDraftPoints(valor) { regionDraftPoints = valor },
        usaTracadoPontoAPonto,
        get regionDraftStart() { return regionDraftStart }, set regionDraftStart(valor) { regionDraftStart = valor },
        get regionDraftRawStart() { return regionDraftRawStart }, set regionDraftRawStart(valor) { regionDraftRawStart = valor },
        get freehandDraftPoints() { return freehandDraftPoints }, set freehandDraftPoints(valor) { freehandDraftPoints = valor },
        get lineDraftStart() { return lineDraftStart }, set lineDraftStart(valor) { lineDraftStart = valor },
        get circleDraftCenter() { return circleDraftCenter }, set circleDraftCenter(valor) { circleDraftCenter = valor },
        get rectDraftStart() { return rectDraftStart }, set rectDraftStart(valor) { rectDraftStart = valor },
        get ellipseDraftCenter() { return ellipseDraftCenter }, set ellipseDraftCenter(valor) { ellipseDraftCenter = valor },
        get polygonDraftPoints() { return polygonDraftPoints }, set polygonDraftPoints(valor) { polygonDraftPoints = valor },
        get pathDraftPoints() { return pathDraftPoints }, set pathDraftPoints(valor) { pathDraftPoints = valor },
        get pathGuide() { return pathGuide }, set pathGuide(valor) { pathGuide = valor },
        get lightDraftCenter() { return lightDraftCenter }, set lightDraftCenter(valor) { lightDraftCenter = valor },
        get lightDraftRawStart() { return lightDraftRawStart }, set lightDraftRawStart(valor) { lightDraftRawStart = valor },
        get curveDraftPoints() { return curveDraftPoints }, set curveDraftPoints(valor) { curveDraftPoints = valor },
        get roomDraftStart() { return roomDraftStart }, set roomDraftStart(valor) { roomDraftStart = valor },
        get concealDraftStart() { return concealDraftStart }, set concealDraftStart(valor) { concealDraftStart = valor },
        get concealDraftRawStart() { return concealDraftRawStart }, set concealDraftRawStart(valor) { concealDraftRawStart = valor },
        get polygonDraftCenter() { return polygonDraftCenter }, set polygonDraftCenter(valor) { polygonDraftCenter = valor },
        get stairDraftStart() { return stairDraftStart }, set stairDraftStart(valor) { stairDraftStart = valor },
        get floorDraftStart() { return floorDraftStart }, set floorDraftStart(valor) { floorDraftStart = valor },
        get corridorDraftPoints() { return corridorDraftPoints }, set corridorDraftPoints(valor) { corridorDraftPoints = valor },
        get caminhoArrastando() { return caminhoArrastando }, set caminhoArrastando(valor) { caminhoArrastando = valor },
        get caminhoPontosNoArrasto() { return caminhoPontosNoArrasto }, set caminhoPontosNoArrasto(valor) { caminhoPontosNoArrasto = valor },
        get measureDraftStart() { return measureDraftStart }, set measureDraftStart(valor) { measureDraftStart = valor },
        get tokenDragOrigin() { return tokenDragOrigin }, set tokenDragOrigin(valor) { tokenDragOrigin = valor },
        get tokenDragLastShown() { return tokenDragLastShown }, set tokenDragLastShown(valor) { tokenDragLastShown = valor },
        get draftGuide() { return draftGuide },
        get hoverTarget() { return hoverTarget }, set hoverTarget(valor) { hoverTarget = valor },
        get hoverGroupPoint() { return hoverGroupPoint }, set hoverGroupPoint(valor) { hoverGroupPoint = valor },
        applySnap,
        showGuides,
        endGuides,
        pontoComGrude,
        strokeLabel,
        mostrarPontaPuxada,
        esconderPontaPuxada,
        vertexMagnetTolerance,
        draftGuideMode,
        drawingGuideBoxes,
        addRoomWithNesting,
        gestoDoPincelDeRevelar,
        gestoDoPenhasco,
        gestoDaTextura,
        gestoDoCarimbo,
        gestoDosBlocos,
      }
      const { clearDrafts, floorDraftFromDrag, encherAreaFechada, drawCorridorDraft, acrescentarAoCaminho, finishRegion, commitRegion, finishCorridor, finishPolygon, finishPath, drawPathPreview, addPathPoint, showPathPreview, forgetLastPathPoint, drawRegionDraftPreview, cantoDoTracado, mostrarPreviaDoTracado, hasPointDraft, fazTracadoPontoAPonto, fecharTracadoPontoAPonto } = criarRascunhosDoTracado(contextoDosRascunhos)

      /**
       * O último toque SOLTO sobre o canvas com uma ferramenta de traçado
       * ponto a ponto na mão: onde ele caiu (px de tela) e quando o botão
       * subiu. É contra ele que o toque seguinte se mede para virar, ou não,
       * um fechamento — ver `FECHAMENTO_DOIS_TOQUES_JANELA_MS`.
       */
      let ultimoToqueDoTracado: { x: number; y: number; soltoEmMs: number } | null = null

      /**
       * Quando o gesto de dois toques fechou a forma pela última vez. O
       * `dblclick` do navegador chega LOGO DEPOIS do segundo toque (a janela
       * dele, ~500 ms, cabe inteira dentro da nossa) e não pode repetir o
       * fechamento nem descartar o rascunho que a pessoa já começou a seguir.
       * O evento nativo continua ligado de propósito: é a rede de segurança
       * para o caso de o gesto daqui não reconhecer o toque.
       */
      let fechadoPorDoisToquesEmMs = Number.NEGATIVE_INFINITY

      /**
       * Este `pointerdown` é o SEGUNDO toque de um duplo clique no mesmo
       * ponto? Mesma pergunta que o sistema operacional faz — pausa curta E
       * mesmo lugar —, só que com a régua do Windows em vez da do Chromium.
       */
      const contextoDoCursorERascunho: ContextoDoCursorERascunho = {
        get ultimoToqueDoTracado() { return ultimoToqueDoTracado },
        get laserPointer() { return laserPointer },
        applySnap,
        get draftGraphics() { return draftGraphics },
        get regionDraftPoints() { return regionDraftPoints }, set regionDraftPoints(valor) { regionDraftPoints = valor },
        drawRegionDraftPreview,
        esconderPontaPuxada,
        get polygonDraftPoints() { return polygonDraftPoints }, set polygonDraftPoints(valor) { polygonDraftPoints = valor },
        get pathDraftPoints() { return pathDraftPoints }, set pathDraftPoints(valor) { pathDraftPoints = valor },
        drawPathPreview,
        forgetLastPathPoint,
        get corridorDraftPoints() { return corridorDraftPoints }, set corridorDraftPoints(valor) { corridorDraftPoints = valor },
        drawCorridorDraft,
        get gestoDaAgua() { return gestoDaAgua },
        get gestoDoMuroDeFogo() { return gestoDoMuroDeFogo },
        contaGotasArmado,
        get mode() { return mode },
        get spaceHeld() { return spaceHeld },
        el,
        get hoverKind() { return hoverKind },
        get hoverCorner() { return hoverCorner },
        get hoverGraphics() { return hoverGraphics },
        get hoverTarget() { return hoverTarget }, set hoverTarget(valor) { hoverTarget = valor },
        get hoverGroupPoint() { return hoverGroupPoint }, set hoverGroupPoint(valor) { hoverGroupPoint = valor },
        papelEscolhidoNoPiso,
        get camera() { return camera },
        seloEscolhidoNoPiso,
        papelAt,
        seloAt,
        pinosNoToque,
        clearDrafts,
        endTextEditing,
        redrawShapes,
        finishCorridor,
        hasPointDraft,
      }
      const {
        eSegundoToqueNoMesmoPonto, undoDraftPoint, updateCursor, unsubscribeLaserCursor, unsubscribeNoiseCursor,
        unsubscribeContaGotasCursor, resolveHoverAtIdle, unsubscribeActiveTool, unsubscribeFloorShape,
        unsubscribeCenaDoRascunho, unsubscribePisoDoRascunho,
      } = criarCursorERascunho(contextoDoCursorERascunho)

      // As alças da seleção única moram em `canvas/ponteiro/alcasDaSelecao.ts` (Fase 3 da arrumação).
      // O estado do gesto que elas armam continua aqui; o contexto o expõe por get/set.
      const alcasDaSelecao: ContextoDasAlcas = {
        get mode() { return mode }, set mode(valor) { mode = valor },
        get resizingDrawingId() { return resizingDrawingId }, set resizingDrawingId(valor) { resizingDrawingId = valor },
        get resizingDrawingCorner() { return resizingDrawingCorner }, set resizingDrawingCorner(valor) { resizingDrawingCorner = valor },
        get resizingDrawingSnapshot() { return resizingDrawingSnapshot }, set resizingDrawingSnapshot(valor) { resizingDrawingSnapshot = valor },
        get draggingCurveId() { return draggingCurveId }, set draggingCurveId(valor) { draggingCurveId = valor },
        get draggingCurvePointIndex() { return draggingCurvePointIndex }, set draggingCurvePointIndex(valor) { draggingCurvePointIndex = valor },
        get curveDragSnapshot() { return curveDragSnapshot }, set curveDragSnapshot(valor) { curveDragSnapshot = valor },
        get draggingLineId() { return draggingLineId }, set draggingLineId(valor) { draggingLineId = valor },
        get draggingLinePointIndex() { return draggingLinePointIndex }, set draggingLinePointIndex(valor) { draggingLinePointIndex = valor },
        get pointGuideBoxes() { return pointGuideBoxes }, set pointGuideBoxes(valor) { pointGuideBoxes = valor },
        get draggingLightId() { return draggingLightId }, set draggingLightId(valor) { draggingLightId = valor },
        get lightRadiusDragSnapshot() { return lightRadiusDragSnapshot }, set lightRadiusDragSnapshot(valor) { lightRadiusDragSnapshot = valor },
        get draggingWallPointId() { return draggingWallPointId }, set draggingWallPointId(valor) { draggingWallPointId = valor },
        get draggingWallPointIndex() { return draggingWallPointIndex }, set draggingWallPointIndex(valor) { draggingWallPointIndex = valor },
        get pointDragSnapshot() { return pointDragSnapshot }, set pointDragSnapshot(valor) { pointDragSnapshot = valor },
        get pointDragAnchors() { return pointDragAnchors }, set pointDragAnchors(valor) { pointDragAnchors = valor },
        get resizingTokenId() { return resizingTokenId }, set resizingTokenId(valor) { resizingTokenId = valor },
        get resizingTokenSnapshot() { return resizingTokenSnapshot }, set resizingTokenSnapshot(valor) { resizingTokenSnapshot = valor },
        get resizingRoomId() { return resizingRoomId }, set resizingRoomId(valor) { resizingRoomId = valor },
        get resizingCorner() { return resizingCorner }, set resizingCorner(valor) { resizingCorner = valor },
        get roomCornerDragSnapshot() { return roomCornerDragSnapshot }, set roomCornerDragSnapshot(valor) { roomCornerDragSnapshot = valor },
        get draggingRegionId() { return draggingRegionId }, set draggingRegionId(valor) { draggingRegionId = valor },
        get draggingRegionPointIndex() { return draggingRegionPointIndex }, set draggingRegionPointIndex(valor) { draggingRegionPointIndex = valor },
        get escala() { return camera.scale },
        stairHandleGesture,
        roomRotateGesture,
        doorEndGesture,
        carimboAlcaGesture,
        startKeyPointDrag,
        startPointGuides,
        pinosDaCena,
        updateCursor,
        redrawEditHandles,
      }

      const contextoDoPonteiro: ContextoDoPonteiro = {
        onTravelPinRef,
        menuDoTokenRef,
        aoEscolherFichaRef,
        aoEscolherCasaRef,
        onRoomCreatedRef,
        setDoorMenu,
        setMenuDaSelecao,
        openNameEditor,
        el,
        app,
        nomesDosLugares,
        hoverGraphics,
        draftGraphics,
        gestoDoBarranco,
        gestoDoAbismo,
        gestoDaNeblina,
        gestoDaAgua,
        gestoDoMuroDeFogo,
        angleIndicatorContainer,
        areaMarqueeGraphics,
        marqueeHint,
        get camera() { return camera },
        applyCamera,
        get laserPointer() { return laserPointer }, set laserPointer(valor) { laserPointer = valor },
        get laserKeyTimer() { return laserKeyTimer },
        laserGesture,
        noiseGesture,
        judgeGesture,
        contaGotasGesture,
        contaGotasArmado,
        activateLaserKey,
        doPisoEmEdicao,
        pinosDaCena,
        pinosNoToque,
        tokenComMenuEm,
        objetoPrendeOCliqueDePor,
        comecarMuroDeFogo,
        tipoQueOCliquePoe,
        sceneState,
        computeViewport,
        roomRotateGesture,
        stairHandleGesture,
        cercaCurvaGesture,
        doorEndGesture,
        carimboAlcaGesture,
        papelGesture,
        seloGesture,
        seloEscolhidoNoPiso,
        redrawEditHandles,
        measurementIndicatorRenderer,
        tokenDragDistanceRenderer,
        tokensRenderer,
        dimensionLabelRenderer,
        glideDaCamera,
        get mode() { return mode }, set mode(valor) { mode = valor },
        get lastPoint() { return lastPoint }, set lastPoint(valor) { lastPoint = valor },
        get draggingTokenId() { return draggingTokenId }, set draggingTokenId(valor) { draggingTokenId = valor },
        get draggingPinId() { return draggingPinId }, set draggingPinId(valor) { draggingPinId = valor },
        get pinDragOffset() { return pinDragOffset }, set pinDragOffset(valor) { pinDragOffset = valor },
        get travelPress() { return travelPress }, set travelPress(valor) { travelPress = valor },
        get wallDraftStart() { return wallDraftStart }, set wallDraftStart(valor) { wallDraftStart = valor },
        get regionDraftPoints() { return regionDraftPoints }, set regionDraftPoints(valor) { regionDraftPoints = valor },
        usaTracadoPontoAPonto,
        get regionDraftStart() { return regionDraftStart }, set regionDraftStart(valor) { regionDraftStart = valor },
        get regionDraftRawStart() { return regionDraftRawStart }, set regionDraftRawStart(valor) { regionDraftRawStart = valor },
        get freehandDraftPoints() { return freehandDraftPoints }, set freehandDraftPoints(valor) { freehandDraftPoints = valor },
        get lineDraftStart() { return lineDraftStart }, set lineDraftStart(valor) { lineDraftStart = valor },
        get circleDraftCenter() { return circleDraftCenter }, set circleDraftCenter(valor) { circleDraftCenter = valor },
        get rectDraftStart() { return rectDraftStart }, set rectDraftStart(valor) { rectDraftStart = valor },
        get ellipseDraftCenter() { return ellipseDraftCenter }, set ellipseDraftCenter(valor) { ellipseDraftCenter = valor },
        get polygonDraftPoints() { return polygonDraftPoints }, set polygonDraftPoints(valor) { polygonDraftPoints = valor },
        get lightDraftCenter() { return lightDraftCenter }, set lightDraftCenter(valor) { lightDraftCenter = valor },
        get lightDraftRawStart() { return lightDraftRawStart }, set lightDraftRawStart(valor) { lightDraftRawStart = valor },
        get curveDraftPoints() { return curveDraftPoints }, set curveDraftPoints(valor) { curveDraftPoints = valor },
        get draggingCurveId() { return draggingCurveId }, set draggingCurveId(valor) { draggingCurveId = valor },
        get draggingCurvePointIndex() { return draggingCurvePointIndex },
        get curveDragSnapshot() { return curveDragSnapshot }, set curveDragSnapshot(valor) { curveDragSnapshot = valor },
        get draggingKeyPointDrawingId() { return draggingKeyPointDrawingId }, set draggingKeyPointDrawingId(valor) { draggingKeyPointDrawingId = valor },
        get draggingKeyPointIndex() { return draggingKeyPointIndex },
        get keyPointDragBase() { return keyPointDragBase }, set keyPointDragBase(valor) { keyPointDragBase = valor },
        get keyPointDragSnapshot() { return keyPointDragSnapshot }, set keyPointDragSnapshot(valor) { keyPointDragSnapshot = valor },
        get keyPointGrabOffset() { return keyPointGrabOffset },
        get keyPointDragSnaps() { return keyPointDragSnaps },
        get roomDraftStart() { return roomDraftStart }, set roomDraftStart(valor) { roomDraftStart = valor },
        get tokenPlacementPoint() { return tokenPlacementPoint }, set tokenPlacementPoint(valor) { tokenPlacementPoint = valor },
        get concealDraftStart() { return concealDraftStart }, set concealDraftStart(valor) { concealDraftStart = valor },
        get concealDraftRawStart() { return concealDraftRawStart }, set concealDraftRawStart(valor) { concealDraftRawStart = valor },
        get polygonDraftCenter() { return polygonDraftCenter }, set polygonDraftCenter(valor) { polygonDraftCenter = valor },
        get polygonDraftSides() { return polygonDraftSides }, set polygonDraftSides(valor) { polygonDraftSides = valor },
        get stairDraftStart() { return stairDraftStart }, set stairDraftStart(valor) { stairDraftStart = valor },
        get floorDraftStart() { return floorDraftStart }, set floorDraftStart(valor) { floorDraftStart = valor },
        get corridorDraftPoints() { return corridorDraftPoints }, set corridorDraftPoints(valor) { corridorDraftPoints = valor },
        get caminhoArrastando() { return caminhoArrastando }, set caminhoArrastando(valor) { caminhoArrastando = valor },
        get caminhoPontosNoArrasto() { return caminhoPontosNoArrasto }, set caminhoPontosNoArrasto(valor) { caminhoPontosNoArrasto = valor },
        get resizingRoomId() { return resizingRoomId }, set resizingRoomId(valor) { resizingRoomId = valor },
        get resizingCorner() { return resizingCorner }, set resizingCorner(valor) { resizingCorner = valor },
        get roomCornerDragSnapshot() { return roomCornerDragSnapshot }, set roomCornerDragSnapshot(valor) { roomCornerDragSnapshot = valor },
        get measureDraftStart() { return measureDraftStart }, set measureDraftStart(valor) { measureDraftStart = valor },
        get tokenDragOrigin() { return tokenDragOrigin }, set tokenDragOrigin(valor) { tokenDragOrigin = valor },
        get tokenDragPegada() { return tokenDragPegada }, set tokenDragPegada(valor) { tokenDragPegada = valor },
        get tokenDragLastShown() { return tokenDragLastShown }, set tokenDragLastShown(valor) { tokenDragLastShown = valor },
        get tokenDragLifted() { return tokenDragLifted }, set tokenDragLifted(valor) { tokenDragLifted = valor },
        get draggingWallPointId() { return draggingWallPointId }, set draggingWallPointId(valor) { draggingWallPointId = valor },
        get draggingWallPointIndex() { return draggingWallPointIndex },
        get draggingRegionId() { return draggingRegionId }, set draggingRegionId(valor) { draggingRegionId = valor },
        get draggingRegionPointIndex() { return draggingRegionPointIndex },
        get pointDragAnchors() { return pointDragAnchors },
        get draggingWallBodyId() { return draggingWallBodyId }, set draggingWallBodyId(valor) { draggingWallBodyId = valor },
        get draggingRegionBodyId() { return draggingRegionBodyId }, set draggingRegionBodyId(valor) { draggingRegionBodyId = valor },
        get altDragRegionSource() { return altDragRegionSource }, set altDragRegionSource(valor) { altDragRegionSource = valor },
        get pendingAltClone() { return pendingAltClone }, set pendingAltClone(valor) { pendingAltClone = valor },
        get bodyGuideDrag() { return bodyGuideDrag }, set bodyGuideDrag(valor) { bodyGuideDrag = valor },
        get draggingLineId() { return draggingLineId }, set draggingLineId(valor) { draggingLineId = valor },
        get draggingLinePointIndex() { return draggingLinePointIndex },
        get draggingLightId() { return draggingLightId }, set draggingLightId(valor) { draggingLightId = valor },
        get lightRadiusDragSnapshot() { return lightRadiusDragSnapshot }, set lightRadiusDragSnapshot(valor) { lightRadiusDragSnapshot = valor },
        get resizingDrawingId() { return resizingDrawingId }, set resizingDrawingId(valor) { resizingDrawingId = valor },
        get resizingDrawingCorner() { return resizingDrawingCorner }, set resizingDrawingCorner(valor) { resizingDrawingCorner = valor },
        get resizingDrawingSnapshot() { return resizingDrawingSnapshot }, set resizingDrawingSnapshot(valor) { resizingDrawingSnapshot = valor },
        get resizingTokenId() { return resizingTokenId }, set resizingTokenId(valor) { resizingTokenId = valor },
        get resizingTokenSnapshot() { return resizingTokenSnapshot }, set resizingTokenSnapshot(valor) { resizingTokenSnapshot = valor },
        get resizingPropId() { return resizingPropId }, set resizingPropId(valor) { resizingPropId = valor },
        get resizingPropCorner() { return resizingPropCorner }, set resizingPropCorner(valor) { resizingPropCorner = valor },
        get resizingPropSnapshot() { return resizingPropSnapshot }, set resizingPropSnapshot(valor) { resizingPropSnapshot = valor },
        get areaMarqueeStart() { return areaMarqueeStart }, set areaMarqueeStart(valor) { areaMarqueeStart = valor },
        get areaMarqueeClickItem() { return areaMarqueeClickItem }, set areaMarqueeClickItem(valor) { areaMarqueeClickItem = valor },
        get ctrlTokenPress() { return ctrlTokenPress }, set ctrlTokenPress(valor) { ctrlTokenPress = valor },
        get areaSelectionDragBefore() { return areaSelectionDragBefore }, set areaSelectionDragBefore(valor) { areaSelectionDragBefore = valor },
        arrastoDoRotulo,
        get tokenDragSnapshot() { return tokenDragSnapshot }, set tokenDragSnapshot(valor) { tokenDragSnapshot = valor },
        get propDragSnapshot() { return propDragSnapshot }, set propDragSnapshot(valor) { propDragSnapshot = valor },
        get bodyDragSnapshot() { return bodyDragSnapshot }, set bodyDragSnapshot(valor) { bodyDragSnapshot = valor },
        get pinDragSnapshot() { return pinDragSnapshot }, set pinDragSnapshot(valor) { pinDragSnapshot = valor },
        get hoverKind() { return hoverKind }, set hoverKind(valor) { hoverKind = valor },
        get hoverCorner() { return hoverCorner }, set hoverCorner(valor) { hoverCorner = valor },
        get hoverTarget() { return hoverTarget }, set hoverTarget(valor) { hoverTarget = valor },
        get hoverGroupPoint() { return hoverGroupPoint }, set hoverGroupPoint(valor) { hoverGroupPoint = valor },
        redrawHover,
        get spaceHeld() { return spaceHeld },
        get panPathLearned() { return panPathLearned }, set panPathLearned(valor) { panPathLearned = valor },
        get textEditingId() { return textEditingId }, set textEditingId(valor) { textEditingId = valor },
        get textEditingReplacesAll() { return textEditingReplacesAll }, set textEditingReplacesAll(valor) { textEditingReplacesAll = valor },
        endTextEditing,
        toWorldPoint,
        direitoApagaBlocos,
        snapLigado,
        applySnap,
        startPieceDrag,
        startAltCloneOnceDragging,
        showGuides,
        endGuides,
        refreshAltMeasure,
        moveBodyWithGuides,
        startRoomGuideDrag,
        startWallGuideDrag,
        startStairGuideDrag,
        startDrawingGuideDrag,
        startPropGuideDrag,
        startFloorGuideDrag,
        startSelectionGuideDrag,
        startTokenGuides,
        pointWithGuides,
        pontaComGuiaEGrude,
        mostrarPontaPuxada,
        esconderPontaPuxada,
        fecharArrastoDePonta,
        passoDoArrastoDaFicha,
        pegarFichaDoApertoComCtrl,
        vertexMagnetTolerance,
        startStrokeDraft,
        startShapeDraft,
        draftPointWithGuides,
        strokeDraftEnd,
        shapeDraftEnd,
        showDraftGuides,
        addRoomWithNesting,
        hitTestMap,
        seloAt,
        papelAt,
        marcarDesafioNoClique,
        marcarPapelNoClique,
        pinAt,
        abrirETalvezArrastarPino,
        itemDoTerrenoNoClique,
        clickSelectMap,
        selectionOnClick,
        passadaDaBorracha,
        gestoDoPincelDeRevelar,
        gestoDoPenhasco,
        desenharAnelDoPincel,
        gestoDaTextura,
        gestoDoCarimbo,
        gestoDosBlocos,
        floorHitAt,
        floorDraftFromDrag,
        encherAreaFechada,
        drawCorridorDraft,
        acrescentarAoCaminho,
        commitRegion,
        finishCorridor,
        drawPathPreview,
        addPathPoint,
        showPathPreview,
        drawRegionDraftPreview,
        cantoDoTracado,
        mostrarPreviaDoTracado,
        fazTracadoPontoAPonto,
        fecharTracadoPontoAPonto,
        get ultimoToqueDoTracado() { return ultimoToqueDoTracado }, set ultimoToqueDoTracado(valor) { ultimoToqueDoTracado = valor },
        get fechadoPorDoisToquesEmMs() { return fechadoPorDoisToquesEmMs }, set fechadoPorDoisToquesEmMs(valor) { fechadoPorDoisToquesEmMs = valor },
        eSegundoToqueNoMesmoPonto,
        updateCursor,
        resolveHoverAtIdle,
        alcasDaSelecao,
        get portaDoCliqueDireito() { return portaDoCliqueDireito }, set portaDoCliqueDireito(valor) { portaDoCliqueDireito = valor },
        get tokenDoCliqueDireito() { return tokenDoCliqueDireito }, set tokenDoCliqueDireito(valor) { tokenDoCliqueDireito = valor },
        get selecaoDoCliqueDireito() { return selecaoDoCliqueDireito }, set selecaoDoCliqueDireito(valor) { selecaoDoCliqueDireito = valor },
        get cliqueNaSelecao() { return cliqueNaSelecao },
      }

      app.stage.on('pointerdown', (event) => apertarOPonteiro(contextoDoPonteiro, event))

      app.stage.on('pointerup', (event) => soltarOPonteiro(contextoDoPonteiro, event))

      app.stage.on('pointerupoutside', () => soltarForaDoCanvas(contextoDoPonteiro))

      app.stage.on('pointermove', (event) => moverOPonteiro(contextoDoPonteiro, event))

      const onDblClick = (event: MouseEvent) => duploCliqueNoMapa(contextoDoPonteiro, event)
      el.addEventListener('dblclick', onDblClick)

      /**
       * O botão DIREITO apaga com o pincel de blocos (decisão do usuário,
       * 15/09/2026). O menu de contexto do navegador nasce do mesmo botão e
       * abriria por cima do gesto — some só onde o gesto existe, para o clique
       * direito continuar normal em toda outra ferramenta.
       *
       * Porta também é parede: o mesmo clique acordaria os dois menus (o da
       * porta, aqui, e o "Abrir vão / Desabar" de `ligarMenuDaParede`, logo
       * abaixo). Este ouvinte é registrado ANTES e anota a porta que abriu;
       * o da parede consulta a anotação e cede — na porta, manda o menu dela.
       */
      let portaDoCliqueDireito: Wall | null = null
      let tokenDoCliqueDireito = false
      let selecaoDoCliqueDireito = false
      /** O clique direito caiu num item da seleção (o mesmo alvo do clique de selecionar) ou no pino aberto. */
      const cliqueNaSelecao = (ponto: Point): boolean => {
        const state = useMapStore.getState()
        if (state.selectedPinId !== null && pinAt(state.map, ponto)?.id === state.selectedPinId) return true
        if (state.selection.length === 0) return false
        const alvo = findSelectableAt(clickSelectMap(state.map), ponto, pinosNoToque(state.map)) ?? floorHitAt(state.map, ponto)
        return alvo !== null && selectionHas(state.selection, { kind: alvo.kind, id: alvo.id })
      }
      const onContextMenu = (event: MouseEvent) => cliqueDireitoNoMapa(contextoDoPonteiro, event)
      el.addEventListener('contextmenu', onContextMenu)
      // Clique direito: no pincel de blocos ele APAGA e o menu do navegador
      // some; em cima de parede, em qualquer outra ferramenta, abre o menu
      // Abrir vão / Desabar; fora disso é o do navegador (wallGesture.ts).
      // Se o mesmo clique já abriu o menu da porta ou do token (ouvinte acima), cede.
      const desligarMenuDaParede = ligarMenuDaParede(el, {
        estado: useMapStore.getState,
        paraMundo: toWorldPoint,
        escala: () => camera.scale,
        abrir: (menu) => {
          if (portaDoCliqueDireito !== null || tokenDoCliqueDireito || selecaoDoCliqueDireito) return
          setMenuDaParede(menu)
        },
      })

      // O teclado do editor mora em `canvas/teclado.ts` (Fase 3 da arrumação). O estado vivo do
      // closure vai por get/set: o ponteiro e o teclado leem e trocam sempre o mesmo valor.
      const { onKeyDown, onDraftKeyDown, onKeyUp, runShortcut } = criarTecladoDoCanvas({
        get mode() { return mode },
        set mode(valor) { mode = valor },
        get spaceHeld() { return spaceHeld },
        set spaceHeld(valor) { spaceHeld = valor },
        get propDragSnapshot() { return propDragSnapshot },
        set propDragSnapshot(valor) { propDragSnapshot = valor },
        get laserKeyTimer() { return laserKeyTimer },
        set laserKeyTimer(valor) { laserKeyTimer = valor },
        get laserKeyTap() { return laserKeyTap },
        set laserKeyTap(valor) { laserKeyTap = valor },
        get laserPointer() { return laserPointer },
        get textEditingId() { return textEditingId },
        get corridorDraftPoints() { return corridorDraftPoints },
        get polygonDraftPoints() { return polygonDraftPoints },
        get pathDraftPoints() { return pathDraftPoints },
        soltarGuiaECopiaDoArrasto: () => {
          bodyGuideDrag = null
          pendingAltClone = null
        },
        soltarComecoDoMarquee: () => {
          areaMarqueeStart = null
          ctrlTokenPress = null
        },
        aoEscolherFichaRef,
        onShowShortcutsRef,
        judgeGesture,
        doorEndGesture,
        cercaCurvaGesture,
        stairHandleGesture,
        carimboAlcaGesture,
        papelGesture,
        seloGesture,
        roomRotateGesture,
        gestoDaAgua,
        gestoDoMuroDeFogo,
        gestoDoBarranco,
        escolhaNoCanvas,
        dimensionLabelRenderer,
        marqueeHint,
        areaMarqueeGraphics,
        angleIndicatorContainer,
        refazerPassoDaFichaPeloTeclado,
        updateCursor,
        redrawEditHandles,
        computeViewport,
        endGuides,
        endTextEditing,
        handleTextEditingKey,
        activateLaserKey,
        releaseLaserKey,
        hasPointDraft,
        clearDrafts,
        undoDraftPoint,
        finishCorridor,
        finishPolygon,
        finishPath,
        finishRegion,
        fecharTracadoPontoAPonto,
        fitToContent,
        resetZoom,
        hitTestMap,
      })
      window.addEventListener('keydown', onKeyDown)
      // Fase de CAPTURA: roda antes do Ctrl+Z global de App.tsx e do Backspace=apagar seleção de `onKeyDown`.
      window.addEventListener('keydown', onDraftKeyDown, true)
      window.addEventListener('keyup', onKeyUp)

      const onWheel = (event: WheelEvent) => {
        event.preventDefault()
        // A roda é do mestre: o "Ir até lá" em curso para e não disputa a câmera.
        glideDaCamera.parar()
        const rect = el.getBoundingClientRect()
        const pointer = { x: event.clientX - rect.left, y: event.clientY - rect.top }
        const gesture = resolveMapWheel({
          deltaX: event.deltaX,
          deltaY: event.deltaY,
          deltaMode: event.deltaMode,
          ctrlKey: event.ctrlKey,
          shiftKey: event.shiftKey,
        })
        if (gesture.kind === 'zoom') {
          // Antes de mover a câmera: a assinatura de escala dispara dentro do applyCamera.
          zoomDaRoda.rodaGirou()
          applyCamera(zoomAt(camera, pointer, gesture.deltaY), 'gesto')
          return
        }
        applyCamera(panBy(camera, -gesture.dx, -gesture.dy), 'gesto')
      }
      el.addEventListener('wheel', onWheel, { passive: false })

      return () => {
        app.ticker.remove(tickSignals)
        app.ticker.remove(tickDestinations)
        app.ticker.remove(tickLaser)
        app.ticker.remove(tickPlayerLasers)
        app.ticker.remove(tickMedidasDosJogadores)
        app.ticker.remove(tickMapaDeLuz)
        mapaDeLuz.destruir()
        tokensRenderer.cancelarAnimacoes()
        soltarImpactoDasFichas()
        soltarCameraDaBatalha()
        animadorDePortas.cancelar()
        fantasmaRenderer.desmontar()
        redrawFantasmaRef.current = null
        unsubscribeLaserCursor()
        unsubscribeNoiseCursor()
        unsubscribeContaGotasCursor()
        noiseGesture.cancel()
        contaGotasGesture.cancel()
        laserGesture.cancel()
        releaseLaserKey(false)
        el.removeEventListener('pointerleave', onCanvasPointerLeave)
        window.removeEventListener('blur', onWindowBlur)
        pararDeOuvirOAlt()
        containerResizeObserver.disconnect()
        stopWatchingResolution()
        textResolutionTask.cancel()
        montagemDaCena.cancelar()
        el.removeAttribute('aria-busy')
        unsubscribeGrid()
        unsubscribeGridOffset()
        unsubscribeCameraScaleForWalls()
        glideDaCamera.parar()
        zoomDaRoda.cancelar()
        unsubscribeShapes()
        unsubscribeBarranco()
        unsubscribeAbismo()
        unsubscribeEscolhaDoAbismo()
        unsubscribeTravelLinks()
        unsubscribeSeloAberto()
        unsubscribePaginaDoSelo()
        unsubscribeBibliotecaDosDocumentos()
        unsubscribeMiniaturasComoJogador()
        if (repinteDasMiniaturas !== null) cancelAnimationFrame(repinteDasMiniaturas)
        unsubscribeDocumentoAberto()
        unsubscribePapelEscolhido()
        unsubscribeTerritorio()
        unsubscribeTelhados()
        unsubscribeParedesTortas()
        unsubscribeParedesTortasDoMapa()
        telhadosRenderer.destruir()
        unsubscribePontoAberto()
        unsubscribeTokens()
        unsubscribeAwayTokens()
        unsubscribeCampo()
        unsubscribeContinente()
        unsubscribeDonos()
        unsubscribeOlharDoGuarda()
        unsubscribeVidaDasFichas()
        unsubscribeSistemas()
        unsubscribeCondicoesCriadas()
        unsubscribeProps()
        unsubscribeBackground()
        unsubscribeHiddenLayersForTokensAndProps()
        unsubscribeVistaDosMoveis()
        unsubscribeEstiloDoMapa()
        unsubscribeCamadas()
        unsubscribePisoAtivo()
        unsubscribeAlturaDoPiso()
        unsubscribeFichasDaPlanta()
        if (plantaDasFichasTimer !== null) clearTimeout(plantaDasFichasTimer)
        unsubscribeStraightenGhost()
        straightenGhost.parar()
        unsubscribeActiveTool()
        unsubscribeFloorShape()
        unsubscribeCenaDoRascunho()
        unsubscribePisoDoRascunho()
        desligarSinalDeGesto()
        // Os nós criados pela pilha soltam os renderers deles (portas, móveis, luzes).
        pilha.destruir()
        // Antes do app.destroy: os gradientes de luz não são filhos da cena.
        lightsRenderer.destroy()
        // A textura do relevo também não: o Sprite sai com a cena, ela não.
        relevo.destruir()
        gestoDoBarranco.cancelar()
        desenhoDoBarranco.destroy()
        gestoDoAbismo.cancelar()
        desenhoDoAbismo.destroy()
        gestoDaAgua.destruir()
        gestoDoMuroDeFogo.destruir()
        // O pintor das paredes do nó de hoje (o dos nós criados sai com a pilha).
        paredesPorNo.de(wallsGraphics).destroy()
        // As máscaras e os ladrilhos das texturas também: são deste palco só.
        pisoDoChao.destruir()
        caminhos.destruir()
        terreno.destruir()
        aguaDoMapa.destruir()
        cachoeiraDoMapa.destruir()
        texturas.destruir()
        // Os desenhos e as sombras dos carimbos também.
        carimbos.destruir()
        // Sai do relógio antes de o app (e o ticker) morrer.
        nomesDosLugares.destruir()
        // As nuvens também (e soltam as texturas delas, que são deste palco só).
        nuvens.destruir()
        // E a neblina (o ruído e a máscara dela).
        gestoDaNeblina.cancelar()
        neblinaDoEditor.destruir()
        particulasDoMapa.destruir()
        // E as chamas das fogueiras (com as formas compartilhadas delas).
        propsRenderer.destruir()
        // E as estrelas dos itens (saem do relógio e soltam as texturas).
        estrelasDosItens.destruir()
        // E os fogos (saem do relógio antes do app).
        fogos.destruir()
        // E o alcance do golpe (sai do relógio e da store da mira).
        pararDeOuvirAMira()
        alcanceDoGolpe.destruir()
        aurasDaBatalha.destruir()
        // E o Judge (a folha fica no cache do `Assets` para o próximo palco).
        judgeGesture.cancel()
        judgeDoMapa.destruir()
        el.removeEventListener('wheel', onWheel)
        el.removeEventListener('dblclick', onDblClick)
        el.removeEventListener('contextmenu', onContextMenu)
        desligarMenuDaParede()
        window.removeEventListener('keydown', onKeyDown)
        window.removeEventListener('keydown', onDraftKeyDown, true)
        window.removeEventListener('keyup', onKeyUp)
        gridAlignOverlayRedrawRef.current = null
        gradeDaBatalhaRedrawRef.current = null
        redrawTokensRef.current = null
        redrawJudgeRef.current = null
        lerFilaDoJudgeRef.current = null
        resetZoomRequestRef.current = null
        cameraRequestRef.current = null
        editingRoomRef.current = null
        onImageExporterChangeRef.current?.(null)
        aoMudarFabricanteDeMiniaturaRef.current?.(null)
        consultaDaFichaRef.current = null
        onFichaNaTelaRef.current?.(() => null)
        // O10: por último, com todos fora do relógio; o app volta ao desenho de todo quadro até morrer.
        desenhoRef.current = null
        desenho.destruir()
      }
    }

    // Pixi que não subiu (sem WebGL, ou erro ao montar a cena): o aviso no lugar
    // do mapa preto, e nada a limpar.
    const cleanupPromise = setup().catch((error: unknown) => {
      console.error('Falha ao iniciar o canvas do editor', error)
      if (!destroyed) onNaoIniciou(error instanceof Error ? error.message : 'O mapa do editor não iniciou')
      return undefined
    })

    return () => {
      destroyed = true
      // A limpeza (tickers, assinaturas da store, listeners) roda ANTES do
      // destroy. Na ordem inversa, `app.ticker` já era null, a limpeza quebrava
      // na 1ª linha e as assinaturas da store ficavam vivas desenhando em
      // Graphics destruídos: o próximo loadMap (Criar/Abrir depois de Início)
      // lançava dentro do setState e o editor não abria mais.
      void cleanupPromise.then((cleanup) => {
        try {
          cleanup?.()
        } finally {
          if (initialized) app.destroy({ removeView: true }, { children: true }) // `true` limparia o TexturePool GLOBAL e quebraria Text de outro app vivo
        }
      })
    }
  }, [])

  // O10 (desenho sob pedido): todo render do React do editor desenha um quadro,
  // mesmo o que só troca número de shader. Por último e sem dependências: roda
  // depois dos efeitos acima, a cada render (que não é por quadro).
  useEffect(() => {
    desenhoRef.current?.pedir()
  })

  // Campo de SALA: a própria etiqueta do mapa (lugar, fonte, cor, plaquinha e
  // orientação dela), não uma caixa escura por cima. A lista de salas é a que
  // o desenho recebe — o piso em edição, sem camada oculta —, para o desvio
  // das salas filhas dar o mesmo lugar.
  const roomLook =
    editorRegion && editorScene
      ? roomLabelEditorLook(editorRegion, visibleRegions(mapaDoPiso(editorScene, editorPiso).regions, editorScene.hiddenLayers), editorGrid)
      : null
  const editorPosition = nameEditor?.kind === 'token' ? nameEditor.at : roomLook

  return (
    // O canvas do Pixi é anexado por fora do React no div do ref; o campo de
    // nome fica num irmão para o React nunca reconciliar filhos do Pixi.
    <div style={{ position: 'relative', width: '100%', height: '100%' }}>
      <div ref={containerRef} style={{ width: '100%', height: '100%' }} />
      {/* Fechado, o menu ainda sai em 120 ms (`ComSaida`). */}
      <ComSaida>
        {doorMenu && (
          // `key`: outra porta (ou a mesma de novo) remonta o menu, e o foco volta ao primeiro item.
          <DoorContextMenu key={`${doorMenu.wallId}-${doorMenu.x}-${doorMenu.y}`} {...doorMenu} onClose={closeDoorMenu} />
        )}
      </ComSaida>
      <ComSaida>{menuDaSelecao && <MenuDaSelecao key={`${menuDaSelecao.x}-${menuDaSelecao.y}`} {...menuDaSelecao} onClose={fecharMenuDaSelecao} />}</ComSaida>
      {nameEditor && editorPosition && editorCamera && (
        <input
          // Trocar de alvo remonta o campo, para o autoFocus valer de novo.
          key={nameEditor.kind === 'room' ? `room-${nameEditor.regionId}` : 'token'}
          className="lb-input"
          aria-label={nameEditor.kind === 'room' ? 'Nome da sala no mapa' : 'Nome do token no mapa'}
          autoFocus
          value={nameEditor.value}
          onFocus={(event) => event.currentTarget.select()}
          onChange={(event) => setNameEditor({ ...nameEditor, value: event.target.value })}
          onKeyDown={(event) => {
            const key = event.key.toLowerCase()
            const history = event.ctrlKey || event.metaKey ? (key === 'y' || (key === 'z' && event.shiftKey) ? 'redo' : key === 'z' ? 'undo' : null) : null
            // Ctrl+Z/Ctrl+Y com o nome sugerido ainda intacto: o mestre quer
            // desfazer o desenho, não um texto que ele não digitou.
            // `stopPropagation` nos três ramos: a tecla que ESTE campo já
            // tratou não pode ser tratada DE NOVO pelos atalhos globais no
            // window. Sem isso o Esc daqui fechava o campo e seguia viagem até
            // o `case 'cancel'` do mapa, que larga a seleção — a sala recém-
            // desenhada saía do painel no mesmo Esc que só devia manter o nome
            // padrão. Mesma armadilha nos outros dois: o Ctrl+Z já desfaz aqui
            // dentro (desfaria duas vezes) e o Enter fecha traçado aberto.
            if (history && nameEditor.kind === 'room' && editorRegion?.room?.name === nameEditor.value) {
              event.preventDefault()
              event.stopPropagation()
              closeNameEditor(false)
              if (history === 'undo') useMapStore.getState().undo()
              else useMapStore.getState().redo()
            } else if (event.key === 'Delete' && nameEditor.kind === 'room' && editorRegion?.room?.name === nameEditor.value) {
              // Caça 12/11 (E5, decisão 14): Delete com o nome sugerido intacto apaga a SALA
              // recém-desenhada, não o nome dela. Digitado algo, a tecla volta a ser texto.
              // Backspace é SEMPRE texto (caça 12/11, prova P19): com o nome todo
              // selecionado (Ctrl+A, Shift+Home) ele apagava a sala de quem só
              // queria limpar o campo para digitar outro nome.
              event.preventDefault()
              event.stopPropagation()
              const salaId = nameEditor.regionId
              closeNameEditor(false)
              const store = useMapStore.getState()
              store.setSelection(selectionOfItem({ kind: 'region', id: salaId }))
              store.removeSelected()
              useToastStore.getState().push('info', 'Sala apagada — Ctrl+Z desfaz')
            } else if (event.key === 'Enter') {
              event.preventDefault()
              event.stopPropagation()
              closeNameEditor(true)
            } else if (event.key === 'Escape') {
              event.preventDefault()
              event.stopPropagation()
              closeNameEditor(false)
            }
          }}
          onBlur={() => closeNameEditor(true)}
          style={{
            position: 'absolute',
            left: editorPosition.x * editorCamera.scale + editorCamera.x,
            top: editorPosition.y * editorCamera.scale + editorCamera.y,
            transform: 'translate(-50%, -50%)',
            // Caixa do tamanho do texto, não os 14em x 38px do .lb-input: com
            // zoom afastado aquela caixa passava das bordas da Sala e engolia o
            // arrasto da Sala seguinte começado logo abaixo dela.
            fieldSizing: 'content',
            width: 'auto',
            minWidth: '4ch',
            minHeight: 0,
            padding: '0 0.3em',
            lineHeight: 1.3,
            textAlign: 'center',
            fontSize: Math.max(MIN_ROOM_NAME_EDITOR_FONT, roomLabelFontSize(editorGrid) * editorCamera.scale),
            zIndex: 2,
            ...(roomLook === null ? null : roomPlateInputStyle(roomLook, editorCamera.scale)),
          }}
        />
      )}
      {/* Sempre montado: fechado (`null`), o menu ainda sai em 120 ms. */}
      <WallGestureMenuHost menu={menuDaParede} onClose={fecharMenuDaParede} />
    </div>
  )
}
