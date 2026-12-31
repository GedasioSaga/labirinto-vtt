import { useDocumentosDoMestreStore } from '../../components/documentos/documentosDoMestreStore'
import { paredesTortasDoPiso } from '../../lib/alinhamento'
import { contextoDeCamadas } from '../../lib/camadas/consulta'
import { definirEstiloDaCena, estiloDoMapa } from '../../lib/estiloDoMapa'
import { definirSombrasDaCena } from '../../lib/sombra'
import { chaoQueLimita } from '../../lib/offFloor'
import { alturaDoPiso } from '../../lib/pisos'
import { personagensAtivos, sistemaAtivo, useAdventureStore } from '../../stores/adventureStore'
import { useAndarDeBaixoNoEditor } from '../../stores/andarDeBaixoNoEditorStore'
import { useAwayTokensStore } from '../../stores/awayTokensStore'
import { subscribeToBackgroundRedraw } from '../../stores/backgroundSubscription'
import { useBatalhaStore } from '../../stores/batalhaStore'
import { useCondicoesPropriasStore } from '../../stores/condicoesPropriasStore'
import { acesasNoMapaDoMestre, useCassinoDoMestreStore } from '../../stores/cassinoDoMestreStore'
import { useDesafiosStore } from '../../stores/desafiosStore'
import { useDocumentosStore } from '../../stores/documentosStore'
import { useDonosDasFichasStore } from '../../stores/donosDasFichasStore'
import { useFerramentaDoAbismo } from '../../stores/ferramentaDoAbismo'
import { type CameraOrigin, useFollowStore } from '../../stores/followStore'
import { subscribeToGridRedraw } from '../../stores/gridSubscription'
import { useLivroDoMestreStore } from '../../stores/livroDoMestreStore'
import type { MapStoreState } from '../../stores/mapa/estado'
import { useMapStore } from '../../stores/mapStore'
import { useParedesTortas } from '../../stores/paredesTortas'
import { usePatrulhaAndandoStore } from '../../stores/patrulhaAndandoStore'
import { subscribeToPropsRedraw } from '../../stores/propsSubscription'
import { useRpgStore } from '../../stores/rpgStore'
import { subscribeToShapesRedraw } from '../../stores/shapesSubscription'
import { useTelhadosNoEditor } from '../../stores/telhadosNoEditor'
import { useTerritorioStore } from '../../stores/territorioStore'
import { useTintaNoEditor } from '../../stores/tintaNoEditor'
import { subscribeToTokensRedraw } from '../../stores/tokensSubscription'
import type { criarGestoDoAbismo } from '../abismoNoEditor'
import type { criarGestoDoBarranco } from '../barrancoNoEditor'
import { preaquecerContornoDoChao, proximaTarefa } from '../aberturaDoEditor'
import { registrarCameraDaBatalha } from '../cameraDaBatalha'
import type { criarDesenhoSobPedido } from '../desenhoSobPedido'
import type { criarDesenhoDoAbismo } from '../drawAbismo'
import { drawParedesTortas } from '../drawAlinhamento'
import type { criarDesenhoDoBarranco } from '../drawBarranco'
import type { BordasNoEditor } from '../bordas/bordasNoEditor'
import type { TrilhosNoMapa } from '../ferrovia/trilhosNoMapa'
import type { CavernaNoMapa } from '../caverna/cavernaNoMapa'
import { faixasDoRelevo, type RelevoNoCanvas } from '../relevo/relevoNoMapa'
import type { ErupcaoNoCanvas } from '../erupcao/erupcaoNoMapa'
import type { CidadeNoMapa } from '../cidade/cidadeNoMapa'
import type { CarimbosComCopas } from '../copas/carimbosComCopas'
import type { createNomesDosLugaresRenderer } from '../drawNomesDosLugares'
import { haGuardaNoMapa } from '../drawNpcWatch'
import type { createNuvensRenderer } from '../drawNuvens'
import type { createRoomNamesRenderer } from '../drawRoomNames'
import { type createTexturasRenderer, vistaDaCamera } from '../drawTexturas'
import type { PinturaDeCima } from '../pinturaDeCima'
import type { createFantasmaDeTesteRenderer } from '../fantasmaDeTeste'
import type { createFogosDoMapa } from '../fogosDoMapa'
import { createGlideDaCamera } from '../glideDaCamera'
import type { createJudgeDoMapa } from '../judgeDoMapa'
import { watchDevicePixelRatio } from '../rendererResolution'
import type { ShapesLayer } from '../shapesRedraw'
import { criarFantasmaDoEndireitar, tracosDoEndireitar } from '../straightenGhost'
import type { createDebouncedTask } from '../textResolution'
import type { createTokensRenderer } from '../tokensRenderer'
import type { Camera } from '../world'
import { createZoomDaRoda } from '../zoomDaRoda'
import { FOLGA_DA_PLANTA_MS, prefersReducedMotion } from './apoioDoCanvas'
import { ouvirMovimento } from '../../lib/movimento'
import type { Application, Container, Graphics } from 'pixi.js'

