import type { CamadaId, ConcealZone, DoorState, FloorStyle, Light, MapData, Prop, Region, Token, Wall } from '../types/map'
import { pocasDoArquivo } from './doMapFile/pocasDoArquivo'
import { plataformasDoArquivo } from './doMapFile/plataformasDoArquivo'
import { vistaDoArquivo } from './doMapFile/vistaDoArquivo'
import { gasDoArquivo } from './doMapFile/gasDoArquivo'
import { gasSemNuvens } from '../regras/nuvemDoGas'
import { rastrosDoArquivo } from './doMapFile/rastrosDoArquivo'
import { alturasDoArquivo } from './doMapFile/alturasDoArquivo'
import { cavernaDoArquivo } from './doMapFile/cavernaDoArquivo'
import { cidadeDoArquivo } from './doMapFile/cidadeDoArquivo'
import { lugaresDoArquivo } from './doMapFile/lugaresDoArquivo'
import { pinosDoMapaDoArquivo } from './doMapFile/pinosDeIntencaoDoArquivo'
import { basesDoArquivo } from './doMapFile/marinhaDoArquivo'
import { lerAlturaDaMuralha } from '../regras/muralha/altura'
import { estacoesDoArquivo } from './doMapFile/estacoesDoArquivo'
import { semMarcaDeOutroTrem, trensDoArquivo } from './doMapFile/trensDoArquivo'
import { trilhosDoArquivo } from './doMapFile/trilhosDoArquivo'
import { comEnchentesParaGravar } from './doMapFile/enchenteDoArquivo'
import { comPinosDeMinigameComoDesafios } from './desafios'
import { parseTransicao } from '../transicoes/catalogo'
import { idDeAnimacaoDePortaValido } from '../portas/animacoesDePorta'
import { readMoedas } from './troca'
import { aguasDoArquivo } from './agua/dados'
import { comOSomDoArquivo } from './agua/somDaQueda'
import { isEfeitoNaLuz, isEfeitoNaPorta, isEfeitoNaZona, regraDoArquivo } from './estadoDoMundo'
import { propPlayerImage, propPlayerLabel } from './propPlayerLook'
import { readDoorKey } from './doorKey'
import { closeIfLocked } from './doorLock'
import { lerMarcasDoArquivo } from './marcas'
import { readTokenVehicle, withoutVehicleField } from './vehicle'
import { linkLooseWallsToRooms } from './roomLink'
import { ehMaterialDaParede } from '../texturas/paredes/catalogo'
import { sanitizeRoomLabelStyle } from './roomLabelStyle'
import { MODELOS_DO_TETO, corDoTetoValida } from './telhado/paletas'
import { normalizarCorDaPorta } from './corDaPorta'
import { fechaduraLida } from './fechaduras/fechadura'
import { terrenoDoArquivo } from './terrenoDoChao'
import { readSceneVisionCells } from './sceneVision'
import { readOffFloor } from './offFloor'
import { lerAcesaEm, lerAmbientePorPeriodo, lerPeriodo, lerVisaoPorPeriodo } from './periodo'
import { comFormaOuNada } from './luzViva'
import { comRitmoOuNada } from './ritmoDaLuz'
import { tokenPublicNameFromFile } from './tokenPublicName'
import { readMovementRules } from './movementRules'
import { readCarriedItems, readPinItem } from './items'
import { lerPenhascos } from './penhasco'
import { lerBarranco } from './barranco'
import { lerAbismos } from './abismo'
import { lerAbismoPintado } from './abismoPintado'
import { lerTexturas, lerTexturasImportadas } from './texturas'
import { lerNeblina, lerNeblinaPintada } from './neblina'
import { lerParticulas } from './particulasDaCena'
import { lerAmbiente, lerAmbientePintado, particulasDoAmbiente } from './ambiente'
import { lerCarimbos, lerCarimbosImportados } from './carimbos'
import { readHazards } from './hazards'
import { withoutContract, withoutLentMark } from './tokenLoan'
import { fichaComRotinaDoArquivo } from './rotinaDoNpc'
import { eventosNoMapaDoArquivo } from './doMapFile/eventosNoMapaDoArquivo'
import { moradiaDoArquivo } from './doMapFile/moradiaDoArquivo'
import { cassinoDoArquivo } from './doMapFile/cassinoDoArquivo'
import { fichaComCensoDoArquivo, fichaComVidaDoArquivo, genteDoArquivo, vidaDaCenaDoArquivo } from './doMapFile/vidaDoArquivo'
import { prediosDoArquivo, salaComPredioDoArquivo } from './doMapFile/predioDoArquivo'
import { salaComTelhadoDoArquivo } from './doMapFile/telhadoDoArquivo'
import { epocaDoArquivo } from './doMapFile/epocaDoArquivo'
import { fichaComAuraDoArquivo } from './auras'
import { fichaComFormaDoArquivo } from './formaVisivel'
import { perigosFromFile } from './perigo'
import { lerVistaDosMoveis, propMobiliaFromFile } from './mobilia'
import { lerBarraPassagem, lerTapaVisao } from './obstaculosDeObjeto'
import { lerBrilhoESom } from './brilhoESomDoObjeto'
import { lerSomDaSalaDoArquivo } from '../regras/somPelaPorta'
import { lerCortaAguaDoArquivo } from './agua/comporta'
import { lerAlarmeDoArquivo } from '../regras/vida/alarme'
import { lerCanhaoDoArquivo } from '../regras/canhao'
import { lerRegrasDaPeca } from './doMapFile/regrasDaPeca'
import { lerRaloDoArquivo } from '../regras/ralo'
import { lerColheitaDoArquivo } from '../regras/colheita/leitura'
import { lerComando } from './veiculo/comando'
import { comGatilhoDoArquivo } from '../regras/mundoQueMuda'
import { comAutomacaoDoArquivo } from './doMapFile/automacaoDoArquivo'
import { lerMetalico } from './metalDoMapa'
import { propComConteudoDoArquivo } from './conteudoDoObjeto'
import { comVersaoDoFormato, versaoDoFormatoDoArquivo, type DestinoDoMapa } from './versaoDoFormato'
import { readAreaTriggers } from './areaTriggers'
import { readArrivalText } from './arrivalText'
import { pontosChaveDoArquivo } from './pontosChave'
import { paredesDoDesenhoDoArquivo, vinculosDeParedeDoArquivo } from './paredesPresas'
import { readSceneFloor } from './buildingFloors'
import { lerAlerta, lerFaccao } from './faccoes'
import { faceRangeCellsOrNull } from './tokenVulto'
import { lerTamanhoAoEntrar } from './tamanhoAoEntrar'
import { alturasDosPisosDoArquivo, pisosDoArquivo } from './pisos'
import { gruposDoArquivo } from './gruposSalvos'
import { temaDoMapaDoArquivo, temasDosPisosDoArquivo } from './temasDoAmbiente'
import { idDeCamadaDoArquivo, idsDoArquivo, lerVersaoDasCamadas, ocultasDoJogadorDoArquivo, opacidadesDoArquivo, semCamadaTorta, versaoDasCamadasDoArquivo } from './camadas/arquivo'
import { ehCamadaDeAntes, ehCamadaId } from './camadas/padrao'
import { readConveyors } from './conveyors'
import { limparMaterialDaEscada } from './materialDaEscada'
import { desafiosDoArquivo, documentosDoArquivo } from './doMapFile/desafiosDoArquivo'
import { comMatoLido } from './doMapFile/matoDoArquivo'
import { fichaComCorpoDoArquivo } from './doMapFile/corpoDoArquivo'
import { lerPinoDoArquivo, semNotaDoMestre } from './doMapFile/pinoDoArquivo'
import { movelComPlantaDoArquivo, paredeComPlantaDoArquivo, salaComPlantaDoArquivo } from './doMapFile/marcasDaPlanta'
import { paredeCurvaDoArquivo } from './doMapFile/formato64'
import { lerPecasDoFormato36 } from './doMapFile/formato36'
import { camposNovosDoMapa, fichaDoFormato8, objetoDoFormato8, paredeDoFormato8, salaDoFormato8 } from './doMapFile/camposDoFormato8'

export { lerMinigameDoArquivo } from './doMapFile/minigamesDoArquivo'

/** Chão de mapa NOVO: marrom chapado do minimapa do Resident Evil 4 (15/09/2026). */
export const DEFAULT_FLOOR_STYLE: FloorStyle = { fillColor: '#a8776a', strokeColor: null, strokeWidth: 1 }

/**
 * Chão de mapa SALVO antes do campo `floorStyle` existir: o verde do minimapa
 * dos mapas de referência (`Objetivo/*.png`, cor dominante #006B00). Fica
 * separado do default novo para mapa antigo abrir igual a antes.
 */
export const LEGACY_FLOOR_STYLE: FloorStyle = { fillColor: '#006b00', strokeColor: null, strokeWidth: 1 }

/**
 * O texto do `map.json`, SEM indentação (caça 12/11/2026, O8: o Reino de Goa
 * caía de 2031 para 1442 kB, e a cópia de recuperação a cada 10 s junto). É o
 * mesmo JSON: o app de qualquer versão lê igual.
 */
