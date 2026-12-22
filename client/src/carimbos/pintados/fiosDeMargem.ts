/**
 * FIOS DE ONDA DA MARGEM (22/12/2026): os fios claros que repetem o contorno da terra por dentro da água, vistos de cima. O
 * mestre risca a margem do rio, do lago ou do cais, ou dá a volta num casco, e o sentido do risco escolhe o lado da terra: ela
 * fica à esquerda da mão.
 *
 * Como lê a 25% de zoom: duas ou três linhas finas que acompanham a margem e vão sumindo para o fundo.
 *
 * Por que é assim: a terra fica no alto e a beira passa no meio do quadro, como na franja de grama, então as duas saem com o
 * mesmo gesto. O módulo é curto para acompanhar a curva. Todo desenho acaba na mesma altura e deitado, e a ponta esmaece por
 * cima da do vizinho: na reta a emenda some, e na curva vira onda que passa por trás de onda.
 */
import type { Ponto } from '../../texturas/meioTermo/moveis/formas'
import { ruido, type Cena } from '../../texturas/meioTermo/moveis/motor'
import type { DefinicaoDeCarimbo } from '../embutidos'
import type { Rgb } from '../../texturas/ruido'
import { sorteioDaPeca, VOLTA } from './_folha'
import { AGUA, BRASA, girado, porOndas, PX, type Pincelada, type TintaDaOnda } from './_ondas'
import { carimboPintado, type CarimboPintado, type ContextoDoCarimbo } from './pintura'

export type FioDeMargem = CarimboPintado & Pick<DefinicaoDeCarimbo, 'traco'>

const CASAS = 1.2
/** O modo Traço solta um módulo a cada 0,8 do tamanho. */
const ESPACO = 0.8
const MODULO = CASAS * ESPACO * PX
/** Até onde o fio vai além do módulo, para esmaecer por cima do vizinho, em px. */
const SOBRA = 4.5

/** Um pedaço do fio dentro do módulo, de 0 a 1. O que começa em 0 ou acaba em 1 emenda com o do vizinho. */
type Trecho = readonly [number, number]
const INTEIRO: readonly Trecho[] = [[0, 1]]

/** Um fio da margem: a distância da terra (em casas), a meia grossura (px), a força e o tremido (px). */
interface Fio {
  readonly longe: number
  readonly meia: number
  readonly forca: number
  readonly treme: number
  /** Quanto a ponta dele entra na água, de 0 a 1: só o de perto corre o risco de subir na terra. */
  readonly entra: number
  /** Onde ele aparece. Ausente = o módulo todo. */
  readonly trechos?: readonly Trecho[]
  /** Quanto ele se afasta da terra dentro do módulo, em px, e para que lado pende a barriga (-1 a 1). */
  readonly abre?: { readonly quanto: number; readonly pende: number }
}

const PERTO: Fio = { longe: 0.14, meia: 1.25, forca: 0.7, treme: 3, entra: 1 }
const MEIO: Fio = { longe: 0.26, meia: 1, forca: 0.46, treme: 4, entra: 0.8 }
const LONGE: Fio = { longe: 0.39, meia: 0.75, forca: 0.28, treme: 4.2, entra: 0.5 }

/** 1 no meio do módulo e 0, deitado, na emenda: é o que faz qualquer desenho encostar em qualquer outro. */
const longeDaEmenda = (u: number): number => Math.cos((Math.PI * u) / MODULO) ** 2

/** Quanto cada ponta entra na água, em px: na beira redonda, a ponta reta subia na terra. Uma entra mais que a outra, e na
 *  emenda uma onda passa por trás da vizinha, como telha. */
const ENTRA = { nascendo: 4, morrendo: 6.2 } as const
const entrada = (u: number): number => (u < 0 ? ENTRA.nascendo : ENTRA.morrendo) * Math.abs((2 * u) / MODULO) ** 2.4

/** Em quantos px a ponta esmaece: na emenda e solta. */
const NA_EMENDA = SOBRA * 2.6
const PONTA_SOLTA = 15

