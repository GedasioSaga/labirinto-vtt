/**
 * Recorte do mapa que um jogador pode receber. Tudo que sai daqui vai pela
 * rede: item fora da visão precisa estar AUSENTE, não só escondido no render.
 * A planta (chão, estilo, moldura, fundo, paredes sem porta) vai inteira por
 * decisão do usuário; entidades dinâmicas só aparecem dentro da visão de pelo
 * menos um token do jogador. Camada oculta pelo mestre (`hiddenLayers`) não
 * sai, e caminho de arquivo local (fundo, imagem de token e de prop) também
 * não: o jogador não abre caminho do disco do mestre.
 *
 * As peças deste recorte moram em `lib/nevoa/` (veja o CLAUDE.md de lá); este
 * arquivo reexporta tudo o que exportava antes da Fase 3.
 */
import { anelNaBorda, bordaDoMapa, dentroDaBorda } from '../regras/bordaDoMapa'
import type { LeitorDoPreludio } from '../regras/reveladoNoPino'
import { paredesComVaoDasPortas } from '../regras/vaoDaPorta'
import type { DoorState, HazardKind, FloorPiece, MapData, Pin, RegionPoint, Token, TokenContract, Wall } from '../types/map'
import { cellCenter, cellRunRects } from './concealBrush'
import { comOChaoNaCavernaDela } from './nevoa/chaoNaCavernaDela'
import { pinturaDeCimaParaJogador } from './pinturaDeCima'
import { recorteSemAsDoChaoAberto } from '../regras/cidade/doLugar/noCavado'
import { areaPassaPorParede, importadasParaJogador, texturasParaJogador } from './texturas'
import { comNeblinaPintada, neblinaParaJogador, temNeblina } from './neblina'
import { ambienteParaJogador, ambienteSemOsSegredosDoMestre, comAmbientePintado, temAmbiente } from './ambiente'
import { foraDoChaoLivre } from './offFloor'
import { type BarrasParaJogador } from './vidaDaFicha'
import type { LeiturasDoJogador } from '../types/cenarioEFalas'
import type { FormasVisiveis } from './mudarFicha'
import type { PastilhasDasFichas } from './condicoes/pastilhas'
import { selectedTokenColor, TOKEN_COLOR_DEFAULT } from './tokenColor'
import { isPointExplored, type Exploration } from './exploration'
import { pointInRing } from './floorContour'
import { camadasDoJogadorDoMapa } from './camadas/doJogador'
import { pinosDosDesafios } from './desafios'
import { type PapeisDosDocumentos } from '../documentos/recorte'
import { type OneWayExits } from './pinTravel'
import { vistaDosMoveisParaJogador } from './mobilia'
import { semOMundo } from './nevoa/mundoParaJogador'
import { roomHasRoof } from './roomOps'
import { comPiso, editandoUmPiso, mapaDoPiso, pisoDe } from './pisos'
import { cobertasDoPisoDeCima } from './abrigoDoAmbiente'
import { salasDeParedesParaJogador } from '../regras/atmosfera/salasDeParedes'
import { hazardRooms, hazardsOf, type PlayerHazard } from './hazards'
import { perigosParaJogador } from './perigo'
import { caravanMembers, caravanPoint, caravanTokenFor, isWorldMap } from './caravan'
import { coresDosPinos } from './marcadorDeContinente'
import { SIGNAL_NEUTRAL_COLOR } from './signals'
import { triggersWithRegions, type PlayerAreaTrigger } from './areaTriggers'
import { clampDaVista, clipRingToCircle, clipSegmentToCircle, type Espiada } from './espiar'
import { ESPIADA_BORDA_PX, ESPIADA_PASSOS_POR_CASA, OLHO_DONO, OLHO_ID, wallRunsSeen } from './nevoa/trechosDaEspiada'
import { ehConstrucao } from './mobilia/construcoes'
import { comParedesDaImagem } from './importarMapa/paredesDaImagem'
import { raioPelaFichaDeVerdade, type VisionRadius } from './nevoa/raio'
export { comCegueira, type MarcaDaCegueira, raioDaNoite, type RaioDaNoite, raioDoPeriodo, type RaioDoPeriodo, type VisionRadius } from './nevoa/raio'
import type { CompanionMarks, FloorMemoryView, GroupViewer, LembrancaDeOutroPiso, OlharDeCima, PinAudiences, PlanMemory, PlayerEye, PlayerMapView, PlayerOnlyView, RoofPeek, SecretReveals, SoDoJogadorNoOutroPiso, VistaDeOutroPiso } from './nevoa/tiposDaVista'
export type { CompanionMarks, FloorMemoryView, GroupViewer, OlharDaVisao, OlharDeCima, PinAudiences, PlanMemory, PlayerEye, PlayerMapView, PlayerOnlyView, RoofPeek, SalaSecreta, SecretReveals, SoDoJogadorNoOutroPiso, VistaDeOutroPiso } from './nevoa/tiposDaVista'
import { boxRings, inAnyRing, inRoomStrictly } from './nevoa/caixas'
export { activeConcealRings, giftableRoomsOf, playerHiddenRings, salasSecretasPara, type QuemVe, zonaAbertaA } from './nevoa/salaSecreta'
export { raioDaFichaParaOMestre } from './nevoa/raioDaSala'
export { roomOutlineOutsideZones } from './nevoa/recorteNaZona'
import { DOOR_EXPLORED_PROBE_CELLS, doorSamples, interiorSamples } from './nevoa/amostras'
export { wallLineSamples } from './nevoa/amostras'
import { comCamadaApagadaOcultaDoJogador } from './nevoa/escondidoDosJogadores'
export { abismoEscondidoDosJogadores, aguaEscondidaDosJogadores, aneisQueNaoPassam, carimboEscondidoDosJogadores, comAsSalasDela, fichasNaCamadaDoJogador, memoryVetoRings, objetoEscondidoDosJogadores } from './nevoa/escondidoDosJogadores'
import { companionsByToken } from './nevoa/fichasParaJogador'
export { type ClaimableToken, claimableTokensForPlayer } from './nevoa/fichasParaJogador'
import { barrancoComMaterial } from './materialDoBarranco'
import { byId, emptyPlanMemory, keepSent, oDoTerreno } from './nevoa/memoriaDaPlanta'
import { comOVaoQueSaiu, paredesQueSairam } from './nevoa/paredesDaPortaSecreta'
import { semPortaSecretaNaCurva } from './nevoa/curvaDaPortaSecreta'
import { comPassagensPorAchar, passagensPorAchar, type OQueElaConhece } from './nevoa/passagemPorAchar'
export { emptyPlanMemory } from './nevoa/memoriaDaPlanta'
export { comOVaoQueSaiu, paredesQueSairam } from './nevoa/paredesDaPortaSecreta'
export { comCabineParaJogador, marcarTrancasParaJogador, pinCardForPlayer, pinClueForPlayer, type PlayerClueContent, roomClueForPlayer, type TrancasDaCena } from './nevoa/pinosParaJogador'
export { abaloSetaForPlayer, alarmForPlayer, diceRollForPlayer, noiseCueForPlayer, type SceneAlarm, sceneNameForPlayer, waitingTokensForPlayer } from './nevoa/avisosParaJogador'
import { aguasComoElaViu } from './nevoa/aguaLembrada'
import { formaNoLugar } from './nevoa/formaNoLugar'
import { gasQueVale } from './nevoa/gasParaJogador'
import { drawingOutline } from './nevoa/pincelNoChao'
import { telhadosComoElaViu } from './nevoa/telhadoLembrado'
import { tetosQueElaConhece } from './nevoa/tetosQueElaConhece'
import { mapaComOTerrenoDela, terrenoComoElaViu } from './nevoa/terrenoLembrado'
import { livresNoPacote, recorteSemCamadaTorta, salasSecasDoRecorte, soChavesDoRecorte } from './nevoa/pacoteDoRecorte'
export { soChavesDoRecorte } from './nevoa/pacoteDoRecorte'
import { inOrOnRing, olharesDaVisao, pisoDoGrupo, raioDoOlho, soLuzesAcesas } from './nevoa/olhos'
export { fichasNaVisaoDeBaixo, olharesDaVisao, type OwnTokenElsewhere, ownTokensInView, pisoDoGrupo, pisoDoJogador, playerEyeTokens, raioDoOlho, visaoDaTela } from './nevoa/olhos'
// GENTE DE FUNDO (R0.2a): a lista compacta da gente à vista da jogadora, com o número sorteado.
export { type AvisosDaVidaNoFio, vidaParaJogador } from './nevoa/vidaParaJogador'
export { comAVisaoNoFio, visaoInteira } from './nevoa/visaoNoFio'
// RASTROS (mecânica 1): as marcas no chão que caem num ponto que a jogadora vê agora.
export { rastrosParaJogador } from './nevoa/rastrosParaJogador'
export { aparenciaDoFigurante, type FiguranteNoFio, GENTE_A_VISTA_MAX, genteParaJogador, type NumerosDaGente, POSICAO_POR_CASA, PASSOS_DO_ANGULO, SEM_NUMEROS } from './nevoa/genteParaJogador'
import { faseDasCamadasEDosOlhos } from './nevoa/faseDasCamadasEDosOlhos'
import { faseDasZonasOcultas } from './nevoa/faseDasZonasOcultas'
import { mapaSemOQueMoraNaZona } from './nevoa/zonaComoChao'
import { lembrancaAteABorda, mapaAteABorda } from './nevoa/mapaAteABorda'
import { clarosDeFora } from './nevoa/clarosDeFora'
import { comQuemVaiAlemDaBorda } from './nevoa/quemVaiJunto'
import { areasParaJogador } from './nevoa/areasParaJogador'
import { bordasParaJogador } from './nevoa/bordasParaJogador'
import { tetosQueElaLembra, tetosQueElaNaoViu } from './nevoa/tetosDosMonumentos'
import { faseDasSalasSecretas } from './nevoa/faseDasSalasSecretas'
import { faseDasParedesTetosEVisao } from './nevoa/faseDasParedesTetosEVisao'
import { faseDosComodos } from './nevoa/faseDosComodos'
import { cidadeSemAsDaSecreta, paredesSemPortoes, semPortoesSecretos } from './nevoa/cidadeEscondida'
import { cidadeInteira, cidadeParaJogador, lembrancaSemPortoesSecretos } from './nevoa/cidadeParaJogador'
import { ehMoinhoQueGira, ehPecaDaCidade, ehPecaDeAreia, estiloComoElaViu, estiloParaJogador, gradeDaCidade } from './nevoa/estiloParaJogador'
import { cacheDoRecorte } from './cacheDoRecorte'
import { caixaDoConhecido, ondeConhece } from './nevoa/ondeConhece'
import { soNoHost } from './nevoa/soNoHost'
import { cavernasSemASecreta } from './nevoa/cavernaEscondida'
import { cavernaInteira, cavernaParaJogador } from './nevoa/cavernaParaJogador'
import { contextoDeCamadas } from './camadas/consulta'
import { alturasSemASecreta } from './nevoa/relevoEscondido'
import { comAPonteQueConhece, relevoInteiro, relevoParaJogador } from './nevoa/relevoParaJogador'
import { erupcaoParaJogador } from './nevoa/erupcaoParaJogador'
import { somDaCachoeira } from './nevoa/somDaCachoeira'
import { comOVoo } from '../regras/veiculo/noAr'
import { secretRoomsOf } from './nevoa/salaSecreta'
import { faseDaMemoria } from './nevoa/faseDaMemoria'
import { faseDasFichasELuzes } from './nevoa/faseDasFichasELuzes'
import { faseDosObjetosEPinos } from './nevoa/faseDosObjetosEPinos'
import { faseDoPacote } from './nevoa/faseDoPacote'