export function serializeMap(mapa: MapData, destino: DestinoDoMapa = 'arquivo'): string {
  // GUARDA DO FORMATO (08/12/2026): o número só vai com campo novo; o de app mais novo recusa o arquivo (`lib/versaoDoFormato.ts`).
  // A SALA QUE INUNDA (6a): a água que sobe vai parada no nível de agora (`enchenteParaGravar`).
  const daEnchente = comEnchentesParaGravar(mapa, Date.now())
  // A NUVEM DO FRASCO DE GÁS some em segundos: não vai ao arquivo (`regras/nuvemDoGas.ts`).
  const gas = gasSemNuvens(daEnchente.gas)
  const map = comVersaoDoFormato(gas === daEnchente.gas ? daEnchente : { ...daEnchente, gas }, destino)
  // CAMADAS: `modeloCamadas` é cópia em memória do modelo da aventura (para o Ctrl+Z); não vai ao arquivo.
  if (map.modeloCamadas === undefined) return JSON.stringify(map)
  const { modeloCamadas: _soEmMemoria, ...semModelo } = map
  return JSON.stringify(semModelo)
}

export function deserializeMap(json: string): MapData {
  // PISOS NA MESMA CENA: `piso`/`levaAoPiso` tortos saem aqui (`lib/pisos.ts`); ausentes continuam ausentes.
  // MINIGAMES FORA DO PINO (15/11/2026): todo pino ▷ vira desafio no mesmo lugar, com o mesmo id (`lib/desafios.ts`).
  const map = comPinosDeMinigameComoDesafios(pisosDoArquivo(deserializeMapFields(json)))
  // PAREDES AO REDOR: parede presa a desenho que não existe (ou sem as paredes
  // ligadas) perde o vínculo e fica como parede comum (`lib/paredesPresas.ts`).
  // Mapa salvo antes de a porta manter o vínculo com a Sala: pedaços de parede
  // soltos sobre a aresta de uma Sala voltam a ser dela (`lib/roomLink.ts`).
  const walls = linkLooseWallsToRooms(map.regions, vinculosDeParedeDoArquivo(map.walls, map.drawings))
  return walls === map.walls ? map : { ...map, walls }
}

/**
 * Número que serve como dimensão de mapa. `map.json` editado à mão, truncado
 * ou de versão futura chega aqui com `grid: -8`, `grid: 0` ou `width: "30"` —
 * o `??` de antes aceitava os três, e a geometria impossível entrava no editor
 * em silêncio (célula negativa, divisão por zero virando `Infinity`, número de
 * texto contaminando todo cálculo de mundo). O valor impossível é DESCARTADO,
 * não recusado: o resto do mapa (salas, portas, escadas) continua abrindo, que
 * é o oposto de "o arquivo sumiu".
 */
function positiveNumberOr(value: number | undefined, fallback: number): number {
  return typeof value === 'number' && Number.isFinite(value) && value > 0 ? value : fallback
}

/**
 * Lista de entidades do mapa: o que não é lista (`regions: "nenhuma"`) vira
 * lista vazia e item que não é objeto (`walls: [null]`) sai fora. Sem isto o
 * `.map()` logo abaixo estoura `TypeError: Cannot read properties of null`
 * cru na tela, que para o usuário é igual a ter perdido o mapa.
 */
function entityList<T>(value: T[] | undefined): T[] {
  if (!Array.isArray(value)) return []
  return value.filter((item) => item !== null && typeof item === 'object')
}

/**
 * OBJETO COM RÓTULO OU IMAGEM: rótulo e imagem do jogador só ficam na forma de
 * `propPlayerLook.ts`. Sem nenhum dos dois campos o objeto volta idêntico (o
 * round-trip do mapa antigo não ganha campo).
 */
function readPropPlayerLook(prop: Prop): Prop {
  if (!('playerLabel' in prop) && !('playerImage' in prop)) return prop
  const { playerLabel, playerImage, ...rest } = prop
  const lido: Prop = rest
  const label = propPlayerLabel(playerLabel)
  if (label !== undefined) lido.playerLabel = label
  const image = propPlayerImage(playerImage)
  if (image !== undefined) lido.playerImage = image
  return lido
}

/**
 * ITEM NO CHÃO (entrega 5): campo NOVO e OPCIONAL. Sem ele o objeto volta
 * idêntico; com ele, só na forma de `readPinItem` (nome, `livre` só `true`,
 * imagem só referência de mídia). Forma errada sai: o objeto fica, só deixa
 * de ser pegável — o `...p` não leva o valor cru até a tela do jogador.
 */
function readPropItem(doArquivo: Prop): Prop {
  // CAMADA DO OBJETO: torta sai e o objeto volta à camada padrão (`Prop.layer ?? 'objetos'`).
  const prop = semCamadaTorta(doArquivo)
  if (!('item' in prop) && !('marcaDoItem' in prop)) return prop
  const { item, marcaDoItem, ...rest } = prop
  const lido = readPinItem(item)
  if (lido === undefined) return rest
  // ESTRELA DO ITEM (17/11/2026): só a marca conhecida, e só com o item lido; o resto sai e o item volta à imagem.
  return marcaDoItem === 'estrela' ? { ...rest, item: lido, marcaDoItem } : { ...rest, item: lido }
}

/**
 * CAMADA DO TELHADO (`lib/camadas`): campo NOVO e OPCIONAL da sala, com a
 * mesma regra da `camada` das entidades. Torto sai e o telhado volta a Telhados.
 */
function roomRoofLayerFromFile(region: Region): Region {
  const room = region.room
  if (!room || typeof room !== 'object' || !('camadaDoTelhado' in room) || ehCamadaId(room.camadaDoTelhado)) return region
  const { camadaDoTelhado: cru, ...semCamada } = room
  // Fatia 7: id de camada livre do formato de antes vira o hexa dele (`idDeCamadaDoArquivo`).
  const camadaDoTelhado = idDeCamadaDoArquivo(cru)
  return { ...region, room: camadaDoTelhado === undefined ? semCamada : { ...semCamada, camadaDoTelhado } }
}

/**
 * CHAVE ABRE PORTA: o "Abre com" é campo NOVO e OPCIONAL. Ausente continua
 * ausente (o round-trip do mapa antigo não ganha campo); o que não é texto sai
 * — a porta continua trancada, só deixa de abrir com item.
 */
function doorKeyFromFile(door: DoorState): DoorState {
  if (!('abreCom' in door)) return door
  const abreCom = readDoorKey(door.abreCom)
  const { abreCom: _cru, ...semChave } = door
  return abreCom === undefined ? semChave : { ...semChave, abreCom }
}

/** VEÍCULO do disco (o corpo dele, V3, passa por `doMapFile/corpoDoArquivo.ts`): forma certa fica limpa; torta some e a ficha volta a ser comum. */
function tokenVehicleFromFile(token: Token): Token {
  if (!('veiculo' in token)) return token
  const veiculo = readTokenVehicle(token.veiculo)
  return veiculo === undefined ? withoutVehicleField(token) : { ...token, veiculo }
}

/**
 * Cadeado e olho (`lockedLayers`, `hiddenLayers`). Fatia 6: as duas listas
 * moram para TODA camada (13 padrão e livres), mas os ids novos só existem no
 * mapa v2 (`lib/camadas/estado.ts`). Mapa de antes: só as 9 de antes
 * (`LAYER_IDS`); 'chao' ali seria mudo (Chão segue Salas) e 'telhados' sumiria
 * para todos sem nunca ter sido escolhido. Mapa v2: todo id de camada
 * (`ehCamadaId`). O que não é id sai; os bons ficam como estão, na mesma
 * ordem (round-trip idêntico).
 */
function camadasDoArquivo(value: unknown, versao2: boolean): CamadaId[] {
  if (!Array.isArray(value)) return []
  if (!versao2) return value.filter(ehCamadaDeAntes)
  // Fatia 7: id de camada livre do formato de antes vira o hexa dele; o resto que não é id sai (sem repetir, até o teto).
  return idsDoArquivo(value)
}

/**
 * Alinhamento da grade à imagem de fundo (`types/map.ts:516`). Era o campo
 * ESQUECIDO desta função: `serializeMap` gravava, a leitura descartava, e todo
 * o trabalho de encaixar a grade nas casas da imagem morria ao reabrir. Só
 * `{ x, y }` finito conta — offset `NaN`/`Infinity` empurraria a grade para
 * fora de qualquer viewport, e "sem alinhamento" é o estado recuperável.
 */
function gridOffsetOrNone(value: MapData['gridOffset']): MapData['gridOffset'] {
  if (value === null || typeof value !== 'object') return undefined
  const { x, y } = value
  if (typeof x !== 'number' || !Number.isFinite(x)) return undefined
  if (typeof y !== 'number' || !Number.isFinite(y)) return undefined
  return { x, y }
}

/**
 * GRADE LEMBRA A ESCOLHA (`MapData.encaixeNaGrade`, 17/11/2026): campo NOVO e
 * OPCIONAL. Ausente continua ausente (o round-trip de mapa antigo sai
 * idêntico); o que não é objeto cai, e cada interruptor só liga com `true`.
 */
