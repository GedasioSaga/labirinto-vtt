

import { useCallback, useEffect, useLayoutEffect, useRef, useState, type CSSProperties } from 'react'
import { DoorContextMenu } from '../components/DoorContextMenu'
import { MenuDaSelecao } from '../components/MenuDaSelecao'
import { ComSaida } from '../components/grimorio/ComSaida'
import { Application, Rectangle } from 'pixi.js'

import { registrarNaSonda } from '../lib/sondaDeDesempenho'
import { criarDesenhoSobPedido, type DesenhoSobPedido } from './desenhoSobPedido'

import { currentRendererResolution } from './rendererResolution'
import type { MapData } from '../types/map'
import type { DrawingTool } from '../types/tools'
import { ligarSinalDeGesto, useMapStore } from '../stores/mapStore'
import { definirEstiloDaCena, estiloDoMapa } from '../lib/estiloDoMapa'


import { mapaDoPiso } from '../lib/pisos'












import { useMiraNoMapa } from '../stores/batalha/miraNoMapa'






import { esperarAGpuSossegar, preaquecerContornoDoChao, proximaTarefa } from './aberturaDoEditor'





import { panBy, zoomAt, type Bounds, type Camera, type Point } from './world'
import { resolveMapWheel } from './wheelGesture'
import { resolveShortcut } from '../lib/keymap'
// Onda 2, item 15 (Frente B) — hit-test + desenho do anel de hover.
import { drawHover } from './drawHover'
// Onda 2, item 16 (Frente C) — número ao vivo durante o arrasto de forma.

// Onda 2, item 14 (Frente E) — Shift trava proporção em rect/room/ellipse.





import { type GridAlignResult } from '../lib/gridAlign'























import { gestoMexeNoMapa } from './modoDoGesto'

import { criarTecladoDoCanvas } from './canvas/teclado'
import { type ContextoDasAlcas } from './canvas/ponteiro/alcasDaSelecao'
import type { NameEditorState } from './canvas/tiposDoGesto'
import { criarEstadoDoGesto } from './canvas/estadoDoGesto'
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
import { criarArrastoDoRotulo } from './rotuloDaSalaNoEditor'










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




import { findSelectableAt } from '../lib/selectionHitTest'

// Área de clique das alças no mesmo tamanho de TELA do desenho, em qualquer zoom.
import { type DesenhoPorPontos } from '../lib/pontosChave'
// Pedido de 17/11/2026 ("nunca sei quando uma parede ta alinhada"): a ponta
// puxada gruda na reta, o traço reto fica verde e as paredes tortas, laranja.



// Pedido 3 (guias estilo Figma): o que anda encaixa pela CAIXA (borda e
// centro) das vizinhas, com tolerância em px de tela. Fatia 1: a sala; fatia
// 2: todo arrasto de corpo e de ponto; fatia 3: espaçamento igual e o número
// de cada vão; fatia 4: o ponto de partida e o ponto puxado ao DESENHAR;
// fatia 5: o Alt segurado mede da seleção até a peça sob o mouse.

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








import { tokenRadiusOf } from '../lib/doorReach'
// Integrador I8 (F4): B3 "mover e redimensionar" — geometria de bounding-box
// pra resize por canto de Drawing rect/ellipse/polygon, Token e Prop.
// N3 "ferramenta de seleção de área" — geometria pura de marquee + mover grupo.
import { EDITOR_BACKGROUND_COLOR } from './canvas/apoioDoCanvas'
import type { PixiCanvasProps } from './canvas/propsDoCanvas'

