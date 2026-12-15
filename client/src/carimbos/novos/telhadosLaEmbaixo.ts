import { css, misturar, type DefinicaoDeCarimbo, type Rgb } from '../embutidos'
import { LUZ_X, LUZ_Y, ondular, sorteio, type Grade } from './_beiraMole'
import { gomosDeNuvem, LADO_DOS_GOMOS } from './_gomosDeNuvem'
import { macio, pintarForca } from './_nuvemEmTons'

/**
 * Telhados lá embaixo: um quarteirão de uma vila de ardósia visto MUITO de cima, por um rasgo na fumaça. São 14
 * telhadinhos em fila ao longo de ruas negras, um fio de canal roxo, umas poucas janelas e lampiões, e por cima de
 * tudo o véu de ar sujo que mostra a distância.
 *
 * O quarteirão gira com o carimbo (as ruas tomam outro rumo), mas a luz não: cada água de telhado é clareada pelo lado
 * para onde ela olha depois do giro. A beira é a da fumaça que cobre a vila: a vila some no véu antes de o véu sumir no
 * mar, e por isso nunca há uma borda escura em volta. Um pouco do mar ainda passa pelo meio do rasgo: é ele que dá ao ar
 * a cor do andar. Sem contorno e sem sombra.
 *
 * O véu não é uma camada: cada cor já sai misturada com ele (`comAr`), tanto mais quanto mais perto da beira. É o que
 * mantém o desenho barato.
 */

const RUA: Rgb = [18, 15, 23]
const CAIS: Rgb = [38, 35, 52]
const ARDOSIA_FUNDA: Rgb = [18, 23, 42]
const ARDOSIA: Rgb = [42, 49, 77]
const ARDOSIA_CLARA: Rgb = [58, 68, 107]
const CUMEEIRA: Rgb = [79, 91, 129]
const CANAL_FUNDO: Rgb = [63, 37, 82]
const CANAL: Rgb = [91, 58, 114]
/**
 * A água virada para a luz, antes do véu: depois dele ela fica perto de #3a446b, a ardósia acesa da vila. E a aresta
 * clara da cumeeira e do beiral aceso, como a ardósia molhada que pega o céu.
 */
const ARDOSIA_ACESA: Rgb = [50, 72, 126]
const ARESTA: Rgb = [104, 117, 160]
const JANELA: Rgb = [137, 116, 80]
const VEU: Rgb = [74, 61, 72]

/** O quanto o véu cobre a vila no meio do rasgo, e o quanto ele tapa o mar na beira, antes de a vila aparecer. */
const FORCA_DO_VEU = 0.35
const VEU_NA_BEIRA = 0.35
/** O quanto o rasgo tapa no meio: o resto é o ar entre a vila e quem olha, que tem a cor do mar em que ela está. */
const FORCA_DO_RASGO = 0.89
const QUANTOS_DEGRAUS = 10
/** Abaixo disto a vila não aparece mais: conta como só fumaça. */
const NADA = 0.01
/** O meio do quarteirão no quadro do carimbo. */
const MEIO_Y = -0.45
/** Meio comprimento e meia largura do rasgo, em unidades (4 x 3 casas num quadro de 4 casas). */
const RASGO = { x: 0.7, y: 0.53 } as const

type Ponto = readonly [x: number, y: number]
type Onde = (x: number, y: number) => Ponto
/** O quanto a vila aparece num ponto: 1 no meio do rasgo, 0 onde só há fumaça. */
type Nitidez = (x: number, y: number) => number
type Feitio = 'duasAguas' | 'quatroAguas' | 'torre'

/** Um telhado no desenho do quarteirão: o meio, o comprimento (ao longo da cumeeira), a largura e o giro. */
interface Telhado {
  readonly x: number
  readonly y: number
  readonly comprido: number
  readonly largo: number
  readonly giro: number
  readonly feitio: Feitio
  /** 0 = ardósia mais funda, 1 = mais clara. */
  readonly tom: number
  /** Onde está a chaminé, em fração do comprimento (-0,5 a 0,5); `null` = não tem. */
  readonly chamine: number | null
}

