/**
 * GOSMA DERRAMADA (22/12/2026, família "Gosma, carne e ninho" do item 16 do goal): a baba grossa que alguém ou alguma coisa
 * deixou no piso, vista de cima. Vai no esgoto, no laboratório e no rastro de um bicho.
 *
 * Como lê a 25% de zoom: uma mancha lisa verde-amarelada, de bolotas ligadas por braços finos, com gotas que diminuem em
 * volta. Quem diz "gosma", e não "poça", é a grossura: ela não deixa ver o piso, tem a beira mais clara que o corpo (a luz
 * atravessa a parte fina), uma meia-lua funda do lado de lá da luz e os braços que esticam sem arrebentar.
 *
 * As irmãs: o respingo jogado de um lado, as três gotas em fila (o rastro), a língua que escorre de uma parede, a miúda de
 * pontas para semear em volta e a azul.
 *
 * Tudo é uma forma só, medida uma vez numa grade: os lóbulos se puxam, e o braço engorda onde encosta neles.
 */
import { hash, misturar, passoSuave, rgb, type Rgb } from '../../texturas/ruido'
import type { Caixa, Forma } from '../../texturas/meioTermo/moveis/formas'
import type { Cena, Textura } from '../../texturas/meioTermo/moveis/motor'
import { norma } from '../../texturas/meioTermo/moveis/apoioDaGosmaECarne'
import type { DefinicaoDeCarimbo } from '../embutidos'
import { emGrade, folha, noGiro, paraFora, salto, vai, type Campo, type Disco, type Redondo } from './_chaoSujo'
import { LUZ_X, LUZ_Y, VOLTA } from './_folha'
import { PX } from './_ondas'
import { cobrir, firme } from './_superficieDaAgua'
import { carimboPintado, type CarimboPintado, type ContextoDoCarimbo } from './pintura'

/** Um braço: de que lóbulo a que lóbulo ele vai, o raio no ponto mais fino (casas) e o quanto ele entorta (fração do comprimento). */
type Braco = readonly [de: number, ate: number, fino: number, torto: number]

/** Um desenho, em casas e antes do giro. */
interface Desenho {
  readonly lobulos: readonly Disco[]
  readonly bracos: readonly Braco[]
  /** As que caíram fora, da maior para a menor. */
  readonly gotas: readonly Disco[]
}

interface Tinta {
  readonly corpo: Rgb
  /** A beira, onde a gosma é fina e a luz atravessa. */
  readonly beira: Rgb
  readonly sombra: Rgb
  readonly brilho: Rgb
  readonly noChao: Rgb
}

const VERDE: Tinta = { corpo: rgb('#8aa26c'), beira: rgb('#aebd72'), sombra: rgb('#4e5e32'), brilho: rgb('#e4e9c2'), noChao: rgb('#2b321f') }
const AZUL: Tinta = { corpo: rgb('#637da0'), beira: rgb('#8fa6c0'), sombra: rgb('#3c4d6c'), brilho: rgb('#dbe5ee'), noChao: rgb('#232b38') }

/** Os lóbulos e os braços a até estes px um do outro se puxam. */
const LIGA = 9
/** Px que a sombra da gosma corre no piso. */
const CAI = 2.6
/** A que fundura da beira o brilho mora, em px. */
const FUNDO_DO_BRILHO = 4.2
const RUMO_DA_LUZ = Math.atan2(LUZ_Y, LUZ_X)
const LONGE = 1e4
const PASSOS_DO_BRACO = 7
/** Meio ângulo (radianos) do arco da dobra: o lugar onde a gosma escorregou por cima dela mesma. */
const ABRE_A_DOBRA = 0.9

// ---------- a forma ----------

/** Um pedaço de braço, que vai de um raio ao outro. O lóbulo é um pedaço sem comprimento. */
interface Naco {
  readonly ax: number
  readonly ay: number
  readonly dx: number
  readonly dy: number
  readonly l2: number
  readonly ra: number
  readonly afina: number
}

function naco(ax: number, ay: number, ra: number, bx = ax, by = ay, rb = ra): Naco {
  const dx = bx - ax
  const dy = by - ay
  return { ax, ay, dx, dy, l2: dx * dx + dy * dy || 1e-9, ra, afina: rb - ra }
}

function ateONaco(n: Naco, x: number, y: number): number {
  const px = x - n.ax
  const py = y - n.ay
  let h = (px * n.dx + py * n.dy) / n.l2
  h = h < 0 ? 0 : h > 1 ? 1 : h
  const qx = px - n.dx * h
  const qy = py - n.dy * h
  return Math.sqrt(qx * qx + qy * qy) - n.ra - n.afina * h
}

