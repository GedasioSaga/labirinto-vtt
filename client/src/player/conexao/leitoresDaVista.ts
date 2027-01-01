/** A tela que o mestre mandou (`ReceivedView`) e os leitores do `snapshot` e do `patch`: mapa, visão, andares, terreno alto e olhares. Saiu do `playerConnection.ts`. */
import { lerFurtividadeNoFio } from '../../regras/vida/furtividade'
import type { MapData, RegionPoint, Token } from '../../types/map'
import { comCamadasDoJogadorLidas } from '../../lib/camadas/doJogador'
import { decodeExploration, type Exploration, type ExploredWire } from '../../lib/exploration'
import { cleanFloorLabel } from '../../lib/buildingFloors'
import { lerLuzDoJogador } from '../../lib/periodo'
import type { OlharDaVisao, RoofPeek } from '../../lib/fogFilter'
import {
  type AvisosDaVidaNaTela,
  CASAS_DA_ONDA_MAX,
  CONES_NO_FIO_MAX,
  type FiguranteNoFio,
  GENTE_NO_FIO_MAX,
  MARCAS_NO_FIO_MAX,
  ONDAS_NO_FIO_MAX,
  PONTOS_DO_CONE_MAX,
} from '../../net/protocoloDaVida'
import { ehAlturaDoPiso, type TerrenoAlto } from '../../lib/terrenoAlto'
import { SCENE_PUBLIC_NAME_MAX_LENGTH } from '../../lib/adventure'
import {
  applyAltoPatch,
  type ExploredEdits,
  type ItemListPatch,
  type MapPatch,
  type PatchDoAlto,
  type TokenChange,
  type TokenListPatch,
} from '../../net/viewPatch'
import { leitorTolerante } from '../../lib/fio/leitorTolerante'
import { ehListaDeTextos as isStringList, ehNumeroFinito as isFiniteNumber, isRecord } from '../../lib/fio/validar'
import type { PlayerFloorMemory, PlayerFloors } from './partesDoEstado'

/**
 * A última tela que o MESTRE mandou, sem nada otimista por cima (movimento
 * pendente, nome ou foto ainda sem resposta). É a base do próximo `patch`, e
 * é para ela que a tela volta quando o mestre não confirma.
 */
export interface ReceivedView {
  rev: number
  map: MapData
  vision: RegionPoint[][]
  explored: Exploration | undefined
  /** O explorado como veio no fio: base dos trechos do próximo `patch` (`exploredEdits`). */
  exploredWire: ExploredWire | undefined
  ownTokens: string[]
  concealed: RegionPoint[][]
  /** TERRENO ALTO como chegou (já lido): base do `alto` do próximo `patch`. */
  alto: TerrenoAlto | undefined
}

function isPointList(value: unknown): value is RegionPoint[] {
  return Array.isArray(value) && value.every((p) => isRecord(p) && isFiniteNumber(p.x) && isFiniteNumber(p.y))
}

export function isVision(value: unknown): value is RegionPoint[][] {
  return Array.isArray(value) && value.every(isPointList)
}

/** Ficha no formato que a tela desenha: id e posição (a mesma conferência de `isMapShape`). */
function ehListaDeFichas(value: unknown): value is Token[] {
  return Array.isArray(value) && value.every((t) => isRecord(t) && typeof t.id === 'string' && isFiniteNumber(t.x) && isFiniteNumber(t.y))
}

/** O explorado como veio no fio, conferido pelo leitor de sempre; `null` = não se lê. */
function exploradoNoFio(value: unknown): ExploredWire | null {
  return decodeExploration(value) === null ? null : (value as ExploredWire) // as: `decodeExploration` acabou de validar o formato inteiro
}

/**
 * TERRENO ALTO (`snapshot.alto`): o piso de baixo (mapa, visão, zonas e
 * altura) e as fichas do piso de cima. Cada parte ausente é tolerada; parte
 * presente e torta devolve `null` (a mensagem cai, como a de qualquer campo).
 */
