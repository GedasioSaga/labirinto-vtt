/** A montagem das camadas do Pixi da tela do jogador (a pilha das faixas, máscaras, renderers) e do objeto `Scene` (saíram do efeito do `PlayerView.tsx`, Fase 3). */
import { AlphaFilter, Container, Graphics, Sprite, Texture } from 'pixi.js'
import { FAIXAS_JOGADOR } from '../../lib/camadas/ordem'
import { criarCamadaDePiso, type ContextoDoPiso } from '../../pixi/pisoDesenhado'
import { criarCaminhosDesenhados } from '../../pixi/caminhoDesenhado'
import { registrarNaSonda } from '../../lib/sondaDeDesempenho'
import { criarPorNo } from '../../pixi/pilhaDeCamadas'
import { criarParesDoJogador, criarPilhaDoJogador } from '../pilhaDoJogador'
import { criarRecorteDosMoveis } from '../recorteDosMoveis'
import { createTelhadosRenderer } from '../../pixi/telhadosRenderer'
import { createPinsRenderer } from '../../pixi/drawPins'
import { criarCamadaDePinos } from '../../pixi/pinos/camadaDePinos'
import { criarSelosDosObjetos } from '../../pixi/selosDosObjetos'
import { createDebouncedTask, syncWorldTextResolution } from '../../pixi/textResolution'
import { createPlayerCuller } from '../playerCulling'
import { createFloorRenderer } from '../../pixi/drawFloor'
import { criarPintorDeParedes, type PintorDeParedes } from '../../pixi/paredesDesenhadas'
import { createAnimadorDePortas, type AnimadorDePortas } from '../../pixi/animadorDePortas'
import { tocarSomDePorta } from '../../portas/somDePorta'
import { createRegionsRenderer } from '../../pixi/drawRegions'
import { createRelevoRenderer } from '../../pixi/drawRelevo'
import { criarDesenhoDoBarranco } from '../../pixi/drawBarranco'
import { criarDesenhoDoAbismo } from '../../pixi/drawAbismo'
import { createTexturasRenderer } from '../../pixi/drawTexturas'
import { montarPinturaDeCimaNaCena } from './pinturaDeCimaNaCena'
import { createNomesDosLugaresRenderer } from '../../pixi/drawNomesDosLugares'
import { createNuvensRenderer, definirOpacidadeDasNuvens, lerOpacidadeDasNuvens } from '../../pixi/drawNuvens'
import { createNeblinaRenderer } from '../../pixi/drawNeblina'
import { criarPerigosDasSalas } from '../../pixi/gasDoPerigo'
import { aquecerAmbiente, createAmbienteRenderer } from '../../pixi/drawAmbiente'
import { criarSomDaChuva } from '../../lib/sons/somDaChuva'
import { juntarNeblinaEAmbiente } from '../../pixi/ambienteDoJogador'
import { criarParticulasDoMapa } from '../../pixi/particulasDoMapa'
import { createLightsRenderer } from '../../pixi/drawLights'
import { criarMapaDeLuz, criarRevisao } from '../../pixi/mapaDeLuz'
import { criarBorrao, criarMapaDePenumbra, penumbraCompila } from '../../pixi/mapaDePenumbra'
import { criarEscuroDeDentroNaCena } from './escuroDeDentroNaCena'
import { porGasNaPenumbra } from './gasNaCena'
import { acharCamadasQueFalham, criarQuarentena, esconderTexturasMortas, mensagemDoErro, type CamadaDoQuadro } from '../../pixi/consertoDoQuadro'
import { ALFA_DA_CONSTRUCAO_COM_FICHA_ATRAS } from '../../lib/mobilia/construcaoComFichaAtras'
import { createChamasDasFogueiras, type ChamasDasFogueiras } from '../../pixi/chamasDasFogueiras'
import { createFogosDoMapa } from '../../pixi/fogosDoMapa'
import { createEstrelasDosItens } from '../../pixi/estrelasDosItens'
import { createJudgeDoMapa } from '../../pixi/judgeDoMapa'
import { createPropLooksRenderer, type PropLooksRenderer } from '../../pixi/drawPropLooks'
import { criarEstatuasDeslizando } from '../estatuasDeslizando'
import { criarPassagensAndando } from '../../pixi/passagens/passagensAndando'
import { criarGradeDaBatalha } from '../../pixi/gradeDaBatalha'
import { criarCampoNoJogador } from '../campoNoJogador'
import { criarFiosDaBatalha } from '../../pixi/fiosDaBatalha'
import { criarAlcanceDaBatalha } from '../../pixi/alcanceDaBatalha'
import { criarAlcanceDoGolpe } from '../../pixi/alcanceDoGolpe'
import { criarCamadaDasOndas } from '../camadaDasOndas'
import { criarFaixaDaGente } from './genteNaCena'
import { criarFaixaDosRastros } from './rastrosNaCena'
import { criarFaixaDasAberturas } from './aberturasNaCena'
import { criarCalculoDoAlcance } from '../../lib/batalha/alcanceNoCampo'
import { criarAurasNoMapa } from '../../pixi/auras/vistaDaAura'
import { createRoomNamesRenderer } from '../../pixi/drawRoomNames'
import { createTextLabelsRenderer } from '../../pixi/drawTextLabels'
import { createDestinationsRenderer, createSignalsRenderer } from '../../pixi/drawSignals'
import { MEASURE_OFF, withMeasureArmed } from '../playerMeasure'
import { criarNumerosDasCasas } from '../drawPlayerMeasure'
import { createTokenGlides } from '../tokenGlide'
import { criarEmbaixoDoCasco } from './embaixoDoCasco'
import { prepareTokenLayer } from '../tokenTouch'
import { NO_TOUCH } from '../playerZoom'
import { createTokenTurns } from '../tokenTurn'
import { EMPTY_LAST_SEEN, LAST_SEEN_LAYER_LABEL } from '../lastSeen'
import { prefersReducedMotion, NO_OWN_LASER } from './constantes'
import { emptyContentKey } from './chaoDoMapa'
import { avisarCamadaQueFalhou } from './naCamada'
import { montarAguaNaCena } from './aguaNaCena'
import { criarCarimbosNaCena } from './carimbosNaCena'
import { criarFaixaDoFundo, temImagemDoMestre } from './fundoNaCena'
import { criarTerrenoNaCena } from './terrenoNaCena'
import { montarVisualNovoNaCena } from './visualNovoNaCena'
import { montarPocasNaCena } from './pocasNaCena'
import { montarPlataformasNaCena } from './plataformasNaCena'
import { montarGasPintadoNaCena } from './gasPintadoNaCena'
import type { Scene } from './cena'
import { novoAnelDaVez } from './batalhaNaCena'
import type { ContextoDaVista } from './contexto'
import type { criarCamadasDoMapa } from './camadasDoMapa'

/** O que a montagem da cena usa do `setup` do efeito do `PlayerViewDoCanvas`. */
export interface PalcoDaCena {
  app: Scene['app']
  el: HTMLDivElement
  desenho: Scene['desenho']
  ehVistaDeBaixo: boolean
  definirConsertarQuadro: (conserto: (erro: unknown) => void) => void
  destruido: () => boolean
}