/** O braço de um lóbulo ao outro: grosso nos dois encontros e fino no meio; o que acaba em ponta só afina. */
function nacosDoBraco(a: Redondo, b: Redondo, fino: number, torto: number): Naco[] {
  const [dx, dy] = [b.x - a.x, b.y - a.y]
  const emPonta = b.raio < fino
  const em = (t: number): readonly [number, number, number] => {
    const lado = torto * 4 * t * (1 - t)
    const raio = emPonta ? b.raio + (a.raio * 0.62 - b.raio) * (1 - t) ** 1.5 : fino + (Math.max(fino, (t < 0.5 ? a.raio : b.raio) * 0.6) - fino) * Math.abs(2 * t - 1) ** 2.6
    return [a.x + dx * t - dy * lado, a.y + dy * t + dx * lado, raio]
  }
  return Array.from({ length: PASSOS_DO_BRACO }, (_, i) => {
    const [ax, ay, ra] = em(i / PASSOS_DO_BRACO)
    const [bx, by, rb] = em((i + 1) / PASSOS_DO_BRACO)
    return naco(ax, ay, ra, bx, by, rb)
  })
}

/** A distância até a soma dos corpos. Dentro de um braço os pedaços só se encostam; de um corpo para o outro eles se puxam. */
function fundidos(corpos: readonly (readonly Naco[])[]): Campo {
  return (x, y) => {
    let d = LONGE
    for (const corpo of corpos) {
      let e = LONGE
      for (const n of corpo) e = Math.min(e, ateONaco(n, x, y))
      const h = Math.max(0, LIGA - Math.abs(d - e)) / LIGA
      d = Math.min(d, e) - (h * h * LIGA) / 4
    }
    return d
  }
}

interface Geometria {
  readonly corpo: Forma
  /** As bolotas que levam a dobra por dentro: a maior e, se estiver longe dela, a segunda. */
  readonly dobradas: readonly Redondo[]
  /** Os lóbulos que recebem o brilho, do mais claro para o menos. */
  readonly brilhos: readonly Redondo[]
  /** A quantos px da parede o ponto está, para dentro da gosma. Sem parede, infinito. */
  readonly daParede: (x: number, y: number) => number
}

function medir(c: ContextoDoCarimbo, { lobulos, bracos, gotas }: Desenho, onde: number, parede?: number): Geometria {
  const bolotas = noGiro(lobulos, c.giro, PX)
  const pingos = noGiro(gotas, c.giro, PX)
  const campo = fundidos([...bolotas.map((l) => [naco(l.x, l.y, l.raio)]), ...bracos.map(([de, ate, fino, torto]) => nacosDoBraco(bolotas[de], bolotas[ate], fino * PX, torto))])
  const caixa = caixaDe([...bolotas, ...pingos], 5)
  const grade = emGrade(caixa, 1, (x, y) => campo(x, y) + 0.7 * vai(x, y, 13, onde))
  const co = Math.cos(c.giro)
  const si = Math.sin(c.giro)
  // A parede fica no alto quando não há giro.
  const daParede = parede === undefined ? (): number => Infinity : (x: number, y: number): number => parede * PX + y * co - x * si
  const corpo: Forma = {
    b: caixa,
    d(x, y) {
      let d = grade.d(x, y)
      // A gota fica fora da grade: a de 1,5 px de raio sumia entre dois nós.
      for (const g of pingos) d = Math.min(d, norma(x - g.x, y - g.y) - g.raio)
      return d
    },
  }
  const grandes = bolotas.filter((l) => l.raio > 12).sort((a, b) => b.raio - a.raio)
  const dobradas = grandes.filter((l, i) => i < 2 && norma(l.x - grandes[0].x, l.y - grandes[0].y) * i >= 26 * i)
  return { corpo, dobradas, brilhos: comBrilho([...bolotas, ...pingos.filter((g) => g.raio > 2.6)], corpo, daParede), daParede }
}

function caixaDe(discos: readonly Redondo[], folga: number): Caixa {
  return [
    Math.min(...discos.map((l) => l.x - l.raio)) - folga,
    Math.min(...discos.map((l) => l.y - l.raio)) - folga,
    Math.max(...discos.map((l) => l.x + l.raio)) + folga,
    Math.max(...discos.map((l) => l.y + l.raio)) + folga,
  ]
}

/** Só brilha o lóbulo que tem o lado da luz na beira da gosma, longe da parede; o maior deles brilha mais. */
function comBrilho(lobulos: readonly Redondo[], corpo: Forma, daParede: Geometria['daParede']): Redondo[] {
  return lobulos
    .filter((l) => {
      const [x, y] = [l.x + LUZ_X * l.raio, l.y + LUZ_Y * l.raio]
      return Math.abs(corpo.d(x, y)) < 3 && daParede(x, y) > 5
    })
    .sort((a, b) => b.raio - a.raio)
}

// ---------- a tinta ----------

