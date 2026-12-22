/**
 * MOITA FECHADA (22/12/2026): a massa de folhinhas vista de cima, mais alta e mais cheia que a moita de folhas pontudas. É a
 * que encosta em rocha, muro, casa e margem, e várias se emendam numa cerca viva. Como lê a 25% de zoom: um monte
 * verde-escuro de beira picotada, em dois ou três gomos, claro em cima à esquerda.
 *
 * Quem dá o volume são os gomos: cada raminho pega o tom da cúpula em que está, o vinco entre duas cúpulas afunda, e o
 * gomo do lado da luz, que é o mais alto, passa por cima e faz sombra nos outros. A beira é a ponta das próprias folhas.
 *
 * Entre um raminho e outro aparecem as folhas escuras do fundo, e em dois ou três lugares do vinco elas viram furo.
 *
 * O que não serviu: a massa escura rente à beira (virava um contorno liso em volta da moita), a massa de um gomo por cima
 * dos raminhos do vizinho (deixava um remendo liso no meio) e raminho claro em toda parte (achatava o monte num tapete).
 *
 * A comprida tem lado certo, e por isso é carimbo próprio: os oito desenhos dela são os oito rumos.
 */
import { rgb, type Rgb } from '../../texturas/ruido'
import type { Forma } from '../../texturas/meioTermo/moveis/formas'
import { contato, PISO_DA_FOLHA, type Cena } from '../../texturas/meioTermo/moveis/motor'
import { LUZ_X, LUZ_Y, sorteioDaPeca, tomDaEscada, VOLTA, type Folha } from './_folha'
import { mancha, naBeira, noMiolo, type Lugar } from './_matoRasteiro'
import { discosNoLugar, porFolhinha, type Centro, type Disco, type Escada } from './_moitas'
import { carimboPintado, type CarimboPintado, type ContextoDoCarimbo } from './pintura'

const PX = 56
const CASAS = 1.8

const VERDE: Escada = ['#1c4c36', '#2c5c39', '#3a6c3f', '#4a7e47', '#5a8c4f', '#6f9c5b', '#86ad6b', '#a2c281'].map(rgb)
const PETROLEO: Escada = ['#12423c', '#194d44', '#245f52', '#2e7060', '#3f8270', '#559481', '#6fa794', '#8dbdab'].map(rgb)
const CINZA: Escada = ['#434232', '#524f3c', '#605c44', '#6e6c4f', '#7c805a', '#92956d', '#a8aa82', '#bfc09a'].map(rgb)

const MOITAS: readonly (readonly Disco[])[] = [
  [[-0.38, -0.1, 0.46], [0.12, 0.26, 0.46], [0.12, -0.3, 0.38], [0.52, 0.02, 0.36]],
  [[-0.42, 0.08, 0.46], [0.42, -0.06, 0.48], [0.02, -0.12, 0.3]],
  [[-0.24, -0.16, 0.5], [0.32, 0.14, 0.48], [-0.34, 0.36, 0.32]],
  [[-0.48, -0.16, 0.38], [-0.04, 0.12, 0.48], [0.46, 0.18, 0.42], [0.2, -0.28, 0.3]],
  [[-0.38, 0.14, 0.48], [0.32, -0.12, 0.5], [0.16, 0.36, 0.32]],
  [[-0.42, -0.14, 0.46], [0.4, 0.12, 0.48], [-0.04, 0.22, 0.32]],
  [[-0.28, 0.1, 0.48], [0.22, -0.18, 0.46], [0.5, 0.24, 0.36], [-0.36, -0.32, 0.28]],
  [[-0.46, 0.06, 0.42], [0, -0.18, 0.44], [0.44, 0.1, 0.44], [-0.04, 0.32, 0.3]],
]
/** A comprida, para o pé do muro: quatro gomos em fila, no eixo do carimbo. */
const COMPRIDAS: readonly (readonly Disco[])[] = [
  [[-0.61, 0.02, 0.29], [-0.23, -0.04, 0.35], [0.2, 0.05, 0.36], [0.59, -0.02, 0.29]],
  [[-0.59, -0.05, 0.31], [-0.17, 0.04, 0.37], [0.28, -0.03, 0.34], [0.62, 0.05, 0.27]],
  [[-0.62, 0.04, 0.27], [-0.27, 0.02, 0.36], [0.14, -0.06, 0.34], [0.56, 0.02, 0.32]],
  [[-0.57, 0.03, 0.32], [-0.13, -0.05, 0.35], [0.3, 0.04, 0.36], [0.64, -0.04, 0.25]],
]
/** A bolinha de jardim: um gomo só, aparado redondo. */
const BOLINHA: readonly (readonly Disco[])[] = [[[0, 0, 0.9]]]

