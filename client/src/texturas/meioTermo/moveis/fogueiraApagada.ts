/**
 * FOGUEIRA APAGADA (22/12/2026, família "Acampamento" do item 16 do goal): a roda de pedrinhas, a cinza fria no meio e
 * os gravetos que queimaram pela ponta de dentro, em estrela. Sem chama e sem luz: diz que alguém passou por ali e foi
 * embora. A `fogueira` de sempre está sempre acesa.
 *
 * A 25% de zoom sobra um anel de pontos cinzentos em volta de uma mancha escura com o meio claro. O que separa este anel
 * do de um poço é a sujeira: a fuligem passa por baixo das pedras e se espalha no chão.
 *
 * A ESTRELA NÃO FECHA: cada graveto aponta para perto do meio, nenhum para o meio certo, e as pontas somem na cinza.
 * Todos saindo de um ponto só liam como roda de carroça.
 *
 * As outras versões (só cinza e lenha, com brasa, com forquilha) estão em `versoes/fogueiraApagadaVersoes.ts` e usam as
 * peças daqui. Dois lugares de material, os mesmos da fogueira: `pedras` e `lenha`.
 */
import { hash, misturar, type Rgb } from '../../ruido'
import { QUARTO, type ContextoDoMovel, type MontarMovel } from './contexto'
import { elipseGirada, poligono, type Ponto } from './formas'
import { contato, ruido, texturaDaClasse, type Cena, type MaterialDaPeca, type Textura } from './motor'
import { claridade, inclinacaoDoRolo, liso, luzNaCoisa, noTamanho, tingir } from './apoioDosLivrosEPapeis'
import { bolha, passo } from './fossoDeArena'
import { ESCURO_DA_LAREIRA, pedraRolada } from './lareiraDeCima'

/** A medida de partida (px do protótipo): 1,2 x 1,2 casas. */
export const PEGADA_DA_FOGUEIRA_APAGADA: Ponto = [67.2, 67.2]

const FULIGEM: Rgb = [0x50, 0x45, 0x3a]
const TERRA_QUEIMADA: Rgb = [0x54, 0x4a, 0x42]
export const CINZA_FRIA: Rgb = [0xc0, 0xb9, 0xad]
export const CARVAO: Rgb = [0x46, 0x3f, 0x3b]
/** A cara do corte: a madeira clara de dentro. */
export const CERNE: Rgb = [0xb8, 0x9c, 0x78]
/** A lenha que secou ao sol e pegou fumaça: tira o vivo da casca, que ao lado da cinza lia como madeira nova. */
const LENHA_SECA: Rgb = [0x68, 0x5c, 0x52]
/** A brasa que ainda não apagou, do miolo à beira. */
export const BRASA: Rgb = [0xe8, 0x9a, 0x5a]
export const BRASA_FUNDA: Rgb = [0x9c, 0x4c, 0x38]

const VOLTA = Math.PI * 2

/** O ponto a `r` px do meio, no rumo `graus` (0 = direita, 90 = para baixo na tela). */
export function noRumo(graus: number, r: number, [mx, my]: Ponto = [0, 0]): Ponto {
  const a = (graus * Math.PI) / 180
  return [mx + Math.cos(a) * r, my + Math.sin(a) * r]
}

// ---------- o chão queimado ----------

export interface Mancha {
  readonly x: number
  readonly y: number
  readonly rx: number
  readonly ry: number
  readonly sem: number
}

/** A fuligem que passou por baixo das pedras: escura no meio, ela se desfaz no chão sem beira nenhuma. */
export function fuligemNoChao(c: ContextoDoMovel, cena: Cena, { x, y, rx, ry, sem }: Mancha, forca: number): void {
  const textura: Textura = (_u, _v, px, py, _p, s) => {
    const t = Math.hypot((px - x) / rx, (py - y) / ry)
    const falha = ruido(px * 0.1 + sem, py * 0.1) * 0.42 + ruido(px * 0.32, py * 0.32 + sem) * 0.2
    s[5] = forca * passo(1.06, 0.62, t + falha * passo(0.4, 0.8, t)) * passo(1, 0.88, t)
  }
  cena.partes.push(c.peca(bolha(x, y, rx, ry, sem, 0), liso(FULIGEM), { tabua: 0, bisel: 0, contorno: 0, textura, semente: sem }))
}

