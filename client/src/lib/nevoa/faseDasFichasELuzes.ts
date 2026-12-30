import { bordaDoMapa, dentroDaBorda } from '../../regras/bordaDoMapa'
import { areaDaLuz, noEixoDoCone } from '../../regras/luz/formaDaLuz'
import { lerCoberturas } from '../../regras/coberturas'
import { copaFechadaPara } from '../../regras/copas'
import type { Carimbo, Light, MapData, Region, RegionPoint, Token, TokenAboard, WatchAlert } from '../../types/map'
import type { CausaDaFala } from '../../types/mapa/vida'
import { carrierIdOf } from '../carry'
import { computeContourSamples, stairSamples, tokenRimSamples } from './amostras'
import { pegadaDoCarimbo } from '../carimbosQueBarram'
import { pointInRing } from '../floorContour'
import { obscuringRoomRings } from '../hazards'
import { asShadow, ondasDosOlhosCegos, shadowOfOtherPlayer, tokenForPlayer } from './fichasParaJogador'
import { guardAlerts, tokenWatchOf } from '../npcWatch'
import { faceRangeCellsOrNull, isFaceInReach, tokenAsVulto } from '../tokenVulto'
import { boxRings, inAnyRing } from './caixas'
import { recalledList } from './memoriaDaPlanta'
import { stairMidpoint } from '../stairCurve'
import { farLightPoint, lightForPlayer, luzSemDono } from './pecasParaJogador'
import { computeVisibility, hasLineOfSight, type Segment, visionSegments } from '../visibility'
import { passoDoVeiculo, vehicleOf } from '../vehicle'
import { alturaDaFicha } from '../../regras/movimento/altura'
import { marcaABordo, quemAndaComEla } from '../../regras/veiculo'
import { amostrasDoCorpo, temCorpo } from '../../regras/veiculo/corpo'
import { cargaVistaPorTodos } from '../../regras/veiculo/guindaste'
import { veiculoNoArDe } from '../../regras/veiculo/noAr'
import { tokenPublicNameMode } from '../tokenPublicName'
import { barraVistaPeloJogador } from '../vidaDaFicha'
import { segundaVistaPeloJogador } from '../segundaBarra'
import { molduraDaCena, molduraDaFicha } from '../molduras'
import type { faseDasSalasSecretas } from './faseDasSalasSecretas'
import type { faseDasParedesTetosEVisao } from './faseDasParedesTetosEVisao'
import type { faseDasCamadasEDosOlhos } from './faseDasCamadasEDosOlhos'
import type { faseDosComodos } from './faseDosComodos'
import type { faseDaMemoria } from './faseDaMemoria'
import type { PlayerOnlyView } from './tiposDaVista'

/** O ponto que responde pela luz com cone, em px de mundo à frente dela: fora da borda do cone mais fechado (10 graus). */
const PASSO_A_FRENTE_DO_CONE = 8

/**
 * FICHAS E LUZES: as fichas que saem (vistas, sombras, ondas dos cegos, marcas do guarda), as escadas e as luzes do recorte.
 *
 * Fase de `recorteDoGrupo` (`lib/fogFilter.ts`): roda no mesmo ponto e na
 * mesma ordem de antes, recebe o que as fases anteriores calcularam e devolve
 * o que as próximas usam. Saiu do fogFilter sem mudar comportamento (Fase 3).
 */
