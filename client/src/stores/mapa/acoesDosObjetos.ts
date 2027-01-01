/**
 * AS AÇÕES DOS OBJETOS, segunda parte de `MapStoreState` (ver `estado.ts`): paredes,
 * luzes, peças de chão, salas e regiões, fichas, objetos, grade, camadas, móveis,
 * portas e escadas.
 */
import type { MapData, Wall, Light, Region, Token, Prop, DoorState, DoorSide, GridSettings, Stair, StairDirection, StairShape, DoorKind, FloorPiece, FloorStyle, MapLine, MapMarker, MapFrame, TokenCondition, CondicaoPropria, RotinaDoNpc, TipoMobilia, VistaMobilia, FormaDoTapete, FormaDosPratos, FogoDoMovel, FormaDaPilha, FormaDoChafariz, AguaDoChafariz, VentoDoMovel, FormaDaPonte, FormaDaCova, FormaDoMoinho, PassoDaPatrulha, RegionSplit, Periodo } from '../../types/map'
import type { Point } from '../../pixi/world'
import type { TransicaoEscolhida } from '../../transicoes/catalogo'
import { type Bloco } from '../../lib/floorBlocks'
import type { AparenciaDoMovelPatch } from '../../lib/mobilia'
import type { MudancaNoVoo } from '../../lib/vehicle'
import type { NivelDoVoo } from '../../regras/veiculo/noAr'
import type { PontaQueCresce } from '../../lib/encostarParede'
import type { Fresta } from '../../lib/frestasDoMapa'
import * as mapFactory from '../../lib/mapFactory'
import { type MudancaDoMaterialDaEscada } from '../../lib/materialDaEscada'
import type { FeitioDaEscada } from '../../types/mapa/escadas'
import { type FormaDoItem } from '../../lib/itemNoMapa'
import type { TamanhoDoFogo } from '../../lib/mobilia/fogo'
import { type ConfigDaPatrulha, type PatrolOp } from '../../lib/npcPatrol'
import { type MudancaDaLigacao } from '../../lib/ligarFicha'
import { type TipoDeAura } from '../../lib/auras'
import { type RefDeItem, type ResultadoDeMover } from '../../lib/camadas/mover'
import type { CamadaId } from '../../types/map'
import type { ModoDasFichas } from '../../types/mapa/cassino'
import type { LuminosoDoObjeto } from '../../types/mapa/objetos'
import type { EscolhasDaViagem } from '../../regras/veiculo/viagem'

