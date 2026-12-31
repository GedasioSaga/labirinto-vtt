import type { criarCalculoDoAlcance } from '../../../lib/batalha/alcanceNoCampo'
import type { Casa } from '../../../lib/batalha/blocos'
import { acoesDaCarta } from '../../../lib/batalha/golpe'
import { CAMPO_VAZIO, type CampoDaBatalha, campoDoMestre } from '../../../lib/batalha/marcasNoCampo'
import { cartaDaVez } from '../../../lib/batalha/turnos'
import { muralhasDasZonas } from '../../../lib/batalha/zona'
import { contextoDeCamadas } from '../../../lib/camadas/consulta'
import { computeAlignedGridLines, correNaBeira, semLinhaNaBeira, type GridAlignResult } from '../../../lib/gridAlign'
import { visibleRegions, visibleWalls } from '../../../lib/layers'
import { fundoGrande } from '../../../regras/fundosGrandes'
import { equipesAtivas, periodoDaSessao, personagensAtivos, sistemaAtivo, useAdventureStore } from '../../../stores/adventureStore'
import { comAtmosferaDaCampanha } from '../../../stores/atmosferaDaCampanha'
import { mirasParaDesenhar, useMiraNoMapa } from '../../../stores/batalha/miraNoMapa'
import { useBatalhaStore } from '../../../stores/batalhaStore'
import { fundoNoMapaDoMestre } from '../../../stores/fundoNoEditorStore'
import { useCondicoesPropriasStore } from '../../../stores/condicoesPropriasStore'
import { useMapStore } from '../../../stores/mapStore'
import { useRpgStore } from '../../../stores/rpgStore'
import type { MapStoreState } from '../../../stores/mapa/estado'
import type { MapData } from '../../../types/map'
import type { criarAlcanceDaBatalha } from '../../alcanceDaBatalha'
import type { criarAlcanceDoGolpe } from '../../alcanceDoGolpe'
import { aurasNoMapa, type criarAurasDaBatalha } from '../../drawAuras'
import type { createFloorRenderer } from '../../drawFloor'
import { drawGrid } from '../../drawGrid'
import { drawGridAlignOverlay } from '../../drawGridAlignOverlay'
import { drawHexGrid } from '../../drawHexGrid'
import { desenharLinhaDaBorda, drawMapBounds } from '../../drawMapBounds'
import type { createNomesDosLugaresRenderer } from '../../drawNomesDosLugares'
import { drawTriGrid } from '../../drawTriGrid'
import { desenharZonasNaCamada, zonasNoMapa } from '../../drawZonas'
import type { criarFiosDaBatalha } from '../../fiosDaBatalha'
import { buildFloorMask } from '../../floorMask'
import type { criarGradeDaBatalha } from '../../gradeDaBatalha'
import { computeVisibleHexCenters, type Point } from '../../hexGrid'
import { pixelGrid, presencaDaGrade } from '../../pixelAlign'
import { computeVisibleTriEdges } from '../../triGrid'
import { criarPortaoDaVista } from '../../vistaCoberta'
import type { Camera } from '../../world'
import { OUTSIDE_FLOOR_GRID_ALPHA, OUTSIDE_FLOOR_GRID_COLOR, prefersReducedMotion } from '../apoioDoCanvas'
import type { Application, Graphics } from 'pixi.js'
import type { RefObject } from 'react'

/**
 * A GRADE DO MAPA no editor (`PixiCanvas.tsx`, Fase 3 da arrumação): a vista
 * (`computeViewport`), a grade dentro e fora do chão com as máscaras, a grade
 * da batalha com o alcance, as auras, as zonas e os fios por cima, a moldura
 * do mapa e a prévia de "Alinhar grade à imagem". Saiu do `useEffect` gigante
 * sem mudar o comportamento: `criarGradeDoMapa` roda no mesmo lugar (a
 * assinatura da mira nasce na mesma ordem) e devolve as funções de antes.
 */