interface Jeito {
  /** Quanto a beira da massa anda para dentro e para fora (px). */
  readonly torta: number
  /** O raio do raminho e o vão entre dois (px). */
  readonly raminho: number
  readonly vao: number
  /** Quantos raminhos claros. */
  readonly claros: number
  /** Quantos degraus vale olhar para a luz: na bolinha aparada, mais, porque é ele que a faz redonda. */
  readonly daLuz: number
}

const SOLTA: Jeito = { torta: 6, raminho: 8.9, vao: 7.6, claros: 12, daLuz: 2.1 }
const APARADA: Jeito = { torta: 1.6, raminho: 6.6, vao: 5, claros: 9, daLuz: 2.6 }

/** O gomo desenhado é um pouco menor que o disco: as pontas das folhas completam o tamanho. */
const ENCOLHE = 0.9
/** Quantos px a massa escura fica para dentro da beira. */
const RECUO_DA_MASSA = 4.5
/** Até onde, em fração do raio, vai a massa que cada gomo tem embaixo dos raminhos dele. */
const MASSA_DO_GOMO = 0.72
/** As folhas do fundo, debaixo dos raminhos: o vão entre duas, o tamanho (px), e o degrau da mais escura e da mais clara. */
const VAO_DO_FUNDO = 5.2
const FOLHA_DO_FUNDO = 8.5
const TOM_DO_FUNDO = [0.5, 1.9] as const
/** Quanto o gomo seguinte fica acima do anterior (px): é a ordem de pintar. */
const DEGRAU = 1.5
/** A largura do vinco entre dois gomos (px de altura) e quantos degraus de cor ele afunda. */
const VINCO = 5
const FUNDO_DO_VINCO = 1.3
/** Os furos fundos: os lugares mais no vinco, longe um do outro e da beira (px). */
const FUROS = 3
const ENTRE_FUROS = 15
const LONGE_DA_BEIRA = 11
/** Quantos degraus o raminho claro sobe, e a distância entre dois deles, em vãos. */
const SOBE_O_CLARO = 1.5
const ENTRE_CLAROS = 1.25

interface Raminho {
  readonly x: number
  readonly y: number
  readonly altura: number
  /** De 0 a 1: quanto ele está no vinco entre dois gomos. */
  readonly vinco: number
  /** Está no vinco e longe da beira: pode virar furo fundo. */
  readonly furo: boolean
  readonly tom: number
  readonly numero: number
}

/** O raminho visto de cima: seis ou sete folhas embaixo e três mais claras no meio. */
function porRaminho(c: ContextoDoCarimbo, cena: Cena, escada: Escada, r: Raminho, raio: number): void {
  const sorte = sorteioDaPeca(c.semente, 6000 + r.numero)
  const eixo = sorte(0, 1) * VOLTA
  const deBaixo = 6 + Math.floor(sorte(0, 2) * 2)
  const n = deBaixo + 3
  for (let i = 0; i < n; i += 1) {
    const embaixo = i < deBaixo
    const a = eixo + ((i + (sorte(i, 3) - 0.5) * 0.7) / (embaixo ? deBaixo : 3)) * VOLTA
    const comprimento = raio * (embaixo ? 0.92 : 0.62) * (0.8 + 0.4 * sorte(i, 4))
    const f: Folha = {
      x: r.x + Math.cos(a) * raio * 0.08,
      y: r.y + Math.sin(a) * raio * 0.08,
      rumo: a + (sorte(i, 6) - 0.5) * 0.5,
      comprimento,
      largura: comprimento * (0.46 + 0.1 * sorte(i, 7)),
      curva: (sorte(i, 8) - 0.5) * 0.5,
      bojo: 0.1,
      cheia: 0.2,
    }
    const virada = Math.cos(a) * LUZ_X + Math.sin(a) * LUZ_Y
    const tom = r.tom + (embaixo ? -0.3 : 0.55) + virada * 0.45 + (sorte(i, 5) - 0.5) * 0.35
    porFolhinha(c, cena, f, tomDaEscada(escada, tom), { dobra: 0.09, nervura: 0.03, pe: 0.16 }, {
      bisel: 0.9,
      contorno: 0.08,
      semente: r.numero * 12 + i,
      projeta: i % 2 === 0 ? { dist: 1.7, forca: 0.2, suave: 1.2 } : undefined,
    })
  }
}

