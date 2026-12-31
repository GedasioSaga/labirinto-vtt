/**
 * OS BRAÇOS da árvore nua (não é carimbo): como o galho anda, se divide e acaba em garra, e a casca dele em faixas largas.
 * Quem usa: `arvoreNuaDeCima.ts` e `galhosNus.ts`.
 *
 * O caminho é uma onda: mole, o galho anda em cobra; dura, dobra em cotovelo. A filha nasce onde a mãe vira e segue o rumo
 * de antes da virada, como na madeira. Cada braço é uma forma só, da mãe aos dedos: uma peça por galho lia como gravetos
 * empilhados.
 */
import { passoSuave, type Rgb } from '../../texturas/ruido'
import type { Forma, Ponto } from '../../texturas/meioTermo/moveis/formas'
import { ruido, type Textura } from '../../texturas/meioTermo/moveis/motor'
import { LUZ_X, LUZ_Y, VOLTA } from './_folha'

// ---------- o caminho ----------

export interface Galho {
  readonly pontos: readonly Ponto[]
  readonly raios: readonly number[]
  readonly rumos: readonly number[]
  /** Quantos px de madeira já passaram, do pé da árvore até aqui: o veio da mãe segue pela filha. */
  readonly de: number
}

/** O jeito de andar: quanto o rumo balança (radianos), de 0 (cobra) a 1 (cotovelo), quantas voltas e onde a primeira começa. */
export interface Onda {
  readonly balanco: number
  readonly quina: number
  readonly voltas: number
  readonly fase: number
}

export interface Braco {
  /** Para onde a ponta vai, em graus: 0 = direita, 90 = para baixo. */
  readonly rumo: number
  /** Do pé à ponta em linha reta (px), e o raio no pé. */
  readonly alcance: number
  readonly grosso: number
  readonly onda: Onda
  /** Quanto o braço se enrola do pé à ponta (radianos; o sinal é o lado). Enrolado, ele anda o `alcance` e não chega lá. */
  readonly rolo?: number
  /** Quanto das filhas aparece: 1 = inteiras. */
  readonly filhas?: number
  /** Sem os raminhos secos do meio: no galho gordo eles liam como espinhos. */
  readonly liso?: boolean
}

export type Sorte = (i: number, k: number) => number
/** O galho cabe aqui? Quem monta a árvore responde pelo quadro e pelos vizinhos. */
export type Cabe = (g: Galho) => boolean

const GRAU = Math.PI / 180
/** Px entre dois pontos do caminho. */
const PASSO = 6
/** O raio (px) em que todo galho acaba. */
const PONTA = 1.1

/** A onda em `t` (0 = pé, 1 = ponta), de -1 a 1. */
function subida(o: Onda, t: number): number {
  const s = Math.sin(VOLTA * (o.voltas * t + o.fase))
  if (o.quina <= 0) return s
  const dura = 1 + 5 * o.quina
  return Math.tanh(dura * s) / Math.tanh(dura)
}

interface Virada {
  readonly t: number
  /** Para que lado a mãe vai depois dela; a filha sai para o outro. */
  readonly lado: number
}

/** Onde o galho vira, do pé à ponta: é onde ele se divide. */
function viradas(o: Onda, desde: number, ate: number): Virada[] {
  const lista: Virada[] = []
  for (let j = Math.ceil(2 * (o.fase + o.voltas * desde)); j <= 2 * (o.fase + o.voltas * ate); j += 1) lista.push({ t: (j / 2 - o.fase) / o.voltas, lado: j % 2 === 0 ? 1 : -1 })
  return lista
}

interface Corrida {
  readonly de: Ponto
  readonly jaCorreu: number
  readonly comprimento: number
  rumo(t: number): number
  raio(t: number): number
}

function correr(o: Corrida): Galho {
  const passos = Math.max(2, Math.round(o.comprimento / PASSO))
  const pontos: Ponto[] = [o.de]
  const raios = [o.raio(0)]
  const rumos = [o.rumo(0)]
  let [x, y] = o.de
  for (let i = 1; i <= passos; i += 1) {
    const t = i / passos
    const rumo = o.rumo(t)
    x += (Math.cos(rumo) * o.comprimento) / passos
    y += (Math.sin(rumo) * o.comprimento) / passos
    pontos.push([x, y])
    raios.push(o.raio(t))
    rumos.push(rumo)
  }
  return { pontos, raios, rumos, de: o.jaCorreu }
}