function riscosDoFio(giro: number, fio: Fio, semente: number): Pincelada[] {
  const { quanto, pende } = fio.abre ?? { quanto: 0, pende: 0 }
  return (fio.trechos ?? INTEIRO).map(([de, ate], k): Pincelada => {
    const [emendaAntes, emendaDepois] = [de === 0, ate === 1]
    const u0 = (de - 0.5) * MODULO - (emendaAntes ? SOBRA : 0)
    const u1 = (ate - 0.5) * MODULO + (emendaDepois ? SOBRA : 0)
    const passos = Math.max(5, Math.round((u1 - u0) / 2.4))
    const pontos = Array.from({ length: passos + 1 }, (_, i): Ponto => {
      const u = u0 + ((u1 - u0) * i) / passos
      const treme = fio.treme * (1.5 * ruido(u * 0.05 + semente * 3.7, semente * 2.9) + 0.6 * ruido(u * 0.14 + semente * 6.1, semente * 5.3))
      const barriga = quanto * (1 + pende * Math.sin((VOLTA * u) / MODULO))
      return girado(giro, [u, fio.longe * PX + longeDaEmenda(u) * (treme + barriga) + fio.entra * entrada(u)])
    })
    return {
      pontos,
      meia: fio.meia,
      forca: fio.forca,
      nasce: emendaAntes ? NA_EMENDA : PONTA_SOLTA,
      morre: emendaDepois ? NA_EMENDA : PONTA_SOLTA,
      semente: semente + k * 0.7,
      naPonta: emendaAntes && emendaDepois ? 0.55 : 0.4,
    }
  })
}

type Desenho = readonly Fio[]

function daMargem(id: string, nome: string, salto: number, fios: (semente: number) => Desenho, tinta: TintaDaOnda = AGUA): FioDeMargem {
  const montar = (c: ContextoDoCarimbo, cena: Cena): void => {
    const pinceladas = fios(c.semente).flatMap((fio, qual) => riscosDoFio(c.giro, fio, 1 + salto + c.semente * 17 + qual * 5))
    porOndas(c, cena, pinceladas, tinta, CASAS * PX * 0.62)
  }
  const pintado = carimboPintado({ id, nome, casas: CASAS, altura: 0, sombra: 'nenhuma', montar })
  return { ...pintado, traco: { espaco: ESPACO, emenda: true, rumo: true, preferido: true } }
}

/** Onde aparecem o fio do meio e o de fora, em cada desenho. Na margem reta o mesmo desenho se repete, então nos rumos retos
 *  (os pares) só o mais fraco falha. */
const FALHAS: readonly (readonly [readonly Trecho[], readonly Trecho[]])[] = [
  [INTEIRO, [[0, 0.62]]],
  [[[0, 0.72]], [[0.36, 1]]],
  [INTEIRO, [[0.45, 1]]],
  [[[0.3, 1]], [[0, 0.58]]],
  [INTEIRO, [[0, 0.35], [0.68, 1]]],
  [[[0, 0.42], [0.7, 1]], INTEIRO],
  [INTEIRO, [[0, 0.55]]],
  [[[0, 0.66]], [[0, 0.3], [0.64, 1]]],
]
const tresFios = (semente: number): Desenho => [PERTO, { ...MEIO, trechos: FALHAS[semente % 8][0] }, { ...LONGE, trechos: FALHAS[semente % 8][1] }]
const doisFiosDe = (semente: number): Desenho => [PERTO, { ...MEIO, longe: 0.29, trechos: FALHAS[(semente + 5) % 8][0] }]

/** O falhado: de cada fio sobra pouco mais de meio módulo, ora no começo, ora no fim. */
const falhadoDe = (semente: number): Desenho =>
  [PERTO, MEIO, LONGE].map((fio, qual) => {
    const sobra = 0.46 + 0.16 * sorteioDaPeca(semente, 9700)(qual, 1)
    return { ...fio, trechos: [(semente + qual) % 2 === 0 ? [0, sobra] : [1 - sobra, 1]] }
  })

