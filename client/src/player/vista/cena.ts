/** A cena do Pixi da tela do jogador (`Scene`) e o gesto em curso (`Drag`) (saíram do `PlayerView.tsx`, Fase 3). */
import { Application, Container, Graphics, Sprite } from 'pixi.js'
import type { MapData, Prop, RegionPoint, Wall } from '../../types/map'
import type { ParDeFaixa } from '../../lib/camadas/ordem'
import type { CamadaDePiso, ContextoDoPiso } from '../../pixi/pisoDesenhado'
import type { CaminhosDesenhados } from '../../pixi/caminhoDesenhado'
import type { PerigosDasSalas } from '../../pixi/gasDoPerigo'
import type { Pilha, PorNo } from '../../pixi/pilhaDeCamadas'
import type { RecorteDosMoveis } from '../recorteDosMoveis'
import type { OlharDaVisao } from '../../lib/fogFilter'
import type { Exploration } from '../../lib/exploration'
import type { VolanteNaMao } from './volanteNaMao'
import type { CorpoDaParede } from '../../lib/faixasDaParede'
import type { TelhadosRenderer } from '../../pixi/telhadosRenderer'
import type { PlayerHazard } from '../../lib/hazards'
import type { GasNaPenumbraMemo, NomesNoGas } from './gasNaCena'
import type { PlayerAreaTrigger } from '../../lib/areaTriggers'
import type { Segment } from '../../lib/visibility'
import { createPinsRenderer } from '../../pixi/drawPins'
import type { CamadaDePinos } from '../../pixi/pinos/camadaDePinos'
import type { SelosDosObjetos } from '../../pixi/selosDosObjetos'
import { createDebouncedTask } from '../../pixi/textResolution'
import type { Bounds, Camera, Point, Viewport } from '../../pixi/world'
import type { PlayerCuller } from '../playerCulling'
import type { CameraGlide } from '../edgeFollow'
import { createFloorRenderer } from '../../pixi/drawFloor'
import type { PintorDeParedes } from '../../pixi/paredesDesenhadas'
import type { AnimadorDePortas } from '../../pixi/animadorDePortas'
import { createRegionsRenderer, type RegionLayers } from '../../pixi/drawRegions'
import type { RelevoRenderer } from '../../pixi/drawRelevo'
import type { DesenhoDoBarranco } from '../../pixi/drawBarranco'
import type { DesenhoDoAbismo } from '../../pixi/drawAbismo'
import type { TexturasRenderer } from '../../pixi/drawTexturas'
import type { PinturaDeCima } from '../../pixi/pinturaDeCima'
import type { TerrenoDoChao } from '../../pixi/terrenoDoChao'
import type { AguaDoMapa } from '../../pixi/aguaDoMapa'
import type { AreiaDoFundoNoMapa } from '../../pixi/areiaDoFundoNoMapa'
import type { CachoeirasDaCena } from '../../pixi/cachoeiraDoMapa'
import type { CarimbosComCopas } from '../../pixi/copas/carimbosComCopas'
import type { PocasNaCena } from './pocasNaCena'
import type { ClimaNaCena } from './climaNaCena'
import type { PartesDoVisualNovo } from './visualNovoNaCena'
import type { PlataformasNaCena } from './plataformasNaCena'
import type { GasPintadoNaCena } from './gasPintadoNaCena'
import type { NomesDosLugaresRenderer } from '../../pixi/drawNomesDosLugares'
import type { LugarComNome } from '../../lib/nomesDosLugares'
import type { NuvensRenderer } from '../../pixi/drawNuvens'
import type { NeblinaRenderer } from '../../pixi/drawNeblina'
import type { AmbienteRenderer } from '../../pixi/drawAmbiente'
import type { ParticulasDoMapa } from '../../pixi/particulasDoMapa'
import { createLightsRenderer } from '../../pixi/drawLights'
import type { MapaDeLuz, Revisao } from '../../pixi/mapaDeLuz'
import type { MapaDePenumbra, OlhosEluzes, ParedeDaPenumbra } from '../../pixi/mapaDePenumbra'
import type { EscuroDeDentroNaCena } from './escuroDeDentroNaCena'
import type { DesenhoSobPedido } from '../../pixi/desenhoSobPedido'
import type { ChamasDasFogueiras } from '../../pixi/chamasDasFogueiras'
import type { FogosDoMapa } from '../../pixi/fogosDoMapa'
import type { EstrelasDosItens } from '../../pixi/estrelasDosItens'
import type { JudgeDoMapa } from '../../pixi/judgeDoMapa'
import type { PropLooksCount, PropLooksRenderer } from '../../pixi/drawPropLooks'
import type { EstatuasDeslizando } from '../estatuasDeslizando'
import type { PassagensAndando } from '../../pixi/passagens/passagensAndando'
import type { GradeDaBatalha } from '../../pixi/gradeDaBatalha'
import type { CampoDaBatalha } from '../../lib/batalha/marcasNoCampo'
import type { CampoNoJogador } from '../campoNoJogador'
import type { FiosDaBatalha } from '../../pixi/fiosDaBatalha'
import type { AlcanceDaBatalha } from '../../pixi/alcanceDaBatalha'
import type { AlcanceDoGolpe } from '../../pixi/alcanceDoGolpe'
import type { CamadaDasOndas } from '../camadaDasOndas'
import type { CalculoDoAlcance } from '../../lib/batalha/alcanceNoCampo'
import type { AurasNoMapa } from '../../pixi/auras/vistaDaAura'
import { createRoomNamesRenderer, type LabelObstacle } from '../../pixi/drawRoomNames'
import { createTextLabelsRenderer } from '../../pixi/drawTextLabels'
import { createDestinationsRenderer, createSignalsRenderer } from '../../pixi/drawSignals'
import type { LaserTrail } from '../../lib/laser'
import type { PlayerMeasureState } from '../playerMeasure'
import { criarNumerosDasCasas } from '../drawPlayerMeasure'
import type { CaminhosDaBatalha } from '../../lib/batalha/caminhoAndado'
import type { TokenGlides } from '../tokenGlide'
import type { EmbaixoDoCasco } from './embaixoDoCasco'
import type { TouchState, ZoomAnimation } from '../playerZoom'
import type { TokenTurns } from '../tokenTurn'
import type { EspelhoDaCamera } from '../espelhoDaCamera'
import type { LastSeenMemory } from '../lastSeen'
import type { ContentKey } from './chaoDoMapa'
import type { TokenView } from './fichas'
import type { GhostView } from './fantasma'