/** Gira e estica o galho por igual até a ponta cair em `ate`. */
function levar(g: Galho, ate: Ponto): Galho {
  const [ax, ay] = g.pontos[0]
  const [bx, by] = g.pontos[g.pontos.length - 1]
  const gira = Math.atan2(ate[1] - ay, ate[0] - ax) - Math.atan2(by - ay, bx - ax)
  const escala = Math.hypot(ate[0] - ax, ate[1] - ay) / Math.hypot(bx - ax, by - ay)
  const co = Math.cos(gira) * escala
  const si = Math.sin(gira) * escala
  return { ...g, rumos: g.rumos.map((r) => r + gira), pontos: g.pontos.map(([x, y]): Ponto => [ax + (x - ax) * co - (y - ay) * si, ay + (x - ax) * si + (y - ay) * co]) }
}

/** A grossura do pé à ponta: afina, perde um tanto em cada forquilha e incha no joelho dela. */
function grossura(raio: number, comprimento: number, onde: readonly Virada[], semente: number): (t: number) => number {
  return (t) => {
    let r = PONTA + (raio - PONTA) * Math.pow(1 - t, 1.12)
    for (const v of onde) {
      const longe = ((t - v.t) * comprimento) / (raio * 1.1)
      r *= (1 - 0.08 * passoSuave(v.t, v.t + 0.08, t)) * (1 + 0.14 * Math.exp(-longe * longe))
    }
    return r * (1 + 0.2 * ruido(t * comprimento * 0.07, semente))
  }
}

/** Encolhe o galho até caber; sem lugar, ele não nasce. */
function noLugar(comprimento: number, cabe: Cabe, fazer: (comprimento: number) => Galho): Galho | undefined {
  for (let c = comprimento; c > 7; c *= 0.8) {
    const g = fazer(c)
    if (cabe(g)) return g
  }
  return undefined
}

/** Um raminho que sai de lado no ponto `i` do galho e se curva para a frente. A ponta dele fica solta: encostada no galho, fechava um laço. */
function raminho(g: Galho, i: number, sai: number, comprimento: number, cabe: Cabe): Galho | undefined {
  const raio = Math.min(2.3, Math.max(1.25, g.raios[i] * 0.72))
  const solto = (r: Galho): boolean => {
    const [x, y] = r.pontos[r.pontos.length - 1]
    return g.pontos.every(([a, b], j) => Math.hypot(x - a, y - b) > g.raios[j] + 4)
  }
  return noLugar(
    comprimento,
    (r) => solto(r) && cabe(r),
    (c) =>
      correr({
        de: g.pontos[i],
        jaCorreu: g.de + i * PASSO,
        comprimento: c,
        rumo: (t) => g.rumos[i] + sai * (1.05 - 0.4 * t),
        raio: (t) => PONTA + (raio - PONTA) * (1 - t),
      }),
  )
}

/** A garra: perto da ponta saem de um a três dedos, um para cada lado, cada um mais curto. O galho mesmo é o dedo do meio. */
function garra(g: Galho, dedos: number, tamanho: number, sorte: Sorte, numero: number, cabe: Cabe): Galho[] {
  const fim = g.pontos.length - 1
  let lado = sorte(numero, 40) < 0.5 ? 1 : -1
  const lista: Galho[] = []
  for (let k = 0; k < dedos; k += 1) {
    const longe = tamanho * (0.95 - 0.3 * k) * (0.85 + 0.3 * sorte(numero, 41 + k))
    const i = Math.max(1, fim - Math.round(longe / PASSO))
    const dedo = raminho(g, i, lado * (0.62 + 0.35 * sorte(numero, 45 + k)), longe * 0.95, cabe)
    if (dedo !== undefined) lista.push(dedo)
    lado = -lado
  }
  return lista
}

/** Os raminhos secos que sobraram no meio do galho. */
function raminhos(g: Galho, quantos: number, sorte: Sorte, numero: number, cabe: Cabe): Galho[] {
  return Array.from({ length: quantos }, (_v, k) => {
    const i = Math.round((0.24 + 0.52 * ((k + sorte(numero, 60 + k)) / quantos)) * (g.pontos.length - 1))
    return raminho(g, i, (sorte(numero, 64 + k) < 0.5 ? 1 : -1) * (0.95 + 0.3 * sorte(numero, 66 + k)), g.raios[i] + 9 + 12 * sorte(numero, 68 + k), cabe)
  }).filter((g2): g2 is Galho => g2 !== undefined)
}