/** O quanto o brilho cobre o ponto: um risco curto na curva do lóbulo maior, um menor nos outros e um pingo na gota. */
function brilhoEm(brilhos: readonly Redondo[], x: number, y: number, escala: number): number {
  let maior = 0
  brilhos.forEach((l, i) => {
    const longe = norma(x - l.x, y - l.y)
    if (longe > l.raio) return
    if (l.raio < 6) {
      maior = Math.max(maior, 0.8 * firme(norma(x - l.x - LUZ_X * l.raio * 0.4, y - l.y - LUZ_Y * l.raio * 0.4) - Math.max(0.6, l.raio * 0.2), escala))
      return
    }
    let a = Math.atan2(y - l.y, x - l.x) - RUMO_DA_LUZ
    a -= Math.round(a / VOLTA) * VOLTA
    const t = l.raio - longe - FUNDO_DO_BRILHO
    const andado = a * l.raio
    const longo = Math.min(7.5, l.raio * 0.42) * (i === 0 ? 1 : 0.62)
    const u = andado / longo
    if (Math.abs(u) < 1) maior = Math.max(maior, (i === 0 ? 0.92 : 0.7) * firme(Math.abs(t) - (i === 0 ? 1.25 : 0.95) * (1 - u * u) ** 0.6 * (1 - 0.3 * u), escala))
    if (i === 0) maior = Math.max(maior, 0.8 * firme(norma(andado - longo - 3, t) - 0.95, escala))
  })
  return maior
}

function texturaDaGosma({ corpo, dobradas, brilhos, daParede }: Geometria, tinta: Tinta): Textura {
  const funda = misturar(tinta.corpo, tinta.sombra, 0.46)
  const vinco = misturar(tinta.corpo, tinta.sombra, 0.7)
  const fio = misturar(tinta.sombra, tinta.corpo, 0.12)
  return (_u, _v, x, y, _p, s, escala) => {
    s[5] = 0
    const naParede = daParede(x, y)
    const cabe = firme(-naParede, escala)
    if (cabe <= 0) return
    const d = corpo.d(x, y)
    const dentro = firme(d, escala) * cabe
    if (dentro < 1) cobrir(s, tinta.noChao, 0.4 * passoSuave(1.1, -1, corpo.d(x + LUZ_X * CAI, y + LUZ_Y * CAI)) * (1 - dentro) * cabe)
    if (dentro <= 0) return
    const t = -d
    const [fx, fy] = paraFora(corpo, x, y)
    // 1 = a beira olha para a luz; -1 = olha para o outro lado.
    const olha = fx * LUZ_X + fy * LUZ_Y
    cobrir(s, tinta.corpo, dentro)
    // A meia-lua funda: o corpo que desce do lado de lá da luz.
    const daBeiraDeLa = corpo.d(x - LUZ_X * 6, y - LUZ_Y * 6)
    cobrir(s, funda, dentro * 0.9 * passoSuave(-2.6, -1.2, daBeiraDeLa))
    for (const l of dobradas) {
      const [cx, cy] = [l.x + LUZ_X * l.raio * 0.16, l.y + LUZ_Y * l.raio * 0.16]
      const fora = norma(x - cx, y - cy) - l.raio * 0.66
      if (Math.abs(fora) > 5) continue
      let a = Math.atan2(y - cy, x - cx) - RUMO_DA_LUZ - Math.PI
      a -= Math.round(a / VOLTA) * VOLTA
      const u = (a + 0.22) / ABRE_A_DOBRA
      if (Math.abs(u) >= 1) continue
      const meia = 1.15 * (1 - u * u)
      cobrir(s, vinco, dentro * 0.75 * firme(Math.abs(fora) - meia, escala))
      cobrir(s, tinta.beira, dentro * 0.42 * firme(Math.abs(fora + 2) - 0.6 * meia, escala))
    }
    // A beira clara: larga do lado da luz, um fio do outro.
    const larga = 1.5 + 1.9 * passoSuave(-0.2, 0.8, olha)
    cobrir(s, tinta.beira, dentro * (0.7 + 0.3 * passoSuave(-0.4, 0.4, olha)) * firme(Math.abs(t - 1 - larga / 2) - larga / 2, escala))
    // O fio da beira, da cor funda da própria gosma.
    cobrir(s, fio, dentro * (0.42 + 0.4 * passoSuave(0.5, -0.6, olha)) * firme(t - 0.75 - 0.45 * passoSuave(0.3, -0.7, olha), escala))
    cobrir(s, funda, dentro * 0.7 * passoSuave(4, 0.5, naParede))
    cobrir(s, tinta.brilho, dentro * brilhoEm(brilhos, x, y, escala))
  }
}

interface Extra {
  readonly parede?: number
  readonly traco?: DefinicaoDeCarimbo['traco']
}

export type Gosma = CarimboPintado & Pick<DefinicaoDeCarimbo, 'traco'>

function gosma(id: string, nome: string, casas: number, salgar: number, tinta: Tinta, desenhos: readonly Desenho[], { parede, traco }: Extra = {}): Gosma {
  const montar = (c: ContextoDoCarimbo, cena: Cena): void => {
    const g = medir(c, desenhos[c.semente % desenhos.length], salto(c.semente, salgar), parede)
    cena.partes.push(c.peca(folha(g.corpo.b), { classe: 'liso', rgb: tinta.corpo }, { bisel: 0, contorno: 0, semente: 1, textura: texturaDaGosma(g, tinta) }))
  }
  return { ...carimboPintado({ id, nome, casas, altura: 0, sombra: 'nenhuma', montar }), ...(traco === undefined ? {} : { traco }) }
}