function encaixeDoArquivo(encaixe: MapData['encaixeNaGrade']): Pick<MapData, 'encaixeNaGrade'> {
  if (encaixe === null || typeof encaixe !== 'object') return {}
  return { encaixeNaGrade: { token: encaixe.token === true, wall: encaixe.wall === true, prop: encaixe.prop === true } }
}

/**
 * `RoomMeta.rotation` (girar sala) é campo NOVO. Ausente continua ausente —
 * é "nunca girada", e escrever `0` em toda sala de mapa antigo inventaria
 * campo que o arquivo não tinha. Número finito passa como veio. O resto
 * (texto, `null`, `NaN` de arquivo editado à mão) SAI em vez de virar ângulo:
 * o campo "Rotação" e a alça de girar fazem conta com ele, e um `NaN` levaria
 * a alça para fora da tela. A sala em si abre igual — o giro está nos pontos.
 */
function roomRotationFromFile(region: Region): Region {
  const room = region.room
  if (!room || typeof room !== 'object' || !('rotation' in room)) return region
  if (typeof room.rotation === 'number' && Number.isFinite(room.rotation)) return region
  const { rotation: _descartada, ...semAngulo } = room
  return { ...region, room: semAngulo }
}

/**
 * TEXTO DA SALA (`textoAoEntrar`, `notaDoMestre`) é campo NOVO e OPCIONAL.
 * Ausente continua ausente. Valor que não é texto (arquivo editado à mão,
 * versão futura) SAI: o texto de entrada vai para a tela do jogador, e um
 * objeto ali viraria "[object Object]" — ou coisa pior no recorte.
 */
function roomTextsFromFile(region: Region): Region {
  const room = region.room
  if (!room || typeof room !== 'object') return region
  const textoRuim = 'textoAoEntrar' in room && typeof room.textoAoEntrar !== 'string'
  const notaRuim = 'notaDoMestre' in room && typeof room.notaDoMestre !== 'string'
  if (!textoRuim && !notaRuim) return region
  const { textoAoEntrar, notaDoMestre, ...semTextos } = room
  // Só volta o campo que era texto: o ausente continua ausente, sem chave `undefined`.
  return {
    ...region,
    room: {
      ...semTextos,
      ...(typeof textoAoEntrar === 'string' ? { textoAoEntrar } : {}),
      ...(typeof notaDoMestre === 'string' ? { notaDoMestre } : {}),
    },
  }
}

/**
 * SALA ESCURA (`RoomMeta.dark`) é campo NOVO. Ausente continua ausente (sala
 * clara, como sempre); só `true` volta. O resto (texto, número, arquivo editado
 * à mão) SAI: a sala abre clara em vez de carregar um valor que o tipo não tem.
 */
function roomDarkFromFile(region: Region): Region {
  const room = region.room
  if (!room || typeof room !== 'object' || !('dark' in room) || room.dark === true) return region
  const { dark: _descartado, ...semEscuro } = room
  return { ...region, room: semEscuro }
}

/**
 * VER ATRAVÉS DAS PAREDES (`RoomMeta.dentroVeFora` / `foraVeDentro`) são
 * campos NOVOS, no mesmo critério da sala escura: só `true` volta. Qualquer
 * outro valor SAI, e a parede segura a visão como sempre segurou.
 */
function roomSeeThroughFromFile(region: Region): Region {
  const room = region.room
  if (!room || typeof room !== 'object') return region
  const tortoDentro = 'dentroVeFora' in room && room.dentroVeFora !== true
  const tortoFora = 'foraVeDentro' in room && room.foraVeDentro !== true
  if (!tortoDentro && !tortoFora) return region
  const { dentroVeFora, foraVeDentro, ...semVerAtraves } = room
  return {
    ...region,
    room: {
      ...semVerAtraves,
      ...(dentroVeFora === true ? { dentroVeFora } : {}),
      ...(foraVeDentro === true ? { foraVeDentro } : {}),
    },
  }
}

/** BILHETE NO LUGAR: `{ marcas }` só quando o arquivo trouxe o campo. */
function marcasDoArquivo(value: unknown): Pick<MapData, 'marcas'> {
  const marcas = lerMarcasDoArquivo(value)
  return marcas === undefined ? {} : { marcas }
}

/**
 * FACÇÃO da Sala (`RoomMeta.faccao`): campo NOVO e OPCIONAL. Ausente continua
 * ausente; texto volta no teto; o resto (número, objeto, texto em branco) SAI —
 * a legenda do filtro escreveria "[object Object]".
 */
function roomFaccaoFromFile(region: Region): Region {
  const room = region.room
  if (!room || typeof room !== 'object' || !('faccao' in room)) return region
  const faccao = lerFaccao(room.faccao)
  if (faccao === room.faccao) return region
  const { faccao: _descartada, ...semFaccao } = room
  return { ...region, room: faccao === undefined ? semFaccao : { ...semFaccao, faccao } }
}

/** `alerta` só entra no mapa quando o arquivo traz um dos três níveis: mapa de antes não ganha campo. */
function alertaField(raw: unknown): Pick<MapData, 'alerta'> {
  const alerta = lerAlerta(raw)
  return alerta === undefined ? {} : { alerta }
}

/**
 * "Raio de visão aqui" (`RoomMeta.raioDeVisao`) é campo NOVO e OPCIONAL.
 * Ausente continua ausente (vale o raio do jogador). Número finito e positivo
 * passa como veio; o resto (texto, `null`, zero, negativo) SAI em vez de virar
 * o raio de visão que o recorte do jogador usa (`lib/fogFilter.ts`).
 */
/** ESTILO DO TÍTULO — campo de plaquinha/tamanho/cor/orientação sem forma
 *  válida sai; o título volta ao visual de sempre naquele eixo. */
function roomLabelStyleFromFile(region: Region): Region {
  const room = region.room
  if (!room || typeof room !== 'object') return region
  return { ...region, room: sanitizeRoomLabelStyle(room) }
}

/** CHAMINÉ (`RoomMeta.chamine`, Meio-Termo) — campo NOVO e OPCIONAL: ausente
 *  continua ausente; só `true` volta, o resto SAI. */
function roomChamineFromFile(region: Region): Region {
  const room = region.room
  if (!room || typeof room !== 'object' || !('chamine' in room) || room.chamine === true) return region
  const { chamine: _torta, ...semChamine } = room
  return { ...region, room: semChamine }
}

/** GRADE DE PRISÃO (`Wall.grade`, Meio-Termo) — campo NOVO e OPCIONAL: ausente
 *  continua ausente; só `true` volta, o resto SAI. */
function gradeDoArquivo(wall: Wall): Wall {
  if (!('grade' in wall) || wall.grade === true) return wall
  const { grade: _torta, ...semGrade } = wall
  return semGrade
}

/** FEITIO DA PAREDE (`Wall.feitio`, Desenhado) — campo NOVO e OPCIONAL: ausente
 *  continua ausente (pedra); só `'linha'` volta, o resto SAI. */
function feitioDoArquivo(wall: Wall): Wall {
  if (!('feitio' in wall) || wall.feitio === 'linha') return wall
  const { feitio: _torto, ...semFeitio } = wall
  return semFeitio
}

/** PAREDE COM TEXTURA (`Wall.material`) — campo NOVO e OPCIONAL: ausente continua
 *  ausente (só linhas); só material do catálogo volta, o resto SAI. */
function materialDoArquivo(wall: Wall): Wall {
  if (!('material' in wall) || ehMaterialDaParede(wall.material)) return wall
  const { material: _torto, ...semMaterial } = wall
  return semMaterial
}

/** MODELO E COR DO TELHADO — campos NOVOS e OPCIONAIS: ausentes continuam
 *  ausentes (telha barro). Modelo fora de `MODELOS_DO_TETO` (telhas, madeira,
 *  palha desde a MT6) e cor que não é
 *  `#rrggbb` SAEM, em vez de chegar ao desenho do jogador. */
function roomRoofStyleFromFile(region: Region): Region {
  const room = region.room
  if (!room || typeof room !== 'object' || !('modeloDoTeto' in room || 'corDoTeto' in room)) return region
  const modeloOk = !('modeloDoTeto' in room) || MODELOS_DO_TETO.some((m) => m === room.modeloDoTeto)
  const corOk = !('corDoTeto' in room) || corDoTetoValida(room.corDoTeto)
  if (modeloOk && corOk) return region
  const { modeloDoTeto, corDoTeto, ...semEstilo } = room
  return { ...region, room: { ...semEstilo, ...(modeloOk ? { modeloDoTeto } : {}), ...(corOk ? { corDoTeto } : {}) } }
}

function roomVisionRadiusFromFile(region: Region): Region {
  const room = region.room
  if (!room || typeof room !== 'object' || !('raioDeVisao' in room)) return region
  const raio = room.raioDeVisao
  if (typeof raio === 'number' && Number.isFinite(raio) && raio > 0) return region
  const { raioDeVisao: _descartado, ...semRaio } = room
  return { ...region, room: semRaio }
}

