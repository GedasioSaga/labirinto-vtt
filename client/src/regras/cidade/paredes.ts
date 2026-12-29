/**
 * A CASA LEVE SEGURA (P30): passo, olhar, luz, tiro e som param nela como numa parede, sem ela ser parede no mapa. É a
 * porta única das quatro paredes de cada casa: o mestre lê `cidade`, a jogadora só as `casasVistas` do recorte dela. A
 * casa que contém quem anda ou olha não segura (nunca prende ninguém). Só existe no térreo. Pura.
 */
import type { Segment } from '../../lib/linhaDeVisao'
import type { CasaLeve, CasaVista } from '../../types/mapa/cidade'
import type { MapData, RegionPoint, Wall } from '../../types/map'
import { comARochaDeParede, rochaNoPonto, type MapaComCaverna } from '../caverna/paredes'
import { Blocos, dentroDoContorno, type Caixa, type Ponto } from './contas'
import { cantosDoLugar, lugarDaCasa } from './modelos'

export type MapaComCasas = Pick<MapData, 'grid'> & Partial<Pick<MapData, 'cidade' | 'casasVistas' | 'gradeDasCasas'>> & MapaComCaverna

const PREFIXO = 'casa-leve:'
/** Lado do bloco do índice, em casas da grade. */
const BLOCO = 16

export interface CasaDePe {
  /** O lugar dela, o mesmo para o mestre e para a jogadora. */
  readonly lugar: string
  /** Os 4 cantos em px de mundo: trás-esquerda, trás-direita, frente-direita, frente-esquerda. */
  readonly cantos: readonly Ponto[]
  readonly paredes: readonly Wall[]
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

const deCadaCasa = new WeakMap<CasaLeve | CasaVista, { readonly grade: number; readonly casa: CasaDePe }>()
const deCadaLista = new WeakMap<readonly (CasaLeve | CasaVista)[], { readonly grade: number; readonly cidade: CidadeDePe }>()

/** As paredes ficam guardadas por casa: a lista nova de um gesto (ou de um passo dela) só refaz as que mudaram. */
function casaDePe(casa: CasaLeve | CasaVista, grade: number): CasaDePe {
  const pronta = deCadaCasa.get(casa)
  if (pronta !== undefined && pronta.grade === grade) return pronta.casa
  const lugar = 'c' in casa ? { x: casa.c[0], y: casa.c[1], giro: casa.c[2], modelo: casa.c[3] } : lugarDaCasa(casa)
  const cantos = cantosDoLugar(lugar).map(([x, y]): Ponto => [x * grade, y * grade])
  const nome = nomeDoLugar(lugar.x, lugar.y)
  const paredes = cantos.map(([x1, y1], lado): Wall => {
    const [x2, y2] = cantos[(lado + 1) % 4]
    return { id: `${PREFIXO}${nome}:${lado}`, x1, y1, x2, y2, blocksLight: true, blocksMove: true, door: null }
  })
  const feita = { lugar: nome, cantos, paredes }
  deCadaCasa.set(casa, { grade, casa: feita })
  return feita
}

const caixaDosCantos = (cantos: readonly Ponto[]): Caixa => [Math.min(...cantos.map((c) => c[0])), Math.min(...cantos.map((c) => c[1])), Math.max(...cantos.map((c) => c[0])), Math.max(...cantos.map((c) => c[1]))]

/** As casas leves deste mapa; `null` = nenhuma. A mesma lista devolve o MESMO objeto. */
export function casasDoMapa(map: MapaComCasas): CidadeDePe | null {
  const lista = map.cidade?.casas ?? map.casasVistas
  if (lista === undefined || lista.length === 0) return null
  const grade = map.cidade?.grade ?? map.gradeDasCasas ?? map.grid
  const pronta = deCadaLista.get(lista)
  if (pronta !== undefined && pronta.grade === grade) return pronta.cidade
  const casas = lista.map((c) => casaDePe(c, grade))
  const indice = new Blocos<CasaDePe>(BLOCO * grade)
  for (const casa of casas) indice.por(caixaDosCantos(casa.cantos), casa)
  const cidade = { casas, paredes: casas.flatMap((c) => c.paredes), indice }
  deCadaLista.set(lista, { grade, cidade })
  return cidade
}

/** A casa leve debaixo do ponto (px de mundo), ou `null`. */
export function casaLeveNoPonto(map: MapaComCasas, p: RegionPoint): CasaDePe | null {
  return casasDoMapa(map)?.indice.perto([p.x, p.y, p.x, p.y]).find((c) => dentroDoContorno(c.cantos, p.x, p.y)) ?? null
}

/** Os trechos que seguram o olhar e a luz. `naoTapam`: os lugares das casas que contêm quem olha. */
export function trechosDasCasas(map: MapaComCasas, naoTapam?: ReadonlySet<string>): readonly Segment[] {
  const cidade = casasDoMapa(map)
  if (cidade === null) return []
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
export function comAsCasasDeParede(walls: Wall[], map: MapaComCasas, piso: number, de: RegionPoint | null): Wall[] {
  const comCidade = soComAsCasas(walls, map, piso, de)
  // A ROCHA DA CAVERNA (29/12/2026) entra pela mesma porta, em qualquer andar.
  const todas = comARochaDeParede(comCidade, map, piso, de)
  if (jaTemCasas.has(comCidade)) jaTemCasas.add(todas)
  return todas
}

function soComAsCasas(walls: Wall[], map: MapaComCasas, piso: number, de: RegionPoint | null): Wall[] {
  const cidade = piso === 0 ? casasDoMapa(map) : null
  if (cidade === null || jaTemCasas.has(walls)) return walls
  const dentro = de === null ? '' : (casaLeveNoPonto(map, de)?.lugar ?? '')
  let porCasa = comCasas.get(walls)
  if (porCasa === undefined) {
    porCasa = new Map()
    comCasas.set(walls, porCasa)
  }
  const pronta = porCasa.get(dentro)
  if (pronta !== undefined && pronta.cidade === cidade) return pronta.paredes
  const paredes = [...walls, ...(dentro === '' ? cidade.paredes : cidade.casas.flatMap((c) => (c.lugar === dentro ? [] : c.paredes)))]
  jaTemCasas.add(paredes)
  porCasa.set(dentro, { cidade, paredes })
  return paredes
}

/** Há uma casa leve, ou a rocha de uma caverna, em cima deste ponto do andar? O ponto de chegada, a reunião e a ficha nova usam. */
export function casaCobreOPonto(map: MapaComCasas, p: RegionPoint, piso = 0): boolean {
  return (piso === 0 && casaLeveNoPonto(map, p) !== null) || rochaNoPonto(map, p, piso)
}