/** Daqui para cima (px) a filha ainda se divide uma vez. */
const FILHA_COMPRIDA = 44

/** A filha que nasce na virada `v`: sai no rumo que a mãe tinha antes dela, abre logo, `rola` para fora e, se for comprida, se divide uma vez. */
function filha(mae: Galho, v: Virada, comprimento: number, rola: number, sorte: Sorte, numero: number, cabe: Cabe): Galho[] {
  const i = Math.round(v.t * (mae.pontos.length - 1))
  const nasce = mae.rumos[Math.max(0, i - 2)] - v.lado * 0.2
  const abre = -v.lado * (0.24 + 0.34 * sorte(numero, 1))
  const onda: Onda = { balanco: 0.3 + 0.25 * sorte(numero, 2), quina: 0.7 * sorte(numero, 3), voltas: 0.95 + 0.4 * sorte(numero, 4), fase: v.lado > 0 ? 0.5 : 0 }
  const raio = mae.raios[i] * (0.64 + 0.14 * sorte(numero, 5))
  const divide = comprimento > FILHA_COMPRIDA ? viradas(onda, 0.36, 0.74).slice(0, 1) : []
  const galho = noLugar(comprimento, cabe, (c) =>
    correr({
      de: mae.pontos[i],
      jaCorreu: mae.de + i * PASSO,
      comprimento: c,
      rumo: (t) => nasce + abre * passoSuave(0, 0.24, t) - v.lado * rola * t * t + onda.balanco * passoSuave(0.1, 0.45, t) * subida(onda, t),
      raio: grossura(raio, c, divide, numero * 3.7),
    }),
  )
  if (galho === undefined) return []
  const lista = [galho, ...garra(galho, sorte(numero, 6) < 0.45 ? 2 : 1, 11 + comprimento * 0.1, sorte, numero, cabe)]
  for (const w of divide) {
    const j = Math.round(w.t * (galho.pontos.length - 1))
    const neta = noLugar(comprimento * (1 - w.t) * (0.75 + 0.35 * sorte(numero, 7)), cabe, (c) =>
      correr({
        de: galho.pontos[j],
        jaCorreu: galho.de + j * PASSO,
        comprimento: c,
        rumo: (t) => galho.rumos[Math.max(0, j - 1)] - w.lado * (0.45 + 0.25 * passoSuave(0, 0.3, t) - 0.45 * passoSuave(0.45, 1, t)),
        raio: (t) => PONTA + (galho.raios[j] * 0.74 - PONTA) * (1 - t),
      }),
    )
    if (neta !== undefined) lista.push(neta, ...garra(neta, 1, 11, sorte, numero + 400, cabe))
  }
  return lista
}

/** A mãe do braço: o caminho comprido, do pé à ponta. */
function maeDoBraco(de: Ponto, b: Braco, alcance: number, divide: readonly Virada[], numero: number): Galho {
  const { onda, rolo = 0 } = b
  const comprimento = alcance * 1.08
  const rumo = b.rumo * GRAU
  const solta = correr({
    de,
    jaCorreu: 0,
    comprimento,
    rumo: (t) => rumo + rolo * (Math.pow(t, 1.6) - 0.25) + onda.balanco * passoSuave(0, 0.22, t) * subida(onda, t) + 0.5 * ruido(t * comprimento * 0.035, numero * 7.3),
    raio: grossura(b.grosso, comprimento, divide, numero * 5.1),
  })
  return rolo === 0 ? levar(solta, [de[0] + Math.cos(rumo) * alcance, de[1] + Math.sin(rumo) * alcance]) : solta
}

