/**
 * MEXER NUMA PLANTA OU PEDRA SÓ (01/01/2027), no relevo e na caverna, como na cidade: a que nasceu da conta vira do mestre (um carimbo do mapa, com
 * o mesmo desenho) e o lugar de onde ela saiu fica marcado como tirado. Por isso Refazer, mudar a régua de quantidade e puxar o contorno não a
 * trazem de volta nem perdem a movida, e as vizinhas não saem do lugar. Puro.
 */
import { TETO_DE_CARIMBOS, comCarimbos, normalizarGiro } from '../../lib/carimbos'
import { pisoDe } from '../../lib/pisoDaEntidade'
import type { Carimbo, MapData } from '../../types/map'
import { carimboDeCima } from '../carimbosDeCima'
import { tirarUma, type UmaDaCaverna } from '../caverna/enfeites'
import { cavernaDoPiso, comEnfeites } from '../caverna/noMapa'
import { tirarPlantas } from '../relevo/aMao/plantas'
import { alturasDoAndar, comPlantasDaMao } from '../relevo/noMapa'
import { PLANTAS } from '../relevo/plantasNaMalha'
import { ARVORES_DO_VULCAO, PEDRA_DO_VULCAO } from '../relevo/vulcao'
import { lerSolta, nomeDaSolta, outraDaFamilia } from './tipos'

/** De onde a conta a tirou: o quadrado do relevo, ou a célula e o sorteio da caverna. */
export type MarcaDaSolta = { readonly onde: 'relevo'; readonly quadrado: number } | ({ readonly onde: 'caverna' } & UmaDaCaverna)

/** A planta ou pedra que nasceu da conta, como está no mapa agora. Lugar em quadrados. */
export interface SoltaNatural {
  readonly tipo: string
  readonly x: number
  readonly y: number
  /** Vezes o tamanho natural do desenho. */
  readonly tam: number
  /** Graus. */
  readonly giro: number
  /** Até onde, do meio, o dedo a encontra, em quadrados. */
  readonly raio: number
  readonly grade: number
  readonly marca: MarcaDaSolta
}

export interface MudaNaSolta {
  /** O meio novo, em px do mapa. */
  readonly para?: { readonly x: number; readonly y: number }
  readonly tipo?: string
  /** Vezes o tamanho de agora. */
  readonly vezes?: number
}

export interface SoltaMexida {
  readonly map: MapData
  /** O carimbo que ela virou, ou a cópia. `null` = saiu, ou não coube. */
  readonly id: string | null
  readonly aviso: string | null
}

export const PASSO_DO_TAMANHO = 1.15
/** O menor e o maior lado de uma solta, em casas. */
const MENOR = 0.15
const MAIOR = 14
const SEM_VAGA = 'O mapa já tem o máximo de carimbos. Apague alguns para mexer nesta planta.'

export const casasDoTipo = (tipo: string): number => carimboDeCima(tipo)?.casas ?? 1
/** O corpo do desenho, do meio à beira, como parte do quadro dele. */
export const CORPO = 0.36

/** A planta queimada e a pedra do vulcão já nascem carimbo: a barrinha é a mesma. */
const DO_VULCAO: Readonly<Record<string, string>> = { [PEDRA_DO_VULCAO]: 'Pedra', [ARVORES_DO_VULCAO.apagada]: 'Árvore queimada', [ARVORES_DO_VULCAO.acesa]: 'Árvore em brasa' }

/** O nome dela na tela; `null` = este carimbo não é planta nem pedra solta do relevo ou da caverna. */
export function nomeDaPlanta(tipo: string): string | null {
  const s = lerSolta(tipo)
  return s === null ? (DO_VULCAO[tipo] ?? null) : nomeDaSolta(s)
}

/** A que o botão Trocar põe no lugar. O mesmo tipo = não há outra. */
export function aOutra(tipo: string): string {
  if (tipo === ARVORES_DO_VULCAO.apagada) return ARVORES_DO_VULCAO.acesa
  if (tipo === ARVORES_DO_VULCAO.acesa) return ARVORES_DO_VULCAO.apagada
  return outraDaFamilia(tipo)
}