/** O quarteirão antes do sorteio: meio, comprimento, largura e giro. A cumeeira corre no comprimento. */
const PLANTA: readonly (readonly [x: number, y: number, comprido: number, largo: number, giro: number])[] = [
  [-0.35, -0.335, 0.2, 0.15, -0.1],
  [-0.12, -0.375, 0.2, 0.14, 0.03],
  [0.11, -0.365, 0.2, 0.16, -0.04],
  [0.34, -0.31, 0.18, 0.15, 0.12],
  [-0.5, -0.12, 0.19, 0.14, 1.5],
  [-0.28, -0.13, 0.215, 0.16, -0.06],
  [-0.04, -0.16, 0.18, 0.18, 0.02],
  [0.2, -0.13, 0.215, 0.155, 0.08],
  [-0.37, 0.28, 0.21, 0.16, 0.1],
  [-0.13, 0.205, 0.2, 0.165, -0.07],
  [0.1, 0.185, 0.21, 0.16, 1.5],
  [0.35, 0.12, 0.22, 0.16, -0.2],
  [-0.06, 0.4, 0.2, 0.13, 0.04],
  [0.25, 0.345, 0.205, 0.145, -0.12],
]
/** As casas em L: um anexo de um quarto de casa, encostado no telhado `dono`, para o lado da rua de trás. */
const ANEXOS: readonly (readonly [dono: number, ao: number, lado: 1 | -1])[] = [[1, -0.05, -1], [5, 0.055, -1], [9, -0.05, 1], [11, 0.06, 1], [12, 0.06, 1]]
const LUZES = 9
/** Quantas lousas gastas aparecem em cada água. */
const LOUSAS = 5
/** O canal, de uma ponta à outra do rasgo, e em quantos pedaços cada trecho dele é arredondado. */
const CANAL_PASSA: readonly Ponto[] = [[-0.72, 0.2], [-0.5, 0.12], [-0.28, 0.06], [-0.04, 0.035], [0.18, 0.02], [0.38, -0.06], [0.54, -0.16], [0.72, -0.2]]
const PEDACOS_DO_TRECHO = 5
/** As pontes: em que ponto do canal arredondado cada uma cruza. */
const PONTES = [8, 24] as const

/** Põe um ponto do quarteirão no quadro do carimbo, já girado. */
function lugar(giro: number): Onde {
  const c = Math.cos(giro)
  const s = Math.sin(giro)
  return (x, y) => [x * c - y * s, MEIO_Y + x * s + y * c]
}

function montarTelhados(s: number, lado: 1 | -1): Telhado[] {
  const casas = PLANTA.map(([x, y, comprido, largo, giro], k): Telhado => {
    const solto = (i: number, quanto: number): number => (sorteio(s, 20 + k * 9 + i) - 0.5) * quanto
    return {
      x: lado * x + solto(0, 0.02),
      y: y + solto(1, 0.02),
      comprido: comprido * (1 + solto(2, 0.14)),
      largo: largo * (1 + solto(3, 0.16)),
      giro: lado * giro + solto(4, 0.12),
      feitio: k === 6 ? 'torre' : sorteio(s, 26 + k * 9) < 0.5 ? 'quatroAguas' : 'duasAguas',
      tom: sorteio(s, 25 + k * 9),
      chamine: k !== 6 && sorteio(s, 27 + k * 9) < 0.7 ? solto(8, 0.6) : null,
    }
  })
  const anexos = ANEXOS.map(([dono, ao, para]): Telhado => {
    const casa = casas[dono]
    const [dx, dy] = [lado * ao, para * (casa.largo / 2 + 0.022)]
    const [c, d] = [Math.cos(casa.giro), Math.sin(casa.giro)]
    return { x: casa.x + dx * c - dy * d, y: casa.y + dx * d + dy * c, comprido: 0.1, largo: 0.094, giro: casa.giro + Math.PI / 2, feitio: 'duasAguas', tom: casa.tom * 0.8, chamine: null }
  })
  return [...anexos, ...casas]
}