/** O que o grupo usa do `useEffect` do canvas. Campo sem `readonly` = o grupo escreve nele. */
export interface ContextoDaGradeDoMapa {
  readonly exportScene: { map: MapData; viewport: { left: number; top: number; right: number; bottom: number }; paraJogadores: boolean } | null
  readonly camera: Camera
  readonly app: Application
  readonly sceneState: () => MapStoreState
  readonly gridGraphics: Graphics
  readonly gridOutsideGraphics: Graphics
  gridHasFloor: boolean
  readonly floorRenderer: ReturnType<typeof createFloorRenderer>
  readonly gridFloorMask: Graphics
  readonly gridOutsideMask: Graphics
  readonly calcularAlcance: ReturnType<typeof criarCalculoDoAlcance>
  readonly batalhaLigadaRef: RefObject<boolean>
  readonly alcanceDoGolpe: ReturnType<typeof criarAlcanceDoGolpe>
  readonly alcanceDaBatalha: ReturnType<typeof criarAlcanceDaBatalha>
  readonly aurasDaBatalha: ReturnType<typeof criarAurasDaBatalha>
  readonly fiosDaBatalha: ReturnType<typeof criarFiosDaBatalha>
  readonly nomesDosLugares: ReturnType<typeof createNomesDosLugaresRenderer>
  readonly gradeDaBatalha: ReturnType<typeof criarGradeDaBatalha>
  readonly mapBoundsGraphics: Graphics
  readonly linhaDaBorda: Graphics
  readonly gridAlignOverlayGraphics: Graphics
}