/** A terra preta de dentro da roda, com o pó do carvão. */
export function leito(c: ContextoDoMovel, cena: Cena, { x, y, rx, ry, sem }: Mancha): void {
  const textura: Textura = (_u, _v, px, py, _p, s) => {
    s[3] += ruido(px * 0.17 + sem, py * 0.17) * 0.26 + ruido(px * 0.62, py * 0.62 + sem) * 0.16 - 0.04
  }
  cena.partes.push(c.peca(bolha(x, y, rx, ry, sem, 0.12), liso(TERRA_QUEIMADA), { tabua: 0, bisel: 0, contorno: 0, suave: 3.4, textura, semente: sem }))
}

/**
 * O monte de cinza fria: claro onde ela juntou, some em farrapos na beira e tem o farelo de carvão por cima. A beira sai
 * do ruído, e não de uma forma: com contorno próprio a cinza lia como prato.
 */
export function monteDeCinza(c: ContextoDoMovel, cena: Cena, { x, y, rx, ry, sem }: Mancha, tom = 1): void {
  const luz = luzNaCoisa(c.giro, 0)
  const altura = (px: number, py: number): number => ruido(px * 0.15 + sem, py * 0.15) * 5 + ruido(px * 0.4, py * 0.4 + sem) * 0.8
  const textura: Textura = (_u, _v, px, py, _p, s) => {
    const t = Math.hypot((px - x) / rx, (py - y) / ry)
    const farrapo = ruido(px * 0.13 + sem * 3, py * 0.13) * 0.56 + ruido(px * 0.36, py * 0.36 + sem) * 0.16
    s[5] = passo(0, 0.4, 0.96 - t + farrapo)
    const h = altura(px, py)
    s[3] += 0.62 * claridade(luz, (altura(px + 0.5, py) - h) * 2, (altura(px, py + 0.5) - h) * 2) - 0.2 * passo(0.5, 1, t)
    const farelo = ruido(px * 0.86 + sem, py * 0.86)
    if (farelo > 0.39) tingir(s, CARVAO, passo(0.39, 0.44, farelo) * 0.6)
  }
  cena.partes.push(c.peca(bolha(x, y, rx * 1.15, ry * 1.15, sem, 0), liso(CINZA_FRIA), { tabua: 0, bisel: 0, contorno: 0, tom, textura, semente: sem }))
}

// ---------- a lenha ----------

/** A lenha escolhida, seca e defumada. */
export const lenhaSeca = (c: ContextoDoMovel): MaterialDaPeca => ({ ...c.m.lenha, rgb: misturar(c.m.lenha.rgb, LENHA_SECA, 0.42) })

export interface Graveto {
  /** A ponta de fora, ainda com casca, e a de dentro, onde o fogo chegou (px). */
  readonly de: Ponto
  readonly ate: Ponto
  /** Meia grossura (px). */
  readonly r: number
  /** Quanto ele entorta para um lado no meio do caminho (px). */
  readonly torto?: number
  /** Onde a queima começa, em fração do comprimento, a contar de fora. */
  readonly queima?: number
  /** A ponta ainda em brasa. */
  readonly aceso?: true
  /** A altura em que ele está (px): o alcance da sombra no que está embaixo. */
  readonly alto?: number
}

/** Quantos pares de pontos fazem os dois lados do graveto. */
const TRECHOS_DO_GRAVETO = 8

