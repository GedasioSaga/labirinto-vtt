/**
 * O PINHEIRO OLHADO DO ALTO (não é carimbo): quatro ou cinco saias de galho, uma em cima da outra e menores para o meio,
 * com a ponta fora do centro, para cima e para a esquerda. É esse desvio que faz a copa parecer alta: sem ele o cone lia
 * como uma estrela deitada no chão. O verde (`pinheiroDeCima.ts`) e o nevado (`pinheiroDeCimaNevado.ts`) usam os mesmos
 * galhos no mesmo lugar, para um mapa trocar de estação sem a árvore mudar de forma.
 */
import { misturar, type Rgb } from '../../texturas/ruido'
import { poligono, type Ponto } from '../../texturas/meioTermo/moveis/formas'
import type { Cena } from '../../texturas/meioTermo/moveis/motor'
import { sorteioDaPeca, tomDaEscada, VOLTA, LUZ_X, LUZ_Y } from './_folha'
import { eixoAte, pena, type LuzDaPena, type NeveDaPena } from './_penas'
import type { ContextoDoCarimbo } from './pintura'

export interface CoresDoPinheiro {
  /** Da saia de baixo à ponta que pega sol. */
  readonly escada: readonly Rgb[]
  /** Para onde o lado da sombra puxa. */
  readonly marrom: Rgb
  readonly nervura: Rgb
  /** A cor em que o motor levanta o ponto escuro demais. */
  readonly piso: Rgb
}

/** Uma saia, de baixo para cima. As medidas são frações do raio da copa. */
export interface Saia {
  readonly raio: number
  readonly galhos: readonly [number, number]
  readonly largura: number
  readonly tom: number
}

export interface Pinheiro {
  readonly raio: number
  readonly cores: CoresDoPinheiro
  readonly saias: readonly Saia[]
  /** Quantos px a ponta anda do centro. */
  readonly desvio: readonly [number, number]
  /** Quanto o comprimento muda de galho para galho, e quanto a saia inteira foge do círculo. */
  readonly desigual: number
  readonly torta: number
  /** Soma à semente. Sem ele, dois verdes lado a lado no mapa eram a mesma árvore pintada de outra cor. */
  readonly salto?: number
}

/** O que muda de uma árvore para outra, além do sorteio dos galhos. */
interface Feitio {
  /** Fração do raio inteiro: a nova e a velha. */
  readonly tamanho: number
  /** O lado que cresceu menos, encostado na vizinha: para onde (rad) e quanto encolhe. */
  readonly curto: readonly [number, number]
  /** Galhos a mais ou a menos em cada saia: a cheia e a rala. */
  readonly galhos: number
}

/**
 * Um feitio por desenho. Só com o sorteio dos galhos, os oito eram a mesma roda, e a mata lia como carimbo repetido. O lado
 * curto nunca é o de cima à esquerda, que é para onde a ponta vai: ali as saias de cima passariam das de baixo.
 */
const FEITIOS: readonly Feitio[] = [
  { tamanho: 1, curto: [1.7, 0.08], galhos: 0 },
  { tamanho: 0.88, curto: [0.2, 0.2], galhos: -1 },
  { tamanho: 0.97, curto: [2.2, 0.2], galhos: 1 },
  { tamanho: 0.8, curto: [1.2, 0.06], galhos: -2 },
  { tamanho: 1, curto: [-0.7, 0.21], galhos: 0 },
  { tamanho: 0.92, curto: [0.9, 0.17], galhos: 1 },
  { tamanho: 0.84, curto: [2.7, 0.15], galhos: 0 },
  { tamanho: 0.98, curto: [0.5, 0.24], galhos: -1 },
]

/** A neve do galho que aponta para `rumo`, na saia `k`; `sorte` é o sorteio dele. Sem resposta = galho limpo. */
export type NeveDoGalho = (rumo: number, k: number, sorte: number) => NeveDaPena | undefined

