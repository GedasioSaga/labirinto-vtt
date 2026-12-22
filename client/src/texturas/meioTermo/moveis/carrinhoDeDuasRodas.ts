/**
 * CARRINHO DE DUAS RODAS (22/12/2026, item 16 do goal, família "Feira e carga da vila"): o carrinho de empurrar da feira,
 * do porto e do cemitério, visto de cima. O carrinho de mão de antes tem uma roda na frente e sempre a mesma carga; este
 * tem uma roda fina de cada lado, dois varais compridos saindo de um lado só, com a travessa em que se empurra, e carga de
 * verdade.
 *
 * A 25% de zoom sobram a caixa clara de tábuas, os dois varais para um lado e as duas lentes escuras das rodas, de fora a
 * fora: é o que diz "carrinho" e não "caixote". O que está dentro passa um pouco da borda, e o de cima é mais claro.
 *
 * Aqui ficam o VAZIO (o desenho de partida: o fundo de tábuas com a sujeira no canto) e quem monta o carrinho; o de feno, o
 * de verduras, o de caixotes, o do coveiro e o tombado estão em `versoes/carrinhoDeDuasRodasVersoes.ts`.
 * Materiais: `madeira` e `ferragens`; a carga é fixa.
 */
import type { Rgb } from '../../ruido'
import type { ContextoDoMovel, MontarMovel } from './contexto'
import { barra, caixa, capsula, poligono, type Ponto } from './formas'
import { ruido, type Cena, type MaterialDaPeca } from './motor'
import { dentroDoCaixote, fioDePalha, madeiraCrua, porNoLugar, prego, rebite, sombraNoChao, type Lugar, type Por } from './apoioDosCaixotes'
import { liso, noTamanho } from './apoioDosLivrosEPapeis'
import { corda } from './apoioDosFardosSacosEVasos'
import { monteSolto } from './apoioDasCercas'
import { ESCURO_DA_CARGA, NO_MEIO, porTerra, rodaDoAlto } from './apoioDaFeiraECargaDaVila'

// ---------- as medidas (px do protótipo na pegada de partida, 1,6 x 0,9 casas, com o meio em 0, 0 e os varais para a esquerda) ----------

const PEGADA_DO_CARRINHO: Ponto = [89.6, 50.4]
/** A caçamba: o meio dela e os meios lados; a grossura da borda e o quanto o fundo é menor que a boca. */
export const CACAMBA: Lugar & { readonly a: number; readonly b: number } = { x: 15.9, y: 0, ang: 0, a: 27.9, b: 16.6 }
const BORDA = 2.5
const FUNDO = 4.6
/** A altura da borda da caçamba e a dos varais (px). */
const ALTO_DA_CACAMBA = 22.4
const ALTO_DOS_VARAIS = 15
export const EIXO = 17
export const RAIO_DA_RODA = 14
/** A que distância do meio fica o cubo de cada roda. */
const CUBO = 19.9
/** Os varais: a ponta, onde o punho acaba, onde eles entram na caçamba, e a que distância do meio em cada um. */
const PONTA_DO_VARAL: Ponto = [-44.2, 10.2]
const FIM_DO_PUNHO: Ponto = [-35.6, 10.8]
const PE_DO_VARAL: Ponto = [-8, 12.6]
/** A travessa em que se empurra. */
const TRAVESSA = -32.4

export interface Carrinho {
  readonly madeira: MaterialDaPeca
  readonly ferro: MaterialDaPeca
  /** O que vai dentro, por cima do fundo, com as medidas do móvel. `coberto` = a carga tapa o fundo inteiro. */
  readonly carga?: (por: Por, cena: Cena) => void
  readonly coberto?: boolean
  readonly sem: number
}

/** Desenha na medida de partida e leva ao tamanho da pegada, por igual nos dois lados. */
export function noCarrinho(c: ContextoDoMovel, cena: Cena, desenhar: (cena: Cena) => void): void {
  noTamanho(c, cena, PEGADA_DO_CARRINHO, (partida) => {
    partida.corDoPiso = ESCURO_DA_CARGA
    desenhar(partida)
  })
}