/** Um graveto queimado pela ponta: a casca, o carvão trincado, a película de cinza e o corte claro do lado de fora. */
export function graveto(c: ContextoDoMovel, cena: Cena, g: Graveto, sem: number): void {
  const { de: [ax, ay], ate: [bx, by], r } = g
  const torto = g.torto ?? 0
  const queima = g.queima ?? 0.34
  const longo = Math.hypot(bx - ax, by - ay)
  const [dx, dy] = [(bx - ax) / longo, (by - ay) / longo]
  const ang = Math.atan2(dy, dx)
  const arco = (t: number): number => torto * 4 * t * (1 - t)
  // O fogo come a ponta: ela afina e termina torta.
  const meia = (t: number, lado: number): number => {
    const comida = passo(queima, 1, t)
    return r * (1 - 0.62 * comida) * (1 + (hash(Math.round(t * 20), lado + 2, sem) - 0.5) * (0.14 + 0.4 * comida))
  }
  const em = (t: number, e: number): Ponto => [ax + dx * longo * t - dy * (arco(t) + e), ay + dy * longo * t + dx * (arco(t) + e)]
  const um: Ponto[] = []
  const outro: Ponto[] = []
  for (let i = 0; i <= TRECHOS_DO_GRAVETO; i += 1) {
    const t = i / TRECHOS_DO_GRAVETO
    um.push(em(t, meia(t, -1)))
    outro.unshift(em(t, -meia(t, 1)))
  }
  const lenha = lenhaSeca(c)
  const luz = luzNaCoisa(c.giro, ang)
  const casca = texturaDaClasse(lenha.classe)
  const textura: Textura = (u, v, x, y, p, s, escala) => {
    casca?.(u, v, x, y, p, s, escala)
    const ao = (x - ax) * dx + (y - ay) * dy
    const t = Math.min(1, Math.max(0, ao / longo))
    const e = -(x - ax) * dy + (y - ay) * dx - arco(t)
    const q = e / (r * (1 - 0.5 * passo(queima, 1, t)))
    const falha = ruido(ao * 0.24 + sem, q * 1.3)
    const k = passo(queima - 0.1, queima + 0.12, t + falha * 0.26)
    tingir(s, CARVAO, k)
    // O carvão trinca de través, e a cinza fica no lombo dele.
    const trinca = Math.abs(((ao / 2.7 + falha * 1.4) % 1 + 1) % 1 - 0.5)
    if (trinca < 0.13) s[3] -= 0.2 * k
    tingir(s, CINZA_FRIA, k * passo(0.02, 0.3, ruido(ao * 0.36 + sem * 5, q * 1.1 + sem)) * passo(0.95, 0.3, Math.abs(q)) * 0.62)
    s[3] += Math.max(-0.4, Math.min(0.16, claridade(luz, 0, inclinacaoDoRolo(q) * 0.62)))
    if (g.aceso === undefined) return
    const risco = Math.abs(ruido(ao * 0.42 + sem * 3, q * 1.4) + ruido(ao * 1.1, q * 2.6 + sem) * 0.3)
    const viva = passo(queima + 0.12, 0.9, t) * Math.max(passo(0.13, 0.02, risco), passo(0.86, 1, t) * 0.9)
    tingir(s, BRASA, viva)
    s[4] = viva
  }
  const alto = g.alto ?? r * 1.1
  cena.partes.push(c.peca(poligono([...um, ...outro]), lenha, { eixo: ang, tabua: 0, bisel: 0, contorno: 0.16, textura, semente: sem, projeta: { dist: alto, forca: 0.38, suave: 0.6 + alto * 0.14 } }))
  // O corte de fora, visto de esguelha: é ele que diz que é lenha, e não osso queimado.
  cena.partes.push(c.peca(elipseGirada(ax + dx * r * 0.24, ay + dy * r * 0.24, r * 0.42, r * 0.92, ang), liso(CERNE), { tabua: 0, bisel: 0, contorno: 0.14, tom: 0.94 + 0.12 * hash(1, 2, sem), semente: sem + 1 }))
}

/** Um pedaço de carvão: onde está e o tamanho dele (px). */
export type Carvao = readonly [number, number, number]

