import { describe, expect, it } from 'vitest'
import { criarMovel } from '../../../lib/mobilia'
import { chaveDoMovel } from '../../../pixi/rasterDosMoveis'
import { G } from './contexto'
import type { Ponto } from './formas'
import { GRADE_DE_REFERENCIA, montarCena } from './index'
import { pintarCena, SOMBRA_X, SOMBRA_Y, type Cena } from './motor'

/**
 * A PALIÇADA DE ESTACAS VISTA DE CIMA (23/12/2026, item 16 do goal). Com 13 estacas em pé e juntas, ela lia como lápis numa
 * fila e, com a peça girada, como um pente deitado. Tudo é medido no desenho pronto, pelo caminho do programa
 * (`chaveDoMovel`), na grade de um mapa novo e nos quatro quartos de volta, sempre no quadro de quem está do lado de dentro:
 * o lado de fora em cima.
 */

const GRADE = 64
/** Px pintados por px do desenho. */
const NITIDEZ = 2
const GIROS = [0, 90, 180, 270] as const
/** Quantos px do desenho tem uma casa do mapa, e a meia pegada de fábrica (3 x 0,8 casas). */
const CASA = (GRADE / GRADE_DE_REFERENCIA) * G
const [MEIA_LARGURA, MEIA_FUNDURA] = [1.5 * CASA, 0.4 * CASA]
/** Daqui para cima o ponto é madeira ou terra; a sombra pintada no chão fica bem abaixo. */
const TAPA = 200

type Alfa = (ponto: Ponto) => number

/** O desenho sem a sombra que o mapa novo tira, e o alfa (0 a 255) de cada ponto da tela. */
function estacas(giro: number): { cena: Cena; naTela: Alfa; deDentro: Alfa } {
  const prop = { ...criarMovel('palicadaDeToras', { x: 0, y: 0 }, GRADE, 'estacas'), rotation: giro, mobiliaVersao: 'estacasInclinadas' }
  const chave = chaveDoMovel(prop, 1, 1)
  if (chave === null) throw new Error('a paliçada de estacas perdeu o desenho')
  const cena: Cena = { ...montarCena(chave.desenho), sombras: [] }
  const { limites, pixels } = pintarCena(cena, NITIDEZ)
  const naTela: Alfa = ([x, y]) => {
    const [i, j] = [Math.floor((x - limites.x0) * NITIDEZ), Math.floor((y - limites.y0) * NITIDEZ)]
    return i < 0 || j < 0 || i >= limites.W || j >= limites.H ? 0 : pixels[(j * limites.W + i) * 4 + 3]
  }
  return { cena, naTela, deDentro: (ponto) => naTela(girado(ponto, giro)) }
}

const girado = ([x, y]: Ponto, giro: number): Ponto => (giro === 0 ? [x, y] : giro === 90 ? [-y, x] : giro === 180 ? [-x, -y] : [y, -x])

/** As manchas opacas de uma linha: o meio e a largura de cada uma, da esquerda para a direita. */
function manchas(alfa: Alfa, y: number): { meio: number; larga: number }[] {
  const achadas: { meio: number; larga: number }[] = []
  const passo = 1 / NITIDEZ
  let comeco: number | null = null
  for (let x = passo / 2 - MEIA_LARGURA; x <= MEIA_LARGURA + 1; x += passo) {
    const dentro = alfa([x, y]) >= TAPA
    if (dentro && comeco === null) comeco = x
    if (dentro || comeco === null) continue
    achadas.push({ meio: (comeco + x - passo) / 2, larga: x - comeco })
    comeco = null
  }
  return achadas
}

const soma = (lista: readonly { larga: number }[]): number => lista.reduce((total, m) => total + m.larga, 0)

describe('paliçada de estacas inclinadas', () => {
  it('são poucas, uma aberta para cada lado, com o tronco inteiro à vista e o pé no monte de terra', () => {
    for (const giro of GIROS) {
      const { deDentro } = estacas(giro)
      const [junto, longe] = [manchas(deDentro, -5), manchas(deDentro, -11)]
      const caso = `a ${giro} graus`
      const entre = (2 * MEIA_LARGURA) / longe.length
      expect(entre, `${caso}: px de uma à outra`).toBeGreaterThanOrEqual(20)
      expect(entre, `${caso}: px de uma à outra`).toBeLessThanOrEqual(24)
      expect(junto.length, `${caso}: estacas do lado de fora`).toBe(longe.length)
      const abre = longe.map(({ meio }, i) => (Math.atan2(meio - junto[i].meio, 6) * 180) / Math.PI)
      abre.forEach((graus, i) => {
        // De 16 a 24 graus no desenho; a beira gasta mexe um pouco na medida.
        expect(Math.abs(graus), `${caso}: quanto a ${i + 1}ª abre`).toBeGreaterThan(12)
        expect(Math.abs(graus), `${caso}: quanto a ${i + 1}ª abre`).toBeLessThan(28)
        if (i > 0) expect(Math.sign(graus), `${caso}: a ${i + 1}ª abre para o outro lado`).toBe(-Math.sign(abre[i - 1]))
      })
      expect(soma(longe), `${caso}: vão do lado de fora`).toBeLessThan(MEIA_LARGURA)
      expect(soma(manchas(deDentro, 1.8)), `${caso}: o tronco`).toBeGreaterThan(2 * MEIA_LARGURA - 3)
      expect(soma(manchas(deDentro, MEIA_FUNDURA - 9)), `${caso}: a terra dos pés`).toBeGreaterThan(MEIA_LARGURA)
    }
  })

  it('no mapa novo só o tronco faz a sombra comprida; a da ponta vai no desenho, afastada dela', () => {
    for (const giro of GIROS) {
      const { cena, naTela, deDentro } = estacas(giro)
      // A silhueta da sombra nova é feita das peças de alfa 0,6 para cima.
      const [i, j] = giro % 180 === 0 ? [1, 3] : [0, 2]
      const tapam = cena.partes.filter((p) => p.alfa >= 0.6).map((p) => p.forma.b)
      expect(Math.max(...tapam.map((b) => b[j])) - Math.min(...tapam.map((b) => b[i])), `a ${giro} graus: a grossura do que tapa o chão`).toBeLessThan(16)
      const daPonta = MEIA_FUNDURA - 9
      const sombras = manchas(deDentro, -daPonta).map(({ meio }) => {
        const [x, y] = girado([meio, -daPonta], giro)
        // O bico está a 0,85 casa do chão: a sombra dele cai adiante, e um pouco antes do fim ainda não se desmanchou.
        return naTela([x + SOMBRA_X * G * 0.7, y + SOMBRA_Y * G * 0.7])
      })
      expect(sombras.filter((alfa) => alfa > 25 && alfa < TAPA).length, `a ${giro} graus: pontas com sombra no chão`).toBeGreaterThanOrEqual(4)
    }
  })
})