// `pointerId`: o dedo (ou mouse) dono do gesto. Com dois dedos na tela, o
// passo e o soltar do OUTRO dedo não mexem neste gesto.
export type Drag =
  // `startX`/`startY`: onde o gesto começou — se ele terminar sem andar, é um toque (porta), não um arrasto de câmera.
  // `canTap` falso: o dedo que sobrou de uma pinça. Arrasta a câmera, mas soltá-lo não abre porta nem pino.
  | { kind: 'pan'; pointerId: number; lastX: number; lastY: number; startX: number; startY: number; canTap: boolean }
  // `origin`: onde a ficha estava ao começar (de onde se contam os quadrados);
  // `reach`: contorno do alcance em px de mundo, calculado uma vez por gesto
  // (`null` na cena sem passo máximo); `label`: "N quadrados" ou nada.
  // `screenStart`/`screenLast`: o dedo em px de TELA — soltar sem andar em cima de um pino é toque no pino, não arrasto.
  // `screenX`/`screenY`: onde o dedo está agora — a borda rola o mapa com o dedo parado, e a ficha
  // continua sob ele. `edgeArmed`: o dedo já andou mais que a tremida de um toque (pegar a ficha que
  // está na faixa da borda não rola nada). `edgeAt`: quadro anterior da rolagem; `null` = nenhum ainda.
  | {
      kind: 'token'
      pointerId: number
      tokenId: string
      offsetX: number
      offsetY: number
      x: number
      y: number
      origin: Point
      reach: Point[] | null
      label: string | null
      /** MODO BATALHA (B6): o caminho da prévia (centros das casas, px de mundo), ou por onde o carro andou na mão dela; `null` = a reta. */
      caminho: Point[] | null
      /** MODO BATALHA: a casa pedida da última prévia — a conta só refaz quando o dedo muda de casa. */
      previaChave: string | null
      /** QUEM DIRIGE, fora da batalha: o carro anda atrás da mão, e `x`/`y` são o meio dele. Ausente = a ficha comum. */
      volante?: VolanteNaMao
      /** O mesmo, no veículo de disco: por onde a mão o levou (`guardarCaminhoDoDisco`). */
      caminhoDoDisco?: Point[]
      /** As paradas que ela pousou no meio do arrasto (22/12/2026, item 30), na ordem, px de mundo. Ausente = arrasto direto. */
      paradas?: Point[]
      screenStart: Point
      screenLast: Point
      startX: number
      startY: number
      screenX: number
      screenY: number
      edgeArmed: boolean
      edgeAt: number | null
    }
  // Régua do jogador: o ponto vive em `scene.measure`, aqui só se marca que o gesto é dela.
  // `before`: a medida de antes do toque, que volta se o toque virar pinça.
  | { kind: 'measure'; pointerId: number; before: PlayerMeasureState }
  // Laser do jogador: o rastro vive em `scene.ownLaser`.
  | { kind: 'laser'; pointerId: number }