/** O braço inteiro, a mãe primeiro: as filhas, os raminhos e a garra. `numero` separa os sorteios de um braço para outro. */
export function crescer(de: Ponto, b: Braco, sorte: Sorte, numero: number, cabe: Cabe): Galho[] {
  const divide = viradas(b.onda, 0.26, 0.8)
  let alcance = b.alcance
  let mae = maeDoBraco(de, b, alcance, divide, numero)
  for (let vez = 0; vez < 5 && !cabe(mae); vez += 1) {
    alcance *= 0.93
    mae = maeDoBraco(de, b, alcance, divide, numero)
  }
  const lista = [mae, ...garra(mae, 1 + Math.floor(sorte(numero, 0) * 2.99), 24, sorte, numero * 50, cabe)]
  divide.forEach((v, k) => {
    lista.push(...filha(mae, v, alcance * (b.filhas ?? 1) * 1.08 * (1 - v.t) * (0.66 + 0.4 * sorte(numero * 50 + k, 8)), Math.abs(b.rolo ?? 0) * 0.6, sorte, numero * 50 + 1 + k, cabe))
  })
  if (b.liso !== true) lista.push(...raminhos(mae, Math.round(alcance / 60), sorte, numero * 50, cabe))
  return lista
}

/** O galho girado em volta do meio do quadro. */
export function girado(g: Galho, giro: number): Galho {
  const co = Math.cos(giro)
  const si = Math.sin(giro)
  return { ...g, rumos: g.rumos.map((r) => r + giro), pontos: g.pontos.map(([x, y]): Ponto => [x * co - y * si, x * si + y * co]) }
}

/** Todo o galho a menos de `raio` px do meio do quadro. O pé não conta: ou é o nó, ou nasce dentro da mãe, ou some debaixo da copa. */
export function noQuadro(g: Galho, raio: number): boolean {
  return g.pontos.every(([x, y], i) => i === 0 || Math.hypot(x, y) + g.raios[i] <= raio)
}

/** O galho encosta num destes, a mais de `fora` px do ponto `no`? Perto do nó todos se tocam. */
export function encosta(g: Galho, outros: readonly Galho[], no: Ponto, fora: number, folga: number): boolean {
  return g.pontos.some(([x, y], i) => Math.hypot(x - no[0], y - no[1]) > fora && outros.some((o) => o.pontos.some(([a, b], j) => Math.hypot(x - a, y - b) < g.raios[i] + o.raios[j] + folga)))
}

// ---------- a forma ----------

/** Um pedaço reto de galho, que afina de `ra` até `ra + afina`. */
interface Trecho {
  readonly ax: number
  readonly ay: number
  readonly comprimento: number
  /** O rumo (vetor de tamanho 1), e quanto a beira esquerda olha para a luz (de -1 a 1) no começo e no fim: um valor só por trecho deixava a curva em facetas. */
  readonly ex: number
  readonly ey: number
  readonly naLuz: number
  readonly viraLuz: number
  readonly ra: number
  readonly afina: number
  readonly galho: number
  /** Quantos px de madeira já passaram quando o trecho começa. */
  readonly de: number
}

export interface Madeira {
  readonly forma: Forma
  readonly perto: (x: number, y: number) => readonly Trecho[]
}

/** Lado da célula do mapa de trechos (px): cada ponto só pergunta aos trechos da célula dele. */
const CELA = 7
/** Até onde (px) a distância é exata do lado de fora; daí em diante ela só responde "longe". */
const ALCANCE = 2.6
/** Sem galho por perto. É número, e não infinito: infinito menos infinito não dá conta. */
const LONGE = 1e4
/** Os nós da tabela em cada lado da célula: um a cada 0,7 px, que ainda desenha o dedo mais fino sem serrilha. */
const NOS = 11
/** Mais longe da beira do que isto (px), o nó do meio sai da média dos vizinhos em vez da conta. */
const LONGE_DA_BEIRA = 2.4
const NENHUM: readonly Trecho[] = []

/** Quanto a beira esquerda de um galho que anda no rumo `r` olha para a luz. */
const beiraNaLuz = (r: number): number => Math.cos(r) * LUZ_Y - Math.sin(r) * LUZ_X

function trechosDe(g: Galho, galho: number): Trecho[] {
  let de = g.de
  return g.pontos.slice(1).map(([bx, by], i): Trecho => {
    const [ax, ay] = g.pontos[i]
    const comprimento = Math.hypot(bx - ax, by - ay)
    const ex = (bx - ax) / comprimento
    const ey = (by - ay) / comprimento
    const naLuz = beiraNaLuz(g.rumos[i])
    const trecho: Trecho = { ax, ay, comprimento, ex, ey, naLuz, viraLuz: beiraNaLuz(g.rumos[i + 1]) - naLuz, ra: g.raios[i], afina: g.raios[i + 1] - g.raios[i], galho, de }
    de += comprimento
    return trecho
  })
}