// ---------- os desenhos ----------

/** Lóbulos ligados por braços: três em roda, quatro em S, um cheio com quatro pontas, dois com uma ponte, um C, uma cauda, um Y e um par torto. */
const DERRAMADAS: readonly Desenho[] = [
  { lobulos: [[-0.42, 0.06, 0.34], [0.32, -0.2, 0.26], [0.56, 0.28, 0.16], [-0.46, -0.46, 0.13]], bracos: [[0, 1, 0.075, 0.08], [1, 2, 0.05, -0.14], [0, 3, 0.06, 0.1]], gotas: [[0.06, 0.4, 0.07], [0.2, 0.54, 0.045], [0.8, -0.24, 0.05], [0.94, -0.34, 0.03], [-0.86, 0.4, 0.045], [0.84, 0.46, 0.028]] },
  { lobulos: [[-0.74, -0.2, 0.2], [-0.3, 0.12, 0.28], [0.22, 0, 0.16], [0.64, -0.2, 0.25]], bracos: [[0, 1, 0.065, 0.12], [1, 2, 0.06, -0.12], [2, 3, 0.055, 0.14]], gotas: [[-0.74, 0.26, 0.06], [-0.9, 0.38, 0.032], [0.24, 0.36, 0.065], [0.4, 0.48, 0.04], [0.96, 0.14, 0.045], [0.08, -0.36, 0.05], [-0.02, -0.5, 0.03]] },
  { lobulos: [[-0.06, 0.02, 0.36], [-0.7, -0.14, 0.17], [0.5, -0.38, 0.15], [0.62, 0.26, 0.2], [-0.36, 0.52, 0.12]], bracos: [[0, 1, 0.055, 0.12], [0, 2, 0.045, -0.16], [0, 3, 0.07, 0.1], [0, 4, 0.055, 0.1]], gotas: [[-0.94, -0.3, 0.045], [-1.02, -0.38, 0.026], [0.78, -0.48, 0.05], [0.92, 0.42, 0.055], [1, 0.52, 0.03], [0.02, 0.62, 0.05]] },
  { lobulos: [[-0.5, 0.12, 0.32], [0.48, -0.06, 0.37], [-0.04, -0.44, 0.13]], bracos: [[0, 1, 0.05, -0.12], [1, 2, 0.045, 0.2]], gotas: [[-0.1, 0.44, 0.07], [0.04, 0.58, 0.04], [-0.28, -0.56, 0.045], [-0.42, -0.6, 0.026], [0.88, 0.4, 0.05], [-0.92, -0.18, 0.05]] },
  { lobulos: [[0.1, -0.42, 0.24], [-0.42, -0.2, 0.26], [-0.46, 0.32, 0.2], [0.12, 0.48, 0.17], [0.6, -0.36, 0.13]], bracos: [[0, 1, 0.09, -0.1], [1, 2, 0.065, -0.14], [2, 3, 0.05, -0.12], [0, 4, 0.05, 0.14]], gotas: [[0.16, 0.02, 0.07], [0.36, 0.1, 0.045], [0.5, 0.46, 0.06], [0.66, 0.56, 0.034], [0.88, -0.3, 0.045], [-0.84, 0.04, 0.05]] },
  { lobulos: [[0.48, 0, 0.38], [-0.16, 0.18, 0.2], [-0.58, 0.04, 0.13], [-0.88, 0.12, 0.075]], bracos: [[0, 1, 0.08, 0.12], [1, 2, 0.05, -0.16], [2, 3, 0.036, 0.12]], gotas: [[-1.02, 0.22, 0.032], [-0.38, -0.26, 0.06], [-0.54, -0.36, 0.035], [0.14, -0.46, 0.055], [0.88, 0.44, 0.05], [0.14, 0.52, 0.045]] },
  { lobulos: [[0.02, -0.02, 0.2], [-0.62, -0.3, 0.26], [0.6, -0.34, 0.21], [0.1, 0.52, 0.2], [-0.34, 0.32, 0.1]], bracos: [[0, 1, 0.065, 0.12], [0, 2, 0.05, -0.14], [0, 3, 0.06, 0.12], [0, 4, 0.045, 0.1]], gotas: [[-0.92, 0.06, 0.055], [-1.02, 0.18, 0.03], [0.9, -0.08, 0.05], [0.46, 0.4, 0.06], [0.62, 0.52, 0.035], [-0.06, -0.48, 0.05]] },
  { lobulos: [[-0.3, -0.16, 0.31], [0.26, 0.24, 0.3], [0.64, -0.24, 0.17], [-0.74, 0.22, 0.15]], bracos: [[0, 1, 0.13, 0.06], [1, 2, 0.05, 0.18], [0, 3, 0.055, -0.14]], gotas: [[-0.24, 0.42, 0.07], [-0.42, 0.56, 0.045], [0.24, -0.42, 0.055], [0.38, -0.54, 0.03], [0.8, 0.34, 0.05], [-0.94, -0.06, 0.045]] },
]

