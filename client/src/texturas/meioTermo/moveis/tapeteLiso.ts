/**
 * TAPETE LISO (22/12/2026): o retângulo de pano de uma cor só, com um filete claro perto da beira. É o tapete que fica
 * girado de leve debaixo da mesa, ao pé da cama e, esticado, do portão ao altar ou ao trono.
 *
 * DE CIMA são a bainha um tom mais funda, dois filetes a uma distância fixa da beira e o campo liso, com ondas mansas
 * e um vinco de quem ficou enrolado. A 25% de zoom sobra o retângulo da cor do tecido com a moldura fina por dentro.
 *
 * Tudo se mede em px a partir da beira mais perto, nada em fração do tamanho: esticado de 2,6 para 8 casas, o filete
 * continua com a mesma grossura e o canto continua igual. Os vincos moram perto dos cantos pelo mesmo motivo.
 *
 * Difere do tapete da sala (`tapete.ts`), que é o oriental bordado. As outras versões (losangos, passadeira, canto
 * dobrado) moram em `versoes/tapeteLisoVersoes.ts`. Material: `tecido`.
 */
import { caixa, type Forma } from './formas'
import { ruido, type Cena, type Textura } from './motor'
import type { ContextoDoMovel, MontarMovel } from './contexto'
import { cobre, tingir } from './tapete'
import { assentarPano, beiraMole, escuroDoPano, luzDoPano, luzDosVincos, pintarFiletes, tonsDoPano, type Filete, type TonsDoPano, type Vinco } from './apoioDosTapetes'

/** Quanto o pano fica da beira da pegada (px), o raio do canto e quanto a beira sai da reta. */
const FOLGA = 1
const CANTO = 2.4
const MOLEZA = 1.7
export const FILETES_DO_LISO: readonly Filete[] = [
  { a: 6.2, meia: 0.9, forca: 0.95 },
  { a: 9.6, meia: 0.5, forca: 0.7 },
]
/** A largura da bainha dobrada (px) e quanto ela escurece. */
const BAINHA = 2.8
const ESCURO_DA_BAINHA = 0.45

export interface PanoReto {
  readonly corpo: Forma
  readonly tons: TonsDoPano
  /** Meia largura e meia altura do pano (px). */
  readonly a: number
  readonly b: number
}

/** A medida do pano, com `pontas` px a menos em cada lado curto (o lugar da franja). */
export function medirPanoReto(c: ContextoDoMovel, pontas = 0): PanoReto {
  const deitado = c.w >= c.h
  const a = c.hw - FOLGA - (deitado ? pontas : 0)
  const b = c.hh - FOLGA - (deitado ? 0 : pontas)
  return { corpo: beiraMole(caixa(-a, -b, a, b, CANTO), MOLEZA, 7), tons: tonsDoPano(c.m.tecido.rgb), a, b }
}

/** Os vincos ficam a uma distância fixa dos cantos: esticar o tapete não os deforma. */
export function vincosDoPanoReto(p: PanoReto): readonly Vinco[] {
  return [
    { x: p.a - 30, y: p.b - 20, rumo: -0.95, comprimento: 58, largura: 3.6, forca: 0.19 },
    { x: -p.a + 24, y: 6 - p.b * 0.1, rumo: 1.36, comprimento: Math.min(2 * p.b - 16, 74), largura: 2.8, forca: 0.12 },
  ]
}

/** O pano com a bainha, os filetes e a luz; `enfeite` pinta o campo antes da luz. */
export function texDoPanoReto(p: PanoReto, filetes: readonly Filete[], enfeite?: (x: number, y: number, dentro: number, s: Float32Array, S: number) => void): Textura {
  const vincos = vincosDoPanoReto(p)
  return (_u, _v, x, y, peca, s, S) => {
    const dentro = -p.corpo.d(x, y)
    if (enfeite !== undefined) enfeite(x, y, dentro, s, S)
    tingir(s, p.tons.fundo, cobre(dentro - BAINHA, S) * ESCURO_DA_BAINHA)
    pintarFiletes(s, filetes, p.tons.fio, dentro, ruido(x * 0.5, y * 0.5), S)
    s[3] += luzDoPano(x, y, peca.semente, S) + luzDosVincos(vincos, x, y)
  }
}

export function comecarPanoReto(c: ContextoDoMovel, cena: Cena, sombra: Forma): void {
  cena.corDoPiso = escuroDoPano(c.m.tecido.rgb)
  assentarPano(cena, sombra)
}

export const montarTapeteLiso: MontarMovel = (c, cena) => {
  const p = medirPanoReto(c)
  comecarPanoReto(c, cena, p.corpo)
  cena.partes.push(c.peca(p.corpo, { classe: 'liso', rgb: p.tons.campo }, { bisel: 1.5, contorno: 0.16, textura: texDoPanoReto(p, FILETES_DO_LISO) }))
}