/** Cria as camadas na ordem de sempre, liga o conserto do quadro e devolve a cena e as camadas que o efeito ainda usa. */
export function montarCena(
  ctx: Pick<ContextoDaVista, 'latestRef' | 'sceneRef' | 'modoLeve'>,
  deps: Pick<ReturnType<typeof criarCamadasDoMapa>, 'redrawPropsLayer' | 'redrawBarras'>,
  palco: PalcoDaCena,
) {
  const { latestRef, sceneRef, modoLeve } = ctx
  const {
    redrawPropsLayer, redrawBarras,
  } = deps
  const {
    app, el, desenho, ehVistaDeBaixo, definirConsertarQuadro, destruido,
  } = palco

  const world = new Container()
  const mapBackground = new Graphics()
  const faixaDoFundo = criarFaixaDoFundo(mapBackground)
  const grid = new Graphics()
  const gridMask = new Graphics()
  grid.mask = gridMask
  const raster = new Sprite(Texture.EMPTY)
  const floor = new Graphics()
  const pisoDoChao = criarCamadaDePiso()
  const floorContainer = new Container()
  floorContainer.addChild(floor, pisoDoChao.camada)
  const pisoDaCena: { contexto: ContextoDoPiso | null } = { contexto: null }
  const mapLines = new Graphics()
  const regions = new Container()
  // A borda das salas, acima dos desenhos do botão Desenho (pedido de 08/10/2026).
  const regionStrokes = new Container()
  const perigos = new Graphics()
  const drawings = new Graphics()
  // Caminho (fora do botão Desenho): por cima da sala inteira, como sempre.
  // Container com o traço chapado e, no Desenhado, a trilha do pacote por cima (F2a).
  const caminhos = criarCaminhosDesenhados()
  const paths = caminhos.base(new Graphics())
  const props = new Graphics()
  const chamasCamada = new Container()
  chamasCamada.label = 'chamas'
  chamasCamada.eventMode = 'none'
  const propImages = new Container()
  const propLabels = new Container()
  const stairs = new Graphics()
  // PAREDES (F4b): um contêiner por nó; dentro, o Atual (um Graphics) ou a alvenaria Desenhada.
  const walls = new Container()
  const doorHints = new Graphics()
  const doors = new Graphics()
  // OBJETO PRESO NA PAREDE (N4): silhueta, chama, imagem e rótulo próprios, por cima das paredes.
  const objetosNaParede = new Container()
  objetosNaParede.label = 'objetosNaParede'
  objetosNaParede.eventMode = 'none'
  const silhuetasNaParede = new Graphics()
  const chamasNaParede = new Container()
  chamasNaParede.label = 'chamas'
  const imagensNaParede = new Container()
  const rotulosNaParede = new Container()
  objetosNaParede.addChild(silhuetasNaParede, chamasNaParede, imagensNaParede, rotulosNaParede)
  // OBJETO QUE PASSA DA BORDA DO MAPA (09/12/2026): as máscaras das faixas dos móveis, no retângulo do mapa.
  const recorteDosMoveis = criarRecorteDosMoveis()
  // CONSTRUÇÕES (12/11/2026): silhueta, imagem e rótulo próprios, acima da névoa e abaixo dos telhados.
  const construcoesAcima = new Container()
  construcoesAcima.label = 'construcoes'
  construcoesAcima.eventMode = 'none'
  const silhuetasDasConstrucoes = new Graphics()
  const imagensDasConstrucoes = new Container()
  const rotulosDasConstrucoes = new Container()
  // A construção com ficha atrás (3/4): o mesmo trio, meio transparente por um filtro só, por cima das outras.
  const construcoesComFichaAtrasNo = new Container()
  construcoesComFichaAtrasNo.label = 'construcoes-com-ficha-atras'
  construcoesComFichaAtrasNo.filters = [new AlphaFilter({ alpha: ALFA_DA_CONSTRUCAO_COM_FICHA_ATRAS, resolution: 'inherit' })]
  const silhuetasAtras = new Graphics()
  const imagensAtras = new Container()
  const rotulosAtras = new Container()
  construcoesComFichaAtrasNo.addChild(silhuetasAtras, imagensAtras, rotulosAtras)
  construcoesAcima.addChild(silhuetasDasConstrucoes, imagensDasConstrucoes, rotulosDasConstrucoes, construcoesComFichaAtrasNo)
  const roomNames = new Container()
  const textLabels = new Container()
  const lights = new Container()
  const hazards = criarPerigosDasSalas({ renderer: app.renderer, ticker: app.ticker, pedir: () => desenho.pedir(), reducedMotion: prefersReducedMotion })
  const hazardsMask = new Graphics()
  hazards.recortada.mask = hazardsMask
  const triggers = new Graphics()
  const fogUnknown = new Graphics()
  const knownMask = new Graphics()
  // O nunca visto que está dentro (a sala fechada no convés) continua escuro com o fundo no lugar do escuro.
  const escuroDeDentro = criarEscuroDeDentroNaCena({ conhecido: knownMask.context, semPenumbra: modoLeve, semMisturar: () => modoLeve || prefersReducedMotion() })
  const nuncaVisto = new Container()
  nuncaVisto.addChild(fogUnknown, escuroDeDentro.camada)
  // RELEVO: a mesma geometria do conhecido (contexto compartilhado, sem
  // redesenhar), como máscara direta — só aparece onde o jogador já viu.
  const relevoMask = new Graphics(knownMask.context)
  const relevoContainer = new Container()
  relevoContainer.eventMode = 'none'
  // Escondido enquanto não há textura (relevo desligado, masmorra, modo
  // leve): contêiner com máscara visível paga o stencil a cada quadro.
  relevoContainer.visible = false
  const relevo = createRelevoRenderer({
    aoMudarVisibilidade: (visivel) => {
      if (!relevoContainer.destroyed) relevoContainer.visible = visivel
    },
  })
  // A parede do penhasco do Desenhado por cima da textura, sob a mesma máscara do conhecido.
  relevoContainer.addChild(relevo.camada, relevo.penhasco)
  relevoContainer.mask = relevoMask
  // BARRANCO: a mesma máscara do conhecido, num contêiner próprio (o do relevo some
  // com o relevo desligado, e o barranco vale em todo mapa). Escondido sem barranco:
  // máscara visível paga o stencil a cada quadro.
  const barrancoMask = new Graphics(knownMask.context)
  const barrancoContainer = new Container()
  barrancoContainer.eventMode = 'none'
  barrancoContainer.visible = false
  const barranco = criarDesenhoDoBarranco()
  // ABISMO (`pixi/drawAbismo.ts`): no mesmo contêiner, sob a mesma máscara do conhecido, logo abaixo do barranco.
  const abismo = criarDesenhoDoAbismo()
  barrancoContainer.addChild(abismo.camada, barranco.camada)
  barrancoContainer.mask = barrancoMask
  // TEXTURAS: a mesma máscara do conhecido (contexto compartilhado), num
  // contêiner próprio — escondido enquanto não há textura, pelo mesmo
  // motivo do relevo (máscara visível custa o stencil a cada quadro).
  const texturasMask = new Graphics(knownMask.context)
  const texturasContainer = new Container()
  texturasContainer.eventMode = 'none'
  texturasContainer.visible = false
  const texturas = createTexturasRenderer({
    // F7: a pilha de camadas vira uma textura composta (um sprite por quadro, não uma máscara por camada).
    palco: { renderer: app.renderer, ticker: app.ticker },
    aoMudarVisibilidade: (visivel) => {
      if (!texturasContainer.destroyed) texturasContainer.visible = visivel
    },
  })
  texturasContainer.addChild(texturas.camada)
  texturasContainer.mask = texturasMask
  // TERRENO DO CHÃO (CHÃO E CAMINHO, 12/11/2026): o mesmo molde das texturas, logo acima
  // delas: o caminho com material aparece só onde o jogador já viu (máscara do conhecido).
  const { terreno, terrenoMask, terrenoContainer } = criarTerrenoNaCena(knownMask, floorContainer, { palco: { renderer: app.renderer, ticker: app.ticker }, cacheDoChao: texturas.cacheDoChao() })
  const { pinturaDeCima, ...faixasDaPinturaDeCima } = montarPinturaDeCimaNaCena(knownMask, { palco: { renderer: app.renderer, ticker: app.ticker }, cacheDoChao: texturas.cacheDoChao() })
  // CHÃO MOLHADO (Ambiente): a camada do Ambiente mora logo acima do terreno, com a mesma
  // máscara do conhecido: fora do que o jogador viu não molha nem junta neve.
  const chaoMolhadoMask = new Graphics(knownMask.context)
  // CARIMBOS e as copas deles (`carimbosNaCena.ts`): a clareira segue a ficha onde ela está desenhada.
  const tokenViews: Scene['tokenViews'] = new Map()
  const { carimbosMask, carimbosContainer, carimbos, copasDoMapa } = criarCarimbosNaCena({
    knownMask, modoLeve, movimento: { ticker: desenho.relogio, reducedMotion: prefersReducedMotion }, ondeEstaAFicha: (id) => tokenViews.get(id)?.wrapper ?? null,
  })
  const nomesDosLugares = createNomesDosLugaresRenderer({ ticker: desenho.relogio, reducedMotion: prefersReducedMotion })
  const fogos = createFogosDoMapa({
    movimento: { ticker: desenho.relogio, reducedMotion: prefersReducedMotion },
    aoMudar: (estado) => {
      el.dataset.fogos = String(estado.fogos)
      el.dataset.fogosNaVista = String(estado.naVista)
      el.dataset.fogosAnimando = String(estado.animando)
    },
  })
  // ESTRELA DO ITEM: uma para a tela, dividida pelos desenhistas das imagens. No `app.ticker`, não no
  // `relogio`: só a estrela na vista anima, a 30 quadros por segundo, e o desenho sob pedido vê a mudança.
  const estrelas = createEstrelasDosItens({
    movimento: { ticker: app.ticker, reducedMotion: prefersReducedMotion },
    aoMudar: (estado) => {
      el.dataset.estrelas = String(estado.estrelas)
      el.dataset.estrelasNaVista = String(estado.naVista)
      el.dataset.estrelasAnimando = String(estado.animando)
    },
  })
  // JUDGE (F3, `pixi/judgeDoMapa.ts`): a folha só baixa quando a batalha o põe na tela.
  const judgeDoMapa = createJudgeDoMapa({
    movimento: { ticker: desenho.relogio, reducedMotion: prefersReducedMotion },
    aoMudar: (estado) => {
      el.dataset.judge = estado.visivel ? String(estado.direcao) : 'nao'
      el.dataset.judgeAnimando = String(estado.animando)
    },
  })
  // NUVENS: sem máscara própria (a névoa opaca já as cobre fora do conhecido,
  // e máscara visível pagaria o stencil a cada quadro). O relógio só roda com
  // elas andando: desligadas (chave, "Efeitos do mapa", modo leve) ou paradas, nada.
  const nuvens = createNuvensRenderer(
    { ticker: desenho.relogio, reducedMotion: prefersReducedMotion },
    {
      aoMudar: (estado) => {
        el.dataset.nuvens = String(estado.nuvens)
        el.dataset.nuvensMovendo = String(estado.movendo)
      },
    },
  )
  const soNeblina = createNeblinaRenderer(
    app.renderer,
    { ticker: desenho.relogio, reducedMotion: prefersReducedMotion },
    {
      aoMudar: (estado) => {
        el.dataset.neblina = estado.ligada ? (estado.movendo ? 'andando' : 'parada') : 'desligada'
        el.dataset.neblinaMascara = estado.mascara
      },
    },
  )
  // AMBIENTE: o shader compila já, em segundo plano, e não no primeiro desenho (no protótipo travava 721 ms).
  const ambiente = createAmbienteRenderer(
    app.renderer,
    // O chão secando pede um quadro a cada tanto (`pedir`), sem desenhar todo quadro.
    { ticker: desenho.relogio, reducedMotion: prefersReducedMotion, pedir: () => desenho.pedir() },
    {
      aoMudar: (estado) => {
        el.dataset.ambiente =estado.ligado ? (estado.movendo ? 'andando' : 'parado') : 'desligado'
        el.dataset.ambienteInstancias = estado.instancias
      },
      // O som da chuva segue o volume e o mudo da mesa deste jogador.
      som: criarSomDaChuva(),
    },
  )
  ambiente.chao.mask = chaoMolhadoMask
  void aquecerAmbiente(app.renderer)
  const neblina = juntarNeblinaEAmbiente(soNeblina, ambiente)
  const particulas = criarParticulasDoMapa(
    { ticker: desenho.relogio, reducedMotion: prefersReducedMotion, mundo: world, tela: () => app.screen },
    {
      aoMudar: (estado) => {
        el.dataset.particulas = estado.ligadas ? String(estado.vivas) : 'desligadas'
      },
    },
  )
  const fogDim = new Graphics()
  const visionMask = new Graphics()
  // ÁGUA E CACHOEIRA (`aguaNaCena.ts`): a viva na visão de agora, a parada no resto, a cachoeira logo acima do abismo.
  const { agua, areiaDoFundo, cachoeira, faixasDaQueda, aguaParadaMask, aguaParadaContainer, aguaVivaMask, aguaContainer } = montarAguaNaCena(
    { app, el, desenho },
    { visionMask, knownMask, barrancoContainer, abismo: abismo.camada },
  )
  // POÇAS DE LÍQUIDO (`pocasNaCena.ts`): acima da água, sob a máscara do conhecido.
  const { pocasMask, pocasContainer, pocas } = montarPocasNaCena(el, knownMask)
  const { plataformasMask, plataformasContainer, plataformas } = montarPlataformasNaCena(el, knownMask, { buscar: (id) => tokenViews.get(id)?.wrapper ?? null, relogio: desenho.relogio })
  // GÁS PINTADO (`gasPintadoNaCena.ts`): o desenho do gás da zona de perigo, sob a máscara da visão de agora.
  const dependenciasDoGas = { renderer: app.renderer, ticker: app.ticker, pedir: () => desenho.pedir(), reducedMotion: prefersReducedMotion }
  const { gasPintadoMask, gasPintadoContainer, gasPintado } = montarGasPintadoNaCena(el, dependenciasDoGas, hazardsMask)
  // PENUMBRA POR DENTRO: a faixa existe sempre (a conta das faixas cobra); vazia no modo leve e sem WebGL2.
  const penumbraCamada = new Container()
  penumbraCamada.label = 'penumbra'
  penumbraCamada.eventMode = 'none'
  penumbraCamada.interactiveChildren = false
  const concealed = new Graphics()
  const farLights = new Graphics()
  const roofs = new Container()
  roofs.label = 'roofs'
  roofs.eventMode = 'none'
  // Máscara do telhado: mora no mundo (acompanha a câmera, como `gridMask`).
  const roofCut = new Graphics()
  const peekedRoofs = new Container()
  peekedRoofs.eventMode = 'none'
  const peekMask = new Graphics()
  // O VISUAL NOVO (goal de 22/12/2026, `visualNovoNaCena.ts`): sombras, claro da janela, bordas, áreas, telhado de dentro e vídeos.
  const visualNovo = montarVisualNovoNaCena(el, { conhecido: knownMask, visao: visionMask }, { app, desenho, terreno: terrenoContainer, terrenoDeBaixo: terreno.fundo, leve: modoLeve, buscar: (id) => tokenViews.get(id) ?? null, temImagem: () => temImagemDoMestre(faixaDoFundo), escala: () => sceneRef.current?.camera.scale ?? 1 })
  const portasNoTelhado = new Graphics()
  portasNoTelhado.label = 'portasNoTelhado'
  portasNoTelhado.eventMode = 'none'
  const portasDosVeiculos = new Container()
  portasDosVeiculos.label = 'portasDosVeiculos'
  portasDosVeiculos.eventMode = 'none'
  const selosDasPortas = new Graphics()
  selosDasPortas.label = 'selosDasPortas'
  selosDasPortas.eventMode = 'none'
  // MODO BATALHA (B5): a grade de batalha acima da névoa e dos telhados, abaixo de pílulas, marcas, pinos e fichas.
  const gradeDaBatalha = criarGradeDaBatalha()
  // CAMPO DE BATALHA: as casas ao alcance e os fios moram no chão da grade (por baixo das fichas).
  const alcanceDaBatalha = criarAlcanceDaBatalha()
  const fiosDaBatalha = criarFiosDaBatalha()
  // Fase E do alcance: o golpe na mira, entre o alcance de andar e os fios; o relógio CRU (o brilho troca o alfa a 30 por segundo).
  // O que o chão mostra fica no elemento (miras:casas:anima), como no mestre (PixiCanvas): a jornada lê sem tocar na store.
  const alcanceDoGolpe = criarAlcanceDoGolpe({ ticker: app.ticker, reducedMotion: prefersReducedMotion }, (estado) => {
    el.dataset.alcanceDoGolpe = `${estado.miras}:${estado.casas}:${estado.animando ? 'anima' : 'parado'}`
  })
  gradeDaBatalha.camada.addChild(alcanceDaBatalha.camada, alcanceDoGolpe.camada, fiosDaBatalha.grafico)
  // L7 (MUR): a Muralha da batalha sob a névoa, logo acima das paredes (a névoa decide o que dela aparece).
  const muralhasDaBatalha = new Container()
  muralhasDaBatalha.label = 'muralhasDaBatalha'
  muralhasDaBatalha.eventMode = 'none'
  muralhasDaBatalha.interactiveChildren = false
  const pins = new Container()
  // O selo do objeto que abre mora no container de hoje dos pinos, acima da névoa como eles (o pintor dos
  // pinos só limpa o próprio desenho); a visão de agora decide quais aparecem (`redrawSelosDosObjetos`).
  const pintorDosSelos = criarSelosDosObjetos()
  pins.addChild(pintorDosSelos.camada)
  // DOCUMENTOS: o papel no chão, por baixo dos selos e dos pinos (como no editor do mestre); só o que o recorte mandou.
  const papeis = new Graphics()
  papeis.eventMode = 'none'
  pins.addChildAt(papeis, 0)
  const marks = new Graphics()
  const lastSeen = new Container()
  lastSeen.label = LAST_SEEN_LAYER_LABEL
  lastSeen.eventMode = 'none'
  // CEGUEIRA: a onda é do chão de quem é sentido — por baixo do contorno lembrado e das fichas, acima da névoa.
  const camadaDasOndas = criarCamadaDasOndas({ ticker: app.ticker, reducedMotion: prefersReducedMotion })
  lastSeen.addChild(camadaDasOndas.container)
  // A VIDA (R0.3): a gente de fundo na faixa dela, fora do último avistamento (`genteNaCena.ts`).
  const genteDaVida = criarFaixaDaGente()
  // RASTROS: as marcas no chão, logo abaixo da gente (`rastrosNaCena.ts`).
  const rastrosDoMapa = criarFaixaDosRastros()
  // OLHAR PARA BAIXO: as aberturas logo abaixo dos nomes das salas (`aberturasNaCena.ts`).
  const aberturasDaVista = criarFaixaDasAberturas()
  const tokens = new Container()
  prepareTokenLayer(tokens)
  // A ORDEM DO MUNDO sai de FAIXAS_JOGADOR (`lib/camadas/ordem.ts`), a MESMA
  // lista que `ordem.test.ts` confere: aqui só se diz que container é cada
  // faixa, de baixo para cima. Tudo da planta fica sob a névoa, e só o que
  // já chega filtrado pela visão (telhados, pinos, fichas) fica acima. Com
  // a lista padrão o mundo é exatamente o de antes (golden
  // `task-camadas-golden.spec.ts`); mover camada só troca containers de
  // lugar DENTRO da zona (`pilhaDoJogador.ts`).
  // Grade acima do chão e das salas, abaixo de paredes e portas.
  const containerDaFaixa = new Map<string, Container>(Object.entries({
    ...visualNovo.faixas,
    ...faixasDaPinturaDeCima,
    ...faixasDaQueda,
    copasDoMapa,
    mapBackground: faixaDoFundo,
    areiaDoFundo: areiaDoFundo.agua.camada,
    raster,
    floor: floorContainer,
    mapLines,
    regions,
    // PERIGO QUE SE ALASTRA: sobre o chão da sala, sob a névoa (a sala tomada só chega à vista).
    perigos,
    gridMask,
    grid,
    // Mesma ordem do editor (pedido de 08/10/2026): fundo da sala (`regions`,
    // lá embaixo) < desenhos do botão Desenho < borda da sala < Caminho <
    // paredes. O Texto (`textLabels`) segue lá em cima.
    drawings,
    // RELEVO acima do chão e da pintura do botão Desenho, abaixo da borda da
    // sala e de tudo o que se lê (paredes, nomes, pinos, fichas) — como no editor.
    // TEXTURAS acima do chão e da pintura do botão Desenho, abaixo do relevo
    // (a luz cai por cima delas) — como no editor.
    texturasMask,
    texturasContainer,
    terrenoMask,
    terrenoContainer,
    chaoMolhadoMask,
    chaoMolhadoContainer: ambiente.chao,
    aguaParadaMask,
    aguaParadaContainer,
    aguaVivaMask,
    aguaContainer,
    pocasMask,
    pocasContainer,
    plataformasMask,
    plataformasContainer,
    gasPintadoMask,
    gasPintadoContainer,
    relevoMask,
    relevoContainer,
    barrancoMask,
    barrancoContainer,
    regionStrokes,
    paths,
    // CARIMBOS acima da borda das regiões e dos caminhos, abaixo de móveis,
    // paredes, nomes e fichas — como no editor.
    carimbosMask,
    carimbosContainer,
    // Móveis sobre o chão e ABAIXO de escada, parede e porta — ao contrário
    // do editor, que põe a imagem do objeto por cima. Lá a imagem tem fundo
    // transparente; aqui a silhueta é o retângulo inteiro e, por cima, apagaria
    // o traço do cômodo onde o móvel encosta (cama, armário, estante).
    // As máscaras do retângulo do mapa (o objeto que passa da borda), logo abaixo: nunca desenham nada.
    mascarasDosMoveis: recorteDosMoveis.camada,
    props,
    // A chama das fogueiras logo acima da silhueta delas, ainda sob parede e névoa.
    chamasCamada,
    propImages,
    // A ÁGUA POR CIMA DAS PONTES (08/12/2026, `pixi/aguaDoMapa.ts`): na Alta a laje e os degraus somem debaixo d'água.
    aguaSobreAsPontes: agua.camadaSobreAsPontes,
    stairs,
    walls,
    doorHints,
    doors,
    // OBJETO PRESO NA PAREDE (decisão 20, N4): por cima da parede com textura
    // (12 a 32 px, opaca), que antes cobria a tocha, e ainda SOB a névoa.
    objetosNaParede,
    // L7 (MUR): a Muralha da batalha, parede de pedra enquanto a técnica dura: sob a névoa como as paredes do mapa.
    muralhasDaBatalha,
    // NUVENS sobre a planta e SOB a névoa e os nomes: só passam pelo que o
    // jogador conhece, e o nome do lugar segue legível por cima delas.
    nuvens: nuvens.camada,
    aberturasDaVista,
    roomNames,
    textLabels,
    propLabels,
    // Luz acima da planta e ABAIXO da névoa: o que o jogador não vê segue
    // escuro mesmo com uma tocha acesa do outro lado.
    lights,
    // Perigo acima da planta e da luz, ABAIXO da névoa, e ainda recortado
    // pela visão (`redrawHazards`): o jogador só vê o fogo onde enxerga.
    hazardsMask,
    hazards: hazards.camada,
    // Gatilho revelado: marca da planta, também ABAIXO da névoa.
    triggers,
    // PENUMBRA (sombras): o escuro macio e a tinta fria do lembrado, só escurecendo, sob o nunca visto e a zona oculta.
    penumbra: penumbraCamada,
    fogUnknown: nuncaVisto,
    knownMask,
    fogDim,
    visionMask,
    concealed,
    // CONSTRUÇÕES acima da névoa, como o telhado (decisão do mestre de 12/11/2026).
    construcoes: construcoesAcima,
    // Luz vista de longe ACIMA da névoa: é o ponto aceso no escuro. O
    // recorte do mestre só manda o ponto (raio 0), nunca o que ele ilumina.
    farLights,
    rastrosDoMapa,
    genteDaVida,
    // Telhado acima da névoa e abaixo dos tokens: o token do jogador está
    // do lado de fora (senão o teto teria aberto) e nunca fica sob o prédio.
    roofCut,
    roofs,
    // O telhado espiado pela porta, no mesmo andar do telhado, com o buraco da visão.
    peekedRoofs,
    peekMask,
    // PORTA POR CIMA DO TELHADO: a porta de fora que o jogador vê ou já viu,
    // acima do telhado (senão ele não acha por onde entrar) e abaixo de nomes, pinos e fichas.
    portasNoTelhado,
    // FOGO por cima do telhado (a casa queimando vista de fora): só o que o recorte mandou (`fogFilter.ts`).
    fogos: fogos.camada,
    gradeDaBatalha: gradeDaBatalha.camada,
    // NOMES DOS LUGARES acima da névoa (só o lugar já conhecido tem pílula,
    // `lugaresConhecidos`) e abaixo de bilhete, pino e ficha, que seguem legíveis por cima.
    nomesDosLugares: nomesDosLugares.camada,
    // Bilhete e giz acima da névoa, como o pino: só chega o que o jogador
    // já viu (lib/fogFilter.ts), e no escuro lembrado ele continua legível.
    marks,
    pins,
    // Lembrança abaixo das fichas: a ficha que volta cobre o próprio contorno.
    lastSeen,
    tokens,
    portasDosVeiculos,
    // FECHADURAS G3b: o selo da porta trancada por cima das fichas e da névoa (o clique passa por ele).
    selosDasPortas,
    // JUDGE (F3, Q7): por cima das fichas e da névoa, sempre visível; o clique passa por ele (`eventMode = 'none'`).
    judge: judgeDoMapa.camada,
  }))
  const baseDaFaixa = (faixa: string): Container => {
    const container = containerDaFaixa.get(faixa)
    if (container === undefined) throw new Error(`PlayerView: a faixa ${faixa} de FAIXAS_JOGADOR não tem container`)
    return container
  }
  if (containerDaFaixa.size !== FAIXAS_JOGADOR.length) {
    throw new Error(`PlayerView: ${containerDaFaixa.size} containers para ${FAIXAS_JOGADOR.length} faixas (faixa nova entra em FAIXAS_JOGADOR)`)
  }
  world.addChild(...FAIXAS_JOGADOR.map((f) => baseDaFaixa(f.id)))
  // QUADRO PELA METADE (0.6.32, `pixi/consertoDoQuadro.ts`): a camada cujo desenho lança sai do
  // quadro (as outras seguem desenhadas) até a próxima mudança (`quadro.liberar`, no `redraw`).
  const faixaDoNo = new Map<Container, string>([...containerDaFaixa].map(([faixa, no]) => [no, faixa]))
  const quarentena = criarQuarentena()
  let bissecoesAteAMudanca = 0
  // O Pixi só zera a pilha do stencil ao fechar cada máscara: o quadro que parou dentro de uma deixaria a
  // referência errada para sempre (as camadas com máscara do conhecido sumiriam). Fora de quadro ela é sempre 0.
  const zerarMascaras = (): void => {
    const pipe = (app.renderer.renderPipes as { stencilMask?: { _maskStackHash?: Record<number, number> | null } } | undefined)?.stencilMask
    if (pipe?._maskStackHash) pipe._maskStackHash = {}
  }
  const camadasDoQuadro = (): CamadaDoQuadro[] =>
    [...world.children, ...app.stage.children.filter((c) => c !== world)].map((no) => ({ nome: faixaDoNo.get(no) ?? (no.label || 'sem nome'), no }))
  definirConsertarQuadro((erro) => {
    zerarMascaras()
    const camadas = camadasDoQuadro()
    const mortas = esconderTexturasMortas(camadas)
    if (mortas.length > 0) {
      quarentena.guardar(mortas.map((m) => m.no))
      for (const m of mortas) avisarCamadaQueFalhou(`${m.camada}|textura morta`, `[jogador] a camada "${m.camada}" desenhava uma textura já destruída: saiu do quadro até a próxima mudança`, m.no, erro)
      desenho.pedir()
      return
    }
    if (bissecoesAteAMudanca > 0) return
    bissecoesAteAMudanca += 1
    const culpadas = acharCamadasQueFalham(camadas, () => {
      try {
        app.render()
        return true
      } catch {
        zerarMascaras()
        return false
      }
    })
    quarentena.guardar(culpadas.map((c) => c.no))
    if (culpadas.length === 0) avisarCamadaQueFalhou(`quadro|${mensagemDoErro(erro)}`, '[jogador] o quadro falhou no meio e nenhuma camada sozinha explica', erro)
    for (const c of culpadas) avisarCamadaQueFalhou(`${c.nome}|${mensagemDoErro(erro)}`, `[jogador] a camada "${c.nome}" falhou no desenho: saiu do quadro até a próxima mudança`, erro)
    desenho.pedir()
  })
  const quadro = {
    liberar(): void {
      bissecoesAteAMudanca = 0
      if (quarentena.liberar() > 0) desenho.pedir()
    },
  }
  // Quem guarda um renderer por nó criado (chamas, imagem e rótulo dos móveis) solta o dele aqui.
  const aoDescartarNo: ((no: Container) => void)[] = []
  const pilha = criarPilhaDoJogador<Container>({
    pai: world,
    base: baseDaFaixa,
    criar: (plano) => {
      const no = baseDaFaixa(plano.faixa) instanceof Graphics ? new Graphics() : new Container()
      no.label = plano.chave
      // As fichas recebem o toque pelo Pixi (`startTokenDrag`): o nó delas herda o modo do de hoje.
      no.eventMode = plano.faixa === 'tokens' ? baseDaFaixa(plano.faixa).eventMode : 'none'
      return no
    },
    descartar: (no, plano) => {
      for (const soltar of aoDescartarNo) soltar(no)
      // Fichas: as vistas são por id (nunca destruídas na sessão) e só mudam de nó; o nó que sai devolve as dele ao de hoje.
      if (plano.faixa === 'tokens' && no.children.length > 0) baseDaFaixa(plano.faixa).addChild(...no.children)
      no.destroy({ children: true })
    },
    // As NUVENS animam o próprio `alpha` ao aparecer: a opacidade de Terreno
    // vai para o renderer delas, que anima por cima (`drawNuvens.ts`).
    lerAlfa: (no) => lerOpacidadeDasNuvens(no) ?? no.alpha,
    definirAlfa: (no, alfa) => {
      if (!definirOpacidadeDasNuvens(no, alfa)) no.alpha = alfa
    },
  })
  const chamasPorNo = criarPorNo<Container, ChamasDasFogueiras>(
    chamasCamada,
    createChamasDasFogueiras({
      movimento: { ticker: desenho.relogio, reducedMotion: prefersReducedMotion },
      aoMudar: (estado) => {
        el.dataset.chamas = String(estado.chamas)
        el.dataset.chamasAnimando = String(estado.animando)
        el.dataset.mexem = String(estado.mexem)
      },
    }),
    // A chama de um nó criado (camada com opacidade própria) anda no mesmo relógio; o painel de teste lê só a de hoje.
    () => createChamasDasFogueiras({ movimento: { ticker: desenho.relogio, reducedMotion: prefersReducedMotion } }),
    (chamas) => chamas.destruir(),
  )
  const looksPorNo = criarPorNo<Container, PropLooksRenderer>(
    propImages,
    createPropLooksRenderer(undefined, estrelas, visualNovo.partes.videos),
    () => createPropLooksRenderer(undefined, estrelas, visualNovo.partes.videos),
    (looks) => looks.destruir(),
  )
  aoDescartarNo.push((no) => chamasPorNo.soltar(no), (no) => looksPorNo.soltar(no), (no) => caminhos.soltar(no), (no) => recorteDosMoveis.soltar(no))
  // CAMADAS (fatia 4b): luzes, pinos e portas de camada escolhida desenham no nó dela, com renderer próprio.
  const movimentoDasPortas = { ticker: desenho.relogio, reducedMotion: prefersReducedMotion }
  const luzesPorNo = criarPorNo<Container, ReturnType<typeof createLightsRenderer>>(lights, createLightsRenderer(), createLightsRenderer, (r) => r.destroy())
  const pinosPorNo = criarPorNo<Container, ReturnType<typeof createPinsRenderer>>(pins, createPinsRenderer(), () => createPinsRenderer(), () => {})
  // Só a porta de verdade toca o som; a cópia por cima do telhado anima junto e ficaria em dobro.
  const portasPorNo = criarPorNo<Container, AnimadorDePortas>(
    doors,
    createAnimadorDePortas({ ...movimentoDasPortas, som: tocarSomDePorta }, { comParedeDesenhada: true }),
    () => createAnimadorDePortas({ ...movimentoDasPortas, som: tocarSomDePorta }, { comParedeDesenhada: true }),
    (a) => a.cancelar(),
  )
  const portasNoTelhadoPorNo = criarPorNo<Container, AnimadorDePortas>(portasNoTelhado, createAnimadorDePortas(movimentoDasPortas), () => createAnimadorDePortas(movimentoDasPortas), (a) => a.cancelar())
  aoDescartarNo.push(
    (no) => luzesPorNo.soltar(no),
    (no) => pinosPorNo.soltar(no),
    (no) => portasPorNo.soltar(no),
    (no) => portasNoTelhadoPorNo.soltar(no),
  )
  const paredesPorNo = criarPorNo<Container, PintorDeParedes>(walls, criarPintorDeParedes(), criarPintorDeParedes, (pintor) => pintor.destroy())
  aoDescartarNo.push((no) => paredesPorNo.soltar(no))
  const signalsLayer = new Container()
  signalsLayer.eventMode = 'none'
  // Bandeirinhas "vamos para cá" dentro da camada dos sinais, nascida antes das ondas: ficam por baixo delas.
  const destinationsLayer = new Container()
  signalsLayer.addChild(destinationsLayer)
  // Laser do mestre acima dos sinais: é a mão de quem conduz a mesa.
  const laserLayer = new Container()
  laserLayer.eventMode = 'none'
  // Régua do jogador acima do mapa (e da névoa: medir até onde ainda não se vê é legítimo) e abaixo dos sinais.
  const measureLayer = new Graphics()
  measureLayer.eventMode = 'none'
  // MODO BATALHA (B6): os números dos blocos da régua, logo acima dela.
  const numerosLayer = new Container()
  numerosLayer.eventMode = 'none'
  // Pulso da própria ficha logo acima do mapa: some sob a régua e os sinais, que são ação em curso.
  const pulseLayer = new Graphics()
  pulseLayer.eventMode = 'none'
  // Trecho que mudou desde a última visita: logo acima do mapa, abaixo do pulso da própria ficha.
  const revisitLayer = new Graphics()
  revisitLayer.eventMode = 'none'
  // Arrasto da própria ficha: mesma altura da régua. O contorno do alcance
  // é só geometria da regra (quadrados a partir da ficha), não revela nada da névoa.
  const tokenDragLayer = new Graphics()
  tokenDragLayer.eventMode = 'none'
  // Anotações pessoais logo acima do mapa (e da névoa: a nota é de quem a pôs) e abaixo de régua e sinais.
  const personalNotesLayer = new Container()
  personalNotesLayer.eventMode = 'none'
  // Caminho de um colega sob a própria régua: medir por cima dele não esconde a medida.
  const routeLayer = new Graphics()
  routeLayer.eventMode = 'none'
  // MODO BATALHA (B6): o caminho andado é rastro do que já foi: fica sob o caminho mostrado e a régua.
  const caminhosLayer = new Graphics()
  caminhosLayer.eventMode = 'none'
  const numerosDoCaminhoLayer = new Container()
  numerosDoCaminhoLayer.eventMode = 'none'
  app.stage.addChild(
    world,
    revisitLayer,
    personalNotesLayer,
    pulseLayer,
    caminhosLayer,
    numerosDoCaminhoLayer,
    routeLayer,
    measureLayer,
    numerosLayer,
    tokenDragLayer,
    signalsLayer,
    laserLayer,
  )
  // PARTÍCULAS DA CENA: logo acima do mundo e abaixo das camadas de tela (régua, sinais, notas).
  app.stage.addChildAt(particulas.camada, app.stage.getChildIndex(world) + 1)
  // MAPA DE LUZ (Luz L4b): por cima de tudo do mundo (as fichas escurecem à
  // noite, D2), com o contorno da própria ficha logo acima. Régua, sinais e
  // notas moram fora do mundo e não escurecem. Só entra no mundo com tinta
  // (`tickMapaDeLuz`): de dia o mundo tem os mesmos filhos de antes da Luz.
  // PENUMBRA POR DENTRO (sombras da caça de 12/11/2026): fora do modo leve e
  // só se os shaders compilam (WebGL2); senão, a névoa de antes. Criada aqui,
  // na montagem: o primeiro desenho dos campos sai no primeiro `redraw`.
  const comPenumbra = !modoLeve && penumbraCompila(app.renderer)
  const penumbra = comPenumbra
    ? criarMapaDePenumbra({
        renderizador: app.renderer,
        camada: penumbraCamada,
        visao: visionMask.context,
        conhecido: knownMask.context,
        escuroNaFoto: escuroDeDentro.naFoto,
        vista: () => ({ x: world.position.x, y: world.position.y, escala: world.scale.x, largura: app.screen.width, altura: app.screen.height, resolucao: app.renderer.resolution }),
        menosMovimento: prefersReducedMotion,
      })
    : null
  const nomesNoGas = porGasNaPenumbra(penumbraCamada, hazards, penumbra)
  // A luz macia (peça E) usa o borrão da penumbra; sem ela, a beira seca de antes.
  const mapaDeLuz = criarMapaDeLuz(app.renderer, { borrao: comPenumbra ? criarBorrao(app.renderer) : null })
  app.stage.eventMode = 'static'
  app.stage.hitArea = app.screen
  // ESTÁTUAS NO MAPA: no relógio só durante o deslize; ao chegar, a estátua volta ao desenho de todos.
  const estatuasDeslizando = criarEstatuasDeslizando({
    ticker: app.ticker,
    criarLooks: () => createPropLooksRenderer(undefined, estrelas, visualNovo.partes.videos),
    aoChegar: () => redrawPropsLayer(scene),
  })
  const passagensAndando = criarPassagensAndando({ ticker: app.ticker, aoParar: () => { redrawPropsLayer(scene); redrawBarras(scene) } })
  // O gráfico do movimento (e2e): onde cada estátua que desliza está desenhada agora, em px de mundo.
  if (!ehVistaDeBaixo) registrarNaSonda('estatuasDeslizandoJogador', () => estatuasDeslizando.desenhadas())

  const scene: Scene = {
    app,
    desenho,
    quadro,
    world,
    ...visualNovo.partes,
    faixaDoFundo,
    mapBackground,
    grid,
    gridMask,
    lastGridKey: null,
    gridMaskWalls: emptyContentKey(),
    gridMaskRegions: emptyContentKey(),
    gridMaskFrame: null,
    raster,
    floor,
    mapLines,
    lastFloorKey: null,
    floorRenderer: createFloorRenderer(),
    pisoDoChao,
    pisoDaCena,
    regionLayers: { fills: regions, strokes: regionStrokes },
    regionsRenderer: createRegionsRenderer({ piso: () => pisoDaCena.contexto }),
    perigos,
    perigosKey: emptyContentKey(),
    drawings,
    paths,
    caminhos,
    stairs,
    drawingsKey: emptyContentKey(),
    lastStairsKey: null,
    props,
    lastPropsKey: null,
    propsCount: 0,
    chamas: chamasPorNo.de(chamasCamada),
    chamasPorNo,
    chamasCamada,
    propImages,
    propLabels,
    propLooksRenderer: looksPorNo.de(propImages),
    looksPorNo,
    estatuasDeslizando,
    passagensAndando,
    naParede: {
      silhuetas: silhuetasNaParede,
      chamasNo: chamasNaParede,
      chamas: createChamasDasFogueiras({ movimento: { ticker: desenho.relogio, reducedMotion: prefersReducedMotion } }),
      imagens: imagensNaParede,
      rotulos: rotulosNaParede,
      looks: createPropLooksRenderer(undefined, estrelas, visualNovo.partes.videos),
      presos: null,
    },
    recorteDosMoveis,
    construcoes: {
      silhuetas: silhuetasDasConstrucoes,
      imagens: imagensDasConstrucoes,
      rotulos: rotulosDasConstrucoes,
      looks: createPropLooksRenderer(undefined, estrelas, visualNovo.partes.videos),
      atras: { silhuetas: silhuetasAtras, imagens: imagensAtras, rotulos: rotulosAtras, looks: createPropLooksRenderer(undefined, estrelas, visualNovo.partes.videos) },
    },
    pilha,
    paresDoMapa: criarParesDoJogador(),
    entradaDaPilha: null,
    propLooksCount: { images: 0, labels: 0 },
    walls,
    doors,
    animadorDePortas: portasPorNo.de(doors),
    portasPorNo,
    paredesPorNo,
    visaoDasPortas: [],
    doorHints,
    lastDoorHintsKey: null,
    doorHintsCount: 0,
    lastWallsKey: null,
    wallsCount: 0,
    culler: createPlayerCuller(),
    wallsDrawn: 0,
    floorDrawn: 0,
    roomNames,
    roomNamesRenderer: createRoomNamesRenderer(),
    textLabels,
    textLabelsRenderer: createTextLabelsRenderer(),
    lights,
    lightsRenderer: luzesPorNo.de(lights),
    luzesPorNo,
    relevo,
    barranco,
    abismo,
    cachoeira,
    barrancoContainer,
    texturas,
    terreno,
    pinturaDeCima,
    agua,
    areiaDoFundo,
    gradeDaBatalha,
    muralhasDaBatalha,
    ultimasMuralhas: null,
    judge: judgeDoMapa,
    anelDaVez: novoAnelDaVez(),
    campo: criarCampoNoJogador(),
    fios: fiosDaBatalha,
    alcance: alcanceDaBatalha,
    alcanceDoGolpe,
    calcularAlcance: criarCalculoDoAlcance(),
    chaoDaBatalha: null,
    vezDoAnel: null,
    vezAnterior: undefined,
    raioDoAnel: -1,
    pulsoDaVez: null,
    proximaBatida: 0,
    carimbos,
    pocas,
    plataformas,
    gasPintado,
    nomesDosLugares,
    fogos,
    estrelas,
    nuvens,
    neblina,
    ambiente,
    particulas,
    lugaresKey: emptyContentKey(),
    lugares: [],
    revisaoDasLuzes: criarRevisao(),
    lightsRev: 0,
    lightsSemHalo: false,
    mapaDeLuz,
    revisaoDoMapaDeLuz: criarRevisao(),
    revisaoDosObstaculos: criarRevisao(),
    obstaculosDasLuzes: null,
    fogUnknown,
    escuroDeDentro,
    knownMask,
    fogDim,
    visionMask,
    lastExplored: undefined,
    lastExploradoDeBaixo: undefined,
    lastVision: null,
    lastFogCorpos: null,
    corposDaNevoa: null,
    penumbra,
    revisaoDaNevoa: 0,
    paredesDaPenumbra: null,
    olharesDaPenumbra: null,
    ondas: camadaDasOndas,
    exploredCells: 0,
    pins,
    portasDosVeiculos,
    pinsRenderer: pinosPorNo.de(pins),
    pinosPorNo,
    pinosNovos: criarCamadaDePinos({ ...movimentoDasPortas, escala: () => world.scale.x, aoMudar: (e) => { app.canvas.dataset.pinosNovos = `${e.pinos} ${e.montes} ${e.leque} ${e.pintando}` } }),
    pinsKey: emptyContentKey(),
    selosDosObjetos: pintorDosSelos,
    selosDosObjetosCount: 0,
    hazards,
    nomesNoGas,
    gasDaPenumbra: null,
    hazardsMask,
    lastHazards: null,
    lastHazardsVision: null,
    lastHazardsModo: '',
    hazardsCount: 0,
    triggers,
    lastTriggers: null,
    triggersCount: 0,
    marks,
    marksKey: emptyContentKey(),
    papeis,
    papeisKey: emptyContentKey(),
    pinsSizeScale: 1,
    pinsSizeFloor: 0,
    concealed,
    lastConcealed: null,
    concealedCount: 0,
    farLights,
    lastFarLightsKey: null,
    roofs,
    peekedRoofs,
    telhados: createTelhadosRenderer({
      movimento: { ticker: desenho.relogio, reducedMotion: prefersReducedMotion, escalaDaTela: () => sceneRef.current?.camera.scale ?? 1 },
    }),
    peekMask,
    lastRoofsKey: null,
    roofsCount: 0,
    roofCut,
    lastRoofCut: null,
    peekedRoofsCount: 0,
    portasNoTelhado,
    animadorDasPortasNoTelhado: portasNoTelhadoPorNo.de(portasNoTelhado),
    portasNoTelhadoPorNo,
    lastPortasNoTelhadoKey: null,
    tetosDasPortas: new Map(),
    portasNoTelhadoNoFade: false,
    selosDasPortas,
    lastSelosDasPortasKey: null,
    lastSeen,
    lastSeenMemory: EMPTY_LAST_SEEN,
    obstaculosDosNomes: [],
    ghostViews: new Map(),
    lastSeenCount: 0,
    tokens,
    tokenViews,
    embaixoDoCasco: criarEmbaixoDoCasco(),
    tokenGlides: createTokenGlides(),
    tokenTurns: createTokenTurns(),
    marcadores: new Set(),
    // A aura bate no relógio cru e só pinta a ficha à vista: fora da tela não muda nada (desenho sob pedido).
    auras: criarAurasNoMapa(() => scene.camera.scale, { quadros: app.ticker, reducedMotion: prefersReducedMotion, tela: () => app.screen }),
    camera: { x: 0, y: 0, scale: 1 },
    espelho:
      latestRef.current.espelhoDaCamera === undefined
        ? null
        : { modo: latestRef.current.vistaDeBaixo === undefined ? 'publica' : 'segue', espelho: latestRef.current.espelhoDaCamera },
    zoomScale: 1,
    onZoom: () => {},
    fittedMapId: null,
    screenSize: { width: app.screen.width, height: app.screen.height },
    arrivalKey: null,
    drag: null,
    touch: NO_TOUCH,
    zoomAnimation: null,
    cameraGlide: null,
    signalsLayer,
    signalsRenderer: createSignalsRenderer(),
    destinationsLayer,
    destinationsRenderer: createDestinationsRenderer(),
    measureLayer,
    measure: withMeasureArmed(MEASURE_OFF, latestRef.current.measureArmed),
    lastMeasureKey: null,
    // '' não é chave de medida nenhuma: o primeiro quadro avisa "sem medida",
    // e a tela de cima esquece a de uma cena (ou montagem) anterior.
    lastSettledKey: '',
    numerosDaMedida: criarNumerosDasCasas(numerosLayer),
    lastMedidaKey: '',
    caminhosLayer,
    numerosDoCaminho: criarNumerosDasCasas(numerosDoCaminhoLayer),
    lastCaminhos: null,
    routeLayer,
    lastRouteKey: null,
    ownLaser: NO_OWN_LASER,
    tokenDragLayer,
    lastTokenDragKey: null,
    // Texto rasterizado a 1x e esticado pelo zoom sai mole: resolução em degraus.
    textResolution: createDebouncedTask(() => {
      if (destruido()) return
      el.dataset.textResolution = String(syncWorldTextResolution(world, scene.camera.scale, app.renderer.resolution))
    }),
    pulseLayer,
    pulse: null,
    revisitLayer,
    revisit: null,
  }

  return {
    world, camadaDasOndas, genteDaVida, rastrosDoMapa, aberturasDaVista, signalsLayer, laserLayer, pulseLayer, revisitLayer, personalNotesLayer, scene,
  }
}