/**
 * "Revelar planta" do mestre: o jogador passa a lembrar a planta como ela está
 * AGORA — só o que a revelação de fato mostra.
 *
 * NÃO entra o que está num lugar escondido NA HORA de revelar (zona oculta
 * ativa, sala secreta, interior de teto): lá o explorado também não é marcado
 * (`memoryVetoRings`), então o jogador nunca viu nem explorou o lugar. Se
 * entrasse, desligar a zona ou tirar o teto depois, com o jogador longe,
 * mandaria pela rede a versão "lembrada" de uma sala que ele nunca viu.
 * Também não entra item oculto ou secreto: ele não foi mostrado.
 *
 * A decisão de lugar é a MESMA do recorte: o próprio `filterMapForPlayer`, sem
 * token (ninguém vê nada agora) e com tudo na memória, diz o que sairia como
 * lembrado. Camada escondida não conta: é interruptor do mapa inteiro, e
 * religá-la mostra a planta revelada como sempre mostrou. Vale para os dois
 * olhos: "Mestre vê" (`hiddenLayers`) e "Jogadores veem" (`ocultasDoJogador`).
 */
export function planOfWholeMap(map: MapData): PlanMemory {
  const everything: PlanMemory = {
    walls: byId(semPortaSecretaNaCurva(map).walls),
    floor: byId(map.floor),
    regions: byId(semPortaSecretaNaCurva(map).regions),
    drawings: byId(map.drawings),
    markers: byId(map.markers),
    lines: byId(map.lines),
    stairs: byId(map.stairs),
    // DESAFIOS: o selo entra na planta revelada como o pino ▷ de antes (o recorte decide se sai).
    pins: byId([...(map.pins ?? []), ...pinosDosDesafios(map, 'mesa')]),
    // CONSTRUÇÕES (12/11/2026): a planta revelada mostra as construções como mostra os telhados.
    construcoes: byId(map.props.filter((p) => ehConstrucao(p.mobilia))),
    ...(map.cidade === undefined ? {} : cidadeInteira(map.cidade)),
    ...cavernaInteira({ ...map, cavernas: cavernasSemASecreta(map, secretRoomsOf(map)) }),
    ...relevoInteiro({ ...map, alturas: alturasSemASecreta(map, secretRoomsOf(map), contextoDeCamadas(map).jogadorVe('chao')) }),
  }
  const lembrado = (cidade: MapData['cidade']): MapData =>
    filterMapForPlayer({ ...map, hiddenLayers: [], ocultasDoJogador: [], cidade }, '', {}, 0, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, everything).map
  const shown = lembrado(map.cidade)
  // CIDADE (P30): a rua em trechos só sai onde alguém olha ou lembra, e aqui não há ninguém. Sem o bairro ela responde inteira.
  const chao = map.cidade === undefined ? shown.floor : lembrado(undefined).floor
  return {
    walls: paredesQueSairam(comOVaoQueSaiu(semPortaSecretaNaCurva(map).walls, shown.walls), shown.walls),
    floor: keepSent(everything.floor, chao),
    regions: keepSent(everything.regions, shown.regions),
    drawings: keepSent(everything.drawings, shown.drawings),
    markers: keepSent(everything.markers, shown.markers),
    lines: keepSent(everything.lines, shown.lines),
    stairs: keepSent(everything.stairs, shown.stairs),
    pins: keepSent(everything.pins, shown.pins),
    construcoes: keepSent(everything.construcoes ?? new Map(), shown.props),
    // O muro refeito sem o portão da zona tem peças que a cidade do mestre não tem: vão como saíram, senão o buraco o mostraria.
    ...(everything.casas === undefined ? {} : { casas: byId((shown.casasVistas ?? []).map((c) => everything.casas?.get(c.id) ?? c)) }),
    ...(everything.quintal === undefined ? {} : { quintal: keepSent(everything.quintal, shown.quintalVisto ?? []) }),
    ...(shown.cavernaVista === undefined || shown.caraDaCaverna === undefined ? {} : { caverna: { cara: shown.caraDaCaverna, blocos: shown.cavernaVista } }),
    ...(shown.alturasVistas === undefined || shown.caraDasAlturas === undefined ? {} : { relevo: { cara: shown.caraDasAlturas, blocos: shown.alturasVistas } }),
  }
}

export function filterMapForPlayer(
  mapaInteiro: MapData,
  playerId: string,
  ownership: Record<string, string[]>,
  visionRadius: VisionRadius,
  explored?: Exploration,
  seenDoors?: ReadonlyMap<string, DoorState>,
  pinAudiences?: PinAudiences,
  enteredRooms?: ReadonlySet<string>,
  loans?: ReadonlyMap<string, TokenContract>,
  seenRooms?: ReadonlySet<string>,
  secretReveals?: SecretReveals,
  discoveredSecretRooms?: ReadonlySet<string>,
  peekDoorIds?: ReadonlySet<string>,
  remembered?: PlanMemory,
  seenMarks?: ReadonlySet<string>,
  oneWayExits?: OneWayExits,
  companions?: CompanionMarks,
  barras?: BarrasParaJogador,
  formas?: FormasVisiveis,
  leituras?: LeiturasDoJogador,
  papeis?: PapeisDosDocumentos,
  pastilhas?: PastilhasDasFichas,
  fichasDoPersonagem?: ReadonlySet<string>,
  preludio?: LeitorDoPreludio,
  paredesEsbarradas?: ReadonlySet<string>,
  moveisDeAntes?: PlanMemory['construcoes'],
): PlayerMapView {
  // Jogador sem entrada de posse não tem token nem visão. A marca do guarda
  // (?, !) mede as fichas de TODOS os jogadores que ele recebe, não só as dele.
  const ownTokenIds = ownership[playerId] ?? []
  // PISOS NA MESMA CENA: o piso do grupo de um é o `pisoDoJogador` (mesma regra, `pisoDoGrupo`).
  return filterMapForGroup(mapaInteiro, [{ tokenIds: ownTokenIds, visionRadius }], explored, seenDoors, allPlayerTokens(ownership), {
    pinAudiences,
    enteredRooms,
    playerId,
    loans,
    seenRooms,
    secretReveals,
    discoveredSecretRooms,
    peekDoorIds,
    remembered,
    seenMarks,
    oneWayExits,
    companionOf: companionsByToken(ownership, playerId, new Set(ownTokenIds), companions),
    // MAPA DE CONTINENTE: a cor de cada pino de jogador (vazio fora do Continente).
    // Só a cor sai, e só na ficha que já atravessa (`pino` em `tokenForPlayer`).
    pinoOf: coresDosPinos(mapaInteiro, ownership),
    barras,
    formas,
    leituras,
    papeis,
    pastilhas,
    fichasDoPersonagem,
    preludio,
    paredesEsbarradas,
    moveisDeAntes,
  })
}

/** OLHOS DO GUARDA: as fichas de todos os jogadores da sala — quem a marca do guarda considera. */
export function allPlayerTokens(ownership: Readonly<Record<string, readonly string[]>>): ReadonlySet<string> {
  return new Set(Object.values(ownership).flat())
}

/**
 * TELA DA MESA — o recorte de um GRUPO: a união do que as fichas de cada
 * membro enxergam, cada uma com o raio do próprio jogador (o raio maior do
 * grupo nunca vale para os outros). As fichas do grupo fazem o papel da ficha
 * própria do jogador: saem sempre, abrem teto de prédio e enxergam. Todo o
 * resto — névoa, zona oculta, sala secreta, teto, nome da cena, metadado do
 * mestre — é exatamente a regra de `filterMapForPlayer`, que é este mesmo
 * recorte com um grupo de um.
 *
 * `watchTargets`: as fichas que a marca do guarda (?, !) considera — as de
 * TODOS os jogadores (`allPlayerTokens`), porque o guarda que o grupo vê pode
 * ter visto quem não é do grupo. Sem ele, só as fichas do grupo contam. Em
 * qualquer caso, só as que o recorte entrega (nada na névoa, secreto, em zona
 * oculta ou sob teto fechado).
 */
export function filterMapForGroup(
  mapaInteiro: MapData,
  viewers: readonly GroupViewer[],
  explored?: Exploration,
  seenDoors?: ReadonlyMap<string, DoorState>,
  watchTargets?: ReadonlySet<string>,
  only: PlayerOnlyView = {},
): PlayerMapView {
  return recorteDoGrupo(mapaInteiro, viewers, explored, seenDoors, watchTargets, only, false)
}

/** A tela da mesa não é de ninguém: nenhuma ficha segue nela além da borda do mapa. */
const SEM_FICHAS: ReadonlySet<string> = new Set()

/**
 * `filterMapForGroup` de verdade. `ceuDoMundi`: o mapa veio do mapa-múndi sem
 * a marca `worldMap` (`filterWorldMapForGroup`), e a chave das nuvens é a do
 * Continente.
 */
