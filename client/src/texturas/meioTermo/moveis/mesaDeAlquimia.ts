/**
 * MESA DE ALQUIMIA (22/12/2026, pedido do dono: a mecânica de alquimia): a bancada onde se faz a poção. DE CIMA, 2 x 1
 * casa: o tampo de madeira escura, gasto e manchado de tudo o que já ferveu nele; na esquerda, o ALAMBIQUE de cobre em
 * cima do fogareiro de ferro, com o bico que atravessa a mesa e pinga no frasco; atrás, os vidros de cor; na frente, o
 * almofariz de pedra e o LIVRO aberto na receita; na ponta direita, os ramos de flor que estão secando.
 *
 * A leitura vai da esquerda para a direita como a receita: ferve, pinga, lê, colhe. O cobre e o livro são as duas
 * manchas claras, uma em cada metade; os vidros são os pontos de cor. A 25% de zoom sobram a mesa escura, a bola de
 * cobre de um lado e o papel do outro: "a mesa do alquimista", e não a de escritório nem a de laboratório.
 *
 * Material: `madeira` (o tampo e as pernas) e `metal` (o alambique). Tudo cresce por igual com a pegada. As outras
 * versões (em uso, abandonada e a pequena de viagem) moram em `versoes/mesaDeAlquimiaVersoes.ts`, e as peças que elas
 * dividem, em `apoioDaAlquimia.ts`.
 */
import type { Rgb } from '../../ruido'
import { caixa, elipse, poligono, type Ponto } from './formas'
import type { Cena } from './motor'
import { QUARTO, type ContextoDoMovel, type MontarMovel } from './contexto'
import type { Lugar } from './apoioDosCaixotes'
import { noTamanho, VERMELHO_DA_FITA, type Risco } from './apoioDosLivrosEPapeis'
import { AMBAR, emPe, TURQUESA, VERMELHO, type EmPe, type Liquido } from './apoioDosComesEBebes'
import { quadrado, redondo } from './frascosDeRemedio'
import { livroAbertoNaMesa, paginasDeTexto, PEGADA_DO_LIVRO } from './livroAberto'
import { levarCena } from './apoioDasEstantes'
import { corteDeFaca, novaMesaVelha, porPrancha, pranchasDoTampo, rodaDeCopo, sombraDoTampo, type MesaVelha } from './mesaVelha'
import { contornoDaPrancha, derramado, madeiraDeAnos } from './apoioDosMoveisGastos'
import {
  alambique, almofariz, ELIXIR, ESCURO_DA_ALQUIMIA, FLOR_AMARELA, FLOR_LILAS, FLOR_RUBRA, fogareiro, ramo, VIOLETA, type Alambique, type Almofariz, type FlorDoRamo,
} from './apoioDaAlquimia'

/** A medida de partida (px do protótipo): 2 x 1 casa. */
export const PEGADA_DA_MESA: Ponto = [112, 56]
/** Quanto a madeira perdeu da cera: pouco, senão a mesa escura vira a mesa velha. E o quanto a fumaça a escureceu. */
const GASTA = 0.22
const ESCURA = 0.86

// ---------- o tampo ----------

const QUEIMADO: Rgb = [0x33, 0x28, 0x22]
const VERDE_DERRAMADO: Rgb = [0x54, 0x64, 0x42]
const ROXO_DERRAMADO: Rgb = [0x50, 0x3c, 0x54]

/** O que a mesa já sofreu: a roda queimada do fundo da panela, o verde e o roxo que derramaram, os cortes da faca. */
export function marcasDaAlquimia(): Risco[] {
  return [
    derramado(-31, -5, 21, 18, 0.34, 21, QUEIMADO),
    derramado(3, 15, 9, 6, 0.42, 22, VERDE_DERRAMADO),
    derramado(33, -13, 10, 6, 0.4, 23, ROXO_DERRAMADO),
    rodaDeCopo(-6, -14, 4.8, 0.5, 11),
    rodaDeCopo(-1.4, -11, 4.6, 0.36, 12),
    corteDeFaca(-14, 20, -6, 17.5),
    corteDeFaca(-13, 21.5, -7, 20),
  ]
}