/** As águas de um telhado, em pontos dele mesmo (antes do giro), e o lado para onde cada uma olha. */
function aguas(t: Telhado): { readonly pontos: readonly Ponto[]; readonly olha: Ponto }[] {
  const [a, b] = [t.comprido / 2, t.largo / 2]
  const recuo = t.feitio === 'duasAguas' ? 0 : t.feitio === 'torre' ? a : Math.min(a, b * 0.95)
  const cume = a - recuo
  const lista: { pontos: Ponto[]; olha: Ponto }[] = [
    { pontos: [[-a, -b], [a, -b], [cume, 0], [-cume, 0]], olha: [0, -1] },
    { pontos: [[-a, b], [a, b], [cume, 0], [-cume, 0]], olha: [0, 1] },
  ]
  if (recuo > 0) lista.push({ pontos: [[-a, -b], [-a, b], [-cume, 0]], olha: [-1, 0] }, { pontos: [[a, -b], [a, b], [cume, 0]], olha: [1, 0] })
  return lista
}

function poligono(g: CanvasRenderingContext2D, pontos: readonly Ponto[]): void {
  pontos.forEach(([x, y], k) => (k === 0 ? g.moveTo(x, y) : g.lineTo(x, y)))
  g.closePath()
}

/** O quanto do chão da vila aparece em cada ponto: cheio no meio, comido pelos gomos da fumaça na beira. */
function lerRasgo(giro: number, s: number): Grade {
  const [x0, y0, passo, colunas, linhas] = [-0.73, -1.18, 0.02, 74, 74]
  const gomos = gomosDeNuvem()
  const pulaX = Math.floor(sorteio(s, 3) * LADO_DOS_GOMOS)
  const pulaY = Math.floor(sorteio(s, 4) * LADO_DOS_GOMOS)
  const valores = new Float32Array(colunas * linhas)
  const c = Math.cos(giro)
  const d = Math.sin(giro)
  for (let j = 0; j < linhas; j += 1) {
    const linha = ((j + pulaY) % LADO_DOS_GOMOS) * LADO_DOS_GOMOS
    for (let i = 0; i < colunas; i += 1) {
      const x = x0 + i * passo
      const y = y0 + j * passo - MEIO_Y
      const longe = Math.hypot((x * c + y * d) / RASGO.x, (y * c - x * d) / RASGO.y)
      const deBaixo = macio(-0.5, 0.9, (x * LUZ_X + y * LUZ_Y) / (Math.hypot(x, y) + 0.05))
      const f = (1 - longe) * 1.3 - gomos[linha + ((i + pulaX) % LADO_DOS_GOMOS)] * 0.62
      const aberto = macio(-0.06, 0.56 - 0.16 * deBaixo, f) * macio(0.74, 0.65, Math.abs(x)) * macio(0.735, 0.64, Math.abs(y))
      // Onde a fumaça é rala a força treme: sem isso cada degrau dela desenharia uma linha de nível.
      valores[j * colunas + i] = aberto + (ondular(x * 21, y * 23, s + 5) + ondular(x * 43, y * 41, s + 6) * 0.6) * 0.34 * aberto * (1 - aberto)
    }
  }
  return { x0, y0, passo, colunas, linhas, valores }
}

/**
 * Abre o rasgo, de fora para dentro: primeiro só o véu, que vai de nada na beira a 0,35 onde a vila começa (sem anel
 * escuro: num mar claro ele parecia um buraco queimado), e daí para dentro a rua negra da vila.
 */
function abrirRasgo(g: CanvasRenderingContext2D, rasgo: Grade): void {
  let tapado = 0
  for (let k = 0; k < QUANTOS_DEGRAUS; k += 1) {
    const nivel = (k + 0.5) / QUANTOS_DEGRAUS
    const vila = macio(0.6, 0.9, nivel)
    const tapa = VEU_NA_BEIRA * macio(0, 0.6, nivel) * (1 - vila) + FORCA_DO_RASGO * vila
    if (tapa <= tapado) continue
    pintarForca(g, rasgo, misturar(VEU, RUA, vila), [[nivel, (tapa - tapado) / (1 - tapado)]])
    tapado = tapa
  }
}