/**
 * Porta lida do disco. `kind` virou obrigatório (porta antiga migra para
 * 'normal'). `secret` (porta secreta) é campo NOVO: só `true` volta; qualquer
 * outro valor sai do objeto, e a porta abre como porta comum — como sempre foi.
 * `opensFrom` (porta de um lado) é campo NOVO pelo mesmo critério: só
 * 'left'/'right' voltam; qualquer outro valor sai, e a porta abre dos dois lados.
 * `semEspiar` (porta que o jogador não espia) segue o `secret`: só `true`
 * volta; o resto sai, e a porta deixa espiar — como sempre foi.
 * Aberta E trancada (mapa salvo antes da regra) volta fechada (`closeIfLocked`):
 * o host já a tratava assim, e o jogador não pode vê-la aberta sem passar.
 * `animacao` (PORTA ANIMADA) é campo NOVO: só id na forma
 * `ID_DE_ANIMACAO_DE_PORTA` volta; o resto sai, e a porta troca de estado sem
 * animação. Id bem formado de animação que este app não tem fica (pode ser de
 * um pacote ainda não baixado) e desenha sem animação.
 * `cor` (COR DA PORTA) é campo NOVO: só `#rrggbb` volta, em minúscula; o resto
 * sai, e a porta abre no laranja de sempre.
 */
function doorFromFile(door: DoorState): DoorState {
  const { secret, opensFrom, porEstado, semEspiar, animacao, cor, fechadura, ...rest } = doorKeyFromFile(door)
  const corValida = normalizarCorDaPorta(cor)
  // FECHADURA: só a bem formada volta; a torta sai, e a porta volta a abrir só pelo mestre.
  const fechaduraValida = fechaduraLida(fechadura)
  // `door` vem de JSON.parse: o tipo declarado não garante o valor, por isso a checagem de runtime.
  const side: unknown = opensFrom
  const idDaAnimacao: unknown = animacao
  const withKind: DoorState = closeIfLocked({ ...rest, kind: rest.kind ?? 'normal' })
  // ESTADO DO MUNDO: regra torta some e a porta volta a ser a de sempre; ausente continua ausente.
  const regra = regraDoArquivo(porEstado, isEfeitoNaPorta)
  const withRule: DoorState = regra === undefined ? withKind : { ...withKind, porEstado: regra }
  const withSecret: DoorState = secret === true ? { ...withRule, secret: true } : withRule
  const withPeek: DoorState = semEspiar === true ? { ...withSecret, semEspiar: true } : withSecret
  const withAnimation: DoorState = idDeAnimacaoDePortaValido(idDaAnimacao) ? { ...withPeek, animacao: idDaAnimacao } : withPeek
  const withColor: DoorState = corValida === undefined ? withAnimation : { ...withAnimation, cor: corValida }
  const withLock: DoorState = fechaduraValida === undefined ? withColor : { ...withColor, fechadura: fechaduraValida }
  return side === 'left' || side === 'right' ? { ...withLock, opensFrom: side } : withLock
}

/** Zona oculta lida do disco: só a regra do ESTADO DO MUNDO passa por conferência; ausente continua ausente. */
function concealZoneFromFile(zone: ConcealZone): ConcealZone {
  if (!('porEstado' in zone)) return zone
  const { porEstado, ...rest } = zone
  const regra = regraDoArquivo(porEstado, isEfeitoNaZona)
  return regra === undefined ? rest : { ...rest, porEstado: regra }
}

/**
 * Luz lida do disco: os dois campos do ESTADO DO MUNDO, o `acesaEm` (Luz L3), o
 * `ritmo` e a `forma` passam por conferência. `apagada` só volta `true`; regra torta,
 * `acesaEm` torto (`lerAcesaEm`), ritmo torto (`lerRitmoDaLuz`) e forma torta
 * (`lerFormaDaLuz`) somem. Ausentes continuam ausentes.
 */
function lightFromFile(light: Light): Light {
  if (!('porEstado' in light) && !('apagada' in light) && !('acesaEm' in light) && !('ritmo' in light) && !('forma' in light)) return light
  const { porEstado, apagada, acesaEm, ritmo, forma, ...semConferir } = light
  const rest: Light = { ...semConferir, ...comRitmoOuNada(ritmo), ...comFormaOuNada(forma) }
  const regra = regraDoArquivo(porEstado, isEfeitoNaLuz)
  const withRule: Light = regra === undefined ? rest : { ...rest, porEstado: regra }
  const withState: Light = apagada === true ? { ...withRule, apagada: true } : withRule
  const periodos = lerAcesaEm(acesaEm)
  return periodos === undefined ? withState : { ...withState, acesaEm: periodos }
}

/** BOLSA do arquivo: ausente fica ausente; valor torto some (bolsa vazia) em vez de ir parar na tela. */
function bolsaDoArquivo(token: Token): Token {
  if (!('moedas' in token)) return token
  const moedas = readMoedas(token.moedas)
  if (moedas !== undefined) return { ...token, moedas }
  const { moedas: _torta, ...semBolsa } = token
  return semBolsa
}

/** `movement` só entra no mapa quando o arquivo traz regra válida: mapa de antes não ganha campo. */
function movementField(raw: unknown): Pick<MapData, 'movement'> {
  const movement = readMovementRules(raw)
  return movement === undefined ? {} : { movement }
}

/** Um objeto do arquivo: a mesma leitura para os do mapa e para os que o ESTADO DA SALA guarda (`Region.estadoDoInterior`). */
function lerObjetoDoArquivo(p: Prop): Prop {
  // TAPA A VISÃO (`tapaVisao`, construções de 12/11/2026): a mesma regra, só construção e só o que difere do padrão.
  // CONTEÚDO de baú, caixa e barril (15/11/2026): novo e opcional, lido depois do tipo do móvel (que decide se vale);
  // `abrivel` é campo de fio e sai (`lib/conteudoDoObjeto.ts`).
  // METÁLICO (`metalico`, L7g, `lib/metalDoMapa.ts`): novo e opcional, só o `true` fica.
  // BRILHO E SOM (0.6.41, `lib/brilhoESomDoObjeto.ts`): novos e opcionais, cor, número ou som que não vale sai.
  // CORTA A ÁGUA da comporta (14/12/2026, `lib/agua/comporta.ts`): novo e opcional, só na comporta.
  // ESTE É UM ALARME (R4.3 da rotina de NPC, `regras/vida/alarme.ts`): novo e opcional, torto sai.
  // CANHÃO QUE ATIRA (ideia 18, `regras/canhao.ts`): novo e opcional, torto sai e a peça volta a ser enfeite.
  // A AUTOMAÇÃO DOS ACIONÁVEIS (19/12/2026, `lib/doMapFile/automacaoDoArquivo.ts`): nova e opcional, torto sai e o resto fica.
  // O RALO QUE SUGA O GÁS (21/12/2026, `regras/ralo.ts`): novo e opcional, torto sai.
  // O QUE SE COLHE AQUI (25/12/2026, `regras/colheita/leitura.ts`): novo e opcional, torto sai e o resto fica; `colheNaTela` é campo de fio e sai.
  // DAQUI SE PILOTA (26/12/2026, `lib/veiculo/comando.ts`): novo e opcional, só o `true` fica.
  // ABRE E FECHA (26/12/2026, `regras/abreEFecha/`): novo e opcional, torto sai; `passagemNaTela` é campo de fio e sai.
  // O QUADRO DE INVESTIGAÇÃO E O EXTINTOR (29/12/2026, `lib/doMapFile/formato36.ts`): novos e opcionais, torto sai. A ALTURA DA MURALHA (31/12/2026, `regras/muralha/altura.ts`): igual.
  return lerAlturaDaMuralha(lerPecasDoFormato36(objetoDoFormato8(movelComPlantaDoArquivo(comAutomacaoDoArquivo(comGatilhoDoArquivo(lerRegrasDaPeca(lerRaloDoArquivo(lerColheitaDoArquivo(lerComando(lerCanhaoDoArquivo(lerAlarmeDoArquivo(lerCortaAguaDoArquivo(lerBrilhoESom(lerMetalico(propComConteudoDoArquivo(lerTapaVisao(lerBarraPassagem(propMobiliaFromFile(readPropItem(readPropPlayerLook({ ...p, linkedMapPath: p.linkedMapPath ?? null })))))))))))))))))))))
}