// Onda 4, item 24 — modelo canônico de seleção (lib/selectionModel.ts).
// `useMapStore.getState().selection` agora é um SelectionSet (conjunto);
// estes helpers convertem na borda pros consumidores que só entendem "um
// item" (drawEditHandles, resolveHoverHit, resolveHighlightedRegionId — os
// três fora da minha lista de arquivos) ou "grupo por campo plural"
// (areaSelectionBounds, moveAreaSelection — de lib/areaSelection.ts, também
// fora da minha lista, CONTRATO diz "nenhuma mudança de assinatura").
import { selectionOfItem, selectionHas } from '../lib/selectionModel'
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
import { criarGestosDoPincel, type ContextoDosGestosDoPincel } from './canvas/ponteiro/gestosDoPincel'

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
        get mode() { return gesto.mode }, set mode(valor) { gesto.mode = valor },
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
      const gesto = criarEstadoDoGesto()
      // SINAL DE GESTO EM CURSO (análise de 18/11/2026): com o botão apertado num
      // arrasto, a store barra Ctrl+Z, Ctrl+Y, Delete, Ctrl+D e as setas — o
      // desfazer no meio do arrasto tirava a ação ANTERIOR e, ao soltar, o
      // arrasto empilhava o mapa de antes e zerava o refazer. Mover a vista
      // (`panning`) não mexe no mapa e não barra nada.
      const desligarSinalDeGesto = ligarSinalDeGesto(() => gestoMexeNoMapa(gesto.mode))
      /**
       * As duas ferramentas que desenham canto a canto com `regionDraftPoints`:
       * Região e Sala livre. A Sala livre reusa o MESMO rascunho de propósito —
       * a prévia até o cursor, o Enter/duplo clique que fecha e o
       * Backspace/Ctrl+Z que tira o último canto já moram nele, e duas receitas
       * de "traçado ponto a ponto" divergiriam na primeira correção. O que
       * muda entre as duas é só o que NASCE no fim (ver `finishRegion`).
       */
      const usaTracadoPontoAPonto = (tool: DrawingTool): boolean => tool === 'region' || tool === 'roomFree'
      // A4 — arrasto do nome da Sala (`rotuloDaSalaNoEditor.ts`): preso à sala, um Ctrl+Z por arrasto.
      const arrastoDoRotulo = criarArrastoDoRotulo()
      /**
       * O anel de hover no alvo de agora, com a espessura do zoom de agora (px
       * de tela, `drawHover`). Chamado no pointermove ocioso e quando a
       * geometria que depende da escala é refeita: a roda não dispara
       * pointermove, e sem isto o anel ficaria com a espessura do zoom antigo
       * até o mouse se mexer.
       */
      const redrawHover = () => {
        const map = doPisoEmEdicao(useMapStore.getState().map)
        drawHover(hoverGraphics, map, gesto.hoverTarget, camera.scale, pinosNoToque(map))
        // CAMPO DE BATALHA: a vida da ficha sob o mouse aparece (na batalha, só na hora).
        tokensRenderer.mostrarVidaDe?.(gesto.hoverTarget?.kind === 'token' ? gesto.hoverTarget.id : null)
      }
      const contextoDoApoioDoGesto: ContextoDoApoioDoGesto = {
        get textEditingId() { return gesto.textEditingId }, set textEditingId(valor) { gesto.textEditingId = valor },
        get textEditingReplacesAll() { return gesto.textEditingReplacesAll }, set textEditingReplacesAll(valor) { gesto.textEditingReplacesAll = valor },
        get camera() { return camera },
        get bodyGuideDrag() { return gesto.bodyGuideDrag }, set bodyGuideDrag(valor) { gesto.bodyGuideDrag = valor },
        get pendingAltClone() { return gesto.pendingAltClone }, set pendingAltClone(valor) { gesto.pendingAltClone = valor },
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
        get mode() { return gesto.mode },
        get pointDragSnapshot() { return gesto.pointDragSnapshot }, set pointDragSnapshot(valor) { gesto.pointDragSnapshot = valor },
        get pointDragAnchors() { return gesto.pointDragAnchors }, set pointDragAnchors(valor) { gesto.pointDragAnchors = valor },
        get bodyGuideDrag() { return gesto.bodyGuideDrag }, set bodyGuideDrag(valor) { gesto.bodyGuideDrag = valor },
        get pointGuideBoxes() { return gesto.pointGuideBoxes }, set pointGuideBoxes(valor) { gesto.pointGuideBoxes = valor },
        get draftGuide() { return gesto.draftGuide }, set draftGuide(valor) { gesto.draftGuide = valor },
        get guidesShown() { return gesto.guidesShown }, set guidesShown(valor) { gesto.guidesShown = valor },
        get guidesShownScale() { return gesto.guidesShownScale }, set guidesShownScale(valor) { gesto.guidesShownScale = valor },
        get altMeasureShown() { return gesto.altMeasureShown }, set altMeasureShown(valor) { gesto.altMeasureShown = valor },
        get altMeasureShownScale() { return gesto.altMeasureShownScale }, set altMeasureShownScale(valor) { gesto.altMeasureShownScale = valor },
        get hoverTarget() { return gesto.hoverTarget },
        get hoverGroupPoint() { return gesto.hoverGroupPoint },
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
        get mode() { return gesto.mode }, set mode(valor) { gesto.mode = valor },
        get draggingTokenId() { return gesto.draggingTokenId }, set draggingTokenId(valor) { gesto.draggingTokenId = valor },
        get tokenDragOrigin() { return gesto.tokenDragOrigin }, set tokenDragOrigin(valor) { gesto.tokenDragOrigin = valor },
        get tokenDragPegada() { return gesto.tokenDragPegada }, set tokenDragPegada(valor) { gesto.tokenDragPegada = valor },
        get tokenDragLastShown() { return gesto.tokenDragLastShown }, set tokenDragLastShown(valor) { gesto.tokenDragLastShown = valor },
        get tokenDragLifted() { return gesto.tokenDragLifted }, set tokenDragLifted(valor) { gesto.tokenDragLifted = valor },
        get pendingAltClone() { return gesto.pendingAltClone },
        get areaMarqueeStart() { return gesto.areaMarqueeStart }, set areaMarqueeStart(valor) { gesto.areaMarqueeStart = valor },
        get areaMarqueeClickItem() { return gesto.areaMarqueeClickItem }, set areaMarqueeClickItem(valor) { gesto.areaMarqueeClickItem = valor },
        get tokenDragSnapshot() { return gesto.tokenDragSnapshot }, set tokenDragSnapshot(valor) { gesto.tokenDragSnapshot = valor },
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
        gesto.mode = 'dragging-drawing-key-point'
        gesto.draggingKeyPointDrawingId = drawing.id
        gesto.draggingKeyPointIndex = chave
        gesto.keyPointDragBase = useMapStore.getState().map
        gesto.keyPointDragSnapshot = snapshot
        gesto.keyPointGrabOffset = { x: alca.x - pegouEm.x, y: alca.y - pegouEm.y }
        gesto.keyPointDragSnaps = drawing.kind === 'polygon'
        if (gesto.keyPointDragSnaps) gesto.pointGuideBoxes = startPointGuides({ drawings: [drawing.id] }, 'wall-ends')
      }
      const contextoDoRascunhoComGuia: ContextoDoRascunhoComGuia = {
        get camera() { return camera },
        doPisoEmEdicao,
        get draftGuide() { return gesto.draftGuide }, set draftGuide(valor) { gesto.draftGuide = valor },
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
        get mode() { return gesto.mode }, set mode(valor) { gesto.mode = valor },
        get draggingPinId() { return gesto.draggingPinId }, set draggingPinId(valor) { gesto.draggingPinId = valor },
        get pinDragOffset() { return gesto.pinDragOffset }, set pinDragOffset(valor) { gesto.pinDragOffset = valor },
        get pinDragSnapshot() { return gesto.pinDragSnapshot }, set pinDragSnapshot(valor) { gesto.pinDragSnapshot = valor },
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

      const contextoDosGestosDoPincel: ContextoDosGestosDoPincel = {
        eraseAt,
        get draftGraphics() { return draftGraphics },
        get anelDoPincelGraphics() { return anelDoPincelGraphics },
        get mode() { return gesto.mode },
        get gestoDaAgua() { return gestoDaAgua },
        get gestoDoAbismo() { return gestoDoAbismo },
        get camera() { return camera },
        get texturas() { return texturas },
        get carimbos() { return carimbos },
        doPisoEmEdicao,
      }
      const { passadaDaBorracha, gestoDoPincelDeRevelar, gestoDoPenhasco, desenharAnelDoPincel, gestoDaTextura, gestoDoCarimbo, gestoDosBlocos, floorHitAt } = criarGestosDoPincel(contextoDosGestosDoPincel)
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
        get mode() { return gesto.mode }, set mode(valor) { gesto.mode = valor },
        get wallDraftStart() { return gesto.wallDraftStart }, set wallDraftStart(valor) { gesto.wallDraftStart = valor },
        get regionDraftPoints() { return gesto.regionDraftPoints }, set regionDraftPoints(valor) { gesto.regionDraftPoints = valor },
        usaTracadoPontoAPonto,
        get regionDraftStart() { return gesto.regionDraftStart }, set regionDraftStart(valor) { gesto.regionDraftStart = valor },
        get regionDraftRawStart() { return gesto.regionDraftRawStart }, set regionDraftRawStart(valor) { gesto.regionDraftRawStart = valor },
        get freehandDraftPoints() { return gesto.freehandDraftPoints }, set freehandDraftPoints(valor) { gesto.freehandDraftPoints = valor },
        get lineDraftStart() { return gesto.lineDraftStart }, set lineDraftStart(valor) { gesto.lineDraftStart = valor },
        get circleDraftCenter() { return gesto.circleDraftCenter }, set circleDraftCenter(valor) { gesto.circleDraftCenter = valor },
        get rectDraftStart() { return gesto.rectDraftStart }, set rectDraftStart(valor) { gesto.rectDraftStart = valor },
        get ellipseDraftCenter() { return gesto.ellipseDraftCenter }, set ellipseDraftCenter(valor) { gesto.ellipseDraftCenter = valor },
        get polygonDraftPoints() { return gesto.polygonDraftPoints }, set polygonDraftPoints(valor) { gesto.polygonDraftPoints = valor },
        get pathDraftPoints() { return gesto.pathDraftPoints }, set pathDraftPoints(valor) { gesto.pathDraftPoints = valor },
        get pathGuide() { return gesto.pathGuide }, set pathGuide(valor) { gesto.pathGuide = valor },
        get lightDraftCenter() { return gesto.lightDraftCenter }, set lightDraftCenter(valor) { gesto.lightDraftCenter = valor },
        get lightDraftRawStart() { return gesto.lightDraftRawStart }, set lightDraftRawStart(valor) { gesto.lightDraftRawStart = valor },
        get curveDraftPoints() { return gesto.curveDraftPoints }, set curveDraftPoints(valor) { gesto.curveDraftPoints = valor },
        get roomDraftStart() { return gesto.roomDraftStart }, set roomDraftStart(valor) { gesto.roomDraftStart = valor },
        get concealDraftStart() { return gesto.concealDraftStart }, set concealDraftStart(valor) { gesto.concealDraftStart = valor },
        get concealDraftRawStart() { return gesto.concealDraftRawStart }, set concealDraftRawStart(valor) { gesto.concealDraftRawStart = valor },
        get polygonDraftCenter() { return gesto.polygonDraftCenter }, set polygonDraftCenter(valor) { gesto.polygonDraftCenter = valor },
        get stairDraftStart() { return gesto.stairDraftStart }, set stairDraftStart(valor) { gesto.stairDraftStart = valor },
        get floorDraftStart() { return gesto.floorDraftStart }, set floorDraftStart(valor) { gesto.floorDraftStart = valor },
        get corridorDraftPoints() { return gesto.corridorDraftPoints }, set corridorDraftPoints(valor) { gesto.corridorDraftPoints = valor },
        get caminhoArrastando() { return gesto.caminhoArrastando }, set caminhoArrastando(valor) { gesto.caminhoArrastando = valor },
        get caminhoPontosNoArrasto() { return gesto.caminhoPontosNoArrasto }, set caminhoPontosNoArrasto(valor) { gesto.caminhoPontosNoArrasto = valor },
        get measureDraftStart() { return gesto.measureDraftStart }, set measureDraftStart(valor) { gesto.measureDraftStart = valor },
        get tokenDragOrigin() { return gesto.tokenDragOrigin }, set tokenDragOrigin(valor) { gesto.tokenDragOrigin = valor },
        get tokenDragLastShown() { return gesto.tokenDragLastShown }, set tokenDragLastShown(valor) { gesto.tokenDragLastShown = valor },
        get draftGuide() { return gesto.draftGuide },
        get hoverTarget() { return gesto.hoverTarget }, set hoverTarget(valor) { gesto.hoverTarget = valor },
        get hoverGroupPoint() { return gesto.hoverGroupPoint }, set hoverGroupPoint(valor) { gesto.hoverGroupPoint = valor },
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
       * Este `pointerdown` é o SEGUNDO toque de um duplo clique no mesmo
       * ponto? Mesma pergunta que o sistema operacional faz — pausa curta E
       * mesmo lugar —, só que com a régua do Windows em vez da do Chromium.
       */
      const contextoDoCursorERascunho: ContextoDoCursorERascunho = {
        get ultimoToqueDoTracado() { return gesto.ultimoToqueDoTracado },
        get laserPointer() { return laserPointer },
        applySnap,
        get draftGraphics() { return draftGraphics },
        get regionDraftPoints() { return gesto.regionDraftPoints }, set regionDraftPoints(valor) { gesto.regionDraftPoints = valor },
        drawRegionDraftPreview,
        esconderPontaPuxada,
        get polygonDraftPoints() { return gesto.polygonDraftPoints }, set polygonDraftPoints(valor) { gesto.polygonDraftPoints = valor },
        get pathDraftPoints() { return gesto.pathDraftPoints }, set pathDraftPoints(valor) { gesto.pathDraftPoints = valor },
        drawPathPreview,
        forgetLastPathPoint,
        get corridorDraftPoints() { return gesto.corridorDraftPoints }, set corridorDraftPoints(valor) { gesto.corridorDraftPoints = valor },
        drawCorridorDraft,
        get gestoDaAgua() { return gestoDaAgua },
        get gestoDoMuroDeFogo() { return gestoDoMuroDeFogo },
        contaGotasArmado,
        get mode() { return gesto.mode },
        get spaceHeld() { return gesto.spaceHeld },
        el,
        get hoverKind() { return gesto.hoverKind },
        get hoverCorner() { return gesto.hoverCorner },
        get hoverGraphics() { return hoverGraphics },
        get hoverTarget() { return gesto.hoverTarget }, set hoverTarget(valor) { gesto.hoverTarget = valor },
        get hoverGroupPoint() { return gesto.hoverGroupPoint }, set hoverGroupPoint(valor) { gesto.hoverGroupPoint = valor },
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
        get mode() { return gesto.mode }, set mode(valor) { gesto.mode = valor },
        get resizingDrawingId() { return gesto.resizingDrawingId }, set resizingDrawingId(valor) { gesto.resizingDrawingId = valor },
        get resizingDrawingCorner() { return gesto.resizingDrawingCorner }, set resizingDrawingCorner(valor) { gesto.resizingDrawingCorner = valor },
        get resizingDrawingSnapshot() { return gesto.resizingDrawingSnapshot }, set resizingDrawingSnapshot(valor) { gesto.resizingDrawingSnapshot = valor },
        get draggingCurveId() { return gesto.draggingCurveId }, set draggingCurveId(valor) { gesto.draggingCurveId = valor },
        get draggingCurvePointIndex() { return gesto.draggingCurvePointIndex }, set draggingCurvePointIndex(valor) { gesto.draggingCurvePointIndex = valor },
        get curveDragSnapshot() { return gesto.curveDragSnapshot }, set curveDragSnapshot(valor) { gesto.curveDragSnapshot = valor },
        get draggingLineId() { return gesto.draggingLineId }, set draggingLineId(valor) { gesto.draggingLineId = valor },
        get draggingLinePointIndex() { return gesto.draggingLinePointIndex }, set draggingLinePointIndex(valor) { gesto.draggingLinePointIndex = valor },
        get pointGuideBoxes() { return gesto.pointGuideBoxes }, set pointGuideBoxes(valor) { gesto.pointGuideBoxes = valor },
        get draggingLightId() { return gesto.draggingLightId }, set draggingLightId(valor) { gesto.draggingLightId = valor },
        get lightRadiusDragSnapshot() { return gesto.lightRadiusDragSnapshot }, set lightRadiusDragSnapshot(valor) { gesto.lightRadiusDragSnapshot = valor },
        get draggingWallPointId() { return gesto.draggingWallPointId }, set draggingWallPointId(valor) { gesto.draggingWallPointId = valor },
        get draggingWallPointIndex() { return gesto.draggingWallPointIndex }, set draggingWallPointIndex(valor) { gesto.draggingWallPointIndex = valor },
        get pointDragSnapshot() { return gesto.pointDragSnapshot }, set pointDragSnapshot(valor) { gesto.pointDragSnapshot = valor },
        get pointDragAnchors() { return gesto.pointDragAnchors }, set pointDragAnchors(valor) { gesto.pointDragAnchors = valor },
        get resizingTokenId() { return gesto.resizingTokenId }, set resizingTokenId(valor) { gesto.resizingTokenId = valor },
        get resizingTokenSnapshot() { return gesto.resizingTokenSnapshot }, set resizingTokenSnapshot(valor) { gesto.resizingTokenSnapshot = valor },
        get resizingRoomId() { return gesto.resizingRoomId }, set resizingRoomId(valor) { gesto.resizingRoomId = valor },
        get resizingCorner() { return gesto.resizingCorner }, set resizingCorner(valor) { gesto.resizingCorner = valor },
        get roomCornerDragSnapshot() { return gesto.roomCornerDragSnapshot }, set roomCornerDragSnapshot(valor) { gesto.roomCornerDragSnapshot = valor },
        get draggingRegionId() { return gesto.draggingRegionId }, set draggingRegionId(valor) { gesto.draggingRegionId = valor },
        get draggingRegionPointIndex() { return gesto.draggingRegionPointIndex }, set draggingRegionPointIndex(valor) { gesto.draggingRegionPointIndex = valor },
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
        get mode() { return gesto.mode }, set mode(valor) { gesto.mode = valor },
        get lastPoint() { return gesto.lastPoint }, set lastPoint(valor) { gesto.lastPoint = valor },
        get draggingTokenId() { return gesto.draggingTokenId }, set draggingTokenId(valor) { gesto.draggingTokenId = valor },
        get draggingPinId() { return gesto.draggingPinId }, set draggingPinId(valor) { gesto.draggingPinId = valor },
        get pinDragOffset() { return gesto.pinDragOffset }, set pinDragOffset(valor) { gesto.pinDragOffset = valor },
        get travelPress() { return gesto.travelPress }, set travelPress(valor) { gesto.travelPress = valor },
        get wallDraftStart() { return gesto.wallDraftStart }, set wallDraftStart(valor) { gesto.wallDraftStart = valor },
        get regionDraftPoints() { return gesto.regionDraftPoints }, set regionDraftPoints(valor) { gesto.regionDraftPoints = valor },
        usaTracadoPontoAPonto,
        get regionDraftStart() { return gesto.regionDraftStart }, set regionDraftStart(valor) { gesto.regionDraftStart = valor },
        get regionDraftRawStart() { return gesto.regionDraftRawStart }, set regionDraftRawStart(valor) { gesto.regionDraftRawStart = valor },
        get freehandDraftPoints() { return gesto.freehandDraftPoints }, set freehandDraftPoints(valor) { gesto.freehandDraftPoints = valor },
        get lineDraftStart() { return gesto.lineDraftStart }, set lineDraftStart(valor) { gesto.lineDraftStart = valor },
        get circleDraftCenter() { return gesto.circleDraftCenter }, set circleDraftCenter(valor) { gesto.circleDraftCenter = valor },
        get rectDraftStart() { return gesto.rectDraftStart }, set rectDraftStart(valor) { gesto.rectDraftStart = valor },
        get ellipseDraftCenter() { return gesto.ellipseDraftCenter }, set ellipseDraftCenter(valor) { gesto.ellipseDraftCenter = valor },
        get polygonDraftPoints() { return gesto.polygonDraftPoints }, set polygonDraftPoints(valor) { gesto.polygonDraftPoints = valor },
        get lightDraftCenter() { return gesto.lightDraftCenter }, set lightDraftCenter(valor) { gesto.lightDraftCenter = valor },
        get lightDraftRawStart() { return gesto.lightDraftRawStart }, set lightDraftRawStart(valor) { gesto.lightDraftRawStart = valor },
        get curveDraftPoints() { return gesto.curveDraftPoints }, set curveDraftPoints(valor) { gesto.curveDraftPoints = valor },
        get draggingCurveId() { return gesto.draggingCurveId }, set draggingCurveId(valor) { gesto.draggingCurveId = valor },
        get draggingCurvePointIndex() { return gesto.draggingCurvePointIndex },
        get curveDragSnapshot() { return gesto.curveDragSnapshot }, set curveDragSnapshot(valor) { gesto.curveDragSnapshot = valor },
        get draggingKeyPointDrawingId() { return gesto.draggingKeyPointDrawingId }, set draggingKeyPointDrawingId(valor) { gesto.draggingKeyPointDrawingId = valor },
        get draggingKeyPointIndex() { return gesto.draggingKeyPointIndex },
        get keyPointDragBase() { return gesto.keyPointDragBase }, set keyPointDragBase(valor) { gesto.keyPointDragBase = valor },
        get keyPointDragSnapshot() { return gesto.keyPointDragSnapshot }, set keyPointDragSnapshot(valor) { gesto.keyPointDragSnapshot = valor },
        get keyPointGrabOffset() { return gesto.keyPointGrabOffset },
        get keyPointDragSnaps() { return gesto.keyPointDragSnaps },
        get roomDraftStart() { return gesto.roomDraftStart }, set roomDraftStart(valor) { gesto.roomDraftStart = valor },
        get tokenPlacementPoint() { return gesto.tokenPlacementPoint }, set tokenPlacementPoint(valor) { gesto.tokenPlacementPoint = valor },
        get concealDraftStart() { return gesto.concealDraftStart }, set concealDraftStart(valor) { gesto.concealDraftStart = valor },
        get concealDraftRawStart() { return gesto.concealDraftRawStart }, set concealDraftRawStart(valor) { gesto.concealDraftRawStart = valor },
        get polygonDraftCenter() { return gesto.polygonDraftCenter }, set polygonDraftCenter(valor) { gesto.polygonDraftCenter = valor },
        get polygonDraftSides() { return gesto.polygonDraftSides }, set polygonDraftSides(valor) { gesto.polygonDraftSides = valor },
        get stairDraftStart() { return gesto.stairDraftStart }, set stairDraftStart(valor) { gesto.stairDraftStart = valor },
        get floorDraftStart() { return gesto.floorDraftStart }, set floorDraftStart(valor) { gesto.floorDraftStart = valor },
        get corridorDraftPoints() { return gesto.corridorDraftPoints }, set corridorDraftPoints(valor) { gesto.corridorDraftPoints = valor },
        get caminhoArrastando() { return gesto.caminhoArrastando }, set caminhoArrastando(valor) { gesto.caminhoArrastando = valor },
        get caminhoPontosNoArrasto() { return gesto.caminhoPontosNoArrasto }, set caminhoPontosNoArrasto(valor) { gesto.caminhoPontosNoArrasto = valor },
        get resizingRoomId() { return gesto.resizingRoomId }, set resizingRoomId(valor) { gesto.resizingRoomId = valor },
        get resizingCorner() { return gesto.resizingCorner }, set resizingCorner(valor) { gesto.resizingCorner = valor },
        get roomCornerDragSnapshot() { return gesto.roomCornerDragSnapshot }, set roomCornerDragSnapshot(valor) { gesto.roomCornerDragSnapshot = valor },
        get measureDraftStart() { return gesto.measureDraftStart }, set measureDraftStart(valor) { gesto.measureDraftStart = valor },
        get tokenDragOrigin() { return gesto.tokenDragOrigin }, set tokenDragOrigin(valor) { gesto.tokenDragOrigin = valor },
        get tokenDragPegada() { return gesto.tokenDragPegada }, set tokenDragPegada(valor) { gesto.tokenDragPegada = valor },
        get tokenDragLastShown() { return gesto.tokenDragLastShown }, set tokenDragLastShown(valor) { gesto.tokenDragLastShown = valor },
        get tokenDragLifted() { return gesto.tokenDragLifted }, set tokenDragLifted(valor) { gesto.tokenDragLifted = valor },
        get draggingWallPointId() { return gesto.draggingWallPointId }, set draggingWallPointId(valor) { gesto.draggingWallPointId = valor },
        get draggingWallPointIndex() { return gesto.draggingWallPointIndex },
        get draggingRegionId() { return gesto.draggingRegionId }, set draggingRegionId(valor) { gesto.draggingRegionId = valor },
        get draggingRegionPointIndex() { return gesto.draggingRegionPointIndex },
        get pointDragAnchors() { return gesto.pointDragAnchors },
        get draggingWallBodyId() { return gesto.draggingWallBodyId }, set draggingWallBodyId(valor) { gesto.draggingWallBodyId = valor },
        get draggingRegionBodyId() { return gesto.draggingRegionBodyId }, set draggingRegionBodyId(valor) { gesto.draggingRegionBodyId = valor },
        get altDragRegionSource() { return gesto.altDragRegionSource }, set altDragRegionSource(valor) { gesto.altDragRegionSource = valor },
        get pendingAltClone() { return gesto.pendingAltClone }, set pendingAltClone(valor) { gesto.pendingAltClone = valor },
        get bodyGuideDrag() { return gesto.bodyGuideDrag }, set bodyGuideDrag(valor) { gesto.bodyGuideDrag = valor },
        get draggingLineId() { return gesto.draggingLineId }, set draggingLineId(valor) { gesto.draggingLineId = valor },
        get draggingLinePointIndex() { return gesto.draggingLinePointIndex },
        get draggingLightId() { return gesto.draggingLightId }, set draggingLightId(valor) { gesto.draggingLightId = valor },
        get lightRadiusDragSnapshot() { return gesto.lightRadiusDragSnapshot }, set lightRadiusDragSnapshot(valor) { gesto.lightRadiusDragSnapshot = valor },
        get resizingDrawingId() { return gesto.resizingDrawingId }, set resizingDrawingId(valor) { gesto.resizingDrawingId = valor },
        get resizingDrawingCorner() { return gesto.resizingDrawingCorner }, set resizingDrawingCorner(valor) { gesto.resizingDrawingCorner = valor },
        get resizingDrawingSnapshot() { return gesto.resizingDrawingSnapshot }, set resizingDrawingSnapshot(valor) { gesto.resizingDrawingSnapshot = valor },
        get resizingTokenId() { return gesto.resizingTokenId }, set resizingTokenId(valor) { gesto.resizingTokenId = valor },
        get resizingTokenSnapshot() { return gesto.resizingTokenSnapshot }, set resizingTokenSnapshot(valor) { gesto.resizingTokenSnapshot = valor },
        get resizingPropId() { return gesto.resizingPropId }, set resizingPropId(valor) { gesto.resizingPropId = valor },
        get resizingPropCorner() { return gesto.resizingPropCorner }, set resizingPropCorner(valor) { gesto.resizingPropCorner = valor },
        get resizingPropSnapshot() { return gesto.resizingPropSnapshot }, set resizingPropSnapshot(valor) { gesto.resizingPropSnapshot = valor },
        get areaMarqueeStart() { return gesto.areaMarqueeStart }, set areaMarqueeStart(valor) { gesto.areaMarqueeStart = valor },
        get areaMarqueeClickItem() { return gesto.areaMarqueeClickItem }, set areaMarqueeClickItem(valor) { gesto.areaMarqueeClickItem = valor },
        get ctrlTokenPress() { return gesto.ctrlTokenPress }, set ctrlTokenPress(valor) { gesto.ctrlTokenPress = valor },
        get areaSelectionDragBefore() { return gesto.areaSelectionDragBefore }, set areaSelectionDragBefore(valor) { gesto.areaSelectionDragBefore = valor },
        arrastoDoRotulo,
        get tokenDragSnapshot() { return gesto.tokenDragSnapshot }, set tokenDragSnapshot(valor) { gesto.tokenDragSnapshot = valor },
        get propDragSnapshot() { return gesto.propDragSnapshot }, set propDragSnapshot(valor) { gesto.propDragSnapshot = valor },
        get bodyDragSnapshot() { return gesto.bodyDragSnapshot }, set bodyDragSnapshot(valor) { gesto.bodyDragSnapshot = valor },
        get pinDragSnapshot() { return gesto.pinDragSnapshot }, set pinDragSnapshot(valor) { gesto.pinDragSnapshot = valor },
        get hoverKind() { return gesto.hoverKind }, set hoverKind(valor) { gesto.hoverKind = valor },
        get hoverCorner() { return gesto.hoverCorner }, set hoverCorner(valor) { gesto.hoverCorner = valor },
        get hoverTarget() { return gesto.hoverTarget }, set hoverTarget(valor) { gesto.hoverTarget = valor },
        get hoverGroupPoint() { return gesto.hoverGroupPoint }, set hoverGroupPoint(valor) { gesto.hoverGroupPoint = valor },
        redrawHover,
        get spaceHeld() { return gesto.spaceHeld },
        get panPathLearned() { return gesto.panPathLearned }, set panPathLearned(valor) { gesto.panPathLearned = valor },
        get textEditingId() { return gesto.textEditingId }, set textEditingId(valor) { gesto.textEditingId = valor },
        get textEditingReplacesAll() { return gesto.textEditingReplacesAll }, set textEditingReplacesAll(valor) { gesto.textEditingReplacesAll = valor },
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
        get ultimoToqueDoTracado() { return gesto.ultimoToqueDoTracado }, set ultimoToqueDoTracado(valor) { gesto.ultimoToqueDoTracado = valor },
        get fechadoPorDoisToquesEmMs() { return gesto.fechadoPorDoisToquesEmMs }, set fechadoPorDoisToquesEmMs(valor) { gesto.fechadoPorDoisToquesEmMs = valor },
        eSegundoToqueNoMesmoPonto,
        updateCursor,
        resolveHoverAtIdle,
        alcasDaSelecao,
        get portaDoCliqueDireito() { return gesto.portaDoCliqueDireito }, set portaDoCliqueDireito(valor) { gesto.portaDoCliqueDireito = valor },
        get tokenDoCliqueDireito() { return gesto.tokenDoCliqueDireito }, set tokenDoCliqueDireito(valor) { gesto.tokenDoCliqueDireito = valor },
        get selecaoDoCliqueDireito() { return gesto.selecaoDoCliqueDireito }, set selecaoDoCliqueDireito(valor) { gesto.selecaoDoCliqueDireito = valor },
        get cliqueNaSelecao() { return cliqueNaSelecao },
      }

      app.stage.on('pointerdown', (event) => apertarOPonteiro(contextoDoPonteiro, event))

      app.stage.on('pointerup', (event) => soltarOPonteiro(contextoDoPonteiro, event))

      app.stage.on('pointerupoutside', () => soltarForaDoCanvas(contextoDoPonteiro))

      app.stage.on('pointermove', (event) => moverOPonteiro(contextoDoPonteiro, event))

      const onDblClick = (event: MouseEvent) => duploCliqueNoMapa(contextoDoPonteiro, event)
      el.addEventListener('dblclick', onDblClick)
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
          if (gesto.portaDoCliqueDireito !== null || gesto.tokenDoCliqueDireito || gesto.selecaoDoCliqueDireito) return
          setMenuDaParede(menu)
        },
      })

      // O teclado do editor mora em `canvas/teclado.ts` (Fase 3 da arrumação). O estado vivo do
      // closure vai por get/set: o ponteiro e o teclado leem e trocam sempre o mesmo valor.
      const { onKeyDown, onDraftKeyDown, onKeyUp, runShortcut } = criarTecladoDoCanvas({
        get mode() { return gesto.mode },
        set mode(valor) { gesto.mode = valor },
        get spaceHeld() { return gesto.spaceHeld },
        set spaceHeld(valor) { gesto.spaceHeld = valor },
        get propDragSnapshot() { return gesto.propDragSnapshot },
        set propDragSnapshot(valor) { gesto.propDragSnapshot = valor },
        get laserKeyTimer() { return laserKeyTimer },
        set laserKeyTimer(valor) { laserKeyTimer = valor },
        get laserKeyTap() { return laserKeyTap },
        set laserKeyTap(valor) { laserKeyTap = valor },
        get laserPointer() { return laserPointer },
        get textEditingId() { return gesto.textEditingId },
        get corridorDraftPoints() { return gesto.corridorDraftPoints },
        get polygonDraftPoints() { return gesto.polygonDraftPoints },
        get pathDraftPoints() { return gesto.pathDraftPoints },
        soltarGuiaECopiaDoArrasto: () => {
          gesto.bodyGuideDrag = null
          gesto.pendingAltClone = null
        },
        soltarComecoDoMarquee: () => {
          gesto.areaMarqueeStart = null
          gesto.ctrlTokenPress = null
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