function nitidezEm({ x0, y0, passo, colunas, linhas, valores }: Grade): Nitidez {
  return (x, y) => {
    const i = Math.round((x - x0) / passo)
    const j = Math.round((y - y0) / passo)
    if (i < 0 || j < 0 || i >= colunas || j >= linhas) return 0
    // A casa some junto com a rua ao lado dela, nunca antes: senão a rua viraria um risco escuro entre dois telhados.
    const nitidez = macio(0.62, 1, valores[j * colunas + i])
    return nitidez < NADA ? 0 : nitidez
  }
}

/** Uma cor da vila vista pelo véu: perto da beira só sobra o véu. */
function comAr(cor: Rgb, nitidez: number): Rgb {
  return misturar(VEU, misturar(cor, VEU, FORCA_DO_VEU), nitidez)
}

/**
 * A cor de uma água e o quanto ela olha a luz, depois do giro; `tom` é a sorte da ardósia daquela casa. A acesa vai
 * longe e a de costas fica funda: é o par claro-escuro que separa uma casa da outra lá de cima.
 */
function corDaAgua(olha: Ponto, total: number, tom: number): { readonly cor: Rgb; readonly aceso: number } {
  const nx = olha[0] * Math.cos(total) - olha[1] * Math.sin(total)
  const ny = olha[0] * Math.sin(total) + olha[1] * Math.cos(total)
  const aceso = macio(-0.75, 0.85, -(nx * LUZ_X + ny * LUZ_Y))
  const cor = aceso < 0.5 ? misturar(ARDOSIA_FUNDA, ARDOSIA, aceso * 2) : misturar(ARDOSIA, ARDOSIA_ACESA, aceso * 2 - 1)
  return { cor: misturar(cor, ARDOSIA_FUNDA, (1 - tom) * 0.22), aceso }
}

type NoTelhado = (t: Telhado, x: number, y: number) => Ponto

/** A sombra de uma casa na rua e no canal, para baixo e para a direita. Na fumaça não há onde ela cair. */
function pintarSombra(g: CanvasRenderingContext2D, t: Telhado, no: NoTelhado, ve: Nitidez): void {
  const [a, b] = [t.comprido / 2, t.largo / 2]
  const cantos = [[-a, -b], [a, -b], [a, b], [-a, b]] as const
  const caida = cantos.map(([x, y]) => no(t, x, y)).map(([x, y]): Ponto => [x + 0.018, y + 0.024])
  const nitidez = Math.min(...caida.map((canto) => ve(...canto)))
  if (nitidez === 0) return
  g.fillStyle = css(RUA, 0.62 * Math.sqrt(nitidez))
  g.beginPath()
  poligono(g, caida)
  g.fill()
}