/** O respingo: a massa caiu à esquerda e os dedos voaram para a direita, cada um com a bolota dele na ponta. */
const RESPINGADAS: readonly Desenho[] = [
  { lobulos: [[-0.52, 0, 0.3], [-0.36, 0.2, 0.2], [-0.42, -0.22, 0.18], [0.32, -0.46, 0.08], [0.6, -0.08, 0.105], [0.24, 0.36, 0.07], [0.06, -0.16, 0.06]], bracos: [[2, 3, 0.032, 0.06], [0, 4, 0.042, -0.05], [1, 5, 0.034, 0.08], [0, 6, 0.045, 0]], gotas: [[0.54, -0.6, 0.05], [0.86, -0.12, 0.055], [1, -0.14, 0.03], [0.46, 0.5, 0.05], [0.6, 0.58, 0.03], [0.4, 0.14, 0.045], [0.3, -0.24, 0.036]] },
  { lobulos: [[-0.56, 0.06, 0.28], [-0.38, -0.14, 0.24], [0.3, -0.28, 0.09], [0.5, 0.12, 0.08], [0.06, 0.42, 0.09]], bracos: [[1, 2, 0.045, 0.05], [0, 3, 0.036, 0.06], [0, 4, 0.036, 0.1]], gotas: [[0.6, -0.4, 0.06], [0.8, -0.48, 0.035], [0.76, 0.16, 0.055], [0.94, 0.18, 0.032], [0.24, 0.6, 0.045], [0.16, 0, 0.045], [-0.18, -0.52, 0.05]] },
  { lobulos: [[-0.48, -0.08, 0.32], [-0.6, 0.2, 0.2], [0.18, -0.4, 0.075], [0.54, -0.22, 0.095], [0.38, 0.2, 0.07], [-0.02, 0.48, 0.08]], bracos: [[0, 2, 0.034, 0.05], [0, 3, 0.045, 0.04], [0, 4, 0.034, 0.04], [1, 5, 0.034, 0.12]], gotas: [[0.36, -0.56, 0.05], [0.8, -0.28, 0.055], [0.96, -0.32, 0.03], [0.62, 0.32, 0.05], [0.78, 0.4, 0.03], [0.14, 0.62, 0.05], [0.12, 0.06, 0.045]] },
  { lobulos: [[-0.54, 0.02, 0.33], [0.1, -0.04, 0.12], [0.62, 0, 0.09], [0.12, 0.38, 0.08], [0.02, -0.46, 0.09]], bracos: [[0, 1, 0.08, 0.04], [1, 2, 0.036, -0.08], [0, 3, 0.034, 0.1], [0, 4, 0.036, -0.1]], gotas: [[0.88, 0.06, 0.055], [1.02, 0.08, 0.03], [0.34, 0.52, 0.05], [0.22, -0.6, 0.045], [0.4, -0.28, 0.05], [0.56, -0.36, 0.032]] },
  { lobulos: [[-0.5, 0.14, 0.27], [-0.5, -0.14, 0.26], [0.26, -0.36, 0.1], [0.4, 0.02, 0.07], [0.28, 0.32, 0.1]], bracos: [[1, 2, 0.042, 0.07], [0, 3, 0.034, -0.04], [0, 4, 0.045, 0.05]], gotas: [[0.52, -0.5, 0.055], [0.68, -0.6, 0.032], [0.66, 0.02, 0.05], [0.82, 0.02, 0.032], [0.56, 0.44, 0.055], [0.74, 0.52, 0.032], [-0.1, 0.52, 0.045]] },
  { lobulos: [[-0.44, -0.02, 0.34], [-0.68, -0.18, 0.18], [0.36, -0.14, 0.085], [0.2, 0.26, 0.1], [0.06, -0.48, 0.07], [-0.3, 0.54, 0.075]], bracos: [[0, 2, 0.04, 0.05], [0, 3, 0.05, 0.05], [0, 4, 0.032, -0.05], [0, 5, 0.034, -0.08]], gotas: [[0.62, -0.22, 0.055], [0.82, -0.26, 0.034], [0.48, 0.38, 0.055], [0.66, 0.46, 0.032], [0.24, -0.62, 0.045], [0.94, 0.04, 0.03]] },
  { lobulos: [[-0.56, -0.06, 0.29], [-0.34, 0.12, 0.25], [0.46, 0.18, 0.11], [0.16, -0.24, 0.07], [0.5, -0.34, 0.075]], bracos: [[1, 2, 0.05, 0.05], [0, 3, 0.036, 0.04], [3, 4, 0.03, 0.05]], gotas: [[0.76, 0.26, 0.06], [0.96, 0.3, 0.034], [0.74, -0.46, 0.05], [0.88, -0.52, 0.03], [0.08, 0.48, 0.055], [0.22, 0.6, 0.034], [0.32, -0.04, 0.04]] },
  { lobulos: [[-0.5, 0.06, 0.31], [-0.4, -0.2, 0.2], [0.18, -0.34, 0.09], [0.56, -0.02, 0.08], [0.14, 0.14, 0.09], [0, 0.5, 0.07]], bracos: [[1, 2, 0.04, 0.05], [0, 4, 0.05, 0.03], [4, 3, 0.032, -0.08], [0, 5, 0.034, 0.08]], gotas: [[0.42, -0.5, 0.055], [0.58, -0.58, 0.03], [0.82, -0.08, 0.05], [0.98, -0.1, 0.03], [0.4, 0.36, 0.05], [0.18, 0.64, 0.04]] },
]