/** Os carvões soltos: cacos de quina, com uma cara cinzenta virada para cima. */
export function carvoes(c: ContextoDoMovel, cena: Cena, lugares: readonly Carvao[], sem: number, projeta = 0.9): void {
  const luz = luzNaCoisa(c.giro, 0)
  lugares.forEach(([x, y, r], i) => {
    const lados = 5 + Math.floor(hash(i, 1, sem) * 3)
    const fase = hash(i, 2, sem) * VOLTA
    const caco = poligono(Array.from({ length: lados }, (_, j): Ponto => {
      const a = fase + ((j + (hash(i, j + 10, sem) - 0.5) * 0.5) / lados) * VOLTA
      const k = r * (0.82 + 0.36 * hash(i, j + 20, sem))
      return [x + Math.cos(a) * k, y + Math.sin(a) * k * 0.86]
    }))
    const [nx, ny] = [Math.cos(fase * 2.3), Math.sin(fase * 2.3)]
    const [deUm, deOutro] = [claridade(luz, nx * 0.7, ny * 0.7), claridade(luz, -nx * 0.5, -ny * 0.5)]
    const textura: Textura = (_u, _v, px, py, _p, s) => {
      const q = (px - x) * nx + (py - y) * ny + r * 0.1
      s[3] += deOutro + (deUm - deOutro) * passo(-0.3, 0.3, q)
      tingir(s, CINZA_FRIA, passo(0.04, 0.3, ruido(px * 0.5 + sem + i, py * 0.5)) * 0.5)
    }
    cena.partes.push(c.peca(caco, liso(CARVAO), { tabua: 0, bisel: r * 0.24, contorno: 0.12, tom: 0.98 + 0.2 * hash(i, 3, sem), textura, semente: sem + i, projeta: { dist: projeta, forca: 0.34, suave: 0.6 } }))
  })
}

// ---------- a roda ----------

export interface PedraDaRoda {
  readonly x: number
  readonly y: number
  /** Meio comprimento, ao longo da roda, e meia largura (px). */
  readonly a: number
  readonly b: number
  readonly volta: number
}

export interface Roda {
  readonly n: number
  /** O raio da linha em que as pedras deitam (px). */
  readonly raio: number
  readonly sem: number
  readonly meio?: Ponto
}

/** A folga entre duas pedras da roda (px). */
const FOLGA_DAS_PEDRAS = 0.9

/** As pedras da roda, encostadas uma na outra: ora grande, ora miúda, e nenhuma bem na linha. */
export function rodaDePedras({ n, raio, sem, meio: [mx, my] = [0, 0] }: Roda): PedraDaRoda[] {
  const larguras = Array.from({ length: n }, (_, i) => 0.7 + 0.72 * hash(i, 1, sem))
  const soma = larguras.reduce((a, b) => a + b, 0)
  let de = hash(0, 2, sem) * VOLTA
  return larguras.map((larga, i): PedraDaRoda => {
    const abre = (larga / soma) * VOLTA
    const rumo = de + abre / 2
    de += abre
    const r = raio + (hash(i, 3, sem) - 0.5) * 2.4
    const a = (abre * raio - FOLGA_DAS_PEDRAS) / 2
    return { x: mx + Math.cos(rumo) * r, y: my + Math.sin(rumo) * r, a, b: Math.min(5.4, Math.max(3.3, a * (0.72 + 0.34 * hash(i, 4, sem)))), volta: rumo + QUARTO + (hash(i, 5, sem) - 0.5) * 0.44 }
  })
}

/** A altura das pedrinhas (px): a sombra delas no chão. */
const ALTO_DA_PEDRA = 5.6
/** O quanto a cara de cima de uma pedra inclina para cada lado da aresta. */
const CAIMENTO = 0.23

/**
 * Uma pedra da roda: o grão da ficha escolhida, uma aresta que parte a cara de cima em dois planos, um claro e um na
 * sombra, e a fuligem do lado virado para o fogo. Só arredondada, ela lia como conta de colar.
 */