/**
 * O feitio do galho é um bico: largo onde sai de baixo da saia de cima e fechando até a ponta. Largo no meio, como a
 * folha da palmeira, a copa lia como um pé de samambaia.
 */
function perfilDoGalho(t: number): number {
  return (0.72 + 0.28 * Math.min(1, t * 4)) * (0.1 + 0.9 * Math.pow(1 - Math.pow(t, 1.35), 0.9))
}

const DO_GALHO: Omit<LuzDaPena, 'nervura'> = { dobra: 0.15, queda: 0.12, ponta: 0.12, pe: 0.2, atePe: 0.6, variado: 0.18, foliolo: 0.2, vale: 0.2, forcaDaNervura: 0.55 }

/** Até que fração do raio a saia de cima tapa com certeza: o galho de baixo começa aí, porque desenhar o resto só gastava tempo. */
const TAPA = 0.6

/** O menor pedaço de galho, em px, que ainda aparece para fora da saia de cima. */
const GALHO_MINIMO = 5

/** Até onde vai a massa, em fração do alcance dos galhos de baixo, e em quantos lados ela é cortada. */
const DA_MASSA = 0.76
const LADOS_DA_MASSA = 26

/** Px entre duas agulhas do galho: abaixo disto elas viram chuvisco a 64 px por casa. */
const PASSO = 2.9

function porGalho(c: ContextoDoCarimbo, cena: Cena, p: Pinheiro, x: number, y: number, rumo: number, longe: number, largura: number, tom: number, numero: number, alto: number, pe: number, neve?: NeveDaPena): void {
  // No lado curto, o galho de baixo pode caber inteiro debaixo da saia de cima: não há o que pintar.
  if (longe - pe < GALHO_MINIMO) return
  const sorte = sorteioDaPeca(c.semente + (p.salto ?? 0), 13400 + numero * 41)
  const paraALuz = Math.cos(rumo) * LUZ_X + Math.sin(rumo) * LUZ_Y
  const doTom = tom + (paraALuz > 0 ? 1 : 0.25) * paraALuz + (sorte(0, 5) - 0.5) * 0.5
  const verde = tomDaEscada(p.cores.escada, doTom)
  const nervura = misturar(tomDaEscada(p.cores.escada, doTom + 1.2), p.cores.nervura, 0.4)
  const { forma, textura } = pena(
    {
      ...eixoAte(x + Math.cos(rumo) * pe, y + Math.sin(rumo) * pe, rumo, longe - pe, (sorte(0, 6) - 0.5) * 0.4),
      // Do galho quase todo coberto só sai a ponta, que é estreita: na largura inteira, ela lia como caco solto.
      largura: Math.min(largura, longe - pe),
      perfil: perfilDoGalho,
      passo: PASSO,
      abre: [0.88, 0.46],
      corte: 0.3,
      bico: 0.5,
      haste: [1.4, 0.5],
      desigual: 0.32,
      falta: 0.04,
      sorte,
    },
    { ...DO_GALHO, pe: pe === 0 ? 0.06 : DO_GALHO.pe, nervura },
    neve,
  )
  cena.partes.push(
    c.peca(forma, { classe: 'liso', rgb: misturar(verde, p.cores.marrom, 0.34 * Math.max(0, -paraALuz)) }, {
      bisel: 0,
      contorno: 0.14,
      semente: 20 + numero,
      textura,
      projeta: { dist: alto, forca: 0.26, suave: alto * 0.7 },
    }),
  )
}

