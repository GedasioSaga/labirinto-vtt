import type { Carimbo, Light, MapData, RegionPoint } from '../../types/map'
import { amostrasNosAneis, type BoxedRing, type BoxedRoom, boxOf, boxRooms, inAnyRing, inRoomInclusive, inRoomStrictly, ringReachesInto } from './caixas'
import { pointInPolygonInclusive, pointOnPolygonBorder } from '../roomNesting'
import { roomHasRoof, roomIsComodo } from '../roomOps'
import { isUsablePolygon } from './salaSecreta'
import { computeContourSamples, interiorSamples, mostly } from './amostras'
import { type Exploration, isPointExplored } from '../exploration'
import { pointInRing, signedArea } from '../floorContour'
import { cacheDoRecorte } from '../cacheDoRecorte'
import { chaveDoEscondido } from '../agua/recorte'
import { hasLineOfSight } from '../visibility'
import type { ShapeOutline } from './pincelNoChao'
import { pegadaDoCarimbo } from '../carimbosQueBarram'
import type { OlharDeCima, PlayerOnlyView } from './tiposDaVista'
import type { faseDasParedesTetosEVisao } from './faseDasParedesTetosEVisao'
import type { faseDasSalasSecretas } from './faseDasSalasSecretas'
import type { faseDasZonasOcultas } from './faseDasZonasOcultas'
import type { faseDasCamadasEDosOlhos } from './faseDasCamadasEDosOlhos'

/**
 * CÔMODOS: o que está à vista agora, os cômodos conhecidos e lembrados, e o que é conhecido ou explorado fora do escondido.
 *
 * Fase de `recorteDoGrupo` (`lib/fogFilter.ts`): roda no mesmo ponto e na
 * mesma ordem de antes, recebe o que as fases anteriores calcularam e devolve
 * o que as próximas usam. Saiu do fogFilter sem mudar comportamento (Fase 3).
 */