export function porPedraDaRoda(c: ContextoDoMovel, cena: Cena, p: PedraDaRoda, sem: number, [mx, my]: Ponto = [0, 0], suja = 0.3): void {
  const rocha = c.m.pedras
  const quente = hash(6, sem, 941) - 0.5
  const cor: Rgb = [rocha.rgb[0] * (1 + 0.09 * quente), rocha.rgb[1] * (1 + 0.02 * quente), rocha.rgb[2] * (1 - 0.09 * quente)]
  const luz = luzNaCoisa(c.giro, 0)
  const rumo = p.volta + (hash(8, sem, 941) - 0.5) * 2.2
  const [nx, ny] = [-Math.sin(rumo), Math.cos(rumo)]
  const desvio = (hash(9, sem, 941) - 0.5) * p.b * 0.9
  const [deUm, deOutro] = [claridade(luz, nx * CAIMENTO, ny * CAIMENTO), claridade(luz, -nx * CAIMENTO, -ny * CAIMENTO)]
  const longe = Math.hypot(p.x - mx, p.y - my) || 1
  const grao = texturaDaClasse(rocha.classe)
  const textura: Textura = (u, v, x, y, peca, s, escala) => {
    grao?.(u, v, x, y, peca, s, escala)
    // O grão inteiro, numa pedra deste tamanho, vira chuvisco no zoom de jogo.
    s[6] *= 0.5
    const q = (x - p.x) * nx + (y - p.y) * ny + desvio + ruido(x * 0.4 + sem, y * 0.4) * 1.6
    s[3] += deOutro + (deUm - deOutro) * passo(-0.7, 0.7, q)
    const dentro = (longe - Math.hypot(x - mx, y - my)) / p.b
    tingir(s, FULIGEM, suja * passo(0, 1.1, dentro + ruido(x * 0.26 + sem, y * 0.26) * 1.1))
  }
  const forma = pedraRolada(p.x, p.y, p.a, p.b, sem, p.volta)
  cena.sombras.push(contato(forma, 0.34), { forma, z: ALTO_DA_PEDRA })
  cena.partes.push(c.peca(forma, { ...rocha, rgb: cor }, {
    eixo: p.volta,
    bisel: Math.min(2.2, p.b * 0.44),
    contorno: 0.14,
    tom: 0.96 + 0.18 * hash(7, sem, 941),
    textura,
    semente: sem,
    projeta: { dist: 2, forca: 0.34, suave: 1 },
  }))
}

// ---------- a de partida ----------

/** Os gravetos da estrela: o rumo e a distância da ponta de fora, os da ponta de dentro, a meia grossura e o torto. */
const ESTRELA: readonly (readonly [number, number, number, number, number, number])[] = [
  [206, 19.4, 201, 9, 2.9, 0.8],
  [257, 18.8, 270, 10, 2.4, -0.9],
  [12, 18.8, 356, 10.4, 2.6, 0.9],
  [70, 19, 78, 8.8, 2.8, -0.7],
  [136, 18.6, 140, 9.6, 2.4, 0.9],
]
/** Os carvões num montinho só: dois soltos na cinza clara, no zoom de jogo, liam como os olhos de uma caveira. */
const CARVOES_DO_MEIO: readonly Carvao[] = [[7.6, 5.4, 2], [2.6, 4.8, 2.5], [5.8, 1.4, 2.9], [-5.4, -4.6, 1.4]]
/** A pedra que rolou para fora da roda, a quantos px dela, e o que ela girou. */
const PEDRA_SOLTA = { qual: 3, longe: 1.15, volta: 0.6 } as const

export const montarFogueiraApagada: MontarMovel = (c, cena) => noTamanho(c, cena, PEGADA_DA_FOGUEIRA_APAGADA, (partida) => {
  partida.corDoPiso = ESCURO_DA_LAREIRA
  fuligemNoChao(c, partida, { x: 0.4, y: 0.4, rx: 33, ry: 33, sem: 2101 }, 0.7)
  leito(c, partida, { x: 0, y: 0, rx: 20.4, ry: 20, sem: 2103 })
  monteDeCinza(c, partida, { x: -0.6, y: 0.8, rx: 15.4, ry: 14.4, sem: 2105 })
  ESTRELA.forEach(([rumo, longe, rumoDentro, dentro, r, torto], i) => graveto(c, partida, { de: noRumo(rumo, longe), ate: noRumo(rumoDentro, dentro), r, torto }, 2110 + i * 3))
  carvoes(c, partida, CARVOES_DO_MEIO, 2140)
  rodaDePedras({ n: 12, raio: 23.8, sem: 2150 }).forEach((p, i) => {
    const solta = i === PEDRA_SOLTA.qual
    porPedraDaRoda(c, partida, solta ? { ...p, x: p.x * PEDRA_SOLTA.longe, y: p.y * PEDRA_SOLTA.longe, volta: p.volta + PEDRA_SOLTA.volta } : p, 2160 + i, [0, 0], solta ? 0.2 : undefined)
  })
  // O último graveto ficou apoiado na pedra, com a ponta dentro da cinza.
  graveto(c, partida, { de: noRumo(312, 28), ate: noRumo(318, 9), r: 3, torto: 1.2, queima: 0.46, alto: 4 }, 2190)
})
