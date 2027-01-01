/**
 * PACOTE DO RECORTE: as chaves do mapa que vão para o jogador, as camadas que saem ocultas ou livres, o céu e os carimbos do pacote.
 * Saiu do recorte do jogador (`lib/fogFilter.ts`) sem mudar comportamento
 * (Fase 3 do plano de arrumação).
 */
import { type CamadaId, type Carimbo, LAYER_IDS, type LayerId, type MapData, type Region } from '../../types/map'
import { roomHasRoof, roomIsComodo } from '../roomOps'
import { ehCamadaDeAntes, ehCamadaPadrao, soCamadasDeAntes } from '../camadas/padrao'
import { contextoDeCamadas, type ContextoDeCamadas } from '../camadas/consulta'
import { ceuDasNuvensDoRecorte } from '../nuvens'
import { carimbosParaJogador, importadosParaJogador as importadosDosCarimbos } from '../carimbos'

/**
 * AMBIENTE (`lib/abrigoDoAmbiente.ts`): os ids das salas do recorte que são
 * secas para este jogador — teto de construção ABERTO para ele (fechado vai
 * como silhueta, e a chuva bate no telhado) ou cômodo que ele já recebeu.
 * Decide pelo mapa do mestre (o recorte não leva o `comodo`), mas só entre as
 * salas que o recorte manda. `undefined` = nenhuma.
 */
export function salasSecasDoRecorte(doMapa: readonly Region[], doRecorte: readonly Region[], tetosFechados: ReadonlySet<string>): string[] | undefined {
  const doMestre = new Map(doMapa.map((r) => [r.id, r]))
  const ids = doRecorte
    .filter((r) => {
      const original = doMestre.get(r.id)
      if (original === undefined || r.points.length < 3) return false
      if (roomIsComodo(original.room)) return true
      return roomHasRoof(original.room) && !tetosFechados.has(r.id)
    })
    .map((r) => r.id)
  return ids.length > 0 ? ids : undefined
}

/**
 * `hiddenLayers` do recorte: o olho "Jogadores veem" já resolvido, nas 9 de
 * sempre (é a lista que a tela do jogador lê). Sem `ocultasDoJogador` é a
 * própria lista do mapa, como sempre saiu.
 *
 * Mapa v2: lista VAZIA até a fatia 4. O recorte não leva a versão e a tela de
 * hoje lê a lista no sentido antigo (chão some com 'salas', desenho com
 * 'anotacoes', parede sem olhar `camada`): esconderia o que o jogador vê. O
 * host já cortou tudo o que ele não vê, então nada falta esconder lá.
 */
export function ocultasNoRecorte(map: MapData): LayerId[] {
  if (map.versaoDasCamadas === 2) return []
  // Mapa de antes só guarda as 9 (`lib/mapFile.ts`); id novo que escapasse não vai à tela do jogador, que lê a lista no sentido antigo.
  if (map.ocultasDoJogador === undefined) return soCamadasDeAntes(map.hiddenLayers) ? map.hiddenLayers : map.hiddenLayers.filter(ehCamadaDeAntes)
  const camadas = contextoDeCamadas(map)
  return LAYER_IDS.filter((id) => !camadas.jogadorVe(id))
}

/** O céu das nuvens dele; com Terreno escondida dos jogadores, nuvem nenhuma. */
export function ceuDoRecorte(map: MapData): MapData['ceuDasNuvens'] {
  return contextoDeCamadas(map).jogadorVe('terreno') ? ceuDasNuvensDoRecorte(map) : undefined
}

/** Tira `camada` do item quando ela não vale neste mapa (lixo, ou livre que o modelo não tem): o item vale na padrão. */
function semCamadaTortaNoPacote<T extends { camada?: CamadaId }>(itens: T[], camadaDe: (item: T) => CamadaId): T[] {
  const torta = (item: T): boolean => item.camada !== undefined && camadaDe(item) !== item.camada
  return itens.some(torta) ? itens.map((item) => (torta(item) ? { ...item, camada: undefined } : item)) : itens
}

