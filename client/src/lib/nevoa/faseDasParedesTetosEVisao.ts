import { paredesComoElaConhece, secretDoorAsWall } from './paredesDaPortaSecreta'
import { isUsablePolygon, roofRoomsOf, strictlyInside } from './salaSecreta'
import { boxOf, boxRings, type ClosedRoof, inAnyRing, porBloco } from './caixas'
import { dentroOuNaBorda } from '../faixasDoPoligono'
import { NESTING_TOLERANCE, pointInPolygonInclusive, pointOnPolygonBorder, subtreeIds } from '../roomNesting'
import type { FloorPiece, Light, MapData, Region, RegionPoint, Token, Wall } from '../../types/map'
import { type Glimpse, glimpsesThroughOpenings } from './vislumbres'
import { pointInRing } from '../floorContour'
import { type ChaoSobOTeto, chaoSobOTeto } from './chaoSobOTeto'
import { hasHiddenStretch, listaSemIds, type ShapeOutline, wallRunsWhere, wallStepSamples } from './pincelNoChao'
import { DOOR_VISION_PROBE, drawingSamplePoints, floorPieceSamples, interiorSamples, mostly, propSamplePoints, tokenRimSamples, wallLineSamples, wallSamples } from './amostras'
import { cellCenter } from '../concealBrush'
import { cenaNoEscuro, PERIODO_PADRAO, salaEscura, visaoCheiaDoDia } from '../periodo'
import { type DarkLight, type Darkness, darkVision } from '../darkness'
import { luzDoCarimbo, luzDoObjeto, luzesDosCarimbos, raioDaLuzDoObjeto, raioDaLuzDosCarimbos, TETO_DA_LUZ_EM_VISOES_DO_DIA } from '../luzDoFogo'
import { periodoDoRaio } from './raio'
import { visionRadiusAt } from '../hazards'
import { roomVisionRadiusAt } from './raioDaSala'
import { computeVisibility, type Segment, visionSegments } from '../visibility'
import { emCimaDeEscondido } from '../../regras/interior/oQueEstaEmCima'
import { construcoesQueContem, objetoTapaVisao } from '../obstaculosDeObjeto'
import { semCarimbosQueTapamEscondidos } from '../carimbosQueBarram'
import { SEM_PROPS, SEM_TEXTURAS } from './listasVazias'
import { roomHasRoof } from '../roomOps'
import type { PinReader } from './pinosParaJogador'
import { aguasDaVisaoDoJogador } from '../agua/comoChao'
import { chaoQueLimita } from '../offFloor'
import { isDoorPassable } from '../collision'
import { tokenReachesDoor } from '../doorReach'
import { lerCoberturas } from '../../regras/coberturas'
import { copaFechadaPara } from '../../regras/copas'
import { canhaoLigado, marcaDoCanhao } from '../../regras/canhao'
import { encostadaNoCanhao } from '../../regras/pegaDoCanhao'
import { trancadosPeloPuzzle } from '../../regras/puzzleNaTampa'
import { olhosDentroDe, tetosDosMonumentos } from './tetosDosMonumentos'
import { tetosVistosDeDentro } from './espiarDaSalaAoLado'
import type { faseDasSalasSecretas } from './faseDasSalasSecretas'
import type { faseDasCamadasEDosOlhos } from './faseDasCamadasEDosOlhos'
import type { faseDasZonasOcultas } from './faseDasZonasOcultas'
import type { GroupViewer, OlharDeCima, PlayerOnlyView } from './tiposDaVista'
import { semOsDaParedeEscondida, semOsPenduradosDaSecreta } from './penduradoNaSecreta'
import { contornoAntesDaZona } from './salasForaDaZona'
import { dentroDaSecretaFechada, soltasNaTelaDela } from './soltaNaSecreta'
import { anelNaBorda, bordaDoMapa, dentroDaBorda } from '../../regras/bordaDoMapa'
import { oQueCobreOPonto } from '../../regras/cidade/paredes'
import { foraDaRocha } from '../../regras/caverna/luzNaRocha'
import { pisoDe } from '../pisoDaEntidade'
import { olhosDentroDe, tetosDosMonumentos } from './tetosDosMonumentos'
import { comOOlho } from '../../regras/relevo/altura'

const SEM_OBSTACULOS: Segment[] = []

/**
 * PAREDES, TETOS E VISÃO: as paredes que o jogador conhece, os tetos fechados e os vislumbres, o pincel nas zonas, a escuridão, a visão de cada ficha contra as paredes da autoridade, quem espia por porta e as paredes que o jogador recebe.
 *
 * Fase de `recorteDoGrupo` (`lib/fogFilter.ts`): roda no mesmo ponto e na
 * mesma ordem de antes, recebe o que as fases anteriores calcularam e devolve
 * o que as próximas usam. Saiu do fogFilter sem mudar comportamento (Fase 3).
 * É uma fase só, e não três, porque `inRoomHiddenFromPlayer` (no começo) chama
 * `roofHides`, que só nasce depois da visão: as duas precisam do mesmo escopo.
 */