/** Um varal: a viga lavrada, o punho roliço que a mão gastou e a amarra da travessa. */
function porVarais(c: ContextoDoMovel, cena: Cena, { madeira, sem }: Carrinho): void {
  const por = porNoLugar(c, cena, NO_MEIO)
  for (const lado of [-1, 1]) {
    const [ax, ay] = [FIM_DO_PUNHO[0], lado * FIM_DO_PUNHO[1]]
    const [bx, by] = [PE_DO_VARAL[0], lado * PE_DO_VARAL[1]]
    const eixo = Math.atan2(by - ay, bx - ax)
    const viga = barra(ax, ay, bx, by, 3.7)
    const punho = capsula(PONTA_DO_VARAL[0] + 1.5, lado * PONTA_DO_VARAL[1], ax + 1, ay, 1.5)
    cena.sombras.push({ forma: viga, z: ALTO_DOS_VARAIS, solta: true, forca: 0.3 }, { forma: punho, z: ALTO_DOS_VARAIS, solta: true, forca: 0.3 })
    por(punho, madeira, { eixo, tabua: 0, bisel: 1.4, contorno: 0.24, tom: 0.8, semente: sem + 2 + lado })
    por(viga, madeira, { eixo, tabua: 0, bisel: 1.1, contorno: 0.22, tom: 0.98, semente: sem + 5 + lado })
  }
  const travessa = caixa(TRAVESSA - 1.7, -14.4, TRAVESSA + 1.7, 14.4, 1.4)
  cena.sombras.push({ forma: travessa, z: ALTO_DOS_VARAIS + 2, solta: true, forca: 0.3 })
  por(travessa, madeira, { eixo: Math.PI / 2, tabua: 0, bisel: 1.4, contorno: 0.22, tom: 1.05, semente: sem + 9, projeta: { dist: 1.3, forca: 0.36, suave: 0.7 } })
  for (const lado of [-1, 1]) {
    const y = lado * 11
    for (const passo of [-1.5, 0.3]) corda(c, por, NO_MEIO, [[TRAVESSA - 2.6, y + passo - 0.9], [TRAVESSA, y + passo], [TRAVESSA + 2.6, y + passo + 0.9]], 0.8, { cor: [0xb4, 0x9c, 0x6d], semente: sem + 11 })
  }
}

/** A cantoneira de ferro numa quina da borda, com dois rebites. */
function cantoneira(por: Por, x: number, y: number, sx: number, sy: number, ferro: MaterialDaPeca, sem: number): void {
  const em = (ao: number, de: number): Ponto => [x - sx * ao, y - sy * de]
  por(poligono([em(-0.5, -0.5), em(7.4, -0.5), em(7.4, 2.9), em(2.9, 2.9), em(2.9, 7), em(-0.5, 7)]), ferro, { tabua: 0, bisel: 0.7, contorno: 0.2, metal: 0.12, tom: 1.02, semente: sem, projeta: { dist: 0.8, forca: 0.32, suave: 0.5 } })
  rebite(por, ...em(5.4, 1.2), 0.62, ferro, 1.4)
  rebite(por, ...em(1.2, 5.2), 0.62, ferro, 1.4)
}