export interface AcoesDosObjetos {
  /** `vizinhas`: as pontas soltas de outras paredes que crescem até esta (`lib/encostarParede.ts`), no mesmo passo de histórico. */
  addWall: (wall: Wall, vizinhas?: readonly PontaQueCresce[]) => void
  /** Várias paredes num passo só de histórico: o traçado da Parede livre
   *  (Sala livre no modo "Parede") é UM desenho, e um Ctrl+Z tira todos os
   *  trechos de uma vez. Lista vazia não mexe no mapa. */
  addWalls: (walls: Wall[], vizinhas?: readonly PontaQueCresce[]) => void
  /**
   * "FECHAR AS FRESTAS DESTE MAPA" (28/12/2026): as pontas de parede que quase se tocam se encontram (`lib/frestasDoMapa.ts`), num
   * passo só de histórico. `fora` = as que o mestre pulou. Devolve quantas fechou; nenhuma = nenhum passo.
   */
  fecharFrestas: (fora: readonly Fresta[]) => number
  removeWall: (id: string) => void
  addLight: (light: Light) => void
  removeLight: (id: string) => void
  updateLight: (id: string, patch: Partial<Light>) => void
  /** Tocha presa na ficha: prende a luz em `tokenId` ou solta (`null`). Com histórico. */
  setLightAttachment: (id: string, tokenId: string | null) => void
  /** Luz L3: "Acesa em" da luz (`comAcesaEm`: os três períodos tiram o campo). Com histórico; sem mudança, sem passo. */
  setLightAcesaEm: (id: string, periodos: Periodo[]) => void
  /**
   * Variante "live" de updateLight, restrita ao raio: aplica no `map` SEM
   * empurrar pra `past` — pensada pro pointermove do arrasto da alça de raio
   * (drawEditHandles.ts). Par de commitDragHistory no pointerup, mesmo
   * padrão de updateCurvePointLive/moveCurveLive abaixo.
   */
  updateLightRadiusLive: (id: string, radius: number) => void
  /** RITMO DA LUZ: o brilho mínimo arrastado, sem histórico (quem chama fecha o passo). */
  updateLightRitmoLive: (id: string, ritmo: Light['ritmo']) => void
  /** FORMA DA LUZ (22/12/2026): o raio claro e o cone arrastados, sem histórico, como acima. Vazia ou a de sempre = sem o campo. */
  updateLightFormaLive: (id: string, forma: Light['forma']) => void
  addFloorPiece: (piece: FloorPiece) => void
  /** Várias peças numa entrada de histórico só ("Chão a partir da imagem de fundo"). */
  addFloorPieces: (pieces: FloorPiece[]) => void
  /**
   * DAR MATERIAL (CHÃO E CAMINHO, 12/11/2026): troca os caminhos antigos `ids` por peças de
   * Chão com material que não limitam (`caminhosComMaterial`), num passo de desfazer só.
   * Devolve quantos trocou (0 = nada mudou, nada entra no Ctrl+Z).
   */
  darMaterialAosCaminhos: (ids: readonly string[]) => number
  updateFloorPiece: (id: string, patch: Partial<Omit<FloorPiece, 'id'>>) => void
  /** Sem histórico — arrasto chama isto a cada pointermove e `commitDragHistory` no fim. */
  updateFloorPieceLive: (id: string, patch: Partial<Omit<FloorPiece, 'id'>>) => void
  removeFloorPiece: (id: string) => void
  reorderFloorPiece: (id: string, delta: number) => void
  moveFloorPiece: (id: string, dx: number, dy: number) => void
  moveFloorPieceLive: (id: string, dx: number, dy: number) => void
  /** Botão direito do pincel de blocos: apaga as células SÓ da camada ativa
   *  (`apagarNaCamada`) numa entrada de histórico só, e NENHUMA quando o
   *  gesto não achou chão para apagar. */
  eraseFloorBlocks: (blocos: Bloco[], cell: number) => void
  /** Pincelada do pincel de blocos: soma as células na camada ativa (ou abre
   *  a camada nova), numa entrada de histórico só. */
  paintFloorBlocks: (blocos: Bloco[], cell: number) => void
  /** Balde do Chão na camada ativa. `'vazio'` = não havia o que encher;
   *  `'recusado'` = camada travada ou escondida (o aviso já saiu). */
  fillFloorArea: (point: { x: number; y: number }) => 'ok' | 'vazio' | 'recusado'
  setFloorStyle: (patch: Partial<FloorStyle>) => void
  /** Traços e marcadores numa entrada de histórico só. */
  addMapDetails: (lines: MapLine[], markers: MapMarker[]) => void
  setMapFrame: (frame: MapFrame | null) => void
  /** Peças, linhas, marcadores e estilo da recriação de minimapa numa entrada de histórico só. */
  applyMinimapTrace: (pieces: FloorPiece[], lines: MapLine[], markers: MapMarker[], style: Partial<FloorStyle>) => void
  addRegion: (region: Region) => void
  removeRegion: (id: string) => void
  addRoom: (region: Region, walls: Wall[], vizinhas?: readonly PontaQueCresce[]) => void
  updateWallPoint: (wallId: string, endpoint: 0 | 1, x: number, y: number) => void
  /**
   * Arrasto da ponta da parede e do vértice da sala — SEM histórico, par de
   * `commitDragHistory(antes)` no pointerup, como o canto e o giro da sala.
   * Com `updateWallPoint`/`updateRegionPoint` cada movimento do mouse virava um
   * passo de desfazer: um arrasto custava dezenas de Ctrl+Z (17/11/2026).
   */
  updateWallPointLive: (wallId: string, endpoint: 0 | 1, x: number, y: number) => void
  updateRegionPointLive: (regionId: string, index: number, x: number, y: number) => void
  moveWall: (wallId: string, dx: number, dy: number) => void
  updateRegionPoint: (regionId: string, index: number, x: number, y: number) => void
  insertRegionPoint: (regionId: string, afterEdgeIndex: number, x: number, y: number, newWallId: string) => void
  removeRegionPoint: (regionId: string, index: number) => void
  moveRegion: (regionId: string, dx: number, dy: number) => void
  /** Fim de arrasto ou redimensionamento de Sala: recalcula a sala de fora
   *  (`reparentRoom`) das Salas mexidas — `regionIds`, ou as da seleção — a
   *  partir de `before` (snapshot do início do gesto). `sources`: cópia →
   *  original no Alt+arrastar. SEM histórico: o `commitDragHistory` do gesto
   *  fecha a entrada. */
  reparentAfterMoveLive: (before: MapData, regionIds?: string[], sources?: Record<string, string>) => void
  linkRegionWalls: (regionId: string) => void
  smoothRegion: (regionId: string) => void
  /** O contorno da região (que não é Sala) mexido com o pincel: um passo só; cada pedaço a mais vira outra região igual. */
  mudarFormaDaRegiao: (regionId: string, pedacos: Point[][]) => void
  regionFillColor: string
  setRegionFillColor: (color: string) => void
  /** Cor de piso da próxima Sala (Sala, Sala Circular, Polígono Regular); Região usa `regionFillColor`. */
  roomFillColor: string
  setRoomFillColor: (color: string) => void
  setRegionColor: (id: string, color: string) => void
  regionFillPattern: Region['fillPattern']
  setRegionFillPattern: (pattern: Region['fillPattern']) => void
  setRegionPattern: (id: string, pattern: Region['fillPattern']) => void
  /** Espessura do contorno (px de mundo) da PRÓXIMA região/sala — Fase 6,
   *  preferência de ferramenta, mesma classe de `regionFillPattern`. Ver
   *  `Region.strokeWidth` (types/map.ts, `undefined` === 2). Preferência
   *  sempre nasce com valor concreto (2), não `undefined`, mesma convenção
   *  de `regionFillPattern` acima. */
  regionStrokeWidth: number
  setRegionStrokeWidth: (strokeWidth: number) => void
  /** Troca `strokeWidth` de uma Região JÁ EXISTENTE e selecionada. Com
   *  histórico — mesmo padrão de `setRegionPattern`. */
  setRegionStrokeWidthForRegion: (id: string, strokeWidth: number) => void
  /** Junção do vértice do contorno da PRÓXIMA região/sala — Fase 6,
   *  mesma classe de `regionStrokeWidth`. Ver `Region.strokeJoin`
   *  (types/map.ts, `undefined` === 'miter'). */
  regionStrokeJoin: 'round' | 'miter'
  setRegionStrokeJoin: (strokeJoin: 'round' | 'miter') => void
  setRegionStrokeJoinForRegion: (id: string, strokeJoin: 'round' | 'miter') => void
  /** "Tirar o fundo" (N2) da PRÓXIMA região/sala — preferência de ferramenta,
   *  mesma classe de `regionFillPattern`. Não confundir com `setRegionFilled`,
   *  que edita uma região JÁ CRIADA e selecionada. `Region.filled` (types/map.ts)
   *  é `undefined === true`; esta preferência já nasce `true` pelo mesmo motivo. */
  regionFillEnabled: boolean
  setRegionFillEnabled: (enabled: boolean) => void
  setRegionFilled: (id: string, filled: boolean) => void
  /** "É água" de uma Região/Sala JÁ CRIADA (`Region.agua`, `lib/relevo.ts`). Com histórico; desligar tira o campo. */
  setRegionAgua: (id: string, agua: boolean) => void
  /** SALA EM DUAS CORES: liga/ajusta a segunda cor; `null` volta a uma cor só. Com histórico. */
  setRegionSplit: (id: string, split: RegionSplit | null) => void
  /**
   * Trava/destrava uma Região/Sala JÁ CRIADA ("travar movimentação de item",
   * pedido de 18/09/2026: a ilha arrastada sem querer no meio da sessão).
   * Com histórico, mesmo motivo de `updateToken`/`updateProp`: travar muda
   * CONTEÚDO do mapa, não preferência de sessão — então Ctrl+Z desfaz.
   * Só `locked`, não `hidden`: `pixi/drawRegions.ts` ignora `Region.hidden`,
   * e ação sem efeito visível não ganha UI (ver ItemTransformControls.tsx).
   */
  setRegionLocked: (id: string, locked: boolean) => void
  /** "Travado" do desenho (caça 12/11, E2): o mesmo contrato de `setRegionLocked`, com Ctrl+Z. */
  setDrawingLocked: (id: string, locked: boolean) => void
  addToken: (token: Token) => void
  removeToken: (id: string) => void
  setTokenPosition: (id: string, x: number, y: number) => void
  /**
   * Várias fichas assentadas de uma vez ("Reunir o grupo aqui"), num passo só
   * do desfazer. Sem validar trajeto: as casas já vêm escolhidas livres. Lista
   * vazia (ou só de ids que não existem) não empurra histórico.
   */
  setTokenPositions: (positions: readonly { id: string; x: number; y: number }[]) => void
  /**
   * "ENVIAR PARA PERTO DE ›" (pedido de 25/11/2026): as fichas vão ao piso
   * `piso` (com o que anda com elas: a levada, a tocha, o pino preso) e
   * assentam nas casas de `positions`, já escolhidas livres
   * (`lib/enviarParaPerto.ts`), num passo só do desfazer. O editor vai ao
   * piso delas, com a seleção. Lista vazia (ou só de ids que não existem) não
   * empurra histórico.
   */
  levarFichasParaPerto: (positions: readonly { id: string; x: number; y: number }[], piso: number) => void
  /**
   * CARAVANA: as fichas que acompanham a caravana, SEM histórico. São
   * consequência da edição que as moveu (o arrasto já tem o seu passo), e o
   * Ctrl+Z desta volta ao retrato de antes com o grupo inteiro junto. Lista
   * vazia (ou só de ids que não existem) não mexe no mapa.
   */
  setTokenPositionsLive: (positions: readonly { id: string; x: number; y: number }[]) => void
  moveToken: (id: string, targetX: number, targetY: number) => void
  /**
   * LEVAR FICHA JUNTO: prende `carriedId` a `carrierId` (`lib/carry.ts`), com
   * histórico. Recusado pelas regras (a si mesma, cadeia): nada muda e o
   * desfazer não ganha passo.
   */
  carryToken: (carriedId: string, carrierId: string) => void
  /** Solta `carriedId` de quem o leva, com histórico. Sem vínculo: nada muda. */
  releaseCarriedToken: (carriedId: string) => void
  /** `imageData`: cópia auto-contida que viaja até o jogador (ver lib/tokenPhoto.ts). Omitido = sem cópia. */
  setTokenImage: (id: string, image: string | null, imageData?: string | null) => void
  /** A mesma imagem em vários tokens (os bonecos de uma pessoa só), num passo só do Ctrl+Z. */
  porImagemNosTokens: (ids: readonly string[], image: string, imageData: string | null) => void
  /** Campo Nome do painel do token — com histórico, mesmo padrão de `setRoomName`. */
  renameToken: (id: string, name: string) => void
  /**
   * Patch de rotação/travar/ocultar/COR/TAMANHO de um Token JÁ EXISTENTE (F3,
   * contrato do agente C4 — `ItemTransformControls`; `color` entrou com a
   * escolha de cor da ficha, `size` com a escolha de tamanho em quadrados).
   * Mesmo padrão inline de `updateLight` acima: sem função em mapFactory.ts
   * porque o patch é reuso direto de `Partial<Pick<...>>`, sem lógica além do
   * merge. Com histórico — rotação/travar/ocultar/cor/tamanho mudam CONTEÚDO
   * do mapa, não preferência de sessão.
   *
   * `size` aqui é o número ESCOLHIDO no painel, em quadrados. O arrasto pela
   * alça de canto continua em `updateTokenLive` (sem histórico por frame, uma
   * entrada só no `pointerup`) — são dois gestos, não dois campos.
   *
   * `health` (barra de vida) entra pelo mesmo caminho: cada número confirmado
   * no painel é um Ctrl+Z, e `null` tira a barra da ficha. `vigia` (olhos do
   * guarda), `npc` (marca de NPC) e `publicName` ("Nome para os jogadores")
   * também: são conteúdo do mapa, Ctrl+Z desfaz. `congelado` (CONGELAR FICHA,
   * o interruptor ao lado do "Travado") desfaz como a trava; o "Congelar
   * todos" do Grupo é mudança de mesa (`adventureStore.congelarFichas`).
   */
  updateToken: (
    id: string,
    patch: Partial<Pick<Token, 'rotation' | 'locked' | 'congelado' | 'hidden' | 'color' | 'size' | 'health' | 'vigia' | 'npc' | 'publicName' | 'nomeDoVerbete' | 'tituloCopiado' | 'paginaDoPreludio' | 'playerCharacter' | 'characterId'>>,
  ) => void
  /**
   * LIGAR FICHA AO TOKEN (painel Personagens, menu da seleção): a ficha de
   * cada token, a marca de NPC e a foto do retrato, em VÁRIOS tokens num
   * passo só do Ctrl+Z (`stores/ligarFichaNoToken.ts`). Lista vazia ou token
   * que não existe mais não gasta entrada de histórico.
   */
  ligarFichasAosTokens: (mudancas: readonly MudancaDaLigacao[]) => void
  /**
   * UMA FICHA POR TOKEN DE NPC (25/11/2026): a cópia própria de cada token
   * que dividia a ficha, FORA do Ctrl+Z e também em cada passo guardado
   * (`past`/`future`), para o desfazer nunca voltar ao token que divide a
   * ficha (`stores/fichaPropriaDoToken.ts`). Nada muda = nada muda.
   */
  religarFichasEmTodoOHistorico: (mudancas: readonly MudancaDaLigacao[]) => void
  /** AURA DA FICHA: o mestre escolhe a aura do token (começa ligada); `null` = "Sem aura". Um passo do Ctrl+Z; a mesma aura já ligada não deixa passo. */
  setTokenAura: (id: string, tipo: TipoDeAura | null) => void
  /** MUDAR FICHA: o cartão de transformação cuja imagem o token mostra fora da batalha; `null` = a imagem base. Um passo do Ctrl+Z. */
  setTokenFormaVisivel: (id: string, formaId: string | null) => void
  /**
   * CONDIÇÃO NA FICHA: marca a condição se ela não está na ficha, desmarca se
   * está (`lib/tokenConditions.ts`) — o clique do painel. Com histórico, mesmo
   * motivo da cor: é conteúdo do mapa, Ctrl+Z desfaz. Ficha que não existe não
   * gasta entrada de histórico. É ação própria, e não um `updateToken` com a
   * lista montada no componente, para dois cliques seguidos alternarem sobre o
   * estado ATUAL da ficha, nunca sobre uma cópia velha da renderização.
   */
  toggleTokenCondition: (id: string, condition: TokenCondition) => void
  /**
   * CONDIÇÃO CRIADA PELO MESTRE (`lib/condicoesProprias.ts`): marca ou desmarca
   * na ficha; a edição e a exclusão alcançam toda ficha DESTA cena que a leva.
   * Mesmo contrato de `toggleTokenCondition`: uma entrada de histórico (Ctrl+Z
   * desfaz), e nenhuma quando nada muda.
   */
  alternarCondicaoPropria: (id: string, condicao: CondicaoPropria) => void
  /**
   * PRAZO DA CONDIÇÃO pela ficha "Condições" (Fase C: "Faltam", "Perde",
   * "Tirar"): `mudar` recebe a ficha de AGORA e devolve a nova
   * (`porCondicaoNaFicha`, `tirarCondicaoDaFicha`). Mesmo contrato de
   * `toggleTokenCondition`: um passo do Ctrl+Z, nenhum quando nada muda.
   */
  mudarCondicoesDaFicha: (id: string, mudar: (token: Token) => Token) => void
  trocarCondicaoPropriaNasFichas: (condicao: CondicaoPropria) => void
  tirarCondicaoPropriaDasFichas: (condicaoId: string) => void
  /**
   * ROTINA DO NPC gravada pelo painel da ficha (`components/RotinaDaFichaControls.tsx`).
   * Edição do mestre: com histórico, o Ctrl+Z desfaz. `undefined` tira a chave
   * (a ficha grava como a de antes do campo existir).
   */
  setTokenRotina: (id: string, rotina: RotinaDoNpc | undefined) => void
  /**
   * ROTA DE PATRULHA: marcar ponto, tirar o último, apagar a rota ou avançar o
   * NPC um passo (`lib/npcPatrol.ts`). Mesmo contrato de `toggleTokenCondition`:
   * opera sobre a ficha ATUAL do store (o "marcar" grava onde ela está agora),
   * cada clique que muda o mapa é um Ctrl+Z, e o que não muda nada não gasta
   * entrada de histórico.
   */
  patrolAction: (id: string, op: PatrolOp) => void
  /** Velocidade e modo da patrulha automática (`setPatrolConfig`). Mudança do mestre: Ctrl+Z desfaz. */
  setPatrolConfig: (id: string, config: ConfigDaPatrulha) => void
  /** A macro do ponto `indice` da patrulha (`setPassosDoPonto`). Edição do mestre: Ctrl+Z desfaz. */
  setPatrolPassos: (id: string, indice: number, passos: readonly PassoDaPatrulha[]) => void
  /**
   * VEÍCULO: faz da ficha um veículo com `lugares`, troca os lugares, ou
   * desliga (`null`) — `lib/vehicle.ts`. Com histórico: Ctrl+Z desfaz.
   */
  setVehicleSeats: (id: string, lugares: number | null) => void
  /**
   * VEÍCULO: embarca (`aBordo`) ou desce a ficha `tokenId` do veículo
   * `vehicleId`, sobre o estado ATUAL do mapa. `false` = recusado (cheio,
   * não é veículo, a ficha não embarca) e nada mudou. Com histórico.
   */
  setVehiclePassenger: (vehicleId: string, tokenId: string, aBordo: boolean) => boolean
  /**
   * V3 DOS VEÍCULOS (`regras/veiculo/conversao.ts`): o bote ou o carro do mapa vira a ficha de um veículo, selecionada.
   * Devolve por que não virou; `null` = virou, num passo só do Ctrl+Z.
   */
  virarVeiculo: (propId: string) => string | null
  /** Põe um objeto que anda já como veículo, num passo só, sem trocar o que está escolhido. */
  porVeiculo: (prop: Prop) => void
  /** A volta: o veículo com corpo é objeto de novo, igual, onde parou. Mesmo retorno. */
  virarObjeto: (tokenId: string) => string | null
  /** As luzes do veículo que nasceu de um objeto (o giroflex): o mesmo pedido de `setAparenciaDoMovel`. O arrasto da força é um passo só do Ctrl+Z. */
  mudarLuzesDoVeiculo: (tokenId: string, mudanca: LuminosoDoObjeto) => void
  /** A aparência do veículo que nasceu de um objeto (materiais, efeitos, gomos, hélices, emblema): o mesmo pedido de `setAparenciaDoMovel`. */
  mudarAparenciaDoVeiculo: (tokenId: string, patch: AparenciaDoMovelPatch) => void
  /** O veículo em outra versão do objeto (novo, gasto, avariado), do mesmo tamanho. */
  trocarVersaoDoVeiculo: (tokenId: string, versao: string) => void
  /** O QUE VOA: pousado, baixo ou alto, com quem vai nele. O mestre põe onde quiser; quem dirige passa pelo volante. */
  mudarAlturaDoVeiculo: (vehicleId: string, nivel: NivelDoVoo) => void
  /** O que voa: as casas a mais por movimento e "Só o mestre muda a altura". O arrasto da barra é um passo só do Ctrl+Z. */
  mudarVoo: (vehicleId: string, mudanca: MudancaNoVoo) => void
  /** O GUINDASTE do dirigível de carga: ergue o objeto `propId`; `null` = solta a carga embaixo do gancho. */
  usarGuindaste: (vehicleId: string, propId: string | null) => void
  /** VEÍCULO: a ficha que está longe vem para cima do veículo e embarca (`trazerABordo`), num passo só do Ctrl+Z. */
  trazerParaOVeiculo: (vehicleId: string, tokenId: string) => boolean
  /** VEÍCULO: "Contar a tripulação" — o NPC no mapa de dentro também ocupa lugar. Com histórico. */
  contarTripulacao: (vehicleId: string, conta: boolean) => void
  /** "Só anda na água": quem dirige não tira o veículo dela. */
  prenderNaAgua: (vehicleId: string, preso: boolean) => void
  /** VEÍCULO: a viagem do mapa de dentro (modo, frente, fundo, balanço e som). `juntar`: o arrasto da barra é um passo só do Ctrl+Z. */
  mudarViagem: (vehicleId: string, mudanca: Partial<EscolhasDaViagem>, juntar?: string) => void
  /** VEÍCULO: quem está a bordo passa a dirigir; `null` = ninguém dirige. Com histórico. `false` = a ficha não está a bordo. */
  darOVolante: (vehicleId: string, tokenId: string | null) => boolean
  /** VEÍCULO: "Daqui se pilota" no objeto do mapa de dentro (`lib/veiculo/comando.ts`). Com histórico. */
  darComando: (propId: string, liga: boolean) => void
  addProp: (prop: Prop) => void
  /** Vários de uma vez (as peças de um puzzle, do Acervo), num passo só do desfazer. Lista vazia: nada muda. */
  addProps: (props: readonly Prop[]) => void
  /** O fio esticado e o giro dos postes que ele encontra (id -> graus), num passo só do desfazer. */
  addFio: (fio: Prop, giros: ReadonlyMap<string, number>) => void
  removeProp: (id: string) => void
  /** "Pôr por cima / por baixo" (`mapFactory.reordenarObjetos`): um passo do Ctrl+Z; já na ponta, nenhum. */
  reordenarObjetos: (ids: readonly string[], lado: mapFactory.LadoDaPilha) => void
  moveProp: (id: string, x: number, y: number) => void
  /** Mesmo contrato de `updateToken`, para Prop. `playerLabel`/`playerImage`
   *  com `undefined` apagam o rótulo/a imagem do jogador (`stores/propPlayerLook.ts`). */
  updateProp: (id: string, patch: Partial<Pick<Prop, 'rotation' | 'locked' | 'hidden' | 'playerLabel' | 'playerImage' | 'item' | 'conteudo' | 'mobilia' | 'mobiliaVersao' | 'width' | 'height' | 'mudaOMundo' | 'colheita' | 'quadro' | 'extintor'>>, chave?: string) => void
  /**
   * ITEM NO MAPA: põe o item `id` na `forma` — imagem no chão, estrela ou pino
   * de item (`lib/itemNoMapa.ts`) —, com histórico, e a seleção segue o item na
   * forma nova. Nada a trocar (já nela, imagem sem imagem, não é item): nada,
   * nem entrada no desfazer.
   */
  trocarFormaDoItem: (id: string, forma: FormaDoItem) => void
  setShowGrid: (show: boolean) => void
  setGridShape: (shape: MapData['gridShape']) => void
  setGridSettings: (patch: Partial<GridSettings>) => void
  /**
   * Substitui `MapData.gridOffset` inteiro (F3, contrato do agente C5 —
   * "alinhar grade à imagem de fundo", `lib/gridAlign.ts` +
   * `GridAlignControls.tsx`). Commitado a cada mudança do campo numérico de
   * deslocamento — sem variante "live", porque não é gesto de arrasto
   * contínuo (input numérico, não pointermove).
   */
  setGridOffset: (offset: Point) => void
  /** Substitui `MapData.grid` (tamanho de célula) — par de `setGridOffset`
   *  no botão "Aplicar" de `GridAlignControls` (as duas juntas, 2 entradas de
   *  undo). Ver `mapFactory.setGridCellSize`. */
  setGridCellSize: (cellSize: number) => void
  /** Tamanho do mapa em quadros ("Configurações do mapa > Tamanho do mapa").
   *  1 entrada de undo; tamanho igual ou inválido não grava nada. Ver
   *  `mapFactory.setMapSize`. */
  setMapSize: (width: number, height: number) => void
  setBackground: (background: MapData['background']) => void
  /** Olho "Mestre vê" de uma camada (fatia 6: qualquer das 13 ou livre;
   *  `lib/camadas/estado.ts`). O item selecionado que some da tela sai da
   *  seleção — evita continuar "editando" algo que sumiu. */
  toggleLayerVisibility: (id: CamadaId) => void
  /** Onda 4, Frente D (camadas) — cadeado de uma camada. Mesmo cuidado de
   *  `toggleLayerVisibility`: o item selecionado que fica travado sai da
   *  seleção — a UI não deixa mais movê-lo. */
  toggleLayerLock: (id: CamadaId) => void
  /** Fatia 6 — olho "Jogadores veem". O primeiro uso vira o mapa v2
   *  (`paraVersao2`), sem mudar nada na tela; um passo de Ctrl+Z. */
  alternarOlhoDosJogadores: (id: CamadaId) => void
  /** Fatia 6 — opacidade da camada, de 0 a 1 (a mesma para mestre e
   *  jogadores). `gesto`: os valores de UM arrasto do slider emendam num passo
   *  só de Ctrl+Z (o slider manda o mesmo gesto do apertar ao soltar);
   *  ausente, um passo por chamada. Valor igual não grava nada. */
  definirOpacidadeDaCamada: (id: CamadaId, opacidade: number, gesto?: string) => void
  /** Fatia 7 — camada livre nova, logo acima de `acimaDe` (ou no topo). Um
   *  passo de Ctrl+Z por gesto, como as três abaixo. `null` no teto. */
  criarCamadaLivre: (acimaDe?: CamadaId) => CamadaId | null
  renomearCamada: (id: CamadaId, nome: string) => void
  /** `destino`: índice na lista de BAIXO para CIMA (0 = desenha por baixo de todas). */
  moverCamada: (id: CamadaId, destino: number) => void
  /** Os itens dela voltam à camada padrão do tipo, e o aviso diz quantos (com "Desfazer"). */
  apagarCamadaLivre: (id: CamadaId) => void
  /**
   * Fatia 8: os itens vão para `destino` num passo só do Ctrl+Z (ficha, menu
   * do clique direito e arrastar na lista). Camada travada não recebe nem
   * entrega (aviso com "Destravar"); o aviso do que moveu traz "Desfazer".
   */
  moverParaCamada: (refs: readonly RefDeItem[], destino: CamadaId) => ResultadoDeMover
  setPropLayer: (id: string, layer: Prop['layer']) => void
  /** PROPRIEDADES DO MÓVEL — "Tipo" do painel: troca o tipo no lugar, tamanho
   *  padrão do tipo novo. Um passo no desfazer; o que não muda nada não entra. */
  trocarTipoDoMovel: (id: string, tipo: TipoMobilia) => void
  /** PROPRIEDADES DO MÓVEL — "Preencher", "Cor" e "Cor da linha". Arrastar no
   *  seletor de uma cor emenda num passo só (como a cor do título da Sala);
   *  "Preencher" e "Padrão" são um passo cada; o que não muda nada não entra. */
  setAparenciaDoMovel: (id: string, patch: AparenciaDoMovelPatch) => void
  /** PROPRIEDADES DO MÓVEL — "Vista" (Frente | Lado) da cadeira e do baú: troca
   *  a vista no lugar, tamanho padrão da vista nova. Um passo no desfazer; a
   *  mesma vista ou um tipo sem vista não entram. */
  trocarVistaDoMovel: (id: string, vista: VistaMobilia) => void
  /** PROPRIEDADES DO MÓVEL — "Forma" (Retangular | Redondo) do tapete: troca a
   *  forma no lugar, tamanho padrão da forma nova. Um passo no desfazer; a
   *  mesma forma ou outro tipo não entram. */
  trocarFormaDoTapete: (id: string, forma: FormaDoTapete) => void
  /** PROPRIEDADES DOS PRATOS — "Forma" (Prato cheio | Prato vazio | Pilha) da mesa
   *  posta: troca a forma no lugar, o tamanho fica. Um passo no desfazer; a mesma
   *  forma ou outro tipo não entram. */
  trocarFormaDosPratos: (id: string, forma: FormaDosPratos) => void
  /** PROPRIEDADES DA LAREIRA E DA FORNALHA — "Fogo" (Aceso | Apagado): acende ou
   *  apaga no lugar, o tamanho fica. Um passo no desfazer; o mesmo estado ou
   *  outro tipo não entram. */
  trocarFogoDoMovel: (id: string, fogo: FogoDoMovel) => void
  /** PROPRIEDADES DOS TRONCOS E DO FENO — "Forma" (Pilha de toras | Lenha
   *  empilhada; Fardos empilhados | Monte de feno): a pegada da forma nova,
   *  centro no lugar. Um passo no desfazer; a mesma forma ou outro tipo não entram. */
  trocarFormaDaPilha: (id: string, forma: FormaDaPilha) => void
  /** PROPRIEDADES DO CHAFARIZ — "Forma" (Redondo | Quadrado) e "Água" (Ligada |
   *  Desligada): no lugar, o tamanho fica. Um passo no desfazer cada; o mesmo
   *  valor ou outro tipo não entram. */
  trocarFormaDoChafariz: (id: string, forma: FormaDoChafariz) => void
  trocarAguaDoChafariz: (id: string, agua: AguaDoChafariz) => void
  /** "Vento" dos objetos de VENTO (Girando | Parado): no lugar, o tamanho fica.
   *  Um passo no desfazer; o mesmo valor ou outro tipo não entram. */
  trocarVentoDoMovel: (id: string, vento: VentoDoMovel) => void
  /** "Forma" da PONTE (Madeira | Pedra | Corda): no lugar, o tamanho fica.
   *  Um passo no desfazer; a mesma forma ou outro tipo não entram. */
  trocarFormaDaPonte: (id: string, forma: FormaDaPonte) => void
  /** "Versão" da COVA (Fresca | Antiga | Com pedras): no lugar, o tamanho fica.
   *  Um passo no desfazer; a mesma versão ou outro tipo não entram. */
  trocarFormaDaCova: (id: string, forma: FormaDaCova) => void
  /** "Versão" de todo tipo da tabela `lib/mobilia/versoes.ts` (I0-a, 28/11/2026): no lugar, o tamanho fica.
   *  Um passo no desfazer; a mesma versão, versão desconhecida ou tipo sem versão não entram. */
  trocarVersaoDoMovel: (id: string, versao: string) => void
  /** "Neve" do painel da montanha (Sem | Com): só o desenho muda. */
  trocarNeveDaMontanha: (id: string, neve: import('../../lib/mobilia/montanha').NeveDaMontanha) => void
  /** O painel da PINTURA de parede: a pintura, a moldura, o tamanho e a imagem do mestre. Um passo no desfazer. */
  trocarPintura: (id: string, mudanca: import('../../lib/mobilia').MudancaDaPintura) => void
  /** "Forma" do MOINHO (Clássico | Torre): no lugar, o tamanho e o vento ficam.
   *  Um passo no desfazer; a mesma forma ou outro tipo não entram. */
  trocarFormaDoMoinho: (id: string, forma: FormaDoMoinho) => void
  /** O CASSINO DA CENA: de mentira ou com moedas, com quanto cada um começa e a cotação. Um passo no desfazer; o que cada um já tem não muda. */
  ajustarCassino: (ajustes: { modo?: ModoDasFichas; comeca?: number; cotacao?: number }) => void
  /** PROPRIEDADES DO FOGO — "Tamanho" (Chama | Fogaréu | Incêndio): a pegada do
   *  tamanho, centro no lugar. Um passo no desfazer; o mesmo tamanho ou outro
   *  tipo não entram. */
  trocarTamanhoDoFogo: (id: string, tamanho: TamanhoDoFogo) => void
  /**
   * `typingKey`: a mesma chave em passos seguidos é UM Ctrl+Z — o seletor
   * nativo de "Cor da porta" manda uma cor por quadro do arrasto, com uma chave
   * por abertura (`porta-cor:<id>:<abertura>`, `lib/corDaPorta.ts:chaveDaCorDaPorta`). Ausente = um passo por mudança.
   */
  setWallDoor: (id: string, door: DoorState | null, typingKey?: string) => void
  setWallKindForWall: (id: string, kind: Wall['wallKind']) => void
  /** `kind` decide tanto `door.kind` da porta nova quanto o comprimento do
   *  vão (`DOOR_LENGTH_BY_KIND[kind]`, calculado aqui no store antes de
   *  chamar mapFactory) — o chamador (PixiCanvas) passa a preferência atual
   *  `doorKind`, não mais um `doorLength` literal. */
  addDoorOnWall: (wallId: string, point: { x: number; y: number }, kind: DoorKind) => void
  /** VÃO ABERTO na parede clicada: o trecho some e por ali se passa sempre
   *  (`mapFactory.addOpeningOnWall`). O comprimento do vão é UMA CÉLULA do
   *  mapa (`map.grid`) — a largura em que um token passa —, calculado aqui
   *  como `DOOR_LENGTH_BY_KIND` é para a porta: mapFactory recebe o número
   *  pronto. Com histórico (Ctrl+Z devolve a parede inteira). */
  addOpeningOnWall: (wallId: string, point: { x: number; y: number }) => void
  /** "Abrir vão aqui", o gesto sobre a parede no meio da sessão
   *  (`lib/abrirVao.abrirVaoDosDoisLados`): o vão de uma célula sai na parede
   *  clicada E na do prédio encostado, para a ficha passar de verdade. Com
   *  histórico (Ctrl+Z fecha o vão dos dois lados de uma vez). */
  abrirVaoAqui: (wallId: string, point: { x: number; y: number }) => void
  /** "Desabar": a parede clicada cai inteira, e o mesmo trecho da parede do
   *  outro lado junto (`lib/abrirVao.desabarParede`). Com histórico. */
  desabarParede: (wallId: string) => void
  /** "Abrir para o corredor" do painel da Sala (pedido 4 de 30/09/2026,
   *  `lib/abrirCorredor.abrirSalaParaCorredores`): a parede da Sala abre entre
   *  as duas linhas de cada corredor que encosta nela, e as linhas param na
   *  borda. Um Ctrl+Z desfaz tudo. Recusa (porta, trava, Sala secreta) e
   *  "nada a abrir" — inclusive o segundo clique, com tudo já aberto — não
   *  entram no histórico; a recusa diz o porquê num aviso. */
  abrirSalaParaCorredores: (salaId: string) => void
  /** Troca o tipo estrutural de uma porta JÁ CRIADA e redimensiona o vão pra
   *  `DOOR_LENGTH_BY_KIND[kind]`, centrado no meio do vão atual (ver
   *  mapFactory.setWallDoorKind). Com histórico. */
  setWallDoorKind: (wallId: string, kind: DoorKind) => void
  /** Alterna `DoorState.locked` de uma porta já criada. Com histórico. */
  setDoorLocked: (wallId: string, locked: boolean) => void
  /** Liga/desliga `DoorState.secret` (porta secreta; ligar fecha). Com histórico. */
  setDoorSecret: (wallId: string, secret: boolean) => void
  /** Porta de um lado: 'left'/'right' só abre de lá, `null` dos dois (mapFactory.setDoorOpensFrom). Com histórico. */
  setDoorOpensFrom: (wallId: string, side: DoorSide | null) => void
  /** Liga/desliga `DoorState.semEspiar` (`true` = o jogador não espia por esta porta; mapFactory.setDoorSemEspiar). Com histórico. */
  setDoorSemEspiar: (wallId: string, semEspiar: boolean) => void
  /** "Revelar passagem": tira o segredo da porta e o oculto da sala ligada
   *  (mapFactory.revealSecretPassage). Um passo de histórico só. */
  revealSecretPassage: (wallId: string) => void
  /** Botão "Virar porta" do painel: porta de `DOOR_LENGTH_BY_KIND[doorKind]`
   *  no MEIO da parede selecionada, partindo a parede como a ferramenta Porta
   *  (mantém o vínculo com a Sala). Antes o painel virava o LADO INTEIRO da
   *  sala em porta (bug P10). Deixa a porta nova selecionada, para o mestre
   *  seguir em Aberta/Trancada. Parede inexistente ou que já é porta: nada. */
  turnWallIntoDoor: (wallId: string) => void
  /** "Virar parede sólida" do Mais ações: a porta sai e a parede fica um pedaço só (`mapFactory.tirarPorta`). Com histórico. */
  tirarPorta: (wallId: string) => void
  addStair: (stair: Stair) => void
  removeStair: (id: string) => void
  moveStair: (id: string, dx: number, dy: number) => void
  updateStairPoint: (stairId: string, segmentIndex: number, endpoint: 0 | 1, x: number, y: number) => void
  setStairDirection: (id: string, direction: StairDirection) => void
  /** "Reta" / "Espiral" da escada selecionada, com desfazer. */
  setStairShape: (id: string, shape: StairShape) => void
  /** ESCADA COM MATERIAL (16/11/2026): "Só linhas" / "Com textura", o material, o tom e os feitios. Um Ctrl+Z por clique. */
  setStairMaterial: (id: string, mudanca: MudancaDoMaterialDaEscada) => void
  /** ESCADA DE BUEIRO (14/12/2026): liga (`'bueiro'`) ou desliga (`null`) o feitio, na reta (`mudarFeitioDaEscada`). Um Ctrl+Z por clique. */
  setStairFeitio: (id: string, feitio: FeitioDaEscada | null) => void
  /** PISOS NA MESMA CENA: o mestre põe a ficha em outro piso. Com histórico; nada muda, nenhuma entrada. */
  setTokenPiso: (id: string, piso: number) => void
  /** PISOS NA MESMA CENA: o piso da escada e/ou o piso a que ela leva (`null` = enfeite). Com histórico. */
  setStairPisos: (id: string, mudanca: { piso?: number; levaAoPiso?: number | null }) => void
  /** TRANSIÇÃO ESPECIAL da escada (`undefined` = nenhuma). Com histórico. */
  setStairTransicao: (id: string, transicao: TransicaoEscolhida | undefined) => void
}
