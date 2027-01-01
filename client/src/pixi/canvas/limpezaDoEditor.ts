
import type { ContextoDoEditor } from './contextoDoEditor'
import type { GestoLigado } from './gestoDoEditor'
import type { CenaDoEditor } from './montagemDoEditor'

/**
 * A LIMPEZA do editor (`PixiCanvas.tsx`, Fase 3 da arrumação): o corpo da
 * função que o `setup` devolvia, sem mudar a ordem. Tira os tiques do
 * relógio, solta as assinaturas das stores, os ouvintes e os renderers, e
 * zera as pontes (refs) do componente. O componente a chama ANTES do
 * `app.destroy` (inverter já travou o editor).
 */
export function limparOEditor(ctx: ContextoDoEditor, cena: CenaDoEditor, ligado: GestoLigado): void {
  const { aoMudarFabricanteDeMiniaturaRef, app, cameraRequestRef, consultaDaFichaRef, desenhoRef, editingRoomRef, el,
    gradeDaBatalhaRedrawRef, gridAlignOverlayRedrawRef, lerFilaDoJudgeRef, onFichaNaTelaRef, onImageExporterChangeRef,
    redrawFantasmaRef, redrawJudgeRef, redrawTokensRef, resetZoomRequestRef } = ctx
  const { aguaDoMapa, areiaDoFundo, alcanceDoGolpe, animadorDePortas, aurasDaBatalha, cachoeiraDoMapa, caminhos, carimbos,
    contaGotasGesture, containerResizeObserver, desenho, desenhoDoAbismo, desenhoDoBarranco, estrelasDosItens,
    fantasmaRenderer, fogos, trensNoMapa, genteNoMapa, rastrosNoMapa, areasNoMapa, sombrasNoEditor, videosDosObjetos, gestoDaAgua, gestoDosTrilhos, gestoDoBairro, gestoDaCaverna, gestoDasSoltas, gestoDasManchas, gestoDoRelevo, gestoDaNeblina, pocasNoEditor, gasNoEditor, gestoDoAbismo, gestoDoBarranco, gestoDoMuroDeFogo,
    glideDaCamera, judgeDoMapa, judgeGesture, laserGesture, lightsRenderer, mapaDeLuz, montagemDaCena,
    neblinaDoEditor, noiseGesture, nomesDosLugares, nuvens, onCanvasPointerLeave, onWindowBlur, pararDeOuvirAMira,
    avisosNoEditor, paredesPorNo, particulasDoMapa, perigosDasSalas, pilha, pisoDoChao, prediosNoEditor, propsRenderer, releaseLaserKey, relevo, soltarCameraDaBatalha,
    soltarImpactoDasFichas, sonsDosObjetos, fundoDaCena, stopWatchingResolution, straightenGhost, telhadosRenderer, terreno, pinturaDeCima, textResolutionTask,
    texturas, tickDestinations, tickLaser, tickMapaDeLuz, tickMedidasDosJogadores, tickPlayerLasers, tickSignals,
    tokensRenderer, unsubscribeAbismo, unsubscribeAlturaDoPiso, unsubscribeAwayTokens, unsubscribeBackground,
    unsubscribeBarranco, unsubscribeBibliotecaDosDocumentos, unsubscribeCamadas, unsubscribeCameraScaleForWalls,
    unsubscribeCampo, unsubscribeCondicoesCriadas, unsubscribeContinente, unsubscribeDocumentoAberto,
    unsubscribeDonos, unsubscribeEscolhaDoAbismo, unsubscribeEstiloDoMapa, unsubscribeFichasDaPlanta, unsubscribeGrid,
    unsubscribeGridOffset, unsubscribeHiddenLayersForTokensAndProps, unsubscribeMiniaturasComoJogador,
    unsubscribeOlharDoGuarda, unsubscribePaginaDoSelo, unsubscribePapelEscolhido, unsubscribeParedesTortas,
    unsubscribeParedesTortasDoMapa, unsubscribePisoAtivo, unsubscribePontoAberto, unsubscribeProps,
    unsubscribeSeloAberto, unsubscribeCassino, unsubscribeShapes, unsubscribeSistemas, unsubscribeStraightenGhost, unsubscribeTelhados,
    unsubscribeTerritorio, unsubscribeTokens, unsubscribeTravelLinks, unsubscribeVidaDasFichas,
    unsubscribeVistaDosMoveis, unsubscribeSombras, wallsGraphics, zoomDaRoda } = cena
  const { desligarMenuDaParede, desligarSinalDeGesto, desligarTrocaDeForma, onContextMenu, onDblClick, onDraftKeyDown, onKeyDown, onKeyUp,
    onWheel, pararDeOuvirOAlt, unsubscribeActiveTool, unsubscribeCenaDoRascunho, unsubscribeContaGotasCursor,
    unsubscribeFloorShape, unsubscribeLaserCursor, unsubscribeNoiseCursor, unsubscribeModoDoBairro, unsubscribeModoDaCaverna, unsubscribeModoDoRelevo, unsubscribePisoDoRascunho,
    unsubscribeRascunhoDaZona } = ligado
  app.ticker.remove(tickSignals)
  app.ticker.remove(tickDestinations)
  app.ticker.remove(tickLaser)
  app.ticker.remove(tickPlayerLasers)
  app.ticker.remove(tickMedidasDosJogadores)
  app.ticker.remove(tickMapaDeLuz)
  sonsDosObjetos.destruir()
  mapaDeLuz.destruir()
  sombrasNoEditor.destruir()
  tokensRenderer.cancelarAnimacoes()
  soltarImpactoDasFichas()
  soltarCameraDaBatalha()
  animadorDePortas.cancelar()
  fantasmaRenderer.desmontar()
  redrawFantasmaRef.current = null
  unsubscribeLaserCursor()
  unsubscribeNoiseCursor()
  unsubscribeModoDoBairro()
  unsubscribeModoDaCaverna()
  unsubscribeModoDoRelevo()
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
  unsubscribeCassino()
  unsubscribePaginaDoSelo()
  unsubscribeBibliotecaDosDocumentos()
  unsubscribeMiniaturasComoJogador()
  if (cena.repinteDasMiniaturas !== null) cancelAnimationFrame(cena.repinteDasMiniaturas)
  unsubscribeDocumentoAberto()
  unsubscribePapelEscolhido()
  unsubscribeTerritorio()
  unsubscribeTelhados()
  unsubscribeParedesTortas()
  unsubscribeParedesTortasDoMapa()
  prediosNoEditor.destruir()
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
  unsubscribeSombras()
  unsubscribeEstiloDoMapa()
  unsubscribeCamadas()
  unsubscribePisoAtivo()
  unsubscribeAlturaDoPiso()
  unsubscribeFichasDaPlanta()
  if (cena.plantaDasFichasTimer !== null) clearTimeout(cena.plantaDasFichasTimer)
  unsubscribeStraightenGhost()
  straightenGhost.parar()
  unsubscribeActiveTool()
  unsubscribeFloorShape()
  unsubscribeCenaDoRascunho()
  unsubscribePisoDoRascunho()
  unsubscribeRascunhoDaZona()
  desligarSinalDeGesto()
  desligarTrocaDeForma.forEach((desligar) => desligar())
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
  gestoDosTrilhos.destruir()
  gestoDoBairro.destruir()
  gestoDaCaverna.destruir()
  gestoDasSoltas.destruir()
  gestoDasManchas.destruir()
  gestoDoRelevo.destruir()
  // Poças: as assinaturas das stores saem com o editor.
  pocasNoEditor.destruir()
  // Gás pintado: a assinatura da store e o relógio do gás saem com o editor.
  gasNoEditor.destruir()
  gestoDoMuroDeFogo.destruir()
  // O pintor das paredes do nó de hoje (o dos nós criados sai com a pilha).
  paredesPorNo.de(wallsGraphics).destroy()
  // As máscaras e os ladrilhos das texturas também: são deste palco só.
  pisoDoChao.destruir()
  caminhos.destruir()
  terreno.destruir()
  pinturaDeCima.destruir()
  aguaDoMapa.destruir()
  areiaDoFundo.agua.destruir()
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
  // E o gás do perigo (sai do relógio e solta o ruído dele).
  perigosDasSalas.destruir()
  particulasDoMapa.destruir()
  avisosNoEditor.destruir()
  // E o fundo da cena (o ladrilho dele é deste palco só).
  fundoDaCena.destruir()
  // E as chamas das fogueiras (com as formas compartilhadas delas).
  propsRenderer.destruir()
  // E as estrelas dos itens (saem do relógio e soltam as texturas).
  estrelasDosItens.destruir()
  // E os vídeos das peças (param de tocar e soltam o arquivo).
  videosDosObjetos.destruir()
  // E os fogos (saem do relógio antes do app).
  fogos.destruir()
  // E a vida (R0.3): sai do relógio e da store da vida.
  genteNoMapa.destruir()
  trensNoMapa.destruir()
  rastrosNoMapa.destruir()
  areasNoMapa.destruir()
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