function recorteDoGrupo(
  mapaCompleto: MapData,
  viewers: readonly GroupViewer[],
  explored: Exploration | undefined,
  seenDoors: ReadonlyMap<string, DoorState> | undefined,
  watchTargets: ReadonlySet<string> | undefined,
  only: PlayerOnlyView,
  ceuDoMundi: boolean,
  /**
   * TERRENO ALTO (`vistaDeCimaDoPiso`): as fichas do recorte são OLHOS DE
   * OUTRO PISO. Só barram o olhar `obstaculos` (as paredes que `OlharDeCima`
   * diz), o raio e o escuro; e o que `cobre` esconde (o chão do
   * piso de quem olha, por cima) não está à vista. A posição dos olhos não
   * conta como "estar dentro": não abre teto, sala secreta, cômodo nem
   * fumaça, não espia porta nem olha por vão. O resto da regra (névoa, zona
   * oculta, sala secreta, teto fechado, camada, ficha oculta ou secreta) é a
   * de sempre. `null` = o recorte de sempre.
   */
  deCima: OlharDeCima | null = null,
  /** VULTO NO ESCURO: as fichas de jogador da mesa. À parte de `watchTargets`, que no recorte de outro piso é ninguém (o guarda não reage de lá). */
  fichasDeJogador: ReadonlySet<string> | undefined = watchTargets,
): PlayerMapView {
  const { pinAudiences, enteredRooms, playerId, loans, seenRooms, secretReveals, discoveredSecretRooms, peekDoorIds, remembered: lembrancaInteira, seenMarks, oneWayExits, companionOf, pinoOf, barras, formas, leituras, papeis, pastilhas, fichasDoPersonagem, preludio, paredesEsbarradas, moveisDeAntes } = only
  // O MAPA DO MUNDO vira papel vazio aqui, no começo de todo recorte: do grupo, dela, da TV e de quem olha de longe.
  mapaCompleto = semOMundo(mapaCompleto)
  const olhoDeCima = deCima !== null
  // O PORTÃO SECRETO da muralha (P32) sai antes de tudo: daqui para baixo só há muro ali.
  const mapaDoMestre = semPortoesSecretos(mapaCompleto)
  /**
   * O MAPA ACABA NA BORDA (29/12/2026), antes até do piso: o que está do lado de fora sai aqui, e nada daqui para baixo sabe que
   * existe (`nevoa/mapaAteABorda.ts`). A ficha dela segue no recorte dela onde estiver, com quem vai junto: ela se vê e volta
   * andando. A TV é de todos e não segura nenhuma; no mapa-múndi seguem as do grupo, que são a caravana.
   */
  const borda = bordaDoMapa(mapaDoMestre)
  const alemDaBorda = new Set(mapaDoMestre.tokens.flatMap((t) => (dentroDaBorda(borda, t) ? [] : [t.id])))
  const naoSeguraNinguem = alemDaBorda.size === 0 || (playerId === undefined && !ceuDoMundi && !isWorldMap(mapaDoMestre))
  const fichasDoGrupo = viewers.flatMap((viewer) => viewer.tokenIds)
  // PINOS NOVOS: quem achou e quem abriu é por ficha dela. A TV é de todos: para ela, ninguém achou nada.
  const fichasDosPinos = playerId === undefined ? [] : fichasDoGrupo
  const mapaDaCena = mapaAteABorda(mapaDoMestre, naoSeguraNinguem ? SEM_FICHAS : comQuemVaiAlemDaBorda(mapaDoMestre, new Set(fichasDoGrupo)))
  const delasAlem = naoSeguraNinguem ? [] : fichasDoGrupo.filter((id) => alemDaBorda.has(id))
  const comElaAlemDaBorda = delasAlem.length === 0 ? SEM_FICHAS : comQuemVaiAlemDaBorda(mapaDoMestre, new Set(delasAlem))
  // Sem a planta lembrada, a lembrança é só a dos móveis (`moveisDeAntes`): passa pelos mesmos cortes e responde só por eles.
  const lembrancaDeAntes = lembrancaInteira ?? (moveisDeAntes === undefined ? undefined : { ...emptyPlanMemory(), construcoes: moveisDeAntes })
  const lembrancaNaBorda = lembrancaDeAntes === undefined ? undefined : lembrancaAteABorda(lembrancaSemPortoesSecretos(lembrancaDeAntes, mapaCompleto, mapaDoMestre), mapaDoMestre)
  const lembrancaDaPlanta = lembrancaInteira === undefined ? undefined : lembrancaNaBorda
  /**
   * PISOS NA MESMA CENA — ANTES de qualquer outra regra: tudo daqui para baixo
   * (visão, raycast, teto, zona, sala secreta, memória) roda só sobre o piso
   * do grupo (`pisoDoGrupo`). O que é de outro piso nem entra na conta, então
   * não há regra abaixo que possa deixá-lo vazar. Mapa de um piso só passa ELE
   * MESMO. `explored` e `seenDoors` já vêm do piso certo (a memória do host é por piso).
   */
  // Camada a 0% conta como escondida dos jogadores daqui para baixo (`comCamadaApagadaOcultaDoJogador`).
  // Luz L3: a luz apagada no período da cena sai antes de tudo (`soLuzesAcesas`).
  // MAPA PRONTO (item 27): a parede que a imagem desenha entra como parede comum, e não como a invisível.
  // O piso sai do mapa do mestre: a TV não leva a ficha que está além da borda, mas segue no andar dela.
  const pisoDela = pisoDoGrupo(mapaDoMestre, viewers, loans)
  const mapaComAZona = comCamadaApagadaOcultaDoJogador(mapaDoPiso(comParedesDaImagem(soLuzesAcesas(mapaDaCena, viewers)), pisoDela))
  if (isWorldMap(mapaComAZona))
    return filterWorldMapForGroup(mapaComAZona, viewers, explored, seenDoors, watchTargets, { pinAudiences, enteredRooms, playerId, seenRooms, secretReveals, discoveredSecretRooms, peekDoorIds, remembered: lembrancaDaPlanta, moveisDeAntes: lembrancaNaBorda?.construcoes, seenMarks, oneWayExits, companionOf, pinoOf, barras, formas, papeis, pastilhas, fichasDoPersonagem })
  const olhosNoMapaTodo = faseDasCamadasEDosOlhos({ loans, map: mapaComAZona, mapaDaCena, playerId, secretReveals, viewers })
  const zonas = faseDasZonasOcultas({ map: mapaComAZona, revealedToPlayer: olhosNoMapaTodo.revealedToPlayer })
  const { zones, inConcealZone } = zonas
  const { noAr } = olhosNoMapaTodo
  // Quem voa não pisa no túnel nem na casa que passa embaixo.
  const delaMesma = olhoDeCima ? SEM_FICHAS : noAr.size === 0 ? olhosNoMapaTodo.owned : new Set([...olhosNoMapaTodo.owned].filter((id) => !noAr.has(id)))
  /**
   * ZONA OCULTA É CHÃO (0.6.39): o que mora nela sai do mapa AQUI, e tudo daqui para baixo roda sem saber que ela existe
   * (`nevoa/zonaComoChao.ts`). Sem zona ativa (quase toda mesa), o mapa é o mesmo e nada é refeito.
   */
  const corte =
    zones.length === 0
      ? null
      : mapaSemOQueMoraNaZona({
          map: mapaComAZona,
          mapaInteiro: mapaDaCena,
          remembered: lembrancaNaBorda,
          zonas,
          fichasQueFicam: new Set([...olhosNoMapaTodo.owned, ...(watchTargets ?? []), ...(companionOf?.keys() ?? []), ...(pinoOf?.keys() ?? []), ...noAr]),
          delaMesma,
        })
  const mapaSemVao = corte === null ? mapaComAZona : corte.map
  const mapaInteiro = corte === null ? mapaDaCena : corte.mapaInteiro
  const lembranca = corte === null ? lembrancaNaBorda : corte.remembered
  const remembered = lembrancaInteira === undefined ? undefined : lembranca
  const { camadas, nadaOcultoDoJogador, jogadorVeItem, naCamadaDoJogador, terrenoVisivel, radiusByToken, owned, cegas, limitesDaVisao, noite, loanOf, layerTokens, regioesNaCamada: regioesDaCamada, ownTokens, olhosNoChao, noMorro, comigoNoTunel, noTunel, secretFromPlayer } =
    corte === null ? olhosNoMapaTodo : faseDasCamadasEDosOlhos({ loans, map: mapaSemVao, mapaDaCena, playerId, secretReveals, viewers })
  const { allSecretRooms, openSecretIds, secretRooms, isClosedSecret, hiddenByAncestorIds, closedSecretSubtreeIds, secretRoomIds, occupiedSecretRooms, secretRoomRings, inSecretRoom, emCima, playerRegions, radiusRooms, raioNormalDe, radiusOf } = faseDasSalasSecretas({ cegas, discoveredSecretRooms, limitesDaVisao, map: mapaSemVao, mapaDaCena, noAr, noite, olhoDeCima, ownTokens, radiusByToken })
  /**
   * A PORTA NA DIVISA DE DUAS SALAS (`regras/vaoDaPorta.ts`): abre também a parede da sala vizinha, na visão, na luz e no
   * pacote. Só com o que ela pode saber: a parede da sala secreta fica de pé (cortada, contaria que ali se passa), e a
   * porta que ela não recebe (a da sala secreta, a da camada que ela não vê) não abre nada.
   */
  const daSecreta = (w: Wall): boolean => w.regionId !== undefined && secretRoomIds.has(w.regionId)
  const paredesComVao = paredesComVaoDasPortas(mapaSemVao.walls, { portaAbre: (porta) => !daSecreta(porta) && jogadorVeItem('parede', porta), paredeCede: (w) => !daSecreta(w) })
  // CIDADE (P30): a casa escondida dela sai antes da visão. O que não está na tela não faz sombra.
  const telhadosAVista = camadas.jogadorVe('telhados')
  const cidade = mapaSemVao.cidade === undefined || !telhadosAVista ? undefined : cidadeSemAsDaSecreta(mapaSemVao.cidade, secretRooms)
  // CAVERNA (29/12/2026): idem. O lugar da sala secreta fechada é da rocha em volta dela.
  const cavernas = terrenoVisivel ? cavernasSemASecreta(mapaSemVao, secretRooms) : undefined
  // RELEVO (29/12/2026): idem. O morro segue como se a sala secreta fechada não estivesse nele.
  const alturas = terrenoVisivel ? alturasSemASecreta(mapaSemVao, secretRooms, camadas.jogadorVe('chao')) : undefined
  const map = paredesComVao === mapaSemVao.walls && cidade === mapaSemVao.cidade && cavernas === mapaSemVao.cavernas && alturas === mapaSemVao.alturas ? mapaSemVao : { ...mapaSemVao, walls: paredesSemPortoes(paredesComVao, mapaSemVao.cidade, cidade), cidade, cavernas, alturas }
  // O CLARO QUE VEM DE FORA: contado uma vez, e só se o escuro perguntar.
  let claros: ReturnType<typeof clarosDeFora> | null = null
  const luzesDeFora = (): ReturnType<typeof clarosDeFora> =>
    (claros ??= clarosDeFora({
      mapaDoMestre,
      mapaDaCena,
      piso: pisoDela,
      viewers,
      naCamadaDoJogador,
      abriu: { salasDescobertas: new Set([...(discoveredSecretRooms ?? []), ...openSecretIds]), reveladoAEla: olhosNoMapaTodo.revealedToPlayer, paredesEsbarradas, portasVistas: seenDoors, fichasDela: delaMesma },
    }))
  // O que passa pela sala secreta fechada, ou acaba nela, sai como vai (`formaNoLugar.ts`). O teto que entra nela também cobre só até ali.
  const naSecreta = formaNoLugar(secretRooms, inSecretRoom, map.grid)
  const regioesNaCamada = naSecreta.salas(regioesDaCamada)
  const { chaoDaVisao, paredesAparadas, paredeLembrada, knownWalls, brokenRoofIds, roofBoxes, inRoof, closedRoofs, closedRoofIds, underClosedRoof, glimpses, inGlimpse, inClosedRoof, inRoomHiddenFromPlayer, brushed, inBrushReveal, openSamples, swallowedByClosedRoof, underRoofIds, interiorRoofOf, glimpsedInteriorWall, hiddenFloorIds, chaoDeFora, shownCells, insideClosedSecretRoom, isSecretRoomWall, soltasNaTela, objetosDoJogador, mapaDaVisao, guardSegments, authoritySegmentsDeLonge, darkness, authorityByToken, authorityVision, rings, pinReaders, peekerIndexes, peekedRoofIds, peekVision, peekRings, inPeekCone, roofHides, isPeekInterior, visionByTokenSent, vision } = faseDasParedesTetosEVisao({ noMorro, camadas, deCima, emCima, fichasDeJogador, inConcealZone, inSecretRoom, isClosedSecret, jogadorVeItem, layerTokens, map, naCamadaDoJogador, nadaOcultoDoJogador, noite, noAr, olhoDeCima, olhosNoChao, owned, ownTokens, peekDoorIds, playerId, playerRegions, radiusByToken, radiusOf, radiusRooms, regioesNaCamada, secretFromPlayer, secretRoomIds, secretRooms, secretRoomRings, terrenoVisivel, viewers, zones, luzesDeFora, paredesDeVerdade: corte === null ? null : paredesComVaoDasPortas(mapaComAZona.walls), paredesEsbarradas, portasVistas: seenDoors })
  // A CASA QUE ELA NÃO CONHECE não cobre o que ela já viu (`tetosQueElaConhece.ts`): vale na memória e no pacote, não na visão.
  const tetosDela = tetosQueElaConhece({ closedRoofIds, underRoofIds, hiddenFloorIds, swallowedByClosedRoof, interiorRoofOf, chaoDeFora, inClosedRoof, roofHides, inRoomHiddenFromPlayer }, { map, remembered, closedRoofs, naoVistos: tetosQueElaNaoViu(closedRoofs, remembered?.casas?.values() ?? [], map.cidade, gradeDaCidade(map, remembered)), rings, inRoof, inBrushReveal, inSecretRoom, secretRoomRings })
  const { cobertoDeCima, isVisible, isStrictlyInsideReadableRoom, knownComodos, knownComodoIds, unseenComodos, unseenComodoIds, inUnseenComodo, roofsInsideComodo, roomsInsideComodo, inKnownComodo, inComodoSeenNow, inHiddenPlace, escondidoSemASalaSecreta, conhecidoForaDoEscondido, conhecidoSemASalaSecreta, chaveDoEscondidoDaAgua, isSeenFromAfar, isShapeVisible, passaAVista, isPointExploredOpen, exploredShapeOpen, isPointKnown, isShapeKnown, carimboConhecido, exploradoEmLote } = faseDosComodos({ ...tetosDela, escondidoDeVerdade: inRoomHiddenFromPlayer, authoritySegmentsDeLonge, authorityVision, brushed, closedSecretSubtreeIds, deCima, explored, glimpses, inBrushReveal, inRoof, inSecretRoom, map, emCima, olhoDeCima, olhosNoChao, openSamples, ownTokens, peekRings, regioesNaCamada, rings, roofBoxes, secretRoomIds, secretRooms, seenRooms })
  // CIDADE GRANDE (P35): o que está longe de tudo o que ela conhece sai das contas numa pergunta só. Sem o cache (teste de igualdade), ponto a ponto.
  const pintadas = brushed ? zones : []
  const onde = mapaSemVao.cidade !== undefined && cacheDoRecorte.ligado ? ondeConhece(map, explored, [...rings, ...knownComodos, ...pintadas]) : undefined
  /** Para o que passa pela sala secreta fechada, ela é chão aberto: ali, à vista é o que o olhar dela alcança. */
  const vistaComoChao = (p: RegionPoint): boolean => isVisible(p) || (inSecretRoom(p) && passaAVista([p]))
  const exploradoComoChao = (pontos: readonly RegionPoint[]): boolean => exploradoEmLote(pontos) || (explored !== undefined && pontos.some((p) => inSecretRoom(p) && isPointExplored(explored, p)))
  const cidadeDela = cidadeParaJogador({ map, lembranca: remembered, rings, pintadas, aVista: isVisible, aVistaComoChao: vistaComoChao, explorado: exploradoEmLote, exploradoComoChao, onde, fichas: olhoDeCima ? [] : layerTokens.filter((t) => owned.has(t.id) && !noAr.has(t.id)), naSecreta: secretRoomRings.length === 0 ? null : inSecretRoom, telhadosAVista, terrenoAVista: terrenoVisivel })
  const naoVistos = tetosQueElaNaoViu(closedRoofs, cidadeDela.plano.casas?.values() ?? [], map.cidade, gradeDaCidade(map, remembered))
  // Quem voa vê o maciço por cima, como quem olha do andar de cima.
  const cavernaDela = cavernaParaJogador({ map, lembranca: remembered, rings, pintado: brushed, deCima: olhoDeCima || ownTokens.some((t) => noAr.has(t.id)), aVista: isVisible, explorado: exploradoEmLote, fechadas: secretRooms, terrenoAVista: terrenoVisivel })
  const aguasDeFora = map.aguas === undefined ? undefined : naSecreta.aguas(map.aguas)
  // ÁGUA (P58): a zona que o mestre tira longe dela é água nova ali; o que a de hoje tapa sai também da lembrança (`cortarAgua`).
  const aguaDela = aguasComoElaViu({ aguas: aguasDeFora, props: mapaDoMestre.props, lembrado: remembered?.aguas, grid: map.grid, conhece: conhecidoForaDoEscondido, aVista: vistaComoChao, olhares: [...rings, ...pintadas], cortar: (agua) => { const deFora = corte === null ? agua : corte.cortarAgua(agua); return deFora === null ? null : naSecreta.agua(deFora) } })
  // TERRENO (30/12/2026): idem. `mapaDela` é só do que vai na mensagem; a visão segue com o mapa de agora.
  const formaDoBalde = (tipo: 'regiao' | 'desenho', id: string): readonly RegionPoint[] | undefined => {
    if (tipo === 'regiao') return (mapaComAZona.regions.find((r) => r.id === id) ?? remembered?.regions.get(id))?.points
    const desenho = mapaComAZona.drawings.find((d) => d.id === id) ?? remembered?.drawings.get(id)
    return desenho === undefined ? undefined : drawingOutline(desenho).points
  }
  // O barranco entra na lembrança já com o material do chão pintado como ela o viu. Ele e o abismo pintado, com as casas da tela dela, como o gás.
  const barrancoNoChao = (texturas: MapData['texturas']): MapData['barranco'] => {
    const comMaterial = barrancoComMaterial(map.barranco, pisoDela, map.grid, { texturas, regions: mapaInteiro.regions, drawings: mapaInteiro.drawings })
    return comMaterial === undefined ? undefined : naSecreta.barranco(comMaterial)
  }
  const terreno = map.abismoPintado === undefined ? map : { ...map, abismoPintado: naSecreta.pintado(map.abismoPintado) }
  const terrenoDela = terrenoComoElaViu({ terreno, barrancoNoChao, gasQueVale: gasQueVale({ gas: map.gas, mapaDoMestre, piso: pisoDela, salas: secretRooms, dentro: inSecretRoom }), lembrado: remembered?.terreno, grid: map.grid, piso: pisoDela, conhece: conhecidoForaDoEscondido, aVista: vistaComoChao, olhares: [...rings, ...pintadas], formaDoBalde })
  const barranco = barrancoNoChao(terrenoDela.chaoDoBarranco)
  const comAsAguasDeFora = aguasDeFora === map.aguas ? map : { ...map, aguas: aguasDeFora }
  const mapaDela = naSecreta.mapa(mapaComOTerrenoDela(barranco === map.barranco ? comAsAguasDeFora : { ...comAsAguasDeFora, barranco }, terrenoDela, corte?.cortarTerreno), terrenoDela.listas)
  const relevoDela = relevoParaJogador({ map, lembranca: remembered, rings, pintado: brushed, temTampa: olhoDeCima, aVista: isVisible, explorado: exploradoComoChao, fichas: olhoDeCima ? [] : layerTokens.flatMap((t) => (owned.has(t.id) ? [comOVoo(map, t)] : [])), terrenoAVista: terrenoVisivel })
  // A ERUPÇÃO (30/12/2026): do vulcão vivo, só o que ela vê e sente agora. Nada disto vira lembrança.
  const erupcaoDela = erupcaoParaJogador({ map, inteiras: mapaComAZona.alturas, rings, pintado: brushed, aVista: isVisible, escondido: (p) => inConcealZone(p) || inSecretRoom(p) })
  const { memoryMode, exploredPoint, comodoSeenPoint, markers, lines, stairs, drawingInHiddenPlace, touchesSecretRoom, knownFromInside, drawingKnownFromInside, drawings, ringEntersRegion, regions, currentRegions, visibleDoorIds, walls, recalledWall, comAsParedesLembradas, eyeDoorIds, doorWallForPlayer, floor, pinPoint, peekedWallForPlayer, occupiedRooms, glimpseCells, playerFloor, ruas } = faseDaMemoria({ ...tetosDela, closedRoofIds, authorityByToken, brokenRoofIds, escondidoSemASalaSecreta, naSecreta, passaAVista, paredesAparadas, paredeLembrada, cenaComBairro: mapaSemVao.cidade !== undefined, chaoDaCena: mapaComAZona.floor, cortarRua: corte?.cortarRua, closedRoofs, cobertoDeCima, conhecidoSemASalaSecreta, explored, exploredShapeOpen, glimpses, hiddenByAncestorIds, inBrushReveal, inComodoSeenNow, inGlimpse, inHiddenPlace, inKnownComodo, inPeekCone, inRoof, inSecretRoom, insideClosedSecretRoom, inUnseenComodo, isClosedSecret, isPeekInterior, isPointExploredOpen, isPointKnown, isShapeVisible, isVisible, jogadorVeItem, knownComodos, map, naCamadaDoJogador, olhoDeCima, olhosNoChao, onde, ownTokens, peekedRoofIds, peekRings, peekVision, remembered, rings, secretRoomIds, secretRoomRings, seenDoors, soltasNaTela })
  const { regionHiddenByMaster, mapWithoutHazards, outroPisoTokenIds, hazardHiddenByMaster, mapTokenIds, deliveredTokenIds, ondas, playerStairs, playerStairIds, sentLights, tokens, fichasSemDono } = faseDasFichasELuzes({ swallowedByClosedRoof: tetosDela.swallowedByClosedRoof, underRoofIds: tetosDela.underRoofIds, comElaAlemDaBorda, comigoNoTunel, noMorro, authorityByToken, barras, brokenRoofIds, cegas, closedRoofIds, cobertoDeCima, companionOf, emCima, fichasDeJogador, fichasDoPersonagem, formas, guardSegments, hiddenByAncestorIds, inHiddenPlace, inRoomHiddenFromPlayer, inSecretRoom, isClosedSecret, isPointKnown, isSeenFromAfar, isVisible, knownWalls, layerTokens, loanOf, map, mapaDaVisao, mapaInteiro, memoryMode, naCamadaDoJogador, noAr, olhoDeCima, olhosNoChao, owned, ownTokens, pastilhas, pinoOf, playerId, preludio, radiusOf, raioNormalDe, regioesNaCamada, roofHides, secretFromPlayer, stairs, underClosedRoof, watchTargets })
  const { perigosDoMestre, vistaDoMestre, mapSemConfronto, construcoes, propsDoRecorte, moveisLembrados, pinosDaMesa, papeisDoRecorte, pins, recalledPinIds, pelosObjetos } = faseDosObjetosEPinos({ fichasDosPinos, escondidoParaALembranca: tetosDela.inRoomHiddenFromPlayer, authorityByToken, moveisNaMemoria: lembranca?.construcoes, brushed, closedRoofs, comodoSeenPoint, exploredPoint, inHiddenPlace, inRoof, inRoomHiddenFromPlayer, inSecretRoom, interiorRoofOf, isSecretRoomWall, isVisible, jogadorVeItem, knownWalls, loans, map, mapaInteiro, mapWithoutHazards, naCamadaDoJogador, objetosDoJogador, olhosNoChao, papeis, pinPoint, playerStairs, remembered, rings, viewers })
  const veNoChao = (serve: (peca: FloorPiece) => boolean) => (): boolean => floor.items.some(({ item, source }) => source === 'agora' && serve(item))
  const veRua = veNoChao(ehPecaDaCidade)
  const estiloDela = estiloComoElaViu(map, { areia: veNoChao(ehPecaDeAreia), cara: () => veRua() || cidadeDela.veCasa() || cidadeDela.veFundo(() => true), moinho: () => cidadeDela.veFundo(ehMoinhoQueGira) }, remembered?.estilo)
  const telhadosDela = telhadosComoElaViu(closedRoofs, regions, walls, memoryMode, (r) => jogadorVeItem('telhado', r), inSecretRoom, naoVistos)
  const { perguntasCaladas, porAchar: aAchar, filtered } = faseDoPacote({ fichasDosPinos, escondidoDeVerdade: inRoomHiddenFromPlayer, caixaDoConhecido: () => caixaDoConhecido(map, explored, [...rings, ...knownComodos], { zonas: pintadas, aVista: inBrushReveal }), interiorRoofOf: tetosDela.interiorRoofOf, aguasVelhas: aguaDela.velhas, naSecreta, zonaPintada: corte?.pintada === true, camadas, carimboConhecido, ceuDoMundi, chaveDoEscondidoDaAgua, closedRoofIds: telhadosDela.fechados, conhecidoForaDoEscondido, conhecidoSemASalaSecreta, currentRegions, deliveredTokenIds, doorWallForPlayer, drawingInHiddenPlace, drawingKnownFromInside, drawings, enteredRooms, escondidoSemASalaSecreta, comAsParedesLembradas, glimpsedInteriorWall, inConcealZone, inHiddenPlace, inSecretRoom, isPointExploredOpen, isPointKnown, isShapeKnown, isStrictlyInsideReadableRoom, isVisible, jogadorVeItem, knownComodoIds, knownWalls, leituras, lines, loans, map: mapaDela, mapaDoMestre, mapaInteiro, mapSemConfronto, mapTokenIds, markers, memoryMode, moveisLembrados, naCamadaDoJogador, occupiedRooms, oneWayExits, olhosNoChao, outroPisoTokenIds, ownTokens, papeisDoRecorte, peekedWallForPlayer, pelosObjetos, pinAudiences, pinosDaMesa, pinReaders, pins, playerFloor, playerId, playerRegions, playerStairIds, playerStairs, preludio, propsDoRecorte, recalledPinIds, recalledWall, regionHiddenByMaster, regions, ringEntersRegion, roofBoxes, secretRoomIds, seenMarks, sentLights, terrenoVisivel, tokens, unseenComodoIds, viewers })
  // FORA DO CHÃO: na cena antiga sem o campo, o que vale depende do Chão inteiro
  // (`foraDoChaoLivre`), e o jogador recebe só o Chão que vê. O recorte leva
  // SEMPRE o valor do host gravado: mandado só quando a conta dele desse outro,
  // a presença do campo contaria que há Chão numa camada ou zona escondida.
  // Pelo mapa COM a zona: é por ele que o host deixa a ficha andar.
  filtered.offFloor = foraDoChaoLivre(mapaComAZona) ? 'free' : 'blocked'
  // Sem papel à vista, a chave nem vai: o recorte de quem não vê papel nenhum sai como saía antes dos documentos.
  if (papeisDoRecorte.length === 0) delete filtered.papeisNoChao

  /**
   * PERIGO QUE SE ALASTRA — só a Sala que saiu no recorte E que o jogador vê
   * AGORA (regra de visível, não de explorado: o fogo muda a cada avanço, e a
   * memória viraria espionagem). Teto fechado nunca: o interior não é dele.
   */
  const salasVistasAgora = new Set(
    filtered.regions
      .filter((r) => !telhadosDela.fechados.has(r.id) && isShapeVisible(openSamples(interiorSamples(r.points, r.points), { points: r.points, closed: true })))
      .map((r) => r.id),
  )
  const perigos = perigosDoMestre === undefined ? [] : perigosParaJogador(perigosDoMestre, salasVistasAgora)
  // VISTA DOS MÓVEIS: só a desta cena, e só com algum móvel que ele recebe (`lib/mobilia.ts`).
  const vistaDosMoveis = vistaDosMoveisParaJogador(vistaDoMestre, [...filtered.props, ...(moveisLembrados ?? [])])
  const comVista: MapData = vistaDosMoveis === undefined ? filtered : { ...filtered, vistaDosMoveis }
  // ÁREAS PRESAS (22/12/2026, item 32): das fichas que ele recebe com o rosto de verdade, só as casas à vista agora. A sala
  // secreta fechada e a zona oculta contam como chão comum: um buraco na nuvem desenharia o segredo.
  const areasVistas = areasParaJogador({
    mapaInteiro,
    recorte: filtered,
    semDono: fichasSemDono,
    piso: pisoDela,
    aVista: (p) => isVisible(p) && !escondidoSemASalaSecreta(p),
  })
  const comAreas: MapData = areasVistas === undefined ? comVista : { ...comVista, areasVistas }
  const comPerigos: MapData = perigos.length > 0 ? { ...comAreas, perigos } : comAreas
  /**
   * TEXTURAS: o pincel e a borracha só no pedaço junto do que ele conhece (o
   * mesmo corte do penhasco); o balde só se a forma que ele enche saiu no
   * recorte — a forma já está com ele, o balde não diz nada a mais. Das
   * importadas, só as que algum passo dele usa. A tela dele ainda guarda a
   * textura sob a máscara do conhecido.
   */
  const regioesDoRecorte = new Set(filtered.regions.map((r) => r.id))
  const desenhosDoRecorte = new Set(filtered.drawings.map((d) => d.id))
  // As paredes que ele nunca recebe por estarem escondidas DE PROPÓSITO (`walls`): as da sala secreta
  // FECHADA para ele (e das sub-salas), a parede invisível (`hidden`) e a de camada escondida dos
  // jogadores. A que ele só ainda não viu é névoa comum e não entra aqui.
  const paredesEscondidasDele = map.walls.filter(
    (w) => (w.regionId !== undefined && secretRoomIds.has(w.regionId)) || w.hidden === true || !jogadorVeItem('parede', w),
  )
  // Textura mora em Terreno: com a camada escondida dos jogadores, nenhuma sai.
  // O que passa pela sala secreta fechada, ou acaba nela, já saiu de `mapaDela` como vai (`formaNoLugar.ts`). Para a área que
  // só encosta na sala, `denunciaSegredo` olha a parede dela.
  const texturasDoJogador = terrenoVisivel
    ? texturasParaJogador(
        mapaDela.texturas,
        conhecidoSemASalaSecreta,
        escondidoSemASalaSecreta,
        (alvo) => (alvo.tipo === 'regiao' ? regioesDoRecorte.has(alvo.id) : desenhosDoRecorte.has(alvo.id)),
        // A área de paredes como o desenho com área: a visão que entra nela, ou o explorado de dentro (como `conhece`, com ou sem memória).
        (pontos) => knownFromInside(pontos, true),
        // Nem pelos cantos nem por dentro: o contorno que encosta na sala secreta fechada,
        // ou que corre numa parede escondida dele (a da sala secreta, mesmo fora da borda dela;
        // a invisível; a de camada escondida), levaria a silhueta dela ou desenharia a parede pela
        // borda da textura. Descoberta (aberta para ele), a sala sai de `secretRoomIds` e a área volta.
        // O lado só conta se for feito de parede (`todas`): a faixa que só passa rente à sala vai (F-N09).
        (pontos) => !naSecreta.aparado(pontos) && (touchesSecretRoom(pontos) || areaPassaPorParede(pontos, paredesEscondidasDele, map.grid, map.walls)),
      )
    : undefined
  const importadasDoJogador = importadasParaJogador(map.texturasImportadas, texturasDoJogador)
  // NEBLINA pintada: o mesmo corte do pincel de Texturas (a chave do mapa inteiro não tem forma e vai como está).
  // A pincelada que atravessa a sala secreta fechada passa por ela como pelo chão aberto (`conhecidoSemASalaSecreta`, F-N08).
  const comNeblinaDoJogador = comAmbientePintado(
    comNeblinaPintada(comPerigos, neblinaParaJogador(mapaDela.neblinaPintada, conhecidoSemASalaSecreta, escondidoSemASalaSecreta) ?? []),
    // AMBIENTE pintado (chuva, brasas, neve, folhas, fumaça): o mesmo corte da neblina pintada.
    ambienteParaJogador(mapaDela.ambientePintado, conhecidoSemASalaSecreta, escondidoSemASalaSecreta) ?? [],
  )
  // BORDAS VIVAS (22/12/2026, itens 8 e 9): só o encontro dos chãos que ele recebeu e a margem da água, que a tela dele pinta.
  const comBordas: MapData = { ...comNeblinaDoJogador, bordas: terrenoVisivel ? bordasParaJogador(map.bordas, texturasDoJogador) : undefined }
  const semCamadaTorta: MapData = recorteSemCamadaTorta(
    texturasDoJogador === undefined
      ? comBordas
      : { ...comBordas, texturas: texturasDoJogador, ...(importadasDoJogador === undefined ? {} : { texturasImportadas: importadasDoJogador }) },
    camadas,
  )
  // CAMADAS DA TELA DO JOGADOR: depois do corte, para a camada livre só ir com item dela no pacote.
  const camadasDoJogador = camadasDoJogadorDoMapa(map, livresNoPacote(semCamadaTorta))
  const comCamadas: MapData = camadasDoJogador === undefined ? semCamadaTorta : { ...semCamadaTorta, camadasDoJogador }
  // AMBIENTE: as salas DO RECORTE em que chuva, neve e folhas não caem. Sala que ele não recebeu nunca entra: o
  // seco dela desenharia a forma. Só com Ambiente ou neblina ligados; sempre presente, para nunca vir pelo `...map`.
  // Nº 26 do levantamento: o teto do piso de cima tapa a chuva também para ele, só nas casas que conhece.
  const cobertas = (temAmbiente(comCamadas) || map.atmosferaNaTela !== undefined || erupcaoDela.erupcaoNaTela !== undefined) && editandoUmPiso(mapaInteiro, 0) ? cobertasDoPisoDeCima(mapaDoPiso(mapaInteiro, pisoDela + 1), map, conhecidoSemASalaSecreta) : []
  const recorte: MapData = recorteSemAsDoChaoAberto(pinturaDeCimaParaJogador<MapData>(comOChaoNaCavernaDela({
    ...comCamadas,
    // CIDADE (P30): só as casas e os fundos que ela conhece; sempre escritos, para nunca virem pelo `...map`.
    ...cidadeDela.noRecorte,
    ...estiloParaJogador(map, { ...cidadeDela.noRecorte, floor: comCamadas.floor, aguas: comCamadas.aguas }, estiloDela),
    // CAVERNA: idem, e a rocha do mestre fica aqui.
    cavernas: undefined,
    ...cavernaDela.noRecorte,
    // RELEVO: idem. As receitas do mestre ficam aqui, e a ficha na ponte leva o número que a ponte tem para ela.
    alturas: undefined,
    ...relevoDela.noRecorte,
    ...erupcaoDela,
    ...somDaCachoeira(comCamadas.aguas, map, { ...relevoDela.noRecorte, ...cavernaDela.noRecorte }, map.tokens.filter((t) => fichasDoGrupo.includes(t.id))),
    tokens: comAPonteQueConhece(comCamadas.tokens, map, { ...relevoDela.noRecorte, ...cavernaDela.noRecorte }),
    // CHUVA DE FOGO: "Acende" e "Dano" são do mestre; vai só o que se vê cair.
    ...(map.ambiente === undefined ? {} : { ambiente: ambienteSemOsSegredosDoMestre(map.ambiente) }),
    ambienteSeco: temAmbiente(comCamadas) || temNeblina(comCamadas) || map.atmosferaNaTela !== undefined || erupcaoDela.erupcaoNaTela !== undefined ? salasSecasDoRecorte(map.regions, comCamadas.regions, telhadosDela.fechados) : undefined,
    ambienteCoberto: cobertas.length > 0 ? cobertas : undefined,
    atmosferaSeca: salasDeParedesParaJogador(map, pisoDela, paredesEscondidasDele, comCamadas.walls, conhecidoSemASalaSecreta),
  })), map)

  /**
   * O mesmo pedaço entra na VISÃO enviada. Sem isto o buraco no preto
   * mostraria névoa: o chão que mora na zona sai do mapa do recorte (só as
   * células pintadas voltam), e a borda do chão que sobra corta a visão bem na
   * entrada da zona. Só as células pintadas somam, nada mais da
   * zona. Não vira memória (`blocked`): o pedaço fica à vista enquanto estiver
   * pintado, e some quando o mestre esconde de volta. A célula é menor que a
   * casa, e a que atravessa a borda do mapa acaba nela.
   */
  const ateABorda = (aneis: RegionPoint[][]): RegionPoint[][] => aneis.map((anel) => anelNaBorda(borda, anel)).filter((anel) => anel.length > 0)
  const sightRects = ateABorda(cellRunRects(new Set(shownCells)))
  /**
   * O PINTADO QUE ELE NÃO VIU COM OS PRÓPRIOS OLHOS: mostrado pelo mestre, não
   * vira explorado. A zona em si não entra (0.6.39): para o jogador ela é chão
   * comum, e um buraco na memória com o formato dela contava onde está o
   * segredo. Sem pincel, lista vazia.
   */
  const blocked = ateABorda(
    cellRunRects(
      new Set(
        shownCells.filter((celula) => {
          const centro = cellCenter(celula)
          return centro !== null && !inAnyRing(rings, centro)
        }),
      ),
    ),
  )
  /**
   * O cone pelo vão também entra na visão enviada, pelo mesmo motivo: ela é
   * calculada sem o chão do prédio (a sombra dele desenharia o prédio), e a
   * borda do chão da rua corta a visão bem na janela. Sem isto a névoa preta
   * tampava o buraco que a tela do jogador abre no telhado. Não vira memória:
   * `forgetInside(view.roofs)` apaga o que fica dentro do prédio.
   */
  const glimpseRects = ateABorda(cellRunRects(new Set(glimpseCells)))
  const extraSight = [...sightRects, ...glimpseRects]
  const sentVision = extraSight.length > 0 ? [...vision, ...extraSight] : vision
  // QUEDA DO ALCANCE: `vision` é `visionByTokenSent` achatado, então os índices valem em `sentVision`.
  const olhares = olharesDaVisao(ownTokens, visionByTokenSent, (t) => raioDoOlho(radiusOf(t), darkness))

  /**
   * ZONA DE PERIGO. Primeiro, a sala tomada que o MESTRE esconde fica de fora
   * de tudo — desenho e aviso:
   * - Sala escondida por ele (`regionHiddenByMaster`) ou de camada escondida;
   * - silhueta de teto fechado (o fogo de dentro não se vê da rua).
   * A sala que mora na zona oculta já saiu do mapa; a que só encosta nela segue
   * a regra de qualquer sala (sumir dali o fogo é que denunciaria a zona).
   *
   * Do resto, o DESENHO (`hazards`) sai quando a própria Sala saiu no recorte e
   * alguma amostra do interior está na visão AGORA — regra das entidades que
   * se movem — ou a ficha dele está LÁ DENTRO: a fumaça encolhe a visão a 2
   * casas, e ela sumia da tela assim que a ficha saía do meio do salão
   * (14/12/2026). E `hazardsHere` lista o perigo das salas onde está uma ficha do
   * jogador, visível ou não: na fumaça a visão encolhe e pode não alcançar
   * amostra nenhuma de um salão, mas quem está dentro sabe que está. Esse
   * campo é do host (decide o aviso) e não vai pela rede. A regra de o mestre
   * esconder (`hazardHiddenByMaster`) fica lá em cima, junto do véu da fumaça.
   */
  const sentRooms = new Set(filtered.regions.map((r) => r.id))
  const hazards: PlayerHazard[] = []
  const hazardsHere: { tokenId: string; kind: HazardKind }[] = []
  for (const hazard of hazardsOf(map)) {
    for (const room of hazardRooms(map, hazard)) {
      if (hazardHiddenByMaster(room)) continue
      const dentro = olhosNoChao.filter((t) => pointInRing({ x: t.x, y: t.y }, room.points))
      for (const t of dentro) hazardsHere.push({ tokenId: t.id, kind: hazard.kind })
      if (!sentRooms.has(room.id) || (dentro.length === 0 && !isShapeVisible(interiorSamples(room.points, room.points)))) continue
      hazards.push({ kind: hazard.kind, points: room.points.map((p) => ({ x: p.x, y: p.y })), ...(hazard.cor === undefined ? {} : { cor: hazard.cor }) })
    }
  }
  // MEMÓRIA POR FICHA: um olho por anel da ficha (com escuro são vários, `visionByTokenSent`);
  // as portas vão no primeiro, para a ficha gravar cada uma uma vez só.
  const eyes: PlayerEye[] = ownTokens.flatMap((t, i) =>
    visionByTokenSent[i].map((ring, k) => ({ tokenId: t.id, vision: ring, doorIds: k === 0 ? eyeDoorIds[i] : [] })),
  )
  const rememberedRooms = knownComodos.map((room) => ({
    id: room.id,
    points: room.points,
    roomsInside: [
      ...(roofsInsideComodo.get(room.id) ?? []).map((roof) => roof.points),
      ...(roomsInsideComodo.get(room.id) ?? []).map((inner) => inner.points),
    ],
  }))
  const unseenInsideRemembered = unseenComodos
    .filter((unseen) => interiorSamples(unseen.points, unseen.points).some((p) => knownComodos.some((room) => inRoomStrictly(room, p))))
    .map((room) => room.points)

  /**
   * PORTAS POR ATRAVESSAR. Só porta que saiu no recorte (a secreta já virou
   * parede lá em cima). As amostras são as do explorado da porta (1,5 célula
   * de cada lado, `DOOR_EXPLORED_PROBE_CELLS`): caem numa célula que não cruza
   * a parede, a mesma régua que decide se a porta sai.
   *
   * Um lado conta como conhecido pelo que a TELA DELE mostra, e só por isso:
   * a visão ENVIADA (`sentVision`, sem as paredes da sala secreta, com o
   * pincel), o explorado e o cômodo lembrado; fora do teto fechado (que chega
   * desenhado: a silhueta).
   * Nada de `inHiddenPlace`/`inSecretRoom`/`inUnseenComodo`, nem da visão da
   * autoridade: são do host, e a sala secreta atrás da porta aberta — que a
   * visão enviada mostra como vista — viraria o único sinal, no fio e na
   * tela, de que o mestre esconde algo ali.
   */
  const doorSideProbe = (explored?.cell ?? map.grid) * DOOR_EXPLORED_PROBE_CELLS
  const sentRings = vision === authorityVision ? rings : boxRings(vision)
  // O explorado CRU (sem a negação da sala secreta de `isPointExploredOpen`): a memória marca a
  // sala secreta fechada como chão vazio (N3), e é assim que a tela dele a mostra.
  const doorSideKnown = (p: RegionPoint): boolean =>
    !tetosDela.inClosedRoof(p) &&
    (inAnyRing(sentRings, p) || inBrushReveal(p) || (explored !== undefined && isPointExplored(explored, p)) || inKnownComodo(p))
  const portasPorAtravessar = filtered.walls
    .filter((w) => {
      if (w.door === null || w.door.secret === true) return false
      const sides = doorSamples(w, doorSideProbe).slice(1)
      // Porta sem comprimento não tem lados: nada a marcar.
      return sides.length === 2 && !sides.every(doorSideKnown)
    })
    .map((w) => w.id)

  /**
   * GATILHO DE ÁREA. Não revelado não sai de jeito nenhum. Revelado sai só
   * com a MESMA exclusão do perigo (`hazardHiddenByMaster`: sala escondida pelo
   * mestre ou de camada escondida, silhueta de teto fechado) e só se a região
   * saiu neste recorte — o jogador já conhece a
   * área, então a marca não conta nada do que a névoa esconde.
   */
  const gatilhos: PlayerAreaTrigger[] = triggersWithRegions(map)
    .filter(({ trigger, region }) => trigger.revealed && sentRooms.has(region.id) && !hazardHiddenByMaster(region))
    .map(({ trigger, region }) => ({ kind: trigger.kind, points: region.points.map((p) => ({ x: p.x, y: p.y })) }))
  /**
   * VER PELA PORTA ABERTA — a espiada deste jogador, para `PlayerMapView.peek`.
   * Só o prédio que saiu no pacote entra: o id de um prédio engolido por outro
   * teto fechado não atravessa. Sem anel de quem espia (alcance zero), nada
   * saiu pelo cone: não há o que recortar. Anéis POR FICHA (`visionByTokenSent`):
   * com escuro uma ficha tem vários, e `vision[i]` não seria o dela.
   */
  const peekRoofIds = peekRings.length === 0 ? [] : [...peekedRoofIds].filter((id) => sentRooms.has(id))
  const peek: RoofPeek | null =
    peekRoofIds.length === 0 ? null : { roofIds: peekRoofIds, vision: [...peekerIndexes].sort((a, b) => a - b).flatMap((i) => visionByTokenSent[i]) }
  /**
   * A MEMÓRIA DA PLANTA depois deste recorte (`PlayerMapView.plan`): cada tipo
   * de item passa pelo próprio `recallItems` (acima), que decide sozinho o que
   * entra, o que sai e o que a lembrança esquece. A TELA usa a mesma escolha
   * (`recalledList`) sob as regras ricas de sempre (cômodo, cadeado, pino com
   * "quem vê"/marco/escada); o `plan` é o que o chamador guarda para
   * alimentar o próximo recorte como `remembered`.
   */
  const planoDoRecorte: PlanMemory = {
    walls: walls.plan,
    floor: floor.plan,
    regions: regions.plan,
    drawings: drawings.plan,
    markers: markers.plan,
    lines: lines.plan,
    stairs: stairs.plan,
    pins: pins.plan,
    construcoes: construcoes.plan,
    ...cidadeDela.plano,
    ...cavernaDela.plano,
    ...relevoDela.plano,
    aguas: soNoHost(aguaDela.plano.aguas),
    terreno: soNoHost(terrenoDela),
    ...(ruas === undefined ? {} : { ruas }),
    ...(estiloDela === undefined ? {} : { estilo: estiloDela }),
  }
  // O que a zona só escondeu volta para a lembrança: com a zona fora, ele lembra do que tinha visto.
  const plan = corte === null ? planoDoRecorte : corte.devolverALembranca(planoDoRecorte)
  // Só a visão de AGORA: pino que saiu por explorado, lembrado ou por cômodo
  // lembrado leva a barra lembrada, nunca a viva (`marcarTrancasParaJogador`).
  const visiblePinIds = recorte.pins.filter((p) => isVisible(pinPoint(p))).map((p) => p.id)
  // A PASSAGEM QUE A ALAVANCA ABRIU (24/12/2026): de longe, ela segue com a parede que conhece, até ver a porta. Só quem
  // tem aquela sala no recorte ou no que explorou paga o segundo recorte; nele a porta e a sala já são secretas.
  const conheceDaPassagem: OQueElaConhece = { lembranca: lembrancaDaPlanta, portasVistas: seenDoors, aVistaAgora: visibleDoorIds, quemOlha: viewers, piso: pisoDela, explorado: explored, recorte }
  const porAchar = passagensPorAchar(mapaDoMestre, conheceDaPassagem)
  if (porAchar.length > 0) {
    return recorteDoGrupo(comPassagensPorAchar(mapaCompleto, porAchar, conheceDaPassagem), viewers, explored, seenDoors, watchTargets, only, ceuDoMundi, deCima, fichasDeJogador)
  }
  return {
    // LISTA BRANCA (análise 18/11, 2.2): só as chaves que `CHAVES_DO_RECORTE` deixa sair.
    map: soChavesDoRecorte(recorte),
    vision: sentVision,
    visibleDoorIds,
    visiblePinIds,
    // Nunca o lugar da zona (0.6.39): ela é chão comum para o jogador, e o que o mestre esconde ali simplesmente não
    // vai no mapa. O campo continua no formato, vazio, para a página antiga que ainda o lê.
    concealed: [],
    blocked,
    roofs: [...telhadosDela.contornos(sentVision).map((contorno) => naSecreta.contorno([...contorno])).filter((contorno) => contorno !== null), ...tetosQueElaLembra(cidadeDela.plano.casas, map.cidade, gradeDaCidade(map, remembered))],
    occupiedRooms,
    occupiedSecretRooms,
    closedSecretRooms: secretRooms.map((r) => ({ id: r.id, points: r.points })),
    openSecretRooms: allSecretRooms.filter((r) => openSecretIds.has(r.id)).map((r) => ({ id: r.id, points: r.points })),
    chaoDaVisao,
    peek,
    hazards,
    hazardsHere,
    eyes,
    gatilhos,
    rememberedRooms,
    unseenInsideRemembered,
    glimpses: glimpseRects,
    plan,
    portasPorAtravessar,
    ...(olhares.length > 0 ? { olhares } : {}),
    ...(noTunel === undefined ? {} : { noTunel }),
    ...(ondas.length > 0 ? { ondas } : {}),
    ...(perguntasCaladas.length > 0 ? { perguntasCaladas } : {}), ...(aAchar.length > 0 ? { pinosPorAchar: aAchar } : {}),
    ...(fichasSemDono.size > 0 ? { fichasSemDono } : {}),
  }
}