export function lerTerrenoAlto(value: unknown): TerrenoAlto | null {
  if (!isRecord(value)) return null
  const { abaixo, acima } = value
  if (acima !== undefined && !ehListaDeFichas(acima)) return null
  if (abaixo === undefined) return acima === undefined ? {} : { acima }
  if (!isRecord(abaixo) || !isMapShape(abaixo.map) || !isVision(abaixo.vision) || !isVision(abaixo.concealed) || !ehAlturaDoPiso(abaixo.altura)) return null
  // TEMA DO AMBIENTE: a tinta do piso de baixo, só quando é outra que a dele. Presente e torta: a mensagem cai.
  const luz = abaixo.luz === undefined ? undefined : lerLuzDoJogador(abaixo.luz)
  if (luz === null) return null
  // A LEMBRANÇA DE CIMA: opcional. Torta, sai sozinha com aviso, e o piso de baixo fica só com o que ela vê agora.
  const explored = leitorTolerante('jogador:alto')('explored', abaixo.explored, exploradoNoFio)
  const vistaDeBaixo = { map: comCamadasDoJogadorLidas(abaixo.map), vision: abaixo.vision, concealed: abaixo.concealed, altura: abaixo.altura, ...(luz === undefined ? {} : { luz }), ...(explored === undefined ? {} : { explored }) }
  return acima === undefined ? { abaixo: vistaDeBaixo } : { abaixo: vistaDeBaixo, acima }
}

/** Teto da lista de olhares aceita do host: um por ficha dele, muito acima de qualquer mesa. */
const OLHARES_MAX = 64

/**
 * QUEDA DO ALCANCE (peça D das sombras): os olhares das fichas dele
 * (`snapshot.olhares`), conferidos contra a visão que veio junto. Ausente,
 * vazio ou torto = `undefined`: a tela fica sem a queda, como era antes, e
 * nada pede a tela de novo (o resto da mensagem vale).
 */
export function lerOlhares(valor: unknown, aneisNaVisao: number): OlharDaVisao[] | undefined {
  if (!Array.isArray(valor) || valor.length === 0 || valor.length > OLHARES_MAX) return undefined
  const olhares: OlharDaVisao[] = []
  for (const item of valor) {
    if (!isRecord(item)) return undefined
    const { x, y, raio, aneis } = item
    if (!isFiniteNumber(x) || !isFiniteNumber(y) || !isFiniteNumber(raio) || raio <= 0 || !Array.isArray(aneis)) return undefined
    const indices: number[] = []
    for (const i of aneis) {
      if (typeof i !== 'number' || !Number.isInteger(i) || i < 0 || i >= aneisNaVisao) return undefined
      indices.push(i)
    }
    olhares.push({ x, y, raio, aneis: indices })
  }
  return olhares
}

/** Teto das ondas aceitas do host: muito acima de qualquer mesa. */
const ONDAS_MAX = 200

/**
 * CEGUEIRA: as ondas do recorte (`snapshot.ondas`), só x/y. Ausente, vazio ou
 * torto = `undefined`: a tela fica sem onda e o resto da mensagem vale.
 */
export function lerOndas(valor: unknown): RegionPoint[] | undefined {
  if (!Array.isArray(valor) || valor.length === 0 || valor.length > ONDAS_MAX) return undefined
  const ondas: RegionPoint[] = []
  for (const item of valor) {
    if (!isRecord(item) || !isFiniteNumber(item.x) || !isFiniteNumber(item.y)) return undefined
    ondas.push({ x: item.x, y: item.y })
  }
  return ondas
}

/**
 * GENTE DE FUNDO (`snapshot.vida`, `patch.vida`, R0.2a): a lista `[n, x, y, ang, aparência]`, só inteiros. Torto (ou
 * acima do teto) = `null`: o leitor tolerante avisa e a tela fica com o de antes. `{ gente: [] }` = ninguém à vista.
 */
