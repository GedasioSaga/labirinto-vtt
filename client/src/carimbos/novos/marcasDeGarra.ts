import { css, type DefinicaoDeCarimbo, type Rgb } from '../embutidos'
import { fita, LUZ_X, LUZ_Y, sorteio, type Ponto } from './_beiraMole'

/**
 * Marcas de garra: dois arranhões de bicho grande no chão, cada um de quatro
 * sulcos paralelos e curvos, um feixe passando por cima do outro. A garra
 * entra fundo, abre o sulco escuro e empurra o material para os lados, que
 * fica levantado numa beira clara (a encosta dela que olha para a luz acende,
 * e a de trás deixa um fio de sombra no chão); no fim a garra sobe e o sulco
 * afina num rabo. Os dois do meio são os mais compridos, como os dedos, e o
 * feixe abre um nada no fim. O mais novo corta o mais velho: a beira dele
 * entra no sulco do outro. Sem sangue.
 *
 * Rente ao chão: sem sombra. O giro gira o rumo dos arranhões e troca o
 * desenho; a luz não gira.
 */

/** A beira levantada, o fundo do sulco, a parede dele que pega a luz e a sombra que a beira deixa no chão. */
const BEIRA: Rgb = [142, 128, 113]
const SULCO: Rgb = [36, 28, 30]
const PAREDE_ACESA: Rgb = [112, 98, 88]
const SOMBRA_DA_BEIRA: Rgb = [30, 24, 26]

/** O chão visto de cima e um pouco de frente (o mesmo das poças e das pegadas). */
const ACHATA = 0.62
/** O meio do desenho, na tela: o meio do quadro. */
const MEIO_Y = -0.45
/**
 * O comprido de um feixe no chão, em unidades. No mapa, 1 unidade vale de 0,7
 * a 0,98 casa (0,8 no meio): no tamanho do meio, os sulcos do meio do feixe têm
 * de 0,6 a 0,9 casa, e os de fora, um quarto a menos.
 */
const MENOR = 0.8
const MAIOR = 1.12
/** O vão entre dois sulcos vizinhos e a meia largura do sulco, em unidades. */
const ENTRE_SULCOS = 0.11
const MEIA_LARGURA = 0.027
/** Os trechos de cada sulco, da entrada ao rabo. */
const PASSOS = 10
/** O quanto a beira sai para o lado da luz e a sombra dela para o outro. */
const BEIRA_ANDA = 0.006
const SOMBRA_ANDA = 0.016
/** O menor ângulo entre os dois feixes na tela: menos que isso, os oito sulcos viram um feixe só. */
const ABERTURA_MINIMA = 0.85
/** Onde os dois feixes se cruzam, nada passa desta força: o chão sempre aparece um pouco. */
const FORCA_MAXIMA = 0.93
/** O que o desenho pode usar da tela (o quadro, com folga para a beira). */
const LIMITE = { x0: -0.71, x1: 0.71, y0: -1.15, y1: 0.25 } as const

interface Sulco {
  /** O meio do sulco na tela, da entrada da garra ao rabo. */
  readonly caminho: readonly Ponto[]
  readonly largura: number
  /** O número do sulco no sorteio da beira tremida. */
  readonly j: number
}

interface Feixe {
  readonly sulcos: readonly Sulco[]
  readonly novo: boolean
}

/**
 * Um feixe de quatro sulcos no chão, com o meio em `centro`, correndo no
 * `rumo` (ângulo no chão) e arqueado de `curva` (a flecha do arco, no meio).
 */