/**
 * CARAVANA NO MAPA-MUNDI (`lib/caravan.ts`). O grupo é UMA ficha só:
 * - a visão sai do ponto da caravana (as fichas do grupo são postas nele antes
 *   do recorte, então ficha esquecida longe dali não enxerga nada por conta própria);
 * - todas as fichas de jogador que o recorte entregaria viram a caravana — a
 *   própria inclusive. Nome, foto, vida, condições, mochila e id de cada uma
 *   ficam no mestre; o jogador não arrasta nada aqui, quem move é o mestre.
 * Todo o resto (névoa, zona oculta, sala secreta, nome da cena) é a regra de sempre.
 */
function filterWorldMapForGroup(
  map: MapData,
  viewers: readonly GroupViewer[],
  explored?: Exploration,
  seenDoors?: ReadonlyMap<string, DoorState>,
  watchTargets?: ReadonlySet<string>,
  only: PlayerOnlyView = {},
): PlayerMapView {
  const { worldMap: _worldMap, ...plain } = map
  const party = watchTargets ?? new Set(viewers.flatMap((viewer) => viewer.tokenIds))
  const members = caravanMembers(map, party)
  const at = caravanPoint(members)
  // `only` segue adiante: "QUEM VÊ" de cada pino e o resto do que é só deste
  // jogador valem no mapa-mundi como em qualquer cena.
  // Caravana só existe dentro do Continente (`setWorldMap`): o mapa do jogador
  // sai Continente mesmo de cena salva antes do campo existir.
  // O céu do mapa-mundi antigo (sem `continente`) é o dele, com a marca que `plain` perdeu (`ceuDoMundi`).
  if (at === null) {
    const view = recorteDoGrupo(plain, viewers, explored, seenDoors, watchTargets, only, true)
    return { ...view, map: { ...view.map, worldMap: true, continente: true } }
  }
  const memberIds = new Set(members.map((t) => t.id))
  const stacked: MapData = { ...plain, tokens: map.tokens.map((t) => (memberIds.has(t.id) ? { ...t, x: at.x, y: at.y } : t)) }
  const view = recorteDoGrupo(stacked, viewers, explored, seenDoors, watchTargets, only, true)
  const caravanSent = view.map.tokens.some((t) => memberIds.has(t.id))
  const others = view.map.tokens.filter((t) => !memberIds.has(t.id))
  // A caravana é pino na cor neutra da mesa: ela não é de jogador nenhum.
  const tokens = caravanSent ? [{ ...caravanTokenFor(members, at), pino: SIGNAL_NEUTRAL_COLOR }, ...others] : others
  // CAMADAS DE NOVO, sobre o pacote com a caravana: a ficha que virou caravana
  // levava a camada dela, e a livre sem item no pacote não vai (`livresNoPacote`).
  const comCaravana: MapData = { ...view.map, worldMap: true, continente: true, tokens }
  const { camadasDoJogador: _antesDaCaravana, ...trocado } = comCaravana
  const camadasDoJogador = camadasDoJogadorDoMapa(map, livresNoPacote(trocado))
  return { ...view, map: camadasDoJogador === undefined ? trocado : { ...trocado, camadasDoJogador } }
}

