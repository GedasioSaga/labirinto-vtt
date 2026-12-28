/**
 * MALETA DE PERÍCIA vista de cima (lote M7 da Cidade viva, 28/12/2026): a caixa de metal do perito, aberta. Atrás, a tampa
 * tombada com os saquinhos de prova presos por um elástico; na frente, a bandeja de espuma com o pincel de digitais, os
 * frascos e as luvas azuis.
 *
 * Como lê de longe: dois retângulos claros com quinas escuras, juntos por uma dobradiça, e o azul das luvas. Sem letra nos
 * saquinhos. Maior ou menor, cresce por igual. Material: `casca`. As outras versões moram em `versoes/maletaDePericiaVersoes.ts`.
 */
import type { Rgb } from '../../ruido'
import { BRANCO_FOSCO, ESCURO_NEUTRO, pousada, PRETO_FOSCO, VERMELHO_DO_LACRE } from './apoioDaPericia'
import { levada, porNoLugar, type Lugar } from './apoioDosCaixotes'
import { liso, noTamanho } from './apoioDosLivrosEPapeis'
import { G, type ContextoDoMovel, type MontarMovel } from './contexto'
import { caixa, capsula, elipse, poligono, uniao, type Forma, type Ponto } from './formas'
import type { Cena, Projecao } from './motor'

export const PEGADA_DA_MALETA: Ponto = [0.6 * G, 0.5 * G]
const ALTURA_DA_CAIXA = 0.1 * G
const ESPUMA: Rgb = [0x5c, 0x5e, 0x62]
const FORRO: Rgb = [0x74, 0x78, 0x7c]
const LUVA: Rgb = [0x74, 0xa2, 0xb8]
const SAQUINHO: Rgb = [0xdc, 0xde, 0xd8]
const CABO_DO_PINCEL: Rgb = [0x9a, 0x74, 0x54]
const SECO = { tabua: 0, bisel: 0, contorno: 0 } as const
const NA_BANDEJA: Projecao = { dist: 0.9, forca: 0.36, suave: 0.8 }

/** As quatro quinas reforçadas e o friso da caixa. */
function porQuinas(c: ContextoDoMovel, cena: Cena, lugar: Lugar, a: number, b: number): void {
  const por = porNoLugar(c, cena, lugar)
  for (const [sx, sy] of [[-1, -1], [1, -1], [1, 1], [-1, 1]] as const) {
    por(poligono([[sx * a, sy * b], [sx * (a - 3.2), sy * b], [sx * (a - 2.4), sy * (b - 1.1)], [sx * (a - 1.1), sy * (b - 2.4)], [sx * a, sy * (b - 3.2)]]), liso(PRETO_FOSCO), { ...SECO, bisel: 0.4, contorno: 0.2, semente: 90 })
  }
}

/** A luva jogada: a palma e os dedos soltos. */
export function porLuva(c: ContextoDoMovel, cena: Cena, lugar: Lugar): void {
  const dedos: Forma = [caixa(-2.6, -1.8, 1.4, 1.8, 1), capsula(1, -1.5, 3.8, -2.2, 0.6), capsula(1, -0.5, 4.4, -0.7, 0.62), capsula(1, 0.6, 4.2, 0.8, 0.6), capsula(0.8, 1.5, 3.3, 2.3, 0.56), capsula(-1.4, 1.4, 0.2, 3.3, 0.6)].reduce(uniao)
  porNoLugar(c, cena, lugar)(dedos, liso(LUVA), { tabua: 0, bisel: 0.6, contorno: 0.26, semente: 70, projeta: NA_BANDEJA })
}

/** O saquinho de prova: plástico claro, lacre vermelho e a etiqueta em branco. */
export function porSaquinho(c: ContextoDoMovel, cena: Cena, lugar: Lugar, a: number, b: number): void {
  const por = porNoLugar(c, cena, lugar)
  por(caixa(-a, -b, a, b, 0.4), liso(SAQUINHO), { ...SECO, bisel: 0.4, contorno: 0.22, alfa: 0.88, semente: 60, projeta: NA_BANDEJA })
  por(caixa(-a, -b, a, -b + 1, 0.3), liso(VERMELHO_DO_LACRE), { ...SECO, semente: 61 })
  por(caixa(-a + 0.9, 0.2, a - 0.9, b - 0.9, 0.2), liso(BRANCO_FOSCO), { ...SECO, contorno: 0.12, semente: 62 })
}