/** Até quantos px um galho de `raio` se funde no vizinho: o fino não ganha pele de galho grosso. */
const peleDe = (emenda: number, raio: number): number => Math.min(emenda, 1.15 * raio)

/** A distância até a união dos galhos: dentro de um galho os trechos se encostam, e de um galho para outro se fundem. */
function distanciaAte(lista: readonly Trecho[], emenda: number, x: number, y: number): number {
  let total = LONGE
  let raioDoTotal = 0
  let doGalho = LONGE
  let raioDoGalho = 0
  for (let i = 0; i < lista.length; i += 1) {
    const t = lista[i]
    const px = x - t.ax
    const py = y - t.ay
    const u = Math.min(t.comprimento, Math.max(0, px * t.ex + py * t.ey))
    const raio = t.ra + (t.afina * u) / t.comprimento
    const longe = Math.hypot(px - t.ex * u, py - t.ey * u) - raio
    if (longe < doGalho) {
      doGalho = longe
      raioDoGalho = raio
    }
    if (i + 1 < lista.length && lista[i + 1].galho === t.galho) continue
    // A pele encolhe com o galho: inteira nos dedos, eles saíam colados como pé de pato.
    const k = peleDe(emenda, Math.min(raioDoGalho, raioDoTotal))
    const h = k > 0 ? Math.max(k - Math.abs(total - doGalho), 0) / k : 0
    if (doGalho < total) raioDoTotal = raioDoGalho
    total = Math.min(total, doGalho) - (h * h * k) / 4
    doGalho = LONGE
  }
  return Math.min(ALCANCE, total)
}

/**
 * Os galhos numa forma só; `emenda` é a pele da forquilha (px).
 *
 * A distância fica guardada numa tabela por célula, feita na primeira pergunta: a pintura pergunta até seis vezes por
 * ponto (cobertura, chanfro, sombra), e a conta é cara. Quase tudo na caixa é vazio, e a célula vazia não faz tabela.
 */