/** Os três pousos do rastro, em casas: onde caem e o raio do miolo. */
const POUSOS = [[-0.45, 0.145], [0.13, 0.1], [0.56, 0.06]] as const

/** O rastro: três pousos em fila, cada um menor que o de antes, de beira em bojos e com a cauda virada para o seguinte. */
function emFila(k: number): Desenho {
  const lobulos: Disco[] = []
  const bracos: Braco[] = []
  const gotas: Disco[] = []
  POUSOS.forEach(([x0, raio], i) => {
    const sorte = (j: number): number => hash(k * 10 + i, j, 733)
    const [x, y] = [x0 + 0.05 * (sorte(1) - 0.5), 0.12 * (sorte(2) - 0.5)]
    const miolo = lobulos.length
    lobulos.push([x, y, raio])
    const bojos = 5 - i
    for (let b = 0; b < bojos; b += 1) {
      const a = VOLTA * (sorte(3) + (b + 0.7 * sorte(10 + b)) / bojos)
      lobulos.push([x + Math.cos(a) * raio * 0.92, y + Math.sin(a) * raio * 0.84, raio * (0.26 + 0.4 * sorte(20 + b))])
    }
    if (i < 2) {
      lobulos.push([x + raio * (1.5 + 0.35 * sorte(4)), y + raio * (sorte(5) - 0.5), 0.014])
      bracos.push([miolo, lobulos.length - 1, raio * 0.3, 0.3 * (sorte(6) - 0.5)])
      for (let g = 0; g < 2; g += 1) gotas.push([x + raio * (0.9 + 1.5 * sorte(30 + g)), y + (g === 0 ? 1 : -1) * raio * (1.45 + 0.5 * sorte(40 + g)), raio * (0.16 + 0.1 * sorte(50 + g))])
    }
  })
  return { lobulos, bracos, gotas }
}