export function lerGenteDaVida(valor: unknown): FiguranteNoFio[] | null {
  if (!isRecord(valor) || !Array.isArray(valor.gente) || valor.gente.length > GENTE_NO_FIO_MAX) return null
  const gente: FiguranteNoFio[] = []
  for (const item of valor.gente) {
    if (!Array.isArray(item) || item.length !== 5) return null
    const [n, x, y, ang, aparencia]: unknown[] = item
    if (![n, x, y, ang, aparencia].every((v) => isFiniteNumber(v) && Number.isInteger(v))) return null
    gente.push([Number(n), Number(x), Number(y), Number(ang), Number(aparencia)])
  }
  return gente
}

const inteiros = (lista: readonly unknown[]): lista is number[] => lista.every((v) => isFiniteNumber(v) && Number.isInteger(v))

/**
 * R0.3: os cones, as marcas e as ondas da `vida` (`lib/nevoa/vidaParaJogador.ts`). Cada um ausente = nenhum; algum
 * torto ou acima do teto = `null` (o leitor tolerante avisa e a tela fica com os avisos de antes).
 */
export function lerAvisosDaVida(valor: unknown): AvisosDaVidaNaTela | null {
  if (!isRecord(valor)) return null
  const { cones = [], marcas = [], ondas = [], fu, sentados, deitados } = valor
  // R5.2: a furtividade da ficha dela; torta = a tela toda dos avisos fica com a de antes.
  const furtividade = lerFurtividadeNoFio(fu)
  if (furtividade === null) return null
  if (!Array.isArray(cones) || !Array.isArray(marcas) || !Array.isArray(ondas)) return null
  if (cones.length > CONES_NO_FIO_MAX || marcas.length > MARCAS_NO_FIO_MAX || ondas.length > ONDAS_NO_FIO_MAX) return null
  const lidos: number[][] = []
  for (const cone of cones) {
    if (!Array.isArray(cone) || cone.length < 6 || cone.length % 2 !== 0 || cone.length > PONTOS_DO_CONE_MAX * 2 || !inteiros(cone)) return null
    lidos.push(cone)
  }
  const lidas: { tokenId: string; sinal: '?' | '!' }[] = []
  for (const marca of marcas) {
    if (!Array.isArray(marca) || marca.length !== 2) return null
    const [tokenId, sinal]: unknown[] = marca
    if (typeof tokenId !== 'string' || (sinal !== 0 && sinal !== 1)) return null
    lidas.push({ tokenId, sinal: sinal === 1 ? '!' : '?' })
  }
  const lidasOndas: AvisosDaVidaNaTela['ondas'][number][] = []
  for (const onda of ondas) {
    if (!Array.isArray(onda) || onda.length < 5 || onda.length > CASAS_DA_ONDA_MAX + 4 || !inteiros(onda)) return null
    const [coluna = 0, linha = 0, largura = 0, alcance = 0, ...custos] = onda
    if (largura <= 0 || alcance <= 0 || custos.length % largura !== 0) return null
    lidasOndas.push({ coluna, linha, largura, alcance, custos })
  }
  // Cidade viva, C4: quem está sentado; torto = os avisos ficam com os de antes.
  if (sentados !== undefined && (!Array.isArray(sentados) || sentados.length > GENTE_NO_FIO_MAX || !inteiros(sentados))) return null
  // Quem dorme à vista dela: o mesmo cuidado.
  if (deitados !== undefined && (!Array.isArray(deitados) || deitados.length > GENTE_NO_FIO_MAX || !inteiros(deitados))) return null
  const base: AvisosDaVidaNaTela = furtividade === undefined ? { cones: lidos, marcas: lidas, ondas: lidasOndas } : { cones: lidos, marcas: lidas, ondas: lidasOndas, furtividade }
  return { ...base, ...(Array.isArray(sentados) && sentados.length > 0 ? { sentados } : {}), ...(Array.isArray(deitados) && deitados.length > 0 ? { deitados } : {}) }
}

/** Os avisos da tela: `undefined` quando não há cone, marca nem onda (como a tela sem eles). */
export function avisosQueValemNaTela(avisos: AvisosDaVidaNaTela | null | undefined): AvisosDaVidaNaTela | undefined {
  return avisos === null || avisos === undefined || (avisos.cones.length === 0 && avisos.marcas.length === 0 && avisos.ondas.length === 0 && avisos.furtividade === undefined && avisos.sentados === undefined && avisos.deitados === undefined) ? undefined : avisos
}