export interface FeitioDoTampo {
  readonly gasta?: number
  readonly marcas: readonly Risco[]
  readonly sem: number
}

/** O quanto o tampo fica para dentro da pegada e a largura da cabeceira, a tábua atravessada que fecha as duas pontas (px). */
const RECUO = 1.7
const CABECEIRA = 6.2

/**
 * A mesa: cinco tábuas compridas fechadas por uma CABECEIRA em cada ponta. É ela que faz uma bancada de ofício: sem a
 * cabeceira, as pontas soltas das tábuas liam como estrado de carga.
 */
export function tampoDaAlquimia(c: ContextoDoMovel, cena: Cena, q: FeitioDoTampo): MesaVelha {
  const deAnos = madeiraDeAnos(c.m.madeira, q.gasta ?? GASTA)
  const [r, g, b] = deAnos.rgb
  const mad = { ...deAnos, rgb: [r * ESCURA, g * ESCURA, b * ESCURA] as const }
  const velha = novaMesaVelha(c, cena)
  const m: MesaVelha = { ...velha, a: velha.hw - RECUO, b: velha.hh - RECUO, mad }
  cena.corDoPiso = ESCURO_DA_ALQUIMIA
  sombraDoTampo(m, caixa(-m.a, -m.b, m.a, m.b, 1.4))
  // A mesa é fechada: por baixo das tábuas corre um fundo escuro, e a fresta não mostra o chão.
  m.por(caixa(-m.a + 1, -m.b + 0.5, m.a - 1, m.b - 0.2, 1), mad, { tabua: 0, bisel: 0, contorno: 0, tom: 0.6, semente: q.sem + 29 })
  const doMeio: MesaVelha = { ...m, a: m.a - CABECEIRA + 1.4 }
  const pranchas = pranchasDoTampo(doMeio, q.sem)
  pranchas.forEach((p, i) => porPrancha(doMeio, p, poligono(contornoDaPrancha(p, 0.4)), { marcas: q.marcas, deBaixo: i === pranchas.length - 1 }))
  for (const lado of [-1, 1]) {
    const [x0, x1] = lado < 0 ? [-m.a, -m.a + CABECEIRA] : [m.a - CABECEIRA, m.a]
    const forma = caixa(x0, -m.b, x1, m.b + 0.4, 1.3)
    m.por(forma, mad, { tabua: 0, bisel: 0, contorno: 0.1, dx: 0.4, dy: 1.7, tom: 0.6, semente: q.sem + 30 })
    m.por(forma, mad, { eixo: QUARTO, tabua: 0, bisel: 1.1, contorno: 0.12, tom: 1.1, semente: q.sem + 31 + lado, projeta: { dist: 0.7, forca: 0.34, suave: 0.6 } })
    for (const p of pranchas) m.por(elipse((x0 + x1) / 2, (p.y0 + p.y1) / 2, 0.95, 0.95), mad, { tabua: 0, bisel: 0.4, contorno: 0.22, tom: 0.66, semente: p.sem })
  }
  return m
}

// ---------- o que está em cima ----------

const COURO_DO_LIVRO: Rgb = [0x6c, 0x3a, 0x34]
/** O livro cresce com a mesa, e nela ele é um pouco menor que o livro solto. */
const TAMANHO_DO_LIVRO = 0.92

/** O livro de receitas aberto, no lugar dado. `riscos` = o que está escrito; `pagina` = a cor do papel. */
export function livroDeReceitas(c: ContextoDoMovel, cena: Cena, lugar: Lugar, sem: number, k = TAMANHO_DO_LIVRO, papel?: { readonly pagina: Rgb; readonly paginaFunda: Rgb }): void {
  const [w0, h0] = PEGADA_DO_LIVRO
  levarCena(cena, lugar, (solta) => {
    noTamanho({ ...c, w: w0 * k, h: h0 * k }, solta, PEGADA_DO_LIVRO, (s) => {
      livroAbertoNaMesa(c, s, { capa: COURO_DO_LIVRO, fita: VERMELHO_DA_FITA, riscos: paginasDeTexto(sem), sem, ...papel })
    })
    // Em cima da mesa: quem o separa do tampo é a sombra curta da própria capa, e não a do chão.
    solta.sombras.length = 0
  })
}

