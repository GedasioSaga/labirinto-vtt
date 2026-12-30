/**
 * A CASA LEVE SEGURA (P30): passo, olhar, luz, tiro e som param nela como numa parede, sem ela ser parede no mapa. É a
 * porta única das quatro paredes de cada casa: o mestre lê `cidade`, a jogadora só as `casasVistas` do recorte dela. A
 * casa que contém quem anda ou olha não segura (nunca prende ninguém). Só existe no térreo. Pura.
 *
 * A MURALHA (P32) entra na mesma lista, peça por peça: o trecho segura como uma casa, a torre como um cilindro de oito
 * lados, e a passagem do portão não segura nada: ali quem fecha é a parede com a porta.
 *
 * O MONUMENTO (P57) também, parte por parte (`imperio/obrasDePe.ts`): o prédio dele é oco, com um vão em cada porta que o mapa tem ali.
 */
import type { Segment } from '../../lib/linhaDeVisao'
import type { CasaLeve, CasaVista, ObraDaCapital, PecaDoMuro } from '../../types/mapa/cidade'
import type { MapData, RegionPoint, Wall } from '../../types/map'
import { comARochaDeParede, rochaNoPonto, type MapaComCaverna } from '../caverna/paredes'
import type { FichaNoRelevo } from '../relevo/altura'
import type { MapaComAlturas } from '../relevo/dePe'
import { comORelevoDeParede, pedraNoPonto } from '../relevo/paredes'
import { Blocos, dentroDoContorno, type Caixa, type Ponto } from './contas'
import { nomeDoCorpo, partesDePe, type VaoDaObra } from './imperio/obrasDePe'
import { PORTAO, cantosDoLugar, lugarDaCasa, lugarDaPeca, lugarDaVista, voltaDoCirculo, type LugarDaCasa } from './modelos'

export type MapaComCasas = Pick<MapData, 'grid'> & Partial<Pick<MapData, 'cidade' | 'casasVistas' | 'gradeDasCasas' | 'walls'>> & MapaComCaverna & MapaComAlturas

const PREFIXO = 'casa-leve:'
/** Lado do bloco do índice, em casas da grade. */
const BLOCO = 16
const LADOS_DA_TORRE = 8
/** Um trecho entra no vizinho, em casas: na quina leve não sobra fresta. */
const ENTRA_NO_VIZINHO = 0.15
/** O lugar da peça de muralha leva esta letra: nunca é o de uma casa. */
const LETRA_DO_MURO = 'm'

export interface CasaDePe {
  /** O lugar dela, o mesmo para o mestre e para a jogadora. */
  readonly lugar: string
  /** Os cantos em px de mundo. Os 4 da casa: trás-esquerda, trás-direita, frente-direita, frente-esquerda. */
  readonly cantos: readonly Ponto[]
  readonly paredes: readonly Wall[]
  /** É uma peça de muralha ou de monumento: não tem dono nem porta em que se bata. */
  readonly muro?: true
  /** Um prédio ou uma arena: anda-se lá dentro, e as paredes seguram dos dois lados. */
  readonly oco?: true
}

export interface CidadeDePe {
  readonly casas: readonly CasaDePe[]
  readonly paredes: readonly Wall[]
  readonly indice: Blocos<CasaDePe>
}

/** O nome do lugar: sai só da posição, então não conta quantas casas há nem em que ordem nasceram. */
export function nomeDoLugar(x: number, y: number): string {
  return `${Math.round(x * 100).toString(36)}_${Math.round(y * 100).toString(36)}`
}

/** O id da peça de muralha na lista da jogadora: só o lugar, para nem o tipo dela contar mais do que se vê. */
export const nomeDaPeca = (x: number, y: number): string => `${LETRA_DO_MURO}${nomeDoLugar(x, y)}`

const deCadaCasa = new WeakMap<CasaLeve | CasaVista | PecaDoMuro, { readonly grade: number; readonly casa: CasaDePe }>()
const deCadaLista = new WeakMap<object, { readonly grade: number; readonly casas: readonly (CasaLeve | CasaVista)[]; readonly obras: readonly ObraDaCapital[]; readonly portas: string; readonly cidade: CidadeDePe }>()

/** A casa ou a peça, de pé. `tipo` = o da peça de muralha; ausente = casa. */
function levantar(lugar: LugarDaCasa, grade: number, tipo?: number): CasaDePe {
  const { x, y, giro, medida } = lugar
  const forma = tipo === undefined || medida === undefined ? cantosDoLugar(lugar)
    : lugar.redonda === true ? voltaDoCirculo(x, y, medida[0] / 2, LADOS_DA_TORRE)
      : cantosDoLugar({ x, y, giro, modelo: 0, medida: [medida[0] + (tipo === PORTAO ? 0 : ENTRA_NO_VIZINHO * 2), medida[1]] })
  const cantos = forma.map(([px, py]): Ponto => [px * grade, py * grade])
  const nome = tipo === undefined ? nomeDoLugar(x, y) : nomeDaPeca(x, y)
  const paredes = tipo === PORTAO ? [] : cantos.map(([x1, y1], lado): Wall => {
    const [x2, y2] = cantos[(lado + 1) % cantos.length]
    return { id: `${PREFIXO}${nome}:${lado}`, x1, y1, x2, y2, blocksLight: true, blocksMove: true, door: null }
  })
  return { lugar: nome, cantos, paredes, ...(tipo === undefined ? {} : { muro: true }) }
}

