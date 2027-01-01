/**
 * OS MODELOS DA CASA LEVE (P30): tamanhos, cores e formas do telhado, e a leitura da tupla que o mapa guarda. Puro.
 */
import type { CasaLeve, CasaVista, PaletaDoBairro, PecaDoMuro } from '../../types/mapa/cidade'
import type { MaterialDoTelhado } from '../construtor/tipos'
import { PALETAS_DO_IMPERIO, VILAS, type TelhaDoImperio } from './imperio/estilos'
import { Blocos, caixaDosPontos, cantosDoRetangulo, comprimento, dentroDoContorno, sorte, type Cantos, type Ponto } from './contas'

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
/** Em `MARCAS`: a casa está em cima de uma ponte. Sai e volta com a ponte, e não abre. */
export const MARCA_DA_PONTE = 2
/** A casa em cima de uma ponte: conta na cidade, sai e volta com a ponte, e não abre. */
export const naPonte = (c: CasaLeve): boolean => (c[MARCAS] & MARCA_DA_PONTE) !== 0

/** Frente x fundo de cada modelo, em casas inteiras (é o que a planta de cômodos pede), do menor ao maior: as comuns, os dois armazéns e as vilas dos nobres. */
export const MODELOS: readonly (readonly [frente: number, fundo: number])[] = [[4, 5], [4, 6], [5, 5], [5, 6], [5, 8], [6, 6], [6, 7], [6, 8], [7, 6], [7, 8], [8, 6], [10, 8], [12, 8], [14, 8], ...VILAS]
/** Daqui em diante o número guarda a própria medida, em centésimos de casa: a casa que o mestre puxou pelo lado. A lista acima cresce sem encostar nele. */
const MEDIDA_LIVRE = 1000
const [CENTESIMOS, POR_LADO] = [100, 100_000]
export function modeloDaMedida(frente: number, fundo: number): number {
  const daLista = MODELOS.findIndex(([w, d]) => w === frente && d === fundo)
  return daLista >= 0 ? daLista : MEDIDA_LIVRE + Math.round(frente * CENTESIMOS) * POR_LADO + Math.round(fundo * CENTESIMOS)
}
/** Frente x fundo da casa deste modelo. */
export function medidaDoModelo(modelo: number): readonly [frente: number, fundo: number] {
  if (modelo < MEDIDA_LIVRE) return MODELOS[modelo]
  const v = modelo - MEDIDA_LIVRE
  return [Math.floor(v / POR_LADO) / CENTESIMOS, (v % POR_LADO) / CENTESIMOS]
}
/** A casa que o mestre puxou pelo lado: a medida é dela, e não a de um modelo da lista. */
export const ehMedidaLivre = (modelo: number): boolean => modelo >= MEDIDA_LIVRE
const [MENOR_LADO, MAIOR_LADO] = [1, 100]
/** O número veio de um arquivo: é um modelo da lista, ou uma medida que uma casa pode ter? */
export function serveDeModelo(modelo: number): boolean {
  if (modelo < MODELOS.length) return true
  return ehMedidaLivre(modelo) && medidaDoModelo(modelo).every((lado) => lado >= MENOR_LADO && lado <= MAIOR_LADO)
}
/** Os dois que vêm depois destes são os armazéns: só nascem na beira do cais, e o sorteio das casas não os conhece. */
export const CASAS_COMUNS = 12
/** Dali em diante são as vilas com pátio, que só o bairro dos nobres da capital sorteia. */
export const PRIMEIRA_VILA = CASAS_COMUNS + 2
export const ehArmazem = (modelo: number): boolean => modelo >= CASAS_COMUNS && modelo < PRIMEIRA_VILA
/** A casa grande da capital, com pátio. A medida livre não é uma: nela é a forma do telhado que diz. */
export const ehVila = (modelo: number): boolean => modelo >= PRIMEIRA_VILA && !ehMedidaLivre(modelo)

export type TelhaDaCasa = 'telhas' | 'tabuinhas' | 'ardosia' | 'palha' | TelhaDoImperio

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

/** Daqui em diante são as cores das casas da capital. A casa branca começa em 100 (`estilo.ts`). */
export const TINTA_DO_IMPERIO = 200

/** O telhado que o mestre vestiu no Construtor: daqui em diante a pintura guarda os andares, e a cor, o material e o tom inteiros. */
export const POR_ANDAR = 384
const COR_LIVRE = 0x1000000
export const ehCorLivre = (cor: number): boolean => cor >= COR_LIVRE
/** Número guardado em arquivo: material novo entra no fim. */
export const MATERIAIS_GUARDADOS: readonly MaterialDoTelhado[] = ['telhas', 'ardosia', 'tabuinhas', 'palha', 'curva', 'terraco', 'cal', 'laje']
export const corLivre = (material: MaterialDoTelhado, cor: string): number => (MATERIAIS_GUARDADOS.indexOf(material) + 1) * COR_LIVRE + Number.parseInt(cor.slice(1), 16)
/** O número veio de um arquivo: é um dos tons da paleta, ou uma cor livre de um material que existe? */
export const serveDeCor = (cor: number): boolean => cor < TONS || (ehCorLivre(cor) && Math.floor(cor / COR_LIVRE) <= MATERIAIS_GUARDADOS.length)
/** A casa traz a roupa dela, e nem a paleta do bairro nem o estilo da cidade a trocam. `cor` = a da tupla ou a tinta que se vê. */
export const temRoupaPropria = (pintura: number, cor: number): boolean => pintura >= POR_ANDAR || ehCorLivre(cor)

