import { carimbosComOsAbismos } from '../../../lib/abismo'
import { abismosDoMapa } from '../../../lib/abismoPintado'
import { entornoDaAgua, type EntornoDaAgua } from '../../../lib/agua/entorno'
import { secosDasAguas } from '../../../lib/agua/comporta'
import { contextoDeCamadas } from '../../../lib/camadas/consulta'
import { visibleLights } from '../../../lib/layers'
import { luzesDosEfeitosNoEditor, luzesDosItens, luzesDosItensLembradas } from '../../../lib/luzDoItem'
import { chaoQueLimita } from '../../../lib/offFloor'
import { particulasDoMestre } from '../../../lib/particulasDaCena'
import { cenaInterior, luzAcesaNoPeriodo, periodoDaCena } from '../../../lib/periodo'
import { mapaDoPiso } from '../../../lib/pisos'
import { definirPeriodoDaSombra } from '../../../lib/sombra'
import { horaQueSeMostra } from '../../../regras/relogio'
import { definirHoraDaCena } from '../../horaDaCena'
import { carregarBytesDoMestre } from '../../../lib/sons/aoVivo/carregadorDoMestre'
import { temaDoPiso } from '../../../lib/temasDoAmbiente'
import { pecasLisas } from '../../../lib/terrenoDoChao'
import type { Segment } from '../../../lib/visibility'
import { horaDoSolDaAventura } from '../../../regras/calendario/horaDaSessao'
import { ceuDaCena } from '../../../regras/calendario/horaSolar'
import { escuroDaCaverna } from '../../../regras/caverna/escuro'
import { foraDaRocha } from '../../../regras/caverna/luzNaRocha'
import { pecasDaRocha } from '../../../regras/caverna/paredes'
import { corDaHoraDaCena } from '../../../regras/luz/corDaHora'
import { lavaAcesa, luzesDaLava } from '../../../regras/luz/lavaQueClareia'
import { quedasDoAndar } from '../../../lib/agua/cachoeiraNoRelevo'
import { pecasDoRelevo, relevoDoAndar, soORelevo } from '../../../regras/relevo/dePe'
import { periodoDaSessao, useAdventureStore } from '../../../stores/adventureStore'
import { comAtmosferaDaCampanha } from '../../../stores/atmosferaDaCampanha'
import type { MapStoreState } from '../../../stores/mapa/estado'
import { useMapStore } from '../../../stores/mapStore'
import { passagemDaCena } from '../../../stores/passagemDaLuz'
import { useTelhadosNoEditor } from '../../../stores/telhadosNoEditor'
import { useTintaNoEditor } from '../../../stores/tintaNoEditor'
import { viagemDaCenaAberta } from '../../../stores/viagemStore'
import type { MapData, Periodo } from '../../../types/map'
import type { criarAguaDoMapa } from '../../aguaDoMapa'
import type { AreiaDoFundoNoMapa } from '../../areiaDoFundoNoMapa'
import { pintandoOFundo } from '../../areiaNoEditor'
import type { CachoeirasDaCena } from '../../cachoeiraDoMapa'
import type { criarDesenhoSobPedido } from '../../desenhoSobPedido'
import { createAngleIndicatorRenderer } from '../../drawAngleIndicator'
import { createConcealZonesRenderer } from '../../drawConcealZones'
import { createFloorRenderer } from '../../drawFloor'
import { createLightsRenderer } from '../../drawLights'
import { createMeasurementIndicatorRenderer } from '../../drawMeasurementIndicator'
import type { createNomesDosLugaresRenderer } from '../../drawNomesDosLugares'
import { createPinsRenderer, type MiniaturasDosPinos } from '../../drawPins'
import { createPropsRenderer } from '../../drawProps'
import { createRegionsRenderer } from '../../drawRegions'
import { createRoomNamesRenderer } from '../../drawRoomNames'
import { createTextLabelsRenderer } from '../../drawTextLabels'
import { vistaDaCamera } from '../../drawTexturas'
import { createEstrelasDosItens } from '../../estrelasDosItens'
import { criarClarosDasJanelas } from '../../luz/clarosDasJanelas'
import { porNoMundo } from '../../luz/noMundo'
import { criarLuzesDaCena } from '../../cidade/luzesDaCena'
import { criarMapaDeLuz, criarRevisao, alfaDaTintaNoEditor, tintaDaCena, type Vista } from '../../mapaDeLuz'
import { criarNeblinaDoEditor } from '../../neblinaNoEditor'
import { criarParticulasDoMapa } from '../../particulasDoMapa'
import { criarFundoDaCena, luzDaTinta, mapaDoFundo } from '../../fundoDaCena'
import { efeitoDeFora } from '../../../regras/vistaDoPredio'
import { fundoNoMapaDoMestre, useFundoNoEditor, useFundoSendoPintado } from '../../../stores/fundoNoEditorStore'
import { criarPorNo } from '../../pilhaDeCamadas'
import type { ContextoDoPiso } from '../../pisoDesenhado'
import { criarSelosDosObjetos } from '../../selosDosObjetos'
import type { SombrasNoEditor } from '../../sombra/noEditor'
import { criarSonsDosObjetosDoEditor } from '../../sonsDosObjetosNoEditor'
import { ATMOSFERA_NO_EDITOR, janelasComAtmosfera, tintaComAtmosfera } from '../../atmosfera/tinta'
import { createTelhadosRenderer } from '../../telhadosRenderer'
import { createVideosDosObjetos } from '../../videosDosObjetos'
import type { Camera } from '../../world'
import { prefersReducedMotion, SEM_CHAO_DA_AGUA } from '../apoioDoCanvas'
import { type Application, Container, Graphics } from 'pixi.js'
import type { useRef } from 'react'
import { criarAvisosNoEditor } from './avisosNoEditor'
import { criarCamadaDePinos } from '../../pinos/camadaDePinos'