/**
 * CAMADA TORTA NÃO ATRAVESSA: a leitura do `map.json` já a descarta, mas
 * colar, importar do acervo e a cópia de recuperação não passam por ela. O
 * pacote do jogador sai só com camada que existe — senão a tela dele
 * receberia um id que ninguém sabe desenhar.
 */
export function recorteSemCamadaTorta(recorte: MapData, camadas: ContextoDeCamadas): MapData {
  const regioes = semCamadaTortaNoPacote(recorte.regions, (r) => camadas.camadaDe('regiao', r)).map((r) => {
    const doTelhado = r.room?.camadaDoTelhado
    if (r.room === undefined || doTelhado === undefined || camadas.camadaDe('telhado', r) === doTelhado) return r
    return { ...r, room: { ...r.room, camadaDoTelhado: undefined } }
  })
  return {
    ...recorte,
    walls: semCamadaTortaNoPacote(recorte.walls, (w) => camadas.camadaDe('parede', w)),
    floor: semCamadaTortaNoPacote(recorte.floor, (f) => camadas.camadaDe('peca', f)),
    regions: regioes,
    stairs: semCamadaTortaNoPacote(recorte.stairs, (s) => camadas.camadaDe('escada', s)),
    lights: semCamadaTortaNoPacote(recorte.lights, (l) => camadas.camadaDe('luz', l)),
    tokens: semCamadaTortaNoPacote(recorte.tokens, (t) => camadas.camadaDe('ficha', t)),
    props: semCamadaTortaNoPacote(recorte.props, (p) => camadas.camadaDe('objeto', p)),
    lines: semCamadaTortaNoPacote(recorte.lines, (l) => camadas.camadaDe('linha', l)),
    markers: semCamadaTortaNoPacote(recorte.markers, (m) => camadas.camadaDe('marcador', m)),
    drawings: semCamadaTortaNoPacote(recorte.drawings, (d) => camadas.camadaDe('desenho', d)),
    ...(recorte.pins === undefined ? {} : { pins: semCamadaTortaNoPacote(recorte.pins, (p) => camadas.camadaDe('pino', p)) }),
    ...(recorte.carimbos === undefined ? {} : { carimbos: semCamadaTortaNoPacote(recorte.carimbos, (c: Carimbo) => camadas.camadaDe('carimbo', c)) }),
  }
}

/**
 * As camadas LIVRES com algum item no pacote. Livre vazia não vai em
 * `camadasDoJogador`: o jogador não tem o que ordenar nela, e o id dela só
 * diria que a camada existe.
 */
export function livresNoPacote(recorte: MapData): Set<CamadaId> {
  const livres = new Set<CamadaId>()
  const ver = (camada: CamadaId | undefined): void => {
    if (camada !== undefined && !ehCamadaPadrao(camada)) livres.add(camada)
  }
  const listas = [recorte.walls, recorte.floor, recorte.regions, recorte.stairs, recorte.lights, recorte.tokens, recorte.props, recorte.lines, recorte.markers, recorte.drawings, recorte.pins ?? [], recorte.carimbos ?? []]
  for (const lista of listas) for (const item of lista) ver(item.camada)
  for (const regiao of recorte.regions) ver(regiao.room?.camadaDoTelhado)
  return livres
}