/** Uma folha escura do fundo: é ela que aparece no furo e entre dois raminhos. Sem as do fundo, ali se via a massa lisa. */
function porFolhaDoFundo(c: ContextoDoCarimbo, cena: Cena, escada: Escada, x: number, y: number, numero: number): void {
  const sorte = sorteioDaPeca(c.semente, 6600 + numero)
  const [escuro, claro] = TOM_DO_FUNDO
  const rumo = sorte(0, 1) * VOLTA
  const comprimento = FOLHA_DO_FUNDO * (0.8 + 0.4 * sorte(0, 2))
  const f: Folha = { x: x - Math.cos(rumo) * comprimento * 0.5, y: y - Math.sin(rumo) * comprimento * 0.5, rumo, comprimento, largura: comprimento * 0.52, curva: (sorte(0, 3) - 0.5) * 0.4, bojo: 0.1, cheia: 0.2 }
  porFolhinha(c, cena, f, tomDaEscada(escada, escuro + (claro - escuro) * sorte(0, 4)), { dobra: 0.08, nervura: 0.03, pe: 0.12 }, { bisel: 0.9, contorno: 0.06, semente: 900 + numero })
}

/** A altura do gomo num ponto (px): a cúpula dele, mais o degrau da ordem. */
const alturaDoGomo = (g: Centro, ordem: number, x: number, y: number): number => g.raio - Math.hypot(x - g.x, y - g.y) + ordem * DEGRAU

/** O gomo que está por cima num ponto, a altura dele e a do segundo mais alto. */
function gomoDeCima(gomos: readonly Centro[], x: number, y: number): { readonly qual: number; readonly altura: number; readonly vizinho: number } {
  let qual = 0
  let altura = -Infinity
  let vizinho = -Infinity
  gomos.forEach((g, i) => {
    const dele = alturaDoGomo(g, i, x, y)
    if (dele > altura) {
      vizinho = altura
      altura = dele
      qual = i
    } else {
      vizinho = Math.max(vizinho, dele)
    }
  })
  return { qual, altura, vizinho }
}

/** A massa escura de um gomo, só onde ele é o de cima: maior que isso, ela tapava os raminhos do vizinho. */
function massaDoGomo(gomos: readonly Centro[], qual: number): Forma {
  const g = gomos[qual]
  const raio = g.raio * MASSA_DO_GOMO
  return {
    b: [g.x - raio, g.y - raio, g.x + raio, g.y + raio],
    d(x, y) {
      const minha = alturaDoGomo(g, qual, x, y)
      let d = Math.hypot(x - g.x, y - g.y) - raio
      gomos.forEach((outro, i) => {
        if (i !== qual) d = Math.max(d, (alturaDoGomo(outro, i, x, y) - minha) / 2 + 3)
      })
      return d
    },
  }
}

/** Os primeiros da fila que ficam longe um do outro. */
function espacados(fila: readonly Raminho[], quantos: number, longe: number): Raminho[] {
  const escolhidos: Raminho[] = []
  for (const r of fila) {
    if (escolhidos.length === quantos) break
    if (escolhidos.every((q) => Math.hypot(q.x - r.x, q.y - r.y) > longe)) escolhidos.push(r)
  }
  return escolhidos
}

