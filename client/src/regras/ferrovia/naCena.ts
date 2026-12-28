/**
 * O TREM NA CENA (28/12/2026): os carros já no lugar, o tanto de cada um que se vê de fora do túnel e quem vai em cima. É o que o mestre
 * entrega à sala; quem corta para cada jogadora é `net/sessao/trensNaSessao.ts`. Pura.
 */
import type { MapData, Token } from '../../types/map'
import type { Trem } from '../../types/mapa/trens'
import { pisoDe } from '../../lib/pisoDaEntidade'
import { cabeNaLinha, PARTES_DO_CARRO, parteAVista, posicionar, sDentroDaLinha, type PoseDoVagao } from './composicao'
import { noPercurso, percursoDoTrem, type Percurso } from './percurso'
import { lugarNoTrem, type LugarNoVagao } from './quemVai'

export interface QuemVai extends LugarNoVagao {
  tokenId: string
}

export interface CarroNaCena extends PoseDoVagao {
  /** De que parte a que parte (0 = traseira, `PARTES_DO_CARRO` = frente) ele está fora do túnel; `null` = inteiro dentro. */
  parte: readonly [number, number] | null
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

export const comAParteAVista = (percurso: Percurso, poses: readonly PoseDoVagao[]): CarroNaCena[] => poses.map((pose) => ({ ...pose, parte: parteAVista(percurso, pose) }))

/** Este lugar do carro está dentro do túnel? */
export function lugarNoTunel(carro: CarroNaCena, frente: number, grid: number): boolean {
  if (carro.parte === null) return true
  const k = ((frente * grid) / carro.comprimento + 0.5) * PARTES_DO_CARRO
  return k < carro.parte[0] || k > carro.parte[1]
}

/**
 * Quem está em cima do trem PARADO. Dentro do túnel só conta quem já ia nele (`Token.noTunel`): a ficha em pé no morro, por cima do
 * trem escondido, não vai junto. `todos` conta também essa: é a cena que abre, em que a marca ainda não foi posta.
 */
export function quemEstaEmCima(tokens: readonly Token[], trem: Pick<TremNaCena, 'trem' | 'piso' | 'carros'>, grid: number, todos = false): QuemVai[] {
  return tokens.flatMap((t) => {
    if (pisoDe(t) !== trem.piso) return []
    const lugar = lugarNoTrem(trem.carros, t, grid)
    if (lugar === null) return []
    const conta = todos || t.noTunel === trem.trem.id || !lugarNoTunel(trem.carros[lugar.vagao], lugar.frente, grid)
    return conta ? [{ tokenId: t.id, ...lugar }] : []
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

/** O trem parado, só pelo que o mapa diz: o da cena que o relógio não anda. */
export function tremDoMapa(map: MapData, trem: Trem): TremNaCena | null {
  const onde = lugarDoTremNoMapa(map, trem)
  if (onde === null) return null
  const { percurso, s, rumo } = onde
  const parado = { trem, piso: percurso.piso, andando: false, quando: 0, carros: comAParteAVista(percurso, posicionar(percurso, trem.vagoes, s, rumo, map.grid)) }
  return { ...parado, bordo: quemEstaEmCima(map.tokens, parado, map.grid) }
}