/**
 * AS REAÇÕES DO MAPA no editor (`PixiCanvas.tsx`, Fase 3 da arrumação): as
 * assinaturas das stores que repintam a grade, as formas, as fichas, os objetos
 * e o fundo; o tamanho do canvas e a densidade do monitor; as camadas que
 * dependem da escala, o zoom da roda, o deslize e a câmera da batalha; o olho do
 * terreno, o estilo do mapa, as camadas, o piso e a planta das fichas; e o
 * fantasma do endireitar. Saiu do `useEffect` gigante sem mudar o
 * comportamento: `ligarAsReacoesDoMapa` roda no mesmo lugar, assina na mesma
 * ordem e devolve cada `unsubscribe*` para a limpeza de antes, que não mudou.
 */

/** O que o grupo usa do `useEffect` do canvas. Campo sem `readonly` = o grupo escreve nele. */
export interface ContextoDasReacoesDoMapa {
  readonly umaVezPorQuadro: (tarefa: () => void) => (() => void)
  readonly redrawGrid: () => void
  readonly redrawMapBounds: () => void
  readonly app: Application
  readonly destroyed: boolean
  readonly texturas: ReturnType<typeof createTexturasRenderer>
  readonly pinturaDeCima: PinturaDeCima
  readonly camera: Camera
  readonly fogos: ReturnType<typeof createFogosDoMapa>
  readonly judgeDoMapa: ReturnType<typeof createJudgeDoMapa>
  readonly pisosNaVista: { ajustarAVista: (vista: ReturnType<typeof vistaDaCamera>) => void }[]
  readonly el: HTMLDivElement
  readonly positionWorld: () => void
  readonly redrawShapes: () => void
  readonly hasDrawnFurniture: () => boolean
  readonly redrawProps: () => void
  readonly textResolutionTask: ReturnType<typeof createDebouncedTask>
  readonly desenhoDoBarranco: ReturnType<typeof criarDesenhoDoBarranco>
  readonly gestoDoBarranco: ReturnType<typeof criarGestoDoBarranco>
  readonly desenhoDoAbismo: ReturnType<typeof criarDesenhoDoAbismo>
  readonly gestoDoAbismo: ReturnType<typeof criarGestoDoAbismo>
  readonly redrawPins: () => void
  readonly redrawEditHandles: () => void
  readonly paintRegions: () => void
  readonly paredesTortasGraphics: Graphics
  readonly redrawShapeLayers: (only?: readonly ShapesLayer[]) => void
  readonly redrawTokens: () => void
  readonly redrawBackground: () => Promise<void>
  readonly redrawHover: () => void
  readonly redrawFantasma: () => void
  readonly applyCamera: (next: Camera, origin: CameraOrigin) => void
  readonly desenho: ReturnType<typeof criarDesenhoSobPedido>
  readonly tokensRenderer: ReturnType<typeof createTokensRenderer>
  readonly roomNamesRenderer: ReturnType<typeof createRoomNamesRenderer>
  readonly nomesDosLugares: ReturnType<typeof createNomesDosLugaresRenderer>
  readonly fantasmaRenderer: ReturnType<typeof createFantasmaDeTesteRenderer>
  readonly nuvens: ReturnType<typeof createNuvensRenderer>
  readonly sceneState: () => MapStoreState
  readonly relevoContainer: Container
  readonly carimbos: CarimbosComCopas
  readonly nuvensContainer: Container
  readonly redrawScene: () => void
  readonly atualizarPilha: () => { readonly formas: boolean; readonly moveis: boolean; }
  readonly redrawPisoDeBaixo: () => void
  plantaDasFichasTimer: ReturnType<typeof setTimeout> | null
  readonly straightenGhostGraphics: Graphics
  readonly bordasNoEditor: Pick<BordasNoEditor, 'camada'>
  readonly trilhosNoMapa: Pick<TrilhosNoMapa, 'camada'>
  readonly cidadeNoMapa: Pick<CidadeNoMapa, 'quintal' | 'telhados'>
  readonly cavernaNoMapa: Pick<CavernaNoMapa, 'chao' | 'rocha'>
  readonly erupcaoNoMapa: Pick<ErupcaoNoCanvas, 'faixas'>
  readonly relevoNoMapa: Pick<RelevoNoCanvas, 'base' | 'chao' | 'pedra' | 'pontes' | 'pontesPorCima'>
}