function porMoita(c: ContextoDoCarimbo, cena: Cena, escada: Escada, discos: readonly Disco[], jeito: Jeito, meio: number): void {
  // O gomo do lado da luz é o mais alto: vai por último.
  const gomos = discosNoLugar(discos, c.giro, meio)
    .map((g) => ({ ...g, raio: g.raio * ENCOLHE }))
    .sort((a, b) => a.x * LUZ_X + a.y * LUZ_Y - (b.x * LUZ_X + b.y * LUZ_Y))
  const m = mancha(gomos, [], { liga: 6, torta: jeito.torta, onda: 13, semente: 6100 + c.semente })
  const sorte = sorteioDaPeca(c.semente, 6200)
  cena.sombras.push(contato(m, 0.26))
  cena.partes.push(c.peca({ b: m.b, d: (x, y) => m.d(x, y) + RECUO_DA_MASSA }, { classe: 'folha', rgb: escada[0] }, { bisel: 0, contorno: 0, semente: 1 }))

  const daBeira = naBeira(m, jeito.raminho * 0.47, jeito.vao * 0.95, 6300 + c.semente)
  const doMiolo = noMiolo(m, jeito.raminho * 0.8, jeito.vao, 6400 + c.semente).map((l) => ({ ...l, numero: l.numero + daBeira.length }))
  const doGomo = gomos.map((): Raminho[] => [])
  for (const l of [...daBeira, ...doMiolo]) {
    const { qual, altura, vizinho } = gomoDeCima(gomos, l.x, l.y)
    const g = gomos[qual]
    const nx = (l.x - g.x) / g.raio
    const ny = (l.y - g.y) / g.raio
    const h = Math.sqrt(Math.max(0, 1 - nx * nx - ny * ny))
    const luz = nx * LUZ_X + ny * LUZ_Y
    // Na beira de fora não há vinco: só onde o vizinho também tem altura.
    const vinco = vizinho < 2 ? 0 : Math.max(0, 1 - (altura - vizinho) / VINCO)
    const tom = 2.9 + jeito.daLuz * luz + 1.4 * (h - 0.5) + ((g.x * LUZ_X + g.y * LUZ_Y) / meio) * 0.7 - FUNDO_DO_VINCO * vinco + (sorte(l.numero, 9) - 0.5) * 0.6
    doGomo[qual].push({ x: l.x, y: l.y, altura: h + 0.3 * luz, vinco, furo: vinco > 0.3 && m.d(l.x, l.y) < -LONGE_DA_BEIRA, tom, numero: l.numero + 1 })
  }
  const doFundo = gomos.map((): Lugar[] => [])
  for (const l of noMiolo(m, jeito.raminho * 0.7, VAO_DO_FUNDO, 6500 + c.semente)) doFundo[gomoDeCima(gomos, l.x, l.y).qual].push(l)

  const todos = doGomo.flat()
  const furos = espacados(todos.filter((r) => r.furo).sort((a, b) => b.vinco - a.vinco), FUROS, ENTRE_FUROS)
  const claros = espacados(todos.filter((r) => r.vinco === 0).sort((a, b) => b.tom - a.tom), jeito.claros, jeito.vao * ENTRE_CLAROS)
  gomos.forEach((_, i) => {
    cena.partes.push(c.peca(massaDoGomo(gomos, i), { classe: 'folha', rgb: escada[0] }, { bisel: 0, contorno: 0, semente: 2 + i, projeta: { dist: 9, forca: 0.42, suave: 6 } }))
    for (const l of doFundo[i]) porFolhaDoFundo(c, cena, escada, l.x, l.y, l.numero)
    const fila = doGomo[i].map((r) => {
      if (furos.includes(r)) return { ...r, tom: 0.2, altura: -1 }
      return claros.includes(r) ? { ...r, tom: r.tom + SOBE_O_CLARO } : r
    })
    for (const r of fila.sort((a, b) => a.altura - b.altura)) porRaminho(c, cena, escada, r, jeito.raminho * (0.85 + 0.3 * sorte(r.numero, 10)))
  })
}

function moita(id: string, nome: string, casas: number, escada: Escada, desenhos: readonly (readonly Disco[])[], jeito: Jeito): CarimboPintado {
  return carimboPintado({
    id,
    nome,
    casas,
    altura: 0.5,
    sombra: 'deitada',
    montar: (c, cena) => {
      cena.corDoPiso = PISO_DA_FOLHA
      porMoita(c, cena, escada, desenhos[c.semente % desenhos.length], jeito, (casas * PX) / 2)
    },
  })
}

export const carimbo = moita('moita-densa', 'Moita fechada', CASAS, VERDE, MOITAS, SOLTA)
export const comprida = moita('moita-densa-comprida', 'Moita fechada comprida', 2, VERDE, COMPRIDAS, SOLTA)
export const bolinha = moita('moita-densa-bolinha', 'Bolinha de jardim', 1, VERDE, BOLINHA, APARADA)
export const petroleo = moita('moita-densa-petroleo', 'Moita fechada na sombra', CASAS, PETROLEO, MOITAS, SOLTA)
export const cinza = moita('moita-densa-cinza', 'Moita fechada cinza-oliva', CASAS, CINZA, MOITAS, SOLTA)

export const paleta: readonly Rgb[] = [...VERDE, ...PETROLEO, ...CINZA]