/** As paredes ficam guardadas por casa: a lista nova de um gesto (ou de um passo dela) só refaz as que mudaram. */
function guardada(chave: CasaLeve | CasaVista | PecaDoMuro, grade: number, fazer: () => CasaDePe): CasaDePe {
  const pronta = deCadaCasa.get(chave)
  if (pronta !== undefined && pronta.grade === grade) return pronta.casa
  const casa = fazer()
  deCadaCasa.set(chave, { grade, casa })
  return casa
}

const casaDePe = (casa: CasaLeve | CasaVista, grade: number): CasaDePe =>
  guardada(casa, grade, () => ('c' in casa ? levantar(lugarDaVista(casa), grade, casa.m?.[0]) : levantar(lugarDaCasa(casa), grade)))

const NENHUMA_OBRA: readonly ObraDaCapital[] = []
const obrasVistas = new WeakMap<readonly CasaVista[], readonly ObraDaCapital[]>()

/** As partes dos monumentos: todas, no mestre; as que ela já viu, na jogadora. */
function obrasDoMapa({ cidade, casasVistas }: MapaComCasas): readonly ObraDaCapital[] {
  if (cidade !== undefined) return cidade.obras ?? NENHUMA_OBRA
  if (casasVistas === undefined) return NENHUMA_OBRA
  const antes = obrasVistas.get(casasVistas)
  if (antes !== undefined) return antes
  const obras = casasVistas.flatMap(({ o }) => (o === undefined ? [] : [o]))
  obrasVistas.set(casasVistas, obras)
  return obras
}

const portasDaLista = new WeakMap<readonly Wall[], { readonly texto: string; readonly vaos: readonly VaoDaObra[] }>()
/** Onde há porta, em px de mundo. Abrir ou fechar não muda o lugar dela: o texto é o mesmo. */
function portasDe(walls: readonly Wall[] = []): { readonly texto: string; readonly vaos: readonly VaoDaObra[] } {
  const antes = portasDaLista.get(walls)
  if (antes !== undefined) return antes
  const vaos = walls.flatMap((w): VaoDaObra[] => (w.door === null ? [] : [[[w.x1, w.y1], [w.x2, w.y2]]]))
  const novas = { texto: vaos.join('|'), vaos }
  portasDaLista.set(walls, novas)
  return novas
}

/** As partes dos monumentos, de pé. O vão se abre onde há porta: a porta apagada fecha a parede. */
function obrasDePe(obras: readonly ObraDaCapital[], vaos: readonly VaoDaObra[], grade: number): CasaDePe[] {
  const emCasas = vaos.map(([[ax, ay], [bx, by]]): VaoDaObra => [[ax / grade, ay / grade], [bx / grade, by / grade]])
  return partesDePe(obras, emCasas).map(({ corpo, feitio, contorno, trechos }): CasaDePe => {
    const lugar = nomeDoCorpo(corpo)
    return {
      lugar, muro: true, cantos: contorno.map(([x, y]): Ponto => [x * grade, y * grade]), ...(feitio === 'solido' ? {} : { oco: true }),
      paredes: trechos.map(({ a, b }, i): Wall => ({ id: `${PREFIXO}${lugar}:${i}`, x1: a[0] * grade, y1: a[1] * grade, x2: b[0] * grade, y2: b[1] * grade, blocksLight: true, blocksMove: true, door: null })),
    }
  })
}

const caixaDosCantos = (cantos: readonly Ponto[]): Caixa => [Math.min(...cantos.map((c) => c[0])), Math.min(...cantos.map((c) => c[1])), Math.max(...cantos.map((c) => c[0])), Math.max(...cantos.map((c) => c[1]))]

/** As casas leves e as peças de muralha deste mapa; `null` = nenhuma. A mesma lista devolve o MESMO objeto. */
export function casasDoMapa(map: MapaComCasas): CidadeDePe | null {
  const lista = map.cidade?.casas ?? map.casasVistas
  const muralhas = map.cidade?.muralhas ?? []
  const obras = obrasDoMapa(map)
  if (lista === undefined || (lista.length === 0 && muralhas.length === 0 && obras.length === 0)) return null
  const grade = map.cidade?.grade ?? map.gradeDasCasas ?? map.grid
  const chave = muralhas.length === 0 ? lista : muralhas
  const { texto: portas, vaos } = obras.length === 0 ? portasDe() : portasDe(map.walls)
  const pronta = deCadaLista.get(chave)
  if (pronta !== undefined && pronta.grade === grade && pronta.casas === lista && pronta.obras === obras && pronta.portas === portas) return pronta.cidade
  const casas = [
    ...lista.flatMap((c) => ('c' in c && c.o !== undefined ? [] : [casaDePe(c, grade)])),
    ...muralhas.flatMap((m) => m.pecas.map((p) => guardada(p, grade, () => levantar(lugarDaPeca(p), grade, p[0])))),
    ...obrasDePe(obras, vaos, grade),
  ]
  const indice = new Blocos<CasaDePe>(BLOCO * grade)
  for (const casa of casas) indice.por(caixaDosCantos(casa.cantos), casa)
  const cidade = { casas, paredes: casas.flatMap((c) => c.paredes), indice }
  deCadaLista.set(chave, { grade, casas: lista, obras, portas, cidade })
  return cidade
}