function montarFeixe(s: number, k: number, centro: Ponto, rumo: number, comprido: number, curva: number): Sulco[] {
  const [dx, dy] = [Math.cos(rumo), Math.sin(rumo)]
  return [0, 1, 2, 3].map((i) => {
    const j = 20 + k * 10 + i
    const doMeio = i === 1 || i === 2
    // Os dedos do meio vão mais longe e entram antes; os de fora entram depois e saem antes.
    const len = comprido * (doMeio ? 0.94 + 0.06 * sorteio(s, j) : 0.72 + 0.12 * sorteio(s, j))
    const inicio = -comprido / 2 + (doMeio ? 0 : comprido * (0.05 + 0.08 * sorteio(s, j + 100))) + (sorteio(s, j + 200) - 0.5) * 0.03
    const lateral = (i - 1.5) * ENTRE_SULCOS * (0.92 + 0.16 * sorteio(s, j + 300))
    const caminho = Array.from({ length: PASSOS + 1 }, (_, p) => {
      const f = p / PASSOS
      const ao = inicio + len * f
      const u = ao / comprido
      const lado = lateral * (0.9 + 0.22 * f) + curva * (1 - 4 * u * u) + (sorteio(s, j * 16 + p) - 0.5) * 0.008
      return { x: centro.x + dx * ao - dy * lado, y: centro.y + dy * ao + dx * lado }
    })
    return { caminho, largura: MEIA_LARGURA * (doMeio ? 1 + 0.12 * sorteio(s, j + 400) : 0.8 + 0.1 * sorteio(s, j + 400)), j }
  })
}

/** Os dois feixes no chão, girados, achatados e postos no meio do quadro: o velho primeiro, o novo por cima. */
function montar(giro: number, s: number): Feixe[] {
  const rumoA = (sorteio(s, 1) - 0.5) * 0.7
  const abre = sorteio(s, 2) < 0.5 ? 1 : -1
  let rumoB = rumoA + abre * (0.7 + 0.3 * sorteio(s, 3))
  // O chão achatado fecha o ângulo dos riscos quase deitados: abre o novo até os dois se separarem na tela.
  const naTelaO = (r: number): number => Math.atan2(Math.sin(giro + r) * ACHATA, Math.cos(giro + r))
  const separados = (): boolean => Math.abs(Math.sin(naTelaO(rumoB) - naTelaO(rumoA))) >= Math.sin(ABERTURA_MINIMA)
  for (let volta = 0; volta < 6 && !separados(); volta += 1) rumoB += abre * 0.12
  const [compA, compB] = [MENOR + (MAIOR - MENOR) * sorteio(s, 4), MENOR + (MAIOR - MENOR) * sorteio(s, 5)]
  // Os dois se cruzam de viés (de 40 a 57 graus no chão, nunca menos de 49 na tela) e fora do meio: perto do começo do velho e do fim do novo.
  const [tA, tB] = [0.2 + 0.2 * sorteio(s, 6), 0.6 + 0.2 * sorteio(s, 7)]
  const centroA = { x: -Math.cos(rumoA) * (tA - 0.5) * compA, y: -Math.sin(rumoA) * (tA - 0.5) * compA }
  const centroB = { x: -Math.cos(rumoB) * (tB - 0.5) * compB, y: -Math.sin(rumoB) * (tB - 0.5) * compB }
  const curva = (k: number): number => (sorteio(s, 8 + k) < 0.5 ? 1 : -1) * (0.03 + 0.04 * sorteio(s, 10 + k))
  const [cos, sen] = [Math.cos(giro), Math.sin(giro)]
  const naTela = (p: Ponto): Ponto => ({ x: cos * p.x - sen * p.y, y: (sen * p.x + cos * p.y) * ACHATA })
  const noChao = [montarFeixe(s, 0, centroA, rumoA, compA, curva(0)), montarFeixe(s, 1, centroB, rumoB, compB, curva(1))]
  const naFrente = noChao.map((sulcos) => sulcos.map((sl) => ({ ...sl, caminho: sl.caminho.map(naTela) })))
  // O desenho inteiro no meio do quadro; se passar do quadro, encolhe em volta do meio.
  const todos = naFrente.flat().flatMap((sl) => sl.caminho)
  const [x0, x1] = [Math.min(...todos.map((p) => p.x)), Math.max(...todos.map((p) => p.x))]
  const [y0, y1] = [Math.min(...todos.map((p) => p.y)), Math.max(...todos.map((p) => p.y))]
  const cabe = Math.min(1, (LIMITE.x1 - LIMITE.x0) / (x1 - x0 + 0.1), (LIMITE.y1 - LIMITE.y0) / (y1 - y0 + 0.1))
  const meio = { x: (x0 + x1) / 2, y: (y0 + y1) / 2 }
  const posto = (p: Ponto): Ponto => ({ x: (p.x - meio.x) * cabe, y: MEIO_Y + (p.y - meio.y) * cabe })
  return naFrente.map((sulcos, k) => ({ sulcos: sulcos.map((sl) => ({ ...sl, caminho: sl.caminho.map(posto) })), novo: k === 1 }))
}