/** As águas, as lousas gastas, a cumeeira e a chaminé de uma casa. `sorte` é o sorteio só dela. */
function pintarTelhado(g: CanvasRenderingContext2D, t: Telhado, giro: number, no: NoTelhado, ve: Nitidez, sorte: (i: number) => number): void {
  const [tx, ty] = no(t, 0, 0)
  const noMeio = ve(tx, ty)
  aguas(t).forEach(({ pontos, olha }, qual) => {
    const { cor, aceso } = corDaAgua(olha, t.giro + giro, t.tom)
    // Cada água escurece até o beiral e clareia perto da cumeeira: é o que dá a inclinação.
    const [bx, by] = no(t, (olha[0] * t.comprido) / 2, (olha[1] * t.largo) / 2)
    const inclina = g.createLinearGradient(bx, by, tx, ty)
    inclina.addColorStop(0, css(comAr(misturar(cor, ARDOSIA_FUNDA, 0.3), ve(bx, by))))
    inclina.addColorStop(1, css(comAr(misturar(cor, ARESTA, 0.1), noMeio)))
    g.fillStyle = inclina
    g.beginPath()
    poligono(g, pontos.map(([x, y]) => no(t, x, y)))
    g.fill()
    // O beiral da água acesa pega o céu: uma aresta clara e fina, que some na água de costas.
    const brilho = macio(0.55, 0.95, aceso)
    if (brilho > 0) {
      g.strokeStyle = css(comAr(ARESTA, noMeio), 0.75 * brilho * noMeio)
      g.lineWidth = 0.006
      g.beginPath()
      g.moveTo(...no(t, pontos[0][0], pontos[0][1]))
      g.lineTo(...no(t, pontos[1][0], pontos[1][1]))
      g.stroke()
    }
    if (pontos.length < 4) return
    // As lousas: riscos curtos e falhados ao longo da água. Fiada inteira viraria listra.
    const [beira, fim, , cume] = pontos
    g.strokeStyle = css(comAr(misturar(cor, RUA, 0.6), noMeio), 0.6 * noMeio)
    g.lineWidth = 0.005
    g.beginPath()
    for (let n = 0; n < LOUSAS; n += 1) {
      const i = qual * 20 + n * 3
      const sobe = 0.16 + ((n + sorte(i) * 0.9) / LOUSAS) * 0.74
      const y = beira[1] + (cume[1] - beira[1]) * sobe
      const recua = (cume[0] - beira[0]) * sobe + 0.006
      const [de, ate] = [beira[0] + recua, fim[0] - recua]
      const meio = de + (ate - de) * sorte(i + 1)
      const meia = 0.01 + 0.02 * sorte(i + 2)
      if (ate - de < 0.02) continue
      g.moveTo(...no(t, Math.max(de, meio - meia), y))
      g.lineTo(...no(t, Math.min(ate, meio + meia), y))
    }
    g.stroke()
  })
  const a = t.comprido / 2
  const b = t.largo / 2
  const cume = t.feitio === 'duasAguas' ? a : t.feitio === 'torre' ? 0 : a - Math.min(a, b * 0.95)
  g.strokeStyle = css(comAr(misturar(ARESTA, CUMEEIRA, (1 - t.tom) * 0.6), noMeio), 0.9 * noMeio)
  g.lineWidth = 0.008
  g.beginPath()
  g.moveTo(...no(t, -cume, 0))
  g.lineTo(...no(t, cume, 0))
  if (cume < a) {
    for (const [ponta, x, y] of [[-cume, -a, -b], [-cume, -a, b], [cume, a, -b], [cume, a, b]] as const) {
      g.moveTo(...no(t, ponta, 0))
      g.lineTo(...no(t, x * 0.94, y * 0.94))
    }
  }
  g.stroke()
  if (t.chamine === null) return
  const [x, y] = no(t, t.chamine * t.comprido * 0.8, b * 0.34)
  const tijolo = (anda: number, meia: number, cor: Rgb, forca: number): void => {
    g.fillStyle = css(comAr(cor, noMeio), forca * noMeio)
    g.fillRect(x + anda * LUZ_X - meia, y + anda * LUZ_Y - meia, meia * 2, meia * 2)
  }
  tijolo(0.015, 0.0095, RUA, 0.7)
  tijolo(0, 0.0095, CUMEEIRA, 1)
  tijolo(0.002, 0.0045, RUA, 1)
}

/** O canal em pontos seguidos, com as dobras da planta arredondadas, já no quadro do carimbo. */
function leitoDoCanal(onde: Onde, lado: 1 | -1): Ponto[] {
  const ultimo = CANAL_PASSA.length - 1
  const pontos: Ponto[] = []
  for (let n = 0; n <= ultimo * PEDACOS_DO_TRECHO; n += 1) {
    const k = Math.min(ultimo - 1, Math.floor(n / PEDACOS_DO_TRECHO))
    const t = n / PEDACOS_DO_TRECHO - k
    const [a, b, c, d] = [k - 1, k, k + 1, k + 2].map((i) => CANAL_PASSA[Math.min(ultimo, Math.max(0, i))])
    const curva = (e: 0 | 1): number => 0.5 * (2 * b[e] + (c[e] - a[e]) * t + (2 * a[e] - 5 * b[e] + 4 * c[e] - d[e]) * t * t + (3 * b[e] - a[e] - 3 * c[e] + d[e]) * t * t * t)
    pontos.push(onde(lado * curva(0), curva(1)))
  }
  return pontos
}

