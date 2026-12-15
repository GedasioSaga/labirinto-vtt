import { css, type DefinicaoDeCarimbo, type Rgb } from '../embutidos'
import { sorteio, type Ponto } from './_beiraMole'

/**
 * Clarão de janela no chão: a luz de uma janela acesa, deitada no piso. É um
 * trapézio que abre para longe da parede, partido em quatro vidros pela sombra
 * do caixilho. Não tem contorno: perto da parede a beira é firme, e quanto mais
 * longe, mais ela se desmancha, como a luz de verdade.
 *
 * Os vidros não são iguais: um está mais sujo, os cantos juntaram poeira, e em
 * alguns desenhos há um trincado. É isso que separa a janela velha de quatro
 * quadrados amarelos.
 *
 * O GIRO É PARA ONDE A LUZ VAI: 0° para a direita, 90° para baixo, 180° para a
 * esquerda, 270° para cima. A parede fica do outro lado. Em 90° a luz nasce 1,02
 * acima do centro; nos rumos em que isso não cabe no quadro, o desenho todo anda
 * o que faltar: em 270° ela nasce só 0,27 abaixo do centro, e em 0° e 180° nasce a
 * 0,72 do centro e passa 0,26 acima dele.
 *
 * Fica rente ao chão: sem sombra. Não acende nada sozinho: quem ilumina é a luz
 * do carimbo.
 */

const AMBAR: Rgb = [217, 165, 83]
const CLARO: Rgb = [230, 190, 124]
const BRASA: Rgb = [186, 124, 62]

/** No rumo da luz: onde ela nasce, onde a travessa do caixilho corta, e onde ela acaba. */
const PERTO = -0.95
const TRAVESSA = -0.42
const LONGE = 0.33
/** Meia largura do clarão, perto e longe da parede. */
const MEIA_PERTO = 0.37
const MEIA_LONGE = 0.52
/** A força ao pé da parede. No fim do trapézio é zero. */
const FORCA = 0.4
/** Quantas folhas de luz se somam em cada vidro: é o que faz a beira macia. */
const FOLHAS = 5
/** Até onde a beira firme, a de perto, pode chegar no quadro. A de longe já é quase nada e pode passar `FOLGA`. */
const QUADRO = { x: [-0.725, 0.725], y: [-1.17, 0.27] } as const
const FOLGA = 0.045

/** Leva um ponto do clarão (`ao` no rumo da luz, `lado` de través) para o quadro. */
type Deitar = (ao: number, lado: number) => Ponto

/** O quanto já se andou da parede ao fim da luz, de 0 a 1. */
const andado = (ao: number): number => (ao - PERTO) / (LONGE - PERTO)
const meiaLargura = (ao: number): number => MEIA_PERTO + (MEIA_LONGE - MEIA_PERTO) * andado(ao)
/** A penumbra: o quanto a beira se espalha. Cresce com a distância. */
const penumbra = (ao: number): number => 0.007 + 0.05 * andado(ao)

/** Gira o clarão para o rumo pedido e o encosta no quadro, encolhendo de leve nas diagonais, que são mais compridas. */
function montarDeitar(giro: number): Deitar {
  const c = Math.cos(giro)
  const s = Math.sin(giro)
  const longe = { ao: LONGE + penumbra(LONGE), meia: MEIA_LONGE + penumbra(LONGE), folga: FOLGA }
  const cantos = [{ ao: PERTO, meia: MEIA_PERTO, folga: 0 }, longe].flatMap(({ ao, meia, folga }) => [-meia, meia].map((lado) => ({ x: ao * c - lado * s, y: ao * s + lado * c, folga })))
  /** Quanto o desenho pode andar num eixo, encolhido em `cabe`: de `menos` a `mais`. */
  const andar = (eixo: 'x' | 'y', cabe: number): { menos: number; mais: number } => ({
    menos: Math.max(...cantos.map((p) => QUADRO[eixo][0] - p.folga - p[eixo] * cabe)),
    mais: Math.min(...cantos.map((p) => QUADRO[eixo][1] + p.folga - p[eixo] * cabe)),
  })
  let cabe = 1
  while (cabe > 0.5 && (['x', 'y'] as const).some((eixo) => andar(eixo, cabe).menos > andar(eixo, cabe).mais)) cabe -= 0.01
  const [x, y] = (['x', 'y'] as const).map((eixo) => Math.min(andar(eixo, cabe).mais, Math.max(andar(eixo, cabe).menos, 0)))
  return (ao, lado) => ({ x: (ao * c - lado * s) * cabe + x, y: (ao * s + lado * c) * cabe + y })
}

