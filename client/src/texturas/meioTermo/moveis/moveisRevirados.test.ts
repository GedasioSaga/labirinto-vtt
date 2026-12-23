import { describe, expect, it } from 'vitest'
import { tamanhoPadrao } from '../../../lib/doMobilia/catalogo'
import { trocarVersaoDoMovel } from '../../../lib/fabricaDoMapa/objetos'
import { createEmptyMap } from '../../../lib/mapFactory'
import { criarMovel } from '../../../lib/mobilia'
import { chaveDoMovel } from '../../../pixi/rasterDosMoveis'
import type { MapData, TipoMobilia } from '../../../types/map'
import type { OpcaoDeMaterial } from '../materiais'
import { G } from './contexto'
import type { Ponto } from './formas'
import { GRADE_DE_REFERENCIA, montarCena } from './index'
import { pintarCena, type Cena } from './motor'

/**
 * OS MÓVEIS REVIRADOS (23/12/2026, item 16 do goal): a cadeira caída lia como uma cadeira em pé vista de frente, a mesa
 * tombada lia como um banco comprido, e a mesa redonda e a cama de casal nasciam na pegada de outra versão, uma oval e a
 * outra estreita. Os desenhos são medidos prontos, pelo caminho do programa (`chaveDoMovel`), na grade de um mapa novo e
 * nos quatro quartos de volta. As medidas são em casas.
 */

const GRADE = 64
/** Px pintados por px do desenho. */
const NITIDEZ = 2
const GIROS = [0, 90, 180, 270] as const
/** Quantos px do desenho tem uma casa do mapa. */
const CASA = (GRADE / GRADE_DE_REFERENCIA) * G
/** Daqui para cima o ponto é da peça; a sombra pintada no chão fica bem abaixo. */
const TAPA = 200

interface Foto {
  readonly cena: Cena
  readonly larga: number
  readonly pixels: Uint8ClampedArray
  /** O alfa (0 a 255) num ponto em casas, no quadro de quem está girado junto com a peça. */
  readonly alfa: (ponto: Ponto) => number
}

function foto(tipo: TipoMobilia, versao: string, giro: number, materiais?: OpcaoDeMaterial[]): Foto {
  const prop = { ...criarMovel(tipo, { x: 0, y: 0 }, GRADE, 'peca'), rotation: giro, mobiliaVersao: versao }
  const chave = chaveDoMovel(prop, 1, 1)
  if (chave === null) throw new Error(`${tipo} perdeu o desenho`)
  const cena = montarCena(materiais === undefined ? chave.desenho : { ...chave.desenho, materiais })
  const { limites, pixels } = pintarCena(cena, NITIDEZ)
  const alfa = ([u, v]: Ponto): number => {
    const [x, y] = giro === 0 ? [u, v] : giro === 90 ? [-v, u] : giro === 180 ? [-u, -v] : [v, -u]
    const [i, j] = [Math.floor((x * CASA - limites.x0) * NITIDEZ), Math.floor((y * CASA - limites.y0) * NITIDEZ)]
    return i < 0 || j < 0 || i >= limites.W || j >= limites.H ? 0 : pixels[(j * limites.W + i) * 4 + 3]
  }
  return { cena, larga: limites.W, pixels, alfa }
}

/**
 * O assento que se vê: os pontos que mudam de cor quando só o pano dele muda. Devolve a medida fina e a comprida da mancha,
 * no rumo em que ela estiver.
 */
function assentoVisto(versao: string, giro: number): { fina: number; comprida: number } {
  const [vinho, azul] = (['vinho', 'azul'] as const).map((pano) => foto('cadeiraTombada', versao, giro, ['carvalho', pano]))
  const pontos: Ponto[] = []
  for (let i = 0; i < vinho.pixels.length; i += 4) {
    if (vinho.pixels[i + 3] < TAPA || Math.abs(vinho.pixels[i] - azul.pixels[i]) < 12) continue
    pontos.push([(i / 4) % vinho.larga, Math.floor(i / 4 / vinho.larga)])
  }
  const media = (de: (ponto: Ponto) => number): number => pontos.reduce((soma, p) => soma + de(p), 0) / pontos.length
  const [mx, my] = [media(([x]) => x), media(([, y]) => y)]
  const [xx, yy, xy] = [media(([x]) => (x - mx) ** 2), media(([, y]) => (y - my) ** 2), media(([x, y]) => (x - mx) * (y - my))]
  // Os dois eixos da mancha: o desvio de uma faixa cheia, vezes a raiz de 12, é a largura dela.
  const abre = Math.hypot((xx - yy) / 2, xy)
  const medida = (variancia: number): number => Math.sqrt(12 * variancia) / (NITIDEZ * CASA)
  return { fina: medida((xx + yy) / 2 - abre), comprida: medida((xx + yy) / 2 + abre) }
}