function deserializeMapFields(json: string): MapData {
  let parsed: Partial<MapData>
  try {
    parsed = JSON.parse(json) as Partial<MapData>
  } catch (error) {
    throw new Error(`map.json inválido: JSON malformado (${(error as Error).message})`)
  }

  if (!parsed || typeof parsed !== 'object' || typeof parsed.id !== 'string') {
    throw new Error('map.json inválido: campo "id" ausente ou não é string')
  }

  // A chave antiga `confronto` (modo de vez, retirado na batalha B4) é ignorada: o mapa
  // abre igual ao mapa sem ela e a chave some no próximo salvamento.
  // PERIGO QUE SE ALASTRA: campo opcional — ausente continua ausente, torto some (`perigosFromFile`).
  const perigos = perigosFromFile(parsed.perigos)
  // TRENS (28/12/2026): campo opcional, grava o formato 29; o trem de linha que não abriu sai com ela.
  const linhas = trilhosDoArquivo(parsed.trilhos)
  const trens = trensDoArquivo(parsed.trens, linhas.trilhos)

  return {
    ...(perigos === undefined ? {} : { perigos }),
    id: parsed.id,
    name: typeof parsed.name === 'string' ? parsed.name : 'Mapa sem título',
    width: positiveNumberOr(parsed.width, 30),
    height: positiveNumberOr(parsed.height, 20),
    grid: positiveNumberOr(parsed.grid, 64),
    // NOVO — o alinhamento da grade à imagem volta do disco em vez de morrer
    // calado a cada "Salvar + Abrir" (ver `gridOffsetOrNone` acima).
    gridOffset: gridOffsetOrNone(parsed.gridOffset),
    gridShape: parsed.gridShape ?? 'square',
    showGrid: parsed.showGrid ?? true,
    // NOVO — valores = cópia literal dos hardcodes de drawGrid.ts:4 / drawHexGrid.ts:4
    gridSettings: parsed.gridSettings ?? {
      color: '#4a4a4a', opacity: 1, lineWidth: 1, lineStyle: 'solid',
    },
    background: parsed.background ?? { type: 'color', src: '#2b2b2b' },
    // MUDA de cru para .map(): DoorState ganhou campo obrigatório.
    // wallKind ausente fica undefined de propósito (=== 'exterior').
    // CAMADA (`lib/camadas`): em TODA entidade abaixo, `camada` torta perde a
    // chave (`semCamadaTorta`); ausente continua ausente.
    // GRADE DE PRISÃO (`Wall.grade`, Meio-Termo): só `true` volta (`gradeDoArquivo`).
    // FEITIO (`Wall.feitio`, Desenhado): só `'linha'` volta (`feitioDoArquivo`).
    // MATERIAL (`Wall.material`): só o do catálogo volta (`materialDoArquivo`).
    // A PLANTA DA CASA (`Wall.planta`, `Region.planta`, `Prop.planta`): marca torta sai, a peça fica (`doMapFile/marcasDaPlanta.ts`).
    // FORMATO 8 (22/12/2026, `doMapFile/camposDoFormato8.ts`): os campos novos da parede, da sala, da ficha, do objeto e da cena.
    walls: entityList(parsed.walls).map((w) => paredeCurvaDoArquivo(paredeComPlantaDoArquivo(semCamadaTorta(materialDoArquivo(feitioDoArquivo(gradeDoArquivo(paredeDoFormato8({
      ...w,
      door: w.door ? doorFromFile(w.door) : null,
    })))))))),
    lights: entityList(parsed.lights).map(lightFromFile).map(semCamadaTorta),
    // inalterado — `room` ausente fica undefined (região comum); o ângulo do
    // giro da sala passa como veio, desde que seja número (`roomRotationFromFile`)
    // SOM PELA PORTA (`regras/somPelaPorta.ts`): som de sala torto some e a sala fica calada.
    regions: entityList(parsed.regions).map((r) =>
      salaDoFormato8(salaComTelhadoDoArquivo(salaComPredioDoArquivo(salaComPlantaDoArquivo(lerSomDaSalaDoArquivo(semCamadaTorta(roomChamineFromFile(roomRoofLayerFromFile(roomRoofStyleFromFile(roomLabelStyleFromFile(roomVisionRadiusFromFile(roomFaccaoFromFile(roomSeeThroughFromFile(roomDarkFromFile(roomTextsFromFile(roomRotationFromFile({ ...r, fillColor: r.fillColor ?? '#3a7ad0', fillPattern: r.fillPattern ?? 'solid' }))))))))))))))), lerObjetoDoArquivo),
    ),
    // MUDA de cru para .map(): Token.image é obrigatório.
    // `imageData` (a cópia embutida que viaja até o jogador) NÃO ganha linha
    // aqui, de propósito: é campo opcional com `undefined === null` documentado
    // em types/map.ts, mesmo padrão de rotation/locked/hidden/wallKind. Mapa
    // salvo antes do campo existir abre igual, e escrever `?? null` quebraria a
    // promessa que mapFile.test.ts cobra — round-trip que preserva o mapa
    // EXATAMENTE, sem inventar campo que o arquivo não tinha.
    // MOCHILA (item pegável) é campo NOVO e OPCIONAL: ausente continua
    // ausente (mochila vazia). Item fora da forma sai; lista que sobra vazia
    // some — o `...t` copiaria o valor cru, por isso a linha.
    // `publicName` ("Nome para os jogadores"): mesma mão única de `soChegada`
    // — texto e null ficam, valor torto some e a ficha volta a "O mesmo".
    // `contrato` (ajudante contratado) é campo de FIO: o acordo mora na sessão
    // do host. Arquivo que o traga (editado à mão) perde o campo na leitura.
    // `emprestada` (NPC emprestado) também é marca de FIO: mesma limpeza.
    // `rotina` (ROTINA DO NPC): rotina torta some e a ficha volta a ser a de sempre; ausente continua ausente.
    // VEÍCULO (`veiculo`): mesmo tratamento da mochila — ausente continua
    // ausente, forma torta some e a ficha volta a ser comum (`readTokenVehicle`).
    // BOLSA (moedas e troca) segue a mesma mão única: ausente continua
    // ausente; só inteiro positivo até o teto fica (`readMoedas`).
    tokens: entityList(parsed.tokens).map((fichaDoArquivo) => {
      // FALA da patrulha só existe enquanto a ficha espera no ponto; salva no
      // meio de uma fala, o mapa reaberto (patrulha parada) não a mostra. `falaPor` (a causa da fala do guarda) sai com ela. `noTunel` (quem vai no trem pelo túnel) fica enquanto o trem existir (`semMarcaDeOutroTrem`): sem ela, ele partiria sem quem o mapa salvou lá dentro.
      // `aBordo`, `embarcavel` e `passoDoBarco` (VEÍCULO na tela do jogador) são marcas de FIO: arquivo que as traga as perde.
      // `pino` (cor do pino no MAPA DE CONTINENTE, na tela do jogador) idem.
      // `fotoDaForma` (MUDAR FICHA na tela do jogador) idem: a imagem da forma só o recorte escreve.
      const { fala: _falaDaRonda, falaPor: _causaDaFala, aBordo: _aBordo, embarcavel: _embarcavel, passoDoBarco: _passoDoBarco, pino: _pino, fotoDaForma: _fotoDaForma, ...t } = semMarcaDeOutroTrem(semCamadaTorta(fichaDoArquivo), trens)
      // AURA e MUDAR FICHA (`aura`, `formaVisivel`): ausentes continuam ausentes; tortas somem e a ficha abre sem aura, na imagem base.
      // VIDA (rotina de NPC, R0.1) e CENSO (Cidade viva, V4): leitor tolerante, ausente continua ausente (`doMapFile/vidaDoArquivo.ts`).
      const lido = fichaDoFormato8(fichaComCensoDoArquivo(fichaComVidaDoArquivo(fichaComFormaDoArquivo(fichaComAuraDoArquivo(tokenVehicleFromFile(fichaComRotinaDoArquivo(withoutLentMark(withoutContract(tokenPublicNameFromFile(fichaComCorpoDoArquivo({ ...t, image: t.image ?? null }, lerObjetoDoArquivo)))))))))))
      const comBolsa = bolsaDoArquivo(lido)
      if (!('mochila' in t)) return comBolsa
      const mochila = readCarriedItems(t.mochila)
      if (mochila !== undefined) return { ...comBolsa, mochila }
      const { mochila: _descartada, ...semMochila } = comBolsa
      return semMochila
    }),
    // Prop.layer ausente fica undefined. MOBÍLIA: `mobilia` ausente continua
    // ausente; tipo fora do catálogo some e o objeto fica (`propMobiliaFromFile`).
    // A aparência do móvel (`mobiliaPreenchido`, `mobiliaCor`, `mobiliaCorDaLinha`)
    // é nova e opcional: ausente abre como sempre; cor que não seja `#rrggbb`/`#rgb`
    // some, e objeto sem tipo de móvel perde os três campos. A VISTA (`mobiliaVista`)
    // idem: só `'lado'` num tipo com vista (cadeira, baú) fica; o resto some e o
    // móvel abre de frente.
    // OBJETO COM RÓTULO OU IMAGEM: os dois campos são novos e opcionais —
    // ausente continua ausente. Presente, só na forma de `propPlayerLook.ts`
    // (rótulo curto, imagem em data URL); o resto sai em vez de ir parar na
    // tela do jogador.
    // BARRA A PASSAGEM (`barraPassagem`): novo e opcional, ausente continua
    // ausente. Só booleano que difere do padrão do tipo fica (`lerBarraPassagem`,
    // depois do tipo e do item, que decidem o padrão). O resto está em `lerObjetoDoArquivo`.
    props: entityList(parsed.props).map(lerObjetoDoArquivo),
    // TRANSIÇÃO ESPECIAL da escada: mesma regra do pino de viagem.
    // ESCADA COM MATERIAL (16/11/2026): material, tom ou feitio que esta versão não conhece caem fora (a escada sai como linha).
    stairs: entityList(parsed.stairs).map((s) => limparMaterialDaEscada(semCamadaTorta({ ...s, transicao: parseTransicao(s.transicao) }))),
    // MUDA de cru para .map(): PONTO DE MAIOR RISCO DE TODA A MIGRAÇÃO.
    // 0.5/0 é o alpha que drawDrawings.ts:50 já aplicava (filled ? 0.5 : 0);
    // sem esta linha, alpha: undefined vira 1 no Pixi e TODO círculo
    // preenchido de mapa salvo muda de aparência ao abrir.
    // PONTOS-CHAVE (alças do traço e do polígono, `lib/pontosChave.ts`): campo
    // novo e opcional; o que não é lista de inteiros sai na leitura.
    // PAREDES AO REDOR (`Drawing.paredes`, `lib/paredesPresas.ts`): campo novo
    // e opcional; torto sai, e texto e caminho o perdem.
    // MATO DA BEIRA (24/12/2026): só o do caminho; torto sai, e ele segue a cena.
    drawings: entityList(parsed.drawings).map((d) =>
      semCamadaTorta(paredesDoDesenhoDoArquivo(pontosChaveDoArquivo(d.kind === 'circle' && d.fillAlpha === undefined ? { ...d, fillAlpha: d.filled ? 0.5 : 0 } : d.kind === 'path' ? comMatoLido(d) : d))),
    ),
    // MUDA de cru para .map(): `FloorPiece.fillColor` (cor própria do caminho)
    // é campo NOVO. O default dele é a AUSÊNCIA — peça sem cor própria usa
    // `floorStyle.fillColor`, que é exatamente como todo mapa salvo antes deste
    // campo se desenhava. Valor que não é string (arquivo editado à mão, versão
    // futura) é descartado em vez de recusado: `new Color(...)` com lixo dentro
    // estouraria no render e levaria o mapa inteiro junto.
    // `FloorPiece.nome` (camadas do pincel, 03/10/2026): mesma regra. Ausente
    // = nome automático ("Camada 1"); nome que não é texto sai do arquivo.
    // TERRENO (CHÃO E CAMINHO, 12/11/2026): `material`, `borda`, `soPintura` e
    // o `suave` do corredor são novos e opcionais; ausentes continuam ausentes
    // (a peça Lisa de sempre). Torto sai em vez de ir para a tela (`terrenoDoArquivo`).
    floor: entityList(parsed.floor).map(semCamadaTorta).map((f) => {
      const comCor = terrenoDoArquivo(typeof f.fillColor === 'string' ? f : { ...f, fillColor: undefined })
      if (comCor.nome === undefined || typeof comCor.nome === 'string') return comCor
      const semNome = { ...comCor }
      delete semNome.nome
      return semNome
    }),
    floorStyle: parsed.floorStyle ?? { ...LEGACY_FLOOR_STYLE },
    lines: entityList(parsed.lines).map(semCamadaTorta),
    markers: entityList(parsed.markers).map(semCamadaTorta),
    concealZones: entityList(parsed.concealZones).map(concealZoneFromFile),
    // NOVO — pinos de ponto de interesse. Mapa salvo antes deste campo existir
    // abre sem nenhum pino; pino gravado por uma versão futura sem `kind` ou
    // sem `description` volta como "!" mudo em vez de derrubar o desenho.
    // `icon` é campo NOVO e OPCIONAL: o default é a AUSÊNCIA, que desenha o
    // pino de hoje. Símbolo desconhecido (arquivo editado à mão, versão
    // futura) volta como ausente em vez de derrubar `PIN_SYMBOLS[icon]` no
    // render e levar o mapa inteiro junto — mesma regra de `FloorPiece.fillColor`.
    //
    // `destino` é campo NOVO do pino de viagem. Ausente continua ausente, que
    // já é "sem destino" — escrever `null` em todo pino de mapa antigo
    // inventaria campo que o arquivo não tinha. Presente, só a forma certa
    // (`{ sceneId, pinId }` com os dois textos) vira destino; o resto volta
    // `null` em vez de levar o clique do mestre para uma cena que não existe.
    // `kind: 'viagem'` é o terceiro tipo: sem ele na lista, todo pino de
    // viagem voltaria do disco como "!".
    // CABINE CONTÍNUA: campo NOVO e OPCIONAL. `pinWithCabin` tira a chave
    // quando o valor cru não é um id (o `...p` copiaria o lixo), então mapa de
    // antes abre sem o campo e cabine quebrada vira "pino sem cabine".
    pins: entityList(parsed.pins).map(semNotaDoMestre).map(semCamadaTorta).map(lerPinoDoArquivo),
    // BILHETE NO LUGAR: campo NOVO e OPCIONAL. Ausente continua ausente (sem a
    // chave, nem `undefined`): o round-trip de mapa antigo sai idêntico. Marca
    // torta cai sozinha e as boas ficam (`lerMarcasDoArquivo`).
    ...marcasDoArquivo(parsed.marcas),
    // DESAFIOS: campo NOVO e OPCIONAL (ausente continua ausente). O pino ▷ de
    // mapa antigo vira desafio logo depois, em `deserializeMap`.
    ...desafiosDoArquivo(parsed.desafios),
    // DOCUMENTOS NO CHÃO: campo NOVO e OPCIONAL (ausente continua ausente). O `papeisNoChao`
    // é campo de FIO, só do recorte do jogador: o arquivo que o traga o perde (não há linha para ele).
    ...documentosDoArquivo(parsed.documentos),
    // ARMADILHAS > Jumpscare: só o `true` (o mestre desligou) é gravado; o resto é o padrão, ligado.
    ...(parsed.semJumpscare === true ? { semJumpscare: true as const } : {}),
    // GRADE LEMBRA A ESCOLHA: os interruptores de "Grudar … na grade" deste mapa (ausente continua ausente).
    ...encaixeDoArquivo(parsed.encaixeNaGrade),
    // GRUPOS SALVOS (Ctrl+G): leitura tolerante, o que não é grupo sai calado (`lib/gruposSalvos.ts`).
    ...gruposDoArquivo(parsed.grupos),
    // GENTE DE FUNDO (R0.1): as áreas, pelo leitor tolerante; ausente continua ausente (`doMapFile/vidaDoArquivo.ts`).
    ...genteDoArquivo(parsed.gente),
    ...moradiaDoArquivo(parsed.moradia), // QUEM MORA ONDE: as casas e as lojas (`doMapFile/moradiaDoArquivo.ts`); ausente continua ausente.
    ...eventosNoMapaDoArquivo(parsed, (props) => entityList(props).map(lerObjetoDoArquivo)), // A FEIRA E A FESTA: quais objetos cada uma pôs, e a arrumação guardada; ausente continua ausente.
    ...cassinoDoArquivo(parsed.cassino), // O CASSINO: as fichas de cada um e o prêmio que cresce (`doMapFile/cassinoDoArquivo.ts`); ausente continua ausente.
    ...vidaDaCenaDoArquivo(parsed.vidaDaCena),
    ...epocaDoArquivo(parsed.epoca), // A ÉPOCA DA CENA: ausente continua ausente.
    ...prediosDoArquivo(parsed.predios), // PRÉDIOS (Cidade viva, A0): os efeitos; o prédio da sala vem em `regions` (`doMapFile/predioDoArquivo.ts`).
    frame: parsed.frame ?? null,
    fog: parsed.fog ?? { mode: 'none', revealed: [] },
    hiddenLayers: camadasDoArquivo(parsed.hiddenLayers, lerVersaoDasCamadas(parsed.versaoDasCamadas) === 2),
    // NOVO (Onda 4, Frente D) — mesmo padrão de hiddenLayers acima: mapa
    // salvo antes deste campo existir abre com nada travado.
    lockedLayers: camadasDoArquivo(parsed.lockedLayers, lerVersaoDasCamadas(parsed.versaoDasCamadas) === 2),
    // CAMADAS (fase 3): campos NOVOS e OPCIONAIS. Ausente continua ausente; torto sai (`lib/camadas/arquivo.ts`).
    ...ocultasDoJogadorDoArquivo(parsed.ocultasDoJogador),
    ...opacidadesDoArquivo(parsed.opacidadeDasCamadas),
    ...versaoDasCamadasDoArquivo(parsed.versaoDasCamadas),
    scale: parsed.scale ?? { unitsPerCell: 5, unit: 'ft', precision: 0 },
    // depende do gridShape JÁ RESOLVIDO, não do literal cru — senão mapa hex
    // antigo sem gridShape salvo cairia em 'chessboard' por engano
    measurementMode:
      parsed.measurementMode ?? ((parsed.gridShape ?? 'square') === 'hex' ? 'hex' : 'chessboard'),
    // NOVO — "Visão nesta cena". Ausente continua ausente (o raio de sempre);
    // valor torto volta ausente em vez de virar raio zero (`lib/sceneVision.ts`).
    visionCells: readSceneVisionCells(parsed.visionCells),
    // NOVO — "Cena escura". Só `true` escurece; ausente ou torto volta ausente (cena clara).
    dark: parsed.dark === true ? true : undefined,
    // "Fora do Chão": campo NOVO e OPCIONAL. Só 'free' e 'blocked' voltam; ausente
    // (ou torto) abre SEM o campo, que é bloqueado: a cena de sempre (`lib/offFloor.ts`).
    ...offFloorField(parsed.offFloor),
    // "Rostos só de perto": campo NOVO e OPCIONAL. Só inteiro de 1 a 99 volta;
    // o resto (texto, fração, arquivo editado à mão) volta AUSENTE — a cena de
    // sempre, com o rosto de todo mundo à vista.
    faceRangeCells: faceRangeCellsOrNull(parsed.faceRangeCells) ?? undefined,
    // "Tamanho da ficha ao entrar": campo NOVO e OPCIONAL. Volta o número de casas (0,25 a 6, fora disso o
    // limite mais perto); ausente (ou torto) abre SEM o campo — "Não mudar", a cena de sempre (`lib/tamanhoAoEntrar.ts`).
    ...tamanhoAoEntrarField(parsed.tamanhoDaFichaAoEntrar),
    ownerId: parsed.ownerId ?? null,
    scenarioLink: parsed.scenarioLink ?? null,
    // MOVIMENTO CONTADO: campo NOVO e OPCIONAL. Mapa de antes (ou com lixo
    // editado à mão) abre livre e sem o campo — ver `readMovementRules`.
    ...movementField(parsed.movement),
    // ZONA DE PERIGO: campo NOVO e OPCIONAL, mesmo padrão de `movement`. Mapa
    // de antes (ou lixo editado à mão) abre sem o campo — ver `readHazards`.
    ...hazardsField(parsed.hazards),
    // GATILHO DE ÁREA: campo NOVO e OPCIONAL, mesmo padrão de `hazards` — ver `readAreaTriggers`.
    ...areaTriggersField(parsed.gatilhos),
    // MAPA-MUNDI: campo NOVO e OPCIONAL. Só `true` vale; o resto (arquivo
    // editado à mão) abre como cena comum, sem o campo.
    ...(parsed.worldMap === true ? { worldMap: true } : {}),
    // TIPO DE MAPA "Continente": campo NOVO e OPCIONAL, mesmo padrão de
    // `worldMap`. A caravana virou chave DENTRO do Continente, então o mapa
    // salvo como mapa-mundi (antes do Continente existir) abre Continente com
    // a caravana ligada.
    ...(parsed.continente === true || parsed.worldMap === true ? { continente: true } : {}),
    // RELEVO: campo NOVO e OPCIONAL. Só booleano vale; ausente (ou torto) abre
    // sem o campo e segue o padrão do tipo de mapa (`lib/relevo.ts`).
    ...(typeof parsed.relevo === 'boolean' ? { relevo: parsed.relevo } : {}),
    // NOMES DOS LUGARES: o mesmo molde do relevo (`lib/nomesDosLugares.ts`).
    ...(typeof parsed.nomesDosLugares === 'boolean' ? { nomesDosLugares: parsed.nomesDosLugares } : {}),
    // NUVENS: o mesmo molde do relevo (`lib/nuvens.ts`).
    ...(typeof parsed.nuvens === 'boolean' ? { nuvens: parsed.nuvens } : {}),
    // CLICAR PARA ANDAR: o mesmo molde do relevo; ausente = ligado (`lib/cliqueParaAndar.ts`).
    ...(typeof parsed.cliqueParaAndar === 'boolean' ? { cliqueParaAndar: parsed.cliqueParaAndar } : {}),
    // PENHASCO: campo NOVO e OPCIONAL. Risco torto sai, lista vazia abre sem o campo (`lerPenhascos`).
    ...penhascosDoArquivo(parsed.penhascos),
    // BARRANCO: campo NOVO e OPCIONAL. Item torto sai; vazio abre sem o campo (`lerBarranco`).
    ...barrancoDoArquivo(parsed.barranco),
    // ABISMO: campo NOVO e OPCIONAL. Item torto sai; vazio abre sem o campo (`lerAbismos`).
    ...abismosDoArquivo(parsed.abismos),
    // ABISMO POR PINCEL: campo NOVO e OPCIONAL. Quadrado torto sai; vazio abre sem o campo (`lerAbismoPintado`).
    ...abismoPintadoDoArquivo(parsed.abismoPintado),
    // TEXTURAS: campos NOVOS e OPCIONAIS. Passo torto sai; lista vazia abre sem o campo (`lerTexturas`).
    ...texturasDoArquivo(parsed.texturas, parsed.texturasImportadas),
    // CARIMBOS: campos NOVOS e OPCIONAIS. Objeto torto sai; lista vazia abre sem o campo (`lerCarimbos`).
    ...carimbosDoArquivo(parsed.carimbos, parsed.carimbosImportados),
    // POÇAS DE LÍQUIDO (14/12/2026): campo opcional, mapa sem ele abre igual.
    ...pocasDoArquivo(parsed.pocas),
    // PLATAFORMAS (mecânica 3b, 16/12/2026): campo opcional, mapa sem ele abre igual; a viagem em curso nunca vem do arquivo.
    ...plataformasDoArquivo(parsed.plataformas),
    // A VISTA DO JOGADOR (16/12/2026): retrato do prédio, lado de fora e aberturas; opcionais, mapa sem eles abre igual.
    ...vistaDoArquivo(parsed.retrato, parsed.ladoDeFora, parsed.aberturas),
    // GÁS PINTADO (15/12/2026): campo opcional, grava o formato 4; mapa sem ele abre igual.
    ...gasDoArquivo(parsed.gas),
    // RASTROS (16/12/2026): campo opcional, grava o formato 5; mapa sem ele abre igual (as marcas nunca vão ao arquivo).
    ...rastrosDoArquivo(parsed.rastros),
    // TRILHOS (28/12/2026): campo opcional, grava o formato 24; mapa sem ele abre igual.
    ...linhas,
    ...trens,
    ...estacoesDoArquivo(parsed.estacoes, linhas.trilhos),
    ...cidadeDoArquivo(parsed.cidade), ...lugaresDoArquivo(parsed.lugares), ...basesDoArquivo(parsed.basesDaMarinha), ...pinosDoMapaDoArquivo(parsed.pinosDoMapa, parsed.trilhasDePinos), ...cavernaDoArquivo(parsed.cavernas), ...alturasDoArquivo(parsed.alturas, parsed.aguas),
    // NEBLINA: campos NOVOS e OPCIONAIS. Chave ou passo torto sai; ausente = sem neblina (`lib/neblina.ts`).
    ...neblinaDoArquivo(parsed.neblina, parsed.neblinaPintada),
    // PARTÍCULAS: campo NOVO e OPCIONAL. Quantidade torta sai; ausente = sem partículas (`lib/particulasDaCena.ts`).
    // AMBIENTE: campos NOVOS e OPCIONAIS; as `particulas` de antes viram a chave de fumaça e brasas e voltam derivadas dela (`lib/ambiente.ts`).
    ...ambienteDoArquivo(parsed.ambiente, parsed.ambientePintado, parsed.particulas),
    // ÁGUA: campo NOVO e OPCIONAL. Água torta sai; vazia abre sem o campo; o recorte do jogador nunca vem do arquivo (`lib/agua/dados.ts`).
    ...comOSomDoArquivo(aguasDoArquivo(parsed.aguas), parsed.aguas),
    // GUARDA DO FORMATO (08/12/2026): só o número maior que o conhecido fica, para o aviso ao abrir (`lib/versaoDoFormato.ts`).
    ...versaoDoFormatoDoArquivo(parsed.versaoDoFormato),
    // TEXTO DE CHEGADA: campo NOVO e OPCIONAL. Texto vazio ou o que não é texto (editado à mão) abre sem o campo — ver `readArrivalText`.
    ...arrivalTextField(parsed.textoChegada),
    // RELÓGIO DA CAMPANHA: campo NOVO e OPCIONAL, mesmo padrão de `worldMap`.
    ...(parsed.externa === true ? { externa: true } : {}),
    // DIA/TARDE/NOITE: campo NOVO e OPCIONAL. 'manha' antigo abre como 'dia';
    // valor torto abre sem o campo, e o resto do mapa abre igual (`lerPeriodo`).
    ...periodoFixoField(parsed.periodoFixo),
    // Tinta de ambiente e visão por período: campos NOVOS e OPCIONAIS; parte torta sai (`lib/periodo.ts`).
    ...ambienteEVisaoPorPeriodoFields(parsed.ambientePorPeriodo, parsed.visaoPorPeriodo),
    // TEMA DO AMBIENTE: campos NOVOS e OPCIONAIS. Tema torto ou Normal abre sem o campo; piso torto sai (`lib/temasDoAmbiente.ts`).
    ...temasDoArquivo(parsed.tema, parsed.temasDosPisos),
    // VISTA DOS MÓVEIS (Meio-Termo): campo NOVO e OPCIONAL. Só `'tres-quartos'`
    // volta; o resto abre "de cima", sem o campo (`lerVistaDosMoveis`).
    ...vistaDosMoveisField(parsed.vistaDosMoveis),
    // MANCHAS DO CHÃO (Meio-Termo): campo NOVO e OPCIONAL, mesmo padrão de
    // `worldMap`. Só `true` vale; ausente (ou torto) abre sem manchas.
    ...(parsed.manchasDoChao === true ? { manchasDoChao: true } : {}),
    // FORMATO 8 (22/12/2026): sombras, luz viva, bordas, coberturas, visual das fichas, golpes, fundo e efeitos de condição.
    ...camposNovosDoMapa(parsed),
    // TERRENO ALTO: campo NOVO e OPCIONAL. Só 'baixa'/'alta' de piso válido voltam;
    // ausente (ou torto) abre com todo piso na média, sem o campo (`alturasDosPisosDoArquivo`).
    ...alturasDosPisosField(alturasDosPisosDoArquivo(parsed.alturaDosPisos)),
    // ESTILO DO MAPA: campo NOVO e OPCIONAL. Só 'simples' e 'desenhado' voltam;
    // ausente (ou torto) abre no Atual, sem o campo (`lib/estiloDoMapa.ts`).
    ...(parsed.estiloVisual === 'simples' || parsed.estiloVisual === 'desenhado' ? { estiloVisual: parsed.estiloVisual } : {}),
    // MAPA POR ANDARES: campo NOVO e OPCIONAL. Forma torta abre como cena comum — ver `readSceneFloor`.
    ...sceneFloorField(parsed.andar),
    // NÍVEL DE ALERTA: campo NOVO e OPCIONAL, mesmo padrão de `movement`.
    ...alertaField(parsed.alerta),
    // ESTEIRA: campo NOVO e OPCIONAL, mesmo padrão de `hazards` — ver `readConveyors`.
    ...conveyorsField(parsed.conveyors),
  }
}