/**
 * `explored`: memória do jogador ANTES desta visão (quem marca é o chamador).
 * Só a planta estática (regiões, desenhos e textos, escadas, portas, linhas,
 * marcadores) entra por estar explorada; token, prop e luz mudam de lugar e
 * continuam exigindo visão atual, senão a memória viraria espionagem.
 * `seenDoors`: último estado visto de cada porta (somente leitura). Porta
 * explorada fora da visão sai com esse estado, nunca com o atual: senão o
 * jogador longe veria o mestre abrir ou destrancar a porta.
 * `pinAudiences`: quem vê cada pino (`PinAudiences`); ausente = todo pino é de todos.
 * `enteredRooms`: Salas deste mapa em que o jogador JÁ entrou (texto da sala).
 * O texto de entrada dela continua no recorte depois que ele sai, para tocar
 * no rótulo e reler; de Sala onde ele nunca entrou o texto não sai.
 * `loans`: AJUDANTE CONTRATADO — acordo de cada ficha EMPRESTADA a este
 * jogador (id da ficha → acordo). Ficha emprestada sem `visao` anda com ele,
 * mas não é olho dele: não gera visão, não abre teto nem cartão de Sala. Ela
 * sai com o nome público do NPC (nunca o de trabalho) e com o `contrato`; o
 * `contrato` que vier do mapa do mestre é apagado de toda ficha.
 * `seenRooms`: CÔMODOS LEMBRADOS (`RoomMeta.comodo`) deste mapa que o jogador
 * já viu — o que o chamador guardou de `rememberedRooms` nos recortes de antes.
 * `secretReveals`: a quem o mestre revelou cada ficha secreta, escada secreta
 * e zona oculta (`SecretReveals`); ausente = segredo de todos.
 * `discoveredSecretRooms`: salas secretas deste mapa que ESTE jogador já
 * descobriu (esteve com a ficha dentro, `occupiedSecretRooms`). Abrem só para
 * ele, como se a ficha ainda estivesse lá; o resto da regra (névoa, explorado)
 * continua valendo.
 * `peekDoorIds`: portas que ESTE jogador está espiando agora ("Espiar", o host
 * decide e marca o prazo). A visão dele atravessa essas portas como se
 * estivessem abertas; o estado da porta no pacote continua o real.
 * `remembered`: memória da planta do jogador (`PlanMemory`). Com ela, o
 * explorado fora da visão mostra a versão LEMBRADA de cada item e nada do que o
 * jogador nunca viu (a parede que o mestre ergueu longe dele não aparece). Sem
 * ela, o explorado mostra o presente — só para quem não guarda memória por
 * jogador; o host sempre passa.
 * `seenMarks`: ids das marcas de jogador (bilhete no lugar) que ESTE jogador já
 * viu. No explorado só sai marca daqui; marca nova sai só pela visão atual —
 * senão o bilhete cravado no escuro lembrado entregaria onde o colega está agora.
 * `oneWayExits`: por pino, as saídas cujo par é a chegada oculta
 * (`oneWayExitsOf`, montado pelo host, que enxerga a outra cena). Ausente =
 * nenhuma passagem sai marcada "Só ida".
 * `companions`: nome e cor de cada jogador da mesa (`CompanionMarks`). A ficha
 * de outro jogador que SAI no recorte leva a marca dele; ausente = nenhuma
 * ficha sai marcada.
 * `barras`: BARRA DE VIDA — por token, a proporção da ficha do sistema ligada
 * (`barrasParaJogador`, montado pelo host, que tem os personagens). Ausente =
 * nenhuma ficha sai com barra.
 * `formas`: MUDAR FICHA — por token, a imagem da forma que ele mostra
 * (`formasVisiveisDoMapa`, montado pelo host, que tem os personagens). Ausente =
 * toda ficha sai com a foto de sempre.
 * `pastilhas`: CONDIÇÕES NA FICHA (E4a) — por token, as pastilhas que a ficha de
 * personagem ligada acende (`pastilhasDasFichasDoMapa`, montado pelo host, que
 * tem os personagens). Ausente = cada ficha sai com as do próprio token.
 */
/**
 * O QUE O RECORTE DO JOGADOR PODE LEVAR, chave a chave (análise 18/11/2026,
 * 2.2). O recorte nasce de `...map` e tira campo a campo: campo novo do mapa
 * atravessava sozinho (a moldura atravessou assim). Esta tabela é a lista
 * branca no fim do recorte. `Record<keyof MapData, ...>` obriga quem cria um
 * campo no mapa a decidir aqui: o tsc acusa a chave que falta.
 * - `vai`: sai, já recortado pelas regras de `filterMapForPlayer`;
 * - `fica`: nunca sai, mesmo que alguma regra esqueça de tirar.
 * Chave que nem é do mapa (arquivo antigo com campo solto) também não sai.
 * Toda chave obrigatória do `MapData` é `vai` (o recorte a leva vazia quando é do mestre).
 */