/** O pincel de digitais: o cabo, a virola e o tufo redondo. */
export function porPincel(c: ContextoDoMovel, cena: Cena, lugar: Lugar): void {
  const por = porNoLugar(c, cena, lugar)
  por(capsula(-5, 0, 0.6, 0, 0.62), liso(CABO_DO_PINCEL), { ...SECO, bisel: 0.4, contorno: 0.28, semente: 50, projeta: NA_BANDEJA })
  por(caixa(0.2, -0.85, 1.5, 0.85, 0.2), liso(BRANCO_FOSCO), { ...SECO, contorno: 0.24, semente: 51 })
  por(elipse(3.1, 0, 2.1, 1.75), liso(PRETO_FOSCO), {
    ...SECO, contorno: 0.16, semente: 52,
    textura: (_u, _v, x, y, _p, s) => {
      s[3] += Math.sin(Math.atan2(y - lugar.y, x - lugar.x) * 26) * 0.16
    },
  })
}

/** O frasco em pé, só a tampa e o ombro. */
export function porFrasco(c: ContextoDoMovel, cena: Cena, x: number, y: number, tampa: Rgb): void {
  cena.partes.push(
    c.peca(elipse(x, y, 1.75, 1.75), liso(SAQUINHO), { ...SECO, bisel: 0.5, contorno: 0.24, semente: 40, projeta: NA_BANDEJA }),
    c.peca(elipse(x, y, 1.1, 1.1), liso(tampa), { ...SECO, bisel: 0.5, contorno: 0.24, semente: 41 }),
  )
}

/** A caixa aberta: a tampa atrás e a bandeja na frente. `dentro` põe as coisas em cima da espuma. */
export function porMaletaAberta(c: ContextoDoMovel, cena: Cena): void {
  const casca = c.m.casca
  const tampa = caixa(-15, -13.2, 15, -0.9, 1.7)
  const bandeja = caixa(-15.6, -0.3, 15.6, 13, 1.7)
  pousada(cena, uniao(tampa, bandeja), ALTURA_DA_CAIXA)
  cena.partes.push(
    c.peca(tampa, casca, { tabua: 0, bisel: 1, contorno: 0.26, metal: 0.24, semente: 1 }),
    c.peca(caixa(-13.2, -11.6, 13.2, -2.2, 1), liso(FORRO), { tabua: 0, bisel: 0.6, contorno: 0.24, luz: -0.04, semente: 2 }),
  )
  porQuinas(c, cena, { x: 0, y: -7.05, ang: 0 }, 15, 6.15)
  for (const [i, x] of [-8.6, 0.2, 8.8].entries()) porSaquinho(c, cena, { x, y: -6.8 + (i === 1 ? 0.3 : 0), ang: (i - 1) * 0.05 }, 3.5, 3.6)
  cena.partes.push(
    c.peca(caixa(-13.2, -5.9, 13.2, -5, 0.3), liso(PRETO_FOSCO), { ...SECO, contorno: 0.1, semente: 3 }),
    c.peca(bandeja, casca, { tabua: 0, bisel: 1, contorno: 0.26, metal: 0.24, semente: 4 }),
    c.peca(caixa(-13.8, 1.4, 13.8, 11.3, 1), liso(ESPUMA), { tabua: 0, bisel: 0.8, contorno: 0.28, luz: -0.05, semente: 5 }),
  )
  porQuinas(c, cena, { x: 0, y: 6.35, ang: 0 }, 15.6, 6.65)
  for (const x of [-8, 8]) cena.partes.push(c.peca(caixa(x - 1.8, -1.6, x + 1.8, 0.4, 0.4), liso(PRETO_FOSCO), { ...SECO, bisel: 0.4, contorno: 0.24, semente: 6 }))
  cena.partes.push(c.peca(caixa(-3.6, 12.2, 3.6, 13.9, 0.8), liso(PRETO_FOSCO), { ...SECO, bisel: 0.5, contorno: 0.24, semente: 7 }))
}

export const comMaleta = (desenhar: (c: ContextoDoMovel, cena: Cena) => void): MontarMovel => (c, cena) => {
  cena.corDoPiso = ESCURO_NEUTRO
  noTamanho(c, cena, PEGADA_DA_MALETA, (daqui) => desenhar(c, daqui))
}

/** As cores das tampas dos frascos: os três reagentes. */
export const TAMPAS: readonly Rgb[] = [[0xb8, 0x6c, 0x5a], [0x6a, 0x92, 0x7c], [0xc6, 0xa1, 0x5e]]

export const montarMaletaDePericia = comMaleta((c, cena) => {
  porMaletaAberta(c, cena)
  porPincel(c, cena, { x: -7.8, y: 4, ang: 0.06 })
  TAMPAS.forEach((tampa, i) => porFrasco(c, cena, -10.6 + i * 4.3, 8.9, tampa))
  porLuva(c, cena, { x: 7, y: 5.1, ang: 0.18 })
  porLuva(c, cena, { x: 6.2, y: 8.2, ang: -0.32 })
})