/** O canal: o cais de pedra, a sombra da margem de cima e a água, com o céu falhado em cima dela. */
function pintarCanal(g: CanvasRenderingContext2D, leito: readonly Ponto[], ve: Nitidez, s: number): void {
  const [ax, ay] = leito[0]
  const [bx, by] = leito[leito.length - 1]
  /** A mesma cor de ponta a ponta, que some na fumaça nas duas. */
  const pelaFumaca = (cor: Rgb): CanvasGradient => {
    const fita = g.createLinearGradient(ax, ay, bx, by)
    for (let k = 0; k < leito.length; k += PEDACOS_DO_TRECHO) {
      const [x, y] = leito[k]
      const t = ((x - ax) * (bx - ax) + (y - ay) * (by - ay)) / ((bx - ax) ** 2 + (by - ay) ** 2)
      fita.addColorStop(Math.min(1, Math.max(0, t)), css(comAr(cor, ve(x, y))))
    }
    return fita
  }
  const riscar = (largura: number, tinta: string | CanvasGradient, anda: number, de = 0, ate = leito.length - 1): void => {
    g.strokeStyle = tinta
    g.lineWidth = largura
    g.beginPath()
    for (let k = de; k <= ate; k += 1) {
      if (k === de) g.moveTo(leito[k][0] + anda * LUZ_X, leito[k][1] + anda * LUZ_Y)
      else g.lineTo(leito[k][0] + anda * LUZ_X, leito[k][1] + anda * LUZ_Y)
    }
    g.stroke()
  }
  riscar(0.046, pelaFumaca(CAIS), 0)
  riscar(0.032, pelaFumaca(misturar(CANAL_FUNDO, RUA, 0.45)), 0)
  riscar(0.024, pelaFumaca(misturar(CANAL_FUNDO, CANAL, 0.5)), 0.004)
  for (let k = 0, de = 1; de + 2 < leito.length; k += 1) {
    const ate = Math.min(leito.length - 1, de + 1 + Math.floor(sorteio(s, 500 + k * 3) * 3))
    const nitidez = ve(...leito[de])
    riscar(0.006, css(comAr(CANAL, nitidez), 0.95 * nitidez), (sorteio(s, 501 + k * 3) - 0.2) * 0.012, de, ate)
    de = ate + 2 + Math.floor(sorteio(s, 502 + k * 3) * 3)
  }
}

/** As pontes: um tabuleiro de pedra que passa dos dois cais, com os dois parapeitos e a sombra na água. */
function pintarPontes(g: CanvasRenderingContext2D, leito: readonly Ponto[], ve: Nitidez): void {
  g.lineCap = 'butt'
  for (const k of PONTES) {
    const [x, y] = leito[k]
    const [ax, ay] = leito[k - 1]
    const [bx, by] = leito[k + 1]
    const comprimento = Math.hypot(bx - ax, by - ay)
    const [ux, uy] = [(bx - ax) / comprimento, (by - ay) / comprimento]
    const nitidez = ve(x, y)
    const tabua = (largura: number, cor: Rgb, forca: number, ao: number, anda = 0): void => {
      g.strokeStyle = css(comAr(cor, nitidez), forca * nitidez)
      g.lineWidth = largura
      g.beginPath()
      g.moveTo(x + ux * ao - uy * 0.04 + anda * LUZ_X, y + uy * ao + ux * 0.04 + anda * LUZ_Y)
      g.lineTo(x + ux * ao + uy * 0.04 + anda * LUZ_X, y + uy * ao - ux * 0.04 + anda * LUZ_Y)
      g.stroke()
    }
    tabua(0.034, RUA, 0.7, 0, 0.017)
    tabua(0.034, misturar(CAIS, ARDOSIA, 0.35), 1, 0)
    tabua(0.006, CUMEEIRA, 0.34, -0.015)
    tabua(0.006, CUMEEIRA, 0.34, 0.015)
  }
  g.lineCap = 'round'
}