/** `offFloor` só entra no mapa quando o arquivo traz um dos dois valores: mapa de antes não ganha campo. */
function offFloorField(raw: unknown): Pick<MapData, 'offFloor'> {
  const offFloor = readOffFloor(raw)
  return offFloor === undefined ? {} : { offFloor }
}

/** `tamanhoDaFichaAoEntrar` só entra no mapa quando o arquivo traz um tamanho (`lerTamanhoAoEntrar`): mapa de antes não ganha campo. */
function tamanhoAoEntrarField(raw: unknown): Pick<MapData, 'tamanhoDaFichaAoEntrar'> {
  const tamanhoDaFichaAoEntrar = lerTamanhoAoEntrar(raw)
  return tamanhoDaFichaAoEntrar === undefined ? {} : { tamanhoDaFichaAoEntrar }
}

/** `textoChegada` só entra no mapa quando o arquivo traz texto: mapa de antes não ganha campo. */
function arrivalTextField(raw: unknown): Pick<MapData, 'textoChegada'> {
  const textoChegada = readArrivalText(raw)
  return textoChegada === undefined ? {} : { textoChegada }
}

/** `vistaDosMoveis` só entra no mapa quando o arquivo traz a vista 3/4: mapa de antes não ganha campo. */
function vistaDosMoveisField(raw: unknown): Pick<MapData, 'vistaDosMoveis'> {
  const vistaDosMoveis = lerVistaDosMoveis(raw)
  return vistaDosMoveis === undefined ? {} : { vistaDosMoveis }
}