/** Nome de cena que o selo pode mostrar: texto não vazio, no teto do mestre. */
export function isSceneName(value: unknown): value is string {
  return typeof value === 'string' && value.length > 0 && value.length <= SCENE_PUBLIC_NAME_MAX_LENGTH
}

export function isRoofPeek(value: unknown): value is RoofPeek {
  return isRecord(value) && isStringList(value.roofIds) && isVision(value.vision)
}

/**
 * Checagem estrutural rasa do mapa: vem do mestre (fonte confiável), então só
 * garante os campos que o render e o move otimista tocam — não revalida o
 * MapData inteiro.
 */
export function isMapShape(value: unknown): value is MapData {
  if (!isRecord(value)) return false
  const { width, height, grid, tokens, floor, lines, markers, floorStyle, hiddenLayers } = value
  return (
    isFiniteNumber(width) &&
    isFiniteNumber(height) &&
    isFiniteNumber(grid) &&
    Array.isArray(tokens) &&
    tokens.every((t) => isRecord(t) && typeof t.id === 'string' && isFiniteNumber(t.x) && isFiniteNumber(t.y)) &&
    Array.isArray(floor) &&
    Array.isArray(lines) &&
    Array.isArray(markers) &&
    isRecord(floorStyle) &&
    Array.isArray(hiddenLayers)
  )
}

/**
 * Quantos outros andares um snapshot pode trazer. O host guarda memória de
 * poucas cenas por jogador (`MAX_SCENE_MEMORIES_PER_PLAYER`); o teto aqui é
 * folga, não regra de jogo.
 */
const MAX_FLOORS = 16

/** Rótulo como o host manda: já limpo (`cleanFloorLabel` devolve ele mesmo). */
function isFloorLabel(value: unknown): value is string {
  return typeof value === 'string' && cleanFloorLabel(value) === value
}

function parseFloorMemory(value: unknown): PlayerFloorMemory | null {
  if (!isRecord(value)) return null
  const { rotulo, map, explored, concealed } = value
  if (!isFloorLabel(rotulo) || !isMapShape(map) || !isVision(concealed)) return null
  const decoded = decodeExploration(explored)
  // CAMADAS: o andar vira um `PlayerView` inteiro (`player/main.tsx`), então o
  // campo passa pela mesma leitura tolerante do snapshot (torto = padrão).
  return decoded === null ? null : { rotulo, map: comCamadasDoJogadorLidas(map), explored: decoded, concealed }
}

/**
 * MAPA POR ANDARES: `snapshot.andares` validado. `null` = malformado (a
 * mensagem inteira cai, como nos outros campos aditivos): rótulo que não é
 * rótulo de andar, andar repetido ou igual ao atual, mapa ou memória tortos.
 */
export function parseFloors(value: unknown): PlayerFloors | null {
  if (!isRecord(value)) return null
  const { atual, outros } = value
  if (!isFloorLabel(atual) || !Array.isArray(outros) || outros.length > MAX_FLOORS) return null
  const parsed: PlayerFloorMemory[] = []
  for (const raw of outros) {
    const floor = parseFloorMemory(raw)
    if (floor === null || floor.rotulo === atual || parsed.some((f) => f.rotulo === floor.rotulo)) return null
    parsed.push(floor)
  }
  return { atual, outros: parsed }
}

function isTokenChange(value: unknown): value is TokenChange {
  if (!isRecord(value) || typeof value.id !== 'string') return false
  if ('token' in value) return isRecord(value.token) && value.token.id === value.id && isFiniteNumber(value.token.x) && isFiniteNumber(value.token.y)
  return isRecord(value.set)
}

/**
 * Checagem estrutural rasa do `patch` do mapa, no mesmo critério de
 * `isMapShape`: o mestre é a fonte. O mapa que sai da aplicação passa por
 * `isMapShape` de novo antes de ir para a tela.
 */