/** O que abre e fecha: o do meio se afasta e volta, e o de fora só aparece onde há vão, para as emendas não virarem corrente. */
const queAbreDe = (semente: number): Desenho => {
  const sorte = sorteioDaPeca(semente, 9720)
  const pende = (semente % 4 < 2 ? 1 : -1) * (0.3 + 0.25 * sorte(0, 1))
  const vao: Trecho = pende > 0 ? [0.24, 0.92] : [0.08, 0.76]
  return [PERTO, { ...MEIO, longe: 0.25, abre: { quanto: 3 + 1.6 * sorte(1, 1), pende } }, { ...LONGE, longe: 0.37, trechos: [vao], abre: { quanto: 4.4 + 1.8 * sorte(2, 1), pende } }]
}

export const carimbo = daMargem('fios-de-margem', 'Fios de onda da margem', 0, tresFios)
export const doisFios = daMargem('fios-de-margem-dois-fios', 'Dois fios de onda da margem', 200, doisFiosDe)
export const falhado = daMargem('fios-de-margem-falhado', 'Fios de onda da margem, falhados', 400, falhadoDe)
export const queAbre = daMargem('fios-de-margem-que-abre', 'Fios de onda da margem, que abrem e fecham', 600, queAbreDe)
export const daLava = daMargem('fios-de-margem-lava', 'Fios acesos da margem da lava', 800, doisFiosDe, BRASA)

/** A marola solta, para o meio da água: duas ou três cristas compridas, desencontradas, e um ou dois fiapos entre elas. */
function montarMarola(c: ContextoDoCarimbo, cena: Cena): void {
  const sorte = sorteioDaPeca(c.semente, 9740)
  const cristas = 2 + (c.semente % 2)
  const fiapos = 1 + Math.floor(sorte(0, 1) * 1.99)
  const crista = (k: number, meia: number, x: number, y: number, grossa: number, forca: number): Pincelada => {
    const passos = Math.max(6, Math.round((meia * 2) / 2.4))
    const [flecha, cai] = [(0.12 + 0.1 * sorte(k, 5)) * meia, (sorte(k, 6) - 0.5) * 0.14]
    const pontos = Array.from({ length: passos + 1 }, (_, i): Ponto => {
      const t = (i / passos) * 2 - 1
      const treme = 4.6 * ruido(t * meia * 0.06 + k * 9.3, c.semente * 3.1) + 1.6 * ruido(t * meia * 0.19 + k * 4.7, c.semente * 5.9)
      return girado(c.giro, [x + t * meia, y + flecha * (t * t - 0.4) + cai * t * meia + treme])
    })
    return { pontos, meia: grossa, forca, nasce: meia * 0.7, morre: meia * 0.95, semente: 900 + c.semente * 11 + k }
  }
  const lado = c.semente % 4 < 2 ? 1 : -1
  const pinceladas = [
    ...Array.from({ length: cristas }, (_, k) =>
      crista(k, (0.3 + 0.16 * sorte(k, 2)) * PX, lado * (k % 2 === 0 ? -0.1 : 0.14) * PX, ((k + 0.5) / cristas - 0.5) * 0.62 * PX + (sorte(k, 4) - 0.5) * 4, 1.35 - 0.15 * k, 0.72 - 0.12 * k),
    ),
    ...Array.from({ length: fiapos }, (_, k) =>
      crista(10 + k, (0.12 + 0.1 * sorte(k, 7)) * PX, lado * (k === 0 ? 0.3 : -0.32) * PX, (k === 0 ? -0.3 : 0.32) * PX + (sorte(k, 8) - 0.5) * 6, 0.8, 0.38),
    ),
  ]
  porOndas(c, cena, pinceladas, AGUA, CASAS * PX * 0.62)
}
export const solta = carimboPintado({ id: 'fios-de-margem-solta', nome: 'Marola solta', casas: CASAS, altura: 0, sombra: 'nenhuma', montar: montarMarola })

export const paleta: readonly Rgb[] = [AGUA.fraca, AGUA.crista, BRASA.fraca, BRASA.crista]