/** O carrinho em pé: as rodas e os varais, a caçamba aberta e a borda de tábuas, com a carga entre o fundo e a borda. */
export function porCarrinho(c: ContextoDoMovel, cena: Cena, q: Carrinho): void {
  const { madeira, ferro, sem } = q
  const { a, b } = CACAMBA
  const noChao = porNoLugar(c, cena, NO_MEIO)
  const por = porNoLugar(c, cena, CACAMBA)
  sombraNoChao(cena, caixa(CACAMBA.x - a, -b, CACAMBA.x + a, b, 0.8), ALTO_DA_CACAMBA, false)
  noChao(capsula(EIXO, -CUBO, EIXO, CUBO, 1.4), ferro, { bisel: 1.2, contorno: 0.22, metal: 0.12, tom: 0.9, semente: sem })
  porVarais(c, cena, q)
  for (const lado of [-1, 1] as const) rodaDoAlto(c, cena, { x: EIXO, y: lado * CUBO, lado, r: RAIO_DA_RODA, mad: madeira, ferro, sem: sem + 20 + lado * 4 })

  if (q.coberto === true) por(caixa(-a + 0.5, -b + 0.5, a - 0.5, b - 0.5), madeira, { tabua: 0, bisel: 0, contorno: 0, tom: 0.4, semente: sem + 40 })
  else dentroDoCaixote(por, a - BORDA + 0.3, b - BORDA + 0.3, FUNDO, madeira, 1.3, sem + 40, 0)
  // A borda: o alto das quatro tábuas, a mais clara do carrinho, com a de trás e a da frente por dentro das compridas.
  const tabua = (x0: number, y0: number, x1: number, y1: number, dePe: boolean, tom: number, k: number): void => {
    por(caixa(x0, y0, x1, y1, 0.6), madeira, { eixo: dePe ? Math.PI / 2 : 0, tabua: 0, bisel: 0.9, contorno: 0.2, tom, semente: sem + 60 + k, projeta: { dist: 1.7, forca: 0.36, suave: 0.8 } })
  }
  tabua(-a, -b + BORDA, -a + BORDA, b - BORDA, true, 1.02, 1)
  tabua(a - BORDA, -b + BORDA, a, b - BORDA, true, 0.98, 2)
  tabua(-a, -b, a, -b + BORDA, false, 1.1, 3)
  tabua(-a, b - BORDA, a, b, false, 1.06, 4)
  // Os fueiros: o alto dos paus que seguram as tábuas por fora, onde a roda não encosta.
  for (const x of [-19.6, 21.8]) {
    for (const lado of [-1, 1]) {
      const y = lado * b
      por(caixa(x - 1.9, Math.min(y - lado * 0.8, y + lado * 1.8), x + 1.9, Math.max(y - lado * 0.8, y + lado * 1.8), 0.5), madeira, { eixo: Math.PI / 2, tabua: 0, bisel: 0.8, contorno: 0.24, tom: 0.9, semente: sem + 70 + lado })
      prego(por, x, y + lado * 0.5, 0.55)
    }
  }
  for (const [sx, sy] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) cantoneira(por, sx * a, sy * b, sx, sy, ferro, sem + 80)
  q.carga?.(noChao, cena)
}

/** A terra e a palha que ficam no canto do fundo. */
const SUJEIRA: Rgb = [0x6a, 0x56, 0x42]

/** A sujeira do fundo: o pó que a vassoura não pega, mais forte no canto, e uns fios de palha. */
function sujeiraDoFundo(c: ContextoDoMovel, por: Por, sem: number): void {
  const [fa, fb] = [CACAMBA.a - BORDA - FUNDO, CACAMBA.b - BORDA - FUNDO]
  const { x: cx } = CACAMBA
  por(caixa(cx - fa, -fb, cx + fa, fb), liso(SUJEIRA), {
    bisel: 0,
    contorno: 0,
    semente: sem,
    textura: (_u, _v, x, y, _p, s) => {
      const px = x - cx
      const noCanto = Math.max(1 - Math.hypot((px - fa) / 15, (y - fb) / 11), 0.8 - Math.hypot((px + fa) / 13, (y + fb) / 8))
      s[5] = Math.max(0, Math.min(0.86, (noCanto + ruido(px * 0.22 + sem, y * 0.22) * 0.8) * 1.5))
    },
  })
  porTerra(c, por, monteSolto(cx + fa - 4.6, fb - 3.4, 5.4, 3.6, sem, 0.5), 2.4, sem + 1, { tom: 0.92 })
  for (let i = 0; i < 9; i += 1) fioDePalha(por, cx - fa + 4 + ((i * 7.3) % (fa * 2 - 8)), -fb + 3 + ((i * 5.9) % (fb * 2 - 6)), 5 + (i % 3), 0.4 + i * 1.9, 0.86 + 0.04 * (i % 4))
}

export const montarCarrinhoDeDuasRodas: MontarMovel = (c, cena) => {
  noCarrinho(c, cena, (partida) => {
    porCarrinho(c, partida, { madeira: madeiraCrua(c.m.madeira), ferro: c.m.ferragens, sem: 810, carga: (por) => sujeiraDoFundo(c, por, 880) })
  })
}