export function ligarAsReacoesDoMapa(ctx: ContextoDasReacoesDoMapa) {
  // Onda 3, item 21 — a moldura e a linha da borda dependem do MESMO gatilho
  // que a grade (câmera/showGrid/grid/gridShape e, desde 28/12/2026, a
  // largura e a altura: o tamanho novo aparece na hora, sem zoom).
  // Um redesenho por quadro: durante um arrasto de vista a câmera muda
  // várias vezes dentro do mesmo quadro, e a grade só precisa do último
  // valor (ver `umaVezPorQuadro`).
  const unsubscribeGrid = subscribeToGridRedraw(
    ctx.umaVezPorQuadro(() => {
      ctx.redrawGrid()
      ctx.redrawMapBounds()
    }),
  )
  // Grade e sombra fora do mapa são recortadas ao viewport (app.screen):
  // quando o renderer muda de tamanho, redesenha as duas sem mexer na
  // câmera. Sem isso a área nova ao maximizar ficava sem grade/sombra.
  ctx.app.renderer.on('resize', () => {
    if (ctx.destroyed) return
    ctx.redrawGrid()
    ctx.redrawMapBounds()
    // A textura repetida também é recortada à vista (`ajustarAVista`, drawTexturas.ts).
    ctx.texturas.ajustarAVista(vistaDaCamera(ctx.camera, ctx.app.screen))
    ctx.fogos.ajustarAVista(vistaDaCamera(ctx.camera, ctx.app.screen))
    ctx.judgeDoMapa.ajustarAVista(vistaDaCamera(ctx.camera, ctx.app.screen))
    for (const piso of ctx.pisosNaVista) piso.ajustarAVista(vistaDaCamera(ctx.camera, ctx.app.screen))
  })
  // O ResizePlugin do Pixi só escuta 'resize' da janela; o container pode
  // mudar de tamanho sem esse evento (layout, WebView2 maximizando) e o
  // canvas ficava preso no tamanho antigo, deixando o fundo da página à mostra.
  const containerResizeObserver = new ResizeObserver(() => {
    if (!ctx.destroyed) ctx.app.resize()
  })
  containerResizeObserver.observe(ctx.el)
  // Janela arrastada para outro monitor ou zoom do navegador: troca a
  // resolução (textos se refazem pelo runner resolutionChange) e o resize
  // emite 'resize', que redesenha grade e moldura acima.
  const stopWatchingResolution = watchDevicePixelRatio((resolution) => {
    if (ctx.destroyed) return
    ctx.app.renderer.resolution = resolution
    ctx.app.resize()
    // Pixel físico mudou de tamanho: reposiciona o world e realinha escada,
    // paredes, portas e alças — as camadas cujo portão lê a resolução
    // (grade e moldura já redesenham no 'resize' acima).
    ctx.positionWorld()
    ctx.redrawShapes()
    if (ctx.hasDrawnFurniture()) ctx.redrawProps()
    // Text com resolução fixa não segue o runner resolutionChange do Pixi.
    ctx.textResolutionTask.flush()
  })
  const pararDeOuvirAsFormas = subscribeToShapesRedraw(ctx.redrawShapes)
  // TAMANHO DO MAPA (28/12/2026): o chão, a máscara da grade, as texturas e o relevo são cortados na borda, e nenhum campo
  // que `subscribeToShapesRedraw` ouve muda com ela. O contorno do chão sai antes, numa tarefa só dele: num mapa grande e
  // cheio, ele e a pintura juntos travariam a tela. Outra cena não passa por aqui: a troca dela já repinta tudo.
  const pararDeOuvirOTamanho = useMapStore.subscribe((state, previous) => {
    if (state.map.id !== previous.map.id || (state.map.width === previous.map.width && state.map.height === previous.map.height)) return
    void preaquecerContornoDoChao(() => ctx.sceneState().map)
      .then(proximaTarefa)
      .then(() => {
        if (!ctx.destroyed) ctx.redrawShapes()
      })
  })
  const unsubscribeShapes = () => {
    pararDeOuvirAsFormas()
    pararDeOuvirOTamanho()
  }
  // BARRANCO: refaz só quando a entrada muda (barranco, piso, grade, risco escolhido), comparada por referência.
  const atualizarBarranco = () => ctx.desenhoDoBarranco.atualizar(ctx.gestoDoBarranco.entrada())
  atualizarBarranco()
  const unsubscribeBarranco = useMapStore.subscribe(atualizarBarranco)
  // ABISMO: o mesmo molde; o escolhido mora na loja da ferramenta.
  const atualizarAbismo = () => ctx.desenhoDoAbismo.atualizar(ctx.gestoDoAbismo.entrada())
  atualizarAbismo()
  const unsubscribeAbismo = useMapStore.subscribe(atualizarAbismo)
  const unsubscribeEscolhaDoAbismo = useFerramentaDoAbismo.subscribe(atualizarAbismo)
  // O par de um pino de viagem mora numa cena de FUNDO: ligar, desligar ou
  // apagar o par muda o cache da aventura sem tocar em `map.pins` daqui, e
  // o pino daqui precisa acender ou apagar mesmo assim.
  const unsubscribeTravelLinks = useAdventureStore.subscribe((state, previous) => {
    if (state.cache !== previous.cache || state.adventure !== previous.adventure || state.activeSceneId !== previous.activeSceneId) {
      ctx.redrawPins()
    }
  })
  // DESAFIOS: abrir ou fechar a ficha de um desafio (ou a página Jogos) acende ou apaga o selo dele.
  // O selo aberto também ganha (ou perde) os chips de canto do tamanho.
  const unsubscribeSeloAberto = useDesafiosStore.subscribe((state, previous) => {
    if (state.aberto !== previous.aberto) {
      ctx.redrawPins()
      ctx.redrawEditHandles()
    }
  })
  const unsubscribePaginaDoSelo = useLivroDoMestreStore.subscribe((state, previous) => {
    if (state.pagina !== previous.pagina) {
      ctx.redrawPins()
      ctx.redrawEditHandles()
    }
  })
  // DOCUMENTOS: o papel no chão segue o tipo do documento na biblioteca (fora do mapa), e o aberto na página acende.
  const unsubscribeBibliotecaDosDocumentos = useDocumentosStore.subscribe((state, previous) => {
    if (state.documentos !== previous.documentos) ctx.redrawPins()
  })
  // MINIATURA NO PINO: ligar e desligar o "Ver como jogador" troca a imagem pelo "!" e de volta.
  const unsubscribeMiniaturasComoJogador = useTintaNoEditor.subscribe((state, previous) => {
    if (state.comoJogador !== previous.comoJogador) ctx.redrawPins()
  })
  const unsubscribeDocumentoAberto = useDocumentosDoMestreStore.subscribe((state, previous) => {
    if (state.aberto !== previous.aberto) ctx.redrawPins()
    if (state.papelSelecionado !== previous.papelSelecionado) ctx.redrawEditHandles()
  })
  // O papel escolhido sai da escolha quando outra coisa entra nela (o conjunto,
  // o pino, a zona), quando a ferramenta ou o piso trocam: senão o Delete de
  // depois tiraria do mapa um papel que o mestre já não via escolhido.
  const unsubscribePapelEscolhido = useMapStore.subscribe((state, previous) => {
    if (useDocumentosDoMestreStore.getState().papelSelecionado === null) return
    const outraEscolha =
      (state.selection !== previous.selection && state.selection.length > 0) ||
      (state.selectedPinId !== previous.selectedPinId && state.selectedPinId !== null) ||
      (state.selectedConcealZoneId !== previous.selectedConcealZoneId && state.selectedConcealZoneId !== null)
    if (outraEscolha || state.activeTool !== previous.activeTool || state.pisoAtivo !== previous.pisoAtivo) {
      useDocumentosDoMestreStore.getState().selecionarPapel(null)
    }
  })
  // FILTRO "QUEM MANDA AQUI": ligar ou desligar pinta a camada de facções
  // pelo mesmo portão do redesenho parcial (só ela repinta).
  // Os botões dos telhados repintam as salas (marca do teto) e os telhados.
  // E o das copas (22/12/2026, item 20) troca só a opacidade da faixa delas, que é da pilha.
  const unsubscribeTelhados = useTelhadosNoEditor.subscribe((state, previous) => {
    if (ctx.destroyed) return
    ctx.paintRegions()
    if (state.copasTransparentes !== previous.copasTransparentes) ctx.atualizarPilha()
  })
  // MOSTRAR PAREDES TORTAS (17/11/2026): o laranja por cima das paredes de
  // 1° a 5° fora da reta, do piso em edição. Refaz ao ligar e desligar, e,
  // ligado, quando as paredes, as salas (a redonda não conta) ou o piso
  // mudam — a parede consertada perde o laranja na hora. Desligado não faz
  // conta nenhuma. A largura é em px de tela: o zoom passa por
  // `redrawScaleDependentLayers`, logo abaixo.
  //
  // As MESMAS paredes tortas na mesma escala não redesenham: puxar a ponta
  // de uma parede reta troca `map.walls` a cada pointermove, mas as tortas
  // continuam sendo os mesmos objetos. Medido no arrasto de ponta com 150
  // salas e 200 paredes tortas marcadas (17/11/2026, headless): redesenhar
  // sempre custava +18 ms na maior tarefa e +16 ms no quadro p95.
  let paredesTortasDesenhadas: readonly { x1: number; y1: number; x2: number; y2: number }[] = []
  let escalaDasParedesTortas = 0
  const redrawParedesTortas = (): void => {
    if (ctx.destroyed) return
    if (!useParedesTortas.getState().mostrar) {
      if (paredesTortasDesenhadas.length > 0) ctx.paredesTortasGraphics.clear()
      paredesTortasDesenhadas = []
      return
    }
    const { map, pisoAtivo } = useMapStore.getState()
    const tortas = paredesTortasDoPiso(map, pisoAtivo)
    const asMesmas = ctx.camera.scale === escalaDasParedesTortas && tortas.length === paredesTortasDesenhadas.length && tortas.every((parede, i) => parede === paredesTortasDesenhadas[i])
    if (asMesmas) return
    drawParedesTortas(ctx.paredesTortasGraphics, tortas, ctx.camera.scale)
    paredesTortasDesenhadas = tortas
    escalaDasParedesTortas = ctx.camera.scale
  }
  const unsubscribeParedesTortas = useParedesTortas.subscribe(redrawParedesTortas)
  const unsubscribeParedesTortasDoMapa = useMapStore.subscribe((state, previous) => {
    if (!useParedesTortas.getState().mostrar) return
    if (state.map.walls !== previous.map.walls || state.map.regions !== previous.map.regions || state.pisoAtivo !== previous.pisoAtivo) redrawParedesTortas()
  })
  const unsubscribeTerritorio = useTerritorioStore.subscribe((state, previous) => {
    if (state.filtroLigado !== previous.filtroLigado) ctx.redrawShapes()
  })
  // MACRO POR PONTO: abrir outro ponto no painel move o anel de destaque da rota.
  const unsubscribePontoAberto = usePatrulhaAndandoStore.subscribe((state, previous) => {
    if (state.pontoAberto !== previous.pontoAberto) ctx.redrawShapeLayers(['patrolRoutes'])
  })
  const unsubscribeTokens = subscribeToTokensRedraw(ctx.redrawTokens)
  // A store só troca de referência quando o conjunto de fichas fora da mesa muda.
  const unsubscribeAwayTokens = useAwayTokensStore.subscribe((state, previous) => {
    if (state.tokenIds !== previous.tokenIds) ctx.redrawTokens()
  })
  // CAMPO DE BATALHA: a vez, o golpe lançado, a reação e o contra-ataque mudam as marcas das fichas.
  const unsubscribeCampo = useBatalhaStore.subscribe((state, previous) => {
    if (state.cenas !== previous.cenas) ctx.redrawTokens()
  })
  // MAPA DE CONTINENTE: trocar o "Tipo de mapa" da cena ou a posse da sala troca disco por pino.
  const unsubscribeContinente = useMapStore.subscribe(
    (state) => state.map.continente === true || state.map.worldMap === true,
    () => ctx.redrawTokens(),
  )
  const unsubscribeDonos = useDonosDasFichasStore.subscribe((state, previous) => {
    if (state.posse !== previous.posse) ctx.redrawTokens()
  })
  // OLHOS DO GUARDA: porta que abre, parede que muda, rocha cavada ou relevo novo troca o que o guarda vê, e a
  // marca (?, !) em cima dele acompanha. Mapa sem guarda não repinta ficha nenhuma.
  const unsubscribeOlharDoGuarda = useMapStore.subscribe((state, previous) => {
    if (state.map.walls === previous.map.walls && state.map.cavernas === previous.map.cavernas && state.map.alturas === previous.map.alturas && chaoQueLimita(state.map) === chaoQueLimita(previous.map)) return
    if (haGuardaNoMapa(state.map)) ctx.redrawTokens()
  })
  // EFEITOS NAS FICHAS (22/12/2026, item 31): a condição que acende luz mora na ficha do sistema, que não está no mapa; sem
  // isto a luz dela só aparecia na próxima edição. Cena sem essa parte ligada não redesenha nada.
  const redesenharALuzDosEfeitos = (): void => {
    if (useMapStore.getState().map.efeitosNasFichas?.luz === true) ctx.redrawShapes()
  }
  // BARRA DE VIDA: a ficha mudou (o dano digitado pelo mestre ou pela sala, a
  // transformação ligada) ou o sistema trocou — a barra repinta na hora. O
  // renderer só repinta o token cuja vida mudou de valor.
  const unsubscribeVidaDasFichas = useAdventureStore.subscribe((state, previous) => {
    if (personagensAtivos(state) === personagensAtivos(previous) && sistemaAtivo(state) === sistemaAtivo(previous)) return
    ctx.redrawTokens()
    redesenharALuzDosEfeitos()
  })
  const unsubscribeSistemas = useRpgStore.subscribe((state, previous) => {
    if (state.biblioteca !== previous.biblioteca) ctx.redrawTokens()
  })
  // CONDIÇÕES NA FICHA (E4b): a condição criada mudou de cor ou de símbolo — a pastilha das fichas repinta.
  const unsubscribeCondicoesCriadas = useCondicoesPropriasStore.subscribe((state, previous) => {
    if (state.catalogo === previous.catalogo) return
    ctx.redrawTokens()
    redesenharALuzDosEfeitos()
  })
  const unsubscribeProps = subscribeToPropsRedraw(ctx.redrawProps)
  // CASSINO: alguém sentou ou saiu de uma máquina, e ela acende ou apaga no mapa.
  const unsubscribeCassino = useCassinoDoMestreStore.subscribe((state, previous) => {
    if (state.pecas !== previous.pecas && acesasNoMapaDoMestre(state) !== acesasNoMapaDoMestre(previous)) ctx.redrawProps()
  })
  const unsubscribeBackground = subscribeToBackgroundRedraw(() => {
    void ctx.redrawBackground()
  })
  // `subscribeToGridRedraw` (stores/gridSubscription.ts, fora do escopo
  // deste integrador) assina [camera, showGrid, grid, gridShape] — não
  // `gridOffset` (campo novo, F3). Assinatura extra só pra isso, mesmo
  // padrão de unsubscribeHiddenLayersForTokensAndProps logo abaixo:
  // sem ela, mudar SÓ o deslocamento (sem mudar cellSize junto) em
  // GridAlignControls não redesenharia a grade real.
  const unsubscribeGridOffset = useMapStore.subscribe(
    (state) => state.map.gridOffset,
    () => ctx.redrawGrid(),
  )
  // Só a escala importa para o piso de 1 px das paredes e para o contorno
  // de seleção (px de tela): pan não muda a largura na tela, então não
  // redesenha a cada movimento de arrasto. Um por quadro: uma rolada de
  // roda entrega vários eventos dentro do mesmo quadro. A escala vem da
  // store na hora de desenhar, não do argumento do listener, pra valer
  // sempre a última (ver `umaVezPorQuadro`).
  //
  // O zoom passa pelo MESMO portão de `redrawShapes`: repinta só as
  // camadas cuja pintura lê a escala — paredes e portas, escadas, o
  // marcador das luzes (o halo fica), e, com algo selecionado, o contorno
  // da sala ou do desenho selecionado e as alças. Chão, salas não
  // selecionadas, nomes, zonas, pinos e rótulos ficam parados.
  //
  // Durante o giro da roda nem esse portão roda: o `world` só escala e a
  // geometria é refeita uma vez quando a roda para (zoomDaRoda.ts). Os
  // nomes seguem por quadro: só mudam a escala do próprio texto.
  const redrawScaleDependentLayers = () => {
    ctx.redrawShapes()
    // Móvel desenhado tem fio em px de tela, como a parede. Objeto de
    // imagem não muda com o zoom: mapa sem móvel não redesenha nada aqui.
    if (ctx.hasDrawnFurniture()) ctx.redrawProps()
    // O anel de hover também é de px de tela. Sem alvo, só limpa o que já
    // estava vazio. `redrawHover` mora junto do estado de hover, mais
    // abaixo: esta função só roda depois da montagem (roda parada ou
    // quadro seguinte), nunca durante ela.
    ctx.redrawHover()
    // Anel e ligação do fantasma da ficha de teste: traço e ponto em px de tela.
    ctx.redrawFantasma()
    // Faixa e anel das paredes tortas: px de tela. Desligado, só limpa o que já estava vazio.
    redrawParedesTortas()
  }
  const zoomDaRoda = createZoomDaRoda({
    redesenhar: () => {
      if (!ctx.destroyed) redrawScaleDependentLayers()
    },
    redesenharNoQuadro: ctx.umaVezPorQuadro(redrawScaleDependentLayers),
  })
  // "Ir até lá" deslizando (ver o pedido de câmera, lá em cima): o zoom do
  // deslize passa pelo zoom adiado, e a geometria é refeita uma vez no fim.
  const glideDaCamera = createGlideDaCamera({
    lerCamera: () => ctx.camera,
    aplicar: (next) => ctx.applyCamera(next, 'pedido'),
    redesenhar: () => {
      if (!ctx.destroyed) redrawScaleDependentLayers()
    },
    zoom: zoomDaRoda,
    ticker: ctx.desenho.relogio,
  })
  // D7 da batalha (`cameraDaBatalha.ts`): a ficha da vez fora da tela ou na borda vem para a vista, sem zoom.
  // Seguindo um jogador, o mestre não é puxado.
  const soltarCameraDaBatalha = registrarCameraDaBatalha({
    pontoDaFicha: (tokenId) => {
      const ficha = ctx.tokensRenderer.involucroDe?.(tokenId) ?? null
      return ficha === null || ficha.destroyed ? null : ficha.getGlobalPosition()
    },
    camera: () => ctx.camera,
    tela: () => ({ width: ctx.app.screen.width, height: ctx.app.screen.height }),
    // T4: à vista = sem painel, faixa da ordem ou menu da vez por cima da ficha.
    elemento: () => ctx.app.canvas,
    irPara: (alvo) => {
      if (useFollowStore.getState().playerId !== null) return
      if (prefersReducedMotion()) ctx.applyCamera(alvo, 'pedido')
      else glideDaCamera.deslizar(alvo)
    },
    destino: () => glideDaCamera.destino(),
  })
  const syncLabelsToScale = ctx.umaVezPorQuadro(() => {
    const { scale } = useMapStore.getState().camera
    // Nomes de sala/token: tamanho mínimo na tela e somem abaixo de 30% (screenLabel.ts).
    ctx.roomNamesRenderer.setCameraScale(scale)
    ctx.tokensRenderer.setCameraScale(scale)
    // Pílula dos lugares: tamanho fixo na tela, e a colisão refeita em px de tela.
    ctx.nomesDosLugares.setCameraScale(scale)
    // A etiqueta "Teste" do fantasma escala como os nomes das fichas.
    ctx.fantasmaRenderer.setCameraScale(scale)
    // De perto, o corpo da nuvem esmaece (a sombra não): só opacidade.
    ctx.nuvens.setTela(scale, ctx.app.screen.width)
  })
  const unsubscribeCameraScaleForWalls = useMapStore.subscribe(
    (state) => state.camera.scale,
    () => {
      syncLabelsToScale()
      zoomDaRoda.escalaMudou()
    },
  )
  // tokensSubscription.ts/propsSubscription.ts (fora do escopo deste
  // integrador) só assinam [map.tokens/map.props, selection] — nenhum dos
  // dois vê `map.hiddenLayers` mudar, então ocultar a camada 'tokens' ou
  // 'objetos'/'decoracao' pelo LayersPanel não redesenharia essas camadas
  // sozinho. Assinatura extra, só pra isso, sem duplicar a lógica de redraw.
  // TERRENO (fatia 6): o olho do mestre da camada esconde texturas, relevo,
  // carimbos e nuvens (presos em Terreno, sem camada por item). Por
  // `renderable`, não `visible`: o `visible` dessas camadas é da montagem em
  // fatias da troca de cena, e os dois não podem brigar.
  const aplicarOlhoDoTerreno = () => {
    const camadas = contextoDeCamadas(ctx.sceneState().map)
    const mostra = camadas.mestreVe('terreno')
    ctx.cidadeNoMapa.telhados.renderable = camadas.mestreVe('telhados')
    for (const no of [ctx.texturas.camada, ctx.pinturaDeCima.camadas.sobreOChao, ctx.pinturaDeCima.camadas.naCaverna, ctx.relevoContainer, ctx.trilhosNoMapa.camada, ctx.cavernaNoMapa.chao, ctx.cavernaNoMapa.rocha, ...faixasDoRelevo(ctx.relevoNoMapa), ...ctx.erupcaoNoMapa.faixas, ctx.cidadeNoMapa.quintal, ctx.carimbos.camada, ctx.carimbos.copas, ctx.bordasNoEditor.camada, ctx.nuvensContainer]) no.renderable = mostra
  }
  aplicarOlhoDoTerreno()
  const unsubscribeHiddenLayersForTokensAndProps = useMapStore.subscribe(
    (state) => state.map.hiddenLayers,
    () => {
      ctx.redrawTokens()
      ctx.redrawProps()
      aplicarOlhoDoTerreno()
    },
  )
  // VISTA DOS MÓVEIS (Meio-Termo): trocar a vista da cena não toca em `map.props`; os móveis repintam com ela.
  const unsubscribeVistaDosMoveis = useMapStore.subscribe((state) => state.map.vistaDosMoveis, () => ctx.redrawProps())
  // ESTILO DO MAPA (Atual, Simples, Desenhado): trocar no seletor, desfazer, ou
  // abrir outra cena repinta tudo; as camadas passam pelo portão do estilo
  // (`ShapesSnapshot.estilo`) e o barranco compara o estilo dele.
  const unsubscribeEstiloDoMapa = useMapStore.subscribe(
    (state) => estiloDoMapa(state.map),
    (estilo) => {
      if (!definirEstiloDaCena(estilo)) return
      ctx.redrawScene()
      atualizarBarranco()
    },
  )
  // SOMBRAS (22/12/2026, itens 1 e 2, `lib/sombra.ts`): se a sombra pintada dentro das peças muda, repinta tudo; senão só as
  // formas, pelo portão delas. A do chão tem relógio próprio (`sombra/noEditor.ts`).
  const unsubscribeSombras = useMapStore.subscribe(
    (state) => state.map.sombras,
    (sombras) => {
      if (definirSombrasDaCena(sombras)) ctx.redrawScene()
      else ctx.redrawShapes()
    },
  )
  // CAMADAS: mover uma camada na lista ou mudar a opacidade dela não toca nas
  // listas do mapa, então nenhuma assinatura acima acorda. A pilha remonta
  // (troca os containers de lugar, ajusta o alpha) sem repintar. Só quando um
  // par ganha ou perde nó (faixa dividida que se separa, camada livre que
  // some) repintam as camadas que dividem itens por nó, pelos portões delas.
  // A silhueta que recorta a grade não mora na pilha: ela se refaz só quando
  // Salas ou Chão chegam a 0% ou saem de lá. No meio do slider, nada repinta.
  const unsubscribeCamadas = useMapStore.subscribe((state, previous) => {
    if (state.map.modeloCamadas === previous.map.modeloCamadas && state.map.opacidadeDasCamadas === previous.map.opacidadeDasCamadas) return
    const pilhaMudou = ctx.atualizarPilha()
    if (pilhaMudou.formas) ctx.redrawShapes()
    else {
      const [antes, agora] = [contextoDeCamadas(previous.map), contextoDeCamadas(state.map)]
      if (antes.aparece('salas') !== agora.aparece('salas') || antes.aparece('chao') !== agora.aparece('chao')) ctx.redrawShapeLayers(['gridMask'])
    }
    if (pilhaMudou.moveis) ctx.redrawProps()
  })
  // PISOS NA MESMA CENA: outro piso em edição é outra planta inteira na tela.
  const pararDeOuvirPisoAtivo = useMapStore.subscribe((state) => state.pisoAtivo, () => ctx.redrawScene())
  // ANIMAÇÕES: a pessoa ligou ou reduziu com o mapa aberto (ou o Windows mudou). O redesenho troca o que é parado pelo que
  // se move, e o reposicionar acorda a água e a cachoeira, que só religam o relógio com a câmera.
  const pararDeOuvirMovimento = ouvirMovimento(() => {
    if (ctx.destroyed) return
    ctx.redrawScene()
    ctx.positionWorld()
  })
  const unsubscribePisoAtivo = () => {
    pararDeOuvirPisoAtivo()
    pararDeOuvirMovimento()
  }
  // TERRENO ALTO: a "Altura" do piso em edição (painel do piso, ou o Ctrl+Z dela) e a escolha Borrado/Nítido/Não ver
  // só mudam o andar de baixo.
  const pararDeOuvirAltura = useMapStore.subscribe((state) => alturaDoPiso(state.map, state.pisoAtivo), () => ctx.redrawPisoDeBaixo())
  const pararDeOuvirModo = useAndarDeBaixoNoEditor.subscribe(() => ctx.redrawPisoDeBaixo())
  const unsubscribeAlturaDoPiso = () => {
    pararDeOuvirAltura()
    pararDeOuvirModo()
  }
  // TERRENO ALTO: o que muda no térreo (a ficha que anda, a porta que o jogador abre) entra no andar de baixo com folga:
  // no máximo uma vez a cada FOLGA_DA_PLANTA_MS, com o estado mais novo, e só o que mudou lá (pixi/pisoDeBaixoNoEditor.ts).
  const unsubscribeFichasDaPlanta = useMapStore.subscribe(
    (state) => state.map,
    () => {
      if (ctx.plantaDasFichasTimer !== null || useMapStore.getState().pisoAtivo < 1) return
      ctx.plantaDasFichasTimer = setTimeout(() => {
        ctx.plantaDasFichasTimer = null
        ctx.redrawPisoDeBaixo()
      }, FOLGA_DA_PLANTA_MS)
    },
  )
  // ENDIREITAR (pedido 5, fatia 4): a store não avisa que endireitou, então
  // cada mudança dela é comparada com a anterior (`tracosDoEndireitar`; o
  // caminho comum é comparação de referência). O `data-` conta os traços na
  // tela para o e2e ver um fantasma que vive 150 ms.
  ctx.el.dataset.straightenGhost = '0'
  const straightenGhost = criarFantasmaDoEndireitar({
    graphics: ctx.straightenGhostGraphics,
    ticker: ctx.desenho.relogio,
    movimentoReduzido: prefersReducedMotion,
    escalaDaCamera: () => ctx.camera.scale,
    resolucao: () => ctx.app.renderer.resolution,
    aoMudar: (tracos) => {
      ctx.el.dataset.straightenGhost = String(tracos)
    },
  })
  const unsubscribeStraightenGhost = useMapStore.subscribe((state, previous) => {
    const tracos = tracosDoEndireitar(previous, state)
    if (tracos !== null) straightenGhost.mostrar(tracos)
  })

  return { unsubscribeGrid, containerResizeObserver, stopWatchingResolution, unsubscribeShapes, unsubscribeBarranco, unsubscribeAbismo, unsubscribeEscolhaDoAbismo, unsubscribeTravelLinks, unsubscribeSeloAberto, unsubscribeCassino, unsubscribePaginaDoSelo, unsubscribeBibliotecaDosDocumentos, unsubscribeMiniaturasComoJogador, unsubscribeDocumentoAberto, unsubscribePapelEscolhido, unsubscribeTelhados, unsubscribeParedesTortas, unsubscribeParedesTortasDoMapa, unsubscribeTerritorio, unsubscribePontoAberto, unsubscribeTokens, unsubscribeAwayTokens, unsubscribeCampo, unsubscribeContinente, unsubscribeDonos, unsubscribeOlharDoGuarda, unsubscribeVidaDasFichas, unsubscribeSistemas, unsubscribeCondicoesCriadas, unsubscribeProps, unsubscribeBackground, unsubscribeGridOffset, zoomDaRoda, glideDaCamera, soltarCameraDaBatalha, unsubscribeCameraScaleForWalls, unsubscribeHiddenLayersForTokensAndProps, unsubscribeVistaDosMoveis, unsubscribeEstiloDoMapa, unsubscribeCamadas, unsubscribePisoAtivo, unsubscribeAlturaDoPiso, unsubscribeFichasDaPlanta, straightenGhost, unsubscribeStraightenGhost, unsubscribeSombras }
}
