import { criarCalculoDoAlcance } from '../../lib/batalha/alcanceNoCampo'
import { FAIXAS_EDITOR } from '../../lib/camadas/ordem'
import { desenhadoLigado } from '../../lib/estiloDoMapa'
import type { MapStoreState } from '../../stores/mapa/estado'
import { useMapStore } from '../../stores/mapStore'
import { porObjetoTracado } from '../../stores/mobiliaNoPonto'
import { useTelhadosNoEditor } from '../../stores/telhadosNoEditor'
import { useToastStore } from '../../stores/toastStore'
import { criarGestoDoAbismo } from '../abismoNoEditor'
import { criarAguaDoMapa } from '../aguaDoMapa'
import { criarAreiaDoFundoNoMapa } from '../areiaDoFundoNoMapa'
import type { MarDoTraco } from '../areiaNoEditor'
import { criarGestoDaAgua } from '../aguaNoEditor'
import { criarGestoDosTrilhos } from '../trilhosNoEditor'
import { criarTrilhosNoMapa } from '../ferrovia/trilhosNoMapa'
import { criarGestoDoBairro } from '../bairroNoEditor'
import { criarCavernaNoMapa } from '../caverna/cavernaNoMapa'
import { criarGestoDaCaverna } from '../cavernaNoEditor'
import { criarRelevoNoMapa } from '../relevo/relevoNoMapa'
import { criarErupcaoNoMapa } from '../erupcao/erupcaoNoMapa'
import { criarGestoDoRelevo } from '../relevoNoEditor'
import { criarGestoDasManchas } from '../manchas/gestoDasManchas'
import { criarGestoDasSoltas } from '../soltas/gestoDasSoltas'
import { criarNaturais } from '../soltas/naturais'
import { criarCidadeNoMapa } from '../cidade/cidadeNoMapa'
import { tocarSomDePorta } from '../../portas/somDePorta'
import { criarAlcanceDaBatalha } from '../alcanceDaBatalha'
import { criarAlcanceDoGolpe } from '../alcanceDoGolpe'
import { criarGestoDoBarranco } from '../barrancoNoEditor'
import { criarCachoeiras } from '../cachoeiraDoMapa'
import { criarCaminhosDesenhados } from '../caminhoDesenhado'
import { SECRET_ITEM_ALPHA } from '../constants'
import type { criarDesenhoSobPedido } from '../desenhoSobPedido'
import { criarDesenhoDoAbismo } from '../drawAbismo'
import { criarAurasDaBatalha } from '../drawAuras'
import { criarDesenhoDoBarranco } from '../drawBarranco'
import { criarBordasNoEditor } from '../bordas/bordasNoEditor'
import { createCarimbosComCopas } from '../copas/carimbosComCopas'
import { criarSombrasNoEditor } from '../sombra/noEditor'
import { createGuideLabelPool } from '../drawGuideLabels'
import { createNomesDosLugaresRenderer } from '../drawNomesDosLugares'
import { createNuvensRenderer } from '../drawNuvens'
import { criarPerigosDasSalas } from '../gasDoPerigo'
import { createRelevoRenderer } from '../drawRelevo'
import { createMarqueeHintRenderer } from '../drawSelectionMarquee'
import { createTexturasRenderer, vistaDaCamera } from '../drawTexturas'
import { criarEscolhaNoCanvas } from '../escolhaDoEditor'
import { criarFiosDaBatalha } from '../fiosDaBatalha'
import { createFogosDoMapa } from '../fogosDoMapa'
import { criarGradeDaBatalha } from '../gradeDaBatalha'
import { createJudgeDoMapa } from '../judgeDoMapa'
import { criarGestoDoMuroDeFogo } from '../muroDeFogoNoEditor'
import { criarGestoDaNeblina } from '../neblinaNoEditor'
import { criarPocasNoEditor } from '../pocaNoEditor'
import { criarFrestasNoEditor } from '../frestasNoEditor'
import { criarPlataformasNoEditor } from '../plataformasNoEditor'
import { criarGasNoEditor } from '../gasNoEditor'
import { alfaProprioDaFaixaNoEditor, criarPilha } from '../pilhaDeCamadas'
import { criarPintorDoAndar } from '../andarDeBaixo/pinturaDoAndar'
import { criarPisoDeBaixoNoEditor } from '../pisoDeBaixoNoEditor'
import { type ContextoDoPiso, criarCamadaDePiso } from '../pisoDesenhado'
import { ENDIREITAR_FANTASMA_LABEL } from '../straightenGhost'
import { criarPinturaDeCima } from '../pinturaDeCima'
import { criarTerrenoDoChao } from '../terrenoDoChao'
import type { Camera } from '../world'
import { criarBarrasPorCima } from '../passagens/barrasPorCima'
import { criarArrastoDaEstacao } from '../ferrovia/arrastoDaEstacao'
import { criarArrastoDoTrem } from '../ferrovia/arrastoDoTrem'
import { criarTrensNoMapa } from '../ferrovia/trensNoMapa'
import { criarPrediosNoEditor } from '../predios/prediosNoEditor'
import { FAIXAS_DE_VISTA_UNICA, prefersReducedMotion } from './apoioDoCanvas'
import { TRAVEL_CLICK_SLOP_PX } from './ponteiro/folgas'
import type { criarRascunhosDoTracado } from './ponteiro/rascunhosDoTracado'
import { type Application, Container, Graphics, Sprite, Texture } from 'pixi.js'

/**
 * AS CAMADAS DO MAPA no editor (`PixiCanvas.tsx`, Fase 3 da arrumação): o
 * `world`, o fundo, a grade, o chão, o relevo, as texturas, o terreno, a água,
 * os fogos, as nuvens, as paredes, os desenhos, as fichas, os pinos, os
 * telhados, o rascunho e as guias; os gestos das ferramentas que pintam no
 * rascunho; e a pilha de camadas (`pilha`, `baseDaFaixa`), com a ordem do
 * `world`. Saiu do `useEffect` gigante sem mudar o comportamento:
 * `criarCamadasDoMapa` roda no mesmo lugar, cria tudo na mesma ordem e devolve
 * cada camada com o nome de antes.
 */

/** O que o grupo usa do `useEffect` do canvas. Campo sem `readonly` = o grupo escreve nele. */
export interface ContextoDasCamadasDoMapa {
  readonly app: Application
  readonly sceneState: () => MapStoreState
  /** A imagem que sai agora, ou `null` na tela de sempre. */
  readonly exportScene: { readonly paraJogadores: boolean } | null
  readonly el: HTMLDivElement
  readonly desenho: ReturnType<typeof criarDesenhoSobPedido>
  readonly camera: Camera
  readonly clearDrafts: ReturnType<typeof criarRascunhosDoTracado>['clearDrafts']
}

