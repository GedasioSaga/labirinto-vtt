import { mapaComMaquinasAcesas } from '../../../regras/cassino/noMapa'
import { maquinasAcesas, useCassinoDoMestreStore } from '../../../stores/cassinoDoMestreStore'
import { contextoDeCamadas } from '../../../lib/camadas/consulta'
import { compileFloor } from '../../../lib/floorSdf'
import { forcaDoFundo } from '../../../lib/fundoDoJogador'
import { isHidden } from '../../../lib/itemTransform'
import { visibleProps, visibleTokens } from '../../../lib/layers'
import { layoutMapFrame } from '../../../lib/mapFrame'
import { hexToRgb, rasterizeMinimap } from '../../../lib/minimapRaster'
import { estatuasEmpurradasAgora } from '../../../lib/movimentoRemoto'
import { alturaDoPiso, mapaDoPiso } from '../../../lib/pisos'
import { selectionSingle } from '../../../lib/selectionModel'
import { acompanharEstatuas, avancarDeslizes, criarRastroDasEstatuas } from '../../../puzzles/estatuas/deslizeDaEstatua'
import { idsDasEstatuasNoMapa } from '../../../puzzles/estatuas/estatuasQueAndam'
import { useAndarDeBaixoNoEditor } from '../../../stores/andarDeBaixoNoEditorStore'
import type { MapStoreState } from '../../../stores/mapa/estado'
import { useMapStore } from '../../../stores/mapStore'
import type { MapData, MapFrame, Prop } from '../../../types/map'
import { SECRET_ITEM_ALPHA } from '../../constants'
import type { criarDesenhoSobPedido } from '../../desenhoSobPedido'
import { assinarPoses, poseDaPeca, propDaPose, temPecaViva } from '../../../lib/canhao/pecaViva'
import { createDimensionLabelRenderer } from '../../drawDimensionLabel'
import { drawMapFrame } from '../../drawMapFrame'
import { type createPropsRenderer, HIDDEN_PROP_GHOST_ALPHA } from '../../drawProps'
import { createFantasmaDeTesteRenderer } from '../../fantasmaDeTeste'
import type { createFogosDoMapa } from '../../fogosDoMapa'
import { registrarFichasDoImpacto } from '../../impactoNasFichas'
import { comoNoPasso } from '../../passagens/comoNoPasso'
import type { BarrasPorCima } from '../../passagens/barrasPorCima'
import { criarPassagensAndando } from '../../passagens/passagensAndando'
import { type criarPilha, type criarPorNo, distribuir, noDoItem } from '../../pilhaDeCamadas'
import type { criarPisoDeBaixoNoEditor } from '../../pisoDeBaixoNoEditor'
import { createTokensRenderer } from '../../tokensRenderer'
import type { Camera } from '../../world'
import { MINIMAP_RASTER_SAMPLES, prefersReducedMotion } from '../apoioDoCanvas'
import { convertFileSrc } from '@tauri-apps/api/core'
import { type Application, Assets, type Container, type Sprite, Texture } from 'pixi.js'
import type { useRef } from 'react'

/**
 * A CENA DO MAPA no editor (`PixiCanvas.tsx`, Fase 3 da arrumação): o render
 * fiel (raster) e a moldura do mapa, os renderers das fichas, do fantasma de
 * teste e da medida, as estátuas que andam, os objetos (`redrawProps`), a
 * imagem de fundo, o piso de baixo e o redesenho da cena inteira
 * (`redrawScene`). Saiu do `useEffect` gigante sem mudar o comportamento:
 * `criarCenaDoMapa` roda no mesmo lugar e devolve as funções de antes.
 */