function isItemListPatch(value: unknown): value is ItemListPatch {
  if (!isRecord(value) || !Array.isArray(value.change) || !value.change.every((item) => isRecord(item) && typeof item.id === 'string')) return false
  return isStringList(value.remove) && (value.order === undefined || isStringList(value.order))
}

function isStringEditList(value: unknown): boolean {
  return Array.isArray(value) && value.every((e) => Array.isArray(e) && e.length === 3 && isFiniteNumber(e[0]) && isFiniteNumber(e[1]) && typeof e[2] === 'string')
}

function ehListaDeBlocos(value: unknown): boolean {
  return Array.isArray(value) && value.every((b) => Array.isArray(b) && b.length === 3 && isFiniteNumber(b[0]) && isFiniteNumber(b[1]) && typeof b[2] === 'string')
}

export function isExploredEdits(value: unknown): value is ExploredEdits {
  return isRecord(value) && (value.blocos === undefined ? isStringEditList(value.bits) : ehListaDeBlocos(value.blocos)) && isStringEditList(value.rings) && (value.ringsFar === undefined || isStringEditList(value.ringsFar))
}

function isTokenListPatch(value: unknown): value is TokenListPatch {
  if (!isRecord(value) || !Array.isArray(value.change) || !value.change.every(isTokenChange)) return false
  return isStringList(value.remove) && (value.order === undefined || isStringList(value.order))
}

export function isMapPatchShape(value: unknown): value is MapPatch {
  if (!isRecord(value) || !isRecord(value.set)) return false
  const { tokens, items } = value
  if (items !== undefined && (!isRecord(items) || !Object.values(items).every(isItemListPatch))) return false
  return tokens === undefined || isTokenListPatch(tokens)
}

/**
 * TERRENO ALTO no `patch` (`PatchDoAlto`): conferido no mesmo critério raso do
 * patch do mapa e aplicado em cima do que chegou antes. O mapa de baixo que
 * sai da aplicação passa por `isMapShape` e pela leitura das camadas, como o
 * do snapshot (`lerTerrenoAlto`). `null` = torto ou de outra tela.
 */
export function aplicarPatchDoAlto(antes: TerrenoAlto | undefined, value: unknown): TerrenoAlto | undefined | null {
  if (!isRecord(value)) return null
  const { inteiro, mapaDeBaixo, visaoDeBaixo, ocultoDeBaixo, altura, acima, exploradoDeBaixo, trechosDeBaixo } = value
  if (inteiro !== undefined) {
    const lido = lerTerrenoAlto(inteiro)
    return lido === null ? null : applyAltoPatch(antes, { inteiro: lido })
  }
  if (mapaDeBaixo !== undefined && !isMapPatchShape(mapaDeBaixo)) return null
  if ((visaoDeBaixo !== undefined && !isVision(visaoDeBaixo)) || (ocultoDeBaixo !== undefined && !isVision(ocultoDeBaixo))) return null
  if ((altura !== undefined && !ehAlturaDoPiso(altura)) || (acima !== undefined && !isTokenListPatch(acima))) return null
  const explorado = exploradoDeBaixo === undefined ? undefined : exploradoNoFio(exploradoDeBaixo)
  if (explorado === null || (trechosDeBaixo !== undefined && !isExploredEdits(trechosDeBaixo))) return null
  const patch: PatchDoAlto = { mapaDeBaixo, visaoDeBaixo, ocultoDeBaixo, altura, acima, exploradoDeBaixo: explorado, trechosDeBaixo }
  const depois = applyAltoPatch(antes, patch)
  if (depois === null || depois === undefined) return depois
  if (depois.acima !== undefined && !ehListaDeFichas(depois.acima)) return null
  // Os trechos podem encaixar e montar um explorado que não se lê: aí é a tela de outra base.
  if (trechosDeBaixo !== undefined && exploradoNoFio(depois.abaixo?.explored) === null) return null
  if (depois.abaixo === undefined || mapaDeBaixo === undefined) return depois
  if (!isMapShape(depois.abaixo.map)) return null
  const map = comCamadasDoJogadorLidas(depois.abaixo.map)
  return map === depois.abaixo.map ? depois : { ...depois, abaixo: { ...depois.abaixo, map } }
}