export function madeira(galhos: readonly Galho[], emenda: number): Madeira {
  const trechos = galhos.flatMap(trechosDe)
  let x0 = Infinity
  let y0 = Infinity
  let x1 = -Infinity
  let y1 = -Infinity
  for (const g of galhos) {
    g.pontos.forEach(([x, y], i) => {
      x0 = Math.min(x0, x - g.raios[i])
      y0 = Math.min(y0, y - g.raios[i])
      x1 = Math.max(x1, x + g.raios[i])
      y1 = Math.max(y1, y + g.raios[i])
    })
  }
  const gx = x0 - ALCANCE
  const gy = y0 - ALCANCE
  const nx = Math.ceil((x1 + ALCANCE - gx) / CELA)
  const ny = Math.ceil((y1 + ALCANCE - gy) / CELA)
  const celas: Trecho[][] = Array.from({ length: nx * ny }, () => [])
  for (const t of trechos) {
    const raio = Math.max(t.ra, t.ra + t.afina)
    // Na forquilha o galho puxa a beira do vizinho até onde a pele chega: fora da lista antes disso, a beira dava um degrau.
    const alem = raio + Math.max(ALCANCE, peleDe(emenda, raio))
    const bx = t.ax + t.ex * t.comprimento
    const by = t.ay + t.ey * t.comprimento
    const i1 = Math.min(nx - 1, Math.floor((Math.max(t.ax, bx) + alem - gx) / CELA))
    const j1 = Math.min(ny - 1, Math.floor((Math.max(t.ay, by) + alem - gy) / CELA))
    for (let j = Math.max(0, Math.floor((Math.min(t.ay, by) - alem - gy) / CELA)); j <= j1; j += 1) {
      for (let i = Math.max(0, Math.floor((Math.min(t.ax, bx) - alem - gx) / CELA)); i <= i1; i += 1) {
        // A caixa do trecho em diagonal pega célula demais: só entra a que ele alcança mesmo.
        const px = gx + (i + 0.5) * CELA - t.ax
        const py = gy + (j + 0.5) * CELA - t.ay
        const u = Math.min(t.comprimento, Math.max(0, px * t.ex + py * t.ey))
        if (Math.hypot(px - t.ex * u, py - t.ey * u) < alem + CELA * Math.SQRT1_2) celas[j * nx + i].push(t)
      }
    }
  }
  const perto = (x: number, y: number): readonly Trecho[] => {
    const i = Math.floor((x - gx) / CELA)
    const j = Math.floor((y - gy) / CELA)
    return i < 0 || j < 0 || i >= nx || j >= ny ? NENHUM : celas[j * nx + i]
  }
  const tabelas: (Float32Array | undefined)[] = []
  const tabelar = (lista: readonly Trecho[], i: number, j: number): Float32Array => {
    const tabela = new Float32Array(NOS * NOS)
    const conta = (a: number, b: number): number => distanciaAte(lista, emenda, gx + (i + a / (NOS - 1)) * CELA, gy + (j + b / (NOS - 1)) * CELA)
    for (let b = 0; b < NOS; b += 2) for (let a = 0; a < NOS; a += 2) tabela[b * NOS + a] = conta(a, b)
    // O nó entre dois já feitos: a conta só onde a beira pode passar.
    const entre = (a: number, b: number, um: number, outro: number): void => {
      const o = b * NOS + a
      const d0 = tabela[o - um]
      const d1 = tabela[o + outro]
      tabela[o] = d0 * d1 > 0 && Math.min(Math.abs(d0), Math.abs(d1)) > LONGE_DA_BEIRA ? (d0 + d1) / 2 : conta(a, b)
    }
    for (let b = 0; b < NOS; b += 2) for (let a = 1; a < NOS; a += 2) entre(a, b, 1, 1)
    for (let b = 1; b < NOS; b += 2) for (let a = 0; a < NOS; a += 1) entre(a, b, NOS, NOS)
    return tabela
  }
  return {
    perto,
    forma: {
      b: [x0, y0, x1, y1],
      d(x, y) {
        const i = Math.floor((x - gx) / CELA)
        const j = Math.floor((y - gy) / CELA)
        if (i < 0 || j < 0 || i >= nx || j >= ny) return ALCANCE
        const cela = j * nx + i
        if (celas[cela].length === 0) return ALCANCE
        const tabela = tabelas[cela] ?? (tabelas[cela] = tabelar(celas[cela], i, j))
        const u = ((x - gx) / CELA - i) * (NOS - 1)
        const v = ((y - gy) / CELA - j) * (NOS - 1)
        const a = Math.floor(u)
        const b = Math.floor(v)
        const o = b * NOS + a
        const fu = u - a
        const fv = v - b
        const d00 = tabela[o]
        const d10 = tabela[o + 1]
        const d01 = tabela[o + NOS]
        return d00 + (d10 - d00) * fu + (d01 - d00) * fv + (d00 - d10 - d01 + tabela[o + NOS + 1]) * fu * fv
      },
    },
  }
}

// ---------- a casca ----------

/** A neve pousada: ela, a sombra da beira de baixo e quanto da largura cobre, no mais pelado e no mais cheio. */
export interface NeveNoGalho {
  readonly neve: Rgb
  readonly sombra: Rgb
  readonly cobre: readonly [number, number]
}

export interface CoresDoGalho {
  /** Da sombra ao fio de luz: cinco tons. */
  readonly escada: readonly Rgb[]
  readonly neve?: NeveNoGalho
  /** A madeira que ainda queima por dentro: a beira da racha e o miolo dela. */
  readonly brasa?: { readonly beira: Rgb; readonly miolo: Rgb }
}

/** O nó do tronco: ali os braços se misturam devagar, e a madeira é um domo. */
export interface No {
  readonly x: number
  readonly y: number
  readonly raio: number
}

