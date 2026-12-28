/**
 * O TREM NA CENA (28/12/2026): os carros já no lugar, o tanto de cada um que se vê de fora do túnel e quem vai em cima. É o que o mestre
 * entrega à sala; quem corta para cada jogadora é `net/sessao/trensNaSessao.ts`. Pura.
 */
import type { MapData, Token } from '../../types/map'
import type { Trem } from '../../types/mapa/trens'
import { pisoDe } from '../../lib/pisoDaEntidade'
import { cabeNaLinha, PARTES_DO_CARRO, parteFora, posicionar, sDentroDaLinha, type PoseDoVagao } from './composicao'
import { noPercurso, percursoDoTrem, type Percurso } from './percurso'
import { lugarNoTrem, tunelDaFicha, type LugarNoVagao } from './quemVai'

export interface QuemVai extends LugarNoVagao {
  tokenId: string
}

/** De que parte a que parte do carro (0 = traseira, `PARTES_DO_CARRO` = frente); `null` = nenhuma. */
type ParteDoCarro = readonly [number, number] | null

export interface CarroNaCena extends PoseDoVagao {
  /** O que uma jogadora pode ver dele: fora do túnel e da linha oculta. */
  parte: ParteDoCarro
  /** O que não tem morro por cima. */
  semMorro: ParteDoCarro
}

export interface TremNaCena {
  trem: Trem
  piso: number
  andando: boolean
  /** A hora do mestre em que os carros estavam aqui, em ms. */
  quando: number
  carros: readonly CarroNaCena[]
  bordo: readonly QuemVai[]
}

export const comAParteAVista = (percurso: Percurso, poses: readonly PoseDoVagao[]): CarroNaCena[] =>
  poses.map((pose) => {
    const semMorro = parteFora(percurso, percurso.tunel, pose)
    return { ...pose, semMorro, parte: percurso.escondido === percurso.tunel ? semMorro : parteFora(percurso, percurso.escondido, pose) }
  })

function foraDaParte(parte: ParteDoCarro, carro: PoseDoVagao, frente: number, grid: number): boolean {
  if (parte === null) return true
  const k = ((frente * grid) / carro.comprimento + 0.5) * PARTES_DO_CARRO
  return k < parte[0] || k > parte[1]
}

/** Este lugar do carro tem morro por cima? */
export const lugarNoTunel = (carro: CarroNaCena, frente: number, grid: number): boolean => foraDaParte(carro.semMorro, carro, frente, grid)

/** As jogadoras não têm como ver este lugar do trem: ele está oculto, ou ali é túnel ou linha oculta. */
export const lugarEscondido = ({ secret }: Pick<Trem, 'secret'>, carro: CarroNaCena, frente: number, grid: number): boolean => secret === true || foraDaParte(carro.parte, carro, frente, grid)

/**
 * Quem está em cima do trem PARADO. Dentro do túnel só conta quem já ia nele (`Token.noTunel`): a ficha em pé no morro não está no vagão.
 * `podeIr` responde por quem está num lugar do trem que as jogadoras não veem (`escondido`); sem ele, ninguém: levada por um trem que não
 * vê, a jogadora saberia dele.
 */
export function quemEstaEmCima(tokens: readonly Token[], trem: Pick<TremNaCena, 'trem' | 'piso' | 'carros'>, grid: number, podeIr: (t: Token, escondido: boolean) => boolean = (_t, escondido) => !escondido): QuemVai[] {
  return tokens.flatMap((t) => {
    if (pisoDe(t) !== trem.piso) return []
    const lugar = lugarNoTrem(trem.carros, t, grid)
    if (lugar === null) return []
    const carro = trem.carros[lugar.vagao]
    const jaIa = t.noTunel === trem.trem.id
    if (!jaIa && lugarNoTunel(carro, lugar.frente, grid)) return []
    // Quem já ia sabe do trem, a não ser que ele inteiro tenha ficado oculto.
    const escondido = jaIa ? trem.trem.secret === true : lugarEscondido(trem.trem, carro, lugar.frente, grid)
    return podeIr(t, escondido) ? [{ tokenId: t.id, ...lugar }] : []
  })
}