/** `periodoFixo` só entra no mapa quando o arquivo traz um período: mapa de antes não ganha campo. */
function periodoFixoField(raw: unknown): Pick<MapData, 'periodoFixo'> {
  const periodoFixo = lerPeriodo(raw)
  return periodoFixo === undefined ? {} : { periodoFixo }
}

/** DIA/TARDE/NOITE: cada campo só entra com alguma parte lida — mapa de antes não ganha chave. */
function ambienteEVisaoPorPeriodoFields(ambiente: unknown, visao: unknown): Pick<MapData, 'ambientePorPeriodo' | 'visaoPorPeriodo'> {
  const ambientePorPeriodo = lerAmbientePorPeriodo(ambiente)
  const visaoPorPeriodo = lerVisaoPorPeriodo(visao)
  return {
    ...(ambientePorPeriodo === undefined ? {} : { ambientePorPeriodo }),
    ...(visaoPorPeriodo === undefined ? {} : { visaoPorPeriodo }),
  }
}

/** `andar` só entra no mapa quando o arquivo traz prédio e rótulo válidos: mapa de antes não ganha campo. */
function sceneFloorField(raw: unknown): Pick<MapData, 'andar'> {
  const andar = readSceneFloor(raw)
  return andar === undefined ? {} : { andar }
}