interface Vidro {
  readonly lado: -1 | 1
  readonly de: number
  readonly ate: number
  /** Quanto da luz passa: o vidro sujo deixa passar menos. */
  readonly passa: number
}

function montarVidros(s: number): Vidro[] {
  const sujo = Math.floor(sorteio(s, 1) * 4)
  const travessa = 0.026
  return ([-1, 1] as const).flatMap((lado, i) =>
    [
      [PERTO, TRAVESSA - travessa],
      [TRAVESSA + travessa, LONGE],
    ].map(([de, ate], j) => ({ lado, de, ate, passa: i * 2 + j === sujo ? 0.58 : 0.84 + sorteio(s, 2 + i * 2 + j) * 0.16 })),
  )
}

/** Liga pontos por retas e fecha. */
function tracarPontos(g: CanvasRenderingContext2D, pontos: readonly Ponto[]): void {
  pontos.forEach((p, k) => (k === 0 ? g.moveTo(p.x, p.y) : g.lineTo(p.x, p.y)))
  g.closePath()
}

/** O traçado dos vidros no piso. `para` vai de -1 (a folha mais larga da penumbra) a 1 (a mais estreita). */
function tracarVidros(g: CanvasRenderingContext2D, deitar: Deitar, vidros: readonly Vidro[], para: number): void {
  const montante = (ao: number): number => 0.02 + 0.016 * andado(ao)
  g.beginPath()
  for (const v of vidros) {
    const de = v.de + penumbra(v.de) * para
    const ate = v.ate - penumbra(v.ate) * para
    tracarPontos(g, [
      deitar(de, v.lado * (montante(de) + penumbra(de) * para)),
      deitar(de, v.lado * (meiaLargura(de) - penumbra(de) * para)),
      deitar(ate, v.lado * (meiaLargura(ate) - penumbra(ate) * para)),
      deitar(ate, v.lado * (montante(ate) + penumbra(ate) * para)),
    ])
  }
}

/** A tinta da luz: cheia ao pé da parede, zero no fim. `forca` já é a de uma folha só. */
function tintaDaLuz(g: CanvasRenderingContext2D, deitar: Deitar, forca: (andado: number) => number): CanvasGradient {
  const a = deitar(PERTO, 0)
  const b = deitar(LONGE, 0)
  const tinta = g.createLinearGradient(a.x, a.y, b.x, b.y)
  tinta.addColorStop(0, css(CLARO, forca(0)))
  tinta.addColorStop(0.22, css(AMBAR, forca(0.22)))
  tinta.addColorStop(0.5, css(AMBAR, forca(0.5)))
  tinta.addColorStop(0.78, css(BRASA, forca(0.78)))
  tinta.addColorStop(1, css(BRASA, 0))
  return tinta
}

/** Uma mancha redonda que some na beira, para a claridade em volta e para a poeira dos cantos. */
function mancha(g: CanvasRenderingContext2D, p: Ponto, r: number, cor: Rgb, alfa: number): void {
  const tinta = g.createRadialGradient(p.x, p.y, 0, p.x, p.y, r)
  tinta.addColorStop(0, css(cor, alfa))
  tinta.addColorStop(0.5, css(cor, alfa * 0.5))
  tinta.addColorStop(1, css(cor, 0))
  g.fillStyle = tinta
  const [esquerda, topo] = [Math.max(-0.75, p.x - r), Math.max(-1.2, p.y - r)]
  g.fillRect(esquerda, topo, Math.min(0.75, p.x + r) - esquerda, Math.min(0.3, p.y + r) - topo)
}