/** Onde o trem do mapa está; `null` = a linha dele não serve mais, ou ele não cabe nela. */
export function lugarDoTremNoMapa(map: Pick<MapData, 'trilhos' | 'grid'>, trem: Trem): { percurso: Percurso; s: number; rumo: 1 | -1 } | null {
  const percurso = percursoDoTrem(map.trilhos, trem.trilho, map.grid)
  if (percurso === null || map.trilhos === undefined) return null
  const onde = noPercurso(percurso, map.trilhos, trem, map.grid)
  if (onde === null) return null
  return { percurso, rumo: onde.rumo, s: cabeNaLinha(percurso, trem.vagoes, map.grid) ? sDentroDaLinha(percurso, trem.vagoes, onde.s, onde.rumo, map.grid) : onde.s }
}

const carrosNoLugar = ({ percurso, s, rumo }: { percurso: Percurso; s: number; rumo: 1 | -1 }, trem: Trem, grid: number): CarroNaCena[] =>
  comAParteAVista(percurso, posicionar(percurso, trem.vagoes, s, rumo, grid))

/** O trem parado, só pelo que o mapa diz: o da cena que o relógio não anda. */
export function tremDoMapa(map: MapData, trem: Trem): TremNaCena | null {
  const onde = lugarDoTremNoMapa(map, trem)
  if (onde === null) return null
  const parado = { trem, piso: onde.percurso.piso, andando: false, quando: 0, carros: carrosNoLugar(onde, trem, map.grid) }
  return { ...parado, bordo: quemEstaEmCima(map.tokens, parado, map.grid) }
}

/** Os carros de cada trem que tem gente no túnel, no lugar que o mapa guarda; sem túnel no percurso, nenhum. */
const carrosDoMapa = new WeakMap<MapData, Map<string, readonly CarroNaCena[]>>()

function carrosComTunel(map: MapData, tremId: string): readonly CarroNaCena[] {
  let porTrem = carrosDoMapa.get(map)
  if (porTrem === undefined) {
    porTrem = new Map()
    carrosDoMapa.set(map, porTrem)
  }
  let carros = porTrem.get(tremId)
  if (carros === undefined) {
    const trem = map.trens?.find((t) => t.id === tremId)
    const onde = trem === undefined ? null : lugarDoTremNoMapa(map, trem)
    carros = trem === undefined || onde === null || onde.percurso.tunel.length === 0 ? [] : carrosNoLugar(onde, trem, map.grid)
    porTrem.set(tremId, carros)
  }
  return carros
}

/**
 * O trem dentro de cujo túnel esta ficha está, com morro de verdade por cima dela. A marca sozinha não diz isso: a linha oculta também a
 * põe, e lá é céu aberto. O mapa guarda o trem e quem vai nele num passo só, então o vagão está debaixo dela também entre dois passos.
 */
export function morroPorCima(map: MapData, t: Token): string | undefined {
  const tremId = tunelDaFicha(map, t)
  if (tremId === undefined) return undefined
  const carros = carrosComTunel(map, tremId)
  const lugar = lugarNoTrem(carros, t, map.grid)
  return lugar !== null && lugarNoTunel(carros[lugar.vagao], lugar.frente, map.grid) ? tremId : undefined
}

/** Na boca do túnel: `b` ainda está de fora, no mesmo vagão deste trem em que `a` já entrou. Entre as duas só há vagão, sem pedra. */
export function noMesmoVagao(map: MapData, tremId: string, a: Token, b: Token): boolean {
  const carros = carrosComTunel(map, tremId)
  const dela = lugarNoTrem(carros, a, map.grid)
  const dele = lugarNoTrem(carros, b, map.grid)
  return dela !== null && dele !== null && dela.vagao === dele.vagao && !lugarNoTunel(carros[dele.vagao], dele.frente, map.grid)
}

/** Há morro entre as duas fichas: uma vai no trem por dentro do túnel e a outra não vai com ela. */
export const separadasPeloMorro = (map: MapData, a: Token, b: Token): boolean => morroPorCima(map, a) !== morroPorCima(map, b)