/** O que o grupo usa do `useEffect` do canvas. Campo sem `readonly` = o grupo escreve nele. */
export interface ContextoDaCenaDoMapa {
  readonly mapRasterSprite: Sprite
  readonly mapFrameContainer: Container
  readonly desenho: ReturnType<typeof criarDesenhoSobPedido>
  readonly app: Application
  readonly fantasmaDeTesteContainer: Container
  readonly redrawFantasmaRef: ReturnType<typeof useRef<(() => void) | null>>
  readonly redrawFantasma: () => void
  readonly sceneState: () => MapStoreState
  readonly propsPorNo: ReturnType<typeof criarPorNo<Container, ReturnType<typeof createPropsRenderer>>>
  readonly cenaAberta: () => string
  readonly exportScene: { map: MapData; viewport: { left: number; top: number; right: number; bottom: number }; paraJogadores: boolean } | null
  readonly atualizarPilha: () => { readonly formas: boolean; readonly moveis: boolean; }
  readonly redrawShapes: () => void
  readonly camera: Camera
  readonly pilha: ReturnType<typeof criarPilha<Container>>
  readonly fogos: ReturnType<typeof createFogosDoMapa>
  readonly redrawEditHandles: () => void
  readonly backgroundSprite: Sprite
  readonly onBackgroundImageSizeChange: ((size: { width: number; height: number; } | null) => void) | undefined
  readonly redrawGrid: () => void
  readonly redrawMapBounds: () => void
  readonly redrawTokens: () => void
  readonly pisoDeBaixo: ReturnType<typeof criarPisoDeBaixoNoEditor>
  readonly barrasPorCima: BarrasPorCima
}