const PASSO = 1 / (NITIDEZ * CASA)

/** De onde a onde a peça tapa o chão na linha `u`, em volta do meio dela. */
function corrida(alfa: Foto['alfa'], u: number): { de: number; ate: number } {
  let [de, ate] = [0, 0]
  while (alfa([u, de - PASSO]) >= TAPA) de -= PASSO
  while (alfa([u, ate + PASSO]) >= TAPA) ate += PASSO
  return { de, ate }
}

/** Quantos pedaços separados da peça um traço atravessa, de ponta a ponta da pegada de duas casas. */
function pedacos(alfa: Foto['alfa'], traco: (u: number) => number): number {
  let [quantos, dentro] = [0, false]
  for (let u = -1; u <= 1; u += PASSO) {
    const tapa = alfa([u, traco(u)]) >= TAPA
    if (tapa && !dentro) quantos += 1
    dentro = tapa
  }
  return quantos
}

describe('móveis revirados', () => {
  it('a cadeira caída mostra só a beira do assento, e a sombra encosta em tudo de ponta a ponta', () => {
    for (const giro of GIROS) {
      for (const versao of ['deCostas', 'deLado']) {
        const { fina, comprida } = assentoVisto(versao, giro)
        expect(fina, `${versao} a ${giro} graus: a grossura do assento`).toBeLessThan(0.12)
        expect(comprida, `${versao} a ${giro} graus: o comprimento do assento`).toBeGreaterThan(fina * 2.5)
      }
      for (const versao of ['deCostas', 'deLado', 'banqueta']) {
        const { sombras } = foto('cadeiraTombada', versao, giro).cena
        expect(sombras.some((s) => s.solta === true), `${versao} a ${giro} graus: sombra com vão no meio`).toBe(false)
        expect(Math.max(...sombras.map((s) => s.z)) / CASA, `${versao} a ${giro} graus: o alto da sombra`).toBeLessThan(0.2)
      }
    }
  })

  it('a mesa tombada mostra o tampo em mais da metade do desenho, com as quatro pernas de um lado só', () => {
    for (const giro of GIROS) {
      const { alfa } = foto('mesaVelha', 'tombada', giro)
      const caso = `a ${giro} graus`
      const [esquerda, meio, direita] = [-0.3, 0, 0.3].map((u) => corrida(alfa, u))
      const tampo = meio.ate - meio.de
      expect(tampo, `${caso}: o tampo na pegada de uma casa`).toBeGreaterThan(0.5)
      // Um pouco para fora de cada beira comprida, torto como ela: de um lado, quatro pernas; do outro, o chão.
      const rente = (lado: 'de' | 'ate', fora: number) => (u: number): number => meio[lado] + ((direita[lado] - esquerda[lado]) / 0.6) * u + fora
      expect(pedacos(alfa, rente('ate', 0.07)), `${caso}: pernas`).toBe(4)
      expect(pedacos(alfa, rente('de', -0.05)), `${caso}: do outro lado`).toBe(0)
    }
  })

  it('a mesa redonda nasce redonda e a cama de casal, da largura da do catálogo; voltar devolve o mapa de antes', () => {
    const mapaCom = (tipo: TipoMobilia): MapData => ({ ...createEmptyMap('sala', 'Sala', 640, 640, GRADE), props: [criarMovel(tipo, { x: 320, y: 320 }, GRADE, 'peca')] })
    const pegada = ({ props: [{ width, height, x, y }] }: MapData): number[] => [Math.round((width / GRADE) * 100) / 100, Math.round((height / GRADE) * 100) / 100, x, y]
    const [mesa, cama] = [mapaCom('mesaVelha'), mapaCom('camaDesfeita')]
    const redonda = trocarVersaoDoMovel(mesa, 'peca', 'redonda')
    expect(pegada(redonda)).toEqual([1.2, 1.2, 320, 320])
    expect(trocarVersaoDoMovel(redonda, 'peca', 'gasta')).toEqual(mesa)
    const deCasal = trocarVersaoDoMovel(cama, 'peca', 'deCasal')
    const doCatalogo = tamanhoPadrao('camaDeCasal', 'frente', GRADE)
    expect(pegada(deCasal)).toEqual([doCatalogo.width / GRADE, doCatalogo.height / GRADE, 320, 320])
    expect(trocarVersaoDoMovel(deCasal, 'peca', 'levantou')).toEqual(cama)
  })
})