export function faseDasParedesTetosEVisao(ctx: {
  camadas: ReturnType<typeof faseDasCamadasEDosOlhos>['camadas']
  deCima: OlharDeCima | null
  /** Com `playerId`: a copa que esconde (`coberturas.copa.esconde`) só vale no recorte de uma jogadora. Ausentes = não vale. */
  fichasDeJogador?: ReadonlySet<string>
  inConcealZone: ReturnType<typeof faseDasZonasOcultas>['inConcealZone']
  inSecretRoom: ReturnType<typeof faseDasSalasSecretas>['inSecretRoom']
  isClosedSecret: ReturnType<typeof faseDasSalasSecretas>['isClosedSecret']
  jogadorVeItem: ReturnType<typeof faseDasCamadasEDosOlhos>['jogadorVeItem']
  layerTokens: ReturnType<typeof faseDasCamadasEDosOlhos>['layerTokens']
  /** As luzes de fora do mapa que clareiam aqui dentro (`clarosDeFora.ts`). Só o escuro pergunta. */
  luzesDeFora: () => readonly DarkLight[]
  map: MapData
  naCamadaDoJogador: ReturnType<typeof faseDasCamadasEDosOlhos>['naCamadaDoJogador']
  nadaOcultoDoJogador: ReturnType<typeof faseDasCamadasEDosOlhos>['nadaOcultoDoJogador']
  noite: ReturnType<typeof faseDasCamadasEDosOlhos>['noite']
  noMorro: ReturnType<typeof faseDasCamadasEDosOlhos>['noMorro']
  olhoDeCima: boolean
  owned: ReturnType<typeof faseDasCamadasEDosOlhos>['owned']
  noAr: ReturnType<typeof faseDasCamadasEDosOlhos>['noAr']
  emCima: ReturnType<typeof faseDasSalasSecretas>['emCima']
  olhosNoChao: ReturnType<typeof faseDasCamadasEDosOlhos>['olhosNoChao']
  ownTokens: ReturnType<typeof faseDasCamadasEDosOlhos>['ownTokens']
  peekDoorIds: PlayerOnlyView['peekDoorIds']
  playerId?: PlayerOnlyView['playerId']
  /** As paredes do piso antes do corte da zona oculta, para o olho do guarda; `null` = sem zona ativa, as de sempre. */
  paredesDeVerdade: MapData['walls'] | null
  paredesEsbarradas: PlayerOnlyView['paredesEsbarradas']
  playerRegions: ReturnType<typeof faseDasSalasSecretas>['playerRegions']
  radiusByToken: ReturnType<typeof faseDasCamadasEDosOlhos>['radiusByToken']
  radiusOf: ReturnType<typeof faseDasSalasSecretas>['radiusOf']
  radiusRooms: ReturnType<typeof faseDasSalasSecretas>['radiusRooms']
  regioesNaCamada: ReturnType<typeof faseDasCamadasEDosOlhos>['regioesNaCamada']
  secretFromPlayer: ReturnType<typeof faseDasCamadasEDosOlhos>['secretFromPlayer']
  secretRoomIds: ReturnType<typeof faseDasSalasSecretas>['secretRoomIds']
  secretRoomRings: ReturnType<typeof faseDasSalasSecretas>['secretRoomRings']
  terrenoVisivel: ReturnType<typeof faseDasCamadasEDosOlhos>['terrenoVisivel']
  viewers: readonly GroupViewer[]
  zones: ReturnType<typeof faseDasZonasOcultas>['zones']
}) {
  const { camadas, deCima, emCima, fichasDeJogador, inConcealZone, inSecretRoom, isClosedSecret, jogadorVeItem, layerTokens, luzesDeFora, map, naCamadaDoJogador, nadaOcultoDoJogador, noAr, noite, noMorro, olhoDeCima, olhosNoChao, owned, ownTokens, paredesDeVerdade, paredesEsbarradas, peekDoorIds, playerId, playerRegions, radiusByToken, radiusOf, radiusRooms, regioesNaCamada, secretFromPlayer, secretRoomIds, secretRoomRings, terrenoVisivel, viewers, zones } = ctx

  /**
   * PORTA SECRETA vira parede comum ANTES de qualquer outra regra: segura a
   * visão da autoridade (nada do outro lado entra no pacote, nem com ela
   * aberta), nunca entra em `visibleDoorIds` (o host recusa o toque) e segue
   * as regras de parede daqui para baixo — inclusive sumir junto com a sala
   * secreta a que pertence, porque o `regionId` fica.
   *
   * As paredes como o jogador as conhece: a da sala secreta na borda já
   * trocada pela parede comum. Vale para as DUAS visões (abaixo) e para o
   * pacote: com a estante aberta e a sala ainda secreta, nem a autoridade olha
   * para dentro — senão o que está lá sairia no pacote.
   */
  const soltaLaDentro = (w: Wall): boolean => dentroDaSecretaFechada(secretRoomRings, w)
  const knownWalls = paredesComoElaConhece(map.walls, secretRoomIds, playerRegions, paredesEsbarradas, soltaLaDentro)
  /** O lado de paredes soltas em que ela esbarrou: está na tela dela, e daqui para baixo é parede comum. */
  const soltasNaTela = soltasNaTelaDela(map.walls, knownWalls, paredesEsbarradas, soltaLaDentro)

  /**
   * TETO DE CONSTRUÇÃO. Sala com `room.roof` esconde o INTERIOR com o mesmo
   * rigor da sala secreta acima — nada de dentro entra no pacote —, com UMA
   * diferença: a própria `Region` continua saindo, marcada, porque é a silhueta
   * do prédio que o jogador tem de ver.
   *
   * UM PREDICADO SÓ, dos dois lados. Abrir o teto e esconder o interior são a
   * mesma pergunta geométrica, e a primeira versão respondia com predicados
   * diferentes: `pointInRing` escondia (raycast de borda EXCLUSIVA, assimétrica
   * entre norte/oeste e sul/leste) e `pointInPolygonInclusive` abria. Medido:
   * token parado EM CIMA da parede leste abria o teto DE FORA e levava o
   * interior inteiro; divisória interna encostada no muro vazava na rede por
   * ter uma ponta "fora"; e a parede solta sobre o muro NORTE sumia junto com a
   * porta da frente, então o jogador nunca entrava e o teto nunca abria.
   *
   * Agora tudo passa por `inRoof` (inclusivo, com a tolerância de
   * `pointInPolygonInclusive` também na caixa envolvente) e ABRIR exige o token
   * ESTRITAMENTE dentro: em cima do muro, o teto fica fechado. Na dúvida, fecha.
   *
   * Sala secreta FECHADA vence: quem já sumiu inteiro não precisa de teto. A
   * secreta ABERTA para este jogador (ocupada ou descoberta) sai como cômodo
   * comum, então o teto dela vale igual ao de qualquer prédio — filtrar pelo
   * `secret` bruto arrancava o teto e entregava o NPC lá dentro a quem está fora.
   * Polígono com
   * menos de 3 vértices ou com coordenada não-finita é INDECIDÍVEL: a sala some
   * do pacote (`brokenRoofIds`) em vez de virar um teto que nunca fecha.
   */
  // TELHADOS escondidos dos jogadores: o teto não existe para eles (não fecha
  // o interior e o `roof` não sai), como já é com a Sala de camada escondida.
  const roofCandidates = roofRoomsOf(regioesNaCamada).filter(
    (r) => !r.hidden && !isClosedSecret(r) && !secretRoomIds.has(r.id) && jogadorVeItem('telhado', r),
  )
  /** Sala de teto que a geometria não sabe julgar: não sai para o jogador, e não abre. */
  const brokenRoofIds = new Set(roofCandidates.filter((r) => !isUsablePolygon(r.points)).map((r) => r.id))

  const roofBoxes: ClosedRoof[] = roofCandidates.flatMap((r) => {
    const broken = !isUsablePolygon(r.points)
    // Sala quebrada bloqueia pela CAIXA dos vértices que sobraram: a caixa
    // CONTÉM o polígono real, então o erro é sempre para o lado de fechar
    // demais. Largar o bloqueio (o que a primeira versão fazia) era o lado
    // errado — um vértice NaN abria o prédio inteiro para o jogador.
    const box = boxOf(r.points.filter((p) => Number.isFinite(p.x) && Number.isFinite(p.y)))
    if (box === null) return []
    const points = broken
      ? [
          { x: box.minX, y: box.minY },
          { x: box.maxX, y: box.minY },
          { x: box.maxX, y: box.maxY },
          { x: box.minX, y: box.maxY },
        ]
      : r.points
    if (points.length < 3 || box.minX === box.maxX || box.minY === box.maxY) return []
    return [
      {
        id: r.id,
        points,
        broken,
        minX: box.minX - NESTING_TOLERANCE,
        minY: box.minY - NESTING_TOLERANCE,
        maxX: box.maxX + NESTING_TOLERANCE,
        maxY: box.maxY + NESTING_TOLERANCE,
      },
    ]
  })
  roofBoxes.push(...tetosDosMonumentos(map))
  const inRoof = (roof: ClosedRoof, p: RegionPoint): boolean =>
    p.x >= roof.minX && p.x <= roof.maxX && p.y >= roof.minY && p.y <= roof.maxY && dentroOuNaBorda(p, roof.points)
  /** Token EM CIMA do muro não abre o teto: para quem quer entrar, a borda conta como fora. */
  const opensRoof = (roof: ClosedRoof): boolean =>
    !olhoDeCima &&
    (roof.predio === undefined
      ? olhosNoChao.some((t) => inRoof(roof, { x: t.x, y: t.y }) && !pointOnPolygonBorder({ x: t.x, y: t.y }, roof.points))
      : olhosDentroDe(roof.predio, olhosNoChao))

  // Sala quebrada nunca abre: quem não sabe onde estão as paredes não sabe dizer que o jogador entrou.
  const closedRoofs = roofBoxes.filter((roof) => roof.broken || !opensRoof(roof))
  const closedRoofIds = new Set(closedRoofs.map((roof) => roof.id))
  /** Os tetos fechados perto do ponto, na ordem de `closedRoofs`: quem não está na lista não o contém. */
  const closedRoofsNear = porBloco(closedRoofs)
  /** Dentro de algum prédio de teto fechado, cone pelo vão ou não. Só para o chão que sai da conta da visão. */
  const underClosedRoof = (point: RegionPoint): boolean => closedRoofsNear(point).some((roof) => inRoof(roof, point))
  /**
   * CONE PELO VÃO (`PlayerMapView.glimpses`), preenchido logo depois da visão
   * da autoridade — antes de qualquer pergunta sobre conteúdo. A única conta
   * que roda antes é o chão escondido (`hiddenFloorIds`), e ela usa
   * `underClosedRoof` de propósito: a visão enviada é calculada sem o chão do
   * prédio, e o pedaço do cone volta recortado em `playerFloor`.
   */
  const glimpses: Glimpse[] = []
  /** O olhar da ficha junto ao vão alcança este ponto de dentro de `roof` (pela conta do jogador E pela da autoridade)? */
  const inGlimpseOf = (roof: ClosedRoof, point: RegionPoint): boolean =>
    glimpses.some((g) => g.roof === roof && inRoof(roof, point) && inAnyRing(g.sight, point) && inAnyRing(g.authority, point))
  const inGlimpse = (point: RegionPoint): boolean => glimpses.some((g) => inGlimpseOf(g.roof, point))
  /** Escondido pelo teto: dentro de prédio de teto fechado, fora do cone pelo vão (`inGlimpseOf`). */
  const inClosedRoof = (point: RegionPoint): boolean => closedRoofsNear(point).some((roof) => inRoof(roof, point) && !inGlimpseOf(roof, point))
  /**
   * Ponto que o jogador não recebe por causa da SALA: secreta ou de teto
   * fechado — menos o cone pelo vão (já fora de `inClosedRoof`) e menos o cone
   * de quem espia pela porta aberta (`roofHides`, definido depois da visão,
   * que é de onde o cone sai).
   */
  const inRoomHiddenFromPlayer = (point: RegionPoint): boolean => inSecretRoom(point) || roofHides(point)

  /**
   * PINCEL DE REVELAR. Ponto no pedaço que o mestre pintou: dentro de uma zona
   * ativa e não escondido por nenhuma (então toda zona que o contém o pintou).
   * É o MESTRE mostrando aos jogadores, como o "revelar névoa" das mesas
   * virtuais: conta como à vista mesmo sem linha de visão de token — e só ele.
   * O chão que mora na zona sai do mapa (`zonaComoChao.ts`) e a borda do que
   * sobra corta a visão na entrada dela: sem esta regra o corredor pintado nunca
   * apareceria. É só isto que resta da zona daqui para baixo.
   */
  const brushed = zones.some((zone) => zone.unveiled.size > 0)
  const noPintado = (point: RegionPoint): boolean =>
    brushed &&
    zones.some((zone) => point.x >= zone.minX && point.x <= zone.maxX && point.y >= zone.minY && point.y <= zone.maxY && pointInRing(point, zone.ring)) &&
    !inConcealZone(point)
  /** TERRENO ALTO: o chão de quem olha de cima passa por cima deste ponto. */
  const cobertaDeCima = (p: RegionPoint): boolean => deCima?.cobre?.({ x: p.x, y: p.y }) === true
  /**
   * O pincel NÃO atravessa sala secreta nem teto fechado: o pedaço pintado lá dentro continua escondido pela sala. Nem o chão de quem
   * olha de cima.
   */
  const inBrushReveal = (point: RegionPoint): boolean => noPintado(point) && !inRoomHiddenFromPlayer(point) && !cobertaDeCima(point)
  /**
   * Forma com algum trecho que o mestre não mostrou (fora do pedaço pintado, ou
   * na sala que o pincel não abre), medido no CONTORNO e no interior, não só nas
   * amostras. Só pergunta com pincel ativo e a forma perto de uma zona.
   */
  const brushLeavesPartHidden = (outline: ShapeOutline): boolean => {
    if (!brushed) return false
    const box = boxOf(outline.points)
    if (box === null || !zones.some((z) => box.maxX >= z.minX && box.minX <= z.maxX && box.maxY >= z.minY && box.minY <= z.maxY)) return false
    return hasHiddenStretch(outline, (p) => inConcealZone(p) || (noPintado(p) && inRoomHiddenFromPlayer(p)))
  }
  /**
   * As amostras que decidem se a forma é conhecida. Forma que o pincel mostra só
   * em parte é julgada sem as amostras pintadas: uma amostra no corredor pintado
   * entregava o polígono e a cor da sala inteira. Forma que cabe inteira no
   * pedaço pintado (ou fora da zona) conta com todas.
   */
  const openSamples = (points: readonly RegionPoint[], outline: ShapeOutline): readonly RegionPoint[] =>
    brushLeavesPartHidden(outline) ? points.filter((p) => !noPintado(p)) : points

  /**
   * Região ENGOLIDA por um prédio de teto fechado, medida na GEOMETRIA e não em
   * `parentId`.
   *
   * `parentId` não basta e nunca vai bastar: `lib/roomNesting.ts` só dá mãe à
   * região NOVA e `mapFactory.reparentRoom` só reprocessa a MOVIDA, então o
   * cômodo desenhado ANTES do prédio fica órfão para sempre — e "Área"
   * (`room === undefined`) nunca ganha `parentId` em hipótese alguma. Sem este
   * teste, o polígono e o nome desses cômodos saíam no pacote.
   *
   * `mostly` e não `some`: uma Área GRANDE que CONTÉM o prédio (um pátio, um
   * bairro) tem o centróide dentro dele e continua sendo do jogador.
   */
  const swallowedByClosedRoof = (r: Region): boolean =>
    closedRoofs.some((roof) => roof.id !== r.id && mostly(interiorSamples(r.points, r.points), (p) => inRoof(roof, p)))

  /** Sub-sala declarada por `parentId`: continua valendo, é mais barata que a geometria. */
  const underIdsOf = (roofs: readonly ClosedRoof[]): Set<string> =>
    new Set(roofs.flatMap((roof) => [...subtreeIds(map.regions, roof.id)].filter((id) => id !== roof.id)))
  const underRoofIds = underIdsOf(closedRoofs)
  /** Prédio que o jogador vê MESMO: teto fechado que não está dentro de outro prédio de teto fechado. */
  const visibleRoofIds = new Set(
    closedRoofs
      .filter((roof) => roof.predio === undefined && !closedRoofs.some((outer) => outer.id !== roof.id && mostly(roof.points, (p) => inRoof(outer, p))))
      .map((roof) => roof.id),
  )

  /**
   * Parede que é MOBÍLIA de dentro de um dos tetos `roofs`.
   *
   * Duas perguntas, não uma: a parede está inteira dentro do polígono E não é o
   * CONTORNO dele. Sem a segunda, a parede do próprio muro (e a porta da frente
   * nela) sumia; sem a primeira, a divisória encostada no muro vazava. O
   * `regionId` é só um atalho: parede desenhada à mão sobre o muro não tem
   * nenhum, e era exatamente o caso que quebrava.
   */
  const underRoofOwner = new Map(closedRoofs.flatMap((roof) => [...subtreeIds(map.regions, roof.id)].filter((id) => id !== roof.id).map((id) => [id, roof] as const)))
  /** O prédio de teto fechado de que esta parede é mobília, ou `undefined`. */
  const interiorRoofOf = (w: Wall): ClosedRoof | undefined => {
    const owner = w.regionId === undefined ? undefined : underRoofOwner.get(w.regionId)
    if (owner !== undefined) return owner
    if (closedRoofs.length === 0) return undefined
    if (w.regionId !== undefined && visibleRoofIds.has(w.regionId)) return undefined
    const samples = wallSamples(w)
    // O teto que tem todas as amostras tem a primeira.
    return closedRoofsNear(samples[0]).find((roof) => samples.every((p) => inRoof(roof, p)) && samples.some((p) => !pointOnPolygonBorder(p, roof.points)))
  }
  /**
   * Parede de dentro do prédio que o cone pelo vão alcança: parede comum sai
   * só no trecho do cone (`wallRunsWhere`); porta, só inteira dentro dele —
   * partida ao meio ela deixaria de ser a porta que o host conhece.
   */
  const glimpsedInteriorWall = (w: Wall, roof: ClosedRoof): Wall[] => {
    if (glimpses.length === 0) return []
    // O olhar PARA na parede: o traço dela é a borda do anel, onde o teste de
    // ponto não decide. Vale o ponto a `DOOR_VISION_PROBE` px de um dos lados.
    const len = Math.hypot(w.x2 - w.x1, w.y2 - w.y1)
    const nx = len === 0 ? 0 : (-(w.y2 - w.y1) / len) * DOOR_VISION_PROBE
    const ny = len === 0 ? 0 : ((w.x2 - w.x1) / len) * DOOR_VISION_PROBE
    const seen = (p: RegionPoint): boolean =>
      inGlimpseOf(roof, p) || inGlimpseOf(roof, { x: p.x + nx, y: p.y + ny }) || inGlimpseOf(roof, { x: p.x - nx, y: p.y - ny })
    if (w.door !== null) return wallSamples(w).every(seen) ? [w] : []
    return wallRunsWhere(w, seen)
  }
  /**
   * Prédio de teto fechado que a parede `w` fica embaixo de, entre `roofs`
   * (mobília interior OU dentro do polígono): usado pelo cone de quem espia
   * pela porta aberta, que testa contra o conjunto de tetos ainda não
   * espiados.
   */
  const wallUnderRoofs = (roofs: readonly ClosedRoof[]): ((w: Wall) => boolean) => {
    const underIds = roofs === closedRoofs ? underRoofIds : underIdsOf(roofs)
    /** Prédio que o jogador vê MESMO: teto fechado que não está dentro de outro prédio de teto fechado. */
    const topRoofIds = new Set(
      roofs.filter((roof) => !roofs.some((outer) => outer.id !== roof.id && mostly(roof.points, (p) => inRoof(outer, p)))).map((roof) => roof.id),
    )
    const roofsNear = roofs === closedRoofs ? closedRoofsNear : porBloco(roofs)
    return (w) => {
      if (w.regionId !== undefined && underIds.has(w.regionId)) return true
      if (roofs.length === 0) return false
      if (w.regionId !== undefined && topRoofIds.has(w.regionId)) return false
      const samples = wallSamples(w)
      return roofsNear(samples[0]).some((roof) => samples.every((p) => inRoof(roof, p)) && samples.some((p) => !pointOnPolygonBorder(p, roof.points)))
    }
  }
  const isUnderClosedRoof = wallUnderRoofs(closedRoofs)

  /**
   * Polígonos dos prédios de teto fechado. Vão SEPARADOS de `blocked`, e essa
   * separação é a correção de um defeito grande: `blocked` alimenta
   * `rememberRing` (`lib/exploration.ts`), cuja regra é "anel de visão que
   * ENCOSTA em área proibida não é guardado". Com o teto ali dentro, bastava um
   * prédio no campo de visão para o jogador PERDER a borda da memória em todo o
   * resto do mapa — e, pior, para a própria silhueta sumir quando ele se
   * afastava. O contorno de um prédio não é segredo: ele já sai desenhado. O
   * veto do teto é só sobre a grade de células, e quem o aplica é
   * `forgetInside` (`net/hostSession.ts`).
   */
  const roofs = closedRoofs.map((roof) => roof.points)

  // Peça de chão com a maioria das amostras em sala secreta fechada não sai.
  // Limitação aceita: peça grande que cruza a borda sai inteira, e tirar peça
  // 'subtract' fecha o buraco dela (só dentro da área escondida). A que mora na
  // zona oculta já não está no mapa (`zonaComoChao.ts`).
  // O chão de dentro do prédio de teto fechado some pelo mesmo caminho, embora
  // o teto não esteja em `blocked` (ver o comentário de `roofs` acima). O que
  // passa para fora do prédio continua, sem o que está dentro (`chaoSobOTeto.ts`).
  const chaoSob = (tetos: readonly ClosedRoof[], sobTeto: (p: RegionPoint) => boolean): ChaoSobOTeto =>
    chaoSobOTeto({ tetos, sobTeto, segredos: secretRoomRings, emSegredo: (p) => inAnyRing(secretRoomRings, p), grid: map.grid })
  const sobOsFechados = chaoSob(closedRoofs, underClosedRoof)
  const hiddenFloorIds = new Set(secretRoomRings.length === 0 && closedRoofs.length === 0 ? [] : map.floor.filter(sobOsFechados.escondida).map((f) => f.id))

  /**
   * PINCEL DE REVELAR — as células pintadas que ele vê. Célula que outra zona
   * ativa ainda esconde fica de fora, e célula sobre sala secreta ou teto
   * fechado também (ver `inBrushReveal`), ou embaixo do chão de quem olha de
   * cima. A pintada do lado de fora do mapa não mostra nada: lá não há o que ver.
   */
  const borda = bordaDoMapa(map)
  const shownCells = [
    ...new Set(
      zones.flatMap((zone) =>
        [...zone.unveiled].filter((key) => {
          const center = cellCenter(key)
          return center !== null && dentroDaBorda(borda, center) && pointInRing(center, zone.ring) && !inConcealZone(center) && !inSecretRoom(center) && !inClosedRoof(center) && !cobertaDeCima(center)
        }),
      ),
    ),
  ]

  /**
   * CENA ESCURA e SALA ESCURA (`lib/darkness.ts`). `null` = nada escuro para
   * este jogador: a visão sai exatamente como antes da feature.
   *
   * O escuro recorta a VISÃO, e a visão também sai pela rede (`vision`). Por
   * isso só entra aqui o que o jogador pode saber:
   * - sala escura que ele não recebe (camada Salas escondida, secreta, oculta,
   *   dentro de sala secreta, engolida por teto fechado) NÃO escurece nada — senão o corte na visão
   *   desenharia o formato dela;
   * - sala escura que toca zona oculta é escura inteira, como se a zona não
   *   estivesse ali (a que mora na zona já saiu do mapa);
   * - luz que o jogador não recebe não ilumina: a da camada escondida, a
   *   oculta, a de dentro de sala secreta ou teto fechado, e a tocha presa
   *   numa ficha que o mestre esconde (o claro andando entregaria o NPC);
   * - TERRENO ALTO: a luz e a sala escura que o chão de quem olha de cima
   *   cobre seguem a mesma regra das que ele não recebe (`cobertaDeCima`);
   * - a tocha presa SÓ em parede de camada escondida dos jogadores mora na
   *   camada dela e não clareia (`objetosDoJogador`, caça de 12/11/2026, F03(d)
   *   e FX-SEG-A); a parede escondida não segura o claro de ninguém
   *   (`authorityWalls`).
   */
  const darkRoomsOnLayer = regioesNaCamada.filter(
    (r) => salaEscura(r) && !r.secret && !secretRoomIds.has(r.id) && isUsablePolygon(r.points) && (deCima === null || !interiorSamples(r.points, r.points).every(cobertaDeCima)),
  )
  const isInteriorRoom = (r: Region): boolean => underRoofIds.has(r.id) || swallowedByClosedRoof(r)
  const openDarkRooms = darkRoomsOnLayer.filter((r) => !isInteriorRoom(r))
  const darknessForPlayer = (darkRooms: readonly Region[]): Darkness | null => {
    // A regra única de escuro (`cenaNoEscuro`), a mesma do requisito "no escuro" (`lib/luzNaFicha.ts`).
    if (!cenaNoEscuro(map, noite ? 'noite' : PERIODO_PADRAO) && darkRooms.length === 0) return null
    const layerTokenById = new Map(layerTokens.map((t) => [t.id, t]))
    const knownTokenIds = new Set(map.tokens.map((t) => t.id))
    // A COPA QUE ESCONDE (item 20): a tocha de quem está inteiro debaixo da folhagem fechada não clareia, senão a roda de
    // luz no escuro entregava o lugar. Sem o corte pela visão, que só nasce depois deste escuro: na dúvida, a copa abre.
    const copaFechada =
      playerId === undefined
        ? null
        : copaFechadaPara({
            copa: lerCoberturas(map.coberturas)?.copa,
            carimbos: map.carimbos,
            grid: map.grid,
            fichas: olhoDeCima ? [] : olhosNoChao,
            chega: (c) => naCamadaDoJogador('carimbo', [c]).length > 0,
          })
    const naFolhagem = (t: Token): boolean =>
      copaFechada !== null && !noAr.has(t.id) && !owned.has(t.id) && fichasDeJogador?.has(t.id) !== true && [{ x: t.x, y: t.y }, ...tokenRimSamples(t, map.grid)].every(copaFechada)
    const carriedByHidden = (l: Light): boolean => {
      if (l.attachedTokenId === undefined || !knownTokenIds.has(l.attachedTokenId)) return false
      const carrier = layerTokenById.get(l.attachedTokenId)
      return carrier === undefined || carrier.hidden === true || (!owned.has(carrier.id) && secretFromPlayer(carrier)) || naFolhagem(carrier) || noMorro.has(carrier.id)
    }
    // A lanterna do que está no ar clareia igual por cima de tudo: apagada sobre a sala secreta, contaria que ela está ali.
    const presaNoAr = (l: Light): boolean => l.attachedTokenId !== undefined && emCima.has(l.attachedTokenId)
    const lights = naCamadaDoJogador('luz', map.lights).filter((l) => {
      const at = { x: l.x, y: l.y }
      // ESTADO DO MUNDO: luz apagada não ilumina.
      // Teto por `inClosedRoof`, e não por `roofHides`: o cone de quem espia
      // pela porta sai da visão, e a visão precisa DESTE escuro — usar
      // `roofHides` aqui lia a constante antes de ela existir (TDZ). Luz sob
      // teto fechado fica fora do escuro mesmo espiada: nada vaza.
      return !l.hidden && l.apagada !== true && Number.isFinite(l.radius) && l.radius > 0 && (presaNoAr(l) || (!inSecretRoom(at) && !inClosedRoof(at))) && !carriedByHidden(l)
    })
    // O OBJETO DE LUZ É LUZ (pedidos de 09/11/2026, `lib/luzDoFogo.ts`): o fogo, a
    // fogueira, a lareira, a fornalha e o lampião que o jogador pode receber
    // clareiam como um ponto de luz, no mesmo alcance do desenho e só até o teto
    // (`capped`, `tetoDaLuzDe`). Objeto oculto, secreto, em sala secreta ou sob
    // teto fechado não ilumina. Sala secreta e teto pela SILHUETA
    // (`propSamplePoints`), como o pacote (`propsDoRecorte`): o objeto com uma
    // ponta na sala secreta fechada não sai, e o claro dele sairia sem fonte
    // (caça de 12/11/2026, F03). A tocha presa só em parede de camada escondida
    // dos jogadores mora na camada dela (`objetosDoJogador`).
    // O lampião em cima do móvel que ela não recebe não sai no pacote: o claro dele abriria a visão sem fonte, em volta
    // da mesa escondida (22/12/2026).
    const doJogador = new Set(objetosDoJogador.map((p) => p.id))
    const emLugarFechado = (p: MapData['props'][number]): boolean => propSamplePoints(p).some((q) => inSecretRoom(q) || inClosedRoof(q))
    const luzesDeObjeto = objetosDoJogador.flatMap((p) => {
      const luz = luzDoObjeto(p)
      if (luz === null || p.secret || emLugarFechado(p) || emCimaDeEscondido(p, map.props, (m) => !doJogador.has(m.id) || emLugarFechado(m))) return []
      return [{ ...foraDaRocha(p, map, pisoDe(p)), radius: raioDaLuzDoObjeto(p, luz, map.grid), capped: true }]
    })
    // O CARIMBO QUE ILUMINA (lote C6 de 14/11/2026, `LUZ_DOS_CARIMBOS`): o da camada dele clareia como o objeto de
    // luz, até o teto, juntos por célula como no desenho (`luzesDosCarimbos`). O que mora em sala secreta ou sob teto
    // fechado sai ANTES de juntar: senão puxaria o ponto da célula para dentro dela.
    const carimbosQueIluminam = naCamadaDoJogador('carimbo', map.carimbos ?? []).filter((c) => {
      const at = { x: c.x, y: c.y }
      return luzDoCarimbo(c.tipo) !== null && !inSecretRoom(at) && !inClosedRoof(at) && !cobertaDeCima(at)
    })
    const luzesDeCarimbo = luzesDosCarimbos(carimbosQueIluminam, map.grid).map((p) => ({ x: p.x, y: p.y, radius: raioDaLuzDosCarimbos(p, map.grid), capped: true }))
    return {
      sceneDark: map.dark === true,
      noite,
      rooms: darkRooms.map(contornoAntesDaZona),
      // Nenhum véu: a borda da zona oculta no corte do escuro desenharia a zona (0.6.39).
      veils: [],
      lights: [...[...lights.map((l) => ({ x: l.x, y: l.y, radius: l.radius, forma: l.forma })), ...luzesDeObjeto, ...luzesDeFora()].filter((l) => !cobertaDeCima(l)), ...luzesDeCarimbo],
      cell: map.grid,
    }
  }

  /**
   * Duas visões. A da autoridade (as paredes que existem, chão inteiro) decide
   * o que sai do mapa. A enviada (`vision`) é montada sem o que o jogador não
   * pode saber: paredes da sala secreta e peças de chão escondidas; senão a
   * sombra delas desenharia a sala na névoa. Colisão não usa isto.
   *
   * SALA SECRETA FECHADA NÃO TAPA NADA (caça de 12/11/2026, F09; decisão 30 do
   * mestre): enquanto for secreta, a sala não existe para o jogador, e ele vê
   * através dela como chão. A autoridade também olha através das paredes que
   * MORAM na sala secreta fechada (na borda ou dentro, `naSalaSecretaFechada`):
   * com elas a autoridade parava na sala, a enviada não, e o que está atrás
   * sumia do pacote enquanto a tela dizia "vejo" — o vazio desenhava a sombra
   * da sala. O que está DENTRO continua escondido pelo lugar (`isVisible` e
   * `isShapeVisible` não contam ponto em sala secreta fechada; `inHiddenPlace`
   * e as regras de cada tipo seguem), e o OLHO DO GUARDA continua parando nas
   * paredes dela (`guardSegments`): a sala existe para quem está no mapa.
   *
   * A MESMA REGRA para a parede de camada escondida dos jogadores (caça de
   * 12/11/2026, FX-SEG-A): o que mora lá não existe para o jogador — não tapa e
   * não aparece. A enviada já passava por ela e a autoridade parava: atrás dela
   * a tela dizia "vejo" e o pacote vinha vazio, o vazio desenhando a parede
   * escondida. A parede da zona oculta já saiu do mapa antes daqui
   * (`zonaComoChao.ts`); o guarda continua parando nela (`guardSegments`).
   */
  /**
   * TETO DA LUZ DOS OBJETOS para esta ficha (`lib/luzDoFogo.ts`): a visão cheia
   * do DIA dela neste lugar. O raio do dono chega já no período da cena, então
   * a cheia sai pelo caminho de volta (`visaoCheiaDoDia`) e passa pelas mesmas
   * regras do raio (`radiusOf`): a Sala com raio próprio e a fumaça valem de dia também.
   * TERRENO ALTO: quem olha de outro piso não está na fumaça que há embaixo (ou em cima) dela.
   */
  const periodoDoGrupo = viewers.map((viewer) => periodoDoRaio(viewer.visionRadius)).find((p) => p !== undefined) ?? PERIODO_PADRAO
  const tetoDaLuzDe = (token: Token): number => {
    const at = { x: token.x, y: token.y }
    const cheia = visaoCheiaDoDia(radiusByToken.get(token.id) ?? 0, periodoDoGrupo, map)
    if (noAr.has(token.id)) return TETO_DA_LUZ_EM_VISOES_DO_DIA * cheia
    const daSala = roomVisionRadiusAt(at, radiusRooms, cheia)
    return TETO_DA_LUZ_EM_VISOES_DO_DIA * (olhoDeCima ? daSala : visionRadiusAt(map, at, daSala))
  }
  /** Olhar de UMA ficha: um anel sem escuro; com escuro, vários (`darkVision`), a luz dos objetos só até o teto dela. */
  const sightFrom = (token: Token, segments: Segment[], dark: Darkness | null): RegionPoint[][] => {
    // RELEVO: ela olha da altura em que está (o chão, a ponte ou o ar).
    const origin = comOOlho(map, token, { x: token.x, y: token.y })
    // TERRENO ALTO: de outro piso, só seguram o olhar as paredes de `deCima.obstaculos` (`OlharDeCima`), nunca a borda do chão.
    // NO AR nada do chão a segura: o anel é o círculo inteiro, nas duas visões.
    const obstaculos = noAr.has(token.id) ? SEM_OBSTACULOS : deCima === null ? segments : deCima.obstaculos
    const aneis = dark === null ? [computeVisibility(origin, obstaculos, radiusOf(token))] : darkVision(origin, obstaculos, radiusOf(token), dark, tetoDaLuzDe(token))
    // O MAPA ACABA NA BORDA: do lado de fora não há o que ver. A folga de 1 px guarda a parede que corre em cima dela.
    return aneis.map((anel) => anelNaBorda(borda, anel, 1)).filter((anel) => anel.length > 0)
  }
  /**
   * Anéis de visão de cada ficha (mesmo índice de `ownTokens`). As DUAS
   * visões abaixo passam por aqui, então o escuro corta o que sai no pacote e
   * o desenho da visão enviada do mesmo jeito. RAIO POR FICHA (`radiusOf`): o
   * escuro corta o anel de cada uma no raio dela, não num raio único do grupo.
   */
  const visionByToken = (segmentsOf: (i: number) => Segment[]): RegionPoint[][][] =>
    ownTokens.map((t, i) => sightFrom(t, segmentsOf(i), darkness))
  /**
   * PAREDE SOLTA DENTRO DA SALA SECRETA FECHADA (sem o `regionId` dela): não sai no pacote, e a sombra dela também
   * não pode sair. Sem isto ela barrava a visão ENVIADA, e o anel `vision` desenhava a linha exata dela; com o N3
   * (caça de 12/11/2026: a sala fechada é chão vazio na memória) a sombra ficava ainda no explorado, um vulto preto
   * com o formato da parede no chão lembrado. Conta a parede inteira dentro ou na borda, com algum trecho
   * estritamente dentro: a que só corre na borda continua barrando a visão, como antes.
   */
  const insideClosedSecretRoom = (w: Wall): boolean => !soltasNaTela.has(w) && soltaLaDentro(w)
  const isSecretRoomWall = (w: Wall): boolean => (w.regionId !== undefined && secretRoomIds.has(w.regionId)) || insideClosedSecretRoom(w)
  /**
   * A parede MORA na sala secreta fechada: secreta (`isSecretRoomWall`) e inteira na borda ou dentro de uma delas. A
   * de sub-sala que sai da sala (geometria torta) e a de sala de dentro de Sala escondida (`hiddenByAncestorIds`, sem
   * sala secreta em volta) ficam de fora: o lugar não esconde o que está do outro lado delas, então elas seguram a
   * autoridade como antes.
   */
  const naSalaSecretaFechada = (w: Wall): boolean => {
    if (secretRoomRings.length === 0 || !isSecretRoomWall(w)) return false
    const minX = Math.min(w.x1, w.x2)
    const maxX = Math.max(w.x1, w.x2)
    const minY = Math.min(w.y1, w.y2)
    const maxY = Math.max(w.y1, w.y2)
    return secretRoomRings.some((b) => {
      if (minX < b.minX || maxX > b.maxX || minY < b.minY || maxY > b.maxY) return false
      return (wallStepSamples(w) ?? wallSamples(w)).every((p) => pointInPolygonInclusive(p, b.ring))
    })
  }
  /**
   * CAMADAS NA VISÃO ENVIADA (ver o comentário longo mais abaixo, em `pecasForaDaCamada`): parede de camada
   * escondida dos jogadores sai da visão enviada e, desde o FX-SEG-A, também da autoridade ("Duas visões"). Só no
   * mapa v2.
   */
  const cortaVisaoPorCamada = map.versaoDasCamadas === 2 && !nadaOcultoDoJogador
  const foraDaCamadaDoJogador = (w: Wall): boolean => cortaVisaoPorCamada && !camadas.jogadorVeItem('parede', w)
  /**
   * As paredes da autoridade: as que existem para o jogador ("Duas visões", acima). Saem as que moram na sala secreta
   * fechada (F09) e as de camada escondida dos jogadores. Mesma referência quando nada sai.
   */
  const authorityWalls = ((): Wall[] => {
    if (secretRoomRings.length === 0 && !cortaVisaoPorCamada) return knownWalls
    const ficam = knownWalls.filter((w) => !naSalaSecretaFechada(w) && !foraDaCamadaDoJogador(w))
    return ficam.length === knownWalls.length ? knownWalls : ficam
  })()
  /**
   * OBJETO PRESO SÓ EM PAREDE DE CAMADA ESCONDIDA DOS JOGADORES (caça de 12/11/2026, FX-SEG-A): mora na camada dela e
   * some junto, com o claro, como na imagem exportada (`lib/mapImageExport.ts`). A parede não tapa nem aparece, e a
   * tocha presa nela boiaria na linha dela (dos dois lados, agora que nada tapa) e a entregaria. Preso também numa
   * parede que o jogador vê, fica. Só no mapa v2, como a parede.
   *
   * O que pende da parede da sala secreta fechada, virado para dentro dela, é dela (`penduradoNaSecreta.ts`).
   */
  const objetosDoJogador = ((): MapData['props'] => {
    const naCamada = semOsPenduradosDaSecreta(naCamadaDoJogador('objeto', map.props), map.walls, map.grid, secretRoomRings)
    return cortaVisaoPorCamada ? semOsDaParedeEscondida(naCamada, map.walls, map.grid, foraDaCamadaDoJogador) : naCamada
  })()
  /**
   * CONSTRUÇÃO QUE TAPA A VISÃO (12/11/2026, decisão do mestre; `lib/obstaculosDeObjeto.ts`). Entra no motor por
   * `visionSegments`, que lê os objetos do mapa que recebe: TODA conta de olhar deste recorte (a autoridade, a
   * enviada, a espiada, o cone pelo vão, o claro das luzes) recebe `mapaDaVisao`, com a MESMA lista. Senão vaza:
   * só a autoridade tapando, o jogador veria o chão de trás aceso e vazio e o explorado guardaria a planta de trás;
   * só a enviada, iria no pacote o que está atrás.
   * A REGRA DE OURO, como a da parede de camada escondida (FX-SEG-A): a construção que o jogador não recebe (camada
   * escondida dele, alguma amostra em sala secreta fechada; escondida e secreta já não tapam em
   * `objetoTapaVisao`) não tapa — a sombra contaria que ela existe. A que contém quem olha não tapa para ele
   * (`dentroDeConstrucao`, abaixo). Sem construção que tape, `mapaDaVisao` é o próprio `map` (nada muda).
   */
  const propsQueTapam = objetosDoJogador.filter((p) => objetoTapaVisao(p) && !propSamplePoints(p).some(inSecretRoom))
  /**
   * CARIMBO QUE TAPA A VISÃO (auditoria de 16/11/2026), a mesma regra de ouro: o com "Tapa a visão" que o jogador não
   * recebe (camada escondida dele, pé em sala secreta fechada, como `carimboEscondidoDosJogadores`) sai da lista que o motor lê (`trechosDosCarimbosQueTapam`, em `visionSegments`). Sem nenhum, a MESMA lista.
   */
  const carimbosDaVisao = semCarimbosQueTapamEscondidos(map.carimbos, (c) => !jogadorVeItem('carimbo', c) || inSecretRoom(c))
  const mapaDosCarimbos: MapData = carimbosDaVisao === map.carimbos ? map : { ...map, carimbos: carimbosDaVisao }
  const mapaDaVisao: MapData =
    propsQueTapam.length === 0
      ? map.props.length === 0
        ? mapaDosCarimbos
        : { ...mapaDosCarimbos, props: SEM_PROPS }
      : { ...mapaDosCarimbos, props: propsQueTapam }
  // CIDADE GRANDE (P35): das casas, só as que o raio das fichas alcança. Com escuro, a luz de longe também olha: a lista inteira.
  const alcance =
    map.cidade === undefined || darkRoomsOnLayer.length > 0 || cenaNoEscuro(map, noite ? 'noite' : PERIODO_PADRAO)
      ? undefined
      : ownTokens.map((t) => [t.x - radiusOf(t), t.y - radiusOf(t), t.x + radiusOf(t), t.y + radiusOf(t)] as const)
  const segmentsOfWalls = (walls: Wall[], ate: typeof alcance): Segment[] => visionSegments(walls === map.walls ? mapaDaVisao : { ...mapaDaVisao, walls }, peekDoorIds, undefined, ate)
  const authoritySegments = ownTokens.length > 0 ? segmentsOfWalls(authorityWalls, alcance) : []
  /** O olho do guarda (`guardAlerts`): todas as paredes, a da sala secreta e a da zona oculta inclusive. */
  const guardSegments = (): Segment[] => {
    if (paredesDeVerdade !== null) return segmentsOfWalls(paredesDeVerdade.map(secretDoorAsWall), undefined)
    return authorityWalls === knownWalls && alcance === undefined ? authoritySegments : segmentsOfWalls(knownWalls, undefined)
  }

  /**
   * VER ATRAVÉS DAS PAREDES DA SALA (`RoomMeta.dentroVeFora` / `foraVeDentro`).
   * Para cada ficha, as Salas cujas paredes o raycast DELA ignora: estritamente
   * dentro (em cima do muro é fora) com "De dentro, vê lá fora", ou fora com
   * "De fora, vê aqui dentro" e sem teto — o teto vence.
   *
   * Parede da Sala = parede ligada à borda dela (`Wall.regionId`), portas
   * inclusive: porta fechada é parte do muro, e a porta secreta (já parede em
   * `knownWalls`, com o vínculo do pedaço) também — se ela segurasse o olhar
   * num muro transparente, a sombra do tamanho de uma porta entregaria a
   * passagem. Parede desenhada à mão sobre o muro, sem vínculo, segura como
   * sempre; a da sub-sala é da sub-sala.
   *
   * Só o OLHAR muda: o conteúdo do outro lado passa pelas mesmas perguntas de
   * sempre (sala secreta, teto, cômodo, escuro, camada, piso), e a
   * colisão nem passa por aqui. Só entra Sala que o jogador pode conhecer
   * (`playerRegions`), na camada visível (como a sala escura) e fora de prédio
   * de teto fechado para ele. Sem Sala com o campo, nada abaixo roda.
   */
  const seeThroughRooms = regioesNaCamada.filter(
    (r) => (r.room?.dentroVeFora === true || r.room?.foraVeDentro === true) && !isInteriorRoom(r),
  )
  const playerRegionIds = seeThroughRooms.length === 0 ? null : new Set(playerRegions.map((r) => r.id))
  const knownSeeThroughRooms = playerRegionIds === null ? [] : seeThroughRooms.filter((r) => playerRegionIds.has(r.id))
  const seeThroughIdsOf = (t: Token): string[] =>
    knownSeeThroughRooms
      .filter((r) =>
        strictlyInside(r.points, { x: t.x, y: t.y }) ? r.room?.dentroVeFora === true : r.room?.foraVeDentro === true && !roomHasRoof(r.room),
      )
      .map((r) => r.id)
  /** Por ficha (mesmo índice de `ownTokens`); vazio = enxerga como sempre. */
  const seeThroughByToken: readonly string[][] = knownSeeThroughRooms.length === 0 ? [] : ownTokens.map(seeThroughIdsOf)
  /**
   * A CONSTRUÇÃO QUE CONTÉM QUEM OLHA não tapa para ele (12/11/2026): a ficha posta dentro da torre (pino de
   * viagem, o mestre a pôs lá) não fica cega. Por ficha, mesmo índice de `ownTokens`; vazio = nenhuma.
   * O TORREÃO COM CANHÃO (25/12/2026) também não tapa para quem está encostada nele e pode pegar o canhão: ela atira de
   * cima dele, e com a torre na frente não via nem o próprio tiro. A mão dela é a mesma do pedido (`mapaDaMao`, em
   * `net/sessao/canhaoNaSessao.ts`): a parede da sala secreta fechada não fica no meio, senão ela pegava o canhão e a torre não abria.
   */
  const canhoesQueTapam = propsQueTapam.filter((p) => canhaoLigado(p) && marcaDoCanhao(p, trancadosPeloPuzzle(map)) === 'todos')
  const mapaDaMao = canhoesQueTapam.length === 0 ? map : { ...map, walls: knownWalls.filter((w) => soltasNaTela.has(w) || !isSecretRoomWall(w)) }
  // A CASA LEVE em que a ficha está (P30), como a construção: ela não fica cega lá dentro.
  const casaEmQueEsta = (t: Token): string[] => oQueCobreOPonto(map, t).map((c) => c.lugar)
  const dentroDeConstrucao: readonly string[][] =
    propsQueTapam.length === 0 && map.cidade === undefined
      ? []
      : ownTokens.map((t) => [...casaEmQueEsta(t), ...construcoesQueContem(propsQueTapam, map.grid, { x: t.x, y: t.y }), ...canhoesQueTapam.filter((p) => encostadaNoCanhao(p, t, mapaDaMao)).map((p) => p.id)])
  /**
   * Os obstáculos de `walls` sem as paredes das Salas `ids` e sem as construções
   * que contêm a ficha. Cacheado pelo conjunto: fichas na mesma situação dividem
   * a lista, e o contorno do chão vem do cache de `visionSegments` (mesma
   * referência de `floor`).
   */
  const seeThroughSegments = (cache: Map<string, Segment[]>, base: Segment[], walls: readonly Wall[], floor: FloorPiece[], i: number, mapa: MapData, ate: typeof alcance): Segment[] => {
    const ids = seeThroughByToken[i] ?? []
    const dentro = dentroDeConstrucao[i] ?? []
    if (ids.length === 0 && dentro.length === 0) return base
    const key = `${ids.join('|')}#${dentro.join('|')}`
    const cached = cache.get(key)
    if (cached !== undefined) return cached
    const through = new Set(ids)
    const paredes = ids.length === 0 ? walls : walls.filter((w) => w.regionId === undefined || !through.has(w.regionId))
    const segments = visionSegments({ ...mapa, walls: [...paredes], floor }, peekDoorIds, dentro.length === 0 ? undefined : new Set(dentro), ate)
    cache.set(key, segments)
    return segments
  }
  const authoritySeeThrough = new Map<string, Segment[]>()
  /** Os obstáculos da autoridade para a ficha `i` (as paredes que ela atravessa fora). */
  const authoritySegmentsOf = (i: number): Segment[] => noAr.has(ownTokens[i]?.id ?? '') ? SEM_OBSTACULOS : seeThroughSegments(authoritySeeThrough, authoritySegments, authorityWalls, map.floor, i, mapaDaVisao, alcance)
  let authoritySegmentsInteiros: Segment[] | null = null
  const authoritySeeThroughInteiros = new Map<string, Segment[]>()
  /** Os mesmos, sem parar no raio dela: a luz "Vista de longe" se olha de mais longe, e as casas do caminho seguram. */
  const authoritySegmentsDeLonge = (i: number): Segment[] => {
    if (alcance === undefined || noAr.has(ownTokens[i]?.id ?? '')) return authoritySegmentsOf(i)
    authoritySegmentsInteiros ??= segmentsOfWalls(authorityWalls, undefined)
    return seeThroughSegments(authoritySeeThroughInteiros, authoritySegmentsInteiros, authorityWalls, map.floor, i, mapaDaVisao, undefined)
  }
  // O escuro lê `objetosDoJogador`, que mora junto das paredes da autoridade: só depois deles.
  const darkness = darknessForPlayer(openDarkRooms)
  const authorityByToken = visionByToken(authoritySegmentsOf)
  /**
   * ESCURO DO CONE PELO VÃO: o de sempre mais as salas escuras de dentro DESTE
   * prédio. Elas ficam fora de `darkness` de propósito (o jogador não recebe
   * cômodo interior, e o corte na visão enviada desenharia o formato dele),
   * mas a janela deixa olhar lá dentro — sem elas, o guarda no depósito escuro
   * saía no pacote pelo cone. O corte aqui só vira as CÉLULAS do cone, que já
   * são o que o jogador vê do interior. `null` = este prédio não tem cômodo
   * escuro: o cone usa o olhar da autoridade já calculado.
   */
  const glimpseDarkness = new Map<ClosedRoof, Darkness | null>()
  const glimpseDarknessOf = (roof: ClosedRoof): Darkness | null => {
    const cached = glimpseDarkness.get(roof)
    if (cached !== undefined) return cached
    const subtree = subtreeIds(map.regions, roof.id)
    const inside = darkRoomsOnLayer.filter(
      (r) => isInteriorRoom(r) && r.id !== roof.id && (subtree.has(r.id) || mostly(interiorSamples(r.points, r.points), (p) => inRoof(roof, p))),
    )
    const dark = inside.length === 0 ? null : darknessForPlayer([...openDarkRooms, ...inside])
    glimpseDarkness.set(roof, dark)
    return dark
  }
  const authorityVision = authorityByToken.flat()
  const rings = boxRings(authorityVision)
  // Anéis por ficha, para "ler só de perto".
  const pinReaders: PinReader[] = ownTokens.flatMap((t, i) => (noAr.has(t.id) ? [] : [{ x: t.x, y: t.y, piso: t.piso, sight: boxRings(authorityByToken[i]) }]))
  /**
   * CAMADAS NA VISÃO ENVIADA (revisão da fatia 6, decisão do orquestrador,
   * PENDENTE de confirmação do usuário): o que o jogador não vê não existe
   * para a visão DELE. Peça de chão e parede de camada escondida dos jogadores
   * saem dos segmentos da visão enviada — senão o polígono `vision` desenha o
   * contorno delas, embora o pacote venha sem nenhuma. A autoridade (o que
   * entra no pacote) fica sem a parede também (`authorityWalls`, a regra da
   * decisão 30, FX-SEG-A); a peça de chão segue nela. Só no mapa v2: o recorte
   * do mapa de antes é o de b934f2a1 byte a byte (`fogFilter.camadas.test.ts`),
   * e lá a camada oculta some para todos. `cortaVisaoPorCamada` mora lá em
   * cima, junto das paredes da autoridade.
   */
  const pecasForaDaCamada = cortaVisaoPorCamada ? new Set(map.floor.filter((f) => !camadas.jogadorVeItem('peca', f)).map((f) => f.id)) : new Set<string>()
  const playerFloorForVision = sobOsFechados.lista(map.floor, pecasForaDaCamada.size === 0 ? hiddenFloorIds : new Set([...hiddenFloorIds, ...pecasForaDaCamada]))
  // A ÁGUA conta como Chão (`chaoQueLimita`) e segue o Chão dela na visão enviada: nenhuma com a camada Chão
  // escondida dos jogadores, nunca a secreta (`aguasDaVisaoDoJogador`, F-N13 da 0.5.62). A autoridade fica com todas.
  const aguasDaVisao = aguasDaVisaoDoJogador(map.aguas, !cortaVisaoPorCamada || camadas.jogadorVe('chao'))
  /**
   * FORMAS QUE SÃO CHÃO NA VISÃO ENVIADA (levantamento de 25/11/2026, Nº 19: Sala, região com fundo e desenho cheio
   * contam como Chão em `chaoQueLimita`). A mesma regra das peças (`hiddenFloorIds`, `pecasForaDaCamada`): a forma
   * que o jogador não recebe — sala secreta fechada e o que está dentro dela, desenho secreto, camada escondida
   * dele, a maioria em sala secreta fechada ou sob teto fechado — não é chão para a visão DELE, senão a borda do anel
   * desenhava o formato dela (ao vivo a secreta fechada é o chão de fora, nada mais). A autoridade fica com todas.
   */
  // Teto fechado entra como nas peças: o prédio (e o que mora nele) não é chão para quem está fora, senão a visão
  // passava pela janela e desenhava o interior (o cone pelo vão volta pelo `floorForGlimpse`, com a autoridade).
  const emAreaEscondida = (amostras: readonly RegionPoint[]): boolean =>
    (secretRoomRings.length > 0 || closedRoofs.length > 0) && mostly(amostras, (p) => inAnyRing(secretRoomRings, p) || underClosedRoof(p))
  const regioesForaDaVisao = new Set(
    map.regions
      .filter(
        (r) =>
          secretRoomIds.has(r.id) ||
          isClosedSecret(r) ||
          !jogadorVeItem('regiao', r) ||
          emAreaEscondida(interiorSamples(r.points, r.points)),
      )
      .map((r) => r.id),
  )
  const desenhosForaDaVisao = new Set(
    map.drawings
      .filter((d) => d.secret === true || !jogadorVeItem('desenho', d) || emAreaEscondida(drawingSamplePoints(d)))
      .map((d) => d.id),
  )
  const regioesDaVisao = listaSemIds(map.regions, regioesForaDaVisao)
  const desenhosDaVisao = listaSemIds(map.drawings, desenhosForaDaVisao)
  // A TINTA também é chão ali (`pecasDaTinta`): sai da visão dele o pincel e a borracha que moram na área
  // escondida (sala secreta fechada, como `texturasForaDaSalaSecreta`, teto fechado) e tudo com a camada Terreno
  // escondida dele. O balde da forma que ele não recebe já cai com ela (`regioesDaVisao`, `desenhosDaVisao`).
  const texturasDaVisao =
    map.texturas === undefined
      ? undefined
      : !terrenoVisivel
        ? SEM_TEXTURAS
        : listaSemIds(
            map.texturas,
            new Set(map.texturas.filter((t) => (t.tipo === 'pincel' || t.tipo === 'borracha') && emAreaEscondida(t.pontos)).map((t) => t.id)),
          )
  const formasDaVisaoMudaram = regioesDaVisao !== map.regions || desenhosDaVisao !== map.drawings || texturasDaVisao !== map.texturas
  // A areia pintada no mar do fundo segue a água: com o Chão escondido dela, não limita a visão enviada.
  const semAreiaDoFundo = map.ladoDeFora?.areia !== undefined && cortaVisaoPorCamada && !camadas.jogadorVe('chao')
  const mapaDaVisaoDoJogador: MapData =
    aguasDaVisao === map.aguas && !formasDaVisaoMudaram && !semAreiaDoFundo
      ? mapaDaVisao
      : { ...mapaDaVisao, ...(semAreiaDoFundo ? { ladoDeFora: undefined } : {}), aguas: aguasDaVisao, regions: regioesDaVisao, drawings: desenhosDaVisao, texturas: texturasDaVisao }
  /** O Chão que limita a visão DELA, o mesmo que a visão enviada usa: é por ele que a lembrança de fora do Chão sai (`esquecerForaDoChao`). */
  const chaoDaVisao = chaoQueLimita({ ...mapaDaVisaoDoJogador, floor: playerFloorForVision })
  /**
   * Chão da conta do cone DESTE prédio: o do jogador mais as peças que só o
   * teto dele escondia ou cortava (o chão que o balde cria ao encher o interior). Sem
   * elas, a borda do chão da rua passava exatamente na janela e barrava o
   * olhar: prédio com chão próprio nunca tinha cone. Peça em sala secreta
   * continua fora — a borda dela segue barrando o cone. O olhar
   * daqui nunca sai no fio: vira só as células do cone, e o cone nunca passa
   * da conta da autoridade.
   */
  const floorForGlimpse = (roof: ClosedRoof): FloorPiece[] => {
    const own = new Set(
      map.floor
        .filter((f) => hiddenFloorIds.has(f.id) && mostly(floorPieceSamples(f), (p) => inRoof(roof, p) && !inAnyRing(secretRoomRings, p)))
        .map((f) => f.id),
    )
    return chaoSob(closedRoofs.filter((outro) => outro !== roof), underClosedRoof).lista(map.floor, new Set([...hiddenFloorIds].filter((id) => !own.has(id))))
  }
  glimpses.push(
    ...glimpsesThroughOpenings({
      map,
      roofs: closedRoofs,
      walls: knownWalls,
      // TERRENO ALTO: de cima ninguém olha pela janela de baixo.
      tokens: olhoDeCima ? [] : ownTokens,
      // Prédio sem cômodo escuro reaproveita o olhar da autoridade já calculado.
      authorityFor: (roof, token, i) => {
        // Do ar também não: o telhado está embaixo dela.
        if (noAr.has(token.id)) return []
        const dark = glimpseDarknessOf(roof)
        return dark === null ? authorityByToken.slice(i, i + 1).flat() : sightFrom(token, authoritySegmentsOf(i), dark)
      },
      sightFor: (roof, token, segments) => noAr.has(token.id) ? [] : sightFrom(token, segments, glimpseDarknessOf(roof) ?? darkness),
      peekDoorIds,
      // A conta do jogador vista de dentro deste prédio: as paredes que ele
      // recebe, mais a mobília DESTE prédio (que o cone vai mostrar) — nunca a
      // de outro prédio fechado nem a da sala secreta.
      segmentsFor: (roof) =>
        visionSegments(
          {
            // As construções que tapam (`mapaDaVisao`), as mesmas das duas visões.
            ...mapaDaVisao,
            walls: knownWalls.filter((w) => !isSecretRoomWall(w) && (interiorRoofOf(w) ?? roof) === roof),
            floor: floorForGlimpse(roof),
          },
          peekDoorIds,
        ),
    }),
  )

  /**
   * VER PELA PORTA ABERTA DE PRÉDIO FECHADO. Ficha do jogador no vão de uma
   * porta aberta (e destrancada) do CONTORNO de um prédio de teto fechado — ao
   * alcance dela, a mesma conta de `lib/doorReach.ts` que o host usa para
   * abrir porta — espia o lado de dentro. O teto continua fechado: só o que a
   * visão DESSA ficha alcança pela porta sai do teto (`roofHides`). O raycast já
   * para nas paredes de dentro, então quem espia vê o cômodo em frente à porta
   * e não o prédio inteiro. Prédio de geometria indecidível nunca é espiado.
   */
  const peekerIndexes = new Set<number>()
  const peekedRoofIds = new Set<string>()
  const openDoors =
    olhoDeCima || ownTokens.length === 0 || closedRoofs.length === 0
      ? []
      : knownWalls.filter((w) => !w.hidden && isDoorPassable(w.door) && !isSecretRoomWall(w))
  // Porta aberta ao alcance de alguma ficha do jogador: poucas, então o teste de contorno (o caro) só roda nelas.
  const doorsInReach = openDoors.filter((w) => olhosNoChao.some((t) => tokenReachesDoor(t, w, map.grid)))
  for (const roof of closedRoofs) {
    if (roof.broken) continue
    const doors = doorsInReach.filter((w) => wallLineSamples(w).every((p) => pointOnPolygonBorder(p, roof.points)))
    if (doors.length === 0) continue
    ownTokens.forEach((t, i) => {
      if (noAr.has(t.id) || !doors.some((d) => tokenReachesDoor(t, d, map.grid))) return
      peekerIndexes.add(i)
      peekedRoofIds.add(roof.id)
    })
  }
  // O TELHADO DO VIZINHO (22/12/2026, item 20): de dentro de uma casa, o cone pela porta aberta sem encostar nela.
  if (openDoors.length > 0 && lerCoberturas(map.coberturas)?.telhado?.ligado === true) {
    ownTokens.forEach((t, i) => {
      if (noAr.has(t.id)) return
      const aqui = { x: t.x, y: t.y }
      const dentroDe = roofBoxes.filter((roof) => !roof.broken && inRoof(roof, aqui) && !pointOnPolygonBorder(aqui, roof.points))
      if (dentroDe.length === 0) return
      const olhar = boxRings(authorityByToken[i])
      for (const roof of tetosVistosDeDentro({ dentroDe, fechados: closedRoofs, portas: openDoors, inRoof, ve: (p) => inAnyRing(olhar, p) })) {
        peekerIndexes.add(i)
        peekedRoofIds.add(roof.id)
      }
    })
  }
  // Por ficha (`authorityByToken`): com escuro uma ficha tem vários anéis, e o índice de `authorityVision` não é o dela.
  const peekVision = authorityByToken.filter((_, i) => peekerIndexes.has(i)).flat()
  const peekRings = boxRings(peekVision)
  const inPeekCone = (point: RegionPoint): boolean => peekRings.length > 0 && inAnyRing(peekRings, point)
  /** Teto fechado que ninguém do jogador está espiando: esconde como sempre. */
  const unpeekedRoofs = closedRoofs.filter((roof) => !peekedRoofIds.has(roof.id))
  const unpeekedRoofsNear = porBloco(unpeekedRoofs)
  const inUnpeekedRoof = (point: RegionPoint): boolean => unpeekedRoofsNear(point).some((roof) => inRoof(roof, point))
  /**
   * O ponto está sob teto fechado para este jogador. Dentro do prédio espiado,
   * o cone de quem está no vão fica de fora; um prédio de teto fechado DENTRO
   * do espiado continua escondendo o dele (`inUnpeekedRoof`). Cobre também o
   * cone pelo vão (`inClosedRoof`, que já descontou `inGlimpseOf`).
   */
  const roofHides = (point: RegionPoint): boolean => {
    if (peekRings.length === 0) return inClosedRoof(point)
    return inUnpeekedRoof(point) || (inClosedRoof(point) && !inPeekCone(point))
  }
  /** Parede de dentro de um teto que ninguém espia. */
  const isUnderUnpeekedRoof = peekRings.length === 0 ? isUnderClosedRoof : wallUnderRoofs(unpeekedRoofs)
  /** Parede de dentro de um prédio espiado (e só dele): candidata a sair pelo cone. */
  const isPeekInterior = (w: Wall): boolean => peekRings.length > 0 && isUnderClosedRoof(w) && !isUnderUnpeekedRoof(w)

  // `knownWalls` (e não `map.walls`): a porta/estante da sala secreta chega ao
  // jogador disfarçada de parede, e a sombra dela precisa sair igual.
  const playerWalls = knownWalls.flatMap((w): Wall[] => {
    if (isSecretRoomWall(w)) return []
    // Parede de camada escondida dos jogadores: fora da visão enviada (ver `pecasForaDaCamada`).
    if (cortaVisaoPorCamada && !camadas.jogadorVeItem('parede', w)) return []
    const roof = interiorRoofOf(w)
    return roof === undefined ? [w] : glimpsedInteriorWall(w, roof)
  })
  const wallsChanged = playerWalls.length !== knownWalls.length || playerWalls.some((w, i) => w !== knownWalls[i])
  // Por ficha (mesmo índice de `ownTokens`) para a MEMÓRIA POR FICHA (`eyes`); `vision` é a união.
  let visionByTokenSent: RegionPoint[][][] = authorityByToken
  let vision = authorityVision
  if (ownTokens.length > 0 && (wallsChanged || playerFloorForVision !== map.floor || aguasDaVisao !== map.aguas || semAreiaDoFundo || formasDaVisaoMudaram)) {
    // As construções que tapam: as MESMAS da autoridade (`mapaDaVisao`), senão as duas visões divergem e vaza.
    const playerSegments = visionSegments({ ...mapaDaVisaoDoJogador, walls: playerWalls, floor: playerFloorForVision }, peekDoorIds, undefined, alcance)
    /**
     * Quem espia enxerga com as paredes de dentro do prédio espiado INTEIRAS e
     * com o chão dele: são elas que param o raio no cômodo da frente. Sem elas
     * a visão enviada atravessaria o prédio e desenharia na névoa o que está
     * atrás da divisória. As paredes que o raio acerta são as que o cone vê —
     * e só essas saem no pacote (`peekedWallForPlayer`).
     */
    const peekWalls =
      peekerIndexes.size === 0 ? playerWalls : [...playerWalls, ...knownWalls.filter((w) => !isSecretRoomWall(w) && isPeekInterior(w) && !(cortaVisaoPorCamada && !camadas.jogadorVeItem('parede', w)))]
    const sobOsNaoEspiados = chaoSob(unpeekedRoofs, inUnpeekedRoof)
    const peekFloor =
      peekerIndexes.size === 0
        ? playerFloorForVision
        : sobOsNaoEspiados.lista(map.floor, new Set(map.floor.filter((f) => pecasForaDaCamada.has(f.id) || sobOsNaoEspiados.escondida(f)).map((f) => f.id)))
    const peekSegments = peekerIndexes.size === 0 ? playerSegments : visionSegments({ ...mapaDaVisaoDoJogador, walls: peekWalls, floor: peekFloor }, peekDoorIds, undefined, alcance)
    // VER ATRAVÉS DAS PAREDES: a visão enviada atravessa as MESMAS paredes que a da autoridade.
    const playerSeeThrough = new Map<string, Segment[]>()
    const peekSeeThrough = new Map<string, Segment[]>()
    const sentSegmentsOf = (i: number): Segment[] =>
      peekerIndexes.has(i)
        ? seeThroughSegments(peekSeeThrough, peekSegments, peekWalls, peekFloor, i, mapaDaVisaoDoJogador, alcance)
        : seeThroughSegments(playerSeeThrough, playerSegments, playerWalls, playerFloorForVision, i, mapaDaVisaoDoJogador, alcance)
    visionByTokenSent = ownTokens.map((t, i) => sightFrom(t, sentSegmentsOf(i), darkness))
    vision = visionByTokenSent.flat()
  }
  return { chaoDaVisao, knownWalls, brokenRoofIds, roofBoxes, inRoof, closedRoofs, closedRoofIds, underClosedRoof, glimpses, inGlimpse, inClosedRoof, inRoomHiddenFromPlayer, brushed, inBrushReveal, openSamples, swallowedByClosedRoof, underRoofIds, interiorRoofOf, glimpsedInteriorWall, roofs, hiddenFloorIds, chaoDeFora: sobOsFechados.deFora, shownCells, insideClosedSecretRoom, isSecretRoomWall, soltasNaTela, objetosDoJogador, mapaDaVisao, guardSegments, authoritySegmentsDeLonge, darkness, authorityByToken, authorityVision, rings, pinReaders, peekerIndexes, peekedRoofIds, peekVision, peekRings, inPeekCone, roofHides, isPeekInterior, visionByTokenSent, vision }
}