/** Põe as saias, de baixo para cima, e devolve onde ficou a ponta. */
export function porPinheiro(c: ContextoDoCarimbo, cena: Cena, p: Pinheiro, neve?: NeveDoGalho): readonly [number, number] {
  cena.corDoPiso = p.cores.piso
  const semente = c.semente + (p.salto ?? 0)
  const geral = sorteioDaPeca(semente, 13000)
  // A ponta aponta sempre para cima e para a esquerda, com uns 20 graus de folga para os oito não ficarem iguais.
  const para = Math.atan2(-0.62, -0.78) + (geral(0, 1) - 0.5) * 0.7
  const feitio = FEITIOS[semente % FEITIOS.length]
  const raio = p.raio * feitio.tamanho
  const quanto = (p.desvio[0] + (p.desvio[1] - p.desvio[0]) * geral(0, 2)) * feitio.tamanho
  const torta = (rumo: number): number => {
    const ondas = p.torta * (0.5 + 0.5 * Math.cos(2 * rumo + geral(0, 3) * VOLTA)) + p.torta * 0.6 * (0.5 + 0.5 * Math.cos(3 * rumo + geral(0, 4) * VOLTA))
    return (1 - ondas) * (1 - feitio.curto[1] * Math.pow(Math.max(0, Math.cos(rumo - feitio.curto[0])), 1.4))
  }
  const centro = (k: number): readonly [number, number] => [(Math.cos(para) * quanto * k) / (p.saias.length - 1), (Math.sin(para) * quanto * k) / (p.saias.length - 1)]
  // A massa: o escuro que fecha a copa por baixo dos galhos. Segue o contorno dela: em disco, aparecia no lado curto.
  const beira = Array.from({ length: LADOS_DA_MASSA }, (_, i): Ponto => {
    const rumo = (i / LADOS_DA_MASSA) * VOLTA
    const longe = raio * DA_MASSA * torta(rumo) * (1 - 0.5 * p.desigual)
    return [Math.cos(rumo) * longe, Math.sin(rumo) * longe]
  })
  cena.partes.push(c.peca(poligono(beira), { classe: 'liso', rgb: p.cores.piso }, { bisel: 0, contorno: 0, semente: 3 }))
  p.saias.forEach((saia, k) => {
    const sorte = sorteioDaPeca(semente, 13100 + k * 29)
    const [x, y] = centro(k)
    const deCima = k + 1 < p.saias.length ? p.saias[k + 1].raio * raio * TAPA : 0
    const [cx, cy] = deCima > 0 ? centro(k + 1) : [x, y]
    const pe = (rumo: number): number => (deCima === 0 ? 0 : Math.max(1, deCima * torta(rumo) + (cx - x) * Math.cos(rumo) + (cy - y) * Math.sin(rumo)))
    const quantos = Math.max(5, saia.galhos[0] + feitio.galhos + Math.floor(sorte(0, 1) * (saia.galhos[1] - saia.galhos[0] + 1)))
    const fase = c.giro + sorte(0, 2) * VOLTA
    const R = raio * saia.raio
    const largura = raio * saia.largura
    const postos = Array.from({ length: quantos }, (_, i) => {
      const rumo = fase + ((i + (sorte(i, 3) - 0.5) * 0.5) / quantos) * VOLTA
      return { rumo, longe: R * torta(rumo) * (1 - p.desigual * sorte(i, 4)) }
    })
    // O forro: galhos mais curtos e escuros nos vãos da saia de baixo, para o chão não aparecer no meio da copa.
    if (k === 0) {
      postos.forEach((g, i) => {
        const rumo = g.rumo + (VOLTA / quantos) * 0.5
        porGalho(c, cena, p, x, y, rumo, g.longe * 0.82, largura * 0.95, saia.tom - 0.1, 900 + i, 0, pe(rumo))
      })
    }
    const ordem = postos.map((_, i) => i).sort((a, b) => sorte(a, 9) - sorte(b, 9))
    for (const i of ordem) {
      const g = postos[i]
      porGalho(c, cena, p, x, y, g.rumo, g.longe, largura * (0.9 + 0.2 * sorte(i, 5)), saia.tom, k * 40 + i, k === 0 ? 3 : 6, pe(g.rumo), neve?.(g.rumo, k, sorte(i, 6)))
    }
  })
  return centro(p.saias.length - 1)
}