const VIDROS: readonly Omit<EmPe, 'z'>[] = [
  { x: 8, y: -15.4, ang: 0, ...redondo(5), liquido: TURQUESA, gargalo: 2, tampa: 'rolha', sem: 9910 },
  { x: 18.6, y: -16.8, ang: 0.12, ...quadrado(3.9), liquido: VERMELHO, gargalo: 1.7, tampa: 'rolha', sem: 9914 },
  { x: 27.8, y: -14.6, ang: 0, ...redondo(4.2), liquido: VIOLETA, gargalo: 1.8, tampa: 'vidro', sem: 9918 },
  { x: 36, y: -17.6, ang: 0, ...redondo(3.1), liquido: AMBAR, gargalo: 1.5, tampa: 'rolha', sem: 9922 },
]

/** Os vidros de cor, lá atrás: a sombra deles cai no tampo, e não no chão. */
export function vidrosDaMesa(c: ContextoDoMovel, cena: Cena, vidros: readonly Omit<EmPe, 'z'>[] = VIDROS): void {
  for (const v of vidros) emPe(c, cena, { ...v, z: 0 })
}

export const RAMO_RUBRO: readonly FlorDoRamo[] = [
  { x: 6.4, y: -5.2, r: 2.5, cor: FLOR_RUBRA }, { x: 10.2, y: -1.6, r: 2.9, cor: FLOR_RUBRA }, { x: 7.2, y: 4.8, r: 2.4, cor: FLOR_RUBRA },
  { x: 12.6, y: 3, r: 2.5, cor: FLOR_RUBRA }, { x: 5.4, y: 0.4, r: 2.2, cor: FLOR_RUBRA },
]
const RAMO_AMARELO: readonly FlorDoRamo[] = [
  { x: 6.8, y: -4.2, r: 2.3, cor: FLOR_AMARELA, petalas: 5 }, { x: 10.6, y: -0.4, r: 2.6, cor: FLOR_AMARELA, petalas: 5 }, { x: 7, y: 3.8, r: 2.3, cor: FLOR_LILAS, petalas: 5 },
  { x: 11, y: 5, r: 2, cor: FLOR_LILAS, petalas: 5 },
]

/** Onde fica o alambique, com o frasco que recebe. */
export function oAlambique(liquido: Liquido, dentro?: EmPe['dentro']): Alambique {
  return { x: -32, y: -5, r: 11.2, bico: [-4.6, 7.4], curva: [-13, -9], recebe: { r: 5.4, liquido, dentro }, sem: 9930 }
}

export const O_ALMOFARIZ: Almofariz = { x: -19.6, y: 15.4, r: 6.4, cabo: -2.5, moido: [0x7c, 0x92, 0x58], sem: 9960 }
export const LUGAR_DO_FOGAREIRO: Lugar = { x: -32, y: -5, ang: 0 }
const LUGAR_DO_LIVRO: Lugar = { x: 19.6, y: 8, ang: -0.09 }

export const montarMesaDeAlquimia: MontarMovel = (c, movel) => {
  noTamanho(c, movel, PEGADA_DA_MESA, (cena) => {
    const daMesa: ContextoDoMovel = { ...c, w: PEGADA_DA_MESA[0], h: PEGADA_DA_MESA[1], hw: PEGADA_DA_MESA[0] / 2, hh: PEGADA_DA_MESA[1] / 2 }
    tampoDaAlquimia(daMesa, cena, { marcas: marcasDaAlquimia(), sem: 31 })
    fogareiro(c, cena, LUGAR_DO_FOGAREIRO, 'apagado', 9940)
    vidrosDaMesa(c, cena)
    livroDeReceitas(c, cena, LUGAR_DO_LIVRO, 9950)
    almofariz(c, cena, O_ALMOFARIZ)
    ramo(c, cena, { x: 42, y: 8.6, ang: -1.36, flores: RAMO_RUBRO, talo: 11, sem: 9970 })
    ramo(c, cena, { x: 44, y: 11.4, ang: -1.86, flores: RAMO_AMARELO, talo: 9, sem: 10070 })
    alambique(c, cena, oAlambique(ELIXIR))
  })
}
