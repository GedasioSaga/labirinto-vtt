/**
 * AS AÇÕES DA CENA, terceira parte de `MapStoreState` (ver `estado.ts`): os pisos,
 * as salas, os perigos, os pinos, os desafios, os papéis, as zonas ocultas, girar
 * e redimensionar, as escolhas da cena, o terreno (penhasco, barranco, textura,
 * água, neblina, ambiente, carimbos), as curvas, os arrastos ao vivo, o estilo
 * dos desenhos, abrir o mapa e o desfazer.
 */
import type { MapData, Token, FeitioDaParede, MaterialDaParede, MapScale, MeasurementMode, DrawingCap, DrawingDash, PinIcon, PinKind, RoomMeta, MovementRules, HazardKind, AreaTriggerKind, SceneFloor, NivelAlerta, TipoDePerigo, ParedesDoDesenho, TracoDePenhasco, RegionPoint as PontoDoMundo, Carimbo, Periodo, AmbienteDoPeriodo, NeblinaDoMapa, QuantidadeDeParticulas, EfeitoDoAmbiente } from '../../types/map'
import type { ModoDoBarulho } from '../../types/mapa/vida'
import type { TempestadeDeFerro } from '../../types/mapa/ambiente'
import type { FurtividadeDaCena } from '../../types/mapa/furtividade'
import type { LuzViva } from '../../types/mapa/luzViva'
import { type PatchDoDesafio } from '../../lib/desafios'
import type { Desafio, SomDaSala } from '../../types/map'
import type { OffFloor } from '../../lib/offFloor'
import type { Point } from '../../pixi/world'
import type { RoomCorner } from '../../lib/roomOps'
import type { Corner, ResizeModifiers } from '../../lib/objectTransform'
import type { RoomLabelStylePatch } from '../../lib/roomLabelStyle'
import { type RevealBrushMode } from '../../lib/concealBrush'
import * as mapFactory from '../../lib/mapFactory'
import type { MudancaDoTelhado, TelhadoPronto } from '../../lib/telhado/telhadoDaSala'
import { type EstiloVisual } from '../../lib/estiloDoMapa'
import { type AmarraDeEstado } from '../../lib/estadoDoMundo'
import { type IdDoAtalhoDaNoite, type PeriodoConfiguravel } from '../../lib/periodo'
import { type ConveyorSetting } from '../../lib/conveyors'
import type { OwnerVisionRadii } from '../../lib/imposedOccupancy'
import { type AlignEdge, type DistributeAxis } from '../../lib/alignDistribute'
import { type IgnoradosNoEndireitar } from '../../lib/endireitar'
import type { DocumentoNoMapa } from '../../documentos/tipos'
import type { Trilho } from '../../types/mapa/ferrovia'
import type { Abismo, AbismoPintado, Agua, BrilhoDoAbismo, BrilhoDoObjeto, CorteDaAgua, SomDoObjeto } from '../../types/map'
import { type ResultadoDoRisco } from '../../lib/penhasco'
import type { Casa } from '../../lib/batalha/area'
import type { AlturaDoPiso, BarrancoDoMapa, EscolhaDoTema } from '../../types/map'
import { type ResultadoDaTextura } from '../../lib/texturas'
import { type ResultadoDaNeblina } from '../../lib/neblina'
import { type AcertoNoTerreno } from '../../lib/terrenoNaSelecao'
import type { RespostaDaCidade } from '../../regras/cidade/noMapa'
import type { CasaPronta } from '../../regras/cidade/abrirCasa'
import type { CasaLeve, QuemMoraNoBairro } from '../../types/mapa/cidade'
import { type EfeitoDeParticula } from '../../lib/particulasDaCena'
import { type MudancaDoAmbiente } from '../../lib/ambiente'
import { type MudancaDoCarimbo, type ResultadoDoCarimbo } from '../../lib/carimbos'

/** Quanto o arrasto do conjunto já andou, antes e depois deste passo (px de mundo), e o mapa de quando ele começou. */
export interface AndadoNoArrasto {
  readonly antes: Point
  readonly depois: Point
  readonly doComeco: MapData
}

/** Um pedaço de uma pintura feita de várias pinceladas: o mesmo `gesto` seguido é um Ctrl+Z só. `id` = o dela, `<gesto>` ou `<gesto>~<sufixo>`. */
export interface ParteDaPintura {
  readonly gesto: string
  readonly id: string
}

/** CIDADE: em que passo do desfazer entra o resultado de um gesto do bairro. */
export interface ComoGuardar {
  /** Os gestos seguidos da mesma chave são um passo só. */
  readonly juntar?: string
  /** A pilha do desfazer como ficou no passo a que este gesto pertence (a borracha que tirou paredes e casas). Mudou: passo próprio. */
  readonly noPasso?: readonly MapData[]
  /** A tempestade que chega com a areia de ferro, se é ela que o gesto põe no mapa. */
  readonly tempestade?: TempestadeDeFerro
}