/** A que distância do meio do carimbo fica a parede, em casas: no alto, quando não há giro. */
export const PAREDE_DA_GOSMA_EM_CASAS = 0.5
/** A língua: nasce larga na parede, desce por um braço grosso e junta numa bolota; duas mais curtas ficam no caminho. */
const LINGUAS: readonly Desenho[] = [
  { lobulos: [[-0.42, -0.46, 0.2], [-0.04, -0.42, 0.25], [0.34, -0.46, 0.2], [0.04, 0.46, 0.2], [-0.4, 0.04, 0.1], [0.38, -0.1, 0.075]], bracos: [[1, 3, 0.115, 0.05], [0, 4, 0.06, 0.05], [2, 5, 0.05, -0.05]], gotas: [[0.1, 0.8, 0.055], [0.06, 0.94, 0.032]] },
  { lobulos: [[-0.36, -0.44, 0.22], [0.04, -0.46, 0.2], [0.42, -0.42, 0.22], [-0.3, 0.26, 0.17], [0.42, 0.1, 0.13], [0.06, -0.14, 0.07]], bracos: [[0, 3, 0.1, -0.05], [2, 4, 0.07, 0.05], [1, 5, 0.05, 0]], gotas: [[-0.24, 0.6, 0.055], [-0.2, 0.74, 0.03], [0.46, 0.36, 0.045]] },
  { lobulos: [[-0.3, -0.46, 0.2], [0.1, -0.42, 0.27], [0.46, -0.48, 0.16], [0.14, 0.2, 0.15], [0.02, 0.6, 0.16], [-0.34, -0.06, 0.085]], bracos: [[1, 3, 0.12, 0.03], [3, 4, 0.075, -0.08], [0, 5, 0.055, 0.05]], gotas: [[-0.02, 0.88, 0.045], [0.34, 0.5, 0.045]] },
  { lobulos: [[-0.48, -0.46, 0.18], [-0.14, -0.42, 0.24], [0.28, -0.44, 0.23], [-0.18, 0.12, 0.12], [0.3, 0.42, 0.21], [0.56, -0.48, 0.13]], bracos: [[1, 3, 0.07, 0.04], [2, 4, 0.115, -0.05]], gotas: [[-0.16, 0.36, 0.05], [0.24, 0.78, 0.055], [0.28, 0.92, 0.03]] },
  { lobulos: [[-0.46, -0.44, 0.21], [-0.06, -0.48, 0.19], [0.32, -0.42, 0.25], [-0.44, 0.36, 0.17], [0.28, 0.14, 0.12], [-0.04, -0.12, 0.075]], bracos: [[0, 3, 0.09, 0.05], [2, 4, 0.08, 0.04], [1, 5, 0.052, 0]], gotas: [[-0.36, 0.7, 0.05], [0.26, 0.42, 0.05], [0.3, 0.56, 0.03]] },
  { lobulos: [[-0.28, -0.42, 0.26], [0.16, -0.46, 0.2], [0.5, -0.46, 0.17], [-0.22, 0.5, 0.19], [0.2, -0.02, 0.095], [0.5, -0.16, 0.06]], bracos: [[0, 3, 0.11, -0.06], [1, 4, 0.06, 0.05], [2, 5, 0.045, 0]], gotas: [[-0.14, 0.82, 0.05], [-0.18, 0.96, 0.03], [0.24, 0.24, 0.045]] },
  { lobulos: [[-0.4, -0.48, 0.18], [0, -0.44, 0.24], [0.4, -0.44, 0.22], [-0.06, 0.1, 0.14], [0.44, 0.44, 0.17], [-0.4, -0.14, 0.07]], bracos: [[1, 3, 0.09, -0.04], [2, 4, 0.085, 0.05], [0, 5, 0.05, 0]], gotas: [[-0.02, 0.4, 0.055], [0.38, 0.74, 0.05], [0.42, 0.88, 0.028]] },
  { lobulos: [[-0.5, -0.46, 0.17], [-0.18, -0.44, 0.23], [0.22, -0.42, 0.26], [0.12, 0.3, 0.15], [0.24, 0.62, 0.14], [-0.24, 0.02, 0.09]], bracos: [[2, 3, 0.11, -0.05], [3, 4, 0.07, 0.1], [1, 5, 0.06, 0.04]], gotas: [[0.28, 0.88, 0.045], [-0.2, 0.26, 0.045]] },
]

/** A miúda: um miolo e pontas de comprimentos diferentes em volta, para semear perto das grandes. */
function dePontas(k: number): Desenho {
  const sorte = (i: number, j: number): number => hash(k * 10 + i, j, 734)
  const quantas = 6 + (k % 3)
  const gira = VOLTA * sorte(9, 1)
  const lobulos: Disco[] = [[0.03 * (sorte(9, 2) - 0.5), 0.03 * (sorte(9, 3) - 0.5), 0.15], [0.07 * Math.cos(gira), 0.07 * Math.sin(gira), 0.12]]
  const bracos: Braco[] = []
  for (let i = 0; i < quantas; i += 1) {
    const a = gira + (VOLTA * (i + 0.5 * (sorte(i, 4) - 0.5))) / quantas
    const longe = 0.21 + 0.15 * sorte(i, 5)
    lobulos.push([Math.cos(a) * longe, Math.sin(a) * longe, sorte(i, 6) < 0.35 ? 0.026 : 0.012])
    bracos.push([0, lobulos.length - 1, 0.032, 0.2 * (sorte(i, 7) - 0.5)])
  }
  const [a, b] = [gira + VOLTA * (0.5 / quantas), gira + VOLTA * (3.5 / quantas)]
  return { lobulos, bracos, gotas: [[Math.cos(a) * 0.34, Math.sin(a) * 0.34, 0.036], [Math.cos(b) * 0.36, Math.sin(b) * 0.36, 0.024]] }
}