export function criarGradeDoMapa(ctx: ContextoDaGradeDoMapa) {
  const computeViewport = () =>
    ctx.exportScene !== null
      ? ctx.exportScene.viewport
      : {
          left: -ctx.camera.x / ctx.camera.scale,
          top: -ctx.camera.y / ctx.camera.scale,
          right: (ctx.app.screen.width - ctx.camera.x) / ctx.camera.scale,
          bottom: (ctx.app.screen.height - ctx.camera.y) / ctx.camera.scale,
        }

  const redrawGrid = () => {
    const { map } = ctx.sceneState()
    if (!map.showGrid) {
      // Contexto compartilhado: limpa as duas camadas (dentro e fora do piso).
      // DESEMPENHO (F8): só se havia traço. Limpar o vazio a cada quadro de pan
      // marcava o Graphics como mudado e o Pixi refazia o lote do mundo inteiro.
      if (ctx.gridGraphics.context.instructions.length > 0) ctx.gridGraphics.clear()
      // E fora do desenho: a grade vazia ainda pagava as duas máscaras de stencil
      // do piso (4 chamadas de desenho por quadro, sem pintar nada).
      ctx.gridGraphics.renderable = false
      ctx.gridOutsideGraphics.renderable = false
      return
    }
    ctx.gridGraphics.renderable = true
    ctx.gridOutsideGraphics.renderable = true
    const viewport = computeViewport()
    // Traço branco opaco; cor e opacidade saem do tint/alpha de cada camada.
    const lineSettings = { ...map.gridSettings, color: '#ffffff', opacity: 1 }
    // A imagem exportada sai sem a grade que corre em cima da beira do papel, nas três formas.
    const papel = ctx.exportScene?.viewport
    const pixelDaImagem = 1 / ctx.camera.scale
    const naBeiraDoPapel = papel === undefined ? undefined : (a: Point, b: Point): boolean => correNaBeira(a, b, papel, pixelDaImagem)
    if (map.gridShape === 'hex') {
      drawHexGrid(ctx.gridGraphics, computeVisibleHexCenters(map.grid, viewport), map.grid, lineSettings, naBeiraDoPapel)
    } else if (map.gridShape === 'triangle') {
      // F3, dívida "grid-triangular" (agente C6): matemática pronta em
      // triGrid.ts, só faltava este call site — snap (tokenInteraction.ts,
      // fora da minha lista de escrita) ainda cai no snap quadrado padrão
      // para esta forma; ver relatório.
      const arestas = computeVisibleTriEdges(map.grid, viewport)
      drawTriGrid(ctx.gridGraphics, naBeiraDoPapel === undefined ? arestas : arestas.filter(({ a, b }) => !naBeiraDoPapel(a, b)), lineSettings)
    } else {
      // computeAlignedGridLines (lib/gridAlign.ts, agente C5) no lugar de
      // computeVisibleGridLines (pixi/grid.ts): a única diferença é somar
      // gridOffset — com offset ausente (undefined -> {0,0}) as duas
      // produzem exatamente as mesmas linhas (comentário no topo da
      // função), então nenhum mapa que nunca usou "Alinhar grade à
      // imagem" muda de aparência.
      // Quadrada: cada linha no pixel físico, `lineWidth` em px de tela.
      const pixel = pixelGrid(ctx.camera.scale, ctx.app.renderer.resolution, map.gridSettings.lineWidth)
      const linhas = computeAlignedGridLines(map.grid, map.gridOffset ?? { x: 0, y: 0 }, viewport)
      drawGrid(ctx.gridGraphics, papel === undefined ? linhas : semLinhaNaBeira(linhas, papel, pixelDaImagem), viewport, lineSettings, pixel)
    }
    applyGridStyle()
  }

  /** Cor/opacidade das duas camadas da grade e máscara ligada só com piso. */
  const applyGridStyle = () => {
    const { gridSettings, grid } = ctx.sceneState().map
    const presenca = presencaDaGrade(grid * ctx.camera.scale)
    ctx.gridGraphics.tint = gridSettings.color
    ctx.gridGraphics.alpha = gridSettings.opacity * presenca
    ctx.gridOutsideGraphics.visible = ctx.gridHasFloor
    ctx.gridOutsideGraphics.tint = OUTSIDE_FLOOR_GRID_COLOR
    ctx.gridOutsideGraphics.alpha = gridSettings.opacity > 0 ? OUTSIDE_FLOOR_GRID_ALPHA * presenca : 0
  }

  /**
   * Silhueta do piso para a grade. Com piso: grade forte dentro, apagada fora. Sem piso (mapa só
   * com imagem de fundo, por exemplo): a grade inteira como antes.
   */
  const redrawGridMask = () => {
    const { map } = ctx.sceneState()
    const rasterMode = map.floorStyle.renderMode === 'raster'
    // A grade é faixa fixa, fora do alfa da pilha: Salas e Chão a 0% saem da silhueta como se ocultos (`aparece`).
    const camadas = contextoDeCamadas(map)
    const floorPolygons = rasterMode || !camadas.aparece('chao') ? [] : ctx.floorRenderer.polygons()
    const hasFloor = buildFloorMask(
      ctx.gridFloorMask,
      camadas.aparece('salas') ? visibleRegions(map.regions, map.hiddenLayers) : [],
      visibleWalls(map.walls, map.hiddenLayers),
      floorPolygons,
    )
    if (hasFloor !== ctx.gridHasFloor) {
      ctx.gridHasFloor = hasFloor
      if (hasFloor) {
        ctx.gridGraphics.setMask({ mask: ctx.gridFloorMask })
        ctx.gridOutsideGraphics.setMask({ mask: ctx.gridOutsideMask, inverse: true })
      } else {
        ctx.gridGraphics.mask = null
        ctx.gridOutsideGraphics.mask = null
      }
    }
    applyGridStyle()
  }

  /**
   * Onda 3, item 21 (Frente E) — moldura do mapa (`width*grid` ×
   * `height*grid`) + sombra da área fora dela dentro do viewport visível.
   * Mesmo gatilho de `redrawGrid` (chamada sempre junto dela, nunca
   * sozinha): depende do MESMO `viewport` recomputado a cada pan/zoom, e
   * de `width`/`height`/`grid`, que mudam junto de `grid` na assinatura
   * de `subscribeToGridRedraw` (ver comentário mais abaixo).
   */
  /**
   * CAMPO DE BATALHA (protótipo de 19/11): o lado, o anel e o alvo de cada ficha
   * na cena aberta (`lib/batalha/marcasNoCampo.ts`), lidos da batalha da sessão.
   * A imagem exportada é do mapa, não da sessão: sai sem nada.
   */
  const campoDaCena = (): CampoDaBatalha => {
    if (ctx.exportScene !== null) return CAMPO_VAZIO
    const { map } = ctx.sceneState()
    const turnos = useBatalhaStore.getState().cenas[useAdventureStore.getState().activeSceneId ?? map.id]?.turnos ?? null
    if (turnos === null) return CAMPO_VAZIO
    const aventura = useAdventureStore.getState()
    return campoDoMestre({
      turnos,
      personagemDaFicha: new Map(map.tokens.map((token) => [token.id, token.characterId ?? null])),
      equipes: equipesAtivas(aventura),
      personagens: personagensAtivos(aventura),
    })
  }
  /**
   * Os blocos que sobram à ficha da vez (o "Mov" da regra do campo menos o
   * andado), só na hora de andar: sem golpe esperando reação nem contra-ataque
   * segurando a vez. `null` = nada a mostrar (sem limite, sem vez, exportação).
   */
  const alcanceDaVez = (campo: CampoDaBatalha): { tokenId: string; sobra: number } | null => {
    if (ctx.exportScene !== null || campo.fios.length > 0) return null
    const { map } = ctx.sceneState()
    const cena = useBatalhaStore.getState().cenas[useAdventureStore.getState().activeSceneId ?? map.id]
    if (cena === undefined) return null
    const carta = cartaDaVez(cena.turnos)
    if (carta === null || carta.tokenId !== campo.quemAge) return null
    const aventura = useAdventureStore.getState()
    const personagem = carta.personagemId === null ? null : (personagensAtivos(aventura).find((p) => p.id === carta.personagemId) ?? null)
    const sistemaId = sistemaAtivo(aventura)
    const sistema = sistemaId === undefined ? null : (useRpgStore.getState().biblioteca.find((candidato) => candidato.id === sistemaId) ?? null)
    const { blocos } = acoesDaCarta({ turnos: cena.turnos, carta, personagem, sistema, regras: cena.regras })
    return blocos.limite === null ? null : { tokenId: carta.tokenId, sobra: blocos.limite - blocos.andados }
  }
  /** As casas do último desenho: o zoom refaz a borda (px de tela) com elas. */
  let ultimasCasas: readonly Casa[] | null = null
  const redesenharAlcance = (campo: CampoDaBatalha | null) => {
    if (campo !== null) {
      const vez = alcanceDaVez(campo)
      const doMapa = ctx.sceneState().map
      // L7 (MUR): a Muralha de pé da cena aberta fica fora do alcance, que dá a volta nela (como o host e a prévia).
      const zonas = useBatalhaStore.getState().cenas[useAdventureStore.getState().activeSceneId ?? doMapa.id]?.turnos.zonas
      // Com a atmosfera: a neve que cobra o passo em dobro no arrasto encurta as casas aqui também.
      ultimasCasas = ctx.calcularAlcance(comAtmosferaDaCampanha(doMapa), vez?.tokenId ?? null, vez?.sobra ?? null, muralhasDasZonas(zonas))
    }
    const { map } = ctx.sceneState()
    // Fase E: com golpe na mira, as casas dele no chão e o alcance de andar some (como no protótipo).
    // Grade hexagonal e imagem exportada: sem casas (a mira só diz o número).
    const miras = ctx.exportScene !== null || map.gridShape === 'hex' || !ctx.batalhaLigadaRef.current ? [] : mirasParaDesenhar(useMiraNoMapa.getState())
    ctx.alcanceDoGolpe.desenhar(miras, ctx.camera.scale)
    const casasDoAlcance = ctx.alcanceDoGolpe.temMira() ? null : ultimasCasas
    ctx.alcanceDaBatalha.desenhar(casasDoAlcance, map.grid, ctx.camera.scale)
    // L7 (MUR): as casas do alcance de andar desenhado ("col,row" por espaço; vazio = nenhum), para a jornada conferir a Muralha.
    const textoDoAlcance = casasDoAlcance === null ? '' : casasDoAlcance.map((casa) => `${casa.col},${casa.row}`).join(' ')
    if (ctx.app.canvas.dataset.alcanceDeAndar !== textoDoAlcance) ctx.app.canvas.dataset.alcanceDeAndar = textoDoAlcance
    // D9: o raio das auras, pelos selos da batalha da cena aberta (a imagem exportada e a grade hexagonal saem sem).
    const selosDaCena = useBatalhaStore.getState().cenas[useAdventureStore.getState().activeSceneId ?? map.id]?.turnos.selos
    ctx.aurasDaBatalha.desenhar(ctx.exportScene !== null || map.gridShape === 'hex' ? [] : aurasNoMapa(selosDaCena, map.tokens, map.grid, useCondicoesPropriasStore.getState().catalogo), ctx.camera.scale)
    desenharZonasNaCamada(ctx.aurasDaBatalha.camada, ctx.exportScene !== null || map.gridShape === 'hex' ? [] : zonasNoMapa(useBatalhaStore.getState().cenas[useAdventureStore.getState().activeSceneId ?? map.id]?.turnos.zonas, map.tokens, map.grid), ctx.camera.scale, { ticker: ctx.app.ticker, reducedMotion: prefersReducedMotion })
  }
  const ouvindo = [
    useMiraNoMapa.subscribe((estado, antes) => {
      if (estado.local !== antes.local || estado.remotas !== antes.remotas || estado.foco !== antes.foco) redesenharAlcance(null)
    }),
    // A atmosfera muda o passo sem ficha nenhuma andar: as casas da vez saem de novo (iguais, o cálculo guardado as devolve).
    useMapStore.subscribe((estado) => estado.map.atmosfera, () => redesenharAlcance(campoDaCena())),
    useAdventureStore.subscribe((estado, antes) => {
      if (estado.adventure?.atmosfera !== antes.adventure?.atmosfera || periodoDaSessao(estado) !== periodoDaSessao(antes)) redesenharAlcance(campoDaCena())
    }),
  ]
  const pararDeOuvirAMira = (): void => {
    for (const parar of ouvindo) parar()
  }
  /** O campo do último desenho das fichas: o pan e o zoom refazem os fios com ele, sem reler a batalha. */
  let ultimoCampo: CampoDaBatalha = CAMPO_VAZIO
  const redesenharFios = (campo: CampoDaBatalha) => {
    ultimoCampo = campo
    const { map } = ctx.sceneState()
    ctx.fiosDaBatalha.desenhar(
      campo.fios,
      (tokenId) => {
        const token = map.tokens.find((t) => t.id === tokenId)
        return token === undefined ? null : { x: token.x, y: token.y, raio: (map.grid * token.size) / 2 }
      },
      ctx.camera.scale,
    )
  }
  const portaoDaMoldura = criarPortaoDaVista()
  /** Escala, resolução, tamanho e fundo da linha da borda desenhada: arrastar a vista não a refaz. */
  let linhaDesenhada = ''
  const redrawMapBounds = () => {
    const { map } = ctx.sceneState()
    const pixel = pixelGrid(ctx.camera.scale, ctx.app.renderer.resolution)
    const viewport = computeViewport()
    // DESEMPENHO (F8): mesmo gatilho (toda câmera e todo tamanho de tela): as pílulas
    // de nome inteiras fora da vista saem do desenho. Exportando, a vista é a cena inteira.
    ctx.nomesDosLugares.recortarNaVista(viewport)
    // MODO BATALHA (B5): o mesmo gatilho e o mesmo portão com folga; a imagem exportada sai sem a grade de batalha.
    ctx.gradeDaBatalha.definir(ctx.batalhaLigadaRef.current, map)
    ctx.gradeDaBatalha.ajustarAVista(ctx.exportScene === null ? viewport : null, ctx.camera.scale, ctx.app.renderer.resolution)
    // Os fios têm traço em px de tela: o zoom refaz (sem mudança, a chave deles não desenha).
    redesenharFios(ultimoCampo)
    redesenharAlcance(null)
    if (ctx.exportScene !== null) {
      portaoDaMoldura.esquecer()
      drawMapBounds(ctx.mapBoundsGraphics, map, viewport)
      return
    }
    const comFundo = fundoGrande(map.ladoDeFora?.paisagem) && fundoNoMapaDoMestre(map.ladoDeFora)
    // DESEMPENHO (F8): desenhada com uma tela de folga para cada lado; o pan
    // dentro da folga não refaz o Graphics (nem o lote do mundo). Ver vistaCoberta.ts.
    const chave = `${ctx.camera.scale}|${ctx.app.renderer.resolution}|${map.width}|${map.height}|${map.grid}|${comFundo}`
    const vista = portaoDaMoldura.precisa(chave, viewport)
    if (vista !== null) drawMapBounds(ctx.mapBoundsGraphics, map, vista, comFundo)
    if (chave === linhaDesenhada) return
    linhaDesenhada = chave
    desenharLinhaDaBorda(ctx.linhaDaBorda, map, pixel, comFundo)
  }

  /**
   * Prévia (ainda não aplicada) de "Alinhar grade à imagem" — desenhada
   * por cima da grade real, cor distinta (drawGridAlignOverlay.ts). Só é
   * chamada por `gridAlignOverlayRedrawRef` (prop `gridAlignPreview`
   * mudando) e uma vez aqui no fim do `setup()`, nunca pelas subscriptions
   * de grid/shapes — não depende de nenhuma mutação do mapa.
   */
  const redrawGridAlignOverlay = (draft: GridAlignResult | null) => {
    if (!draft) {
      ctx.gridAlignOverlayGraphics.clear()
      return
    }
    const viewport = computeViewport()
    drawGridAlignOverlay(ctx.gridAlignOverlayGraphics, computeAlignedGridLines(draft.cellSize, draft.offset, viewport), viewport)
  }
  return { computeViewport, redrawGrid, redrawGridMask, campoDaCena, redesenharAlcance, pararDeOuvirAMira, redesenharFios, redrawMapBounds, redrawGridAlignOverlay }
}
