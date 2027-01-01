import type { MapData, RegionPoint } from '../../types/map'
import { carimbosDoRecorte, ceuDoRecorte, ocultasNoRecorte } from './pacoteDoRecorte'
import { cenaTemFogo, temParticulas } from '../particulasDaCena'
import { penhascosParaJogador } from '../penhasco'
import { barrancoParaJogador } from '../barranco'
import { pisoDoGrupo } from './olhos'
import { abismosParaJogador } from '../abismo'
import { areiaDoFundoNaLista } from '../agua/areiaDoFundo'
import { aguasParaJogador } from '../agua/recorte'
import type { FormaNoLugar } from './formaNoLugar'
import { aguasEmVoltaDela, type AguasVelhas, beiraPorVer } from './aguaLembrada'
import { pocasParaJogador } from './pocasParaJogador'
import { gasParaJogador } from './gasParaJogador'
import { avisoNaTela } from '../../regras/avisoDeUso'
import { tokenRadiusOf } from '../doorReach'
import { plataformasParaJogador } from './plataformasParaJogador'
import { bordasVistasDoJogador } from './bordasParaJogador'
import { chaoAteOndeConhece } from './chaoAteOndeConhece'
import type { CaixaDoConhecido } from './ondeConhece'
import { chaveDosObjetos } from './cortesDaZona'
import { estacoesParaJogador } from './estacoesParaJogador'
import { nomesParaJogador, pecaNaTelaDela } from './nomesParaJogador'
import { trilhosAteABorda, trilhosParaJogador, trilhosSemASala } from './trilhosParaJogador'
import { tetosAbertosDoRecorte } from './tetosAbertos'
import { lerCoberturas } from '../../regras/coberturas'
import { recalledList } from './memoriaDaPlanta'
import { contourSamples, drawingSamplePoints, interiorSamples } from './amostras'
import { drawingOutline } from './pincelNoChao'
import { withoutSecretMark } from './salaSecreta'
import { gradeSoNaJanela, regionForPlayer, wallWithPlayerDoor, drawingForPlayer, wallForPlayer, stairForPlayer } from './pecasParaJogador'
import { clampRoomText, hasEnterText } from '../roomText'
import { isArrivalOnly, travelExitsOf } from '../pinTravel'
import { canReadPin, pinForPlayer, pinReachesPlayer } from './pinosParaJogador'
import { comFiosVistos, pinoNovoParaJogador, pinosPorAchar } from './pinoNovoParaJogador'
import { chegaAsFichas } from '../../regras/pinos/quemVe'
import { comPortaDoVeiculo } from '../../regras/veiculo/passagem'
import { cenarioParaJogador, pinoParaLeitura } from '../cenarioDoPino'
import { falasParaJogador } from '../falasDoPino'
import { marcaParaJogador } from '../marcas'
import type { faseDosObjetosEPinos } from './faseDosObjetosEPinos'
import type { faseDaMemoria } from './faseDaMemoria'
import type { faseDasCamadasEDosOlhos } from './faseDasCamadasEDosOlhos'
import type { faseDosComodos } from './faseDosComodos'
import type { faseDasSalasSecretas } from './faseDasSalasSecretas'
import type { GroupViewer, PlayerOnlyView } from './tiposDaVista'
import { pinoComoElaLe } from '../../regras/reveladoNoPino'
import { efeitosParaJogador, predioParaJogador } from './predioParaJogador'
import type { faseDasZonasOcultas } from './faseDasZonasOcultas'
import type { faseDasFichasELuzes } from './faseDasFichasELuzes'
import type { faseDasParedesTetosEVisao } from './faseDasParedesTetosEVisao'

/**
 * PACOTE: o mapa filtrado que vai para o jogador, montado com tudo o que as fases anteriores decidiram.
 *
 * Fase de `recorteDoGrupo` (`lib/fogFilter.ts`): roda no mesmo ponto e na
 * mesma ordem de antes, recebe o que as fases anteriores calcularam e devolve
 * o que as próximas usam. Saiu do fogFilter sem mudar comportamento (Fase 3).
 */