/**
 * OS RENDERERS DO MAPA do editor (`PixiCanvas.tsx`, Fase 3 da arrumação): a
 * estrela dos itens, os objetos, textos, indicadores, regiões, telhados, nomes,
 * zonas, pinos, marcas, papéis, chão e luzes (com o por nó das camadas), o mapa
 * de luz com a neblina e as partículas, e o tique do mapa de luz no relógio do
 * Pixi. Saiu do `useEffect` gigante sem mudar o comportamento:
 * `criarRenderersDoMapa` roda no mesmo lugar, na mesma ordem de criação, e
 * devolve o que o canvas usa depois.
 */

/** O que o grupo usa do `useEffect` do canvas. Campo sem `readonly` = o grupo escreve nele. */
export interface ContextoDosRenderersDoMapa {
  readonly app: Application
  readonly el: HTMLDivElement
  readonly pisosNaVista: { ajustarAVista: (vista: ReturnType<typeof vistaDaCamera>) => void }[]
  readonly desenho: ReturnType<typeof criarDesenhoSobPedido>
  readonly propsContainer: Container
  readonly aoDescartarNo: ((no: Container) => void)[]
  readonly sceneState: () => MapStoreState
  readonly contextoDoPiso: () => ContextoDoPiso | null
  readonly camera: Camera
  readonly editingRoomRef: ReturnType<typeof useRef<((regionId: string | null) => void) | null>>
  readonly nomesDosLugares: ReturnType<typeof createNomesDosLugaresRenderer>
  readonly miniaturasDosPinos: MiniaturasDosPinos
  readonly pinsContainer: Container
  readonly lightsContainer: Container
  readonly world: Container
  readonly chaoMolhadoContainer: Container
  readonly nevoaBaixaContainer: Container
  readonly fantasmaDeTesteContainer: Container
  readonly aguaDoMapa: ReturnType<typeof criarAguaDoMapa>
  readonly areiaDoFundo: AreiaDoFundoNoMapa
  readonly cachoeiraDoMapa: CachoeirasDaCena
  luzesSemHalo: boolean
  readonly paintLights: () => void
  readonly lightOccludersOf: (map: MapData) => Segment[]
  /** A faixa `claroDasJanelas`: o sol que entra pela janela. */
  readonly claroDasJanelasContainer: Container
  readonly sombrasNoEditor: SombrasNoEditor
  readonly redrawMapBounds: () => void
}