/** A azul, a do laboratório: as mesmas bolotas ligadas, noutros oito desenhos. */
const AZULADAS: readonly Desenho[] = [
  { lobulos: [[0.36, 0.1, 0.35], [-0.34, 0.2, 0.24], [-0.6, -0.26, 0.17], [0.3, -0.48, 0.12]], bracos: [[0, 1, 0.07, 0.1], [1, 2, 0.05, 0.14], [0, 3, 0.05, -0.1]], gotas: [[-0.1, -0.28, 0.065], [-0.24, -0.44, 0.04], [0.84, -0.26, 0.05], [-0.86, 0.12, 0.05], [-0.06, 0.56, 0.05], [0.08, 0.64, 0.028]] },
  { lobulos: [[-0.1, -0.24, 0.29], [0.44, 0, 0.23], [0.2, 0.44, 0.19], [-0.62, 0.02, 0.18], [0.88, -0.2, 0.09]], bracos: [[0, 1, 0.08, -0.1], [1, 2, 0.06, -0.12], [0, 3, 0.06, 0.1], [1, 4, 0.04, 0.1]], gotas: [[-0.24, 0.34, 0.07], [-0.42, 0.48, 0.04], [0.6, 0.46, 0.05], [-0.7, -0.38, 0.05], [-0.84, -0.46, 0.028], [0.44, -0.48, 0.05]] },
  { lobulos: [[-0.58, 0.04, 0.3], [0.02, 0, 0.18], [0.56, 0.12, 0.29], [0.1, -0.44, 0.11]], bracos: [[0, 1, 0.075, 0.12], [1, 2, 0.065, -0.12], [1, 3, 0.045, 0.1]], gotas: [[-0.1, 0.46, 0.06], [0.06, 0.58, 0.036], [-0.5, -0.46, 0.055], [0.5, -0.38, 0.05], [0.66, -0.48, 0.03], [0.98, 0.32, 0.03]] },
  { lobulos: [[0.04, 0.12, 0.35], [0.6, -0.26, 0.21], [-0.56, -0.24, 0.2], [-0.62, 0.34, 0.12]], bracos: [[0, 1, 0.065, 0.14], [0, 2, 0.06, -0.14], [0, 3, 0.05, 0.1]], gotas: [[0.04, -0.4, 0.07], [0.16, -0.54, 0.04], [0.66, 0.3, 0.06], [0.82, 0.38, 0.034], [-0.9, -0.1, 0.045], [-0.3, 0.62, 0.045]] },
  { lobulos: [[-0.4, 0.26, 0.27], [-0.18, -0.3, 0.24], [0.42, -0.26, 0.2], [0.64, 0.22, 0.2], [-0.82, 0, 0.1]], bracos: [[0, 1, 0.07, 0.12], [1, 2, 0.065, 0.12], [2, 3, 0.055, 0.14], [0, 4, 0.045, 0.1]], gotas: [[0.18, 0.12, 0.07], [0.12, 0.36, 0.045], [0.32, 0.5, 0.05], [0.92, -0.18, 0.045], [-0.6, -0.42, 0.055], [-0.74, -0.52, 0.03]] },
  { lobulos: [[-0.48, -0.08, 0.37], [0.18, 0.12, 0.19], [0.56, -0.12, 0.15], [0.86, 0.02, 0.08]], bracos: [[0, 1, 0.08, -0.1], [1, 2, 0.05, 0.16], [2, 3, 0.036, -0.12]], gotas: [[1.02, 0.1, 0.032], [0.24, -0.32, 0.06], [0.4, -0.44, 0.036], [-0.08, 0.5, 0.055], [-0.86, 0.38, 0.05], [0.5, 0.36, 0.045]] },
  { lobulos: [[0.06, 0.3, 0.26], [-0.44, -0.06, 0.24], [0.52, -0.06, 0.24], [0.02, -0.46, 0.13], [-0.84, -0.32, 0.1]], bracos: [[0, 1, 0.075, 0.1], [0, 2, 0.07, -0.1], [1, 3, 0.05, 0.14], [1, 4, 0.045, 0.08]], gotas: [[-0.5, 0.42, 0.06], [-0.66, 0.52, 0.036], [0.56, 0.46, 0.055], [0.42, -0.5, 0.05], [0.94, 0.16, 0.05], [0.06, -0.04, 0.04]] },
  { lobulos: [[0.3, -0.18, 0.32], [-0.26, 0.24, 0.29], [-0.64, -0.22, 0.17], [0.74, 0.2, 0.15]], bracos: [[0, 1, 0.12, -0.06], [1, 2, 0.055, -0.16], [0, 3, 0.055, 0.12]], gotas: [[0.26, 0.42, 0.07], [0.44, 0.56, 0.042], [-0.24, -0.42, 0.055], [-0.38, -0.54, 0.03], [-0.8, 0.3, 0.05], [0.9, -0.18, 0.045]] },
]

const OITO = [0, 1, 2, 3, 4, 5, 6, 7]

/** No traço, a fila de gotas segue o caminho da mão: é o rastro do bicho. */
const RASTRO: DefinicaoDeCarimbo['traco'] = { espaco: 1.05, rumo: true }

export const carimbo = gosma('gosma-verde', 'Gosma derramada', 2.2, 71, VERDE, DERRAMADAS)
export const respingo = gosma('gosma-verde-respingo', 'Gosma respingada', 2.2, 72, VERDE, RESPINGADAS)
export const gotas = gosma('gosma-verde-gotas', 'Três gotas de gosma', 1.5, 73, VERDE, OITO.map(emFila), { traco: RASTRO })
export const lingua = gosma('gosma-verde-lingua', 'Língua de gosma', 2.2, 74, VERDE, LINGUAS, { parede: PAREDE_DA_GOSMA_EM_CASAS })
export const miuda = gosma('gosma-verde-miuda', 'Gosma miúda', 0.9, 75, VERDE, OITO.map(dePontas))
export const azul = gosma('gosma-azul', 'Gosma azul', 2.2, 76, AZUL, AZULADAS)

export const paleta: readonly Rgb[] = [VERDE, AZUL].flatMap((t) => [t.corpo, t.beira, t.sombra, t.brilho, t.noChao])