/**
 * O sulco vira uma fita: entra estreito (a ponta da garra), abre logo e afina
 * até o rabo. `vezes` alarga a fita (a beira é o dobro do sulco), `tremor`
 * entorta a beira dela, e o sentido de volta é sempre o mesmo, para os
 * sulcos de um feixe irem num caminho só sem buraco onde se tocam.
 */
function fitaDoSulco(sl: Sulco, s: number, vezes: number, tremor: number, semente: number): Ponto[] {
  const contorno = fita(sl.caminho, (f) => {
    const p = Math.round(f * PASSOS)
    const ruido = 1 + tremor * (sorteio(s, semente + sl.j * 16 + p) - 0.5)
    return sl.largura * vezes * Math.min(1, 0.3 + 4 * f) * (0.1 + 0.9 * (1 - f) ** 0.45) * ruido
  })
  let area = 0
  contorno.forEach((p, k) => {
    const q = contorno[(k + 1) % contorno.length]
    area += p.x * q.y - q.x * p.y
  })
  return area < 0 ? contorno.reverse() : contorno
}

function pintar(g: CanvasRenderingContext2D, cor: string, poligonos: readonly (readonly Ponto[])[], dx = 0, dy = 0): void {
  g.fillStyle = cor
  g.beginPath()
  for (const p of poligonos) {
    g.moveTo(p[0].x + dx, p[0].y + dy)
    for (let k = 1; k < p.length; k += 1) g.lineTo(p[k].x + dx, p[k].y + dy)
    g.closePath()
  }
  g.fill()
}

function desenhar(g: CanvasRenderingContext2D, giro: number, semente: number): void {
  for (const { sulcos, novo } of montar(giro, semente)) {
    // O feixe velho já gastou um pouco: a beira baixou e o fundo encheu de pó.
    const forca = novo ? 1 : 0.8
    const beira = sulcos.map((sl) => fitaDoSulco(sl, semente, 2, 0.5, 600))
    pintar(g, css(SOMBRA_DA_BEIRA, 0.28 * forca), beira, LUZ_X * SOMBRA_ANDA, LUZ_Y * SOMBRA_ANDA)
    pintar(g, css(BEIRA, 0.46 * forca), beira, -LUZ_X * BEIRA_ANDA, -LUZ_Y * BEIRA_ANDA)
    pintar(g, css(SULCO, 0.88 * forca), sulcos.map((sl) => fitaDoSulco(sl, semente, 1, 0.2, 900)))
    const anda = MEIA_LARGURA * 0.45
    pintar(g, css(PAREDE_ACESA, 0.45), sulcos.map((sl) => fitaDoSulco(sl, semente, 0.42, 0.2, 1200)), LUZ_X * anda, LUZ_Y * anda)
  }
  g.globalCompositeOperation = 'destination-in'
  g.fillStyle = css(SULCO, FORCA_MAXIMA)
  g.fillRect(-0.75, -1.2, 1.5, 1.5)
  g.globalCompositeOperation = 'source-over'
}

export const carimbo: DefinicaoDeCarimbo = {
  id: 'marcas-de-garra',
  nome: 'Marcas de garra',
  tamanho: 12,
  sombra: 'nenhuma',
  desenhar,
}

export const paleta: readonly Rgb[] = [BEIRA, SULCO, PAREDE_ACESA, SOMBRA_DA_BEIRA]