/** O número único da cor que se vê: o jogador recebe este, que não diz de qual bairro a casa é. */
export function tintaDaCasa(paleta: PaletaDoBairro, cor: number): number {
  if (ehCorLivre(cor)) return cor
  const daCapital = PALETAS_DO_IMPERIO.findIndex((p) => p.id === paleta)
  if (daCapital >= 0) return TINTA_DO_IMPERIO + daCapital * TONS + cor
  return Math.max(0, PALETAS.findIndex((p) => p.id === paleta)) * TONS + cor
}

export function materialDaTinta(tinta: number): readonly [material: MaterialDoTelhado, cor: string] {
  if (!ehCorLivre(tinta)) return telhaDaTinta(tinta)
  return [MATERIAIS_GUARDADOS[Math.floor(tinta / COR_LIVRE) - 1] ?? 'telhas', '#' + (tinta % COR_LIVRE).toString(16).padStart(6, '0')]
}

/** A cal e a laje são terraços para quem só conhece telha. */
export function telhaDaTinta(tinta: number): readonly [telha: TelhaDaCasa, cor: string] {
  if (ehCorLivre(tinta)) {
    const [material, cor] = materialDaTinta(tinta)
    return [material === 'cal' || material === 'laje' ? 'terraco' : material, cor]
  }
  if (tinta >= TINTA_DO_IMPERIO) return PALETAS_DO_IMPERIO[Math.floor((tinta - TINTA_DO_IMPERIO) / TONS)].tons[(tinta - TINTA_DO_IMPERIO) % TONS]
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

/** O tipo de uma `PecaDoMuro`. */
export const TRECHO = 0
export const TORRE = 1
export const PORTAO = 2

/** O retângulo de uma casa: o que a tupla do mestre e a do jogador têm em comum. */
export interface LugarDaCasa {
  readonly x: number
  readonly y: number
  readonly giro: number
  readonly modelo: number
  /** A peça de muralha traz as medidas dela, e o modelo não conta. */
  readonly medida?: readonly [comprimento: number, largura: number]
  /** Torre: um círculo com `medida` de diâmetro. */
  readonly redonda?: true
}

export const lugarDaCasa = (casa: CasaLeve): LugarDaCasa => ({ x: casa[X], y: casa[Y], giro: casa[GIRO], modelo: casa[MODELO] })

export const lugarDaPeca = ([tipo, x, y, giro, comprimento, largura]: PecaDoMuro): LugarDaCasa => ({ x, y, giro, modelo: 0, medida: [comprimento, largura], ...(tipo === TORRE ? { redonda: true } : {}) })

/** O lugar do que a jogadora conhece: casa ou peça de muralha. */
export const lugarDaVista = ({ c: [x, y, giro, modelo], m, o }: CasaVista): LugarDaCasa =>
  (o !== undefined ? { x, y, giro, modelo, medida: [o[0][4], o[0][5]] } : m === undefined ? { x, y, giro, modelo } : lugarDaPeca([m[0], x, y, giro, m[1], m[2]]))

export function cantosDoLugar({ x, y, giro, modelo, medida }: LugarDaCasa, folga = 0): Cantos {
  const [w, d] = medida ?? medidaDoModelo(modelo)
  return cantosDoRetangulo(x, y, giro, w, d, folga)
}

/** O contorno é visto por fora: a parede da casa segura o olhar bem em cima da linha. Em casas da grade. */
const FOLGA_DO_CONTORNO = 0.15
const AMOSTRAS_POR_LADO = 4
/** No muro as amostras são juntas, em casas: a nesga de trecho entre duas torres também se vê. */
const PASSO_NO_MURO = 0.5
const AMOSTRAS_DA_TORRE = 12

/** A volta de um círculo em `lados` pontos. */
export const voltaDoCirculo = (x: number, y: number, raio: number, lados: number): Ponto[] =>
  Array.from({ length: lados }, (_, k): Ponto => [x + Math.cos((k / lados) * Math.PI * 2) * raio, y + Math.sin((k / lados) * Math.PI * 2) * raio])

/** Os pontos do mundo que dizem se a casa está à vista: um deles basta. O recorte da jogadora e a tela dela usam os mesmos. */
export function contornoVisto(lugar: LugarDaCasa, grade: number): readonly { readonly x: number; readonly y: number }[] {
  if (lugar.redonda === true && lugar.medida !== undefined) {
    return voltaDoCirculo(lugar.x, lugar.y, lugar.medida[0] / 2 + FOLGA_DO_CONTORNO, AMOSTRAS_DA_TORRE).map(([x, y]) => ({ x: x * grade, y: y * grade }))
  }
  const cantos = cantosDoLugar(lugar, FOLGA_DO_CONTORNO)
  return cantos.flatMap(([x, y], i) => {
    const [fx, fy] = cantos[(i + 1) % cantos.length]
    const quantas = lugar.medida === undefined ? AMOSTRAS_POR_LADO : Math.max(AMOSTRAS_POR_LADO, Math.ceil(comprimento(fx - x, fy - y) / PASSO_NO_MURO))
    return Array.from({ length: quantas }, (_, k) => {
      const t = k / quantas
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