/** Os riscos no comprido: onde correm na largura (de -1 a 1) e a partir de que raio (px) cabem. */
const RISCOS: readonly (readonly [number, number])[] = [[0.06, 2.6], [-0.48, 4.6], [0.52, 5], [-0.2, 8.6], [0.29, 9.4], [-0.74, 10]]
/** Meia largura do risco, e quanto ele se afasta do fio de luz que corre ao lado (px). */
const MEIO_RISCO = 0.85
const DO_RISCO_AO_FIO = 1.4
/** No nó: de quanto em quanto (px) corre o veio que contorna a madeira, e até que fundo (px, ou fração do raio do nó gordo). Até o meio, ele fechava num losango. */
const VAO_DO_NO = 4
const FUNDO_DO_VEIO = 10
const FUNDO_NO_NO_GORDO = 0.66
/** Em quantos px a casca de um galho passa à do vizinho: na forquilha, no nó, e por px de raio no galho gordo, onde a emenda curta lia como faceta. */
const DIVISA = 1.1
const DIVISA_DO_NO = 3.6
const DIVISA_POR_RAIO = 0.26

/** A casca: um cilindro deitado em cinco tons, com um ou dois veios no comprido, e a fita de neve no lado de cima. */
export function texturaDoGalho({ forma, perto }: Madeira, { escada, neve, brasa }: CoresDoGalho, no?: No): Textura {
  const fundoDoVeio = no === undefined ? FUNDO_DO_VEIO : Math.max(FUNDO_DO_VEIO, no.raio * FUNDO_NO_NO_GORDO)
  // De cada galho perto do ponto, o trecho mais perto: a distância e quanto se andou nele. Reusado de ponto em ponto.
  const daVez: Trecho[] = []
  const longeDe: number[] = []
  const uDe: number[] = []
  return (_u, _v, x, y, p, s) => {
    const lista = perto(x, y)
    const doNo = no === undefined ? 0 : 1 - passoSuave(0.5, 1.8, Math.hypot(x - no.x, y - no.y) / no.raio)
    let quantos = 0
    let menor = LONGE
    let segundo = LONGE
    let raioDoMenor = 0
    let deste: Trecho | undefined
    let longe = LONGE
    let uDeste = 0
    for (let i = 0; i < lista.length; i += 1) {
      const t = lista[i]
      const px = x - t.ax
      const py = y - t.ay
      let u = px * t.ex + py * t.ey
      u = u < 0 ? 0 : u > t.comprimento ? t.comprimento : u
      const qx = px - t.ex * u
      const qy = py - t.ey * u
      const d = Math.sqrt(qx * qx + qy * qy) - t.ra - (t.afina * u) / t.comprimento
      if (d < longe) {
        longe = d
        deste = t
        uDeste = u
      }
      if (deste === undefined || (i + 1 < lista.length && lista[i + 1].galho === t.galho)) continue
      daVez[quantos] = deste
      longeDe[quantos] = longe
      uDe[quantos] = uDeste
      quantos += 1
      if (longe < menor) {
        segundo = menor
        menor = longe
        raioDoMenor = deste.ra
      } else if (longe < segundo) segundo = longe
      longe = LONGE
    }
    if (quantos === 0) return
    const divisa = DIVISA + (DIVISA_DO_NO - DIVISA) * doNo
    const mole = Math.max(divisa, DIVISA_POR_RAIO * raioDoMenor)
    let peso = 0
    let q = 0
    let fita = 0
    let maior = 0
    // Do galho que manda no ponto: o lado (-1 a 1), o comprimento, o raio e quanto a beira esquerda olha para a luz.
    let lado = 0
    let aoLongo = 0
    let raio = 0
    let naLuz = 0
    for (let i = 0; i < quantos; i += 1) {
      const t = daVez[i]
      const u = uDe[i]
      const w = Math.exp((menor - longeDe[i]) / mole)
      const r = t.ra + (t.afina * u) / t.comprimento
      const l = Math.min(0.98, Math.max(-0.98, ((y - t.ay) * t.ex - (x - t.ax) * t.ey) / r))
      const a = t.de + u + p.su + t.galho * 23
      const daLuz = t.naLuz + (t.viraLuz * u) / t.comprimento
      peso += w
      q += w * (1.08 * l * daLuz + 0.7 * Math.sqrt(1 - l * l) + 0.36 * ruido(a * 0.055, l * 2.3 + p.sv))
      if (neve !== undefined) {
        const cheia = neve.cobre[0] + (neve.cobre[1] - neve.cobre[0]) * (0.5 + ruido(a * 0.045, 5.9))
        fita += w * (cheia - Math.abs(l - daLuz * (1 - cheia))) * r
      }
      if (w > maior) {
        maior = w
        lado = l
        aoLongo = a
        raio = r
        naLuz = daLuz
      }
    }
    q /= peso
    if (no !== undefined && doNo > 0) q += doNo * 0.3 * (((x - no.x) * LUZ_X + (y - no.y) * LUZ_Y) / no.raio)
    let tom = passoSuave(0.02, 0.16, q) + passoSuave(0.36, 0.48, q) + passoSuave(0.72 - 0.1 * doNo, 0.86 + 0.12 * doNo, q)
    // Na divisa entre dois galhos o risco some.
    const sozinho = passoSuave(0.5 * divisa, 2.9 * divisa, segundo - menor)
    let fundo = 0
    let fio = 0
    for (let i = 0; i < RISCOS.length && sozinho > 0; i += 1) {
      const [onde, desde] = RISCOS[i]
      if (raio < desde) continue
      const dist = (lado - onde - 0.34 * ruido(aoLongo * 0.04 + i * 29, i * 3.1)) * raio
      if (Math.abs(dist) > MEIO_RISCO + DO_RISCO_AO_FIO) continue
      const forca = sozinho * passoSuave(-0.12, 0.08, ruido(aoLongo * 0.05 + i * 13, i * 7.3)) * Math.min(1, raio - desde)
      fundo = Math.max(fundo, forca * (1 - Math.abs(dist) / MEIO_RISCO))
      fio = Math.max(fio, forca * (1 - Math.abs(dist + Math.sign(naLuz) * DO_RISCO_AO_FIO) / MEIO_RISCO))
    }
    if (doNo > 0) {
      // No nó o veio acompanha a beira da madeira e contorna a forquilha.
      const deDentro = -forma.d(x, y)
      const volta = (deDentro + 3.4 * ruido(x * 0.09 + p.su, y * 0.09 + p.sv)) / VAO_DO_NO
      const dist = Math.abs(volta - Math.round(volta)) * VAO_DO_NO
      const forca = doNo * passoSuave(-0.16, 0.06, ruido(x * 0.08 + p.sv, y * 0.08 + p.su)) * (1 - passoSuave(fundoDoVeio - 2, fundoDoVeio, deDentro))
      fundo = Math.max(fundo * (1 - doNo), forca * (1 - dist / MEIO_RISCO))
      fio *= 1 - doNo
    }
    tom += 0.55 * fio * (4 - tom)
    tom -= 0.75 * fundo * tom
    const de = Math.min(3, Math.floor(tom))
    const f = tom - de
    let [r, g, b] = escada[de]
    r += (escada[de + 1][0] - r) * f
    g += (escada[de + 1][1] - g) * f
    b += (escada[de + 1][2] - b) * f
    if (neve !== undefined) {
      fita /= peso
      const pousa = passoSuave(-0.35, 0.35, fita)
      const naBeira = (1 - passoSuave(0.6, 2.2, fita)) * passoSuave(-0.2, 0.3, naLuz * (naLuz - lado))
      r += (neve.neve[0] + (neve.sombra[0] - neve.neve[0]) * naBeira - r) * pousa
      g += (neve.neve[1] + (neve.sombra[1] - neve.neve[1]) * naBeira - g) * pousa
      b += (neve.neve[2] + (neve.sombra[2] - neve.neve[2]) * naBeira - b) * pousa
    }
    if (brasa !== undefined) {
      // A brasa mora nas rachas e aos trechos: acesa por igual, a árvore lia como galho de néon.
      const aceso = passoSuave(-0.16, 0.2, ruido(aoLongo * 0.022 + 7, 2.2))
      const racha = Math.abs(ruido(aoLongo * 0.075 + 3.1, lado * 1.5 + p.sv)) * (1.1 - 0.3 * Math.min(1, raio / 9))
      const beira = aceso * Math.max(0.9 * fundo, 1 - passoSuave(0.05, 0.17, racha))
      const miolo = aceso * (1 - passoSuave(0.015, 0.075, racha))
      r += (brasa.beira[0] - r) * beira
      g += (brasa.beira[1] - g) * beira
      b += (brasa.beira[2] - b) * beira
      r += (brasa.miolo[0] - r) * miolo
      g += (brasa.miolo[1] - g) * miolo
      b += (brasa.miolo[2] - b) * miolo
    }
    s[0] = r
    s[1] = g
    s[2] = b
  }
}