export function criarCamadasDoMapa(ctx: ContextoDasCamadasDoMapa) {
  const world = new Container()
  // B1 — sinais dos jogadores em espaço de tela, acima de todo o mundo.
  const signalsLayer = new Container()
  signalsLayer.eventMode = 'none'
  ctx.app.stage.addChild(world, signalsLayer)
  ctx.app.stage.eventMode = 'static'
  ctx.app.stage.hitArea = ctx.app.screen

  const backgroundSprite = new Sprite(Texture.EMPTY)
  const pisoDeBaixo = criarPisoDeBaixoNoEditor(criarTrensNoMapa({ el: ctx.el, relogio: ctx.desenho.relogio, calmo: prefersReducedMotion, buscar: () => null, embaixo: true }))
  // Onda 3, item 21 (Frente E) — moldura do mapa. Fica atrás da grade e
  // do conteúdo, na frente só do fundo (mesma ordem do CONTRATO).
  const mapBoundsGraphics = new Graphics()
  // Grade acima do chão e das salas, abaixo de paredes e portas. Uma só
  // geometria (branca) em dois Graphics com tint próprio: dentro do piso na
  // cor do usuário, fora dele bem apagada. Sem piso nenhum, a grade vai inteira.
  const gridGraphics = new Graphics()
  const gridOutsideGraphics = new Graphics(gridGraphics.context)
  const gridFloorMask = new Graphics()
  const gridOutsideMask = new Graphics(gridFloorMask.context)
  gridOutsideGraphics.visible = false
  const gridAlignOverlayGraphics = new Graphics()
  // A borda do mapa, por cima do chão que a cobria (`desenharLinhaDaBorda`, 28/12/2026).
  const linhaDaBorda = new Graphics()
  const floorGraphics = new Graphics()
  // DESENHADO (F1b): o piso que pega a cor do chão, logo acima do chão chapado
  // (que fica por baixo como o Atual enquanto as imagens não chegam), no mesmo
  // cache de pedaços das texturas (`pisoDesenhado.ts`).
  const pisoDoChao = criarCamadaDePiso()
  const floorContainer = new Container()
  floorContainer.addChild(floorGraphics, pisoDoChao.camada)
  /** O que segue a vista no Desenhado: o piso do Chão e, quando nasce, o das salas. */
  const pisosNaVista: { ajustarAVista: (vista: ReturnType<typeof vistaDaCamera>) => void }[] = [pisoDoChao]
  /** Mapa e cache para o piso; `null` = a cena não está no Desenhado. */
  const contextoDoPiso = (): ContextoDoPiso | null => {
    if (!desenhadoLigado()) return null
    const { map } = ctx.sceneState()
    return { cena: map.id, grid: map.grid, cache: texturas.cacheDoChao() }
  }
  // Traços e portas de minimapa (MapData.lines/markers) por cima do chão; moldura atrás de tudo do mapa.
  const mapLinesGraphics = new Graphics()
  const mapFrameContainer = new Container()
  // Render fiel (FloorStyle.renderMode === 'raster'): conteúdo do mapa rasterizado por software.
  const mapRasterSprite = new Sprite(Texture.EMPTY)
  // A sala em duas camadas (pedido de 08/10/2026): o fundo aqui embaixo e a
  // borda acima dos desenhos do botão Desenho (`RegionLayers`, drawRegions.ts).
  const regionsContainer = new Container()
  const regionStrokesContainer = new Container()
  const regionLayers = { fills: regionsContainer, strokes: regionStrokesContainer }
  // RELEVO (`drawRelevo.ts`): luz, sombra no mar e nas fronteiras numa textura
  // parada, acima do chão e dos desenhos que o pintam, abaixo da borda das
  // salas e de tudo o que precisa ser lido (paredes, nomes, pinos, fichas).
  // O contêiner é o que a troca de cena densa esconde até a camada ser pintada.
  const relevo = createRelevoRenderer({
    aoGerar: (medida) => {
      ctx.el.dataset.relevoMs = String(Math.round(medida.ms))
      // O plano à parte: com a terra igual ele vem do cache e quase não custa.
      ctx.el.dataset.relevoPlanoMs = String(Math.round(medida.planoMs))
      ctx.el.dataset.relevoTextura = `${medida.largura}x${medida.altura}`
    },
  })
  const relevoContainer = new Container()
  relevoContainer.eventMode = 'none'
  // A parede do penhasco do Desenhado (`penhascoDoContinente.ts`) logo por cima da textura.
  relevoContainer.addChild(relevo.camada, relevo.penhasco)
  // ABISMO (`drawAbismo.ts`): mora em Terreno, como o barranco; logo abaixo dele.
  const desenhoDoAbismo = criarDesenhoDoAbismo()
  relevoContainer.addChild(desenhoDoAbismo.camada)
  // BARRANCO (`drawBarranco.ts`): mora em Terreno, como o Penhasco — no contêiner do relevo, por cima dele.
  const desenhoDoBarranco = criarDesenhoDoBarranco()
  relevoContainer.addChild(desenhoDoBarranco.camada)
  // O CLARO DA JANELA (22/12/2026, item 13, `pixi/luz/clarosDasJanelas.ts`): o sol no chão, logo acima do relevo e sob a grade.
  const claroDasJanelasContainer = new Container()
  claroDasJanelasContainer.label = 'claroDasJanelas'
  claroDasJanelasContainer.eventMode = 'none'
  // TEXTURAS (`drawTexturas.ts`): o que o mestre pintou com a ferramenta
  // Texturas, por cima do chão e dos desenhos e ABAIXO do relevo — a luz e
  // a sombra caem por cima da textura, e a borda das salas, as paredes, os
  // nomes, os pinos e as fichas continuam legíveis por cima dela.
  const texturas = createTexturasRenderer({
    // F7: a pilha de camadas vira uma textura composta (um sprite por quadro, não uma máscara por camada).
    palco: { renderer: ctx.app.renderer, ticker: ctx.app.ticker },
    naHora: true,
    aoGerar: (medida) => {
      ctx.el.dataset.texturasMs = String(Math.round(medida.ms))
      ctx.el.dataset.texturasCamadas = String(medida.camadas)
      ctx.el.dataset.texturasPixels = String(medida.pixels)
    },
  })
  // TERRENO DO CHÃO (CHÃO E CAMINHO, 12/11/2026, `terrenoDoChao.ts`): a peça de Chão com
  // material, ACIMA das texturas e abaixo do relevo; o mesmo motor e o mesmo cache de pedaços.
  const terreno = criarTerrenoDoChao({
    palco: { renderer: ctx.app.renderer, ticker: ctx.app.ticker },
    naHora: true,
    cacheDoChao: texturas.cacheDoChao(),
    aoGerar: (medida) => {
      ctx.el.dataset.terrenoMs = String(Math.round(medida.ms))
      ctx.el.dataset.terrenoCamadas = String(medida.camadas)
    },
  })
  pisosNaVista.push(terreno)
  // A peça de "embaixo de tudo" (P35): antes do Liso, e com ele embaixo das salas e dos desenhos.
  floorContainer.addChildAt(terreno.fundo, 0)
  // A PINTURA DE CIMA (29/12/2026, `pinturaDeCima.ts`): as pinceladas por cima do Chão com material e do piso da caverna.
  const pinturaDeCima = criarPinturaDeCima({
    palco: { renderer: ctx.app.renderer, ticker: ctx.app.ticker },
    naHora: true,
    cacheDoChao: texturas.cacheDoChao(),
    aoGerar: (medida) => {
      ctx.el.dataset.pinturaDeCimaMs = String(Math.round(medida.ms))
    },
  })
  pisosNaVista.push(pinturaDeCima)
  // CHÃO MOLHADO (Ambiente, `chaoMolhado.ts`): a chuva escurece o chão e abre poças, a neve junta
  // devagar; logo acima do terreno e abaixo do relevo. A camada vem do Ambiente (`neblinaNoEditor.ts`).
  const chaoMolhadoContainer = new Container()
  chaoMolhadoContainer.label = 'chaoMolhado'
  chaoMolhadoContainer.eventMode = 'none'
  chaoMolhadoContainer.interactiveChildren = false
  // ÁGUA (`aguaDoMapa.ts`): rios, lagos e mares num shader só, acima do terreno e do chão molhado e
  // abaixo do relevo. Fora do `relogio`: a água pede o quadro a 30 por segundo, e parada não pede nada.
  const aguaDoMapa = criarAguaDoMapa({
    renderer: ctx.app.renderer,
    ticker: ctx.app.ticker,
    pedir: () => ctx.desenho.pedir(),
    reducedMotion: prefersReducedMotion,
    aoMudar: (estado) => {
      ctx.el.dataset.aguas = String(estado.aguas)
      ctx.el.dataset.aguaAnimando = String(estado.animando)
    },
  })
  pisosNaVista.push(aguaDoMapa)
  // AREIA NO MAR DO FUNDO DA CENA (`areiaDoFundoNoMapa.ts`): embaixo de todo o Chão, logo acima do mar.
  const areiaDoFundo = criarAreiaDoFundoNoMapa({
    renderer: ctx.app.renderer,
    ticker: ctx.app.ticker,
    pedir: () => ctx.desenho.pedir(),
    reducedMotion: prefersReducedMotion,
  })
  pisosNaVista.push(areiaDoFundo.agua)
  // CACHOEIRA (08/12/2026, `cachoeiraDoMapa.ts`): onde a água encosta no abismo, ela cai pela beira; logo acima do abismo.
  // A do relevo (30/12/2026) vai na faixa dela, acima da pedra.
  const cachoeiraDoMapa = criarCachoeiras({
    renderer: ctx.app.renderer,
    ticker: ctx.app.ticker,
    pedir: () => ctx.desenho.pedir(),
    reducedMotion: prefersReducedMotion,
    jogador: false,
    secoNoRio: (id, s) => aguaDoMapa.secoNoRio(id, s),
    secando: () => aguaDoMapa.secando(),
    aoMudar: (estado) => {
      ctx.el.dataset.cachoeiras = String(estado.cortinas)
      ctx.el.dataset.cachoeirasDoRelevo = String(estado.doRelevo)
      ctx.el.dataset.cachoeiraAnimando = String(estado.animando)
      ctx.el.dataset.cachoeiraMaiorTarefa = String(Math.round(estado.maiorTarefaMs))
    },
  })
  relevoContainer.addChildAt(cachoeiraDoMapa.camada, relevoContainer.getChildIndex(desenhoDoAbismo.camada) + 1)
  pisosNaVista.push(cachoeiraDoMapa)
  // FOGOS (objeto Fogo, `fogosDoMapa.ts`): as chamas por cima dos telhados, só as da vista animam.
  const fogos = createFogosDoMapa({
    movimento: { ticker: ctx.desenho.relogio, reducedMotion: prefersReducedMotion },
    aoMudar: (estado) => {
      ctx.el.dataset.fogos = String(estado.fogos)
      ctx.el.dataset.fogosNaVista = String(estado.naVista)
      ctx.el.dataset.fogosAnimando = String(estado.animando)
    },
  })
  // JUDGE (F3, `judgeDoMapa.ts`): por cima das fichas, dos telhados e dos fogos; respira só na vista e com batalha.
  const judgeDoMapa = createJudgeDoMapa({
    movimento: { ticker: ctx.desenho.relogio, reducedMotion: prefersReducedMotion },
    aoMudar: (estado) => {
      ctx.el.dataset.judge = estado.visivel ? String(estado.direcao) : 'nao'
      ctx.el.dataset.judgeAnimando = String(estado.animando)
    },
  })
  // CARIMBOS (`drawCarimbos.ts`): os objetos que o mestre soltou, acima do
  // relevo, da borda das salas e dos caminhos (a árvore fica de pé por cima
  // da estrada) e ABAIXO de paredes, nomes, pinos e fichas. As copas (`pixi/copas/`) cobrem o mapa, na faixa delas.
  const carimbos = createCarimbosComCopas({
    // A brasa da rocha vulcânica pulsa no relógio das chamas (`brilhoDosCarimbos.ts`).
    movimento: { ticker: ctx.desenho.relogio, reducedMotion: prefersReducedMotion },
    aoDesenhar: (medida) => {
      ctx.el.dataset.carimbosMs = String(Math.round(medida.ms))
      ctx.el.dataset.carimbos = String(medida.objetos)
      ctx.el.dataset.carimbosPedacos = String(medida.pedacos)
    },
  })
  // NUVENS (`drawNuvens.ts`): três nuvens finas com a sombra no chão, acima
  // de chão, paredes, escadas e carimbos, e ABAIXO dos nomes, dos pinos e
  // das fichas, que continuam legíveis por cima. O relógio só roda com
  // elas andando; por quadro mudam só posição e opacidade. O contêiner é o
  // que a troca de cena densa esconde até a camada ser pintada.
  const nuvens = createNuvensRenderer(
    { ticker: ctx.desenho.relogio, reducedMotion: prefersReducedMotion },
    {
      aoMudar: (estado) => {
        ctx.el.dataset.nuvens = String(estado.nuvens)
        ctx.el.dataset.nuvensMovendo = String(estado.movendo)
      },
    },
  )
  const nuvensContainer = new Container()
  nuvensContainer.eventMode = 'none'
  nuvensContainer.addChild(nuvens.camada)
  // PERIGO QUE SE ALASTRA: logo acima das salas, abaixo de paredes e nomes.
  const perigosGraphics = new Graphics()
  // Nomes das salas acima de paredes, portas e escadas: abaixo delas a
  // parede interna cortava o nome ao meio (medido 15/09/2026).
  const roomNamesContainer = new Container()
  // NOMES DOS LUGARES (`drawNomesDosLugares.ts`): a pílula de cada região com
  // nome, acima dos nomes, das luzes e das rotas, e abaixo das fichas e dos
  // pinos, que continuam legíveis por cima. O relógio só roda na aparição.
  const nomesDosLugares = createNomesDosLugaresRenderer({ ticker: ctx.desenho.relogio, reducedMotion: prefersReducedMotion })
  const nomesDosLugaresContainer = new Container()
  nomesDosLugaresContainer.eventMode = 'none'
  nomesDosLugaresContainer.addChild(nomesDosLugares.camada)
  // PAREDES (F4b): um contêiner por nó; dentro, o Atual (um Graphics) ou a alvenaria Desenhada (`paredesDesenhadas.ts`).
  const wallsGraphics = new Container()
  const doorsGraphics = new Graphics()
  const stairsGraphics = new Graphics()
  // A5 — escadas e desenhos "Oculto para jogadores": mesmo desenho num
  // Graphics esmaecido, em vez de passar alpha por cada traço do renderer.
  const secretStairsGraphics = new Graphics()
  secretStairsGraphics.alpha = SECRET_ITEM_ALPHA
  const drawingsGraphics = new Graphics()
  const secretDrawingsGraphics = new Graphics()
  secretDrawingsGraphics.alpha = SECRET_ITEM_ALPHA
  // Caminho (ferramenta junto do Chão, fora do botão Desenho): segue por
  // cima da sala inteira, como sempre esteve (`desenhoFicaSobAsSalas`).
  const pathsGraphics = new Graphics()
  const secretPathsGraphics = new Graphics()
  // DESENHADO (F2a): cada nó das faixas do Caminho é um Container com o traço
  // chapado (o Atual) e, por cima, a trilha do pacote (`caminhoDesenhado.ts`).
  const caminhos = criarCaminhosDesenhados()
  pisosNaVista.push(caminhos)
  const pathsContainer = caminhos.base(pathsGraphics)
  const secretPathsContainer = caminhos.base(secretPathsGraphics)
  secretPathsContainer.alpha = SECRET_ITEM_ALPHA
  const textLabelsContainer = new Container()
  const propsContainer = new Container()
  // Container, não Graphics: cada luz tem o halo em um objeto próprio para
  // receber a máscara do recorte por parede (drawLights.ts).
  const lightsContainer = new Container()
  // OLHOS DO GUARDA: o cone de cada NPC vigia, embaixo das fichas para não
  // cobrir quem está dentro dele. Só o mestre desenha isto.
  const watchConesGraphics = new Graphics()
  // ROTA DE PATRULHA: a ronda de cada NPC, também embaixo das fichas e só do mestre.
  const patrolRoutesGraphics = new Graphics()
  // A VIDA (R0.3): a camada de `pixi/gente/` entra aqui (`desenho/genteNoMapa.ts`), embaixo das fichas e da luz.
  const genteDaVida = new Container()
  genteDaVida.eventMode = 'none'
  const marcasDaVida = new Container({ label: 'marcasDaVida', eventMode: 'none' })
  // TREM (28/12/2026, `pixi/ferrovia/trensNoMapa.ts`): os vagões embaixo das fichas e a fumaça por cima; o invólucro da ficha só existe no fim da montagem.
  let involucro: (tokenId: string) => Container | null = () => null
  const trensNoMapa = criarTrensNoMapa({ el: ctx.el, relogio: ctx.desenho.relogio, calmo: prefersReducedMotion, buscar: (tokenId) => involucro(tokenId) })
  const arrastoDoTrem = criarArrastoDoTrem(TRAVEL_CLICK_SLOP_PX, trensNoMapa.prever)
  const ligarFichasAosTrens = (buscar: typeof involucro): void => {
    involucro = buscar
  }
  // RASTROS (`desenho/rastrosNoMapa.ts`): as marcas no chão, logo abaixo da gente.
  const rastrosDoMapa = new Container()
  rastrosDoMapa.eventMode = 'none'
  // ÁREAS PRESAS ÀS FICHAS (22/12/2026, item 32, `desenho/areasNoMapa.ts`): entre os rastros e a gente.
  const areasPresasDoMapa = new Container()
  areasPresasDoMapa.eventMode = 'none'
  patrolRoutesGraphics.eventMode = 'none'
  // MODO BATALHA (B5): a grade de batalha, só com a batalha ligada na cena aberta.
  const gradeDaBatalha = criarGradeDaBatalha()
  // CAMPO DE BATALHA (19/11): os fios entre fichas (golpe esperando a reação, contra-ataque) moram no chão da grade.
  const fiosDaBatalha = criarFiosDaBatalha()
  gradeDaBatalha.camada.addChild(fiosDaBatalha.grafico)
  // Até onde a ficha da vez anda: casas claras com a linha da grade, por baixo dos fios.
  const alcanceDaBatalha = criarAlcanceDaBatalha()
  gradeDaBatalha.camada.addChildAt(alcanceDaBatalha.camada, gradeDaBatalha.camada.getChildIndex(fiosDaBatalha.grafico))
  // ALCANCE DO GOLPE (fase E, 23/11/2026): as casas que o golpe na mira alcança, acima do alcance de andar e por baixo dos fios.
  // O relógio CRU: o brilho troca o alfa a 30 por segundo e o desenho sob pedido vê a mudança.
  const alcanceDoGolpe = criarAlcanceDoGolpe({ ticker: ctx.app.ticker, reducedMotion: prefersReducedMotion }, (estado) => {
    ctx.el.dataset.alcanceDoGolpe = `${estado.miras}:${estado.casas}:${estado.animando ? 'anima' : 'parado'}`
  })
  gradeDaBatalha.camada.addChildAt(alcanceDoGolpe.camada, gradeDaBatalha.camada.getChildIndex(fiosDaBatalha.grafico))
  // AURA (rework das condições, D9): o raio de cada portador, no fundo da grade da batalha (por baixo de tudo dela).
  const aurasDaBatalha = criarAurasDaBatalha({ ticker: ctx.app.ticker, reducedMotion: prefersReducedMotion })
  gradeDaBatalha.camada.addChildAt(aurasDaBatalha.camada, 0)
  const calcularAlcance = criarCalculoDoAlcance()
  const tokensContainer = new Container()
  // QUEM ESTÁ NO AR (30/12/2026): o veículo que voa e quem vai nele saem de `tokensContainer` para cá, por cima dos telhados.
  const fichasNoAr = new Container({ sortableChildren: true })
  // A5 — zonas ocultas por cima do conteúdo: o mestre precisa ver o que cobre.
  const concealZonesContainer = new Container()
  // ZONA DE PERIGO (`gasDoPerigo.ts`): a cor chapada, ou o gás da fumaça com cor, sobre o chão e as salas, sob paredes e fichas.
  const perigosDasSalas = criarPerigosDasSalas({ renderer: ctx.app.renderer, ticker: ctx.app.ticker, pedir: () => ctx.desenho.pedir(), reducedMotion: prefersReducedMotion })
  const hazardsGraphics = perigosDasSalas.camada
  // GATILHO DE ÁREA: o mestre vê toda área marcada, revelada ou não, na mesma altura do perigo.
  const areaTriggersGraphics = new Graphics()
  areaTriggersGraphics.eventMode = 'none'
  // FILTRO "QUEM MANDA AQUI": a cor da facção sobre o chão, sob paredes e fichas, como o perigo.
  const faccoesGraphics = new Graphics()
  faccoesGraphics.eventMode = 'none'
  // ESTEIRA e CABINE: setas finas no chão da sala-esteira e a ligação das
  // cabines, sobre o perigo e sob as paredes (só o mestre desenha isto).
  const conveyorsGraphics = new Graphics()
  conveyorsGraphics.eventMode = 'none'
  // TERRENO DIFÍCIL: triângulos finos na área que custa mais, na mesma altura das setas (só o mestre desenha isto).
  const terrenoDificilGraphics = new Graphics()
  terrenoDificilGraphics.eventMode = 'none'
  // Pinos acima das zonas ocultas: o pino é o chamariz da cena e o mestre
  // precisa achá-lo mesmo sobre uma área que ele mesmo escondeu.
  const pinsContainer = new Container()
  // VISÃO DE JOGADOR: a cópia translúcida da ficha onde ela está no teste
  // (`fantasmaDeTeste.ts`). Acima das fichas, das zonas e dos pinos — é
  // marca por cima do mapa —, abaixo das alças e do contorno da seleção, e
  // depois dos pinos: a exportação de imagem esconde tudo daqui pra cima.
  // Sem evento nenhum (o `world` já poda, e o fantasma nem está no mapa).
  // TELHADOS: o telhado de cada Sala com teto, como o jogador de fora vê, a 32%
  // ("Transparente") ou opaco. Grupo de render próprio: o alpha vale para o
  // telhado inteiro, sem as emendas da sombra aparecerem. Sem evento.
  const telhadosContainer = new Container()
  telhadosContainer.label = 'telhados'
  telhadosContainer.eventMode = 'none'
  telhadosContainer.interactiveChildren = false
  telhadosContainer.enableRenderGroup()
  const fantasmaDeTesteContainer = new Container()
  fantasmaDeTesteContainer.eventMode = 'none'
  fantasmaDeTesteContainer.interactiveChildren = false
  // Pedido 5, fatia 4: a posição de antes da linha endireitada, apagando
  // (`straightenGhost.ts`). Logo depois dos pinos: abaixo das alças da
  // seleção nova, e fora da imagem exportada, que esconde tudo daqui pra cima.
  const straightenGhostGraphics = new Graphics()
  straightenGhostGraphics.label = ENDIREITAR_FANTASMA_LABEL
  const handlesGraphics = new Graphics()
  // Destaque da peça de chão selecionada. Graphics próprio, acima do
  // conteúdo: o chão em si fica atrás de Regiões/paredes e esconderia o contorno.
  const floorSelectionGraphics = new Graphics()
  // Onda 2, item 15 (Frente B) — anel de hover, entre "já selecionado"
  // (handlesGraphics) e o draft ativo, mesma ordem do CONTRATO da frente.
  const hoverGraphics = new Graphics()
  const draftGraphics = new Graphics()
  /** O aviso de instrução dos gestos abaixo: o mesmo texto já na tela não entra de novo. */
  const avisarSemRepetir = (texto: string): void => {
    const toasts = useToastStore.getState()
    if (!toasts.toasts.some((toast) => toast.text === texto)) toasts.push('instrucao', texto)
  }
  // BARRANCO: os gestos da ferramenta (`barrancoNoEditor.ts`); o rascunho do risco e a prévia da rampa usam o draft.
  const gestoDoBarranco = criarGestoDoBarranco({
    rascunho: draftGraphics,
    aoMudarDesenho: () => desenhoDoBarranco.atualizar(gestoDoBarranco.entrada()),
    avisar: avisarSemRepetir,
  })
  // ABISMO: o gesto da ferramenta (`abismoNoEditor.ts`); o rascunho da boca usa o draft.
  const gestoDoAbismo = criarGestoDoAbismo({
    rascunho: draftGraphics,
    aoMudarDesenho: () => desenhoDoAbismo.atualizar(gestoDoAbismo.entrada()),
    avisar: avisarSemRepetir,
  })
  // NEBLINA: o gesto do pincel (`neblinaNoEditor.ts`); o rascunho da pincelada usa o draft.
  const gestoDaNeblina = criarGestoDaNeblina({
    rascunho: draftGraphics,
    avisar: avisarSemRepetir,
  })
  // POÇAS DE LÍQUIDO (`pocaNoEditor.ts`): a camada das poças do piso em edição e o gesto da ferramenta; o rascunho usa o draft.
  // PLATAFORMAS (mecânica 3b, `plataformasNoEditor.ts`): a do piso em edição, o vão e a viagem; assina a store sozinha.
  const plataformasNoEditor = criarPlataformasNoEditor({ el: ctx.el, animar: () => !prefersReducedMotion() })
  // BORDAS VIVAS (22/12/2026, itens 6 e 7, `pixi/bordas/`): o que nasce na beira e no pé da parede; assina a store sozinha.
  const bordasNoEditor = criarBordasNoEditor({ el: ctx.el })
  pisosNaVista.push(bordasNoEditor)
  const pocasNoEditor = criarPocasNoEditor({
    rascunho: draftGraphics,
    avisar: avisarSemRepetir,
    aoMudar: (quantas) => {
      ctx.el.dataset.pocas = String(quantas)
    },
  })
  // AS BARRAS DA JAULA por cima da ficha presa nela (27/12/2026).
  const barrasPorCima = criarBarrasPorCima()
  // PRÉDIO POR FORA (27/12/2026): a fachada, o telhado erguido e a placa, por cima das fichas.
  const prediosNoEditor = criarPrediosNoEditor({
    // Na hora do uso: as consultas do mapa nascem depois das camadas.
    sceneState: () => ctx.sceneState(),
    imagem: () => ctx.exportScene,
    escala: () => ctx.camera.scale,
    renderer: ctx.app.renderer,
    relogio: ctx.desenho.relogio,
    aoMudar: (quantos, abertos) => {
      ctx.el.dataset.predios = String(quantos)
      ctx.el.dataset.prediosAbertos = String(abertos)
    },
  })
  // SOMBRAS (22/12/2026, itens 1, 2 e 4, `pixi/sombra/`): a do chão, embaixo de carimbo, parede e móvel, e a das fichas.
  const sombrasNoEditor = criarSombrasNoEditor({ app: ctx.app, el: ctx.el, pedir: () => ctx.desenho.pedir() })
  // GÁS PINTADO (`gasNoEditor.ts`, Perigo › Gás): a camada do gás do piso em edição e o pincel; o rascunho usa o draft.
  const gasNoEditor = criarGasNoEditor({
    renderer: ctx.app.renderer,
    ticker: ctx.app.ticker,
    pedir: () => ctx.desenho.pedir(),
    reducedMotion: prefersReducedMotion,
    rascunho: draftGraphics,
    aoMudar: (casas) => {
      ctx.el.dataset.gas = String(casas)
    },
  })
  // ÁGUA (`aguaNoEditor.ts`): traçar rio, lago e mar e escolher a água; o rascunho e o contorno da escolhida usam o draft.
  const marQuePinta = (mar: MarDoTraco) => (mar === null ? areiaDoFundo.agua : aguaDoMapa)
  const gestoDaAgua = criarGestoDaAgua({
    rascunho: draftGraphics,
    avisar: avisarSemRepetir,
    areiaAoVivo: {
      avisarDoPincel: () => ctx.desenho.pedir(),
      mostrar: (mar, traco) => marQuePinta(mar).setTraco(traco),
      soltar: (mar, mudou) => marQuePinta(mar).soltarTraco(mudou),
    },
  })
  // TRILHOS (28/12/2026): o gesto e o desenho; os dois assinam a store sozinhos.
  const trilhosNoMapa = criarTrilhosNoMapa({ el: ctx.el })
  const arrastoDaEstacao = criarArrastoDaEstacao(TRAVEL_CLICK_SLOP_PX, trilhosNoMapa.preverEstacao)
  const gestoDosTrilhos = criarGestoDosTrilhos({ rascunho: draftGraphics, avisar: avisarSemRepetir, prever: trilhosNoMapa.prever })
  pisosNaVista.push(trilhosNoMapa)
  // CIDADE (P30): os azulejos chegam sozinhos do worker; cada um pede o quadro dele.
  const cidadeNoMapa = criarCidadeNoMapa({ el: ctx.el, pedirQuadro: () => ctx.desenho.pedir(), movimento: { ticker: ctx.desenho.relogio, reducedMotion: prefersReducedMotion, som: tocarSomDePorta }, aoAbrir: nuvens.semSombraEm })
  // As ruas da cidade são chão: por cima do terreno e dentro da camada dele, com a altura e o apagador dela.
  terreno.camada.addChild(cidadeNoMapa.ruas)
  terreno.fundo.addChild(cidadeNoMapa.terreno)
  const gestoDoBairro = criarGestoDoBairro({ rascunho: draftGraphics, avisar: avisarSemRepetir })
  pisosNaVista.push(cidadeNoMapa)
  // CAVERNA: idem, os azulejos dela chegam do worker.
  const cavernaNoMapa = criarCavernaNoMapa({ el: ctx.el, pedirQuadro: () => ctx.desenho.pedir() })
  // RELEVO COM ALTURA: idem. Antes dos gestos dos dois: a planta debaixo do dedo é a mesma conta para eles e para a seta.
  const relevoNoMapa = criarRelevoNoMapa({ el: ctx.el, pedirQuadro: () => ctx.desenho.pedir() })
  const gestoDasManchas = criarGestoDasManchas()
  const gestoDasSoltas = criarGestoDasSoltas({ naturais: criarNaturais(relevoNoMapa), carimbos })
  const gestoDaCaverna = criarGestoDaCaverna({ rascunho: draftGraphics, noMapa: cavernaNoMapa, soltas: gestoDasSoltas })
  pisosNaVista.push(cavernaNoMapa)
  const gestoDoRelevo = criarGestoDoRelevo({ rascunho: draftGraphics, noMapa: relevoNoMapa, soltas: gestoDasSoltas })
  pisosNaVista.push(relevoNoMapa)
  // O VULCÃO VIVO (30/12/2026): fumaça, pedras, marcas e clarão, só com um no andar.
  // A NÉVOA BAIXA da atmosfera (31/12/2026): quem a enche é `neblinaNoEditor.ts`.
  const nevoaBaixaContainer = new Container({ label: 'nevoaBaixaDaAtmosfera', eventMode: 'none' })
  const erupcaoNoMapa = criarErupcaoNoMapa({ el: ctx.el, tela: ctx.app.canvas, relogio: ctx.desenho.relogio })
  // A ponte da caverna cobre a ficha na mesma faixa das do relevo.
  relevoNoMapa.pontesPorCima.addChild(cavernaNoMapa.pontesPorCima)
  // AS SETE ESCOLHAS (`escolhaDoEditor.ts`): o que o Esc solta e o que o Delete apaga, na ordem de sempre.
  const escolhaNoCanvas = criarEscolhaNoCanvas({ barranco: gestoDoBarranco, abismo: gestoDoAbismo, agua: gestoDaAgua, trilhos: gestoDosTrilhos, bairro: gestoDoBairro, caverna: gestoDaCaverna, relevo: gestoDoRelevo, poca: pocasNoEditor })
  // MURO DE FOGO (`muroDeFogoNoEditor.ts`, 15/11/2026): com ele escolhido na ferramenta Objeto, o canvas traça
  // (à mão ou ponto a ponto) em vez de pôr caixa; o rascunho usa o draft. `clearDrafts` é declarado mais abaixo:
  // a função só é chamada depois da montagem.
  const gestoDoMuroDeFogo = criarGestoDoMuroDeFogo({
    rascunho: draftGraphics,
    escala: () => ctx.camera.scale,
    // Camada travada ou oculta tem o aviso dela (`porObjetoTracado`): só o traço curto é avisado pelo gesto.
    criar: (pontos) => porObjetoTracado(useMapStore.getState().mobiliaTipo, pontos).kind !== 'curto',
    avisar: avisarSemRepetir,
    descartar: () => ctx.clearDrafts(),
  })
  // TEXTURAS: o anel do pincel (o tamanho dele) segue o ponteiro, acima do rascunho.
  const anelDoPincelGraphics = new Graphics()
  const angleIndicatorContainer = new Container()
  const guidesGraphics = new Graphics()
  // Pedido 3, fatia 3: o número de cada vão medido, por cima da cota.
  const guideLabelsContainer = new Container()
  guideLabelsContainer.addChild(relevoNoMapa.placas, cavernaNoMapa.placas)
  // ALINHAMENTO (17/11/2026, `drawAlinhamento.ts`): o laranja das paredes
  // tortas e o verde do traço reto. Moram no container dos rótulos de
  // medida, ANTES dos textos (que nascem depois e ficam por cima): ele já
  // é camada de trabalho — sai da "Exportar imagem" e da pipeta — e já tem
  // grupo de render próprio, então o verde que muda a cada pointermove não
  // refaz os lotes do mapa.
  const paredesTortasGraphics = new Graphics()
  const tracosRetosGraphics = new Graphics()
  // FRESTAS (28/12/2026): as marcas do botão "Fechar as frestas deste mapa"; assinam as stores sozinhas.
  angleIndicatorContainer.addChild(paredesTortasGraphics, criarFrestasNoEditor(), tracosRetosGraphics)
  // O laranja tem grupo de render PRÓPRIO, dentro do grupo dos rótulos: o
  // rótulo e o verde mudam a cada pointermove, e sem isto cada mudança
  // refazia também os lotes de centenas de paredes tortas que não mudaram.
  paredesTortasGraphics.enableRenderGroup()
  // N3 "ferramenta de seleção de área": contorno sólido do grupo já
  // fechado (segue o mapa, redesenhado junto de redrawShapes) e o
  // marquee tracejado vivo durante o arrasto (desenhado direto no
  // pointermove, como os demais draftGraphics deste diretório).
  const areaSelectionOutlineGraphics = new Graphics()
  const areaMarqueeGraphics = new Graphics()
  // A ORDEM DO MUNDO sai de FAIXAS_EDITOR (`lib/camadas/ordem.ts`), a MESMA
  // lista que `ordem.test.ts` confere com a ordem escrita por extenso: aqui
  // só se diz que container é cada faixa. Com o modelo de camadas padrão o
  // mundo fica exatamente como antes (golden `task-camadas-golden.spec.ts`);
  // mover uma camada só troca os containers de lugar (`pilhaDeCamadas.ts`).
  const containerDaFaixa = new Map<string, Container>(Object.entries({
    backgroundSprite,
    pisoDeBaixoContainer: pisoDeBaixo.camada,
    mapBoundsGraphics,
    mapFrameContainer,
    mapRasterSprite,
    floorGraphics: floorContainer,
    mapLinesGraphics,
    regionsContainer,
    perigosGraphics,
    pocasDoMapa: pocasNoEditor.camada,
    plataformasDoMapa: plataformasNoEditor.camada,
    gasPintadoDoMapa: gasNoEditor.camada,
    gridFloorMask,
    gridOutsideMask,
    gridOutsideGraphics,
    gridGraphics,
    gridAlignOverlayGraphics,
    linhaDaBorda,
    hazardsGraphics,
    areaTriggersGraphics,
    faccoesGraphics,
    conveyorsGraphics,
    terrenoDificilGraphics,
    // PAREDES POR CIMA DA TINTA (pedido de 03/10/2026: "as paredes é para
    // sempre ficar em cima da parte de pincel, até no balde"). O desenho
    // do Pincel e a pintura do balde de tinta entram ANTES das paredes,
    // portas e escadas — a pintura do balde anda uma célula por baixo do
    // traço (`lib/baldeDeTinta.ts`) e, por cima, comia meia parede. É a
    // mesma ordem da tela do jogador (`player/PlayerView.tsx`). O chão
    // (`floorGraphics`) já estava lá embaixo.
    //
    // E POR BAIXO DA BORDA DA SALA (pedido de 08/10/2026: "ele pode pintar
    // o cômodo da sala porém ele fica embaixo das paredes"): o fundo da
    // sala (`regionsContainer`) fica lá embaixo, a borda
    // (`regionStrokesContainer`) vem logo depois dos desenhos do botão
    // Desenho. Ficam ACIMA da borda, como antes, o Caminho (logo abaixo)
    // e o Texto (`textLabelsContainer`) — `lib/desenhoSobAsSalas.ts`.
    drawingsGraphics,
    secretDrawingsGraphics,
    texturas: texturas.camada,
    terrenoDoChao: terreno.camada,
    pinturaSobreOChao: pinturaDeCima.camadas.sobreOChao,
    pinturaNaCaverna: pinturaDeCima.camadas.naCaverna,
    chaoMolhado: chaoMolhadoContainer,
    aguaDoMapa: aguaDoMapa.camada,
    areiaDoFundo: areiaDoFundo.agua.camada,
    relevoContainer,
    trilhosDoMapa: trilhosNoMapa.camada,
    cavernaRocha: cavernaNoMapa.rocha,
    cavernaChao: cavernaNoMapa.chao,
    relevoBase: relevoNoMapa.base,
    relevoChao: relevoNoMapa.chao,
    relevoPedra: relevoNoMapa.pedra,
    cachoeiraDoRelevo: cachoeiraDoMapa.camadaDoRelevo,
    relevoPontes: relevoNoMapa.pontes,
    relevoPontesPorCima: relevoNoMapa.pontesPorCima,
    claroDasJanelas: claroDasJanelasContainer,
    regionStrokesContainer,
    pathsGraphics: pathsContainer,
    secretPathsGraphics: secretPathsContainer,
    sombrasDoChao: sombrasNoEditor.chao,
    bordasDoMapa: bordasNoEditor.camada,
    cidadeQuintal: cidadeNoMapa.quintal,
    carimbos: carimbos.camada,
    wallsGraphics,
    doorsGraphics,
    stairsGraphics,
    secretStairsGraphics,
    // NUVENS entre a planta e os nomes: passam por cima de chão, paredes e
    // árvores, e por baixo de tudo o que se lê (nomes, pinos, fichas).
    nuvensContainer,
    roomNamesContainer,
    textLabelsContainer,
    propsContainer,
    // A ÁGUA POR CIMA DAS PONTES (08/12/2026, `aguaDoMapa.ts`): na Alta, a laje e os degraus somem debaixo d'água.
    aguaSobreAsPontes: aguaDoMapa.camadaSobreAsPontes,
    lightsContainer,
    watchConesGraphics,
    patrolRoutesGraphics,
    rastrosDoMapa,
    areasPresasDoMapa,
    genteDaVida,
    trensDoMapa: trensNoMapa.camada,
    nevoaBaixa: nevoaBaixaContainer,
    cidadeTelhados: cidadeNoMapa.telhados,
    copasDoMapa: carimbos.copas,
    gradeDaBatalha: gradeDaBatalha.camada,
    nomesDosLugaresContainer,
    sombrasDasFichas: sombrasNoEditor.fichas,
    erupcaoNoChao: erupcaoNoMapa.chao,
    tokensContainer,
    barrasDasJaulas: barrasPorCima.camada,
    marcasDaVida,
    fumacaDosTrens: trensNoMapa.fumaca,
    prediosDoMapa: prediosNoEditor.camada,
    concealZonesContainer,
    pinsContainer,
    telhadosContainer,
    fogosContainer: fogos.camada,
    fichasNoAr,
    erupcaoNoAr: erupcaoNoMapa.ar,
    claraoDaErupcao: erupcaoNoMapa.clarao,
    // JUDGE (F3): faixa fixa depois dos telhados, então a "Exportar imagem" e o conta-gotas o tiram (`nosDeTrabalho`).
    judgeContainer: judgeDoMapa.camada,
    fantasmaDeTesteContainer,
    straightenGhostGraphics,
    floorSelectionGraphics,
    handlesGraphics,
    contornoDaSolta: gestoDasSoltas.contorno,
    contornoDaMancha: gestoDasManchas.contorno,
    contornoDaForma: gestoDoRelevo.contorno,
    contornoDaParte: gestoDaCaverna.contorno,
    hoverGraphics,
    areaSelectionOutlineGraphics,
    draftGraphics,
    anelDoPincelGraphics,
    areaMarqueeGraphics,
    // A guia ANTES dos rótulos de medida: texto por cima da linha. Com a
    // guia por cima, o traço magenta cortava o "comprimento · ângulo" da
    // Linha (conferência guias-4e5).
    guidesGraphics,
    angleIndicatorContainer,
    guideLabelsContainer,
  }))
  const baseDaFaixa = (faixa: string): Container => {
    const container = containerDaFaixa.get(faixa)
    if (container === undefined) throw new Error(`PixiCanvas: a faixa ${faixa} de FAIXAS_EDITOR não tem container`)
    return container
  }
  if (containerDaFaixa.size !== FAIXAS_EDITOR.length) {
    throw new Error(`PixiCanvas: ${containerDaFaixa.size} containers para ${FAIXAS_EDITOR.length} faixas (faixa nova entra em FAIXAS_EDITOR)`)
  }
  world.addChild(...FAIXAS_EDITOR.map((f) => baseDaFaixa(f.id)))
  ctx.el.dataset.nosDaPilha = String(world.children.length)
  // A opacidade de cada faixa ANTES da camada: o esmaecido do "Oculto para
  // jogadores" e os atalhos "Transparente" dos telhados e das copas (só do mestre, de sessão).
  const alfaProprioDaFaixa = (faixa: string): number => {
    const { transparentes, copasTransparentes } = useTelhadosNoEditor.getState()
    return alfaProprioDaFaixaNoEditor(faixa, transparentes, copasTransparentes)
  }
  // Quem guarda um renderer por nó criado (portas, móveis, luzes) solta o dele aqui.
  const aoDescartarNo: ((no: Container) => void)[] = []
  const pilha = criarPilha<Container>({
    pai: world,
    faixas: FAIXAS_EDITOR,
    base: baseDaFaixa,
    criar: (plano) => {
      const no = baseDaFaixa(plano.faixa) instanceof Graphics ? new Graphics() : new Container()
      no.label = plano.chave
      return no
    },
    descartar: (no, plano) => {
      for (const soltar of aoDescartarNo) soltar(no)
      // Fichas e telhados: a vista mora no renderer ÚNICO (cache por id) e só muda de nó; o nó que sai devolve as dele ao de hoje.
      if (FAIXAS_DE_VISTA_UNICA.has(plano.faixa) && no.children.length > 0) baseDaFaixa(plano.faixa).addChild(...no.children)
      no.destroy({ children: true })
    },
    alfaProprio: alfaProprioDaFaixa,
    lerAlfa: (no) => no.alpha,
    definirAlfa: (no, alfa) => {
      no.alpha = alfa
    },
  })
  // DESEMPENHO (invariante): nenhum filho do `world` recebe evento do Pixi.
  // Os quatro ouvintes (pointerdown, pointerup, pointerupoutside,
  // pointermove) moram no `stage`, e o alvo do clique sai da geometria do
  // mapa (`findSelectableAt`, `hitTestMap`), não da árvore. No padrão
  // ('passive') o EventBoundary descia o mundo inteiro a cada pointermove;
  // 'none' poda tudo de uma vez. Filho novo que precisar de evento do Pixi
  // tem de mudar esta linha.
  world.eventMode = 'none'
  // O mundo é um grupo de render: o pan e o zoom só mexem no transform do
  // `world`, que vai para a GPU, em vez de retransformar cada filho na CPU
  // (pan de 40 passos, 400 salas: 532 → 312 ms de script com esta linha e
  // a de cima, mediana de 3, imagem idêntica). NÃO na grade: testado ali,
  // mudou 26.139 px da imagem.
  world.enableRenderGroup()
  // O anel de hover é limpo e refeito a cada pointermove. No mesmo grupo do
  // mapa, cada refação obrigava o Pixi a refazer os lotes de milhares de
  // Graphics e Text; com grupo próprio, só os dele (hover de 40 passos,
  // 400 salas: 497 → 57 ms de script, mesma medição).
  hoverGraphics.enableRenderGroup()
  // Ao DESENHAR o mapa não muda: quem muda a cada pointermove é o
  // rascunho, a guia (pedido 3, fatia 4) e o rótulo de medida. No grupo do
  // mapa, cada um deles obrigava o Pixi a refazer os lotes do mapa inteiro,
  // como o anel de hover acima. Com grupo próprio, só os deles. Medido com
  // 400 salas e 40 passos de arrasto (script, mediana de 5): Sala 97 → 62
  // ms, Linha 87 → 52, Parede 84 → 47 — abaixo até do desenho sem guia de
  // antes (76, 75, 75).
  draftGraphics.enableRenderGroup()
  guidesGraphics.enableRenderGroup()
  angleIndicatorContainer.enableRenderGroup()
  // O fantasma do endireitar muda o alpha a cada quadro enquanto apaga. Na
  // raiz de um grupo próprio, o alpha vira uniforme do grupo: o Pixi não
  // atualiza o lote do mapa a cada quadro, e o desenho e a limpeza do
  // fantasma não obrigam o mundo inteiro a refazer os lotes.
  straightenGhostGraphics.enableRenderGroup()
  // O fantasma da ficha de teste desliza, acende e apaga (alpha e posição a
  // cada quadro) e refaz a ligação a cada passo: no grupo próprio, nada
  // disso refaz os lotes do mapa.
  fantasmaDeTesteContainer.enableRenderGroup()
  // Os números do vão NÃO têm grupo próprio: eles mudam junto com a peça
  // arrastada, que já refaz os lotes do mapa no mesmo quadro, e presos no
  // encaixe não mudam (`showGuides`). Grupo a mais seria custo sem ganho
  // medido (arrasto até o vão igual: 0 tarefa longa, p95 16,8 ms).
  // 17/09/2026 — arrastar no vazio virou marquee (era pan). A dica que
  // conta por onde o pan foi mora DENTRO do retângulo em curso; entra no
  // `world` DEPOIS de todas as camadas acima, por cima de todas elas, que
  // é o lugar de uma dica.
  const marqueeHint = createMarqueeHintRenderer(world)
  // Os números das cotas nascem aqui, escondidos: criar Text e medir a fonte
  // no meio do arrasto seria engasgo (ver `createGuideLabelPool`).
  const guideLabels = createGuideLabelPool(guideLabelsContainer)
  // O ANDAR DE BAIXO com tudo o que ele tem: as pinturas caras vêm dos mesmos desenhistas do andar em edição (e dos caches deles).
  pisoDeBaixo.ligarPintor(criarPintorDoAndar({ renderer: ctx.app.renderer, relevo, texturas, terreno, pinturaDeCima, bordas: bordasNoEditor }), (ms, oQue) => {
    ctx.el.dataset[oQue === 'andar' ? 'andarDeBaixoMs' : 'andarDeBaixoDetalheMs'] = String(Math.round(ms))
    ctx.desenho.pedir()
  })
  pisosNaVista.push({ ajustarAVista: (vista) => pisoDeBaixo.ajustarAVista(vista, ctx.camera.scale * ctx.app.renderer.resolution) })

  return {
    world, signalsLayer, backgroundSprite, pisoDeBaixo, mapBoundsGraphics, gridGraphics, gridOutsideGraphics,
    gridFloorMask, gridOutsideMask, gridAlignOverlayGraphics, linhaDaBorda, floorGraphics, pisoDoChao, pisosNaVista,
    contextoDoPiso, mapFrameContainer, mapRasterSprite, regionLayers, relevo, relevoContainer, claroDasJanelasContainer, desenhoDoAbismo,
    desenhoDoBarranco, texturas, terreno, pinturaDeCima, chaoMolhadoContainer, nevoaBaixaContainer, aguaDoMapa, areiaDoFundo, cachoeiraDoMapa, fogos, judgeDoMapa,
    carimbos, nuvens, nuvensContainer, perigosGraphics, roomNamesContainer, nomesDosLugares,
    nomesDosLugaresContainer, wallsGraphics, doorsGraphics, drawingsGraphics, secretDrawingsGraphics, caminhos,
    pathsContainer, secretPathsContainer, textLabelsContainer, propsContainer, lightsContainer, watchConesGraphics,
    patrolRoutesGraphics, rastrosDoMapa, areasPresasDoMapa, genteDaVida, marcasDaVida, gradeDaBatalha, fiosDaBatalha, alcanceDaBatalha, alcanceDoGolpe, aurasDaBatalha,
    calcularAlcance, tokensContainer, fichasNoAr, concealZonesContainer, perigosDasSalas, hazardsGraphics, areaTriggersGraphics,
    faccoesGraphics, conveyorsGraphics, terrenoDificilGraphics, pinsContainer, telhadosContainer, fantasmaDeTesteContainer,
    straightenGhostGraphics, handlesGraphics, floorSelectionGraphics, hoverGraphics, draftGraphics,
    gestoDoBarranco, gestoDoAbismo, gestoDaNeblina, pocasNoEditor, sombrasNoEditor, bordasNoEditor, gasNoEditor, gestoDaAgua, gestoDosTrilhos, trilhosNoMapa, gestoDoBairro, gestoDaCaverna, gestoDasSoltas, gestoDasManchas, cidadeNoMapa, cavernaNoMapa, relevoNoMapa, erupcaoNoMapa, gestoDoRelevo, escolhaNoCanvas, gestoDoMuroDeFogo,
    anelDoPincelGraphics, angleIndicatorContainer, guidesGraphics, paredesTortasGraphics, tracosRetosGraphics,
    areaSelectionOutlineGraphics, areaMarqueeGraphics, baseDaFaixa, aoDescartarNo, pilha, marqueeHint, guideLabels, barrasPorCima, prediosNoEditor, trensNoMapa, arrastoDoTrem, arrastoDaEstacao, ligarFichasAosTrens,
  }
}