/** `conveyors` só entra no mapa quando o arquivo traz esteira válida: mapa de antes não ganha campo. */
function conveyorsField(raw: unknown): Pick<MapData, 'conveyors'> {
  const conveyors = readConveyors(raw)
  return conveyors === undefined ? {} : { conveyors }
}

/** `hazards` só entra no mapa quando o arquivo traz zona válida: mapa de antes não ganha campo. */
function hazardsField(raw: unknown): Pick<MapData, 'hazards'> {
  const hazards = readHazards(raw)
  return hazards === undefined ? {} : { hazards }
}

/** `gatilhos` só entra no mapa quando o arquivo traz gatilho válido: mapa de antes não ganha campo. */
function areaTriggersField(raw: unknown): Pick<MapData, 'gatilhos'> {
  const gatilhos = readAreaTriggers(raw)
  return gatilhos === undefined ? {} : { gatilhos }
}

/**
 * AMBIENTE (`lib/ambiente.ts`): cada campo só entra quando lido. As `particulas` de antes (fumaça e
 * brasas da Luz da cena) migram para a chave do Ambiente e voltam DERIVADAS dela, na mesma
 * quantidade: o app de antes continua lendo, e as partículas dos fogos continuam como eram.
 */
function ambienteDoArquivo(chave: unknown, pintado: unknown, particulasAntigas: unknown): Pick<MapData, 'ambiente' | 'ambientePintado' | 'particulas'> {
  const ambiente = lerAmbiente(chave, lerParticulas(particulasAntigas))
  const ambientePintado = lerAmbientePintado(pintado)
  const particulas = particulasDoAmbiente(ambiente)
  return {
    ...(ambiente === undefined ? {} : { ambiente }),
    ...(ambientePintado === undefined ? {} : { ambientePintado }),
    ...(particulas === undefined ? {} : { particulas }),
  }
}

/** TEMA DO AMBIENTE: cada campo só entra quando lido — mapa de antes não ganha chave. */
function temasDoArquivo(tema: unknown, temasDosPisos: unknown): Pick<MapData, 'tema' | 'temasDosPisos'> {
  const doMapa = temaDoMapaDoArquivo(tema)
  const dosPisos = temasDosPisosDoArquivo(temasDosPisos)
  return {
    ...(doMapa === undefined ? {} : { tema: doMapa }),
    ...(dosPisos === undefined ? {} : { temasDosPisos: dosPisos }),
  }
}

/** TERRENO ALTO: a lista lida, ou nenhuma chave (o mapa de antes do campo). */
function alturasDosPisosField(lista: MapData['alturaDosPisos']): Pick<MapData, 'alturaDosPisos'> {
  return lista === undefined ? {} : { alturaDosPisos: lista }
}

/** NEBLINA: cada campo só entra quando lido inteiro (`lib/neblina.ts`). */
function neblinaDoArquivo(chave: unknown, pintada: unknown): Pick<MapData, 'neblina' | 'neblinaPintada'> {
  const neblina = lerNeblina(chave)
  const neblinaPintada = lerNeblinaPintada(pintada)
  return { ...(neblina === undefined ? {} : { neblina }), ...(neblinaPintada === undefined ? {} : { neblinaPintada }) }
}

/** TEXTURAS: cada campo só entra com algum item lido (`lib/texturas.ts`). */
function texturasDoArquivo(passos: unknown, importadas: unknown): Pick<MapData, 'texturas' | 'texturasImportadas'> {
  const texturas = lerTexturas(passos)
  const texturasImportadas = lerTexturasImportadas(importadas)
  return { ...(texturas === undefined ? {} : { texturas }), ...(texturasImportadas === undefined ? {} : { texturasImportadas }) }
}

/** CARIMBOS: cada campo só entra com algum item lido (`lib/carimbos.ts`). */
function carimbosDoArquivo(objetos: unknown, importados: unknown): Pick<MapData, 'carimbos' | 'carimbosImportados'> {
  const carimbos = lerCarimbos(objetos)
  const carimbosImportados = lerCarimbosImportados(importados)
  return { ...(carimbos === undefined ? {} : { carimbos }), ...(carimbosImportados === undefined ? {} : { carimbosImportados }) }
}

/** BARRANCO: o campo só entra com algum risco, quadrado ou rampa lido (`lib/barranco.ts`). */
function barrancoDoArquivo(valor: unknown): Pick<MapData, 'barranco'> {
  const barranco = lerBarranco(valor)
  return barranco === undefined ? {} : { barranco }
}

/** ABISMO: o campo só entra com algum abismo lido (`lib/abismo.ts`). */
function abismosDoArquivo(valor: unknown): Pick<MapData, 'abismos'> {
  const abismos = lerAbismos(valor)
  return abismos === undefined ? {} : { abismos }
}

/** ABISMO POR PINCEL: o campo só entra com algum quadrado cavado lido (`lib/abismoPintado.ts`). */
function abismoPintadoDoArquivo(valor: unknown): Pick<MapData, 'abismoPintado'> {
  const abismoPintado = lerAbismoPintado(valor)
  return abismoPintado === undefined ? {} : { abismoPintado }
}

/** PENHASCO: o campo só entra com algum risco lido (`lib/penhasco.ts`). */
function penhascosDoArquivo(valor: unknown): Pick<MapData, 'penhascos'> {
  const penhascos = lerPenhascos(valor)
  return penhascos === undefined ? {} : { penhascos }
}