/**
 * MAPA POR ANDARES — o recorte de um andar onde o jogador já esteve e não está
 * agora: o mesmo recorte de sempre com um grupo VAZIO. Sem ninguém olhando, não
 * há visão; sobra só a planta estática que `explored` e `seenDoors` (a memória
 * DELE, somente leitura) já conhecem. Toda ficha — dele, de colega, do mestre —
 * fica de fora: ficha exige visão, e ninguém dele está lá. Teto de prédio fica
 * fechado, zona oculta e sala secreta continuam escondidas. `only` leva o
 * "QUEM VÊ" dos pinos (`pinAudiences` + `playerId`): pino escolhido só para
 * outro jogador não sai nem pela memória do andar.
 *
 * PISOS NA MESMA CENA: sem ninguém olhando, o recorte é sempre o TÉRREO
 * (`pisoDoGrupo` de grupo vazio). `explored` e `seenDoors` têm de ser a memória
 * do térreo: a de outro piso recortaria o térreo pelo que ele viu em cima.
 */
export function filterFloorMemory(
  map: MapData,
  explored: Exploration,
  seenDoors: ReadonlyMap<string, DoorState>,
  only: PlayerOnlyView = {},
): FloorMemoryView {
  const view = filterMapForGroup(map, [], explored, seenDoors, undefined, only)
  return { map: view.map, concealed: view.concealed, doTerreno: oDoTerreno(view.plan) }
}