export function criarRenderersDoMapa(ctx: ContextoDosRenderersDoMapa) {
  // ESTRELA DO ITEM (`estrelasDosItens.ts`): uma para a tela toda, dividida
  // pelos nós de objetos. No `app.ticker`, não no `relogio`: só a estrela na
  // vista anima, a 30 quadros por segundo, e o desenho sob pedido vê a mudança.
  const estrelasDosItens = createEstrelasDosItens({
    movimento: { ticker: ctx.app.ticker, reducedMotion: prefersReducedMotion },
    aoMudar: (estado) => {
      ctx.el.dataset.estrelas = String(estado.estrelas)
      ctx.el.dataset.estrelasNaVista = String(estado.naVista)
      ctx.el.dataset.estrelasAnimando = String(estado.animando)
    },
  })
  ctx.pisosNaVista.push(estrelasDosItens)
  // VÍDEO COMO PEÇA (22/12/2026, item 29, `videosDosObjetos.ts`): um só para a tela toda, como a estrela, para o objeto que
  // troca de camada não parar o vídeo.
  const videosDosObjetos = createVideosDosObjetos({
    movimento: { ticker: ctx.app.ticker, reducedMotion: prefersReducedMotion },
    pedirDesenho: () => ctx.desenho.pedir(),
    aoMudar: (estado) => {
      ctx.el.dataset.videos = String(estado.videos)
      ctx.el.dataset.videosTocando = String(estado.tocando)
      ctx.el.dataset.videosFalharam = String(estado.falharam)
    },
  })
  ctx.pisosNaVista.push(videosDosObjetos)
  // A chama das fogueiras anima no relógio do Pixi, só com fogueira no mapa
  // e movimento normal; por quadro mudam só escala, posição e alpha.
  const propsRenderer = createPropsRenderer(
    {
      movimento: { ticker: ctx.desenho.relogio, reducedMotion: prefersReducedMotion, tela: ctx.app.canvas },
      aoMudar: (estado) => {
        ctx.el.dataset.chamas = String(estado.chamas)
        ctx.el.dataset.chamasAnimando = String(estado.animando)
        ctx.el.dataset.mexem = String(estado.mexem)
      },
    },
    estrelasDosItens,
    videosDosObjetos,
  )
  // CAMADAS: móvel numa camada que não é a de hoje (ou Objetos e Decoração com
  // opacidades diferentes) desenha no nó dela, com cache de sprite próprio.
  const propsPorNo = criarPorNo<Container, ReturnType<typeof createPropsRenderer>>(
    ctx.propsContainer,
    propsRenderer,
    () => createPropsRenderer({ movimento: { ticker: ctx.desenho.relogio, reducedMotion: prefersReducedMotion } }, estrelasDosItens, videosDosObjetos),
    (renderer) => renderer.destruir(),
  )
  ctx.aoDescartarNo.push((no) => propsPorNo.soltar(no))
  const textLabelsRenderer = createTextLabelsRenderer()
  const angleIndicatorRenderer = createAngleIndicatorRenderer()
  const measurementIndicatorRenderer = createMeasurementIndicatorRenderer()
  // Quantos quadrados a ficha já andou, mostrado DURANTE o arrasto. É o
  // MESMO desenhista da ferramenta Medir (linha fina + rótulo discreto),
  // numa instância própria: o cache de Graphics/Text é fechado por closure
  // dentro de `createMeasurementIndicatorRenderer`, então compartilhar a
  // instância faria um gesto apagar o rótulo do outro.
  const tokenDragDistanceRenderer = createMeasurementIndicatorRenderer()
  // O mestre vê tudo, sempre: a marca do teto é DELE, e só existe no editor.
  // Com os telhados desenhados à mostra, a marca do teto sai (os dois diriam a mesma coisa).
  // Cada abertura do editor começa com os telhados transparentes; mostrar ou não é o olho do mestre da camada Telhados.
  useTelhadosNoEditor.getState().reiniciar()
  const regionsRenderer = createRegionsRenderer({ roofMarker: () => !contextoDeCamadas(ctx.sceneState().map).mestreVe('telhados'), piso: ctx.contextoDoPiso })
  ctx.pisosNaVista.push(regionsRenderer)
  regionsRenderer.ajustarAVista(vistaDaCamera(ctx.camera, ctx.app.screen))
  // Os telhados do editor não animam; só a fumaça e o cata-vento andam.
  const telhadosRenderer = createTelhadosRenderer({ vivos: { ticker: ctx.desenho.relogio, reducedMotion: prefersReducedMotion } })
  const roomNamesRenderer = createRoomNamesRenderer()
  // O campo de nome sobre o canvas imita a plaquinha: enquanto ele está aberto,
  // nem a plaquinha nem a pílula da sala aparecem (o nome velho por trás dele).
  ctx.editingRoomRef.current = (regionId) => {
    roomNamesRenderer.setEditingRegion(regionId)
    ctx.nomesDosLugares.setLugarEmEdicao(regionId)
  }
  const concealZonesRenderer = createConcealZonesRenderer()
  // O editor é o único que desenha o nome só do mestre ao lado do pino.
  // E o único que mostra a miniatura da imagem na cabeça do pino (a tela do jogador fica no "!").
  const pinsRenderer = createPinsRenderer({ showNames: true, miniaturas: ctx.miniaturasDosPinos })
  const pinosPorNo = criarPorNo<Container, ReturnType<typeof createPinsRenderer>>(
    ctx.pinsContainer,
    pinsRenderer,
    () => createPinsRenderer({ showNames: true, miniaturas: ctx.miniaturasDosPinos }),
    () => {},
  )
  ctx.aoDescartarNo.push((no) => pinosPorNo.soltar(no))
  // OS PINOS NOVOS (`Pin.estilo`): uma camada só, por cima dos de antes, no mesmo nó.
  const pinosNovos = criarCamadaDePinos({
    ticker: ctx.desenho.relogio,
    reducedMotion: prefersReducedMotion,
    escala: () => ctx.world.scale.x,
    aoMudar: (estado) => {
      ctx.el.dataset.pinosNovos = `${estado.pinos} ${estado.montes} ${estado.leque} ${estado.pintando}`
    },
  })
  const marksGraphics = new Graphics()
  const documentosGraphics = new Graphics()
  documentosGraphics.eventMode = 'none'
  // O selo do baú, da caixa e do barril com o minigame ligado (o da tela do jogador); não pega o ponteiro.
  const selosDosObjetosDoMestre = criarSelosDosObjetos()
  const floorRenderer = createFloorRenderer()
  // Gradientes de luz nascem POR RENDERER e morrem no teardown.
  const lightsRenderer = createLightsRenderer()
  // CAMADAS: luz numa camada que não é a de hoje desenha no nó dela, com renderer (e gradientes) próprio.
  const luzesPorNo = criarPorNo<Container, ReturnType<typeof createLightsRenderer>>(ctx.lightsContainer, lightsRenderer, createLightsRenderer, (renderer) => renderer.destroy())
  ctx.aoDescartarNo.push((no) => luzesPorNo.soltar(no))

  /**
   * MAPA DE LUZ (Luz L4b): a tinta do período da cena aberta. O mestre a vê
   * a 50% (D5); "Ver como jogador" (painel Período) põe a tinta cheia e só
   * as luzes que os jogadores veem. Mora logo acima dos telhados: fichas,
   * pinos e telhados escurecem; alças, fantasma de teste e o desenho em
   * curso ficam por cima, legíveis. O mapa se refaz só quando muda luz,
   * parede, período, ambiente ou vista (a chave fica dentro dele).
   */
  // Só entra no mundo com tinta (abaixo): de dia o mundo tem os mesmos filhos de antes da Luz.
  const mapaDeLuz = criarMapaDeLuz(ctx.app.renderer)
  const revisaoDoMapaDeLuz = criarRevisao()
  // O CLARO DAS JANELAS no chão (22/12/2026, item 13).
  const clarosDasJanelas = criarClarosDasJanelas(ctx.claroDasJanelasContainer)
  // NEBLINA (`neblinaNoEditor.ts`): logo ACIMA da tinta, para a bruma seguir à vista de noite.
  const neblinaDoEditor = criarNeblinaDoEditor({
    renderer: ctx.app.renderer,
    ticker: ctx.desenho.relogio,
    reducedMotion: prefersReducedMotion,
    mundo: ctx.world,
    tela: ctx.app.canvas,
    el: ctx.el,
    nevoaBaixa: ctx.nevoaBaixaContainer,
    // CHÃO MOLHADO: a faixa logo acima do terreno; o chão secando pede quadro sozinho (sem desenhar todo quadro).
    chao: ctx.chaoMolhadoContainer,
    // TELHADO MOLHADO: o Ambiente veste a chuva e a neve nos telhados (o mesmo nível do chão).
    telhados: telhadosRenderer,
    pedir: () => ctx.desenho.pedir(),
    aoMudar: (estado) => {
      ctx.el.dataset.neblina = estado.ligada ? (estado.movendo ? 'andando' : 'parada') : 'desligada'
      ctx.el.dataset.neblinaMascara = estado.mascara
    },
  })
  // PARTÍCULAS DA CENA (`particulasDoMapa.ts`): fumaça e brasas dos fogos, no palco logo acima do mundo.
  const particulasDoMapa = criarParticulasDoMapa(
    { ticker: ctx.desenho.relogio, reducedMotion: prefersReducedMotion, mundo: ctx.world, tela: () => ctx.app.screen },
    {
      aoMudar: (estado) => {
        ctx.el.dataset.particulas = estado.ligadas ? String(estado.vivas) : 'desligadas'
      },
    },
  )
  ctx.app.stage.addChildAt(particulasDoMapa.camada, ctx.app.stage.getChildIndex(ctx.world) + 1)
  // FUNDO DA CENA (26/12/2026): atrás de tudo, por baixo do mundo. "Mostrar no meu mapa" o esconde só neste computador.
  const fundoDaCena = criarFundoDaCena({
    palco: ctx.app.stage,
    mundo: ctx.world,
    tela: () => ctx.app.screen,
    renderer: ctx.app.renderer,
    movimento: { ticker: ctx.app.ticker, parado: prefersReducedMotion, pedir: () => ctx.desenho.pedir(), marcas: ctx.el.dataset },
    comVistasDoAlto: true,
    aoTrocar: (paisagem) => {
      ctx.el.dataset.fundoDaCena = paisagem
      ctx.desenho.pedir()
    },
    aoPintar: (pintando) => useFundoSendoPintado.setState({ pintando }),
  })
  let fundoLido: { fora: MapData['ladoDeFora']; mostrar: boolean; largura: number; altura: number; grid: number } | null = null
  const lerFundo = (map: MapData) => {
    const { mostrar } = useFundoNoEditor.getState()
    const { ladoDeFora: fora, width: largura, height: altura, grid } = map
    if (fundoLido !== null && fundoLido.fora === fora && fundoLido.mostrar === mostrar && fundoLido.largura === largura && fundoLido.altura === altura && fundoLido.grid === grid) return
    fundoLido = { fora, mostrar, largura, altura, grid }
    fundoDaCena.mostrar(fora !== undefined && fundoNoMapaDoMestre(fora) ? { ...fora, ...efeitoDeFora(fora) } : null, mapaDoFundo(map))
    // A borda do mapa muda com o fundo: o retângulo só fica sem ele.
    ctx.redrawMapBounds()
    ctx.desenho.pedir()
  }
  // O FUNDO QUE CORRE (27/12/2026): o veículo de que esta cena é o lado de dentro anda, ou parou (`viagemStore`).
  let viagemLida = viagemDaCenaAberta()
  fundoDaCena.viajar(viagemLida)
  const lerViagem = () => {
    const viagem = viagemDaCenaAberta()
    if (viagem === viagemLida) return
    viagemLida = viagem
    fundoDaCena.viajar(viagem)
  }
  // AVISO DE QUE DÁ PARA USAR (23/12/2026): o contorno e a seta, no palco, logo acima do mundo.
  const avisosNoEditor = criarAvisosNoEditor({ app: ctx.app, world: ctx.world, el: ctx.el })
  // O que as partículas leram do mapa: só refazem a entrada quando uma destas referências muda.
  let particulasLidas: { cena: string; particulas: MapData['particulas']; props: MapData['props']; grid: number } | null = null
  let ultimaTintaEscrita = ''
  /** A hora em que os halos foram pintados: na troca, a luz do "Acesa em" acende ou apaga. `null` = cena interior, em que toda luz fica acesa. */
  let horaDosHalos: Periodo | null = null
  /** O que a neblina leu no último quadro: mudou, o quadro desenha (O10). */
  let neblinaLida: { map: MapData | null; piso: number; periodo: string | null } = { map: null, piso: -1, periodo: null }
  /** As águas que a água leu no último quadro (`aguaDoMapa.ts`): a lista nova refaz o campo. */
  let aguasLidas: { aguas: MapData['aguas']; cena: string; piso: number; grid: number; entorno: EntornoDaAgua | undefined } = { aguas: undefined, cena: '', piso: -1, grid: 0, entorno: undefined }
  // OS SONS DOS OBJETOS (0.6.41): o mestre ouve os do meio da tela. O passo é do próprio módulo (uma vez a cada ~0,1 s).
  const sonsDosObjetos = criarSonsDosObjetosDoEditor(carregarBytesDoMestre)
  const luzesDaCidade = criarLuzesDaCena()
  const tickMapaDeLuz = () => {
    const map = useMapStore.getState().map
    if (particulasLidas === null || particulasLidas.cena !== map.id || particulasLidas.particulas !== map.particulas || particulasLidas.props !== map.props || particulasLidas.grid !== map.grid) {
      particulasLidas = { cena: map.id, particulas: map.particulas, props: map.props, grid: map.grid }
      // O mestre tem a cena inteira: ele mesmo vê se há fogo (`particulasDoMestre`).
      particulasDoMapa.atualizar(map.id, particulasDoMestre(map))
    }
    const sessao = periodoDaSessao(useAdventureStore.getState())
    const { comoJogador, previa } = useTintaNoEditor.getState()
    // PRÉVIA (Luz L4c, painel "Ambiente da cena"): a cena aberta vista noutro período, só aqui no editor.
    const cena = previa === null ? map : { externa: map.externa, periodoFixo: previa, ambientePorPeriodo: map.ambientePorPeriodo, cidade: map.cidade }
    const pisoAtivo = useMapStore.getState().pisoAtivo
    avisosNoEditor.quadro(map, pisoAtivo)
    // TEMA DO AMBIENTE (17/11/2026): o do piso em edição (o dele, senão o do mapa), no mesmo sprite da tinta.
    // A troca de período em curso e o céu do calendário (22/12/2026, itens 13 e 44); a prévia de um período não segue nenhum dos dois.
    const passagem = previa === null ? passagemDaCena(map) : null
    const ceu = previa === null ? ceuDaCena(map, horaDoSolDaAventura(useAdventureStore.getState().adventure)) : null
    const tema = temaDoPiso(map, pisoAtivo)
    const daHora = tintaDaCena(cena, sessao, comoJogador ? 1 : alfaDaTintaNoEditor(cena, periodoDaCena(cena, sessao), tema !== undefined && tema.id !== 'normal'), tema, { passagem, ceu })
    // ATMOSFERA (31/12/2026): a luz dela por cima da hora; a tempestade também escurece o dia, e acende as janelas.
    const { atmosfera } = neblinaDoEditor
    const tinta = tintaComAtmosfera(daHora, periodoDaCena(cena, sessao), atmosfera, comoJogador ? 1 : ATMOSFERA_NO_EDITOR, corDaHoraDaCena(map))
    // As luzes, as paredes e os objetos do PISO em edição (em cache, `mapaDoPiso`): a tocha do térreo
    // não fura o escuro do 1º piso. Mapa de um piso só volta ele mesmo.
    const doPiso = mapaDoPiso(map, pisoAtivo)
    sonsDosObjetos.quadro(doPiso, { x: ctx.world.position.x, y: ctx.world.position.y, escala: ctx.world.scale.x, largura: ctx.app.screen.width, altura: ctx.app.screen.height }, comoJogador)
    // A SOMBRA ÚNICA (Fase 6, `lib/sombra.ts`): mais fraca à tarde e à noite; sem tinta é dia.
    const periodo = tinta?.periodo ?? 'dia'
    definirPeriodoDaSombra(periodo)
    definirHoraDaCena(horaQueSeMostra({ periodo, hora: ceu?.hora }))
    const vista: Vista = { x: ctx.world.position.x, y: ctx.world.position.y, escala: ctx.world.scale.x, largura: ctx.app.screen.width, altura: ctx.app.screen.height }
    ctx.sombrasNoEditor.quadro({ mapa: doPiso, piso: pisoAtivo, periodo, hora: ceu?.hora, comoJogador, vista })
    clarosDasJanelas.atualizar(doPiso, { periodo, hora: ceu?.hora })
    // A neblina fica logo abaixo do fantasma de teste, e a tinta logo abaixo dela.
    const tetoDaTinta = neblinaDoEditor.quadro(comAtmosferaDaCampanha(map), pisoAtivo, ctx.fantasmaDeTesteContainer)
    const periodoDaNeblina = tinta?.periodo ?? null
    lerFundo(map)
    lerViagem()
    fundoDaCena.iluminar(luzDaTinta(tinta))
    neblinaDoEditor.renderer.setPeriodo(periodoDaNeblina)
    // ÁGUA: as do piso em edição (a camada Chão escondida do mestre esconde a água); só refaz o campo quando a lista muda.
    const aguasDoPiso = contextoDeCamadas(map).mestreVe('chao') ? mapaDoPiso(map, pisoAtivo).aguas : undefined
    // O mapa e o que fica por cima da água (as salas e o Chão Liso desenhados, as construções): guardado
    // pela referência, só muda quando um deles muda (`lib/agua/entorno.ts`).
    const doPisoDaAgua = mapaDoPiso(map, pisoAtivo)
    const entornoDasAguas =
      aguasDoPiso === undefined
        ? undefined
        : entornoDaAgua({
            largura: map.width * map.grid,
            altura: map.height * map.grid,
            regioes: doPisoDaAgua.regions,
            ocultas: doPisoDaAgua.hiddenLayers,
            // As peças lisas que o Chão desenha (`paintFloor`): cada uma fica por cima só da água em que mais da metade dela está.
            chao: map.floorStyle.renderMode === 'raster' ? SEM_CHAO_DA_AGUA : pecasLisas(doPisoDaAgua.floor),
            passo: map.floorStyle.sampleStep,
            props: doPisoDaAgua.props,
          })
    if (aguasDoPiso !== aguasLidas.aguas || map.id !== aguasLidas.cena || pisoAtivo !== aguasLidas.piso || map.grid !== aguasLidas.grid || entornoDasAguas !== aguasLidas.entorno) {
      aguasLidas = { aguas: aguasDoPiso, cena: map.id, piso: pisoAtivo, grid: map.grid, entorno: entornoDasAguas }
      ctx.aguaDoMapa.atualizar({ cena: `${map.id}|${pisoAtivo}`, aguas: aguasDoPiso ?? [], grid: map.grid, entorno: entornoDasAguas })
    }
    // As pontes que a água cobre na Alta (com a camada Objetos à vista do mestre; a mesma lista não refaz nada).
    ctx.aguaDoMapa.setPontes(aguasDoPiso !== undefined && contextoDeCamadas(map).mestreVe('objetos') ? doPisoDaAgua.props : undefined)
    // O RIO SECO pelas comportas fechadas (14/12): de todos os objetos do mapa, mesmo com a camada Objetos escondida (é o mundo).
    ctx.aguaDoMapa.setSecos(secosDasAguas(aguasDoPiso, map.props, map.grid))
    ctx.aguaDoMapa.setMargem(map.bordas?.margem)
    ctx.cachoeiraDoMapa.acordar()
    // A CACHOEIRA: as águas do piso nos abismos do piso (as listas guardadas pela referência; igual, nada refaz).
    // As do relevo só com a pedra dele à vista: sem ela, a cortina cairia num chão liso.
    const quedas = contextoDeCamadas(map).mestreVe('terreno') ? quedasDoAndar(relevoDoAndar(soORelevo(map), pisoAtivo), map.grid, aguasDoPiso) : undefined
    ctx.cachoeiraDoMapa.atualizar(aguasDoPiso === undefined ? null : { cena: `${map.id}|${pisoAtivo}`, aguas: aguasDoPiso, abismos: abismosDoMapa(map), quedas, piso: pisoAtivo, grid: map.grid })
    ctx.aguaDoMapa.setPeriodo(periodoDaNeblina)
    // AREIA NO MAR DO FUNDO: só no térreo; com o pincel na mão, pronta para a prévia antes da primeira areia.
    ctx.areiaDoFundo.mostrar(map, { aVista: pisoAtivo === 0 && contextoDeCamadas(map).mestreVe('chao'), pincelNaMao: pintandoOFundo() })
    ctx.areiaDoFundo.agua.setPeriodo(periodoDaNeblina)
    // O10: a neblina muda por número de shader (cor do período, densidade), que o Pixi não vê: pede o quadro.
    if (map !== neblinaLida.map || pisoAtivo !== neblinaLida.piso || periodoDaNeblina !== neblinaLida.periodo) {
      neblinaLida = { map, piso: pisoAtivo, periodo: periodoDaNeblina }
      ctx.desenho.pedir()
    }
    // Para o e2e ler a tinta aplicada no quadro em que ela mudou (o gesto da força no painel).
    const textoDaTinta = tinta === null ? 'nenhuma' : `${tinta.periodo} ${tinta.rgb.toString(16).padStart(6, '0')} ${tinta.alfa}`
    if (textoDaTinta !== ultimaTintaEscrita) {
      ultimaTintaEscrita = textoDaTinta
      ctx.el.dataset.mapaDeLuzTinta = textoDaTinta
    }
    // A troca de período ligou ou desligou a tinta: o halo de sempre volta ou some junto (o marcador fica). E a luz que só
    // acende em certas horas muda com a hora, mesmo sem a tinta mudar. Uma pintura só para as duas coisas.
    const hora = cenaInterior(cena) ? null : periodoDaCena(cena, sessao)
    if ((tinta !== null) !== ctx.luzesSemHalo || hora !== horaDosHalos) {
      ctx.luzesSemHalo = tinta !== null
      horaDosHalos = hora
      ctx.paintLights()
    }
    // AS JANELAS DO TELHADO acendem com a hora da tinta; o telhado transparente não dá luz ao cômodo de baixo.
    telhadosRenderer.acenderJanelas(janelasComAtmosfera(tinta?.periodo, atmosfera))
    const janelas = telhadosRenderer.luzesDasJanelas()
    // A caverna é escura a qualquer hora: sem tinta, o mapa de luz liga só para dentro dela.
    const escuro = contextoDeCamadas(map).mestreVe('terreno') ? escuroDaCaverna(map, pisoAtivo) : null
    // RITMO DA LUZ: de dia quem bate é o halo de cada luz; com tinta, o mapa de luz.
    if (tinta === null) for (const renderer of luzesPorNo.todos()) renderer.bater(prefersReducedMotion())
    if (tinta === null && escuro === null) {
      mapaDeLuz.atualizar(null)
      return
    }
    // Logo abaixo da neblina (que está logo abaixo do fantasma de teste): a pilha pode ter mexido nos nós desde o último quadro.
    porNoMundo(ctx.world, mapaDeLuz.nos, tetoDaTinta)
    const refeitosAntes = mapaDeLuz.medidas.refeitos
    mapaDeLuz.atualizar({
      tinta,
      escuro,
      deOnde: (peca) => foraDaRocha(peca, map, pisoAtivo),
      // ITEM QUE ILUMINA: a lista lembrada só muda quando muda o conteúdo (a ficha que leva a luz andou, o item saiu).
      // Os pinos só na prévia "como jogador": o "Oculto para jogadores" de um item no chão muda a luz que ela mostra, e a lista lembrada não o vê.
      revisao: revisaoDoMapaDeLuz.de([doPiso.lights, luzesDosItensLembradas(doPiso), doPiso.walls, chaoQueLimita(doPiso), ...pecasDaRocha(doPiso), ...pecasDoRelevo(doPiso), lavaAcesa(aguasDoPiso), doPiso.props, comoJogador ? doPiso.pins : null, map.hiddenLayers, map.ocultasDoJogador, map.modeloCamadas, map.externa, map.periodoFixo, sessao, comoJogador, previa, janelas]),
      luzes: () => {
        const camadas = contextoDeCamadas(doPiso)
        // PRÉVIA "COMO JOGADOR": as luzes dos itens saem como o jogador as recebe (`doJogador`), sem a do
        // item "Oculto para jogadores" — a prévia acendia uma luz que o jogador real não vê (análise de 18/11/2026).
        // A `revisao` acima já muda com elas: a lista lembrada é refeita quando objeto, pino ou ficha mudam.
        // A luz da condição (item 31) entra nas duas: a lista lembrada já a soma, e a do jogador a recebe do host.
        const dosItens = comoJogador ? [...luzesDosItens(doPiso, { doJogador: true }), ...luzesDosEfeitosNoEditor(doPiso)] : luzesDosItensLembradas(doPiso)
        const todas = [...doPiso.lights, ...dosItens]
        const daCamada = comoJogador ? todas.filter((l) => camadas.jogadorVeItem('luz', l)) : visibleLights(todas, doPiso)
        // `hidden` não vai ao jogador (`fogFilter.ts`); `acesaEm` decide se acende no período (L3).
        return [...daCamada.filter((l) => l.hidden !== true && luzAcesaNoPeriodo(l, cena, sessao)), ...luzesDaLava(aguasDoPiso, map, pisoAtivo)]
      },
      janelas,
      // O mesmo mapa do halo (`paintLights` lê o piso em edição): a cache dos obstáculos serve aos dois.
      obstaculos: () => ctx.lightOccludersOf(doPiso),
      mapa: { largura: map.width * map.grid, altura: map.height * map.grid },
      alemDaBorda: fundoDaCena.camada.parent !== null,
      vista,
      fichas: [],
      // O objeto Fogo acende luz de fogo (`mapaDeLuz.ts`).
      fogos: doPiso.props,
      vistaDosMoveis: map.vistaDosMoveis,
      // Os carimbos que iluminam (os cogumelos que brilham, a rocha vulcânica), juntos por célula.
      // ABISMO: o fundo que brilha empresta a luz da fenda em brasa ou dos cristais verdes (`carimbosComOsAbismos`),
      // nos contornados à mão e nos pintados por pincel (`abismosDoMapa`).
      carimbos: carimbosComOsAbismos(doPiso.carimbos, abismosDoMapa(map), map.grid, pisoAtivo),
      // A cidade só existe no térreo.
      daCidade: pisoAtivo === 0 ? luzesDaCidade(map, tinta?.fatorDaLuz ?? 0, { telhados: contextoDeCamadas(map).mestreVe('telhados'), chao: contextoDeCamadas(map).mestreVe('chao') }) : null,
      casa: map.grid,
      luzViva: map.luzViva,
    })
    const { refeitos, ultimoMs, maiorMs } = mapaDeLuz.medidas
    // Para o e2e medir o refazer; só quando refez (atributo por quadro custaria à toa).
    if (refeitos !== refeitosAntes) {
      ctx.el.dataset.mapaDeLuzRefeitos = String(refeitos)
      ctx.el.dataset.mapaDeLuzMs = ultimoMs.toFixed(2)
      ctx.el.dataset.mapaDeLuzMaiorMs = maiorMs.toFixed(2)
    }
  }
  ctx.app.ticker.add(tickMapaDeLuz)
  return { estrelasDosItens, videosDosObjetos, propsRenderer, propsPorNo, textLabelsRenderer, angleIndicatorRenderer, measurementIndicatorRenderer, tokenDragDistanceRenderer, regionsRenderer, telhadosRenderer, roomNamesRenderer, concealZonesRenderer, pinosPorNo, pinosNovos, marksGraphics, documentosGraphics, selosDosObjetosDoMestre, floorRenderer, lightsRenderer, luzesPorNo, mapaDeLuz, neblinaDoEditor, particulasDoMapa, avisosNoEditor, sonsDosObjetos, fundoDaCena, tickMapaDeLuz }
}
