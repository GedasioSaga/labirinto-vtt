

import { useCallback, useEffect, useLayoutEffect, useRef, useState, type CSSProperties } from 'react'
import { DoorContextMenu } from '../components/DoorContextMenu'
import { MenuDaSelecao } from '../components/MenuDaSelecao'
import { VidaNaFicha } from '../components/ficha/VidaNaFicha'
import { ComSaida } from '../components/grimorio/ComSaida'
import { Application } from 'pixi.js'
import { type DesenhoSobPedido } from './desenhoSobPedido'

import { currentRendererResolution } from './rendererResolution'
import { guardarAsVagasDoLote } from './vagaNoLote'
import { useMapStore } from '../stores/mapStore'
import { definirEstiloDaCena, estiloDoMapa } from '../lib/estiloDoMapa'
import { definirSombrasDaCena } from '../lib/sombra'


import { mapaDoPiso } from '../lib/pisos'






import { esperarAGpuSossegar, preaquecerContornoDoChao, proximaTarefa } from './aberturaDoEditor'





import { type Bounds, type Camera, type PassoDaCamera, type Point } from './world'
// Onda 2, item 16 (Frente C) — número ao vivo durante o arrasto de forma.

// Onda 2, item 14 (Frente E) — Shift trava proporção em rect/room/ellipse.





import { type GridAlignResult } from '../lib/gridAlign'
import type { NameEditorState } from './canvas/tiposDoGesto'
import { criarEstadoDoGesto } from './canvas/estadoDoGesto'
import type { ContextoDoEditor } from './canvas/contextoDoEditor'
import { criarLigacoesTardias } from './canvas/ligacoesTardias'
import { montarACenaDoEditor } from './canvas/montagemDoEditor'
import { ligarOGestoDoEditor } from './canvas/gestoDoEditor'
import { limparOEditor } from './canvas/limpezaDoEditor'










import { roomLabelEditorLook, roomLabelFontSize, type RoomLabelEditorLook } from './drawRoomNames'

























import { nextTokenName } from '../lib/mapFactory'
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
import { type MenuDaParede } from './wallGesture'
import { visibleRegions } from '../lib/layers'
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
import { selectionOfItem } from '../lib/selectionModel'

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
  const cameraRequestRef = useRef<((request: { camera: Camera | null; focus?: Point; fit?: Bounds; passo?: PassoDaCamera }) => void) | null>(null)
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
    guardarAsVagasDoLote()
    const app = new Application()
    // ESTILO DO MAPA: o da cena aberta, antes da primeira pintura (a troca chega pela assinatura em `setup`).
    definirEstiloDaCena(estiloDoMapa(useMapStore.getState().map))
    // E as sombras dela (22/12/2026, item 1), pelo mesmo motivo.
    definirSombrasDaCena(useMapStore.getState().map.sombras)
    // O que a montagem, o gesto e a limpeza (`canvas/*DoEditor.ts`) usam daqui: os mesmos valores do fechamento de antes.
    const contextoDoEditor: ContextoDoEditor = {
      el,
      app,
      get destroyed() { return destroyed },
      get initialized() { return initialized }, set initialized(valor) { initialized = valor },
      onContextoPerdido,
      gridAlignPreview,
      onBackgroundImageSizeChange,
      openNameEditor,
      setDoorMenu,
      setMenuDaSelecao,
      setMenuDaParede,
      desenhoRef,
      onImageExporterChangeRef,
      aoMudarFabricanteDeMiniaturaRef,
      onLaserMoveRef,
      onNoiseRef,
      onTravelPinRef,
      menuDoTokenRef,
      aoEscolherFichaRef,
      aoEscolherCasaRef,
      onFichaNaTelaRef,
      consultaDaFichaRef,
      focusObstaclesRef,
      onRoomCreatedRef,
      onShowShortcutsRef,
      gridAlignOverlayRedrawRef,
      resetZoomRequestRef,
      batalhaLigadaRef,
      gradeDaBatalhaRedrawRef,
      vezTokenIdRef,
      redrawTokensRef,
      fotoDaFormaRef,
      selosNasFichasRef,
      judgeRef,
      redrawJudgeRef,
      gestoDoJudgeRef,
      lerFilaDoJudgeRef,
      onJudgeSoltoRef,
      fantasmaDeTesteRef,
      fichaDoFantasmaRef,
      redrawFantasmaRef,
      cameraRequestRef,
      editingRoomRef,
    }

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
      const gesto = criarEstadoDoGesto()
      const tardias = criarLigacoesTardias()
      const cena = montarACenaDoEditor(contextoDoEditor, gesto, tardias)
      if (cena === null) return
      const ligado = ligarOGestoDoEditor(contextoDoEditor, gesto, tardias, cena)
      return () => limparOEditor(contextoDoEditor, cena, ligado)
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
      <VidaNaFicha />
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