/** Prefixo do olho de mentira (`vistaDeOutroPiso`): nenhum id do mapa começa com NUL. */
const OLHO_DE_OUTRO_PISO = '\u0000olho-de-outro-piso:'
/** O guarda não reage a olho de outro piso: ninguém vigiado. */
const NINGUEM_VIGIADO: ReadonlySet<string> = new Set()

/**
 * TERRENO ALTO — o piso `piso` como o veem as fichas `olhos`, que estão em
 * OUTRO piso (o jogador em cima da muralha olhando o reino; o de baixo olhando
 * a muralha). UMA regra de névoa só, como `espiadaPeloPino`: o recorte de
 * sempre, com um olho de mentira no ponto de cada ficha, no piso olhado, e a
 * regra de olhar de `olhar` (`recorteDoGrupo` com `deCima`). `lembranca`: o que ele
 * já olhou DAQUI, e só isso; ausente (o olhar para cima), só o que vê agora.
 * Os olhos de mentira não saem. Mapa-múndi ou sem olho: `null`.
 */
export function vistaDeOutroPiso(
  mapaInteiro: MapData,
  piso: number,
  olhos: readonly Token[],
  raio: VisionRadius,
  olhar: OlharDeCima,
  only: SoDoJogadorNoOutroPiso = {},
  /** O recorte inteiro desse olhar, para o host cortar por ele o que anda sem snapshot (o trem). Não sai pela rede. */
  aoRecortar?: (inteiro: PlayerMapView) => void,
  lembranca?: LembrancaDeOutroPiso,
): VistaDeOutroPiso | null {
  if (olhos.length === 0 || isWorldMap(mapaInteiro)) return null
  const deVerdade = new Map<string, string>()
  const fantasmas = olhos.map((olho) => {
    const id = `${OLHO_DE_OUTRO_PISO}${olho.id}`
    deVerdade.set(id, olho.id)
    return comPiso<Token>({ id, characterId: null, name: '', x: olho.x, y: olho.y, size: olho.size, image: null }, piso)
  })
  const comOlhos: MapData = { ...mapaInteiro, tokens: [...mapaInteiro.tokens, ...fantasmas] }
  const viewers: GroupViewer[] = [{ tokenIds: fantasmas.map((t) => t.id), visionRadius: raioPelaFichaDeVerdade(raio, deVerdade) }]
  const { ownership, companions, ...doJogador } = only
  const marcas: Pick<PlayerOnlyView, 'companionOf' | 'pinoOf'> =
    ownership === undefined
      ? {}
      : {
          ...(doJogador.playerId === undefined ? {} : { companionOf: companionsByToken(ownership, doJogador.playerId, new Set(ownership[doJogador.playerId] ?? []), companions) }),
          pinoOf: coresDosPinos(mapaInteiro, ownership),
        }
  // Os olhos são de mentira: sem tirar as dele, a outra ficha do próprio jogador viraria vulto de colega.
  const asDele = new Set(doJogador.playerId === undefined ? [] : (ownership?.[doJogador.playerId] ?? []))
  const deColegas = new Set([...allPlayerTokens(ownership ?? {})].filter((id) => !asDele.has(id)))
  const lembrado: Pick<PlayerOnlyView, 'remembered' | 'seenRooms'> = lembranca === undefined ? {} : { ...(lembranca.planta === undefined ? {} : { remembered: lembranca.planta }), seenRooms: lembranca.comodos }
  const view = recorteDoGrupo(comOlhos, viewers, lembranca?.explorado, lembranca?.portas, NINGUEM_VIGIADO, { ...doJogador, ...marcas, ...lembrado }, false, olhar, deColegas)
  aoRecortar?.(view)
  return { map: { ...view.map, tokens: view.map.tokens.filter((t) => !deVerdade.has(t.id)) }, vision: view.vision, concealed: view.concealed }
}