const CHAVES_DO_RECORTE: Readonly<Record<keyof MapData, 'vai' | 'fica'>> = {
  id: 'vai',
  name: 'vai',
  width: 'vai',
  height: 'vai',
  grid: 'vai',
  desafios: 'fica',
  documentos: 'fica',
  papeisNoChao: 'vai',
  semJumpscare: 'fica',
  gridOffset: 'vai',
  encaixeNaGrade: 'fica',
  grupos: 'fica',
  gridShape: 'vai',
  showGrid: 'vai',
  gridSettings: 'vai',
  background: 'vai',
  walls: 'vai',
  lights: 'vai',
  regions: 'vai',
  tokens: 'vai',
  props: 'vai',
  stairs: 'vai',
  drawings: 'vai',
  floor: 'vai',
  floorStyle: 'vai',
  lines: 'vai',
  markers: 'vai',
  concealZones: 'vai',
  pins: 'vai',
  marcas: 'vai',
  frame: 'vai',
  fog: 'vai',
  hiddenLayers: 'vai',
  lockedLayers: 'vai',
  ocultasDoJogador: 'fica',
  opacidadeDasCamadas: 'fica',
  versaoDasCamadas: 'fica',
  modeloCamadas: 'fica',
  camadasDoJogador: 'vai',
  scale: 'vai',
  measurementMode: 'vai',
  visionCells: 'fica',
  dark: 'fica',
  offFloor: 'vai',
  faceRangeCells: 'vai',
  tamanhoDaFichaAoEntrar: 'fica',
  ownerId: 'vai',
  scenarioLink: 'vai',
  // GENTE DE FUNDO (R0.1): as áreas são do mestre; o jogador recebe só a posição recortada (R0.2a, `genteParaJogador`).
  gente: 'fica',
  // QUEM MORA ONDE (26/12/2026): as casas, quantos moram e quem cuida da loja são do mestre; o jogador só vê quem está à vista.
  moradia: 'fica',
  // AS BANCAS DA FEIRA (27/12/2026): quais objetos são dela contaria a feira ao jogador; a banca à vista vai como qualquer objeto.
  bancasDaFeira: 'fica',
  // OS ENFEITES DA FESTA (30/12/2026): quais objetos são dela contaria a festa ao jogador; o palco e a luz à vista vão como qualquer objeto.
  festaNoMapa: 'fica',
  // A ARRUMAÇÃO GUARDADA (30/12/2026): os objetos da feira e da festa desligadas não estão no mapa, e nem o mestre os vê.
  arrumacoesGuardadas: 'fica',
  // O CASSINO (26/12/2026): o saldo de cada um é só dele, e vai pela mensagem do cassino, nunca pelo mapa.
  cassino: 'fica',
  // A VIDA DA CENA (R3): o barulho e os olhos são do mestre; ao jogador vão só o som e a marca, já recortados.
  vidaDaCena: 'fica',
  // PRÉDIOS (Cidade viva, A5): vão recortados (`predioParaJogador.ts`), e só com um prédio que ela recebe.
  predios: 'vai',
  // A ÉPOCA DA CENA (28/12/2026): também só com um prédio que ela recebe (é a fachada que a usa); a roupa da gente vai no número de cada figurante.
  epoca: 'vai',
  movement: 'vai',
  // EFEITOS DAS CONDIÇÕES (22/12/2026): o jogador recebe só o resultado, na ficha.
  efeitosNasFichas: 'fica',
  hazards: 'fica',
  perigos: 'vai',
  gatilhos: 'fica',
  worldMap: 'vai',
  continente: 'vai',
  relevo: 'vai',
  nomesDosLugares: 'vai',
  nuvens: 'vai',
  neblina: 'vai',
  neblinaPintada: 'vai',
  particulas: 'vai',
  particulasSemFogo: 'vai',
  ambiente: 'vai',
  ambientePintado: 'vai',
  aguas: 'vai',
  // GUARDA DO FORMATO (08/12/2026): é do arquivo do mestre (`lib/versaoDoFormato.ts`).
  versaoDoFormato: 'fica',
  ambienteSeco: 'vai',
  ambienteCoberto: 'vai',
  cliqueParaAndar: 'vai',
  alturaDosPisos: 'fica',
  ceuDasNuvens: 'vai',
  penhascos: 'vai',
  barranco: 'vai',
  abismos: 'vai',
  abismoPintado: 'fica',
  texturas: 'vai',
  texturasImportadas: 'vai',
  carimbos: 'vai',
  carimbosImportados: 'vai',
  pocas: 'vai',
  gas: 'vai',
  // PLATAFORMAS (mecânica 3b): a lista do mestre leva as paradas e nunca vai; a jogadora recebe só a vista do piso dela.
  plataformas: 'fica',
  plataformasVistas: 'vai',
  // A VISTA DO JOGADOR: o retrato leva os nomes de todos os andares e a imagem inteira, a abertura leva a cena de baixo.
  // Nada vai: a jogadora recebe só a vista pronta, cortada por ela (`net/vistaDoPredioNoHost.ts`).
  retrato: 'fica',
  ladoDeFora: 'fica',
  // AREIA NO MAR DO FUNDO (28/12/2026): só o pedaço que ela conhece, montado no recorte (`lib/agua/areiaDoFundo.ts`).
  areiaDoFundo: 'vai',
  aberturas: 'fica',
  // A configuração dos rastros fica: o jogador recebe só as marcas que vê, pela tela (`lib/nevoa/rastrosParaJogador.ts`).
  rastros: 'fica',
  // O QUE COBRE O MAPA (22/12/2026): só aparência.
  coberturas: 'vai',
  // O VISUAL DOS GOLPES da cena: o jogador recebe o golpe pronto.
  golpes: 'fica',
  // ÁREAS PRESAS ÀS FICHAS: casas e cor, só as que ele vê. Só o recorte escreve.
  areasVistas: 'vai',
  textoChegada: 'fica',
  externa: 'fica',
  periodoFixo: 'fica',
  ambientePorPeriodo: 'fica',
  tema: 'fica',
  temasDosPisos: 'fica',
  visaoPorPeriodo: 'fica',
  luzViva: 'vai',
  vistaDosMoveis: 'vai',
  // MÓVEIS NA LEMBRANÇA (30/12/2026): só a aparência dos que ela já viu e não vê agora (`moveisLembrados.ts`).
  moveisLembrados: 'vai',
  manchasDoChao: 'vai',
  sombras: 'vai',
  // AVISO DE USO (23/12/2026): a chave da cena contaria que há evento; o que desenhar vai pronto em cada peça vista.
  avisosDeUso: 'fica',
  // BORDAS VIVAS (22/12/2026): só o encontro e a margem (`bordasParaJogador`); as peças vão prontas, só as conhecidas.
  bordas: 'vai',
  bordasVistas: 'vai',
  // O MATO TIRADO À MÃO (01/01/2027): as peças já saem sem ele.
  semMato: 'fica',
  // TRILHOS (28/12/2026): a linha inteira diria para onde ela vai; o jogador recebe só os blocos do que conhece.
  trilhos: 'fica',
  trilhosVistos: 'vai',
  // TRENS (28/12/2026): onde andam e quantos são é do mestre; o vagão à vista vai por mensagem própria (`net/sessao/trensNaSessao.ts`).
  trens: 'fica',
  // ESTAÇÕES (28/12/2026): onde ficam e como se chamam é do mestre; vão os pedaços de plataforma e as placas que ela viu (`estacoesParaJogador`).
  estacoes: 'fica',
  estacoesVistas: 'vai',
  // CIDADE (28/12/2026): o bairro, a semente e os lotes são do mestre; vão as casas e os fundos que ela conhece (`cidadeParaJogador`).
  cidade: 'fica',
  // LUGARES PRONTOS (30/12/2026): a lista, a semente e quem visita são do mestre; vão as peças que ela conhece, como as outras.
  lugares: 'fica',
  basesDaMarinha: 'fica',
  // MEGAESTRUTURAS (31/12/2026): o tipo, os andares e a semente contariam o que há lá dentro. Vão as peças que ela conhece, como as outras.
  megaestruturas: 'fica',
  // PINO DE INTENÇÃO (31/12/2026): as camadas e os caminhos são do mestre; vai o fio pelos pinos que ela já abriu (`fiosPara`).
  pinosDoMapa: 'fica',
  trilhasDePinos: 'fica',
  fiosVistos: 'vai',
  casasVistas: 'vai',
  quintalVisto: 'vai',
  // OS NOMES DA CIDADE (31/12/2026): só o escrito e marcado como conhecido dela, no pedaço que ela viu (`nomesParaJogador`).
  nomesVistos: 'vai',
  gradeDasCasas: 'vai',
  // ESTILO DAS CASAS (P46): só as tintas, e o vento quando ela conhece um moinho (`estiloParaJogador`).
  estiloDasCasas: 'vai',
  // CAVERNA (29/12/2026): a rocha inteira é do mestre; vão as células que ela conhece, e a cara da pedra (`cavernaParaJogador`).
  cavernas: 'fica',
  cavernaVista: 'vai',
  caraDaCaverna: 'vai',
  // RELEVO (29/12/2026): idem. As receitas são do mestre; vão as células que ela conhece (`relevoParaJogador`).
  alturas: 'fica',
  alturasVistas: 'vai',
  caraDasAlturas: 'vai',
  // ERUPÇÃO (30/12/2026): só o que ela vê e sente agora (`erupcaoParaJogador`); o vulcão inteiro fica em `alturas`.
  erupcaoNaTela: 'vai',
  // ATMOSFERA (31/12/2026): a escolha do mestre fica; vão só os números que a tela dela desenha (`regras/atmosfera/vale.ts`).
  atmosfera: 'fica',
  atmosferaNaTela: 'vai',
  // RAIOS NUMA ÁREA (31/12/2026): só do mestre. Ela recebe cada raio, como o do clique, e nunca a área.
  areasDeRaios: 'fica',
  atmosferaSeca: 'vai',
  // MAPA DO MUNDO (31/12/2026): a receita refaz o mundo inteiro e fica; a folha cortada vai noutra mensagem (`net/protocoloDoMundo.ts`).
  mundo: 'fica',
  estiloVisual: 'vai',
  andar: 'fica',
  alerta: 'fica',
  conveyors: 'fica',
  // VISUAL DAS FICHAS (22/12/2026): a moldura e a segunda barra vão já resolvidas em cada ficha.
  visualDasFichas: 'fica',
  // A imagem de fundo nunca vai no pacote: os pedaços conhecidos vão por mensagem própria.
  fundoDoJogador: 'fica',
}

function ehChaveDoRecorte(chave: string): chave is keyof MapData {
  return Object.hasOwn(CHAVES_DO_RECORTE, chave)
}

/** O recorte só com as chaves `vai` de `CHAVES_DO_RECORTE` (cópia rasa: cada campo segue a mesma referência). */
export function soChavesDoRecorte(map: MapData): MapData {
  const out: MapData = { ...map }
  for (const chave of Object.keys(out)) {
    if (!ehChaveDoRecorte(chave) || CHAVES_DO_RECORTE[chave] === 'fica') Reflect.deleteProperty(out, chave)
  }
  return out
}

/**
 * CARIMBOS do recorte: os campos SEMPRE presentes (`undefined` quando nada
 * sai), para o objeto do mestre nunca escapar pelo `...map` do recorte.
 */
export function carimbosDoRecorte(
  doMestre: MapData['carimbos'],
  importados: MapData['carimbosImportados'],
  mostra: (c: Carimbo) => boolean,
): Pick<MapData, 'carimbos' | 'carimbosImportados'> {
  const carimbos = carimbosParaJogador(doMestre, mostra)
  return { carimbos, carimbosImportados: importadosDosCarimbos(importados, carimbos) }
}
