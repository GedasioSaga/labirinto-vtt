/**
 * OS MODELOS DA CASA LEVE (P30): tamanhos, cores e formas do telhado, e a leitura da tupla que o mapa guarda. Puro.
 */
import type { CasaLeve, PaletaDoBairro } from '../../types/mapa/cidade'
import { Blocos, caixaDosPontos, cantosDoRetangulo, dentroDoContorno, sorte, type Cantos } from './contas'

export const N = 0
export const X = 1
export const Y = 2
export const GIRO = 3
export const MODELO = 4
export const PINTURA = 5
export const COR = 6
export const BAIRRO = 7
export const MARCAS = 8
/** Em `MARCAS`: a casa está aberta no mapa do mestre. Só existe durante a conta do gesto, nunca no arquivo. */
export const MARCA_ABERTA = 1

/** Frente x fundo de cada modelo, em casas inteiras (é o que a planta de cômodos pede), do menor ao maior. */
export const MODELOS: readonly (readonly [frente: number, fundo: number])[] = [[4, 5], [4, 6], [5, 5], [5, 6], [5, 8], [6, 6], [6, 7], [6, 8], [7, 6], [7, 8], [8, 6], [10, 8]]

export type TelhaDaCasa = 'telhas' | 'tabuinhas' | 'ardosia' | 'palha'

export interface PaletaDeTelhados {
  readonly id: PaletaDoBairro
  readonly nome: string
  readonly tons: readonly (readonly [telha: TelhaDaCasa, cor: string])[]
}

/** As cores do bairro: 6 tons por paleta, cada um com a sua telha. Croma contido, da régua do telhado do programa. */
export const PALETAS: readonly PaletaDeTelhados[] = [
  { id: 'barro', nome: 'Barro', tons: [['telhas', '#a1654a'], ['telhas', '#8a5a46'], ['telhas', '#b0755a'], ['telhas', '#784635'], ['tabuinhas', '#7f7062'], ['telhas', '#96583f']] },
  { id: 'vinho', nome: 'Vinho', tons: [['telhas', '#85443a'], ['telhas', '#6a3f33'], ['telhas', '#97584a'], ['telhas', '#5f3a36'], ['ardosia', '#6f6963'], ['telhas', '#8f4e3e']] },
  { id: 'ardosia', nome: 'Ardósia', tons: [['ardosia', '#5b6670'], ['ardosia', '#6f7c88'], ['ardosia', '#4d5762'], ['telhas', '#656b72'], ['ardosia', '#625b69'], ['ardosia', '#7f8789']] },
  { id: 'musgo', nome: 'Musgo', tons: [['telhas', '#6b7455'], ['telhas', '#606a50'], ['telhas', '#7d8263'], ['telhas', '#525d47'], ['tabuinhas', '#7b7259'], ['telhas', '#6f7a63']] },
  { id: 'palha', nome: 'Palha', tons: [['palha', '#b39a5e'], ['palha', '#9a8155'], ['palha', '#c3aa72'], ['palha', '#a39478'], ['tabuinhas', '#745649'], ['palha', '#8c7c54']] },
]

/** Quantos tons cada paleta tem: a cor da casa vai de 0 a TONS - 1. */
export const TONS = 6
export const TINTAS = PALETAS.length * TONS
/** Formas de telhado que `lerPintura` conhece. */
export const PINTURAS = 24

/** O número único da cor que se vê: o jogador recebe este, que não diz de qual bairro a casa é. */
export function tintaDaCasa(paleta: PaletaDoBairro, cor: number): number {
  return Math.max(0, PALETAS.findIndex((p) => p.id === paleta)) * TONS + cor
}

export function telhaDaTinta(tinta: number): readonly [telha: TelhaDaCasa, cor: string] {
  return PALETAS[Math.floor(tinta / TONS)].tons[tinta % TONS]
}

export interface FormaDoTelhado {
  /** 0 quatro águas, 1 duas, 2 meia-tacaniça. */
  readonly aguas: number
  readonly atraves: boolean
  readonly chamine: boolean
  readonly mansarda: boolean
}