/** Onde há luz: na parede de uma casa que dá para a rua, rente ao beiral. */
function montarLuzes(telhados: readonly Telhado[], s: number, no: NoTelhado): Ponto[] {
  const casas = telhados.slice(ANEXOS.length)
  return Array.from({ length: LUZES }, (_, k) => {
    const casa = casas[(Math.floor(sorteio(s, 200) * casas.length) + k * 3) % casas.length]
    const ao = (sorteio(s, 210 + k) - 0.5) * 0.7 * casa.comprido
    // O beiral da sombra é o que aparece iluminado por baixo: fica do lado de quem a luz do céu não pega.
    const deLa = no(casa, ao, casa.largo / 2 + 0.009)
    const deCa = no(casa, ao, -casa.largo / 2 - 0.009)
    return deLa[1] + deLa[0] * 0.5 > deCa[1] + deCa[0] * 0.5 ? deLa : deCa
  })
}

/**
 * Uma janela acesa, que fura o véu: um ponto âmbar de uns 0,05 casa (no quadro de 4 casas) e o brilho macio dele na
 * rua e no beiral, largo o bastante para ainda se ver a 35%.
 */
function acender(g: CanvasRenderingContext2D, [x, y]: Ponto, nitidez: number): void {
  const raio = 0.075
  const halo = g.createRadialGradient(x, y, 0, x, y, raio)
  halo.addColorStop(0, css(JANELA, 0.55 * nitidez))
  halo.addColorStop(0.3, css(JANELA, 0.22 * nitidez))
  halo.addColorStop(1, css(JANELA, 0))
  g.fillStyle = halo
  g.fillRect(x - raio, y - raio, raio * 2, raio * 2)
  g.fillStyle = css(JANELA, Math.min(1, 0.2 + nitidez))
  g.beginPath()
  g.ellipse(x, y, 0.011, 0.009, 0, 0, Math.PI * 2)
  g.fill()
}

function desenhar(g: CanvasRenderingContext2D, giro: number, semente: number): void {
  const onde = lugar(giro)
  const lado = sorteio(semente, 1) < 0.5 ? -1 : 1
  const telhados = montarTelhados(semente, lado)
  const no: NoTelhado = (t, x, y) => {
    const [c, s] = [Math.cos(t.giro), Math.sin(t.giro)]
    return onde(t.x + x * c - y * s, t.y + x * s + y * c)
  }
  const rasgo = lerRasgo(giro, semente)
  const ve = nitidezEm(rasgo)
  const leito = leitoDoCanal(onde, lado)
  abrirRasgo(g, rasgo)
  // Daqui em diante só se pinta onde a fumaça abriu.
  g.globalCompositeOperation = 'source-atop'
  g.lineCap = 'round'
  g.lineJoin = 'round'
  pintarCanal(g, leito, ve, semente)
  for (const t of telhados) pintarSombra(g, t, no, ve)
  pintarPontes(g, leito, ve)
  telhados.forEach((t, k) => pintarTelhado(g, t, giro, no, ve, (i) => sorteio(semente, 1000 + k * 100 + i)))
  for (const luz of montarLuzes(telhados, semente, no)) acender(g, luz, ve(...luz))
  g.globalCompositeOperation = 'source-over'
}

export const carimbo: DefinicaoDeCarimbo = {
  id: 'telhados-la-embaixo',
  nome: 'Telhados lá embaixo',
  tamanho: 50,
  sombra: 'nenhuma',
  desenhar,
}

export const paleta: readonly Rgb[] = [RUA, CAIS, ARDOSIA_FUNDA, ARDOSIA, ARDOSIA_CLARA, ARDOSIA_ACESA, CUMEEIRA, ARESTA, CANAL_FUNDO, CANAL, JANELA, VEU]
