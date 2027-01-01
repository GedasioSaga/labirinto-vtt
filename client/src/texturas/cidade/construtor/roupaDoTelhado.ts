/**
 * O TELHADO QUE O CONSTRUTOR ESCOLHEU, lido da tupla que o pintor recebe: a cor livre, as formas que as cidades de hoje não têm e a
 * altura do prédio. O estilo por bairro sai daqui: a casa traz a roupa dela, e na mesma rua cabem telha, terraço branco e laje. A casa
 * de hoje volta `null`, e o pintor faz com ela o de sempre. Puro.
 */
import type { ModeloDoTeto } from '../../../lib/telhado/paletas'
import { sorte } from '../../../regras/cidade/contas'
import type { Cor, FormaDaVeste, VesteDaCasa } from '../../../regras/cidade/estilo'
import type { TelhaDoImperio } from '../../../regras/cidade/imperio/estilos'
import { ehVila, materialDaTinta, medidaDoModelo, temRoupaPropria } from '../../../regras/cidade/modelos'
import { ESTILOS } from '../../../regras/construtor/catalogo'
import { telhadoDaPintura } from '../../../regras/construtor/roupaDeHoje'
import type { FormaDoTelhado, MaterialDoTelhado } from '../../../regras/construtor/tipos'
import type { CasaVista } from '../../../types/mapa/cidade'
import { corDeLonge, type TintasDaCasa } from '../branca/telhadoBranco'
import type { LajeDeHoje } from './lajeDeHoje'

export interface RoupaDoTelhado {
  readonly pintura: number
  readonly telha: ModeloDoTeto | TelhaDoImperio
  readonly cor: string
  readonly patio?: true
  /** Ausentes = ele só trocou a cor: a altura e o alcance da sombra são os de hoje. */
  readonly altura?: number
  readonly alcance?: number
  readonly veste?: VesteDaCasa
  /** A parede e a tinta desta casa, no lugar das da cidade branca. */
  readonly tintas?: TintasDaCasa
  readonly laje?: LajeDeHoje
}

const BRANCAS: Readonly<Partial<Record<FormaDoTelhado, FormaDaVeste>>> = { cubo: 'reto', cupula: 'cupula', cone: 'cone', abobada: 'abobada' }
/** O número de `lerPintura`: o curvo tem duas águas; os outros que só o Construtor tem, quatro. */
const AGUAS: Readonly<Partial<Record<FormaDoTelhado, number>>> = { duas: 1, meia: 2, curvo: 1 }
/** A sombra do prédio não passa disto, em casas: é o que a repintura em volta de uma casa alcança. */
const MAIS_ALTO = 5.5
/** Dos andares baixos aos altos cada um sobe menos: o prédio de 12 não cobre a rua inteira. */
const ANDARES_BAIXOS = 5
const DE_TELHA: ReadonlySet<FormaDoTelhado> = new Set(['duas', 'meia'])

const emNumeros = (cor: string): Cor => [parseInt(cor.slice(1, 3), 16), parseInt(cor.slice(3, 5), 16), parseInt(cor.slice(5, 7), 16)]

const DE_CAL = Object.values(ESTILOS.costeiro.cores).flatMap((p) => (p?.parede === undefined ? [] : [{ parede: p.parede, cores: new Set(p.tons.map(([, cor]) => cor)) }]))
/** A parede da casa de cal é a da paleta de onde veio a cor dela; a cor livre fica com a branca. */
const paredeDaCor = (cor: string): Cor => (DE_CAL.find((p) => p.cores.has(cor)) ?? DE_CAL[0]).parede

function telhaDaForma(forma: FormaDoTelhado, material: MaterialDoTelhado): ModeloDoTeto | TelhaDoImperio {
  if (forma === 'curvo') return 'curva'
  if (forma === 'terraco') return 'terraco'
  // O pátio no meio é do pintor da capital, que só conhece a telha dele.
  if (material === 'cal' || material === 'laje' || (forma === 'patio' && material !== 'curva' && material !== 'terraco')) return 'telhas'
  return material
}

export function roupaDoConstrutor([x, y, , modelo, pintura, tinta]: CasaVista['c']): RoupaDoTelhado | null {
  if (!temRoupaPropria(pintura, tinta)) return null
  const { forma, atraves, chamine, mansarda, andares } = telhadoDaPintura(pintura)
  const [material, cor] = materialDaTinta(tinta)
  const [w, d] = medidaDoModelo(modelo)
  const q = (k: number): number => sorte(151, Math.round(x * 8), Math.round(y * 8), k)
  const h = Math.floor(q(0) * 1e6)
  const subida = Math.max(0, andares - 1) * (andares > ANDARES_BAIXOS ? 0.42 : 0.55)
  const altura = Math.min(MAIS_ALTO, 0.75 + (w * d) / 110 + subida + q(1) * 0.14)
  const comum = { cor, pintura: (AGUAS[forma] ?? 0) + (atraves ? 3 : 0) + (chamine ? 6 : 0) + (mansarda && DE_TELHA.has(forma) && andares !== 1 ? 12 : 0), telha: telhaDaForma(forma, material), ...(andares === 0 ? {} : { altura, alcance: altura + 0.3 }) }
  const branca = BRANCAS[forma]
  if (branca !== undefined) {
    return { ...comum, altura, alcance: Math.max(3.8, altura), veste: { forma: branca, alto: altura, h, terraco: forma === 'cubo' && h % 10 < 4, faixa: h % 7 < 3 }, tintas: { parede: paredeDaCor(cor), tinta: emNumeros(cor) } }
  }
  if (forma === 'laje') return { ...comum, altura, alcance: altura + 0.3, laje: { cor: emNumeros(cor), h, andares } }
  return { ...comum, ...(forma === 'patio' || (andares === 0 && ehVila(modelo)) ? { patio: true } : {}) }
}

/** A cor da casa quando ela é só um retângulo, de longe. */
export const corDeLongeDaRoupa = ({ veste, tintas, cor }: RoupaDoTelhado): Cor => (veste === undefined || tintas === undefined ? emNumeros(cor) : corDeLonge(veste, tintas))