/** O número da pintura guarda a forma do telhado. A cor fica fora: trocar a paleta não mexe na casa. */
export const lerPintura = (p: number): FormaDoTelhado => ({ aguas: p % 3, atraves: Math.floor(p / 3) % 2 === 1, chamine: Math.floor(p / 6) % 2 === 1, mansarda: Math.floor(p / 12) % 2 === 1 })

export function sortearPintura(semente: number, x: number, y: number, [w, d]: readonly [number, number]): number {
  const q = (k: number): number => sorte(semente, 31, Math.round(x * 4), Math.round(y * 4), k)
  const quaseQuadrada = Math.abs(w - d) <= 1
  const r = q(0)
  const aguas = r < (quaseQuadrada ? 0.5 : 0.66) ? 1 : r < 0.84 ? 2 : 0
  const aoComprido = d > w
  const atraves = q(1) < (quaseQuadrada ? 0.5 : 0.12) ? !aoComprido : aoComprido
  return aguas + (atraves ? 3 : 0) + (q(2) < 0.4 ? 6 : 0) + (w * d >= 40 && q(3) < 0.35 ? 12 : 0)
}

/** O retângulo de uma casa: o que a tupla do mestre e a do jogador têm em comum. */
export interface LugarDaCasa {
  readonly x: number
  readonly y: number
  readonly giro: number
  readonly modelo: number
}

export const lugarDaCasa = (casa: CasaLeve): LugarDaCasa => ({ x: casa[X], y: casa[Y], giro: casa[GIRO], modelo: casa[MODELO] })

export function cantosDoLugar({ x, y, giro, modelo }: LugarDaCasa, folga = 0): Cantos {
  const [w, d] = MODELOS[modelo]
  return cantosDoRetangulo(x, y, giro, w, d, folga)
}

/** O contorno é visto por fora: a parede da casa segura o olhar bem em cima da linha. Em casas da grade. */
const FOLGA_DO_CONTORNO = 0.15
const AMOSTRAS_POR_LADO = 4

/** Os pontos do mundo que dizem se a casa está à vista: um deles basta. O recorte da jogadora e a tela dela usam os mesmos. */
export function contornoVisto(lugar: LugarDaCasa, grade: number): readonly { readonly x: number; readonly y: number }[] {
  const cantos = cantosDoLugar(lugar, FOLGA_DO_CONTORNO)
  return cantos.flatMap(([x, y], i) => {
    const [fx, fy] = cantos[(i + 1) % cantos.length]
    return Array.from({ length: AMOSTRAS_POR_LADO }, (_, k) => {
      const t = k / AMOSTRAS_POR_LADO
      return { x: (x + (fx - x) * t) * grade, y: (y + (fy - y) * t) * grade }
    })
  })
}

export const cantosDaCasa = (casa: CasaLeve, folga = 0): Cantos => cantosDoLugar(lugarDaCasa(casa), folga)

interface CasaNoIndice {
  readonly casa: CasaLeve
  readonly P: Cantos
}

const indices = new WeakMap<readonly CasaLeve[], Blocos<CasaNoIndice>>()

/** O índice das casas desta lista: feito uma vez por lista (cada gesto cria a sua). */
export function indiceDasCasas(casas: readonly CasaLeve[]): Blocos<CasaNoIndice> {
  let indice = indices.get(casas)
  if (indice === undefined) {
    indice = new Blocos<CasaNoIndice>(16)
    for (const casa of casas) {
      const P = cantosDaCasa(casa)
      indice.por(caixaDosPontos(P), { casa, P })
    }
    indices.set(casas, indice)
  }
  return indice
}

/** A casa debaixo do ponto (em casas da grade da cidade), ou `null`. */
export function casaNoPonto(casas: readonly CasaLeve[], x: number, y: number): CasaLeve | null {
  return indiceDasCasas(casas).perto([x, y, x, y]).find(({ P }) => dentroDoContorno(P, x, y))?.casa ?? null
}