export function faseDoPacote(ctx: {
  camadas: ReturnType<typeof faseDasCamadasEDosOlhos>['camadas']
  carimboConhecido: ReturnType<typeof faseDosComodos>['carimboConhecido']
  ceuDoMundi: boolean
  chaveDoEscondidoDaAgua: ReturnType<typeof faseDosComodos>['chaveDoEscondidoDaAgua']
  /** Onde ela ainda lembra outro mar. `undefined` = em lugar nenhum. */
  aguasVelhas: AguasVelhas | undefined
  /** Como ela os viu (`telhadoLembrado.ts`). */
  closedRoofIds: ReadonlySet<string>
  conhecidoForaDoEscondido: ReturnType<typeof faseDosComodos>['conhecidoForaDoEscondido']
  conhecidoSemASalaSecreta: ReturnType<typeof faseDosComodos>['conhecidoSemASalaSecreta']
  currentRegions: ReturnType<typeof faseDaMemoria>['currentRegions']
  deliveredTokenIds: ReturnType<typeof faseDasFichasELuzes>['deliveredTokenIds']
  doorWallForPlayer: ReturnType<typeof faseDaMemoria>['doorWallForPlayer']
  drawingInHiddenPlace: ReturnType<typeof faseDaMemoria>['drawingInHiddenPlace']
  drawingKnownFromInside: ReturnType<typeof faseDaMemoria>['drawingKnownFromInside']
  drawings: ReturnType<typeof faseDaMemoria>['drawings']
  enteredRooms: PlayerOnlyView['enteredRooms']
  escondidoSemASalaSecreta: ReturnType<typeof faseDosComodos>['escondidoSemASalaSecreta']
  comAsParedesLembradas: ReturnType<typeof faseDaMemoria>['comAsParedesLembradas']
  glimpsedInteriorWall: ReturnType<typeof faseDasParedesTetosEVisao>['glimpsedInteriorWall']
  inConcealZone: ReturnType<typeof faseDasZonasOcultas>['inConcealZone']
  inHiddenPlace: ReturnType<typeof faseDosComodos>['inHiddenPlace']
  inSecretRoom: ReturnType<typeof faseDasSalasSecretas>['inSecretRoom']
  /** Dentro da sala secreta ou de qualquer casa fechada, também a que ela ainda não conhece (`tetosQueElaConhece.ts`). */
  escondidoDeVerdade: (p: RegionPoint) => boolean
  caixaDoConhecido: CaixaDoConhecido
  interiorRoofOf: ReturnType<typeof faseDasParedesTetosEVisao>['interiorRoofOf']
  isPointExploredOpen: ReturnType<typeof faseDosComodos>['isPointExploredOpen']
  isPointKnown: ReturnType<typeof faseDosComodos>['isPointKnown']
  isShapeKnown: ReturnType<typeof faseDosComodos>['isShapeKnown']
  isStrictlyInsideReadableRoom: ReturnType<typeof faseDosComodos>['isStrictlyInsideReadableRoom']
  isVisible: ReturnType<typeof faseDosComodos>['isVisible']
  jogadorVeItem: ReturnType<typeof faseDasCamadasEDosOlhos>['jogadorVeItem']
  knownComodoIds: ReturnType<typeof faseDosComodos>['knownComodoIds']
  knownWalls: ReturnType<typeof faseDasParedesTetosEVisao>['knownWalls']
  leituras: PlayerOnlyView['leituras']
  preludio: PlayerOnlyView['preludio']
  lines: ReturnType<typeof faseDaMemoria>['lines']
  loans: PlayerOnlyView['loans']
  map: MapData
  /** A cena como o mestre a tem, sem corte nenhum. */
  mapaDoMestre: MapData
  naSecreta: FormaNoLugar
  /** A zona oculta com um pedaço que o pincel de revelar pintou (`zonaComoChao.ts`). */
  zonaPintada: boolean
  mapaInteiro: MapData
  mapSemConfronto: ReturnType<typeof faseDosObjetosEPinos>['mapSemConfronto']
  mapTokenIds: ReturnType<typeof faseDasFichasELuzes>['mapTokenIds']
  markers: ReturnType<typeof faseDaMemoria>['markers']
  memoryMode: ReturnType<typeof faseDaMemoria>['memoryMode']
  naCamadaDoJogador: ReturnType<typeof faseDasCamadasEDosOlhos>['naCamadaDoJogador']
  occupiedRooms: ReturnType<typeof faseDaMemoria>['occupiedRooms']
  moveisLembrados: ReturnType<typeof faseDosObjetosEPinos>['moveisLembrados']
  oneWayExits: PlayerOnlyView['oneWayExits']
  outroPisoTokenIds: ReturnType<typeof faseDasFichasELuzes>['outroPisoTokenIds']
  olhosNoChao: ReturnType<typeof faseDasCamadasEDosOlhos>['olhosNoChao']
  ownTokens: ReturnType<typeof faseDasCamadasEDosOlhos>['ownTokens']
  papeisDoRecorte: ReturnType<typeof faseDosObjetosEPinos>['papeisDoRecorte']
  peekedWallForPlayer: ReturnType<typeof faseDaMemoria>['peekedWallForPlayer']
  pelosObjetos: ReturnType<typeof faseDosObjetosEPinos>['pelosObjetos']
  pinAudiences: PlayerOnlyView['pinAudiences']
  pinosDaMesa: ReturnType<typeof faseDosObjetosEPinos>['pinosDaMesa']
  pinReaders: ReturnType<typeof faseDasParedesTetosEVisao>['pinReaders']
  pins: ReturnType<typeof faseDosObjetosEPinos>['pins']
  playerFloor: ReturnType<typeof faseDaMemoria>['playerFloor']
  playerId: PlayerOnlyView['playerId']
  /** As fichas DELA, para os pinos novos. Vazia = a TV da mesa. */
  fichasDosPinos: readonly string[]
  playerRegions: ReturnType<typeof faseDasSalasSecretas>['playerRegions']
  playerStairIds: ReturnType<typeof faseDasFichasELuzes>['playerStairIds']
  playerStairs: ReturnType<typeof faseDasFichasELuzes>['playerStairs']
  propsDoRecorte: ReturnType<typeof faseDosObjetosEPinos>['propsDoRecorte']
  recalledPinIds: ReturnType<typeof faseDosObjetosEPinos>['recalledPinIds']
  recalledWall: ReturnType<typeof faseDaMemoria>['recalledWall']
  regionHiddenByMaster: ReturnType<typeof faseDasFichasELuzes>['regionHiddenByMaster']
  regions: ReturnType<typeof faseDaMemoria>['regions']
  ringEntersRegion: ReturnType<typeof faseDaMemoria>['ringEntersRegion']
  roofBoxes: ReturnType<typeof faseDasParedesTetosEVisao>['roofBoxes']
  secretRoomIds: ReturnType<typeof faseDasSalasSecretas>['secretRoomIds']
  seenMarks: PlayerOnlyView['seenMarks']
  sentLights: ReturnType<typeof faseDasFichasELuzes>['sentLights']
  terrenoVisivel: ReturnType<typeof faseDasCamadasEDosOlhos>['terrenoVisivel']
  tokens: ReturnType<typeof faseDasFichasELuzes>['tokens']
  unseenComodoIds: ReturnType<typeof faseDosComodos>['unseenComodoIds']
  viewers: readonly GroupViewer[]
}) {
  const { fichasDosPinos, aguasVelhas, naSecreta, zonaPintada, camadas, carimboConhecido, ceuDoMundi, chaveDoEscondidoDaAgua, closedRoofIds, conhecidoForaDoEscondido, conhecidoSemASalaSecreta, currentRegions, deliveredTokenIds, doorWallForPlayer, drawingInHiddenPlace, drawingKnownFromInside, drawings, enteredRooms, escondidoDeVerdade, caixaDoConhecido, escondidoSemASalaSecreta, comAsParedesLembradas, glimpsedInteriorWall, inConcealZone, inHiddenPlace, inSecretRoom, interiorRoofOf, isPointExploredOpen, isPointKnown, isShapeKnown, isStrictlyInsideReadableRoom, isVisible, jogadorVeItem, knownComodoIds, knownWalls, leituras, lines, loans, map, mapaDoMestre, mapaInteiro, mapSemConfronto, mapTokenIds, markers, memoryMode, moveisLembrados, naCamadaDoJogador, occupiedRooms, oneWayExits, olhosNoChao, outroPisoTokenIds, ownTokens, papeisDoRecorte, peekedWallForPlayer, pelosObjetos, pinAudiences, pinosDaMesa, pinReaders, pins, playerFloor, playerId, playerRegions, playerStairIds, playerStairs, preludio, propsDoRecorte, recalledPinIds, recalledWall, regionHiddenByMaster, regions, ringEntersRegion, roofBoxes, secretRoomIds, seenMarks, sentLights, terrenoVisivel, tokens, unseenComodoIds, viewers } = ctx

  /** Os "?" que passaram por toda regra do pino e saem vazios por não ter entrada para ele (ver `PlayerMapView.perguntasCaladas`). */
  const perguntasCaladas: string[] = []
  /** O pino do mestre como está agora: o lembrado sai com a cara de antes, mas quem diz se ele chega é este. */
  const pinosDeAgora = new Map(pinosDaMesa.map((p) => [p.id, p]))
  /**
   * O que mora em lugar escondido não sai; o que só passa por ele vai inteiro. O abismo, o barranco e a água já chegam aqui como
   * saem (`formaNoLugar.ts`), menos com o pincel de revelar, em que a zona ainda os julga pela maioria.
   */
  const moraNaPintada = zonaPintada ? inConcealZone : (): boolean => false
  const moraEscondido = (p: RegionPoint): boolean => escondidoDeVerdade(p) || inConcealZone(p)
  /** O ponto que ele conhece, dentro do mapa e fora de lugar escondido: o da poça, do gás e da plataforma, que o corte da borda deixa inteiros. */
  const conheceNoMapa = (p: RegionPoint): boolean => !inHiddenPlace(p) && !escondidoSemASalaSecreta(p) && isPointKnown(p)
  /** O telhado, fechado ou aberto para ele, é conhecido PELO CONTORNO, nunca pelo interior. Ver `contourSamples`. */
  const conheceOContorno = (points: readonly RegionPoint[]): boolean => {
    const contour = contourSamples([...points])
    return memoryMode || isShapeKnown(contour, { points: contour.length > 0 ? [...contour, contour[0]] : contour, closed: false })
  }
  // TETO ABERTO (22/12/2026, item 20): a marca é DESTE recorte. A que vier no mapa do mestre é jogada fora (nas regiões).
  const tetosAbertos = tetosAbertosDoRecorte({ ligado: lerCoberturas(map.coberturas)?.telhado?.ligado === true, caixas: roofBoxes.filter((c) => c.predio === undefined), fechados: closedRoofIds, conheceOContorno })
  /** Os desenhos que ele recebe, sem o que acaba na sala secreta fechada. Vêm antes: o mato da beira de um Caminho só vai com ele (`bordasVistas`). */
  const desenhosDele = naCamadaDoJogador('desenho', recalledList(map.drawings, drawings, memoryMode)).flatMap((inteiro) => {
    const d = naSecreta.desenho(inteiro)
    if (d === null || d.secret) return []
    const samples = drawingSamplePoints(d)
    if (drawingInHiddenPlace(samples)) return []
    return memoryMode || isShapeKnown(samples, drawingOutline(d)) || drawingKnownFromInside(d, true) ? [d] : []
  })
  const idsDosDesenhosDele = new Set(desenhosDele.map((d) => d.id))
  // Cômodo lembrado sai pela regra dele, na versão de agora (`recalledList`).
  const salasDele = naCamadaDoJogador('regiao', recalledList(map.regions, regions, memoryMode, (r) => knownComodoIds.has(r.id))).filter((r) => {
    if (regionHiddenByMaster(r)) return false
    // Teto fechado: o "conhecido" é medido NO CONTORNO, nunca no interior
    // — que está bloqueado justamente por causa do teto. Ver `contourSamples`.
    // O contorno afastado é o que se mede também contra o pincel: o
    // interior do teto fechado continua escondido mesmo pintado (`inBrushReveal`).
    if (closedRoofIds.has(r.id)) return conheceOContorno(r.points)
    // Cômodo: o não visto nem aparece; o lembrado sai inteiro, visto ou não agora.
    if (unseenComodoIds.has(r.id)) return false
    if (knownComodoIds.has(r.id)) return true
    return memoryMode || isShapeKnown(interiorSamples(r.points, r.points), { points: r.points, closed: true }) || ringEntersRegion(r)
  }).flatMap((r) => naSecreta.sala(r) ?? [])
  const idsDasSalasDele = new Set(salasDele.map((r) => r.id))
  // PRÉDIO POR FORA e a ÉPOCA DA CENA: só com um prédio que ela recebe (fechado, ou aberto para quem está dentro).
  const temPredioDela = salasDele.some((r) => r.room?.predio !== undefined && (closedRoofIds.has(r.id) || tetosAbertos.has(r.id)))
  // Mapa v2 com Chão escondido dos jogadores: céu nenhum.
  const temCeu = map.versaoDasCamadas !== 2 || camadas.jogadorVe('chao')
  const filtered: MapData = {
    ...mapSemConfronto,
    hiddenLayers: ocultasNoRecorte(map),
    // O cadeado é do mestre (a tela do jogador não edita), e no mapa v2 a lista leva id de camada livre.
    lockedLayers: [],
    // O nome do mapa é o nome da CENA (a aventura cria a cena com
    // `createEmptyMap(id, nomeDaCena, …)`): o jogador descobre onde está pelo
    // que vê, nunca pelo nome que o mestre deu. Nada na tela dele lê este campo.
    name: '',
    // Metadado do mestre: vínculo de cenário, dono e áreas reveladas não são do jogador.
    scenarioLink: null,
    ownerId: null,
    // "Visão nesta cena" é regra do mestre: o jogador recebe o círculo já
    // cortado (`vision`), nunca o número que o desenhou.
    visionCells: undefined,
    // TERRENO ALTO: a lista diria quais pisos a cena tem; a altura do piso dele vai à parte (`snapshot.alto`).
    alturaDosPisos: undefined,
    // "Tamanho da ficha ao entrar" também é regra do mestre: o jogador recebe a ficha já no tamanho.
    tamanhoDaFichaAoEntrar: undefined,
    // "Cena escura" também: o escuro já vem aplicado na visão e no que sai.
    dark: undefined,
    // DESAFIOS: a lista é do mestre (prêmio, porta, o pino de antes). O selo que o
    // jogador vê sai pela lista dos pinos, com a regra deles (`pinosDosDesafios`).
    desafios: undefined,
    // DOCUMENTOS: a lista é do mestre (o `docId`, o objeto, quem pegou). O papel que o jogador vê sai em
    // `papeisNoChao`, que este recorte sempre escreve por cima (nada que venha no mapa atravessa); vazio, a chave sai logo abaixo.
    documentos: undefined,
    papeisNoChao: papeisDoRecorte,
    // ARMADILHAS > Jumpscare: regra do mestre; o jogador só sabe no desfecho de uma armadilha.
    semJumpscare: undefined,
    // GRADE LEMBRA A ESCOLHA: os interruptores do editor do mestre; o jogador não desenha nada.
    encaixeNaGrade: undefined,
    // GRUPOS SALVOS (Ctrl+G): gesto do mestre; a lista entregaria o id de coisa que o jogador não vê.
    grupos: undefined,
    // MOLDURA (decisão do usuário, 18/11/2026): o título é nome de cena do mestre e a tela do jogador nem desenha
    // moldura. Antes ia inteira pelo `...map` e o nome secreto vazava pelo DevTools.
    frame: null,
    fog: { mode: map.fog.mode, revealed: [] },
    background: map.background.type === 'image' ? { type: 'image', src: '' } : map.background,
    // NUVENS: o céu delas é o retângulo do mapa (`ceuDasNuvensDoRecorte`), o mesmo
    // para todos os jogadores e do começo ao fim da sessão. Sempre presente
    // (`undefined` com elas desligadas), para nunca vir pelo `...map`.
    // No mapa-múndi (`ceuDoMundi`) a chave das nuvens é a do Continente, que `plain` perdeu.
    ceuDasNuvens: temCeu ? ceuDoRecorte(ceuDoMundi ? { ...mapaInteiro, worldMap: true } : mapaInteiro) : undefined,
    // PARTÍCULAS: o jogador só recebe os fogos que enxerga, então é o host quem
    // diz que a cena (o piso do grupo) não tem fogo NENHUM e a fumaça nasce
    // espalhada (`lib/particulasDaCena.ts`). Sempre presente, para nunca vir pelo `...map`.
    particulasSemFogo: temParticulas(map) && !cenaTemFogo(map.props) ? true : undefined,
    // TERRENO escondido dos jogadores: relevo, nuvens e penhasco não saem. Desligados
    // EXPLÍCITOS: `undefined` cai no padrão do tipo, e no Continente o padrão é ligado.
    ...(terrenoVisivel ? {} : { relevo: false, nuvens: false }),
    // Sem céu, sem nuvens, explícito: `undefined` cairia no padrão do tipo de mapa.
    ...(temCeu ? {} : { nuvens: false }),
    // PENHASCO: só o pedaço dos riscos junto do que ele conhece; os riscos na
    // névoa diriam onde há costa (`penhascosParaJogador`). Ponto em lugar
    // escondido corta o risco, como corta uma linha. A tela dele
    // ainda corta a parede pelo conhecido e a guarda sob a máscara da névoa.
    // O que atravessa a sala secreta fechada passa inteiro; o que mora nela não sai (FX-BARRANCO-062).
    ...(map.penhascos === undefined
      ? {}
      : {
          penhascos: terrenoVisivel ? penhascosParaJogador(map.penhascos, conhecidoSemASalaSecreta, escondidoSemASalaSecreta) : undefined,
        }),
    // BARRANCO: o mesmo molde do penhasco (`barrancoParaJogador`): só o que
    // encosta no que ele conhece, do piso do grupo; o resto diria na névoa onde
    // há parte alta. Terreno escondido dos jogadores: nada. O que atravessa a sala
    // secreta fechada passa inteiro (cortado na parede, desenhava a sala); o risco,
    // o platô e a rampa que moram nela não saem (FX-BARRANCO-062).
    // MATERIAL PELO CHÃO: já vem escrito em cada risco e quadrado (`barrancoComMaterial`, em `fogFilter.ts`), do jeito que
    // ele o viu: o jogador só recebe as texturas do que conhece.
    ...(map.barranco === undefined
      ? {}
      : {
          barranco: terrenoVisivel
            ? barrancoParaJogador(
                map.barranco,
                pisoDoGrupo(mapaInteiro, viewers, loans),
                map.grid,
                conhecidoSemASalaSecreta,
                escondidoSemASalaSecreta,
                moraNaPintada,
              )
            : undefined,
        }),
    // ABISMO (`abismosParaJogador`): o que encosta no que ele conhece, do piso do grupo, inteiro
    // (a tela dele o pinta sob a máscara do conhecido). Terreno escondido dos jogadores: nenhum.
    // Sempre presente, para nunca vir pelo `...map`.
    abismos: terrenoVisivel
      ? abismosParaJogador(naSecreta.abismos(map), pisoDoGrupo(mapaInteiro, viewers, loans), map.grid, conhecidoSemASalaSecreta, escondidoSemASalaSecreta, moraNaPintada)
      : undefined,
    // ABISMO POR PINCEL: os quadrados cavados nunca saem (contariam o buraco que ele não conhece);
    // os buracos pintados já vão prontos em `abismos`, pela mesma regra dos contornados.
    abismoPintado: undefined,
    // ÁGUA (`lib/agua/recorte.ts`): só o pedaço que ele conhece, sem a forma de verdade (os
    // `pontos` vão vazios), fora de lugar escondido; a secreta nunca. Mora em
    // Chão: com a camada escondida dos jogadores, nenhuma sai. Sempre presente, para nunca vir pelo `...map`.
    // A que atravessa a sala secreta fechada passa inteira; a que mora nela não sai (`conhecidoSemASalaSecreta`).
    // O `conhece` vai sem o escondido: o recorte já pergunta o escondido antes, e lembra a resposta pela chave.
    aguas: camadas.jogadorVe('chao')
      ? // As comportas do mapa INTEIRO secam o rio (14/12; a da zona oculta e a de fora da borda também): vai o rio seco, nunca a comporta.
        aguasParaJogador(map.aguas, map.grid, conhecidoForaDoEscondido, escondidoSemASalaSecreta, undefined, chaveDoEscondidoDaAgua(), mapaDoMestre.props, undefined, aguasVelhas)
      : undefined,
    // AREIA NO MAR DO FUNDO (`lib/agua/areiaDoFundo.ts`): a mesma regra da água, só no térreo. Sempre presente.
    areiaDoFundo:
      camadas.jogadorVe('chao') && pisoDoGrupo(mapaInteiro, viewers, loans) === 0
        ? aguasParaJogador(areiaDoFundoNaLista(mapaInteiro), map.grid, conhecidoForaDoEscondido, escondidoSemASalaSecreta, inSecretRoom, chaveDoEscondidoDaAgua())?.[0]
        : undefined,
    // TEXTURAS: as do mestre NUNCA saem daqui (o recorte delas depende das
    // regiões e dos desenhos que saíram, e entra logo abaixo, em `recorte`).
    texturas: undefined,
    texturasImportadas: undefined,
    // CARIMBOS: só os de base no que ele conhece, fora de lugar escondido — a mata na névoa diria o que há lá (`carimbosParaJogador`).
    // O que tapa a visão também pela borda da pegada que ele vê (`carimboConhecido`).
    // Dos importados, só os que algum objeto dele usa, sem o nome do mestre.
    // Carimbo mora em Terreno, ou na camada que o mestre escolheu para ele.
    ...carimbosDoRecorte(
      map.carimbos === undefined ? undefined : naCamadaDoJogador('carimbo', map.carimbos),
      map.carimbosImportados,
      (c) => !inHiddenPlace(c) && carimboConhecido(c),
    ),
    // POÇAS (14/12/2026, `pocasParaJogador`): a que ele conhece, fora de lugar escondido, inteira e só o desenho; segue o olho do Chão.
    pocas: camadas.jogadorVe('chao') ? pocasParaJogador(map.pocas, conheceNoMapa) : undefined,
    // GÁS PINTADO (15/12/2026, `gasParaJogador`): só a casa do andar do grupo que ele conhece, fora de lugar escondido
    // e, na sala secreta fechada, como chão aberto; sem resposta pronta nem o gás oculto. Sempre presente, para nunca vir pelo
    // `...map`. O `map` já traz o gás que vale para ela (`gasQueVale`), sem o que o ralo suga e com o que ela lembra.
    gas: camadas.jogadorVe('chao') ? gasParaJogador(map.gas, pisoDoGrupo(mapaInteiro, viewers, loans), (p) => conheceNoMapa(p) || (inSecretRoom(p) && conhecidoSemASalaSecreta(p))) : undefined,
    // PLATAFORMAS (mecânica 3b, `plataformasParaJogador`): a do piso do grupo, ou o vão dela, com o meio conhecido e
    // fora de lugar escondido e de zona oculta; as paradas só a quem está encostado e pode usá-la, e nunca o id do mestre. A lista do mestre fica (`CHAVES_DO_RECORTE`).
    plataformasVistas: camadas.jogadorVe('chao')
      ? plataformasParaJogador(map.plataformas, pisoDoGrupo(mapaInteiro, viewers, loans), (p) => !moraEscondido(p) && conheceNoMapa(p), Date.now(), { fichas: olhosNoChao, grid: map.grid })
      : undefined,
    // BORDAS VIVAS (22/12/2026, itens 8 e 9): entram depois, em `fogFilter.ts` (`bordasParaJogador`), que já sabe que
    // texturas são dele. Aqui, sempre ausente, para nunca virem pelo `...map`: a semente, a beira e o pé da parede são do mestre.
    bordas: undefined,
    semMato: undefined,
    bordasVistas: terrenoVisivel
      ? bordasVistasDoJogador(aguasVelhas === undefined ? map : { ...map, aguas: aguasEmVoltaDela(map.aguas, aguasVelhas) }, {
          secretRoomIds,
          playerRegions,
          moraEmSalaSecreta: (pontos) => pontos.every(inSecretRoom),
          // A sala secreta fechada e a zona oculta são chão para ela, como na trilha e na água que passam por elas: a conta
          // já saiu sem o segredo, e o vão sem mato teria o formato dele.
          conhece: conhecidoSemASalaSecreta,
          vaiODesenho: (id) => idsDosDesenhosDele.has(id),
          vaiASala: (id) => idsDasSalasDele.has(id),
          aguaPorVer: beiraPorVer(map.aguas, aguasVelhas, map.grid),
        })
      : undefined,
    // TRILHOS (28/12/2026, `trilhosParaJogador`): as linhas são do mestre (o nome, onde começam, onde acabam). Vão só os blocos do que
    // ele conhece, já sem o que mora em segredo. Sempre presentes, para nunca virem pelo `...map`.
    trilhos: undefined,
    // Os trens também: os vagões que ela vê vão pelo `trem.vista`.
    trens: undefined,
    trilhosVistos:
      terrenoVisivel && map.trilhos !== undefined
        ? trilhosParaJogador(
            trilhosSemASala(trilhosAteABorda(map.trilhos, map), inSecretRoom, chaveDosObjetos(map.regions.filter((r) => secretRoomIds.has(r.id))), map.grid),
            map.grid,
            conhecidoSemASalaSecreta,
            escondidoSemASalaSecreta,
          )
        : undefined,
    // As estações: o piso e as placas que ela conhece, medidos na linha inteira (`estacoesParaJogador`).
    estacoes: undefined,
    estacoesVistas: terrenoVisivel
      ? estacoesParaJogador(mapaDoMestre, { piso: pisoDoGrupo(mapaInteiro, viewers, loans), conhece: conhecidoSemASalaSecreta, mora: moraEscondido, escondido: escondidoSemASalaSecreta })
      : undefined,
    // OS NOMES DA CIDADE: sem a cidade na tela dela (a camada escondida), nenhum.
    nomesVistos: map.cidade === undefined ? undefined : nomesParaJogador(mapaDoMestre.cidade, { conhece: conhecidoSemASalaSecreta, mora: moraEscondido, escondido: escondidoSemASalaSecreta, naTela: pecaNaTelaDela(mapaDoMestre, camadas.jogadorVe('chao')) }),
    // PRÉDIO POR FORA (Cidade viva, A5): os efeitos da cena só com um prédio que ela recebe.
    predios: efeitosParaJogador(map.predios, temPredioDela),
    // A ÉPOCA DA CENA: escrita sempre, para nunca vir pelo `...map`; dita sem prédio, ela contaria do que a cena é.
    epoca: temPredioDela ? map.epoca : undefined,
    // ÁREAS PRESAS (item 32): entram depois, em `fogFilter.ts`, que tem o pacote pronto. Aqui, sempre ausente.
    areasVistas: undefined,
    tokens,
    // Marcador (camada Portas) e linha (camada Paredes) seguem o olho da camada, como o resto.
    markers: naCamadaDoJogador('marcador', recalledList(map.markers, markers, memoryMode)).filter(
      (m) => !inHiddenPlace({ x: m.cx, y: m.cy }) && (memoryMode || isPointKnown({ x: m.cx, y: m.cy })),
    ),
    lines: naCamadaDoJogador('linha', recalledList(map.lines, lines, memoryMode)).flatMap((inteira) => {
      const l = naSecreta.linha(inteira)
      return l !== null && !l.points.some(escondidoSemASalaSecreta) && (memoryMode || isShapeKnown(l.points, { points: l.points, closed: l.closed })) ? [l] : []
    }),
    // Luz: ver `playerLights`/`sentLights` (teto fechado, tocha presa na ficha,
    // outro piso, fumaça, luz apagada pelo estado, vista de longe).
    lights: sentLights,
    stairs: playerStairs.map(stairForPlayer),
    // Ver `propsDoRecorte`: o alcance pelo objeto dos pinos lê esta mesma lista.
    props: propsDoRecorte,
    // Escrito sempre: o que viesse no mapa do mestre não é lembrança dela.
    moveisLembrados,
    drawings: desenhosDele.map(drawingForPlayer),
    regions: salasDele
      .map(withoutSecretMark)
      .map(regionForPlayer)
      .map((r) => {
        // O CUSTO DE ANDAR (22/12/2026, item 30) fala do chão, que o telhado fechado tapa: com ele, a silhueta diria o que há lá dentro.
        if (r.custoDeAndar === undefined || !closedRoofIds.has(r.id)) return r
        const { custoDeAndar: _doChaoTapado, ...soASilhueta } = r
        return soASilhueta
      })
      .map((r) => {
        if (r.room === undefined) return r
        const roofClosed = closedRoofIds.has(r.id)
        const aberto = !roofClosed && tetosAbertos.has(r.id)
        // Teto fechado esconde o nome junto: o rótulo é desenhado DENTRO do
        // polígono e é anotação do mestre sobre o que tem lá dentro.
        // Nome que o mestre escondeu DEPOIS que o jogador viu também some da memória.
        const nomeEscondido = r.room.nameHiddenFromPlayers === true || currentRegions.get(r.id)?.room?.nameHiddenFromPlayers === true
        const nameHidden = nomeEscondido || roofClosed
        const hasTexts = r.room.textoAoEntrar !== undefined || r.room.notaDoMestre !== undefined
        if (
          !nameHidden &&
          !roofClosed &&
          !aberto &&
          r.room.tetoAberto === undefined &&
          r.room.roof === undefined &&
          r.room.comodo === undefined &&
          !hasTexts &&
          r.room.dark === undefined &&
          r.room.nameHiddenFromPlayers === undefined &&
          r.room.faccao === undefined &&
          r.room.raioDeVisao === undefined &&
          r.room.dentroVeFora === undefined &&
          r.room.foraVeDentro === undefined &&
          r.room.modeloDoTeto === undefined &&
          r.room.corDoTeto === undefined &&
          r.room.camadaDoTelhado === undefined &&
          r.room.chamine === undefined &&
          r.room.telhado === undefined &&
          r.room.predio === undefined
        )
          return r
        // TEXTO DA SALA: a nota do mestre NUNCA sai. O texto de entrada só sai
        // para quem está dentro agora ou já esteve (`enteredRooms`), e nunca de
        // Sala sob teto fechado — o texto fala do que tem lá dentro.
        // `comodo` é configuração do mestre: a tela do jogador não precisa dele.
        // FACÇÃO: quem manda aqui é anotação do mestre e nunca sai, nem para quem está dentro.
        // O "Raio de visão aqui" também fica: já está aplicado na visão enviada.
        // "Ver através das paredes" idem: a parede chega com a cara de sempre e a visão já atravessada.
        // "Jogadores veem o nome" também: a Sala de nome escondido chega igual à sem nome.
        const {
          textoAoEntrar,
          nameHiddenFromPlayers: _nomeEscondido,
          notaDoMestre: _nota,
          comodo: _comodo,
          faccao: _faccao,
          raioDeVisao: _raio,
          dentroVeFora: _dentroVeFora,
          foraVeDentro: _foraVeDentro,
          tetoAberto: _doArquivo,
          modeloDoTeto,
          corDoTeto,
          camadaDoTelhado,
          chamine,
          telhado,
          predio,
          ...room
        } = r.room
        const readable = !roofClosed && hasEnterText(r.room)
        const occupied = readable && olhosNoChao.some((t) => isStrictlyInsideReadableRoom(r.points, { x: t.x, y: t.y }))
        if (occupied) occupiedRooms.push(r.id)
        const showText = readable && textoAoEntrar !== undefined && (occupied || enteredRooms?.has(r.id) === true)
        // `roof` atravessa SÓ quando o teto está fechado PARA ESTE JOGADOR: é o
        // sinal de "pinte a silhueta" (`player/PlayerView.tsx`). Com o teto
        // aberto o campo some e a Sala volta a desenhar como sempre desenhou.
        // "Sala escura" é regra do mestre: o jogador recebe a visão já cortada, nunca o campo.
        return {
          ...r,
          room: {
            ...room,
            name: nameHidden ? '' : r.room.name,
            // O jeito do nome escondido sai com ele: a cor, o tamanho e o lugar já diriam que há um nome ali.
            ...(nameHidden ? { labelOffset: undefined, labelPlate: undefined, labelScale: undefined, labelColor: undefined, labelVertical: undefined } : {}),
            roof: roofClosed ? true : undefined,
            // MODELO E COR DO TELHADO: o jogador pinta o telhado com eles
            // (`pixi/telhadosRenderer.ts`). Seguem o `roof`: só com o teto fechado,
            // ou aberto para quem está dentro e já viu a casa por fora (`tetosAbertos`).
            ...(aberto ? { tetoAberto: true as const } : {}),
            ...((roofClosed || aberto) && modeloDoTeto !== undefined ? { modeloDoTeto } : {}),
            ...((roofClosed || aberto) && corDoTeto !== undefined ? { corDoTeto } : {}),
            // CAMADA DO TELHADO: idem. Com o teto escondido dos jogadores pela
            // camada (ou aberto), o campo diria que a sala tem teto e o id da camada.
            ...(roofClosed && camadaDoTelhado !== undefined ? { camadaDoTelhado } : {}),
            // CHAMINÉ (Meio-Termo): é desenho do telhado, então segue o `roof`. Só `true`.
            ...((roofClosed || aberto) && chamine === true ? { chamine } : {}),
            // FORMA DO TELHADO: idem. De teto escondido, a escolha guardada diria que ali há um telhado.
            ...((roofClosed || aberto) && telhado !== undefined ? { telhado } : {}),
            // PRÉDIO POR FORA (Cidade viva, A5): a fachada também segue o telhado. Nunca vai a chave da placa.
            ...(predio !== undefined && (roofClosed || aberto) ? { predio: predioParaJogador(r, map.grid, nomeEscondido, isPointKnown) } : {}),
            dark: undefined,
            ...(showText ? { textoAoEntrar: clampRoomText(textoAoEntrar) } : {}),
          },
        }
      }),
    // `knownWalls` antes da camada: a estante disfarçada é PAREDE, e segue a
    // camada Paredes (com Portas escondida ela não pode virar vão). A porta
    // secreta já vem emendada nas vizinhas (`mergeSecretDoorSeams` em `knownWalls`).
    // ESTADO DO MUNDO: toda porta que sai (à vista, lembrada, espiada ou pelo
    // cone) passa por `doorForPlayer` no fim — a regra do estado nunca atravessa.
    // PAREDES SÓ AS VISTAS: fora do prédio de teto, só sai a parede que o
    // jogador vê agora ou lembra (`recalledWall`), nunca o nível inteiro.
    walls: comAsParedesLembradas(
      naCamadaDoJogador('parede', knownWalls).flatMap((w) => {
        if (w.hidden) return []
        if (w.regionId !== undefined && secretRoomIds.has(w.regionId)) return []
        // Mobília de prédio de teto fechado: o cone pelo vão alcança, OU quem
        // espia pela porta aberta alcança (`peekedWallForPlayer`) — os dois cones
        // são independentes, e a parede sai pelo que a mostrar.
        const roof = interiorRoofOf(w)
        const recalled = roof === undefined ? recalledWall(w) : null
        const pieces = roof === undefined ? (recalled === null ? [] : [recalled]) : glimpsedInteriorWall(w, roof)
        return [
          ...pieces.flatMap((piece) => (piece.door !== null ? doorWallForPlayer(piece, piece.door) : [piece])),
          ...peekedWallForPlayer(w),
        ]
      }),
    ).map((w) => wallWithPlayerDoor(gradeSoNaJanela(wallForPlayer(w)))),
    floor: chaoAteOndeConhece(playerFloor, map.grid, caixaDoConhecido),
    // Pino de ponto de interesse: anotação estática, então vale o explorado
    // (mesma regra de linha/marcador). `image` só atravessa em data URL — se
    // um dia alguém guardar caminho de disco no campo, o jogador recebe
    // `null` em vez do computador do mestre (`isPlayerSafePinImage`).
    // CHEGADA OCULTA (mão única) sai ANTES de qualquer outra regra: não é
    // questão de névoa nem de explorado — o jogador nunca recebe o pino, nem o
    // id dele, estando ou não em cima dele. Ver `isArrivalOnly`.
    // "QUEM VÊ" também sai antes da névoa: quem não foi escolhido não recebe o
    // pino nem o id dele, mesmo em cima dele — e o host recusa passagem por um
    // pino que o jogador não recebeu (`validTravel` usa este mesmo recorte).
    // SÓ IDA: a marca de cada saída vem do host (`oneWayExits`), e só no pino que sai.
    // PRESO À FICHA: o pino preso anda com a ficha, então conta onde ela está
    // agora. Ele só sai quando a ficha dele sai neste recorte (a visão dela,
    // não a memória do explorado) — senão o navio na névoa se revelaria pela
    // prancha. Ficha que não está mais na cena deixa o pino parado, e aí
    // vale a regra de sempre. `presoA` em si nunca sai (`pinForPlayer`).
    // MARCO ("todos veem") troca SÓ a pergunta da névoa: chega sem estar à
    // vista nem explorado, e nada em volta vem junto. Tudo o que o mestre
    // esconde (as regras acima, sala secreta, teto) continua valendo.
    // LER SÓ DE PERTO: o texto e a imagem só vão com uma ficha a N casas
    // enxergando o pino (`canReadPin`); longe, o pino sai marcado `longe` e
    // vazio. É o que segura a carta até contra o "Revelar planta", que marca
    // o mapa inteiro como explorado.
    // Marco que chegou SÓ por ser marco (nem à vista, nem explorado) sai com
    // `soMarco`: ver de longe não é estar lá, e a passagem por ele não vale
    // (`validTravel` lê a marca neste mesmo recorte).
    // MEMÓRIA SEM SPOILER: com memória, o pino sai na versão lembrada (`pins`);
    // marco e pino de escada seguem a regra deles, na versão de agora.
    // DESAFIOS (minigames fora do pino): o selo chega como o pino de minigame de
    // antes, de mesmo id, pelas MESMAS regras abaixo (`lib/desafios.ts`). O
    // posto num objeto só chega com o objeto: o selo contaria que ele existe.
    pins: recalledList(
      pinosDaMesa,
      pins,
      memoryMode,
      (p) => p.marco === true || p.escadaId !== undefined,
    ).flatMap((bruto) => {
      // PRELÚDIO: o que ela não pode ler sai antes de tudo, também da versão lembrada (`regras/reveladoNoPino.ts`).
      const p = pinoComoElaLe(bruto, preludio)
      if (isArrivalOnly(p)) return []
      if (!pinReachesPlayer(pinAudiences, p.id, playerId)) return []
      // PINO NOVO: de alguns, com requisito, escondido, gasto que some ou de camada fechada não sai, nem o que ela lembra dele.
      const doMestre = pinosDeAgora.get(p.id) ?? p
      if (!chegaAsFichas(doMestre, fichasDosPinos, map.pinosDoMapa)) return []
      // Pino de escada: a escada manda (ver `playerStairIds`); o segredo do próprio pino também.
      // E só a escada que LEVA a algum lugar: o par que o guardião desligou (a de baixo foi
      // desligada, apagada ou religada a outro andar) fica sem destino e não sai — senão o
      // toque abriria "Descer por aqui?" para o host recusar. A escada continua desenhada.
      if (p.escadaId !== undefined) {
        if (!playerStairIds.has(p.escadaId) || p.hidden || p.secret || travelExitsOf(p).length === 0) return []
        // O pino de escada segue a camada da escada; só a camada que o mestre escolheu PARA O PINO pesa por
        // cima, e só se ela vale (`camadaDe` a reconhece) ou é livre escondida dos jogadores (falha fechada):
        // camada torta cairia em Anotações, que não é a dele.
        if (p.camada !== undefined && !jogadorVeItem('pino', p) && (camadas.camadaDe('pino', p) === p.camada || !camadas.jogadorVe(p.camada))) return []
        return [pinForPlayer(p, olhosNoChao, map.grid, true, true, oneWayExits?.get(p.id), pelosObjetos)]
      }
      if (p.hidden || p.secret || !jogadorVeItem('pino', p)) return []
      if (p.presoA !== undefined && mapTokenIds.has(p.presoA) && !deliveredTokenIds.has(p.presoA)) return []
      // Preso a ficha de OUTRO piso: anda com ela lá, então conta onde ela está (ver `outroPisoTokenIds`).
      if (p.presoA !== undefined && outroPisoTokenIds.has(p.presoA)) return []
      const point = { x: p.x, y: p.y }
      if (inHiddenPlace(point) || (!recalledPinIds.has(p.id) && escondidoDeVerdade(point))) return []
      const known = memoryMode ? recalledPinIds.has(p.id) : isPointKnown(point)
      if (p.marco !== true && !known) return []
      // "!" CENÁRIO (P4): o "Ao chegar" ainda não lido mede a leitura de perto, e
      // a regra do cenário só TIRA do que a lista do que vai já deixou passar.
      const legivel = canReadPin(pinoParaLeitura(p, leituras), pinReaders, map.grid, pelosObjetos)
      const recortado = cenarioParaJogador(comPortaDoVeiculo(pinForPlayer(p, olhosNoChao, map.grid, legivel, known, oneWayExits?.get(p.id), pelosObjetos), map, p, ownTokens), p, leituras)
      // "?" FALAS E PISTAS (P5): só as entradas ditas a ele ou livres; sem nenhuma, o "?" sai vazio
      // (pedido de 16/11/2026) e continua em `perguntasCaladas`, que o "Dizer agora" a todos lê.
      const comFalasDele = falasParaJogador(recortado, p, leituras)
      // AVISO DE QUE DÁ PARA USAR (23/12/2026): só no pino que ele vê AGORA; o lembrado e o marco vão sem ele.
      const aviso = isVisible(point) ? avisoNaTela({ tipo: 'pino', peca: p }, map.avisosDeUso, map.grid, olhosNoChao.map((t) => ({ x: t.x, y: t.y, raio: tokenRadiusOf(t, map.grid) }))) : undefined
      if (comFalasDele.falasVisiveis?.length === 0) perguntasCaladas.push(p.id)
      return [pinoNovoParaJogador(aviso === undefined ? comFalasDele : { ...comFalasDele, avisoNaTela: aviso }, doMestre, fichasDosPinos)]
    }),
    // BILHETE NO LUGAR: quem passar ali depois vê. Sai na visão atual; no
    // explorado, só a marca que ele JÁ VIU (`seenMarks`, como `seenDoors`) —
    // a marca nasce no centro da ficha de quem a deixa, então marca nova no
    // escuro lembrado seria a posição atual do colega, que a névoa esconde.
    // Sala secreta e teto fechado escondem a marca como
    // escondem o chão (cômodo ainda não visto também, `inHiddenPlace`). Sai
    // SEMPRE pela lista do que vai (`marcaParaJogador`): autor e hora são do
    // mestre. Mapa sem o campo continua sem o campo.
    ...(map.marcas === undefined
      ? {}
      : {
          marcas: map.marcas
            .filter((m) => {
              const point = { x: m.x, y: m.y }
              if (inHiddenPlace(point)) return false
              return isVisible(point) || (seenMarks?.has(m.id) === true && isPointExploredOpen(point))
            })
            .map(marcaParaJogador),
        }),
    // Metadado do mestre: nada das zonas sai, nem o lugar (`PlayerMapView.concealed`).
    concealZones: [],
  }
  const porAchar = pinosPorAchar(
    pinosDaMesa, fichasDosPinos, map,
    (p) => !p.hidden && jogadorVeItem('pino', p) && pinReachesPlayer(pinAudiences, p.id, playerId) && (p.presoA === undefined || deliveredTokenIds.has(p.presoA)) && !inHiddenPlace({ x: p.x, y: p.y }),
    (p) => isVisible({ x: p.x, y: p.y }),
  )
  return { perguntasCaladas, porAchar, filtered: comFiosVistos(filtered, map, fichasDosPinos) }
}