/** Vidro velho não é liso: em cada um, duas faixas enviesadas por onde a luz passa mais forte. */
function pintarOndas(g: CanvasRenderingContext2D, deitar: Deitar, vidros: readonly Vidro[], s: number): void {
  g.save()
  tracarVidros(g, deitar, vidros, 0.4)
  g.clip()
  g.fillStyle = tintaDaLuz(g, deitar, (t) => 0.1 * (1 - t) ** 1.2)
  g.beginPath()
  vidros.forEach((v, k) => {
    for (let i = 0; i < 2; i += 1) {
      const meio = v.lado * meiaLargura(v.de) * (0.2 + sorteio(s, 30 + k * 7 + i) * 0.7)
      const largo = 0.014 + sorteio(s, 33 + k * 7 + i) * 0.04
      const fim = Math.max(largo * 1.6 - MEIA_LONGE, Math.min(MEIA_LONGE - largo * 1.6, meio + (sorteio(s, 36 + i) - 0.35) * 0.3))
      tracarPontos(g, [deitar(v.de, meio - largo), deitar(v.de, meio + largo), deitar(v.ate, fim + largo * 1.6), deitar(v.ate, fim - largo * 1.6)])
    }
  })
  g.fill()
  g.restore()
}

/** Um trincado atravessa um dos vidros de perto: sombra fina, que alarga com a distância. */
function trincar(g: CanvasRenderingContext2D, deitar: Deitar, v: Vidro, s: number): void {
  const passos = [0.08, 0.36, 0.6, 0.95].map((t, i) => {
    const ao = v.de + (v.ate - v.de) * (0.15 + sorteio(s, 60 + i) * 0.16 + t * 0.6)
    return { ao, lado: v.lado * meiaLargura(ao) * t }
  })
  const meia = (i: number): number => 0.0035 + i * 0.0014
  g.fillStyle = css(BRASA, 0.5)
  g.beginPath()
  tracarPontos(g, [...passos.map((p, i) => deitar(p.ao - meia(i), p.lado)), ...passos.map((p, i) => deitar(p.ao + meia(i), p.lado)).reverse()])
  g.fill()
}

function desenhar(g: CanvasRenderingContext2D, giro: number, semente: number): void {
  const deitar = montarDeitar(giro)
  const vidros = montarVidros(semente)
  // A claridade que o piso devolve: morna e fraca, enche de leve a sombra do caixilho.
  mancha(g, deitar(-0.38, 0), 0.34, BRASA, 0.13)
  g.fillStyle = tintaDaLuz(g, deitar, (t) => 1 - (1 - FORCA * (1 - t) ** 1.25) ** (1 / FOLHAS))
  for (let f = 0; f < FOLHAS; f += 1) {
    tracarVidros(g, deitar, vidros, (f / (FOLHAS - 1)) * 2 - 1)
    g.fill()
  }
  pintarOndas(g, deitar, vidros, semente)
  // A sujeira do vidro, a poeira dos cantos e o trincado tiram luz, não põem escuro.
  g.globalCompositeOperation = 'destination-out'
  vidros.forEach((v, k) => {
    g.fillStyle = css(BRASA, 1 - v.passa)
    tracarVidros(g, deitar, [v], -1)
    g.fill()
    mancha(g, deitar(v.ate, v.lado * meiaLargura(v.ate)), 0.1 + sorteio(semente, 50 + k) * 0.08, BRASA, 0.5)
    mancha(g, deitar(v.de, v.lado * 0.03), 0.06 + sorteio(semente, 54 + k) * 0.06, BRASA, 0.42)
  })
  if (sorteio(semente, 59) < 0.5) trincar(g, deitar, vidros[sorteio(semente, 58) < 0.5 ? 0 : 2], semente)
  g.globalCompositeOperation = 'source-over'
}

export const carimbo: DefinicaoDeCarimbo = {
  id: 'clarao-de-janela',
  nome: 'Clarão de janela no chão',
  tamanho: 14,
  sombra: 'nenhuma',
  desenhar,
}

export const paleta: readonly Rgb[] = [AMBAR, CLARO, BRASA]