export interface AcoesDaCena {
  /**
   * PISOS NA MESMA CENA — o piso que o EDITOR mostra e em que ele constrói
   * (0 = térreo). Vista do mestre: não vai ao arquivo, não entra no desfazer,
   * não vai ao jogador. Tudo que um passo com histórico cria nasce neste piso
   * (`nascemNoPiso`); o canvas desenha e mira só nele (`mapaDoPiso`).
   */
  pisoAtivo: number
  /** Troca o piso em edição. A seleção sai: item de outro piso fica invisível, e Delete não apaga o que não se vê. */
  setPisoAtivo: (piso: number) => void
  /** "Levar ao piso" da seleção inteira (sala com paredes e sub-salas, ficha com a luz presa). Com histórico; o editor vai junto, com a seleção. */
  moverSelecaoAoPiso: (piso: number) => void
  /**
   * TERRENO ALTO: a "Altura" do piso `piso` sobre o de baixo (`MapData.alturaDosPisos`),
   * que borra e escurece a vista de baixo no editor e no jogador. Com histórico; a
   * mesma altura não gasta passo, e a média tira a entrada (`comAlturaDoPiso`).
   */
  definirAlturaDoPiso: (piso: number, altura: AlturaDoPiso) => void
  /**
   * TEMA DO AMBIENTE do andar da tela, o mesmo na barra dos andares e em
   * Configurar > Ambiente (`comTemaDoAndar`): com andares, o próprio do andar;
   * sem, o do mapa. Com histórico; `juntar` (o arrasto da força, da cor) emenda
   * os passos num Ctrl+Z só; a mesma escolha não gasta passo.
   */
  definirTemaDoAndar: (piso: number, tema: EscolhaDoTema | undefined, juntar?: string) => void
  /** "Usar em todos os andares": o tema do andar `piso` vira o do mapa e nenhum andar fica com o próprio. Com histórico. */
  usarTemaDoAndarEmTodos: (piso: number) => void
  setRoomName: (id: string, name: string) => void
  /** Arrasto do rótulo da Sala — SEM histórico, par de `commitDragHistory(before)`
   *  no pointerup, mesmo padrão de `resizeRoomCornerLive`. */
  setRoomLabelOffsetLive: (id: string, offset: { x: number; y: number }) => void
  /** A5 — "Jogadores veem o nome" (invertido: `true` esconde). Com histórico. */
  setRoomNameHiddenFromPlayers: (id: string, hidden: boolean) => void
  /** ESTILO DO TÍTULO — plaquinha, tamanho, cor e orientação do nome. Com
   *  histórico; arrastar o tamanho ou a cor vira um passo só de Ctrl+Z. */
  setRoomLabelStyle: (id: string, patch: RoomLabelStylePatch) => void
  /** TETO DE CONSTRUÇÃO — liga/desliga `RoomMeta.roof` da Sala, com histórico. */
  setRoomRoof: (id: string, roof: boolean) => void
  /** MODELO E COR DO TELHADO da Sala (`RoomMeta.modeloDoTeto` / `corDoTeto`), com histórico. */
  setRoomRoofStyle: (id: string, patch: mapFactory.RoomRoofStylePatch) => void
  /** CHAMINÉ do telhado da Sala (`RoomMeta.chamine`, Meio-Termo), com histórico. */
  definirChamine: (id: string, ligada: boolean) => void
  /** FORMA E ENFEITES DO TELHADO da Sala (`RoomMeta.telhado`), com histórico: arrastar a inclinação ou o beiral é um passo só de Ctrl+Z. */
  mudarTelhado: (id: string, mudanca: MudancaDoTelhado) => void
  /** Um telhado inteiro num passo só: os botões prontos e o Sortear. */
  vestirTelhado: (id: string, pronto: TelhadoPronto) => void
  /** Volta às quatro águas de telha, sem enfeite. */
  telhadoDeFabrica: (id: string) => void
  /** GRADE DE PRISÃO numa janela sem porta (`Wall.grade`, MT10). Com histórico; o que não muda nada não gasta entrada. */
  definirGrade: (id: string, ligada: boolean) => void
  /** FEITIO da parede no Desenhado (`Wall.feitio`): Pedra ou Linha, com os pedaços da mesma parede partida por porta. Com histórico; o que não muda nada não gasta entrada. */
  definirFeitioDaParede: (id: string, feitio: FeitioDaParede) => void
  /** TEXTURA da parede (`Wall.material`): o material, ou `null` para Só linhas, com os pedaços da mesma parede partida por porta. Com histórico; o que não muda nada não gasta entrada. */
  definirMaterialDaParede: (id: string, material: MaterialDaParede | null) => void
  /** VISTA DOS MÓVEIS da cena (`MapData.vistaDosMoveis`, Meio-Termo), com histórico; `undefined` = "de cima". Apaga as escolhas por objeto no mesmo passo do desfazer. */
  definirVistaDosMoveis: (vista: MapData['vistaDosMoveis']) => void
  /** VISTA 3/4 POR OBJETO (`Prop.mobiliaTresQuartos`): os móveis de `ids` em 3/4 ou de cima, num passo só do desfazer; o que não muda nada não gasta entrada. */
  definirTresQuartosDosMoveis: (ids: readonly string[], ligada: boolean) => void
  /** MANCHAS DO CHÃO da cena (`MapData.manchasDoChao`, Meio-Termo), com histórico; desligar tira o campo. */
  definirManchasDoChao: (ligadas: boolean) => void
  /** ESTILO DO MAPA da cena (`MapData.estiloVisual`: Atual, Simples ou Desenhado), com histórico; o Atual tira o campo. */
  definirEstiloVisual: (estilo: EstiloVisual) => void
  /** CÔMODO LEMBRADO — liga/desliga `RoomMeta.comodo` da Sala, com histórico (ligar desliga o teto). */
  setRoomComodo: (id: string, comodo: boolean) => void
  /** TEXTO DA SALA — "Ao entrar, o jogador lê" / "Nota do mestre". Com histórico, como `setRoomName`. */
  setRoomTexts: (id: string, patch: Partial<Pick<RoomMeta, 'textoAoEntrar' | 'notaDoMestre'>>) => void
  /** FACÇÃO — quem manda na Sala ou distrito (texto em branco tira). Com histórico, como `setRoomName`. */
  setRoomFaccao: (id: string, faccao: string) => void
  /** NÍVEL DE ALERTA da cena (calmo, atento, caçada). Com histórico; o mesmo nível não grava. */
  setSceneAlerta: (nivel: NivelAlerta) => void
  /** ZONA DE PERIGO — pinta a Sala com um perigo, troca ou limpa (`null`). Com histórico. */
  setRoomHazard: (roomId: string, kind: HazardKind | null) => void
  /** ZONA DE PERIGO — a cor da zona desta sala; `null` = a do perigo. Com histórico (o arrasto da cor vira um passo só). */
  setRoomHazardColor: (roomId: string, cor: string | null) => void
  /** ZONA DE PERIGO — "Avançar um passo" pelas portas abertas. Com histórico; nada muda = nada grava. */
  advanceHazard: (hazardId: string) => void
  /** PERIGO QUE SE ALASTRA — fogo ou água novos presos à Sala (`lib/perigo.ts`). Com histórico. */
  porPerigoNaSala: (salaId: string, tipo: TipoDePerigo) => void
  /** Um passo do perigo pelas portas abertas. Com histórico: apertou sem querer, Ctrl+Z desfaz. */
  avancarPerigo: (perigoId: string) => void
  apagarPerigo: (perigoId: string) => void
  /** GATILHO DE ÁREA — marca a Região/Sala como armadilha/alarme, troca ou limpa (`null`). Com histórico. */
  setRegionTrigger: (regionId: string, kind: AreaTriggerKind | null) => void
  /** GATILHO DE ÁREA — "Mostrar aos jogadores". Com histórico; nada muda = nada grava. */
  setRegionTriggerRevealed: (regionId: string, revealed: boolean) => void
  /** SALA ESCURA — liga/desliga `RoomMeta.dark` da Sala, com histórico. */
  setRoomDark: (id: string, dark: boolean) => void
  /** VER ATRAVÉS DAS PAREDES — liga/desliga um dos dois interruptores da Sala, com histórico. */
  setRoomSeeThrough: (id: string, campo: mapFactory.VerAtravesDaSala, ligado: boolean) => void
  /** "Raio de visão aqui" da Sala; `null` volta ao raio do jogador. Com histórico. */
  setRoomVisionRadius: (id: string, raio: number | null) => void
  /** ESTEIRA — liga a esteira da Sala (direção e passo), troca ou desliga (`null`). Com histórico. */
  setRoomConveyor: (roomId: string, setting: ConveyorSetting | null) => void
  /**
   * ESTEIRA — "Avançar esteiras": todas as esteiras da cena empurram as fichas. Com histórico; ninguém anda = nada grava.
   * `radii`: o raio que o host aplica a cada ficha com dono na sala aberta (`HostSession.tokenVisionRadii`); sem sala, omitir.
   */
  advanceConveyors: (radii?: OwnerVisionRadii) => void
  /** CABINE CONTÍNUA — liga o pino à próxima parada da cena, troca ou desliga (`null`). Com histórico. */
  setPinCabin: (pinId: string, targetId: string | null) => void
  /** A5 — "Oculto para jogadores" de Token/Região/Objeto/Escada/Desenho. Com histórico. */
  setItemSecret: (kind: mapFactory.SecretKind, id: string, secret: boolean) => void
  /** "Oculto para jogadores" EM LOTE: todos os itens da seleção que aceitam
   *  (`lib/batchSecret.ts`), num passo só do desfazer. Nada mudando, não
   *  gasta entrada de histórico. */
  setSelectionSecret: (secret: boolean) => void
  /** A5 — abre a zona no painel e limpa a seleção comum (`null` fecha). */
  /** Abre o pino no painel e limpa a seleção comum (`null` fecha). */
  setSelectedPin: (id: string | null) => void
  setPinKind: (kind: PinKind) => void
  setPinIcon: (icon: PinIcon | null) => void
  addPin: (pin: MapData['pins'][number]) => void
  /**
   * Troca a lista de pinos inteira num passo só do desfazer. É a ligação do
   * ATALHO NA MESMA CENA (`lib/pinTravel.ts`, `linkWithinScene`): os dois
   * lados da mão dupla moram neste mapa e entram e saem juntos no Ctrl+Z.
   * A mesma lista (mesma referência) não empilha nada.
   */
  replacePins: (pins: MapData['pins']) => void
  /**
   * Troca a lista de pinos SEM passo novo do desfazer: o acerto entra no passo
   * que acabou de ser empilhado. É o guardião da mão dupla
   * (`stores/adventureStore.ts`, `syncTravelLinks`) acertando o par de um
   * ATALHO NA MESMA CENA quando a origem é apagada, deixa de ser de viagem ou
   * é religada a outra cena: o Ctrl+Z desse gesto devolve os dois pinos
   * juntos, ligados como estavam. A mesma lista não muda nada.
   */
  settlePins: (pins: MapData['pins']) => void
  /** Com histórico. `destino` só muda o lado DESTA cena: o par da outra cena é
   *  mantido em dia por `stores/adventureStore.ts`, fora deste desfazer. */
  updatePin: (
    id: string,
    patch: Partial<Pick<MapData['pins'][number], 'kind' | 'icon' | 'semHaste' | 'cor' | 'escala' | 'description' | 'nome' | 'image' | 'locked' | 'destino' | 'passagem' | 'passe' | 'mudo' | 'motivo' | 'rotulo' | 'saidas' | 'item' | 'abreCom' | 'presoA' | 'portaLigada' | 'aguaLigada' | 'mudaOMundo' | 'minigame' | 'marco' | 'lerDePerto' | 'segredo' | 'colecao' | 'loja' | 'daVista' | 'transicao' | 'cenario'>>,
  ) => void
  /**
   * ALAVANCA: o mestre aciona pelo painel — a porta ligada abre ou fecha, com
   * histórico. Porta trancada ou alavanca solta: nada, nem entrada no desfazer.
   */
  pullLever: (pinId: string) => void
  /** Arrasto do pino — SEM histórico, par de `commitDragHistory(before)` no
   *  pointerup, mesmo padrão de `moveTokenLive`/`movePropLive`. */
  movePinLive: (id: string, x: number, y: number) => void
  removePin: (id: string) => void
  /** DESAFIOS (minigames fora do pino, página Jogos): criar, mudar e apagar, com Ctrl+Z. */
  addDesafio: (desafio: Desafio) => void
  /** `chave`: mudanças seguidas com a mesma chave (o deslizante do "Tamanho" do selo) viram UM passo do Ctrl+Z. */
  updateDesafio: (id: string, patch: PatchDoDesafio, chave?: string) => void
  /** Arrasto do selo no mapa (mover e o canto do tamanho) — SEM histórico, par de `commitDragHistory(antes)` no pointerup. */
  mudarDesafioLive: (id: string, patch: PatchDoDesafio) => void
  removeDesafio: (id: string) => void
  /** PUZZLE DO BARCO: a melhoria que entra ou sai do barco do mapa, e a troca de barco. Um passo do Ctrl+Z (`puzzles/barco/noMapa.ts`). */
  mudarBarcoDoPuzzle: (mudar: (map: MapData) => MapData) => void
  /** PINOS NOVOS: qualquer mudança deles, um passo do desfazer; a mesma `chave` seguida (digitar, arrastar) junta tudo num passo só. */
  mudarPinosNoMapa: (mudar: (map: MapData) => MapData, chave?: string) => void
  /** DOCUMENTOS (o papel no chão, página Documentos): pôr, mudar e tirar, com Ctrl+Z (`documentos/noMapa.ts`). */
  addPapelNoMapa: (papel: DocumentoNoMapa) => void
  /** `chave`: mudanças seguidas com a mesma chave (o deslizante do "Tamanho") viram UM passo do Ctrl+Z. */
  mudarPapelNoMapa: (id: string, mudar: (papel: DocumentoNoMapa) => DocumentoNoMapa, chave?: string) => void
  /** Arrasto do papel no mapa (mover e o canto do tamanho) — SEM histórico, par de `commitDragHistory(antes)` no pointerup. */
  mudarPapelNoMapaLive: (id: string, mudar: (papel: DocumentoNoMapa) => DocumentoNoMapa) => void
  removePapelNoMapa: (id: string) => void
  setSelectedConcealZone: (id: string | null) => void
  addConcealZone: (zone: MapData['concealZones'][number]) => void
  updateConcealZone: (id: string, patch: Partial<Pick<MapData['concealZones'][number], 'name' | 'revealed'>>) => void
  removeConcealZone: (id: string) => void
  /**
   * ESTADO DO MUNDO — "Depende do estado" do painel: grava a regra na porta,
   * no pino, na zona ou na luz e já põe o elemento no efeito de `valorAtual`
   * (`null` = estado sem valor conhecido, só grava a regra). Com histórico:
   * amarrar é edição do mestre, desfaz com Ctrl+Z. Quem sabe o valor atual é
   * `useAdventureStore.amarrarAoEstado`, que chama esta.
   */
  amarrarAoEstado: (amarra: AmarraDeEstado, valorAtual: string | null) => void
  /**
   * Um traço inteiro do Pincel de revelar, num Ctrl+Z só. Devolve se o traço
   * passou por alguma zona oculta ativa (o chamador avisa quando não passou).
   * Traço que não muda nada não gasta entrada de histórico.
   */
  paintRevealBrush: (stroke: Point[], radius: number, mode: RevealBrushMode) => boolean
  /** O mesmo, com uma área fechada no lugar do traço; `'grande'` = passa do que dá para guardar, e nada mudou. */
  paintRevealArea: (ring: Point[], mode: RevealBrushMode) => boolean | 'grande'
  /** SOMAR E TIRAR com o pincel: a zona fica com o primeiro pedaço, e cada um dos outros vira outra zona igual a ela. Um Ctrl+Z só. */
  mudarFormaDaZona: (id: string, pedacos: Point[][]) => void
  resizeRoomDimensions: (id: string, wPx: number, hPx: number) => void
  /** Variante "live" do resize por canto — SEM histórico, aplica direto no
   *  `map` a cada pointermove do arrasto. Par de `commitDragHistory(before)`
   *  no pointerup, mesmo padrão de `updateLightRadiusLive`. */
  resizeRoomCornerLive: (id: string, corner: RoomCorner, x: number, y: number, passo?: number) => void
  /** No soltar da alça de canto, sem histórico: as paredes e o quintal da planta vão ao contorno novo (`before` = o mapa de antes do gesto). */
  plantaNoTamanhoNovoLive: (before: MapData, id: string) => void
  /** Alça de ponta da porta (`mapFactory.resizeDoorEnd`), SEM histórico: par de
   *  `commitDragHistory(before)` no pointerup (`pixi/doorEndGesture.ts`). */
  resizeDoorEndLive: (wallId: string, ponta: 0 | 1, x: number, y: number, passo?: number) => void
  /** Esc no meio de um gesto que só mexe em paredes: as paredes voltam às de `before`, SEM histórico. */
  restoreWallsLive: (before: MapData) => void
  /**
   * GIRAR SALA — os botões −90°/+90° do painel. Gira a Sala e as sub-salas
   * `degrees` graus (positivo = horário) em torno do centro dela, COM
   * histórico: um Ctrl+Z desfaz. Recalcula a sala de fora e a ordem dos
   * cantos na mesma entrada. Giro nulo ou id que não é Sala: nada, nem
   * entrada de histórico.
   */
  rotateRoom: (id: string, degrees: number) => void
  /** O campo "Rotação": leva a Sala ao ângulo `degrees` girando pela diferença. */
  setRoomRotation: (id: string, degrees: number) => void
  /**
   * Arrasto da alça de girar — SEM histórico: gira a sala MAIS `degrees` graus
   * sobre o mapa de agora, como `resizeRoomCornerLive` e `moveRegionLive`.
   * Sobre o mapa de agora, e não refeito a partir do mapa do pointerdown: numa
   * sessão em rede a ficha que o jogador anda no meio do arrasto chega por
   * `setTokenPosition`, e refazer a partir do mapa velho a apagaria. O pivô
   * não anda (o centróide de área girado é o próprio centróide). Par de
   * `finishRoomRotationLive(before, id)` + `commitDragHistory(before)` no pointerup.
   */
  rotateRoomLive: (id: string, degrees: number) => void
  /** Fecha o arrasto de giro: sala de fora e ordem dos cantos, uma vez só. SEM histórico. */
  finishRoomRotationLive: (before: MapData, id: string) => void
  /** Giro do OBJETO ao vivo, pela alça (`pixi/roomRotateGesture.ts`): SEM histórico, par de
   *  `commitDragHistory(before)` no pointerup. `undefined` tira o campo (o Esc devolve o de antes).
   *  Com `antes` (o mapa do pointerdown), o que estava em cima do móvel gira junto; sem ele, só o objeto. */
  setPropRotationLive: (id: string, rotation: number | undefined, antes?: MapData) => void
  /**
   * Variantes "live" de resize por canto (B3, bug3 "mover e redimensionar"),
   * para os kinds que não tinham resize algum antes desta fase: Drawing
   * rect/ellipse/polygon e Prop — SEM histórico, par de `commitDragHistory`
   * no pointerup, mesmo padrão de `resizeRoomCornerLive` acima. Geometria em
   * `lib/objectTransform.ts` (agente B3); esta ação só aplica no `map`.
   */
  /** `modifiers` (Onda 3, item 17): Shift preserva a proporção original,
   *  Alt redimensiona a partir do centro — ver `lib/objectTransform.ts`. */
  resizeDrawingCornerLive: (drawingId: string, corner: Corner, x: number, y: number, modifiers: ResizeModifiers) => void
  /** Com `antes` (o mapa do pointerdown), o que estava em cima do móvel acompanha o tamanho novo, sem passar da beira. */
  resizePropCornerLive: (propId: string, corner: Corner, x: number, y: number, modifiers: ResizeModifiers, antes?: MapData) => void
  /**
   * Onda 3, item 18 — variante "live" do raio de um Drawing 'circle' (alça
   * de raio nova, `pixi/drawEditHandles.ts`), mesmo padrão SEM histórico de
   * `updateLightRadiusLive`. Par de `commitDragHistory` no pointerup.
   */
  resizeCircleDrawingRadiusLive: (drawingId: string, x: number, y: number) => void
  /**
   * Patch "live" (sem histórico) de Token, restrito a `size` — par do resize
   * por canto de Token (B3): Token é sempre círculo centrado em (x,y), então
   * redimensionar por canto só muda o multiplicador `size`, nunca posição.
   * Mesmo padrão inline de `updateLightRadiusLive`/`updateToken` acima: sem
   * função em mapFactory.ts porque é merge direto, sem lógica adicional.
   */
  updateTokenLive: (id: string, patch: Partial<Pick<Token, 'size'>>) => void
  setMapScale: (scale: MapScale) => void
  setMeasurementMode: (mode: MeasurementMode) => void
  /** Passo máximo e ocupação das fichas dos jogadores na cena aberta; `undefined` = livre. */
  setMovementRules: (movement: MovementRules | undefined) => void
  /** MAPA-MUNDI: o grupo anda como uma caravana só, que o mestre move (`lib/caravan.ts`). Com desfazer. */
  setWorldMap: (worldMap: boolean) => void
  /** "Tipo de mapa" da cena aberta: Continente desenha a ficha de jogador como pino; Normal tira a caravana junto. Com desfazer. */
  setTipoDeMapa: (tipo: mapFactory.TipoDeMapa) => void
  /** Chave "Relevo" da cena aberta (`lib/relevo.ts`): luz, sombra no mar e nas fronteiras. Com desfazer. */
  setRelevo: (ligado: boolean) => void
  /** Chave "Nomes dos lugares" da cena aberta (`lib/nomesDosLugares.ts`): o nome de cada região numa pílula. Com desfazer. */
  setNomesDosLugares: (ligado: boolean) => void
  /** Chave "Nuvens" da cena aberta (`lib/nuvens.ts`): nuvens finas passando, com a sombra no chão. Com desfazer. */
  setNuvens: (ligado: boolean) => void
  /** Chave "Clicar para andar" da cena aberta (`lib/cliqueParaAndar.ts`): o jogador clica no chão e a ficha anda. Com desfazer. */
  setCliqueParaAndar: (ligado: boolean) => void
  /** R3.3: "NPCs reagem nesta cena", da ficha Ruído da Mesa, na cena aberta (`lib/vida/ruidoDoMestre.ts`): Não, Me avisa ou Ouvem. Com desfazer. */
  setRuidoDaCena: (modo: ModoDoBarulho) => void
  /** R5.1: Cena › Furtividade da cena aberta (`types/mapa/furtividade.ts`), com desfazer; `typingKey` junta o arrasto de um campo num passo só. */
  setFurtividadeDaCena: (f: FurtividadeDaCena, typingKey?: string) => void
  /**
   * PENHASCO (`lib/penhasco.ts`): solta um risco do pincel. Um risco é UM passo
   * no desfazer; risco que não muda nada (sem costa debaixo, borracha no
   * vazio) não vira passo e devolve o motivo para a tela dizer.
   */
  riscarPenhasco: (traco: Omit<TracoDePenhasco, 'id'>) => ResultadoDoRisco
  /** Tira todos os riscos de penhasco da cena aberta. Com desfazer. */
  apagarTodosOsPenhascos: () => void
  /**
   * BARRANCO (`lib/barranco.ts`): troca o barranco da cena aberta num passo do
   * desfazer (risco, área, rampa, virar, altura, apagar). `mudar` recebe o
   * barranco (ou um vazio na grade de agora) e o piso em edição; devolver o
   * MESMO barranco não gasta passo. `false` = nada mudou ou Terreno travado.
   */
  mudarBarranco: (mudar: (barranco: BarrancoDoMapa, piso: number) => BarrancoDoMapa) => boolean
  /**
   * ABISMO POR PINCEL (`lib/abismoPintado.ts`): troca os quadrados cavados da
   * cena aberta num passo do desfazer (um traço do pincel inteiro, ou apagar o
   * do piso). `mudar` recebe o abismo pintado (ou um vazio na grade de agora) e
   * o piso em edição; devolver o MESMO não gasta passo. `false` = nada mudou ou
   * Terreno travado.
   */
  mudarAbismoPintado: (mudar: (pintado: AbismoPintado, piso: number) => AbismoPintado) => boolean
  /**
   * TEXTURAS (`lib/texturas.ts`): solta uma pincelada do pincel ou da borracha.
   * Uma pincelada é UM passo no desfazer; a borracha onde não há textura não
   * vira passo e devolve o motivo para a tela dizer.
   */
  pintarTextura: (pincelada: { tipo: 'pincel'; textura: string; forca: number; raio: number; pontos: PontoDoMundo[] } | { tipo: 'borracha'; forca: number; raio: number; pontos: PontoDoMundo[] }, parte?: ParteDaPintura) => ResultadoDaTextura
  /**
   * Balde: enche com a textura escolhida a área fechada por paredes em volta do
   * ponto, ou a forma pintada debaixo dele (`alvoComParedes`,
   * `lib/baldeDeTextura.ts`). `esvaziar` (Alt + clique): tira a textura dessa
   * forma. Um passo no desfazer.
   */
  encherComTextura: (ponto: PontoDoMundo, esvaziar?: boolean) => ResultadoDaTextura
  /** Acrescenta uma textura importada (o ladrilho já reduzido) e a deixa escolhida. Com desfazer. Devolve o id. */
  importarTextura: (nome: string, imagem: string) => string
  /** Tira uma textura importada e o que ela pintava. Com desfazer. */
  removerTexturaImportada: (id: string) => void
  /** Tira tudo o que a ferramenta Texturas pintou na cena aberta (as importadas ficam na biblioteca). Com desfazer. */
  apagarTodasAsTexturas: () => void
  /** A pintura do piso em edição que está embaixo do Chão com material passa para cima dele (`lib/pinturaDeCima.ts`). Com desfazer. */
  trazerAPinturaParaCima: () => void
  /** ÁGUA (`lib/agua/`): põe um rio, lago ou mar no piso em edição. Com desfazer. */
  porAgua: (agua: Agua) => void
  /** ÁGUA: muda uma água (cor, tipo, largura, ajustes, nome, "Barra a passagem"). `juntar` junta o arrasto de um controle num passo só. */
  mudarAgua: (id: string, mudanca: Partial<Omit<Agua, 'id'>>, juntar?: string) => void
  /** ÁGUA: tira uma água. Com desfazer. */
  apagarAgua: (id: string) => void
  /** ABISMO (`lib/abismo.ts`): põe um abismo no piso em edição. A camada Terreno travada recusa. Com desfazer. */
  porAbismo: (abismo: Abismo) => void
  /** ABISMO: muda o brilho do fundo (`null` = sem brilho). Com desfazer. */
  mudarAbismo: (id: string, brilho: BrilhoDoAbismo | null) => void
  /** ABISMO: a boca com outra forma (Somar e Tirar). O primeiro pedaço fica com ele; cada um dos outros vira outro abismo igual. Um Ctrl+Z só. */
  mudarFormaDoAbismo: (id: string, pedacos: readonly PontoDoMundo[][]) => void
  /** ABISMO: tira um abismo. Com desfazer. */
  apagarAbismo: (id: string) => void
  /**
   * TRILHOS (28/12/2026): troca a lista de linhas (traçar, cortar, mover com as pontas ligadas), num passo do desfazer. `juntar` junta
   * os quadros de um arrasto. A camada Terreno travada recusa; passar dos tetos do arquivo recusa com aviso. `false` = nada mudou.
   */
  trocarTrilhos: (trocar: (trilhos: readonly Trilho[]) => Trilho[], juntar?: string) => boolean
  /** TRILHOS: muda uma linha (tipo, bitola, nome, oculta). `juntar` junta o arrasto de um controle num passo só. */
  mudarTrilho: (id: string, mudanca: Partial<Pick<Trilho, 'tipo' | 'bitola' | 'nome' | 'secret'>>, juntar?: string) => void
  /** CIDADE (28/12/2026): põe no mapa o resultado de um gesto do bairro (casas, quintais e ruas juntos), num passo do desfazer. `false` = nada mudou, ou a camada está travada. */
  porACidade: (resposta: RespostaDaCidade, como?: ComoGuardar) => boolean
  /** CIDADE PRONTA (P35): cada leva da obra (`stores/cidade/obra.ts`), no passo do desfazer de `noPasso`, ou num novo. `false` = a camada está travada. */
  mudarNaObra: (mudar: (map: MapData) => MapData, noPasso?: readonly MapData[]) => boolean
  /** Um gesto do Construtor de cidade (`stores/construtor/fazerNoConstrutor.ts`), num passo só; com o mesmo `juntar`, no passo que já está aberto. `false` = a camada está trancada. */
  porDoConstrutor: (mudar: (map: MapData) => MapData, juntar?: string) => boolean
  /** CIDADE: a casa que o mestre abriu (`stores/cidade/abrirCasa.ts`) troca o telhado pela sala, num passo só. `false` = ela já não está lá, ou a camada está travada. */
  porCasaAberta: (casa: CasaLeve, pronta: CasaPronta) => boolean
  /** CIDADE: cobre os cômodos de uma casa aberta com o telhado de novo, ou os mostra. Só o desenho do mestre muda. */
  fecharTelhadoDaCasa: (n: number, fechado: boolean) => void
  /** Destranca e abre a porta da rua da casa aberta `n`. Daí em diante a jogadora a vê como sala. Com histórico. */
  abrirPortaDaCasa: (n: number) => void
  /** A jogadora passa a ver a casa aberta `n` como sala, mesmo com a porta fechada. Com histórico. */
  mostrarCasa: (n: number) => void
  /** CIDADE: quanto as janelas e as lanternas acendem, de 0 (apagadas) a 1. Com histórico. */
  porLuzesDaCidade: (luzes: number, juntar?: string) => void
  /** Quanto as ruas da cidade acendem à tarde e à noite, de 0 a 1; 0 = nada guardado. */
  porRuasAcesas: (ruasAcesas: number, juntar?: string) => void
  /** CIDADE: quanto a tarde e a noite pintam a cena, de 0 (a tinta de sempre) a 1. Com histórico. */
  porCorDaHora: (corDaHora: number, juntar?: string) => void
  /** CIDADE: o nome do bairro, que só o mestre vê. Vazio = sem nome. */
  nomearBairro: (id: number, nome: string, juntar?: string) => void
  /** A zona da População que mora no bairro (P32); `null` = ninguém. Com desfazer. */
  mudarQuemMora: (id: number, quemMora: QuemMoraNoBairro | null, juntar?: string) => void
  /** TRILHOS: tira a linha inteira. Com desfazer. */
  apagarTrilho: (id: string) => void
  /**
   * BORRACHA GERAL NO TERRENO (Fase 4): tira o carimbo, a água ou o risco do
   * Barranco que a Borracha achou (`terrenoNoPonto`). O carimbo travado fica;
   * a camada travada barra com o aviso. Um passo no Ctrl+Z (a passada da
   * Borracha junta os seus num só).
   */
  apagarItemDoTerreno: (item: AcertoNoTerreno) => void
  /** NEBLINA (`lib/neblina.ts`): UMA pincelada do pincel de Neblina no piso em edição, um passo no desfazer (mesmo dividida em pedaços). */
  pintarNeblina: (pincelada: { tipo: 'pincel' | 'borracha'; forca: number; raio: number; pontos: PontoDoMundo[]; densidade?: number; cor?: string }, parte?: ParteDaPintura) => ResultadoDaNeblina
  /** Tira a neblina pintada do piso em edição (a chave do mapa inteiro fica). Com desfazer. */
  apagarTodaANeblinaPintada: () => void
  /**
   * A chave, a intensidade, a densidade e a cor da neblina do mapa inteiro (`cor` ausente fica a do mapa, `null` volta à de sempre).
   * `juntar`: o arrasto daquele controle vira um passo só no desfazer (cada controle o seu).
   */
  setNeblinaDoMapa: (neblina: Omit<NeblinaDoMapa, 'cor'> & { cor?: string | null }, juntar?: 'intensidade' | 'densidade' | 'cor') => void
  /** PARTÍCULAS DA CENA (`lib/particulasDaCena.ts`): a quantidade de um efeito (`null` = desligado). Com desfazer. */
  setParticulasDaCena: (efeito: EfeitoDeParticula, quantidade: QuantidadeDeParticulas | null) => void
  /**
   * AMBIENTE (`lib/ambiente.ts`): a chave do mapa inteiro, o vento e as opções.
   * `juntar`: o arrasto daquele controle vira um passo só no desfazer.
   */
  setAmbiente: (mudanca: MudancaDoAmbiente, juntar?: string) => void
  /** AMBIENTE: UMA pincelada do pincel do Ambiente (um efeito) no piso em edição, um passo no desfazer. */
  pintarAmbiente: (pincelada: { efeito: EfeitoDoAmbiente; tipo: 'pincel' | 'borracha'; forca: number; raio: number; pontos: PontoDoMundo[]; cor?: string }, parte?: ParteDaPintura) => ResultadoDaNeblina
  /** Tira o efeito pintado do piso em edição (a chave do mapa inteiro fica). Com desfazer. */
  apagarTodoOAmbientePintado: (efeito: EfeitoDoAmbiente) => void
  /**
   * CARIMBOS (`lib/carimbos.ts`): grava os objetos que UM gesto soltou (um
   * clique ou um spray inteiro) — um passo no desfazer. Acima do teto da cena
   * entra só o que cabe, e o resultado diz.
   */
  carimbar: (novos: readonly Carimbo[]) => ResultadoDoCarimbo
  /** Borracha: tira os objetos debaixo do caminho (`idsDebaixoDaBorracha`). Um passo no desfazer; no vazio, nada. */
  apagarCarimbos: (caminho: PontoDoMundo[], raio: number) => ResultadoDoCarimbo
  /** A borracha por forma: tira os objetos com a base dentro do contorno. */
  apagarCarimbosNaArea: (anel: readonly PontoDoMundo[]) => ResultadoDoCarimbo
  /** Acrescenta um carimbo importado (a imagem já reduzida) e o deixa escolhido. Com desfazer. Devolve o id. */
  importarCarimbo: (nome: string, imagem: string) => string
  /** Tira um carimbo importado e os objetos dele. Com desfazer. */
  removerCarimboImportado: (id: string) => void
  /** Tira todos os objetos da cena aberta (os importados ficam na biblioteca). Com desfazer. */
  apagarTodosOsCarimbos: () => void
  /**
   * CARIMBO EDITÁVEL (Fase 2): troca o tipo, o tamanho, o giro ou o cadeado de
   * um carimbo posto. Um passo no desfazer; `juntar` junta o arrasto de um
   * controle (o tamanho) num passo só. O travado só destrava; a camada
   * travada barra e avisa; o que já vale não vira passo.
   */
  mudarCarimbo: (id: string, mudanca: MudancaDoCarimbo, juntar?: string) => void
  /**
   * ALÇAS DO CARIMBO (16/11/2026): o tamanho e o giro do quadro de agora, SEM
   * histórico — o canto e a bolinha de girar fecham o arrasto inteiro com
   * `commitDragHistory`, e o Esc devolve o de antes por aqui mesmo. Quem pega
   * a alça já conferiu o cadeado e a camada; o travado continua não mudando.
   * O giro vem com o `giroLivre` do importado (a bolinha o liga; o Esc devolve o de antes).
   */
  mudarCarimboLive: (id: string, mudanca: Pick<MudancaDoCarimbo, 'tamanho' | 'giro' | 'giroLivre'>) => void
  /** TEXTO DE CHEGADA da cena aberta (`lib/arrivalText.ts`); vazio tira. Com desfazer; o mesmo texto não vira passo. */
  setArrivalText: (text: string) => void
  /** DIA/TARDE/NOITE: a cena aberta é externa e segue o período da sessão (`comCenaExterna`, `lib/periodo.ts`). Com desfazer. */
  setOutdoor: (outdoor: boolean) => void
  /**
   * AMBIENTE DA CENA (Luz L4c, painel da página Cena; funções puras em
   * `lib/periodo.ts`). Cada uma é UM passo de desfazer, e nada muda = nenhum
   * passo. `setAmbienteDaCena` com `typingKey` emenda os quadros do seletor
   * de cor nativo; `setAmbienteDaCenaLive` é o arrasto da força, SEM passo,
   * fechado pelo `commitDragHistory` do App (`liveSliderChange`).
   */
  setPeriodoFixo: (periodo: Periodo | undefined) => void
  setAmbienteDaCena: (periodo: PeriodoConfiguravel, patch: AmbienteDoPeriodo, typingKey?: string) => void
  setAmbienteDaCenaLive: (periodo: PeriodoConfiguravel, patch: AmbienteDoPeriodo) => void
  /** LUZ VIVA (`lib/luzViva.ts`, 22/12/2026): realce, brilho, janelas e anoitecer da cena. A `Live` é o arrasto, SEM passo, como a do ambiente. */
  setLuzViva: (parte: Partial<LuzViva>, typingKey?: string) => void
  setLuzVivaLive: (parte: Partial<LuzViva>) => void
  setVisaoDoPeriodo: (periodo: PeriodoConfiguravel, casas: number | undefined) => void
  aplicarAtalhoDaNoite: (id: IdDoAtalhoDaNoite) => void
  voltarAoPadraoDoPeriodo: (periodo: PeriodoConfiguravel) => void
  /** MAPA POR ANDARES: de que prédio a cena é andar, e o rótulo da aba do jogador. `undefined` = cena comum. Com desfazer. */
  setSceneFloor: (andar: SceneFloor | undefined) => void
  /** "Visão nesta cena" em quadrados; `undefined` = sem valor. Com histórico. */
  setSceneVisionCells: (cells: number | undefined) => void
  /** "Cena escura" (`MapData.dark`). Com histórico. */
  setSceneDark: (dark: boolean) => void
  /** "Fora do Chão" da cena aberta (`MapData.offFloor`, `lib/offFloor.ts`). Com histórico; escolher o que já vale não cria passo. */
  setSceneOffFloor: (offFloor: OffFloor) => void
  /** "Rostos só de perto: N casas" da cena; `null` desliga. Ver `mapFactory.setFaceRangeCells`. */
  setFaceRangeCells: (cells: number | null) => void
  /**
   * "Tamanho da ficha ao entrar" da cena aberta (`lib/tamanhoAoEntrar.ts`);
   * `undefined` = "Não mudar". Com histórico; escolher o que já vale não cria passo.
   */
  setTamanhoDaFichaAoEntrar: (tamanho: number | undefined) => void
  /** ARMADILHAS > Jumpscare (Configurações do mapa): `false` desliga o susto da cobra neste mapa. Com Ctrl+Z. */
  setJumpscareDoMapa: (ligado: boolean) => void
  /**
   * "Aplicar às fichas desta cena (N)": toda ficha da cena aberta no padrão
   * dela, num passo só do Ctrl+Z. Devolve quantas mudaram (0 = nada mudou,
   * nenhum passo).
   */
  aplicarTamanhoDaCenaAsFichas: () => number
  setScenarioLink: (value: string | null) => void
  setPropLinkedPath: (id: string, path: string | null) => void
  /** "Barra a passagem" do objeto, ou de vários num passo só (`Prop.barraPassagem`, `lib/obstaculosDeObjeto.ts`). Com histórico; escolher o que já vale não cria passo. */
  setPropBarraPassagem: (ids: string | readonly string[], barra: boolean) => void
  /** "Tapa a visão" da construção (`Prop.tapaVisao`, `lib/obstaculosDeObjeto.ts`). Com histórico; escolher o que já vale não cria passo. */
  setPropTapaVisao: (id: string, tapa: boolean) => void
  /** "Metálico" do objeto (`Prop.metalico`, `lib/metalDoMapa.ts`, L7g). Com histórico; escolher o que já vale não cria passo. */
  setPropMetalico: (id: string, metalico: boolean) => void
  /** A altura da muralha com andar, de 2 a 5 (`regras/muralha/altura.ts`): o chão embaixo dela sobe ou desce junto. Os passos seguidos viram um só. */
  setAlturaDaMuralha: (id: string, altura: number) => void
  /**
   * "Brilha" e "Faz som" do objeto (0.6.41, `lib/brilhoESomDoObjeto.ts`); `undefined` tira o campo. Com histórico;
   * escolher o que já vale não cria passo. `arrasto` é o nome do deslizante: o arrasto inteiro vira um passo só.
   */
  setPropBrilho: (id: string, brilho: BrilhoDoObjeto | undefined, arrasto?: string) => void
  /** COMPORTA (14/12/2026): o "Corta a água" (`undefined` tira). `arrasto`: o deslizante dos segundos vira um passo só do desfazer. */
  setPropCortaAgua: (id: string, corte: CorteDaAgua | undefined, arrasto?: string) => void
  /** Abrir ou fechar a comporta (menu e ficha): a versão do desenho e, na comporta de antes sem o campo, o "Corta a água" ligado, num passo só. */
  trocarComporta: (id: string, versao: 'aberta' | 'fechada') => void
  setPropSom: (id: string, som: SomDoObjeto | undefined, arrasto?: string) => void
  /** "Virar alarme": os dois de uma vez, em vermelho e no mesmo compasso. */
  setPropAlarme: (id: string) => void
  /** SOM PELA PORTA (ideia 7, `regras/somPelaPorta.ts`): o som da sala; `undefined` tira. */
  setRegionSom: (id: string, som: SomDaSala | undefined, arrasto?: string) => void
  updateCurvePoint: (drawingId: string, index: number, x: number, y: number) => void
  insertCurvePoint: (drawingId: string, afterIndex: number, x: number, y: number) => void
  removeCurvePoint: (drawingId: string, index: number) => void
  moveCurve: (drawingId: string, dx: number, dy: number) => void
  /**
   * Variantes "live" de updateCurvePoint/moveCurve: aplicam a mudança no
   * `map` SEM empurrar pra `past` — pensadas pro pointermove de um arrasto
   * de ponto/corpo de Curva, que dispara a cada micro-movimento do mouse.
   * Usar a versão com histórico aí faria cada pixel de arrasto virar uma
   * entrada de undo, exigindo dezenas de Ctrl+Z pra desfazer um gesto só.
   * Ver commitDragHistory abaixo pro outro lado do par.
   */
  updateCurvePointLive: (drawingId: string, index: number, x: number, y: number) => void
  moveCurveLive: (drawingId: string, dx: number, dy: number) => void
  /*
   * EDITAR O TRAÇO DO PINCEL E O POLÍGONO pelas alças de ponto-chave
   * (`lib/pontosChave.ts`). São as ÚNICAS portas por onde os pontos de um
   * `freehand`/`polygon` mudam numa edição de alça — quem precisa reagir a
   * isso (ex.: o que estiver preso ao desenho) escuta estas três.
   *
   * `keyIndex`/`afterKeyIndex` são índices em `pontosChaveDoDesenho(desenho)`,
   * não em `points`.
   */
  /** Arrasto de alça, SEM histórico: recalcula a partir do desenho em `base`
   *  (o mapa de quando o gesto começou). Par de `commitDragHistory` no pointerup. */
  updateDrawingKeyPointLive: (base: MapData, drawingId: string, keyIndex: number, x: number, y: number) => void
  /** Bolinha vazada: cria o ponto-chave no meio do trecho, COM histórico (um
   *  passo). Devolve o índice do ponto-chave novo, para o arrasto que segue
   *  (sem segundo passo), ou `null` quando o trecho não aceita. */
  insertDrawingKeyPoint: (drawingId: string, afterKeyIndex: number) => number | null
  /** Duplo clique na alça: tira o ponto-chave, COM histórico. `false` (e nenhum
   *  passo) quando não pode — mínimo de pontos-chave, âncora da fechadura. */
  removeDrawingKeyPoint: (drawingId: string, keyIndex: number) => boolean
  /**
   * Fecha um gesto de arrasto (drag) num único snapshot de undo: `before` é
   * o `map` capturado ANTES do gesto começar (no pointerdown), guardado numa
   * variável local do PixiCanvas. Chamado uma vez no pointerup/pointerupoutside,
   * empurra esse snapshot pro topo de `past` — não o estado atual, que já é o
   * resultado final do arrasto. Não faz nada se `before` for igual (mesma
   * referência) ao `map` atual, ou seja, o gesto não mudou nada de verdade
   * (ex.: clique sem arrasto real).
   *
   * Se um jogador mudou o mapa durante o gesto (`applyPlayerChange`), essas
   * mudanças são reaplicadas em `before` antes de ir pra `past` — desfazer o
   * arrasto do mestre não pode devolver a ficha do jogador. Gesto em que só o
   * jogador mexeu não vira passo de desfazer.
   */
  commitDragHistory: (before: MapData) => void
  /**
   * Mudança feita por um JOGADOR na cena aberta (chega pela ponte do host,
   * `net/playerChanges.ts`, já validada). Não cria passo de desfazer: o Ctrl+Z
   * do mestre desfaz só o que o mestre fez. `transform` também é reaplicado em
   * cada snapshot de `past`/`future` — o snapshot é o mapa inteiro, e sem isso
   * desfazer uma parede do mestre devolveria a ficha do jogador para onde
   * estava antes. `transform` precisa ser pura, valer para qualquer versão do
   * mapa (ex.: "ficha t1 vai para (x, y)") e devolver o próprio mapa quando
   * não muda nada.
   */
  applyPlayerChange: (transform: (map: MapData) => MapData) => void
  updateLinePoint: (drawingId: string, endpoint: 0 | 1, x: number, y: number) => void
  moveDrawing: (drawingId: string, dx: number, dy: number) => void
  /**
   * Variantes "live" de mover corpo (onda 1, item 3 do PLANO-REFINAMENTO.md)
   * — mesma assinatura de moveToken/moveProp/moveWall/moveRegion/moveStair/
   * moveDrawing, SEM histórico, para o pointermove do arrasto em
   * pixi/PixiCanvas.tsx. Par de commitDragHistory no pointerup/
   * pointerupoutside, mesmo padrão de updateCurvePointLive/moveCurveLive.
   */
  /**
   * `atravessar`: Ctrl segurado no arrasto do MESTRE (pedido de 10/11/2026) —
   * a ficha vai aonde o ponteiro a pôs, sem parede, porta nem barranco no
   * caminho, e a porta fechada não abre. Só o editor passa `true`; o jogador
   * nunca chega aqui (o pedido dele passa por `validateTokenMove` no host).
   */
  moveTokenLive: (id: string, targetX: number, targetY: number, atravessar?: boolean, muralha?: readonly Casa[]) => void
  /** O veículo com corpo solto pelo mestre acaba a curva no lugar, se couber virado. SEM histórico, par de `commitDragHistory`. */
  virarNoFimDoArrasto: (id: string, corda: PontoDoMundo) => void
  movePropLive: (id: string, x: number, y: number) => void
  /** Esc no meio de mover objeto: os objetos voltam aos de `before` (a cópia do Alt some), SEM
   *  histórico; a seleção perde o que deixou de existir. */
  cancelPropDragLive: (before: MapData) => void
  moveWallLive: (wallId: string, dx: number, dy: number) => void
  moveRegionLive: (regionId: string, dx: number, dy: number) => void
  moveStairLive: (id: string, dx: number, dy: number) => void
  moveDrawingLive: (drawingId: string, dx: number, dy: number) => void
  /**
   * Variantes "live" dos 3 sliders de propriedade (onda 1, item 4) — par de
   * commitDragHistory no fim do gesto (pointerup do arrasto no canvas, ou
   * debounce de inatividade no slider de App.tsx — ver comentário no
   * respectivo call site em App.tsx sobre por que não é pointerup real ali).
   */
  updateLightIntensityLive: (id: string, intensity: number) => void
  setDrawingFillAlphaLive: (id: string, fillAlpha: number) => void
  setRegionStrokeWidthForRegionLive: (id: string, strokeWidth: number) => void
  /**
   * Variante "live" de mover o CONJUNTO inteiro: aplica `lib/areaSelection.ts`
   * → `moveAreaSelection` (via `selectionToAreaSelection(selection)`) no
   * `map` SEM empurrar pra `past` — pointermove do arrasto do grupo (`mode
   * === 'dragging-area-selection'`, disparado só quando `selection.length >
   * 1`, ver PixiCanvas.tsx). Par de `commitDragHistory(before)` no
   * pointerup, mesmo padrão de `moveCurveLive`/`resizeRoomCornerLive`. Sem
   * efeito (`{}`) se a seleção estiver vazia. `andado`: quanto o arrasto já
   * andou ao todo — com ele a peça de chão de blocos acompanha o conjunto em
   * célula inteira, e o ramal do trilho segue preso nele
   * (`moverSelecaoNoArrasto`). `juntos`: os objetos que andam
   * o mesmo tanto sem estar escolhidos (`emCimaDosEscolhidos`), decididos no
   * começo do arrasto.
   */
  moveSelectionLive: (dx: number, dy: number, andado?: AndadoNoArrasto, juntos?: readonly string[]) => void
  /**
   * Variante COM histórico de mover o conjunto inteiro por delta fixo — usada
   * pelo nudge por seta (Onda 1, item 7): cada tecla é UMA entrada de undo,
   * não um gesto contínuo, então não passa por `moveSelectionLive`. Reusa a
   * MESMA `moveAreaSelection` (7 kinds, já resolve o caso Região+Parede
   * vinculada sem somar o delta 2×) — sem efeito se a seleção estiver vazia,
   * ou se nada de fato mudar (todo item travado, por exemplo).
   */
  moveSelectionBy: (dx: number, dy: number) => void
  /**
   * Alinhar e distribuir os itens selecionados (`lib/alignDistribute.ts`):
   * UMA entrada de histórico por clique — um Ctrl+Z devolve o conjunto
   * inteiro. Sem efeito (nem histórico) quando nada precisa andar: menos de 2
   * itens para alinhar, menos de 3 para distribuir, ou já no lugar.
   */
  alignSelection: (edge: AlignEdge) => void
  distributeSelection: (axis: DistributeAxis) => void
  updateTextLabel: (id: string, patch: Partial<{ text: string; color: string; fontSize: number }>) => void
  setTextFontFamily: (id: string, fontFamily: string) => void
  /**
   * Edita fillAlpha/filled de uma forma JÁ CRIADA e selecionada (circle/rect/
   * ellipse/polygon). Sem efeito quando o id não existe ou é de um kind sem
   * esse campo (freehand/line/curve/text) — narrowing via `'fillAlpha' in d`
   * / `'filled' in d`, que o TypeScript resolve sobre a união `Drawing`.
   */
  setDrawingFillAlpha: (id: string, fillAlpha: number) => void
  setDrawingFilled: (id: string, filled: boolean) => void
  /**
   * Edita `cap` de um Drawing line/freehand/curve JÁ CRIADO e selecionado
   * (N2/B2, "ponta da linha"). Guarda por `d.kind` (não `'cap' in d`, ao
   * contrário de `setDrawingFilled`/`setDrawingFillAlpha` acima) porque `cap`
   * é campo OPCIONAL — pode não existir como chave ainda num Drawing recém-
   * criado sem a preferência `drawCap` — então `'cap' in d` daria falso
   * negativo bem antes de dar falso positivo. Sem efeito em rect/ellipse/
   * polygon/circle/text (kinds sem `cap` no schema).
   */
  setDrawingCap: (id: string, cap: DrawingCap) => void
  /**
   * Edita `dash` de uma linha/curva JÁ CRIADA e selecionada. Guarda por
   * `d.kind` pelo mesmo motivo de `setDrawingCap`: `dash` é campo OPCIONAL e
   * nem existe como chave num traço contínuo, então `'dash' in d` daria falso
   * negativo. Sem efeito nos outros kinds (sem `dash` no schema) — Pincel
   * fica de fora de propósito: a aparência do traço livre é `texture`
   * (caneta/lápis/marcador), e cruzar as duas não foi pedido.
   */
  setDrawingDash: (id: string, dash: DrawingDash) => void
  /** Cor de um desenho JÁ EXISTENTE (qualquer kind, texto incluso), com
   *  histórico. Auditoria 14/09: retângulo, linha e pincel desenhados não
   *  tinham como trocar de cor — só apagar e redesenhar. Não confundir com
   *  `setDrawColor`, a preferência do PRÓXIMO desenho. */
  setDrawingColor: (id: string, color: string) => void
  /** Variante sem histórico de `setDrawingColor`, para o seletor de cor que
   *  dispara a cada movimento — mesmo par de `setDrawingFillAlphaLive`. */
  setDrawingColorLive: (id: string, color: string) => void
  /** Espessura de um desenho JÁ EXISTENTE (texto não tem), com histórico.
   *  Valor não finito ou menor que 1 é ignorado. */
  setDrawingWidth: (id: string, width: number) => void
  /** Variante sem histórico de `setDrawingWidth`, para o arrasto do slider. */
  setDrawingWidthLive: (id: string, width: number) => void
  /**
   * PAREDES AO REDOR: muda as paredes presas do desenho — `patch` mesclado no
   * que ele tem (`mesclarParedesDoDesenho`: ligar parte do padrão; Invisível
   * passa a "Vê mas não passa"). Com histórico; os quadros seguidos do
   * seletor de cor viram UM passo (`chaveDeArrastoDeCor`). Nada mudou = nada
   * no histórico. As presas em si a store refaz sozinha (`set`, abaixo).
   */
  setParedesDoDesenho: (id: string, patch: Partial<ParedesDoDesenho>) => void
  /** SOLTAR: as presas viram paredes comuns e o desenho desliga as paredes ao redor. Um passo. */
  soltarParedesDoDesenho: (id: string) => void
  /**
   * Leitura B do pedido do usuário (B2, "dobrar a linha"): converte um
   * Drawing `kind:'line'` selecionado em `kind:'curve'`, preservando
   * id/cor/espessura/cap (`lib/drawingFactory.ts` → `convertLineToCurve`).
   * A partir daí, todo o mecanismo de edição de Curva já existente (midpoint
   * vazado, inserir/arrastar ponto de controle) passa a servir a entidade
   * convertida, sem código extra. No-op (mesma referência) se o id não
   * existir ou não for `line` — a função pura já garante isso, aqui só
   * decide se entra no histórico.
   */
  convertDrawingToCurve: (id: string) => void
  /**
   * Sentido inverso (F4, contrato do Agente B — "trecho pra colar item 2"):
   * converte um Drawing `kind:'curve'` de EXATAMENTE 2 pontos de controle de
   * volta para `kind:'line'`, preservando id/cor/espessura/cap
   * (`lib/drawingFactory.ts` → `convertCurveToLine`). No-op (mesma
   * referência) se a curve tiver 3+ pontos (perderia os pontos
   * intermediários — `convertCurveToLine` recusa) ou o id não for curve.
   */
  convertDrawingToLine: (id: string) => void
  /**
   * Pedido 5 (30/09/2026): "apertando alt, para ela ficar em angulos retos".
   * Endireita cada Linha, Caminho e Parede solta da seleção
   * (`lib/endireitar.ts`): a Linha e a Parede vão para o mais perto de 0°, 45°
   * e 90°; o Caminho, só para deitado ou em pé (0° e 90°). Um passo SÓ de
   * desfazer para a seleção inteira.
   * Nada mudou (tudo reto, nada aceito, tudo preso ou travado): nada entra no
   * histórico — um Ctrl+Z vazio desfaria outra coisa sem o mestre perceber.
   * Avisa só do que ficou de fora por estar preso ou travado.
   */
  endireitarSelecionados: () => { alterados: number; ignorados: IgnoradosNoEndireitar }
  loadMap: (map: MapData) => void
  undo: () => void
  redo: () => void
}