/** As partes do visual novo de 22/12/2026 (sombras, bordas, áreas, vídeos...) moram em `visualNovoNaCena.ts`. */
export interface Scene extends PartesDoVisualNovo {
  app: Application
  /** O10: o desenho só quando algo muda (`pixi/desenhoSobPedido.ts`); quem anima usa o `relogio` dele. */
  desenho: DesenhoSobPedido
  /** QUADRO PELA METADE (0.6.32): a camada que lançou no desenho volta na próxima mudança. */
  quadro: { liberar(): void }
  world: Container
  /** A cor do mapa e, por cima dela, a imagem do mestre (`fundoNaCena.ts`). */
  faixaDoFundo: Container
  mapBackground: Graphics
  grid: Graphics
  /** Silhueta do piso: a grade do jogador só existe dentro dele. */
  gridMask: Graphics
  lastGridKey: string | null
  /**
   * Máscara da grade (`gridMaskChanged`), parte a parte: paredes e salas atrás
   * do portão por referência, e o enquadramento (render fiel e tamanho, ou a
   * chave do chão recortado) comparado item a item.
   */
  gridMaskWalls: ContentKey
  gridMaskRegions: ContentKey
  gridMaskFrame: readonly unknown[] | null
  raster: Sprite
  floor: Graphics
  /** Desenhado (F1b): o piso que pega a cor do chão, logo acima do chão chapado (`pisoDesenhado.ts`). */
  pisoDoChao: CamadaDePiso
  /** O mapa e o cache que o piso das salas usa (`createRegionsRenderer`, opção `piso`); `null` = fora do Desenhado. */
  pisoDaCena: { contexto: ContextoDoPiso | null }
  mapLines: Graphics
  lastFloorKey: string | null
  floorRenderer: ReturnType<typeof createFloorRenderer>
  /** Fundo das salas por baixo dos desenhos, borda por cima deles. */
  regionLayers: RegionLayers
  regionsRenderer: ReturnType<typeof createRegionsRenderer>
  /** PERIGO QUE SE ALASTRA: fogo, água e cinza das salas que o jogador vê agora. */
  perigos: Graphics
  perigosKey: ContentKey
  /** Desenhos do botão Desenho (sob a borda das salas). */
  drawings: Graphics
  /** Caminhos (por cima da borda das salas): o traço chapado e, no Desenhado, a trilha do pacote (`caminhoDesenhado.ts`). */
  paths: Container
  caminhos: CaminhosDesenhados
  stairs: Graphics
  drawingsKey: ContentKey
  /** Escadas dependem do zoom e da resolução (linha central alinhada ao pixel). */
  lastStairsKey: string | null
  /**
   * Móveis e objetos como SILHUETA chapada (`pixi/drawPropSilhouettes.ts`): o
   * recorte do mestre só manda a geometria do objeto que o jogador enxerga
   * agora. O contorno tem espessura em px de tela: a chave inclui zoom e resolução.
   */
  props: Graphics
  lastPropsKey: string | null
  propsCount: number
  /**
   * A CHAMA DAS FOGUEIRAS (`pixi/chamasDasFogueiras.ts`): uma camada logo acima
   * das silhuetas, dos mesmos objetos que elas (já recortados pela visão). O
   * relógio só roda com fogueira na vista e movimento normal.
   */
  chamas: ChamasDasFogueiras
  chamasCamada: Container
  /**
   * OBJETO COM RÓTULO OU IMAGEM (`pixi/drawPropLooks.ts`): a cópia pequena da
   * imagem fica logo acima da silhueta (e abaixo da parede, pela mesma razão
   * dela); o rótulo, junto dos nomes de sala, obedece a "Mostrar nomes".
   */
  propImages: Container
  propLabels: Container
  propLooksRenderer: PropLooksRenderer
  propLooksCount: PropLooksCount
  /**
   * OBJETO PRESO NA PAREDE (decisão 20 do mestre, achado N4 da caça de
   * 12/11/2026): o móvel com o centro a até meia espessura + 3 px de uma parede
   * do pacote (`lib/faixasDaParede.ts`) sai deste container, por cima das
   * paredes e sob a névoa, com silhueta, chama, imagem e rótulo próprios. Fora
   * da lista de camadas (faixa fixa): a opacidade de camada não chega aqui.
   */
  /** ESTÁTUAS NO MAPA: a empurrada desliza num nó próprio até a casa nova (`player/estatuasDeslizando.ts`). */
  estatuasDeslizando: EstatuasDeslizando
  /** A GRADE E A PORTA QUE ANDAM (26/12/2026): a folha num nó por cima da peça até chegar. */
  passagensAndando: PassagensAndando
  naParede: {
    silhuetas: Graphics
    chamasNo: Container
    chamas: ChamasDasFogueiras
    imagens: Container
    rotulos: Container
    looks: PropLooksRenderer
    /** Os ids presos, pelo pacote de objetos, de paredes, pelas camadas e pela grade. */
    presos: { props: readonly Prop[]; walls: readonly Wall[]; hidden: MapData['hiddenLayers']; grid: number; ids: ReadonlySet<string> } | null
  }
  /** OBJETO QUE PASSA DA BORDA DO MAPA (09/12/2026): as faixas dos móveis recortadas no retângulo do mapa (`recorteDosMoveis.ts`). */
  recorteDosMoveis: RecorteDosMoveis
  /**
   * CONSTRUÇÕES (12/11/2026, decisão do mestre: "como o telhado da casa"): a construção que chegou no pacote (vista
   * por uma ponta do contorno, ou lembrada) sai inteira deste container, ACIMA da névoa e abaixo dos telhados
   * (`lib/camadas/ordem.ts`, faixa `construcoes`). A que tapa a visão fica dentro da própria sombra: sob a névoa
   * ela seria um buraco preto. Fora da lista de camadas (faixa fixa).
   */
  construcoes: {
    silhuetas: Graphics
    imagens: Container
    rotulos: Container
    looks: PropLooksRenderer
    /**
     * As construções com ficha atrás na 3/4 (F4, `lib/mobilia/construcaoComFichaAtras.ts`): o mesmo trio num
     * container por cima das outras, meio transparente por um filtro só (o desenho inteiro some junto, sem
     * mostrar as próprias partes umas através das outras).
     */
    atras: {
      silhuetas: Graphics
      imagens: Container
      rotulos: Container
      looks: PropLooksRenderer
    }
  }
  /** Chama e imagem/rótulo de móvel por nó da pilha: o de hoje no container de hoje, o de um nó criado nasce na primeira pintura. */
  chamasPorNo: PorNo<Container, ChamasDasFogueiras>
  looksPorNo: PorNo<Container, PropLooksRenderer>
  /** CAMADAS (fatia 4b): um renderer por nó da pilha (o de hoje é o do container de hoje). */
  luzesPorNo: PorNo<Container, ReturnType<typeof createLightsRenderer>>
  pinosPorNo: PorNo<Container, ReturnType<typeof createPinsRenderer>>
  portasPorNo: PorNo<Container, AnimadorDePortas>
  /** As paredes por nó: o Atual ou a alvenaria Desenhada (`paredesDesenhadas.ts`, F4b). */
  paredesPorNo: PorNo<Container, PintorDeParedes>
  portasNoTelhadoPorNo: PorNo<Container, AnimadorDePortas>
  /** A PILHA DE CAMADAS (`pilhaDoJogador.ts`): a lista de camadas do jogador, dentro de cada zona da névoa. */
  pilha: Pilha<Container>
  paresDoMapa: (map: MapData) => ParDeFaixa[]
  /** O que montou a pilha por último: mesmo mapa, ou mesma lista e mesmos pares, não replaneja. */
  entradaDaPilha: { map: MapData; camadas: MapData['camadasDoJogador']; pares: string } | null
  walls: Container
  /** Portas do mesmo renderer do editor (drawDoors.ts): trancada continua visível. */
  doors: Graphics
  /** PORTA ANIMADA: o mesmo animador do editor; repinta `doors` sozinho no relógio enquanto alguma porta anda. */
  animadorDePortas: AnimadorDePortas
  /** A visão da chamada anterior de `redrawWallsLayer`, desenhando ou não: o "antes" do som da porta. */
  visaoDasPortas: RegionPoint[][]
  /** Halo nas portas destrancadas que o token do jogador alcança (abaixo do desenho da porta). */
  doorHints: Graphics
  lastDoorHintsKey: string | null
  doorHintsCount: number
  /** Paredes e portas têm espessura em px de tela: a chave inclui zoom e resolução. */
  lastWallsKey: string | null
  /** Paredes que CHEGARAM (camadas visíveis): o que os e2e contam. */
  wallsCount: number
  /**
   * CENA GRANDE NO CELULAR (`playerCulling.ts`): só vira desenho a planta perto
   * da ficha e a que o jogador já viu; o resto está debaixo da névoa preta.
   */
  culler: PlayerCuller
  /** Paredes que viraram traço no Pixi depois do recorte de desenho. */
  wallsDrawn: number
  /** Peças de chão que entraram no contorno depois do recorte de desenho. */
  floorDrawn: number
  roomNames: Container
  roomNamesRenderer: ReturnType<typeof createRoomNamesRenderer>
  textLabels: Container
  textLabelsRenderer: ReturnType<typeof createTextLabelsRenderer>
  /**
   * RELEVO (`pixi/drawRelevo.ts`): gerado SÓ das regiões do recorte deste
   * jogador, sob a névoa como as salas, e ainda recortado pelo que ele conhece
   * (`knownMask`): a sombra de uma costa na névoa não escorre para o lado visto.
   */
  relevo: RelevoRenderer
  /** BARRANCO (`pixi/drawBarranco.ts`): só o que o recorte trouxe, sob a máscara do conhecido. */
  barranco: DesenhoDoBarranco
  /** ABISMO (`pixi/drawAbismo.ts`): só o que o recorte trouxe, no contêiner do barranco. */
  abismo: DesenhoDoAbismo
  /** CACHOEIRA (`pixi/cachoeiraDoMapa.ts`, 08/12/2026): só da água do recorte. A do abismo logo acima dele, no contêiner do barranco; a do relevo na faixa dela. */
  cachoeira: CachoeirasDaCena
  barrancoContainer: Container
  /**
   * TEXTURAS (`pixi/drawTexturas.ts`): pintadas SÓ dos passos do recorte deste
   * jogador (`texturasParaJogador`), sob a névoa como as salas e ainda
   * recortadas pelo que ele conhece, debaixo do relevo.
   */
  texturas: TexturasRenderer
  /** TERRENO DO CHÃO (`pixi/terrenoDoChao.ts`): as peças com material do recorte, acima das texturas e com a máscara do conhecido. */
  terreno: TerrenoDoChao
  /** A PINTURA DE CIMA (`pixi/pinturaDeCima.ts`): as pinceladas do recorte por cima do Chão com material e do piso da caverna. */
  pinturaDeCima: PinturaDeCima
  /**
   * ÁGUA (`pixi/aguaDoMapa.ts`): rios, lagos e mares só do recorte deste jogador
   * (`lib/agua/recorte.ts`). Viva onde ele vê agora; parada no que ele só lembra.
   */
  agua: AguaDoMapa
  /** AREIA NO MAR DO FUNDO (`pixi/areiaDoFundoNoMapa.ts`): só o pedaço do recorte dela, embaixo de todo o Chão. */
  areiaDoFundo: AreiaDoFundoNoMapa
  /** MODO BATALHA (B5): a grade de batalha, recortada à vista com folga (`pixi/gradeDaBatalha.ts`). */
  gradeDaBatalha: GradeDaBatalha
  /** L7 (MUR): a faixa da Muralha da batalha, sob a névoa (`pixi/drawZonas.ts`, `redrawMuralhas`). */
  muralhasDaBatalha: Container
  /** L7 (MUR): o que a Muralha desenhou por último (as Muralhas, a grade, o formato e o zoom): igual, nada é desenhado. */
  ultimasMuralhas: readonly unknown[] | null
  /**
   * BATALHA F1: o anel da ficha da vez — UM Graphics, que muda de ficha (filho
   * do wrapper dela) quando a vez anda. `vezDoAnel`: a ficha onde está agora
   * (`null` = escondido); `vezAnterior`: a vez do último desenho (`undefined`
   * antes do primeiro: abrir a tela com a vez andando não pulsa a chegada).
   */
  anelDaVez: Graphics
  /** CAMPO DE BATALHA: o lado, o tracejado de quem espera e os cantos do alvo (`campoNoJogador.ts`). */
  campo: CampoNoJogador
  /** CAMPO DE BATALHA: os fios entre fichas e as casas ao alcance, no chão da grade da batalha. */
  fios: FiosDaBatalha
  alcance: AlcanceDaBatalha
  /** Fase E do alcance: as casas do golpe na mira (a dele e, na fase D, as dos outros), acima do alcance de andar. */
  alcanceDoGolpe: AlcanceDoGolpe
  calcularAlcance: CalculoDoAlcance
  /** O que o chão da batalha desenhou por último: o zoom refaz o traço (px de tela) com isto. */
  chaoDaBatalha: { map: MapData; campo: CampoDaBatalha | null; casas: readonly { col: number; row: number }[] | null } | null
  vezDoAnel: string | null
  vezAnterior: string | null | undefined
  raioDoAnel: number
  pulsoDaVez: { start: number; tipo: 'chegada' | 'batida' } | null
  /** `performance.now()` da próxima batida enquanto a vez é a mesma. */
  proximaBatida: number
  /**
   * CARIMBOS (`pixi/drawCarimbos.ts`): SÓ os objetos do recorte deste jogador
   * (`carimbosParaJogador`: base no que ele conhece), sob a névoa e ainda
   * recortados pelo conhecido — a copa que passa da borda não aparece. As copas que cobrem o
   * mapa (item 20) vão na faixa `copasDoMapa`.
   */
  carimbos: CarimbosComCopas
  /** POÇAS DE LÍQUIDO (`pocasNaCena.ts`): só as do recorte dele, paradas. */
  pocas: PocasNaCena
  /** PLATAFORMAS (`plataformasNaCena.ts`): a do piso dela ou o vão, e a viagem andando. */
  plataformas: PlataformasNaCena
  /** GÁS PINTADO (`gasPintadoNaCena.ts`): só as casas do recorte dele, sob a máscara da visão de agora. */
  gasPintado: GasPintadoNaCena
  /**
   * NOMES DOS LUGARES (`pixi/drawNomesDosLugares.ts`): a pílula de cada região
   * com nome DESTE recorte, só se o ponto da haste já é conhecido. Acima da
   * névoa (a pílula flutua sobre o que ainda é preto, e o nome é de lugar
   * revelado), abaixo de bilhetes, pinos e fichas.
   */
  nomesDosLugares: NomesDosLugaresRenderer
  /** OBJETO FOGO (`pixi/fogosDoMapa.ts`): as chamas por cima dos telhados, dos objetos que o recorte deixou passar; só as da vista animam. */
  fogos: FogosDoMapa
  /** ESTRELA DO ITEM (`pixi/estrelasDosItens.ts`): o item que o mestre mostra como estrela, "algo brilha"; só as da vista animam. */
  estrelas: EstrelasDosItens
  /** BATALHA F3 (`pixi/judgeDoMapa.ts`): o Judge por cima das fichas e da névoa; só respira na vista e com batalha. */
  judge: JudgeDoMapa
  /**
   * NUVENS (`pixi/drawNuvens.ts`): as mesmas do mestre (tamanho do mapa e
   * relógio de parede), SOB a névoa: o preto opaco do nunca visto cobre o
   * retângulo do mapa, e a nuvem nunca sai dele, então ela só passa sobre o
   * que o jogador já conhece. Abaixo dos nomes, pinos e fichas.
   */
  nuvens: NuvensRenderer
  /**
   * NEBLINA (`pixi/drawNeblina.ts`): ACIMA da névoa e do mapa de luz (entre a
   * tinta e o contorno das fichas), para a bruma seguir à vista de noite e no
   * escuro. Só cobre; a pintada já chega cortada ao conhecido (`neblinaParaJogador`).
   */
  neblina: NeblinaRenderer
  /**
   * AMBIENTE (`pixi/drawAmbiente.ts`): chuva, neve, brasas, folhas, cinzas e fumaça, na
   * mesma camada da neblina (`juntarNeblinaEAmbiente`), logo acima dela.
   */
  ambiente: AmbienteRenderer
  /** O CLIMA (`climaNaCena.ts`): liga a neblina, o Ambiente e a ATMOSFERA ao recorte, com o som deles. */
  clima: ClimaNaCena
  /** PARTÍCULAS DA CENA (`pixi/particulasDoMapa.ts`): fumaça e brasas dos fogos, no palco logo acima do mundo. */
  particulas: ParticulasDoMapa
  /** As pílulas do último recorte, antes do filtro do conhecido: o pacote novo com a mesma assinatura reusa a lista. */
  lugaresKey: ContentKey
  lugares: LugarComNome[]
  /** Halos das luzes do mestre, recortados pelas paredes; sob a névoa. */
  lights: Container
  lightsRenderer: ReturnType<typeof createLightsRenderer>
  /** CHAVE DE REVISÃO dos halos (Luz L4b): no lugar do `JSON.stringify` de luzes, paredes e chão. */
  revisaoDasLuzes: Revisao
  lightsRev: number
  /** Halos escondidos: a tinta da tarde/noite está ligada e quem acende o mapa é o mapa de luz. */
  lightsSemHalo: boolean
  /** MAPA DE LUZ (Luz L4b): a tinta do período e a luz quente em multiply, por cima do mundo. */
  mapaDeLuz: MapaDeLuz
  revisaoDoMapaDeLuz: Revisao
  /** O que barra a luz, por revisão de paredes, chão e camadas (`obstaculosDasLuzes`). */
  revisaoDosObstaculos: Revisao
  obstaculosDasLuzes: { revisao: number; segmentos: Segment[] } | null
  /** Nunca visto: preto opaco fora de (explorado ∪ visão). */
  fogUnknown: Graphics
  knownMask: Graphics
  /** Explorado fora da visão: escurecido fora da visão. */
  fogDim: Graphics
  visionMask: Graphics
  lastExplored: Exploration | undefined
  /** TERRENO ALTO: o que ela lembra do piso de baixo, no último `redrawFog`. */
  lastExploradoDeBaixo: Exploration | undefined
  lastVision: RegionPoint[][] | null
  /** As paredes com textura do último `redrawFog`: lista nova (o recorte do desenho mudou) refaz as máscaras. */
  lastFogCorpos: readonly CorpoDaParede[] | null
  /** O corpo das paredes com textura do desenho, pela lista do recorte, camadas e grade (`corposDaNevoa`). */
  corposDaNevoa: { fonte: readonly Wall[]; hidden: MapData['hiddenLayers']; grid: number; corpos: CorpoDaParede[] } | null
  /**
   * PENUMBRA POR DENTRO (`pixi/mapaDePenumbra.ts`): o escuro macio no lugar do
   * véu preto. `null` no modo leve e sem WebGL2: vale a névoa de antes.
   */
  penumbra: MapaDePenumbra | null
  /** FUNDO NO LUGAR DO ESCURO: o nunca visto que está dentro continua escuro (`escuroDeDentroNaCena.ts`). */
  readonly escuroDeDentro: EscuroDeDentroNaCena
  /** Sobe a cada vez que `redrawFog` refaz as máscaras: a penumbra e o recorte das luzes refazem junto. */
  revisaoDaNevoa: number
  /** As paredes que barram a vista, para os traços brancos da penumbra (`paredesDaPenumbra`). */
  paredesDaPenumbra: { fonte: readonly Wall[]; hidden: MapData['hiddenLayers']; grid: number; paredes: ParedeDaPenumbra[] } | null
  /** QUEDA DO ALCANCE: os olhos e as luzes da penumbra, refeitos só quando a visão ou os olhares mudam (`separarOlhares`). */
  olharesDaPenumbra: { vision: RegionPoint[][]; olhares: readonly OlharDaVisao[] | undefined; separados: OlhosEluzes } | null
  /** CEGUEIRA: as ondas no chão, abaixo dos contornos lembrados e das fichas (`camadaDasOndas.ts`). */
  ondas: CamadaDasOndas
  exploredCells: number
  /** Pinos de ponto de interesse, acima da névoa: o jogador toca para ler o cartão. */
  pins: Container
  /** A PORTA DO VEÍCULO: os pinos com `doVeiculo`, por cima das fichas (o casco cobria o pino). O toque é por coordenada, como o dos outros. */
  portasDosVeiculos: Container
  pinsRenderer: ReturnType<typeof createPinsRenderer>
  /** OS PINOS NOVOS (`Pin.estilo`), por cima dos de antes, no mesmo nó. */
  pinosNovos: CamadaDePinos
  pinsKey: ContentKey
  /** BAÚ, CAIXA E BARRIL: o selo de latão nos que se abrem, na faixa dos pinos e só na visão de agora. */
  selosDosObjetos: SelosDosObjetos
  selosDosObjetosCount: number
  /** ZONA DE PERIGO (`pixi/gasDoPerigo.ts`): sob a névoa; a cor chapada e a sala vista de fora, recortadas pela visão atual (`hazardsMask`). */
  hazards: PerigosDasSalas
  /** A etiqueta da sala por cima do gás em que a ficha está (`gasNaCena.ts`). */
  nomesNoGas: NomesNoGas
  hazardsMask: Graphics
  /** O que o gás com cor diz à penumbra (`gasNaCena.ts`), memorizado pelos perigos e pelos olhares. */
  gasDaPenumbra: GasNaPenumbraMemo | null
  lastHazards: readonly PlayerHazard[] | null
  lastHazardsVision: RegionPoint[][] | null
  lastHazardsModo: string
  hazardsCount: number
  /** GATILHO DE ÁREA revelado: marca da área sob a névoa, sem máscara de visão (é anotação estática). */
  triggers: Graphics
  lastTriggers: readonly PlayerAreaTrigger[] | null
  triggersCount: number
  /** BILHETE NO LUGAR: bilhetes e setas de giz, logo abaixo dos pinos. */
  marks: Graphics
  marksKey: ContentKey
  /** DOCUMENTOS: o papel no chão (o recorte do host), no fundo da camada dos pinos. */
  papeis: Graphics
  papeisKey: ContentKey
  /** Fator de tamanho mínimo com que os pinos foram pintados por último (`pinSizeScale`). */
  pinsSizeScale: number
  /** Piso do pino reduzido com que os pinos foram pintados por último (`pinSizeFloor`). */
  pinsSizeFloor: number
  /** Zonas ocultas: preto opaco acima da névoa e abaixo dos tokens. */
  concealed: Graphics
  lastConcealed: RegionPoint[][] | null
  concealedCount: number
  /** Luz vista de longe (`pixi/drawFarLights.ts`): ponto aceso ACIMA da névoa; tamanho em px de tela. */
  farLights: Graphics
  lastFarLightsKey: string | null
  /** Telhado dos prédios de teto fechado, acima da névoa (`telhados` desenha nela). */
  roofs: Container
  /** Telhado dos prédios espiados pela porta aberta, recortado por `peekMask` (máscara inversa). */
  peekedRoofs: Container
  /** TELHADOS DESENHADOS: um Sprite por Sala de teto, com o fade de entrar e sair (`pixi/telhadosRenderer.ts`). */
  telhados: TelhadosRenderer
  /** A visão de quem espia: o buraco no telhado dos prédios espiados. */
  peekMask: Graphics
  lastRoofsKey: string | null
  roofsCount: number
  /** Máscara invertida do telhado: o cone pelo vão (`applyRoofCut`). */
  roofCut: Graphics
  lastRoofCut: RegionPoint[][] | null
  peekedRoofsCount: number
  /**
   * PORTA POR CIMA DO TELHADO: as portas de fora dos telhados à vista, acima
   * deles (`lib/telhado/portasDeFora.ts`). Graphics próprio, então animador
   * próprio: um animador guarda um Graphics só.
   */
  portasNoTelhado: Graphics
  animadorDasPortasNoTelhado: AnimadorDePortas
  lastPortasNoTelhadoKey: string | null
  /** Polígono de cada telhado da última olhada: o que está sumindo já saiu do pacote, e a porta dele segue por cima até o fim do fade. */
  tetosDasPortas: Map<string, readonly RegionPoint[]>
  /** O fade dos telhados andava no quadro anterior: o seguinte ainda refaz as portas (o telhado que acabou de sumir solta a dele). */
  portasNoTelhadoNoFade: boolean
  /**
   * FECHADURAS G3b: o selo da porta trancada acima da névoa e das fichas (faixa `selosDasPortas`,
   * `pixi/drawDoors.ts:drawSelosDasPortas`), menos o da porta debaixo de um telhado à vista. Repinta com as portas de
   * cima (`redrawPortasNoTelhado`), que já sabem os telhados à vista.
   */
  selosDasPortas: Graphics
  lastSelosDasPortasKey: string | null
  /** Contornos do último avistamento (`lastSeen.ts`): logo abaixo das fichas, sem toque. */
  lastSeen: Container
  lastSeenMemory: LastSeenMemory
  /** Do que os nomes das Salas desviam (fichas e contornos), no último desenho: o toque no nome usa a mesma lista. */
  obstaculosDosNomes: LabelObstacle[]
  /** Reaproveitada por id, como a da ficha: `Text` não se destrói durante a sessão. */
  ghostViews: Map<string, GhostView>
  lastSeenCount: number
  tokens: Container
  tokenViews: Map<string, TokenView>
  /** O contorno da ficha dela que está no chão embaixo de quem voa. */
  embaixoDoCasco: EmbaixoDoCasco
  /** Fichas deslizando do ponto antigo ao novo; o ticker as leva até lá. */
  tokenGlides: TokenGlides
  /** Bicos girando da frente antiga à nova (o mestre virou a ficha); o ticker os leva até lá. */
  tokenTurns: TokenTurns
  /** MAPA DE CONTINENTE: fichas à vista desenhadas como pino agora. Vazio = o ticker do pino não faz nada. */
  marcadores: Set<string>
  /** AURA DA FICHA: as auras acesas das fichas à vista (`pixi/auras/vistaDaAura.ts`), o mesmo desenho do mestre. */
  auras: AurasNoMapa
  camera: Camera
  /** TERRENO ALTO: a câmera repetida com a outra tela (`EspelhoDaCamera`); `null` = só desta tela. */
  espelho: { modo: 'publica' | 'segue'; espelho: EspelhoDaCamera } | null
  /** Escala para a qual grade, escadas e rótulos foram ajustados por último. */
  zoomScale: number
  /** Ajusta o que depende só do zoom (grade, escadas, rótulos); montado no setup. */
  onZoom: () => void
  /**
   * Mapa que a câmera já enquadrou (`null` = nenhum ainda). Por id, e não um
   * sim/não: o jogador que atravessa um pino de viagem recebe OUTRO mapa, de
   * outro tamanho, e a câmera do mapa de antes o deixaria olhando para o nada.
   */
  fittedMapId: string | null
  /**
   * Tamanho da tela da última vez que a câmera foi acertada a ele. Guardado
   * aqui, e não lido do `app.screen` antes do `resize`: no 'resize' da janela
   * o próprio Pixi já redimensionou (num quadro de animação) quando o
   * observador do container chega, e a diferença sumiria.
   */
  screenSize: Viewport
  /** Chave da chegada (`arrivalKey`) no último desenho; `null` = nenhum ainda, e a primeira cena não ganha véu. */
  arrivalKey: string | null
  drag: Drag | null
  /** Dedos na tela e a pinça (playerZoom.ts). Só toque: mouse e caneta são um ponteiro só. */
  touch: TouchState
  /** Degrau dos botões + e − ainda andando; `null` = parado. O ticker o leva até o fim. */
  zoomAnimation: ZoomAnimation | null
  /** Recentrar na própria ficha solta perto da borda (edgeFollow.ts); `null` = parado. */
  cameraGlide: CameraGlide | null
  /** Espaço de tela, acima do `world`: ondas e seta de borda com tamanho fixo. */
  signalsLayer: Container
  signalsRenderer: ReturnType<typeof createSignalsRenderer>
  /** Bandeirinhas "vamos para cá", no mesmo espaço de tela dos sinais, abaixo das ondas. */
  destinationsLayer: Container
  destinationsRenderer: ReturnType<typeof createDestinationsRenderer>
  /**
   * Régua do jogador, em espaço de tela como os sinais. O estado mora aqui (e
   * não no React) de propósito: o arrasto atualiza a cada pointermove, e
   * re-renderizar a tela inteira por passo do dedo é o custo que não se paga.
   */
  measureLayer: Graphics
  measure: PlayerMeasureState
  /** Última medida desenhada (pontos de tela + rótulo); igual = nada a repintar. */
  lastMeasureKey: string | null
  /** Última medida solta avisada por `onMeasureSettle` (pontos de mundo); `null` = nenhuma, `''` = nada avisado ainda. */
  lastSettledKey: string | null
  /** MODO BATALHA (B6): os números dos blocos nas casas da régua, logo acima dela. */
  numerosDaMedida: ReturnType<typeof criarNumerosDasCasas>
  /** COMPARTILHAR COM O MESTRE: a última medida avisada por `onMedidaMudou` (JSON); `''` = nada avisado ainda. */
  lastMedidaKey: string
  /** MODO BATALHA (B6): o caminho andado (o dele numerado, o dos colegas), em espaço de tela como a régua. */
  caminhosLayer: Graphics
  numerosDoCaminho: ReturnType<typeof criarNumerosDasCasas>
  /** Os caminhos e a câmera do último desenho; os mesmos = nada a repintar. */
  lastCaminhos: { caminhos: CaminhosDaBatalha | undefined; camera: string } | null
  /** Caminho de um colega, em espaço de tela como a régua (espessura fixa em qualquer zoom). */
  routeLayer: Graphics
  /** Último caminho desenhado (id + pontos de tela); igual = nada a repintar. */
  lastRouteKey: string | null
  /**
   * Rastro do PRÓPRIO laser, desenhado na hora (sem esperar a volta pela
   * rede). Mora aqui pela mesma razão da régua: muda a cada passo do dedo.
   */
  ownLaser: LaserTrail
  /**
   * Arrasto da própria ficha: trajeto, contorno do alcance e "N quadrados".
   * Camada própria (tela, como a régua), para o gesto nunca apagar a medida.
   */
  tokenDragLayer: Graphics
  /** Último arrasto desenhado; igual = nada a repintar. */
  lastTokenDragKey: string | null
  /** Resolução dos Text do mundo acompanhando o zoom (pixi/textResolution.ts). */
  textResolution: ReturnType<typeof createDebouncedTask>
  /** Pulso "você está aqui" (ownerMarker.ts), em espaço de TELA acima do mapa. */
  pulseLayer: Graphics
  /** Pulso em curso: qual ficha e desde quando (`performance.now()`); `null` = parado. */
  pulse: { tokenId: string; startedAt: number } | null
  /** MAPA LEMBRADO: o trecho que mudou desde a última visita pisca aqui, em espaço de TELA (`revisitPulse.ts`). */
  revisitLayer: Graphics
  /**
   * Piscar em curso: as áreas em px de MUNDO (a câmera pode andar durante o
   * piscar), a cena em que nasceram e desde quando; `null` = parado.
   */
  revisit: { areas: Bounds[]; mapId: string; startedAt: number; reducedMotion: boolean } | null
}