/** O host vê o mapa inteiro, inclusive itens ocultos. */
export function filterMapForHost(map: MapData): MapData {
  return map
}

/** O que a cena de LÁ impõe à espiada (`espiadaPeloPino`). */
export interface EspiadaLimites {
  /** Raio de visão, em px, de quem espia se estivesse na cena de lá. */
  visao: number
  /** Ids das fichas com dono (jogador): ficam fora do recorte. */
  comDono: ReadonlySet<string>
}

/**
 * ESPIAR PELA PASSAGEM — o recorte do outro lado, visto de cima do pino `par`
 * até `casas` casas (cortado na faixa de `lib/espiar.ts`).
 *
 * UMA regra de névoa só: o recorte sai de `filterMapForPlayer` com um olho de
 * mentira no pino par, dono único de tudo — a ficha do jogador que estiver lá
 * não dá visão a mais, e tudo o que o recorte comum esconde (parede, zona
 * oculta, sala secreta, teto fechado, ficha oculta ou secreta, camada
 * escondida) fica escondido aqui também. Sem memória: nada de explorado nem
 * porta lembrada entra, e nada sai daqui para a memória de ninguém.
 *
 * Depois, o que vai pela rede é só geometria RELATIVA ao par e pontos
 * coloridos: nem nome ou id de cena, mapa, ficha, pino ou zona. Tudo cortado no
 * círculo do raio — a planta do mapa comum vai inteira, a daqui não.
 *
 * O raio é o MENOR entre o "Dá vista" do pino e `limites.visao` — o raio que
 * quem espia teria estando LÁ ("Visão nesta cena", fator de visão, noite na
 * cena externa). Espiar nunca vê mais longe do que chegar veria. Visão que não
 * é número positivo vira raio 0: nada.
 *
 * Ficha com dono (`limites.comDono`) não sai: jogador em outra cena não tem a
 * posição nem a cor (que diz de quem é) entregues a quem espia.
 */