/** O mapa sem a natural: só a marca do lugar dela. */
export function semANatural(map: MapData, piso: number, { marca }: SoltaNatural): MapData {
  // As três plantas do quadrado: sem a árvore, a conta poria no mesmo ponto um tufo ou uma pedra que não estavam ali.
  if (marca.onde === 'relevo') return comPlantasDaMao(map, piso, tirarPlantas(alturasDoAndar(map, piso)?.plantasDaMao, new Set([marca.quadrado]), PLANTAS))
  return comEnfeites(map, piso, tirarUma(cavernaDoPiso(map, piso)?.enfeites, marca))
}

/** A natural como carimbo, no lugar e com o desenho que ela tem agora. */
export const comoCarimbo = (s: SoltaNatural, piso: number, id: string): Carimbo => ({
  id, tipo: s.tipo, x: s.x * s.grade, y: s.y * s.grade, tamanho: casasDoTipo(s.tipo) * s.grade * s.tam, giro: normalizarGiro(s.giro), ...(piso === 0 ? {} : { piso }),
})

const dentroDoMapa = (v: number, lado: number): number => Math.max(0, Math.min(lado, v))

/** O carimbo com o que a barrinha mudou. Trocar mantém a escala: a árvore grande vira outra árvore grande. */
function mudado(map: MapData, c: Carimbo, { para, tipo = c.tipo, vezes = 1 }: MudaNaSolta): Carimbo {
  const tamanho = Math.max(MENOR * map.grid, Math.min(MAIOR * map.grid, c.tamanho * vezes * (casasDoTipo(tipo) / casasDoTipo(c.tipo))))
  return { ...c, tipo, tamanho, ...(para === undefined ? {} : { x: dentroDoMapa(para.x, map.width * map.grid), y: dentroDoMapa(para.y, map.height * map.grid) }) }
}

/** A natural mudada: ela vira do mestre, e o lugar de onde saiu fica marcado. */
export function mexerNaNatural(map: MapData, piso: number, s: SoltaNatural, muda: MudaNaSolta, novoId: string): SoltaMexida {
  const carimbos = map.carimbos ?? []
  if (carimbos.length >= TETO_DE_CARIMBOS) return { map, id: null, aviso: SEM_VAGA }
  return { map: comCarimbos(semANatural(map, piso, s), [...carimbos, mudado(map, comoCarimbo(s, piso, novoId), muda)]), id: novoId, aviso: null }
}

/** A que já é do mestre, mudada. */
export function mexerNoCarimbo(map: MapData, id: string, muda: MudaNaSolta): SoltaMexida {
  return { map: comCarimbos(map, (map.carimbos ?? []).map((c) => (c.id === id && c.locked !== true ? mudado(map, c, muda) : c))), id, aviso: null }
}

/** Uma igual ao lado, já do mestre. A primeira não muda. */
export function copiarSolta(map: MapData, piso: number, qual: SoltaNatural | Carimbo, novoId: string): SoltaMexida {
  const carimbos = map.carimbos ?? []
  if (carimbos.length >= TETO_DE_CARIMBOS) return { map, id: null, aviso: SEM_VAGA }
  const c = 'marca' in qual ? comoCarimbo(qual, piso, novoId) : { ...qual, id: novoId, locked: undefined }
  const lado = Math.max(map.grid / 2, c.tamanho * CORPO * 1.6)
  const para = { x: c.x + lado > map.width * map.grid ? c.x - lado : c.x + lado, y: c.y }
  const { locked: _solta, ...copia } = mudado(map, c, { para })
  return { map: comCarimbos(map, [...carimbos, copia]), id: novoId, aviso: null }
}

/** A planta ou pedra do mestre debaixo do dedo, em px do mapa: a de cima primeiro. A trancada não responde. */
export function carimboDaPlantaEm(map: MapData, piso: number, x: number, y: number): Carimbo | null {
  const lista = map.carimbos ?? []
  for (let k = lista.length - 1; k >= 0; k -= 1) {
    const c = lista[k]
    if (c.locked !== true && pisoDe(c) === piso && Math.hypot(c.x - x, c.y - y) <= c.tamanho * CORPO && nomeDaPlanta(c.tipo) !== null) return c
  }
  return null
}