export function faseDasFichasELuzes(ctx: {
  authorityByToken: ReturnType<typeof faseDasParedesTetosEVisao>['authorityByToken']
  barras: PlayerOnlyView['barras']
  brokenRoofIds: ReturnType<typeof faseDasParedesTetosEVisao>['brokenRoofIds']
  cegas: ReturnType<typeof faseDasCamadasEDosOlhos>['cegas']
  closedRoofIds: ReturnType<typeof faseDasParedesTetosEVisao>['closedRoofIds']
  cobertoDeCima: ReturnType<typeof faseDosComodos>['cobertoDeCima']
  comigoNoTunel: ReturnType<typeof faseDasCamadasEDosOlhos>['comigoNoTunel']
  /** As fichas dela que passaram da borda do mapa e quem vai com elas (`comQuemVaiAlemDaBorda`). */
  comElaAlemDaBorda: ReadonlySet<string>
  companionOf: PlayerOnlyView['companionOf']
  fichasDeJogador: ReadonlySet<string> | undefined
  fichasDoPersonagem: PlayerOnlyView['fichasDoPersonagem']
  formas: PlayerOnlyView['formas']
  guardSegments: ReturnType<typeof faseDasParedesTetosEVisao>['guardSegments']
  hiddenByAncestorIds: ReturnType<typeof faseDasSalasSecretas>['hiddenByAncestorIds']
  inHiddenPlace: ReturnType<typeof faseDosComodos>['inHiddenPlace']
  inRoomHiddenFromPlayer: ReturnType<typeof faseDasParedesTetosEVisao>['inRoomHiddenFromPlayer']
  inSecretRoom: ReturnType<typeof faseDasSalasSecretas>['inSecretRoom']
  isClosedSecret: ReturnType<typeof faseDasSalasSecretas>['isClosedSecret']
  isPointKnown: ReturnType<typeof faseDosComodos>['isPointKnown']
  isSeenFromAfar: ReturnType<typeof faseDosComodos>['isSeenFromAfar']
  isVisible: ReturnType<typeof faseDosComodos>['isVisible']
  knownWalls: ReturnType<typeof faseDasParedesTetosEVisao>['knownWalls']
  layerTokens: ReturnType<typeof faseDasCamadasEDosOlhos>['layerTokens']
  loanOf: ReturnType<typeof faseDasCamadasEDosOlhos>['loanOf']
  map: MapData
  mapaDaVisao: ReturnType<typeof faseDasParedesTetosEVisao>['mapaDaVisao']
  mapaInteiro: MapData
  memoryMode: ReturnType<typeof faseDaMemoria>['memoryMode']
  naCamadaDoJogador: ReturnType<typeof faseDasCamadasEDosOlhos>['naCamadaDoJogador']
  noMorro: ReturnType<typeof faseDasCamadasEDosOlhos>['noMorro']
  olhoDeCima: boolean
  owned: ReturnType<typeof faseDasCamadasEDosOlhos>['owned']
  noAr: ReturnType<typeof faseDasCamadasEDosOlhos>['noAr']
  /** Quem está no ar e quem está no casco pousado em cima do que ela ainda não achou (`faseDasSalasSecretas.ts`). */
  emCima: ReturnType<typeof faseDasSalasSecretas>['emCima']
  olhosNoChao: ReturnType<typeof faseDasCamadasEDosOlhos>['olhosNoChao']
  ownTokens: ReturnType<typeof faseDasCamadasEDosOlhos>['ownTokens']
  pastilhas: PlayerOnlyView['pastilhas']
  pinoOf: PlayerOnlyView['pinoOf']
  playerId: PlayerOnlyView['playerId']
  preludio: PlayerOnlyView['preludio']
  radiusOf: ReturnType<typeof faseDasSalasSecretas>['radiusOf']
  raioNormalDe: ReturnType<typeof faseDasSalasSecretas>['raioNormalDe']
  regioesNaCamada: ReturnType<typeof faseDasCamadasEDosOlhos>['regioesNaCamada']
  roofHides: ReturnType<typeof faseDasParedesTetosEVisao>['roofHides']
  secretFromPlayer: ReturnType<typeof faseDasCamadasEDosOlhos>['secretFromPlayer']
  stairs: ReturnType<typeof faseDaMemoria>['stairs']
  swallowedByClosedRoof: ReturnType<typeof faseDasParedesTetosEVisao>['swallowedByClosedRoof']
  underClosedRoof: ReturnType<typeof faseDasParedesTetosEVisao>['underClosedRoof']
  underRoofIds: ReturnType<typeof faseDasParedesTetosEVisao>['underRoofIds']
  watchTargets: ReadonlySet<string> | undefined
}) {
  const { authorityByToken, barras, brokenRoofIds, cegas, closedRoofIds, cobertoDeCima, comElaAlemDaBorda, comigoNoTunel, companionOf, emCima, fichasDeJogador, fichasDoPersonagem, formas, guardSegments, hiddenByAncestorIds, inHiddenPlace, inRoomHiddenFromPlayer, inSecretRoom, isClosedSecret, isPointKnown, isSeenFromAfar, isVisible, knownWalls, layerTokens, loanOf, map, mapaDaVisao, mapaInteiro, memoryMode, naCamadaDoJogador, noMorro, noAr, olhoDeCima, olhosNoChao, owned, ownTokens, pastilhas, pinoOf, playerId, preludio, radiusOf, raioNormalDe, regioesNaCamada, roofHides, secretFromPlayer, stairs, swallowedByClosedRoof, underClosedRoof, underRoofIds, watchTargets } = ctx


  /**
   * Região que o jogador nunca recebe, ANTES de perguntar se ele a conhece: é
   * o mestre (ou o teto) que esconde, não a névoa.
   * - secreta, oculta no editor, ou sub-sala de uma secreta/oculta;
   * - interior de prédio de teto fechado (`underRoofIds`, `swallowedByClosedRoof`:
   *   cômodo órfão, Área sem `parentId`, prédio dentro de prédio);
   * - sala de teto que a geometria não sabe julgar (`brokenRoofIds`): não vira silhueta, some.
   */
  const regionHiddenByMaster = (r: Region): boolean =>
    r.hidden === true ||
    isClosedSecret(r) ||
    hiddenByAncestorIds.has(r.id) ||
    underRoofIds.has(r.id) ||
    brokenRoofIds.has(r.id) ||
    swallowedByClosedRoof(r)

  // ZONA DE PERIGO: o objeto do mestre (ids de zona e de sala, perigo onde o
  // jogador não está) NUNCA vai no mapa do recorte. O que ele pode ver sai
  // separado, em `hazards`, montado mais abaixo.
  // GATILHO DE ÁREA: mesma regra — o objeto do mestre fica aqui; o que foi
  // revelado sai separado, em `gatilhos`.
  // TEXTO DE CHEGADA: fica aqui também. No snapshot, quem já está na cena o
  // receberia de novo a cada broadcast (e a tela da mesa o mostraria a todos);
  // ele viaja só no `scene.changed` de quem chega (`net/hostSession.ts`).
  // MAPA POR ANDARES: o nome do prédio é do mestre; o rótulo do andar viaja à
  // parte (`snapshot.andares`), só quando o host decide que ele vale.
  // DIA/TARDE/NOITE: as marcas de período da cena (externa, período fixo, a
  // tinta e a visão de cada período) são do mestre; o jogador recebe só o
  // período da cena dele e a tinta desse período, à parte (`snapshot.luz`,
  // `luzParaJogador` em `lib/periodo.ts`).
  // NÍVEL DE ALERTA da cena: é do mestre, e sai junto — "caçada" no pacote
  // contaria ao jogador o que a cena já sabe dele.
  // ESTEIRA: regra do mestre (sala, direção, passo) — nunca sai. O jogador vê só
  // a própria ficha onde a esteira a largou, pelo recorte de fichas de sempre.
  const {
    hazards: _masterHazards,
    gatilhos: _masterTriggers,
    textoChegada: _arrivalText,
    andar: _masterFloor,
    externa: _masterOutdoor,
    periodoFixo: _masterFixedPeriod,
    ambientePorPeriodo: _masterAmbient,
    visaoPorPeriodo: _masterPeriodVision,
    // TEMA DO AMBIENTE: do mestre (a lista dos pisos diria quais pisos a cena tem); a tinta pronta vai em `snapshot.luz`.
    tema: _masterTheme,
    temasDosPisos: _masterFloorThemes,
    alerta: _masterAlert,
    conveyors: _masterConveyors,
    ...mapWithoutHazards
  } = map

  // PISOS: ficha de OUTRO piso. O que anda com ela e ficou neste piso (arquivo
  // antigo, algo levado sozinho) segue o x/y dela lá em cima — a luz presa, o
  // pino preso (`presoA`) e a ficha que ela leva (`levadoPor`): sair aqui
  // desenharia o caminho de quem está no outro piso.
  const destePiso = new Set(map.tokens.map((t) => t.id))
  const outroPisoTokenIds = new Set(map === mapaInteiro ? [] : mapaInteiro.tokens.filter((t) => !destePiso.has(t.id)).map((t) => t.id))
  const levadaPorOutroPiso = (t: Token): boolean => {
    const quemLeva = carrierIdOf(t)
    return quemLeva !== null && outroPisoTokenIds.has(quemLeva)
  }

  /**
   * FICHA VISTA PELA BORDA: a ficha dos outros sai se o centro OU um ponto da
   * borda dela (`tokenRimSamples`) está na visão — o guarda com meio corpo no
   * vão da porta aparece. Pela borda, o LUGAR do centro manda: centro em sala
   * secreta ou sob teto fechado não sai, mesmo com a borda de fora à vista (a borda contaria que há alguém lá dentro). O ponto da borda
   * também só vale fora desses lugares.
   */
  /**
   * FUMAÇA E VAPOR ESCONDEM QUEM ESTÁ DENTRO. Ficha com o centro numa sala
   * tomada por perigo que tapa a vista (`obscuringRoomRings`) só é vista por
   * um OLHO que está dentro dessa mesma sala e a alcança com o raio curto
   * dele. A união dos anéis (`isVisible`) não serve aqui: o raio longo de quem
   * olha de fora não pode emprestar vista a quem está lá dentro. Borda e
   * pincel do mestre também não furam o véu. O polígono do perigo continua
   * saindo pela regra da sala: o jogador vê a mancha, não quem está nela.
   */
  // Sala tomada que o MESTRE esconde deste jogador (ver ZONA DE PERIGO, mais abaixo):
  // camada escondida, sala escondida ou teto fechado. A que mora na zona oculta já saiu do mapa.
  const layerRegionIds = new Set(regioesNaCamada.map((r) => r.id))
  const hazardHiddenByMaster = (room: Region): boolean =>
    !layerRegionIds.has(room.id) || regionHiddenByMaster(room) || closedRoofIds.has(room.id)
  // A fumaça escondida não vela ninguém: o colega sumir da tela contaria que há algo naquela sala.
  const veils = obscuringRoomRings(map, hazardHiddenByMaster)
  const veilsAt = (p: RegionPoint): RegionPoint[][] => (veils.length === 0 ? [] : veils.filter((ring) => pointInRing(p, ring)))
  const seenInsideVeil = (t: Token, veilsOfToken: readonly RegionPoint[][]): boolean => {
    const center = { x: t.x, y: t.y }
    if (inRoomHiddenFromPlayer(center)) return false
    const samples = [center, ...tokenRimSamples(t, map.grid).filter((p) => !inRoomHiddenFromPlayer(p))].filter((p) => !naFolhagem(t, p))
    // Anéis POR FICHA (`authorityByToken`): com escuro uma ficha tem vários, então `authorityVision[i]` não é o dela.
    // TERRENO ALTO: o olho de cima não está dentro da fumaça de baixo.
    return !olhoDeCima && ownTokens.some((eye, i) => {
      const tokenRings = authorityByToken[i]
      if (tokenRings === undefined || noAr.has(eye.id) || !veilsOfToken.some((veil) => pointInRing({ x: eye.x, y: eye.y }, veil))) return false
      return samples.some((p) => tokenRings.some((ring) => pointInRing(p, ring)))
    })
  }
  /**
   * A COPA QUE ESCONDE QUEM ESTÁ EMBAIXO (22/12/2026, item 20; `coberturas.copa.esconde`): a copa mora sob a névoa e a
   * ficha é desenhada por cima dela, então quem esconde é o recorte: a ficha do mestre com o corpo inteiro debaixo de
   * copa FECHADA para esta jogadora não sai (`copaFechadaPara`, a mesma clareira do desenho). Só conta a copa que ela
   * recebe, como em `faseDoPacote.ts`: a que não está na tela dela não explica o sumiço. A ficha de jogador fica, senão
   * o grupo sumia debaixo das árvores; a TV da mesa (sem `playerId`), também. De outro piso ninguém dela abre copa.
   */
  const copaChega = (c: Carimbo): boolean =>
    naCamadaDoJogador('carimbo', [c]).length > 0 &&
    !inHiddenPlace(c) &&
    (c.tapaVisao === true ? [c, ...computeContourSamples(pegadaDoCarimbo(c))].some(isPointKnown) : isPointKnown(c))
  const copaFechada =
    playerId === undefined
      ? null
      : copaFechadaPara({
          copa: lerCoberturas(map.coberturas)?.copa,
          carimbos: map.carimbos,
          grid: map.grid,
          fichas: olhoDeCima ? [] : olhosNoChao,
          visao: authorityByToken.flat(),
          chega: copaChega,
        })
  /** O ponto `p` do corpo desta ficha está coberto pela folhagem fechada. */
  const naFolhagem = (t: Token, p: RegionPoint): boolean => copaFechada !== null && !noAr.has(t.id) && fichasDeJogador?.has(t.id) !== true && copaFechada(p)
  // O MAPA ACABA NA BORDA: do lado de fora só sobrou no mapa a ficha dela e quem vai com ela (`mapaAteABorda.ts`), e esses ela vê.
  // Com ela do lado de fora, também quem vai com ela e ainda está do lado de dentro, no mesmo carro ou no mesmo vagão.
  const borda = bordaDoMapa(map)
  const comigoForaDoMapa = (t: Token): boolean => !dentroDaBorda(borda, t) || comElaAlemDaBorda.has(t.id)
  /**
   * NO AR (29/12/2026): o que voa não está no lugar que passa embaixo dele. Vale só a visão de quem olha; telhado, sala secreta, cômodo, fumaça e
   * copa não o apagam: sumir em cima da sala secreta contaria que ela está ali.
   */
  const aneisDosOlhos = emCima.size === 0 ? [] : boxRings(authorityByToken.flat())
  const noAlcanceDosOlhos = (p: RegionPoint): boolean => inAnyRing(aneisDosOlhos, p) && cobertoDeCima?.(p) !== true
  const isTokenSeen = (t: Token): boolean => {
    // DEBAIXO DA TERRA: quem vai com ela no túnel chega sem a conta do chão de cima; o resto de lá de baixo, daqui de cima não se vê.
    if (comigoNoTunel(t) || comigoForaDoMapa(t)) return true
    if (noMorro.has(t.id)) return false
    const center = { x: t.x, y: t.y }
    if (emCima.has(t.id) && !noAr.has(t.id)) return [center, ...tokenRimSamples(t, map.grid)].some(noAlcanceDosOlhos)
    if (noAr.has(t.id)) return noAlcanceDosOlhos(center) || (temCorpo(t) ? amostrasDoCorpo(t, map.grid) : tokenRimSamples(t, map.grid)).some(noAlcanceDosOlhos)
    // `roofHides`, e não só `inClosedRoof`: quem espia pela porta aberta vê quem está no cone.
    if (roofHides(center)) return false
    const veilsOfToken = veilsAt(center)
    if (veilsOfToken.length > 0) return seenInsideVeil(t, veilsOfToken)
    if (isVisible(center) && !naFolhagem(t, center)) return true
    if (inRoomHiddenFromPlayer(center)) return false
    return tokenRimSamples(t, map.grid).some((p) => !inRoomHiddenFromPlayer(p) && isVisible(p) && !naFolhagem(t, p))
  }
  // Token do próprio jogador sai sempre, mesmo secreto: é ele quem o move.
  // Ficha secreta revelada a este jogador ("Revelar para…") segue a regra da
  // ficha comum: só com visão, e nunca dentro de teto fechado.
  // A levada por alguém de outro piso sai nunca, nem pela borda: o x/y dela é o de lá.
  const playerTokens = layerTokens.filter(
    (t) => !t.hidden && (owned.has(t.id) || (!secretFromPlayer(t) && !levadaPorOutroPiso(t) && isTokenSeen(t))),
  )
  /**
   * OLHOS DO GUARDA. A marca (?, !) conta só as fichas de jogador (`watchTargets`,
   * ou as do próprio grupo) que ESTE recorte entrega: colega na névoa, "Oculto
   * para jogadores" ou sob teto fechado não acende marca — a
   * marca contaria que há alguém ali, e é exatamente isso que a névoa e o mestre
   * esconderam. Só a marca sai, e só na ficha do guarda que já está no recorte:
   * quem foi visto, e o cone (`vigia`), ficam no mestre (`tokenForPlayer`).
   * Sem guarda no recorte, nada é calculado.
   */
  // Para o pino PRESO a uma ficha (ver `pins`, abaixo): as fichas da cena e as
  // que este recorte entrega.
  const mapTokenIds = new Set(map.tokens.map((t) => t.id))
  const deliveredTokenIds = new Set(playerTokens.map((t) => t.id))
  // Sem olho cego (o caso de quase toda mesa) nada mais é calculado.
  const olhosCegos = olhoDeCima || cegas.size === 0 ? [] : ownTokens.filter((t) => cegas.has(t.id))
  const ondas =
    olhosCegos.length === 0
      ? []
      : ondasDosOlhosCegos(
          olhosCegos,
          raioNormalDe,
          // Fora da onda: o que o mestre esconde (escondida, oculta, levada por outro piso,
          // sala secreta) e quem já saiu no recorte. Parede e teto não param a onda.
          layerTokens.filter((t) => {
            if (t.hidden || owned.has(t.id) || deliveredTokenIds.has(t.id)) return false
            if (secretFromPlayer(t) || levadaPorOutroPiso(t)) return false
            return !inSecretRoom({ x: t.x, y: t.y })
          }),
        )
  const watchable = watchTargets ?? owned
  const seenTargets = new Set(playerTokens.filter((t) => watchable.has(t.id)).map((t) => t.id))
  const alerts =
    seenTargets.size > 0 && playerTokens.some((t) => tokenWatchOf(t) !== null)
      ? guardAlerts(map, seenTargets, ownTokens.length > 0 ? guardSegments() : undefined)
      : new Map<string, WatchAlert>()

  // `tokens` (abaixo) sai 1 para 1 de `playerTokens`: os ids que saem já são estes.
  const sentTokenIds = new Set(playerTokens.map((t) => t.id))
  // VULTO ("Rostos só de perto: N casas"): ficha alheia além de N casas de
  // todas as fichas do jogador sai sem rosto — nem o nome (de trabalho,
  // público ou do dono), nem foto, nem cor. Depois do filtro de névoa: o vulto
  // só troca o rosto de quem já sai, nunca traz ninguém de volta.
  const faceRange = faceRangeCellsOrNull(map.faceRangeCells)
  const isFaceless = (t: Token): boolean => faceRange !== null && !owned.has(t.id) && !comigoNoTunel(t) && !comigoForaDoMapa(t) && !isFaceInReach(t, ownTokens, map, faceRange)
  // Ficha que o MESTRE esconde deste jogador: pela marca (oculta, secreta e não
  // revelada a ele, ou na camada Fichas escondida) ou pelo LUGAR (sala oculta,
  // prédio de teto fechado). A tocha presa nela anda com ela —
  // mesmo afastada (mapa antigo, ou a luz empurrada pelas setas) e do lado de
  // fora, à vista: enviar a luz, mesmo sem o vínculo, entregaria o trajeto do
  // NPC. A névoa (distância, parede comum) não entra: tocha no escuro se vê de longe.
  const layerTokenIds = new Set(layerTokens.map((t) => t.id))
  const inPlaceHiddenByMaster = (t: Token): boolean => !emCima.has(t.id) && inRoomHiddenFromPlayer({ x: t.x, y: t.y })
  const masterHiddenTokenIds = new Set(
    map.tokens
      .filter((t) => !sentTokenIds.has(t.id) && (t.hidden || secretFromPlayer(t) || !layerTokenIds.has(t.id) || inPlaceHiddenByMaster(t)))
      .map((t) => t.id),
  )
  // FUMAÇA E VAPOR: a tocha presa em quem está no véu e não saiu também não sai — o halo andando contaria o trajeto.
  const veiledTokenIds = new Set(
    veils.length === 0 ? [] : map.tokens.filter((t) => !sentTokenIds.has(t.id) && !emCima.has(t.id) && veilsAt({ x: t.x, y: t.y }).length > 0).map((t) => t.id),
  )
  // COPA QUE ESCONDE: a tocha de quem a folhagem tirou do recorte também não sai, pelo mesmo motivo.
  const folhagemTokenIds = new Set(
    copaFechada === null ? [] : map.tokens.filter((t) => !sentTokenIds.has(t.id) && naFolhagem(t, { x: t.x, y: t.y })).map((t) => t.id),
  )
  const playerStairs = naCamadaDoJogador('escada', recalledList(map.stairs, stairs, memoryMode)).filter((s) => {
    const mid = stairMidpoint(s)
    if (s.hidden || secretFromPlayer(s) || mid === null || stairSamples(s).some(inHiddenPlace)) return false
    return memoryMode || isPointKnown(mid)
  })
  // ESCADA QUE LEVA A OUTRO ANDAR: o pino dela vai SÓ junto com a escada — a
  // mesma regra que decide a escada decide o pino, e nunca a do ponto do pino.
  // Escada secreta, em sala oculta, no escuro ou apagada: o pino não sai.
  const playerStairIds = new Set(playerStairs.map((s) => s.id))
  // Tocha acesa dentro do prédio de teto fechado não sai: o halo dela
  // desenharia o interior na tela do jogador que está lá fora.
  // Tocha presa na ficha: o vínculo só vai se a ficha também vai; senão o
  // id de ficha que a névoa ou o mestre escondem sairia pela rede.
  // Presa numa ficha que o mestre esconde, a luz nem sai (`masterHiddenTokenIds`);
  // nem presa em ficha de OUTRO piso (`outroPisoTokenIds`), no véu da fumaça (`veiledTokenIds`) ou debaixo da copa (`folhagemTokenIds`).
  // ESTADO DO MUNDO: luz apagada pelo estado não sai, e a que sai vai por
  // `lightForPlayer` (lista do que vai) — a regra nunca atravessa.
  // DEBAIXO DA TERRA: a tocha de quem vai no túnel clareia lá embaixo. Sai com a ficha que saiu, seja qual for a casa de cima; sem ela, não sai.
  const tochaNoTunel = (l: Light): boolean => l.attachedTokenId !== undefined && noMorro.has(l.attachedTokenId)
  const lanternaNoAr = (l: Light): boolean => l.attachedTokenId !== undefined && emCima.has(l.attachedTokenId)
  const lightsInPlay = naCamadaDoJogador('luz', map.lights)
    // `underClosedRoof`, não `inClosedRoof`: tocha no cone pelo vão também fica, o halo desenharia o interior fora do cone.
    .filter((l) => !l.hidden && l.apagada !== true && (tochaNoTunel(l) || lanternaNoAr(l) || !underClosedRoof({ x: l.x, y: l.y })))
    .filter(
      (l) =>
        l.attachedTokenId === undefined ||
        (!masterHiddenTokenIds.has(l.attachedTokenId) &&
          (!noMorro.has(l.attachedTokenId) || sentTokenIds.has(l.attachedTokenId)) &&
          !outroPisoTokenIds.has(l.attachedTokenId) &&
          !veiledTokenIds.has(l.attachedTokenId) &&
          !folhagemTokenIds.has(l.attachedTokenId)),
    )
  const sentLight = (l: Light): Light => lightForPlayer(l.attachedTokenId === undefined || sentTokenIds.has(l.attachedTokenId) ? l : luzSemDono(l))
  /**
   * A luz está à vista? Pelo centro, como sempre. Com CONE no escuro o centro é a ponta do claro, em cima da borda da
   * visão: vale também um ponto logo à frente dela, se nenhuma parede de verdade os separa e o lugar dela não é escondido
   * nem coberto pelo chão de quem olha de cima.
   */
  let paredesDeVerdade: Segment[] | null = null
  const luzAVista = (l: Light): boolean => {
    const centro = { x: l.x, y: l.y }
    if (tochaNoTunel(l) || isVisible(centro)) return true
    if (lanternaNoAr(l)) return noAlcanceDosOlhos(centro)
    if (l.forma?.cone === undefined || inHiddenPlace(centro) || cobertoDeCima?.(centro) === true) return false
    const frente = noEixoDoCone(l, PASSO_A_FRENTE_DO_CONE)
    return isVisible(frente) && hasLineOfSight(centro, frente, (paredesDeVerdade ??= guardSegments()), 'luz')
  }
  const playerLights = lightsInPlay.filter(luzAVista).map(sentLight)
  // LUZ VISTA DE LONGE: fora da visão, sai só o ponto (`farLightPoint`) — e
  // só no pacote; o vulto (`isShadow`) continua medido pelas luzes da visão.
  const sentLights = lightsInPlay.flatMap((l): Light[] => {
    if (luzAVista(l)) return [sentLight(l)]
    return isSeenFromAfar(l) ? [farLightPoint(luzSemDono(l))] : []
  })
  // VULTO NO ESCURO: só no recorte de UM jogador (a tela da mesa não passa
  // `playerId`). "Outro jogador" = as fichas de jogador (`fichasDeJogador`) que
  // não são deste recorte.
  const otherPlayerTokenIds = new Set(playerId === undefined ? [] : [...(fichasDeJogador ?? [])].filter((id) => !owned.has(id)))
  // O claro de cada luz com as paredes que o jogador conhece, só quando há ficha de outro jogador longe (é raro).
  const litAreas = new Map<string, RegionPoint[]>()
  let lightSegments: Segment[] | null = null
  const litBy = (l: Light, at: RegionPoint): boolean => {
    let area = litAreas.get(l.id)
    if (area === undefined) {
      lightSegments ??= visionSegments(knownWalls === map.walls ? mapaDaVisao : { ...mapaDaVisao, walls: knownWalls })
      area = areaDaLuz(l, computeVisibility({ x: l.x, y: l.y }, lightSegments, l.radius, 'luz'))
      litAreas.set(l.id, area)
    }
    return area.length >= 3 && pointInRing(at, area)
  }
  const isShadow = shadowOfOtherPlayer(otherPlayerTokenIds, ownTokens, playerLights, radiusOf, litBy)

  // Nome: o dono lê o real; os outros, o "Nome para os jogadores" (o de trabalho do mestre não sai).
  // MOCHILA: só a da PRÓPRIA ficha sai. O que o colega carrega é dele e do
  // mestre — ver a ficha dele no mapa não conta o que tem no bolso.
  // AJUDANTE CONTRATADO: o `contrato` do mapa do mestre sai de toda ficha; a
  // emprestada leva o acordo só para quem a segura (nunca à tela da mesa).
  // Tudo o mais que a ficha carrega no mapa do mestre (a ROTA DE PATRULHA, a
  // rotina, o vínculo de quem a leva...) fica com ele: `tokenForPlayer`.
  // NPC EMPRESTADO: a marca `emprestada` do mapa do mestre não sai de ficha
  // nenhuma; a ficha de NPC na posse deste jogador, sem acordo, leva a marca só
  // para ele — a tela dele não oferece nome nem foto (o host recusa). A peça
  // do acervo (`npc`) que o host conta como dele (`fichasDoPersonagem`: ligada
  // a personagem Jogador, sem empréstimo) não leva: é a ficha dele.
  // Marca de companheiro DEPOIS do filtro: ficha que não sai não leva o nome do dono a lugar nenhum.
  // Ficha disfarçada pelo mestre (outro nome ou nenhum) também não: a marca diria quem está por trás.
  // Sem `companionOf` (tela da mesa), nenhuma sai marcada — e `companion` do mapa do mestre nunca passa.
  // Vulto também não: a marca poria o nome do dono no rótulo que o vulto tirou.
  // Ficha sem rosto (`isFaceless`) sai montada do zero por `tokenAsVulto`: nada
  // da ficha real passa, só a marca do guarda (?, !) que este recorte decidiu.
  // VEÍCULO: a conta é no mapa INTEIRO (a lista de quem vai a bordo é do
  // mestre). Sai só a marca de cada ficha (`marcaABordo`, `regras/veiculo.ts`): nem lugares nem a lista.
  const boardable = new Set(mapaInteiro.tokens.filter((t) => t.veiculo !== undefined && vehicleOf(t) !== null).map((t) => t.id))
  const aboardOf = (tokenId: string): TokenAboard | undefined => {
    const marca = boardable.size === 0 ? undefined : marcaABordo(mapaInteiro, tokenId)
    const leva = marca?.motorista === true ? quemAndaComEla(mapaInteiro, tokenId, deliveredTokenIds) : undefined
    return marca === undefined || leva === undefined ? marca : { ...marca, leva }
  }
  /** A fala do guarda segue a regra da marca (`causaQueElaVe`): só a lê quem vê a ficha que ele viu, ou ouviu o barulho que o chamou. */
  const leAFala = (por: CausaDaFala): boolean => (por.tipo === 'ficha' ? deliveredTokenIds.has(por.tokenId) : playerId !== undefined && por.ouviram.includes(playerId))
  /** Quem vai no que voa está na altura dele: é ela que põe a ficha por cima na tela. */
  const naAlturaDoVeiculo = (t: Token): Token => {
    const veiculo = noAr.has(t.id) ? veiculoNoArDe(mapaInteiro, t) : null
    return veiculo === null ? t : { ...t, movimento: { ...t.movimento, altura: alturaDaFicha(veiculo) } }
  }
  const fichasSemDono = new Set<string>()
  const tokens = playerTokens.map((t) => {
    const alert = alerts.get(t.id) ?? null
    if (isFaceless(t)) {
      fichasSemDono.add(t.id)
      const vulto = tokenAsVulto(t)
      return alert === null ? vulto : { ...vulto, alerta: alert }
    }
    const own = owned.has(t.id)
    const contrato = loanOf(t.id)
    const shadow = !comigoNoTunel(t) && !comigoForaDoMapa(t) && isShadow(t)
    // MAPA DE CONTINENTE: a própria ficha sempre vira pino; a de outro jogador,
    // pela mesma regra da marca de companheiro — vulto e ficha disfarçada saem
    // como ficha comum, porque o pino na cor do dono diria quem está por trás.
    const disfarcada = shadow || tokenPublicNameMode(t.publicName) !== 'same'
    if (disfarcada && !own) fichasSemDono.add(t.id)
    const seen = tokenForPlayer(naAlturaDoVeiculo(t), {
      cargaAVista: t.corpo?.carga !== undefined && cargaVistaPorTodos(map, t.corpo.carga.objeto),
      isOwner: own,
      // Emprestada: o jogador lê o nome que a MESA lê. O de trabalho é do mestre.
      readsRealName: own && contrato === undefined,
      preludio,
      alert,
      contract: playerId === undefined ? undefined : contrato,
      // Sem `fichasDoPersonagem` (tela da mesa, recorte de conferência), nenhuma exceção: a regra de antes.
      lentNpc: playerId !== undefined && contrato === undefined && own && t.npc === true && fichasDoPersonagem?.has(t.id) !== true,
      companion: shadow || tokenPublicNameMode(t.publicName) !== 'same' ? undefined : companionOf?.get(t.id),
      aBordo: playerId !== undefined && own ? aboardOf(t.id) : undefined,
      passoDoBarco: playerId !== undefined && own && boardable.size > 0 ? passoDoVeiculo(mapaInteiro, t.id) : undefined,
      embarcavel: playerId !== undefined && !shadow && boardable.has(t.id),
      pino: own || !disfarcada ? pinoOf?.get(t.id) : undefined,
      // BARRA DE VIDA: a ficha de jogador (para todos) e a que ele controla. Vulto e
      // ficha disfarçada de outro saem sem ela: a barra diria que há um jogador por trás.
      health: own || !disfarcada ? barraVistaPeloJogador(barras?.get(t.id), own) : undefined,
      segundaBarra: own || !disfarcada ? segundaVistaPeloJogador(barras?.get(t.id), own) : undefined,
      // MOLDURA (22/12/2026, item 33): vai resolvida. A ficha disfarçada leva a da CENA: sem nenhuma ela se denunciaria no
      // meio das outras, e com a própria seria reconhecida.
      moldura: (disfarcada && !own ? molduraDaCena(mapaInteiro.visualDasFichas) : molduraDaFicha(mapaInteiro.visualDasFichas, t)) ?? undefined,
      // A foto da ficha de personagem do colega (a forma, o retrato) diria quem é o "Mercador". A do NPC com nome público
      // fica: foi o mestre que a ligou para ser vista.
      fotoDaForma: disfarcada && otherPlayerTokenIds.has(t.id) ? undefined : formas?.get(t.id),
      pastilhas: pastilhas?.get(t.id),
      calada: t.falaPor !== undefined && !leAFala(t.falaPor),
    })
    return shadow ? asShadow(seen) : seen
  })
  return { regionHiddenByMaster, mapWithoutHazards, outroPisoTokenIds, hazardHiddenByMaster, mapTokenIds, deliveredTokenIds, ondas, playerStairs, playerStairIds, sentLights, tokens, fichasSemDono }
}