export function espiadaPeloPino(map: MapData, par: Pin, casas: number, limites: EspiadaLimites): Espiada {
  const grid = map.grid
  const visao = Number.isNaN(limites.visao) ? 0 : Math.max(0, limites.visao)
  const raio = Math.min(clampDaVista(casas) * grid, visao)
  // PISOS: o olho fica no piso do par. O recorte só leva o piso do olho, então
  // o alçapão do 1º piso mostra o 1º piso — nada do térreo nem do de cima.
  const olho = comPiso<Token>({ id: OLHO_ID, characterId: null, name: '', x: par.x, y: par.y, size: 1, image: null }, pisoDe(par))
  const view = filterMapForPlayer({ ...map, tokens: [...map.tokens, olho] }, OLHO_DONO, { [OLHO_DONO]: [OLHO_ID] }, raio)
  const rel = (p: RegionPoint): RegionPoint => ({ x: p.x - par.x, y: p.y - par.y })
  const inCircle = (p: RegionPoint) => Math.hypot(p.x, p.y) <= raio + ESPIADA_BORDA_PX
  // Todo anel sai CORTADO no círculo — o que vai pela rede, e não só o desenho.
  const cutRings = (rings: readonly RegionPoint[][]): RegionPoint[][] =>
    rings.flatMap((ring) => {
      const cut = clipRingToCircle(ring.map(rel), raio)
      return cut === null ? [] : [cut]
    })

  // Sem suposição de ordem: o anel do olho (que só existe se a camada de
  // fichas de lá estiver à vista) já cabe no raio, e as células que o pincel
  // do mestre revelou, no MAPA INTEIRO, passam pelo mesmo corte.
  const vision = cutRings(view.vision)
  const seen = (p: RegionPoint) => vision.some((ring) => inOrOnRing(p, ring, ESPIADA_BORDA_PX))
  const step = grid / ESPIADA_PASSOS_POR_CASA

  const walls: Espiada['walls'] = []
  const doors: Espiada['doors'] = []
  for (const w of view.map.walls) {
    const a = rel({ x: w.x1, y: w.y1 })
    const b = rel({ x: w.x2, y: w.y2 })
    const clipped = clipSegmentToCircle({ x1: a.x, y1: a.y, x2: b.x, y2: b.y }, raio)
    if (clipped === null) continue
    const runs = wallRunsSeen(clipped, seen, step)
    if (w.door === null) {
      walls.push(...runs)
      continue
    }
    // Porta é peça curta: sai inteira (o trecho no raio) se o olho alcança algum pedaço dela.
    if (runs.length > 0) doors.push({ ...clipped, open: w.door.open })
  }

  const tokens = view.map.tokens
    .filter((t) => t.id !== OLHO_ID && !limites.comDono.has(t.id))
    .map((t) => ({ t, p: rel({ x: t.x, y: t.y }) }))
    // O pincel também deixa ver ficha longe daqui: só o que está no círculo.
    .filter(({ p }) => inCircle(p))
    .map(({ t, p }) => ({ x: p.x, y: p.y, size: t.size, color: selectedTokenColor(t) ?? `#${TOKEN_COLOR_DEFAULT.toString(16).padStart(6, '0')}` }))

  return {
    raio,
    grid,
    vision,
    walls,
    doors,
    tokens,
    concealed: cutRings(view.concealed),
    // NUNCA `view.roofs`: aquele traz todo teto fechado do mapa, sem olhar a
    // névoa — no recorte comum ele não vai pela rede, só alimenta o
    // `forgetInside`. A silhueta que o jogador pode ver é a da Sala que saiu em
    // `view.map.regions` (contorno conhecido, `room.roof` só com teto fechado
    // para este olho) — a mesma regra que pinta o teto em `player/PlayerView.tsx`.
    roofs: cutRings(view.map.regions.filter((r) => roomHasRoof(r.room) && r.points.length >= 3).map((r) => r.points)),
  }
}