export function criarCenaDoMapa(ctx: ContextoDaCenaDoMapa) {
  // Render fiel: re-rasteriza só quando alguma entrada muda de referência (a store é imutável).
  let lastRaster: {
    floor: MapData['floor']
    lines: MapData['lines']
    markers: MapData['markers']
    style: MapData['floorStyle']
    hidden: MapData['hiddenLayers']
    width: number
    height: number
  } | null = null
  const replaceRasterTexture = (texture: Texture) => {
    const old = ctx.mapRasterSprite.texture
    ctx.mapRasterSprite.texture = texture
    if (old !== Texture.EMPTY) old.destroy(true)
  }
  const clearMapRaster = () => {
    if (!lastRaster) return
    lastRaster = null
    replaceRasterTexture(Texture.EMPTY)
  }
  const redrawMapRaster = (map: MapData) => {
    const width = map.width * map.grid
    const height = map.height * map.grid
    const same =
      lastRaster !== null &&
      lastRaster.floor === map.floor &&
      lastRaster.lines === map.lines &&
      lastRaster.markers === map.markers &&
      lastRaster.style === map.floorStyle &&
      lastRaster.hidden === map.hiddenLayers &&
      lastRaster.width === width &&
      lastRaster.height === height
    if (same) return
    lastRaster = { floor: map.floor, lines: map.lines, markers: map.markers, style: map.floorStyle, hidden: map.hiddenLayers, width, height }
    const style = map.floorStyle
    const hidden = map.hiddenLayers
    const rgba = rasterizeMinimap(
      {
        originX: 0,
        originY: 0,
        width,
        height,
        floor: contextoDeCamadas(map).mestreVe('chao') && map.floor.length > 0 ? compileFloor(map.floor) : null,
        lines: hidden.includes('paredes') ? [] : map.lines,
        markers: hidden.includes('portas') ? [] : map.markers,
      },
      {
        background: [0, 0, 0],
        floor: hexToRgb(style.fillColor),
        stroke: style.strokeColor ? hexToRgb(style.strokeColor) : null,
        strokeAlpha: style.strokeAlpha ?? 1,
        strokeWidth: style.strokeWidth,
        lineAlpha: style.lineAlpha ?? 1,
        samples: MINIMAP_RASTER_SAMPLES,
        // Borda do chão por área exata (mesmo modo que venceu na recriação dos mapas de referência).
        pattern: 'analytic',
      },
    )
    const canvas = document.createElement('canvas')
    canvas.width = width
    canvas.height = height
    const ctx = canvas.getContext('2d')
    if (!ctx) return
    ctx.putImageData(new ImageData(rgba, width, height), 0, 0)
    replaceRasterTexture(Texture.from(canvas))
  }

  // Moldura recriada só quando `map.frame` muda de referência: tem um Text do Pixi dentro.
  let lastMapFrame: MapFrame | null | undefined
  const redrawMapFrame = (frame: MapFrame | null) => {
    if (frame === lastMapFrame) return
    lastMapFrame = frame
    for (const child of ctx.mapFrameContainer.removeChildren()) child.destroy({ children: true })
    if (!frame) return
    const layout = layoutMapFrame(frame.w, frame.h, frame.title)
    const drawn = drawMapFrame(layout, frame.titleFont)
    drawn.position.set(frame.x - layout.content.x, frame.y - layout.content.y)
    ctx.mapFrameContainer.addChild(drawn)
  }
  // Ficha na mão, anel da vez e passo do jogador animam no relógio do Pixi
  // — e só enquanto alguma coisa anima (tokensRenderer.ts).
  // A AURA DA FICHA bate no relógio cru: fora da tela ela não muda nada, e a tela não desenha por ela.
  const tokensRenderer = createTokensRenderer({ ticker: ctx.desenho.relogio, reducedMotion: prefersReducedMotion, quadros: ctx.app.ticker, tela: () => ctx.app.screen })
  // D4 da batalha: o recuo e o tombo da ficha atingida (`impactoNasFichas.ts`).
  const soltarSoOImpacto = registrarFichasDoImpacto((tokenId) => tokensRenderer.involucroDe?.(tokenId) ?? null, ctx.desenho.relogio)
  // O CANHÃO QUE MIRA OU ATIRA vira e recua (`lib/canhao/pecaViva.ts`): é só desenho, nada vai ao mapa. Sai junto do impacto.
  const soltarPecasVivas = assinarPoses((id, pose, mudouALista) => {
    if (mudouALista) redrawProps()
    for (const renderer of ctx.propsPorNo.todos()) renderer.deslocar(id, pose?.dx ?? 0, pose?.dy ?? 0, pose?.giro ?? 0)
  })
  const soltarImpactoDasFichas = () => {
    soltarSoOImpacto()
    soltarPecasVivas()
    passagens.destruir()
    ctx.barrasPorCima.destruir()
  }
  const fantasmaRenderer = createFantasmaDeTesteRenderer(ctx.fantasmaDeTesteContainer, { ticker: ctx.desenho.relogio, reducedMotion: prefersReducedMotion })
  ctx.redrawFantasmaRef.current = ctx.redrawFantasma
  // Onda 2, item 16 (Frente C) — número ao vivo durante o arrasto de forma.
  const dimensionLabelRenderer = createDimensionLabelRenderer()

  /** Algum objeto é móvel desenhado (o único cujo desenho depende do zoom)? */
  const hasDrawnFurniture = () => ctx.sceneState().map.props.some((prop) => prop.mobilia !== undefined)

  // ESTÁTUAS NO MAPA (01/12): a estátua que o JOGADOR empurrou desliza até a casa nova
  // (`puzzles/estatuas/deslizeDaEstatua.ts`); a que o mestre mexeu pula, como a ficha.
  // Só a posição do nó dela muda por quadro, e o relógio entra e sai com o deslize.
  const rastroDasEstatuas = criarRastroDasEstatuas()
  let estatuasNoRelogio = false
  const deslocarEstatua = (id: string, dx: number, dy: number) => {
    for (const renderer of ctx.propsPorNo.todos()) renderer.deslocar(id, dx, dy)
  }
  const quadroDasEstatuas = () => {
    const { emCurso, chegaram } = avancarDeslizes(rastroDasEstatuas, performance.now())
    for (const { id, dx, dy } of emCurso) deslocarEstatua(id, dx, dy)
    for (const id of chegaram) deslocarEstatua(id, 0, 0)
    if (rastroDasEstatuas.deslizes.size === 0 && estatuasNoRelogio) {
      ctx.app.ticker.remove(quadroDasEstatuas)
      estatuasNoRelogio = false
    }
  }
  const acompanharEstatuasDoMestre = (map: MapData) => {
    const ids = idsDasEstatuasNoMapa(map)
    if (ids.size === 0 && rastroDasEstatuas.posicoes.size === 0) return
    const empurradas = estatuasEmpurradasAgora()
    const antes = [...rastroDasEstatuas.deslizes.keys()]
    const comecaram = acompanharEstatuas(rastroDasEstatuas, map.props.filter((p) => ids.has(p.id)), {
      grade: map.grid,
      mapaId: ctx.cenaAberta(),
      agora: performance.now(),
      animar: (id) => ctx.exportScene === null && empurradas.has(id) && !prefersReducedMotion(),
    })
    // A que parou no meio (a mão do mestre por cima): volta ao lugar na hora.
    for (const id of antes) if (!rastroDasEstatuas.deslizes.has(id)) deslocarEstatua(id, 0, 0)
    if (comecaram.length > 0 && !estatuasNoRelogio) {
      ctx.app.ticker.add(quadroDasEstatuas)
      estatuasNoRelogio = true
    }
  }

  // A GRADE E A PORTA QUE ANDAM (26/12/2026): a folha sai num nó por cima até chegar.
  const passagens = criarPassagensAndando({ ticker: ctx.app.ticker, aoParar: () => redrawProps() })

  /** AS BARRAS DA JAULA por cima da ficha presa (27/12/2026): no fim dos objetos e no fim das fichas, que são as duas metades da conta. */
  const redrawBarras = () => {
    const { map } = ctx.sceneState()
    ctx.barrasPorCima.mostrar(visibleProps(map.props, map), visibleTokens(map.tokens, map), {
      escala: ctx.camera.scale,
      resolucao: ctx.app.renderer.resolution,
      vistaDosMoveis: map.vistaDosMoveis,
      grade: map.grid,
      anda: passagens.anda,
      alfa: (p) => (isHidden(p) ? HIDDEN_PROP_GHOST_ALPHA : 1),
    })
  }

  const redrawProps = () => {
    // Par que ganhou ou perdeu nó por causa de um móvel: paredes, linhas e cia. repintam pelos portões.
    if (ctx.atualizarPilha().formas) ctx.redrawShapes()
    const { map, selection } = ctx.sceneState()
    acompanharEstatuasDoMestre(map)
    const single = selectionSingle(selection)
    // O fio do móvel desenhado é em px de tela: sem zoom e resolução ele
    // cairia em 1 px de mundo e engrossaria com o zoom (4 px no máximo).
    const camadas = contextoDeCamadas(map)
    // A VISTA DOS MÓVEIS da cena (Meio-Termo) vai junto, como no jogador.
    const vista = { cameraScale: ctx.camera.scale, rendererResolution: ctx.app.renderer.resolution, vistaDosMoveis: map.vistaDosMoveis, gradeDoMapa: map.grid }
    // CASSINO: a máquina em que alguém joga aparece acesa, só no desenho; o mapa guardado não muda.
    const parados = visibleProps(mapaComMaquinasAcesas(map, maquinasAcesas(useCassinoDoMestreStore.getState(), map.id)).props, map)
    const andando = passagens.acompanhar(parados, ctx.cenaAberta(), ctx.exportScene === null && !prefersReducedMotion(), map.vistaDosMoveis)
    const comPoses = temPecaViva() ? parados.map((p) => propDaPose(p, poseDaPeca(p.id))) : parados
    const propsVisiveis = andando.size === 0 ? comPoses : comPoses.map((p) => (andando.has(p.id) ? comoNoPasso(p) : p))
    for (const { no, itens } of distribuir(propsVisiveis, ctx.pilha.nosDaFaixa('propsContainer'), (p: Prop) => camadas.camadaDe('objeto', p))) {
      ctx.propsPorNo.de(no).draw(no, itens, single?.kind === 'prop' ? single.id : null, vista)
    }
    if (andando.size > 0) {
      const noDaCamada = noDoItem(ctx.pilha.nosDaFaixa('propsContainer'), (p: Prop) => camadas.camadaDe('objeto', p))
      const unico = ctx.pilha.nosDaFaixa('propsContainer')[0]?.no
      const daVez = parados.filter((p) => andando.has(p.id) && (noDaCamada?.(p) ?? unico) !== undefined)
      passagens.desenhar(daVez, (p) => noDaCamada?.(p) ?? unico, { escala: vista.cameraScale, resolucao: vista.rendererResolution, vistaDosMoveis: vista.vistaDosMoveis, alfa: (p) => (isHidden(p) ? HIDDEN_PROP_GHOST_ALPHA : 1) })
    }
    // Já no lugar deste instante: o primeiro quadro não pode mostrar a estátua na casa nova.
    if (rastroDasEstatuas.deslizes.size > 0) quadroDasEstatuas()
    // As chamas do objeto Fogo, na camada delas por cima dos telhados (o mesmo fantasma do móvel).
    ctx.fogos.sincronizar(propsVisiveis, { cameraScale: ctx.camera.scale, grade: map.grid, alfa: (p) => (isHidden(p) ? HIDDEN_PROP_GHOST_ALPHA : p.secret ? SECRET_ITEM_ALPHA : 1) })
    // Mesmo motivo do redraw de tokens: `movePropLive` não acorda o redraw
    // de formas, e sem isto as alças ficam na posição de onde o prop saiu.
    ctx.redrawEditHandles()
    redrawBarras()
  }

  let backgroundLoadToken = 0

  const redrawBackground = async () => {
    const { map } = useMapStore.getState()
    const loadToken = (backgroundLoadToken += 1)
    // A FORÇA da imagem (item 27): o mestre vê o mesmo tanto que os jogadores.
    ctx.backgroundSprite.alpha = forcaDoFundo(map) / 100

    if (map.background.type !== 'image' || !map.background.src) {
      ctx.backgroundSprite.texture = Texture.EMPTY
      ctx.onBackgroundImageSizeChange?.(null)
      return
    }

    try {
      const url = convertFileSrc(map.background.src)
      // Mipmaps: sem eles a imagem afastada (zoom < 100%) pula texels e
      // serrilha/faz moiré (medido a 50%). Filtro já é 'linear' por padrão.
      const texture = await Assets.load<Texture>({ src: url, data: { autoGenerateMipmaps: true } })
      if (loadToken !== backgroundLoadToken) return
      ctx.backgroundSprite.texture = texture
      // Dimensões NATURAIS da textura (não afetadas por camera.scale) —
      // é o que GridAlignControls precisa pra derivar cellSize a partir
      // de colunas/linhas contadas na imagem (contrato do agente C5).
      ctx.onBackgroundImageSizeChange?.({ width: texture.width, height: texture.height })
    } catch {
      if (loadToken !== backgroundLoadToken) return
      ctx.backgroundSprite.texture = Texture.EMPTY
      ctx.onBackgroundImageSizeChange?.(null)
    }
  }

  /** Tudo o que depende do mapa ou da câmera, na ordem da montagem. */
  // TERRENO ALTO: editando o piso 1 ou acima, o piso de baixo por baixo, como o mestre escolheu vê-lo (pixi/pisoDeBaixoNoEditor.ts); no terreo, nada.
  // Na "Exportar imagem" também nada: a planta é guia do editor, e o PNG é o piso em edição (o `redrawScene` de
  // depois da exportação a põe de volta, sem refazer a textura).
  const redrawPisoDeBaixo = () => {
    const { map, pisoAtivo } = useMapStore.getState()
    if (ctx.exportScene !== null) {
      ctx.pisoDeBaixo.esconder()
      return
    }
    if (pisoAtivo < 1) {
      ctx.pisoDeBaixo.atualizar(null)
      return
    }
    const piso = pisoAtivo - 1
    ctx.pisoDeBaixo.atualizar({ mapa: mapaDoPiso(map, piso), piso, altura: alturaDoPiso(map, pisoAtivo), modo: useAndarDeBaixoNoEditor.getState().modo })
  }
  const redrawScene = () => {
    redrawPisoDeBaixo()
    ctx.redrawGrid()
    ctx.redrawMapBounds()
    ctx.redrawShapes()
    ctx.redrawTokens()
    redrawProps()
  }
  return { clearMapRaster, redrawMapRaster, redrawMapFrame, tokensRenderer, soltarImpactoDasFichas, fantasmaRenderer, dimensionLabelRenderer, hasDrawnFurniture, redrawProps, redrawBarras, redrawBackground, redrawPisoDeBaixo, redrawScene }
}