/** Tudo o que segura e está em cima do ponto (px de mundo): uma casa, ou as peças de muralha que se encontram ali. O prédio oco não: anda-se nele. */
export function oQueCobreOPonto(map: MapaComCasas, p: RegionPoint): readonly CasaDePe[] {
  return casasDoMapa(map)?.indice.perto([p.x, p.y, p.x, p.y]).filter((c) => c.oco !== true && c.paredes.length > 0 && dentroDoContorno(c.cantos, p.x, p.y)) ?? []
}

/** A casa leve debaixo do ponto (px de mundo), ou `null`. Muralha não é casa. */
export function casaLeveNoPonto(map: MapaComCasas, p: RegionPoint): CasaDePe | null {
  return oQueCobreOPonto(map, p).find((c) => c.muro !== true) ?? null
}

/**
 * Os trechos que seguram o olhar e a luz. `naoTapam`: os lugares das casas que contêm quem olha. `alcance`: as caixas (px de mundo) de
 * onde o olhar chega; as casas de fora delas não mudam nada, e numa cidade de 10.000 são quase todas.
 */
export function trechosDasCasas(map: MapaComCasas, naoTapam?: ReadonlySet<string>, alcance?: readonly Caixa[]): readonly Segment[] {
  const cidade = casasDoMapa(map)
  if (cidade === null) return []
  if (alcance !== undefined) return [...new Set(alcance.flatMap((c) => cidade.indice.perto(c)))].flatMap((c) => (naoTapam?.has(c.lugar) === true ? [] : c.paredes))
  if (naoTapam === undefined || !cidade.casas.some((c) => naoTapam.has(c.lugar))) return cidade.paredes
  return cidade.casas.flatMap((c) => (naoTapam.has(c.lugar) ? [] : c.paredes))
}

const comCasas = new WeakMap<readonly Wall[], Map<string, { readonly cidade: CidadeDePe; readonly paredes: Wall[] }>>()
/** Listas que já saíram daqui: quem passa duas vezes pela porta não ganha as casas em dobro. */
const jaTemCasas = new WeakSet<readonly Wall[]>()

/**
 * As paredes de sempre mais as das casas leves, para as contas de passo do térreo. Sem casa, a própria lista; com elas, as
 * mesmas entradas devolvem o MESMO array (as malhas do caminho guardam conta por ele). `de` = onde está quem anda.
 */
export function comAsCasasDeParede(walls: Wall[], map: MapaComCasas, piso: number, de: FichaNoRelevo | null): Wall[] {
  const comCidade = soComAsCasas(walls, map, piso, de)
  // A ROCHA DA CAVERNA (29/12/2026) entra pela mesma porta, em qualquer andar.
  // O RELEVO COM ALTURA (29/12/2026) também: a beira e o pé da pedra, com o vão da escada e da ponte de quem anda.
  const todas = comORelevoDeParede(comARochaDeParede(comCidade, map, piso, de), map, piso, de)
  if (jaTemCasas.has(comCidade)) jaTemCasas.add(todas)
  return todas
}

function soComAsCasas(walls: Wall[], map: MapaComCasas, piso: number, de: RegionPoint | null): Wall[] {
  const cidade = piso === 0 ? casasDoMapa(map) : null
  if (cidade === null || jaTemCasas.has(walls)) return walls
  // Onde duas peças se encontram, as duas soltam quem está lá dentro.
  const soltam = de === null ? [] : oQueCobreOPonto(map, de)
  const dentro = soltam.map((c) => c.lugar).join()
  let porCasa = comCasas.get(walls)
  if (porCasa === undefined) {
    porCasa = new Map()
    comCasas.set(walls, porCasa)
  }
  const pronta = porCasa.get(dentro)
  if (pronta !== undefined && pronta.cidade === cidade) return pronta.paredes
  const paredes = [...walls, ...(dentro === '' ? cidade.paredes : cidade.casas.flatMap((c) => (soltam.includes(c) ? [] : c.paredes)))]
  jaTemCasas.add(paredes)
  porCasa.set(dentro, { cidade, paredes })
  return paredes
}

/** Há uma casa leve, uma peça de muralha, a rocha de uma caverna ou a pedra do relevo em cima deste ponto do andar? O ponto de chegada, a reunião e a ficha nova usam. */
export function casaCobreOPonto(map: MapaComCasas, p: RegionPoint, piso = 0): boolean {
  return (piso === 0 && oQueCobreOPonto(map, p).length > 0) || rochaNoPonto(map, p, piso) || pedraNoPonto(map, p, piso)
}