export function faseDosComodos(ctx: {
  authoritySegmentsOf: ReturnType<typeof faseDasParedesTetosEVisao>['authoritySegmentsOf']
  authorityVision: ReturnType<typeof faseDasParedesTetosEVisao>['authorityVision']
  brushed: ReturnType<typeof faseDasParedesTetosEVisao>['brushed']
  closedRoofIds: ReturnType<typeof faseDasParedesTetosEVisao>['closedRoofIds']
  closedSecretSubtreeIds: ReturnType<typeof faseDasSalasSecretas>['closedSecretSubtreeIds']
  deCima: OlharDeCima | null
  explored: Exploration | undefined
  glimpses: ReturnType<typeof faseDasParedesTetosEVisao>['glimpses']
  hiddenByZone: ReturnType<typeof faseDasParedesTetosEVisao>['hiddenByZone']
  inBrushReveal: ReturnType<typeof faseDasParedesTetosEVisao>['inBrushReveal']
  inConcealZone: ReturnType<typeof faseDasZonasOcultas>['inConcealZone']
  inRoof: ReturnType<typeof faseDasParedesTetosEVisao>['inRoof']
  inRoomHiddenFromPlayer: ReturnType<typeof faseDasParedesTetosEVisao>['inRoomHiddenFromPlayer']
  inSecretRoom: ReturnType<typeof faseDasSalasSecretas>['inSecretRoom']
  map: MapData
  olhoDeCima: boolean
  openSamples: ReturnType<typeof faseDasParedesTetosEVisao>['openSamples']
  outsideZones: ReturnType<typeof faseDasParedesTetosEVisao>['outsideZones']
  ownTokens: ReturnType<typeof faseDasCamadasEDosOlhos>['ownTokens']
  peekRings: ReturnType<typeof faseDasParedesTetosEVisao>['peekRings']
  playerConcealZones: ReturnType<typeof faseDasZonasOcultas>['playerConcealZones']
  regioesNaCamada: ReturnType<typeof faseDasCamadasEDosOlhos>['regioesNaCamada']
  rings: ReturnType<typeof faseDasParedesTetosEVisao>['rings']
  roofBoxes: ReturnType<typeof faseDasParedesTetosEVisao>['roofBoxes']
  roofHides: ReturnType<typeof faseDasParedesTetosEVisao>['roofHides']
  secretRoomIds: ReturnType<typeof faseDasSalasSecretas>['secretRoomIds']
  secretRooms: ReturnType<typeof faseDasSalasSecretas>['secretRooms']
  seenRooms: PlayerOnlyView['seenRooms']
  swallowedByClosedRoof: ReturnType<typeof faseDasParedesTetosEVisao>['swallowedByClosedRoof']
  underRoofIds: ReturnType<typeof faseDasParedesTetosEVisao>['underRoofIds']
}) {
  const { authoritySegmentsOf, authorityVision, brushed, closedRoofIds, closedSecretSubtreeIds, deCima, explored, glimpses, hiddenByZone, inBrushReveal, inConcealZone, inRoof, inRoomHiddenFromPlayer, inSecretRoom, map, olhoDeCima, openSamples, outsideZones, ownTokens, peekRings, playerConcealZones, regioesNaCamada, rings, roofBoxes, roofHides, secretRoomIds, secretRooms, seenRooms, swallowedByClosedRoof, underRoofIds } = ctx


  // Ponto na sala secreta FECHADA nunca está à vista: a autoridade olha através dela (F09, "Duas visões"), e o de dentro continua escondido.
  // TERRENO ALTO: o que o chão do piso de quem olha cobre (debaixo da passarela, dentro da torre) não está à vista.
  const cobertoDeCima = deCima === null ? null : deCima.cobre
  const isVisible = (point: RegionPoint): boolean =>
    !hiddenByZone(point) && !inSecretRoom(point) && (inAnyRing(rings, point) || inBrushReveal(point)) && (cobertoDeCima === null || !cobertoDeCima(point))

  /**
   * A ficha está DENTRO da Sala: estritamente dentro (em cima do muro ainda é
   * fora, mesma regra do teto) e num ponto que o jogador pode saber — nem zona
   * oculta, nem sala secreta. Vale para o texto de entrada e para o cômodo.
   */
  const isStrictlyInsideReadableRoom = (points: readonly RegionPoint[], p: RegionPoint): boolean =>
    pointInPolygonInclusive(p, points) && !pointOnPolygonBorder(p, points) && !inConcealZone(p) && !inSecretRoom(p)

  /**
   * CÔMODO LEMBRADO (`RoomMeta.comodo`). Candidato é o cômodo que o jogador
   * PODERIA receber: nem oculto, nem secreto, nem dentro de sala secreta ou de
   * prédio de teto fechado para ele — ali quem manda é o teto, e lembrar do
   * cômodo não pode abrir prédio nenhum. Conhecido é o que ele vê agora (ficha
   * dentro, ou o anel de visão entrando nele pela porta), o que já lembrava
   * (`seenRooms`) e o de interior já explorado ("Revelar planta").
   *
   * Conhecido, o cômodo sai INTEIRO: a Sala e o que é planta lá dentro (pino,
   * marcador, desenho, linha, escada, porta com o estado lembrado). Ficha, luz e
   * objeto continuam exigindo a visão de agora. Não conhecido, NADA de dentro
   * sai — nem a silhueta, que é o que o teto por cômodo entregava.
   */
  const comodoCandidates = regioesNaCamada.filter(
    (r) =>
      roomIsComodo(r.room) &&
      !r.hidden &&
      !r.secret &&
      !secretRoomIds.has(r.id) &&
      isUsablePolygon(r.points) &&
      !underRoofIds.has(r.id) &&
      !swallowedByClosedRoof(r),
  )
  // As amostras que contam (`openSamples`): o pincel que deixa parte do
  // cômodo escondida não o faz "lembrado" — senão o corredor pintado
  // entregava o polígono do cômodo inteiro, e a planta de dentro com ele.
  const comodoSamples = (room: BoxedRoom): readonly RegionPoint[] => openSamples(interiorSamples(room.points, room.points), { points: room.points, closed: true })
  /** Ele vê dentro do cômodo AGORA: ficha dentro, amostra à vista ou anel de visão entrando nele (sem o explorado). */
  const seesIntoNow = (room: BoxedRoom): boolean => {
    if (!olhoDeCima && ownTokens.some((t) => isStrictlyInsideReadableRoom(room.points, { x: t.x, y: t.y }))) return true
    if (comodoSamples(room).some(isVisible)) return true
    // TERRENO ALTO: o anel de quem olha de cima entra no cômodo de baixo só por onde o chão dele não cobre
    // (sem isto, do 1º piso de um prédio fechado saía o nome da sala do térreo).
    return authorityVision.some((ring) => ringReachesInto(ring, room, (p) => !inConcealZone(p) && !inSecretRoom(p) && (cobertoDeCima === null || !cobertoDeCima(p))))
  }
  // Explorado dentro da sala secreta fechada não conta (N3: a memória a marca como chão vazio; ver `isPointExploredOpen`, definida mais abaixo).
  const seesInto = (room: BoxedRoom): boolean =>
    seesIntoNow(room) || (explored !== undefined && comodoSamples(room).some((p) => !inSecretRoom(p) && isPointExplored(explored, p)))
  const comodoRooms = boxRooms(comodoCandidates)
  /**
   * Zona oculta ativa sobre o interior INTEIRO: a lembrança (`seenRooms`) não
   * vence a zona — mesma régua da Sala comum, que só sai com alguma amostra do
   * interior conhecida FORA da zona. Com a zona revelada, a lembrança volta.
   */
  const hasOpenInterior = (room: BoxedRoom): boolean => outsideZones(interiorSamples(room.points, room.points)).length > 0
  const knownComodos = comodoRooms.filter(
    (room) => hasOpenInterior(room) && (seenRooms?.has(room.id) === true || seesInto(room)),
  )
  const knownComodoIds = new Set(knownComodos.map((room) => room.id))
  const unseenComodos = comodoRooms.filter((room) => !knownComodoIds.has(room.id))
  const unseenComodoIds = new Set(unseenComodos.map((room) => room.id))
  const inUnseenComodo = (p: RegionPoint): boolean => unseenComodos.some((room) => inRoomStrictly(room, p))
  /**
   * A Sala `outer` CONTÉM o cômodo: é MAIOR que ele E cobre a maioria das
   * amostras dele. As duas perguntas, não uma: a Sala de dentro que divide
   * parede com o cômodo e ocupa mais da metade dele (o galpão no canto do
   * pátio, o quarto no fundo da casa) também cobre a maioria das amostras —
   * pela maioria sozinha ela virava "de fora", e a lembrança do cômodo a
   * entregava inteira.
   */
  const containsComodo = (room: BoxedRoom, outer: RegionPoint[], inside: (p: RegionPoint) => boolean): boolean =>
    Math.abs(signedArea(outer)) >= Math.abs(signedArea(room.points)) && mostly(interiorSamples(room.points, room.points), inside)
  /**
   * Prédios de teto — ABERTOS ou fechados — que encostam no cômodo lembrado e
   * NÃO o contêm (a casa no meio do pátio). A lembrança do pátio não vale lá
   * dentro: o teto só esconde enquanto está fechado, e sem esta exclusão a
   * ficha que entra na casa (teto aberto) recebia o interior INTEIRO pelo
   * pátio, inclusive o quarto atrás de porta fechada. O prédio que CONTÉM o
   * cômodo (o quarto lembrado dentro da casa aberta, `containsComodo`) não
   * entra: ali a lembrança é do próprio interior do prédio, e o teto fechado
   * já o apaga.
   */
  const roofsInsideComodo = new Map(
    knownComodos.map((room) => [
      room.id,
      roofBoxes.filter(
        (roof) =>
          roof.maxX >= room.minX &&
          roof.minX <= room.maxX &&
          roof.maxY >= room.minY &&
          roof.minY <= room.maxY &&
          !containsComodo(room, roof.points, (p) => inRoof(roof, p)),
      ),
    ]),
  )
  /**
   * Salas SEM teto que moram dentro do cômodo lembrado (o quarto, Sala comum,
   * dentro da casa-cômodo — o padrão Casa > Quarto da vila). Cada Sala segue a
   * PRÓPRIA regra: a comum sai quando o interior dela é visto ou explorado, o
   * cômodo quando é conhecido. A lembrança do cômodo de fora não vale lá
   * dentro — sem esta exclusão, entrar na sala da frente entregava o quarto de
   * porta trancada inteiro, com os pinos, e a grade do explorado dele.
   * Dentro é "alguma amostra do interior estritamente no cômodo"; a Sala que
   * CONTÉM o cômodo (a casa comum em volta dele, `containsComodo`) não entra.
   */
  // A sala secreta FECHADA (e o que mora nela) não é Sala de dentro do cômodo (N3): para o jogador ela é
  // chão vazio, e excluída da lembrança do cômodo ela virava um buraco preto com o formato dela.
  const plainRooms = boxRooms(
    map.regions.filter((r) => r.room !== undefined && !roomHasRoof(r.room) && isUsablePolygon(r.points) && !closedSecretSubtreeIds.has(r.id)),
  )
  const roomsInsideComodo = new Map(
    knownComodos.map((room) => [
      room.id,
      plainRooms.filter(
        (inner) =>
          inner.id !== room.id &&
          interiorSamples(inner.points, inner.points).some((p) => inRoomStrictly(room, p)) &&
          !containsComodo(room, inner.points, (p) => inRoomInclusive(inner, p)),
      ),
    ]),
  )
  const inNestedRoomOfComodo = (room: BoxedRoom, p: RegionPoint): boolean =>
    (roofsInsideComodo.get(room.id) ?? []).some((roof) => inRoof(roof, p)) ||
    (roomsInsideComodo.get(room.id) ?? []).some((inner) => inRoomInclusive(inner, p))
  /**
   * Planta dentro de cômodo lembrado: conhecida — fora de zona oculta, fora
   * de cômodo ainda não visto DENTRO dele (a despensa no canto da sala), fora
   * de prédio de teto dentro dele (`roofsInsideComodo`) e fora de Sala sem
   * teto dentro dele (`roomsInsideComodo`).
   */
  const inKnownComodo = (p: RegionPoint): boolean =>
    !inConcealZone(p) && !inUnseenComodo(p) && knownComodos.some((room) => inRoomStrictly(room, p) && !inNestedRoomOfComodo(room, p))
  /**
   * MEMÓRIA SEM SPOILER x CÔMODO LEMBRADO: ver dentro do cômodo AGORA
   * (`seesIntoNow`) é ver a planta dele inteira — ela entra na memória da
   * planta (`recallItems`, "visto agora"). Só lembrado (`seenRooms`), o cômodo
   * mostra a versão que ele viu, não o que o mestre mudou lá longe dele.
   */
  const comodosSeenNow = knownComodos.filter(seesIntoNow)
  const inComodoSeenNow = (p: RegionPoint): boolean =>
    comodosSeenNow.length > 0 &&
    !inConcealZone(p) &&
    !inUnseenComodo(p) &&
    comodosSeenNow.some((room) => inRoomStrictly(room, p) && !inNestedRoomOfComodo(room, p))
  /** Ponto que o jogador não recebe por causa da SALA: secreta, de teto fechado ou cômodo ainda não visto. */
  const inHiddenPlace = (p: RegionPoint): boolean => inRoomHiddenFromPlayer(p) || inUnseenComodo(p)
  /**
   * SALA SECRETA FECHADA PARA O QUE SÓ PASSA POR ELA (0.5.62, F-N04 e F-N08): o rio, o lago e o pincel do Ambiente
   * ou da neblina que ATRAVESSAM a sala vão por dentro dela como pelo chão aberto, que é o que ela é para o jogador
   * (a autoridade já olha através dela, "Duas visões"). Cortados na parede, desenhavam o retângulo da sala. O que
   * MORA nela (a maioria das amostras lá dentro) continua escondido, como o desenho (`drawingInHiddenPlace`). Teto
   * fechado, cômodo não visto e zona oculta seguem escondendo. Fora da sala, a mesma conta de `isPointKnown`.
   */
  const escondidoSemASalaSecreta = (p: RegionPoint): boolean => roofHides(p) || inUnseenComodo(p) || inConcealZone(p)
  /** `conhecidoSemASalaSecreta` sem perguntar `escondidoSemASalaSecreta`: para quem já perguntou (o recorte da água). */
  const conhecidoForaDoEscondido = (p: RegionPoint): boolean =>
    !hiddenByZone(p) && (inAnyRing(rings, p) || inBrushReveal(p) || (explored !== undefined && isPointExplored(explored, p)) || inKnownComodo(p))
  const conhecidoSemASalaSecreta = (p: RegionPoint): boolean => !escondidoSemASalaSecreta(p) && conhecidoForaDoEscondido(p)
  /**
   * A CHAVE DO ESCONDIDO DA ÁGUA (M05 da 0.5.62): `escondidoSemASalaSecreta` e `inSecretRoom` só mudam com as salas,
   * as paredes, o grid, os tetos fechados, os cômodos não vistos, as zonas dele e as salas secretas fechadas: a ficha
   * andando não muda nada disso, e o recorte da água lembra a resposta de cada ponto (`lib/agua/recorte.ts`). Com o
   * cone pelo vão ou alguém espiando pela porta o teto depende da visão: sem chave, conta tudo de novo.
   */
  const chaveDoEscondidoDaAgua = (): string | undefined =>
    cacheDoRecorte.ligado && glimpses.length === 0 && peekRings.length === 0
      ? chaveDoEscondido([
          map.regions,
          map.walls,
          map.grid,
          [...closedRoofIds].join(','),
          unseenComodos.map((r) => r.id).join(','),
          secretRooms.map((r) => r.id).join(','),
          ...playerConcealZones,
        ])
      : undefined

  /**
   * LUZ VISTA DE LONGE, fora da visão: marcada pelo mestre, fora de zona
   * oculta, de sala secreta, de teto fechado e de cômodo ainda não visto
   * (`inHiddenPlace`), e com LINHA DE VISÃO livre de uma ficha do jogador até
   * ela sobre os obstáculos da autoridade (porta secreta é parede; porta
   * fechada segura). O raio do jogador não conta.
   */
  const isSeenFromAfar = (light: Light): boolean => {
    if (light.vistaDeLonge !== true) return false
    const point = { x: light.x, y: light.y }
    if (hiddenByZone(point) || inHiddenPlace(point)) return false
    // TERRENO ALTO: de outro piso, o olhar só para nas paredes do piso de quem olha.
    return ownTokens.some((t, i) => hasLineOfSight({ x: t.x, y: t.y }, point, deCima === null ? authoritySegmentsOf(i) : deCima.obstaculos))
  }

  /**
   * Forma com extensão: a caixa da forma precisa cruzar a caixa de algum anel
   * e algum ponto amostrado (fora de zona oculta) precisa estar dentro dele.
   * Forma que só atravessa a visão sem nenhum ponto amostrado dentro fica de
   * fora aqui; o desenho com área e a área de paredes da textura têm, além
   * disso, a visão que ENTRA nelas (`knownFromInside`).
   */
  const isShapeVisible = (open: readonly RegionPoint[]): boolean => {
    const box = boxOf(open)
    if (box === null) return false
    if (brushed && open.some(inBrushReveal)) return true
    // Amostra na sala secreta fechada não conta (como em `isVisible`): só o trecho de fora diz que a forma está à vista.
    return rings.some(
      (b) =>
        box.maxX >= b.minX &&
        box.minX <= b.maxX &&
        box.maxY >= b.minY &&
        box.minY <= b.maxY &&
        open.some(
          (p) =>
            p.x >= b.minX && p.x <= b.maxX && p.y >= b.minY && p.y <= b.maxY && pointInRing(p, b.ring) && !inSecretRoom(p) && (cobertoDeCima === null || !cobertoDeCima(p)),
        ),
    )
  }

  /**
   * Explorado e à mostra: fora de zona oculta e fora de sala secreta FECHADA
   * (caça de 12/11/2026, N3). A memória marca por cima da sala secreta como
   * chão vazio; aqui a resposta continua "não explorado", para nenhuma regra
   * de planta mandar algo de dentro dela. Toda pergunta ao explorado neste
   * recorte passa por aqui (ou por `exploredShapeOpen`), menos o lado da porta
   * por atravessar (`doorSideKnown`), que segue o que a TELA dele mostra.
   */
  const isPointExploredOpen = (point: RegionPoint): boolean =>
    explored !== undefined && !hiddenByZone(point) && !inSecretRoom(point) && isPointExplored(explored, point)
  /** Alguma amostra explorada e à mostra (`isPointExploredOpen`): a regra de `isShapeExplored` sem a sala secreta fechada. */
  const exploredShapeOpen = (points: readonly RegionPoint[]): boolean => explored !== undefined && points.some(isPointExploredOpen)

  // Planta estática: visível agora, já explorada ou dentro de cômodo lembrado. Nunca usar para entidade dinâmica.
  const isPointKnown = (point: RegionPoint): boolean => isVisible(point) || isPointExploredOpen(point) || inKnownComodo(point)
  const isShapeKnown = (points: readonly RegionPoint[], outline: ShapeOutline): boolean => {
    const open = openSamples(points, outline)
    // Cômodo lembrado: só pelas amostras que contam (`open`), como o resto.
    return isShapeVisible(open) || exploredShapeOpen(open) || open.some(inKnownComodo)
  }
  /**
   * CARIMBO QUE TAPA A VISÃO, À VISTA (auditoria de 16/11/2026): o pé dele (`x`, `y`) mora DENTRO da pegada que segura
   * o olhar, e o raio para na borda dela; pelo pé, o carimbo nunca ficava à vista nem virava explorado, e o jogador
   * recebia a sombra da árvore sem a árvore. Conhecido é o pé OU alguma amostra do contorno da pegada, um pouco para
   * fora dela (`computeContourSamples`), como a construção que tapa (`amostrasDaConstrucao`): a borda virada para ele,
   * vista agora ou lembrada. É `isPointKnown` no pé e em cada amostra, com cada anel lido uma vez para todos
   * (`amostrasNosAneis`): fora do pincel, só o ponto dentro de algum anel de visão pode estar à vista; só o ponto com a
   * célula marcada ou dentro de algum contorno lembrado pode estar explorado (`isPointExplored`). O escondido (camada,
   * zona oculta, sala secreta) quem decide é o pé, antes desta pergunta, a mesma regra que tira o carimbo da visão
   * (`semCarimbosQueTapamEscondidos`). O que não tapa segue só pelo pé, como antes.
   */
  let memoriaEmLote: { contornos: BoxedRing[]; soCelulas: Exploration } | null = null
  const exploradoEmLote = (pontos: readonly RegionPoint[]): boolean => {
    if (explored === undefined) return false
    // A mesma memória sem os contornos: `isPointExplored` nela lê só o bit da célula.
    memoriaEmLote ??= { contornos: explored.rings.map((r) => ({ ring: r.points, minX: r.minX, minY: r.minY, maxX: r.maxX, maxY: r.maxY })), soCelulas: { ...explored, rings: [] } }
    const { contornos, soCelulas } = memoriaEmLote
    return pontos.some((p) => isPointExplored(soCelulas, p) && isPointExploredOpen(p)) || amostrasNosAneis(pontos, contornos).some(isPointExploredOpen)
  }
  const carimboConhecido = (c: Carimbo): boolean => {
    if (c.tapaVisao !== true) return isPointKnown(c)
    const pontos: RegionPoint[] = [c, ...computeContourSamples(pegadaDoCarimbo(c))]
    const talvezAVista = brushed ? pontos : amostrasNosAneis(pontos, rings)
    return talvezAVista.some(isVisible) || pontos.some(inKnownComodo) || exploradoEmLote(pontos)
  }
  return { cobertoDeCima, isVisible, isStrictlyInsideReadableRoom, knownComodos, knownComodoIds, unseenComodos, unseenComodoIds, inUnseenComodo, roofsInsideComodo, roomsInsideComodo, inKnownComodo, inComodoSeenNow, inHiddenPlace, escondidoSemASalaSecreta, conhecidoForaDoEscondido, conhecidoSemASalaSecreta, chaveDoEscondidoDaAgua, isSeenFromAfar, isShapeVisible, isPointExploredOpen, exploredShapeOpen, isPointKnown, isShapeKnown, carimboConhecido }
}
