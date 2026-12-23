/**
 * As versões da PALIÇADA DE TORAS (22/12/2026, item 16 do goal, família "Cerca, paliçada e guarda-corpo"). A 1ª, das
 * toras em pé, é `montarPalicadaDeToras`; aqui ficam as outras três:
 *
 * - ESTACAS INCLINADAS: a defesa do acampamento, vista de cima (refeita em 23/12/2026: em pé e juntas, liam como lápis e, com
 *   a peça girada, como pente). Cada uma sai de um monte de terra do lado de dentro, passa por cima do tronco e aponta para
 *   fora, uma aberta para cada lado, com o tronco à vista no vão;
 * - COM VÃO: por onde entraram. Uma tora partiu a um terço da altura, duas saíram do lugar (ficou o buraco) e uma delas
 *   está caída no vão;
 * - COM NEVE: um monte em cada topo, um ou outro já derretido, e a neve juntada no pé.
 *
 * Nas de tora em pé a face fica embaixo na tela, como na 1ª. A das estacas gira com o objeto: elas estão deitadas, e quem
 * diz para que lado é "fora" é o mestre.
 */
import type { VersoesDesenhadas } from '.'
import { hash, limitar01, misturar, passoSuave, type Rgb } from '../../../ruido'
import { montadaNaTela } from '../andaimeDaTresQuartos'
import { aoComprido, ESCURO_DA_CERCA, luzDoObjeto, luzDoRolico, monteDoPe, monteSolto, passoDaSombra, pauRolico, porBuraco, porCor, porCorda, porCorteDeQuina, porDegrau, porRolico, tonsDaCerca, type TonsDaCerca } from '../apoioDasCercas'
import { porNeveNaPedra } from '../apoioDaRuinaDePedra'
import { ESCURO_DO_FRIO } from '../caixoteNevado'
import type { ContextoDoMovel } from '../contexto'
import { elipse, poligono, type Caixa, type Forma, type Ponto } from '../formas'
import { contato, ruido, type Cena, type Peca, type Textura } from '../motor'
import { porFundoDaFila, porFuste, porToraEmPe, porTravessa, sombraDaPalicada, torasDaPalicada, type ToraEmPe } from '../palicadaDeToras'

// ---------- as estacas inclinadas ----------

/** Px de uma estaca à outra. Mais juntas (eram 13), a fila lia como pente. */
const ENTRE_ESTACAS = 23
/**
 * O feitio de cada estaca, da esquerda para a direita: quantos graus ela abre (uma para cada lado), quanto falta no bico e
 * quanto o pé avança para o tronco (px), o raio (px) e quanto ela sai do lugar. Escrito à mão, porque o sorteio juntava
 * vizinhas iguais; repete de oito em oito.
 */
const FEITIOS = [
  [17, 3.6, 0.6, 4.6, -0.5],
  [-23, 0.3, 3, 5.1, -1.6],
  [19, 5.8, 0.2, 4.3, 1.2],
  [-16, 1.6, 3.6, 5.1, -1],
  [24, 2.8, 1.6, 4.7, 1.4],
  [-20, 6.6, 0.4, 4.4, -1.4],
  [16, 0.8, 2.6, 5, 0.4],
  [-24, 4.4, 1, 4.6, -0.6],
] as const
/** O pé mais fino e o ombro mais grosso que o raio dela: a estaca sobe para quem olha de cima. */
const NO_PE = 0.76
const NO_OMBRO = 1.1
/** O talho (a parte certa e a que varia) e a meia largura do bico (px). */
const TALHO = [7.6, 2.6] as const
const MEIO_BICO = 0.5
/** A altura do bico (casas); o tronco em que elas se apoiam; o pé, contado da beira de dentro; o monte de terra dele (px). */
const ALTURA_DO_BICO = 0.85
const TRONCO = { r: 5.4, y: 1.8 } as const
const FUNDO_DO_PE = 10
const MONTE = { rx: 13.5, ry: 8.4 } as const
/** Onde elas ficam a passo igual, em meias pegadas para fora: girando no tronco, as pontas vizinhas quase se tocavam. */
const ONDE_GIRA = -0.3
/** A meia pegada de fábrica (px): mais rasa que isto, tudo encolhe junto. */
const MEIA_PEGADA = 22.4
/** Quanto do vão até a vizinha o bico anda no máximo: com a peça esticada na fundura, as pontas não se cruzam. */
const ABRE_NO_MAXIMO = 0.46

interface Estaca {
  readonly pe: Ponto
  readonly bico: Ponto
  /** Onde ela passa por cima do tronco. */
  readonly cruza: Ponto
  readonly rumo: number
  readonly comprimento: number
  readonly r: number
  readonly talho: number
  readonly sem: number
  readonly amarrada: boolean
}

/** As estacas da pegada deitada: o pé do lado de dentro (embaixo na folha) e o bico do lado de fora. */
function estacasDe({ hw, hh }: ContextoDoMovel, miudo: number): Estaca[] {
  const n = Math.max(1, Math.round((2 * hw) / ENTRE_ESTACAS))
  const passo = (2 * hw) / n
  const y = TRONCO.y * miudo
  const yGira = ONDE_GIRA * hh
  return Array.from({ length: n }, (_, i) => {
    const [graus, falta, avanca, raio, desvia] = FEITIOS[i % FEITIOS.length]
    const r = raio * (0.5 + 0.5 * miudo)
    const x = -hw + (i + 0.5) * passo - desvia
    const [yPe, yBico] = [hh - (FUNDO_DO_PE + avanca) * miudo, -hh + 1.2 + falta * miudo]
    const [paraFora, paraDentro] = [yGira - yBico, yPe - yGira]
    const abre = Math.sign(graus) * Math.min((ABRE_NO_MAXIMO * passo) / paraFora, Math.tan((Math.abs(graus) * Math.PI) / 180))
    // Nem a ponta nem o pé saem da pegada: a estaca do fim da fila abre só até onde cabe.
    const [aPonta, oPe] = [hw - r * NO_OMBRO - 0.5, hw - r * NO_PE - 1]
    const tan = Math.max((-aPonta - x) / paraFora, (x - oPe) / paraDentro, Math.min((aPonta - x) / paraFora, (x + oPe) / paraDentro, abre))
    const pe: Ponto = [x - paraDentro * tan, yPe]
    const bico: Ponto = [x + paraFora * tan, yBico]
    const comprimento = Math.hypot(bico[0] - pe[0], bico[1] - pe[1])
    return {
      pe,
      bico,
      cruza: [x - (y - yGira) * tan, y],
      rumo: Math.atan2(bico[1] - pe[1], bico[0] - pe[0]),
      comprimento,
      r,
      talho: Math.min(0.44 * comprimento, TALHO[0] + TALHO[1] * hash(i, 6, 734)),
      sem: 311 + i * 23,
      amarrada: i % 3 !== 2,
    }
  })
}

/** O lugar de um ponto na estaca: `[u, v]` = px do pé para o bico e px de través. */
function naEstaca({ pe, rumo }: Estaca): (x: number, y: number) => Ponto {
  const [co, si] = [Math.cos(rumo), Math.sin(rumo)]
  return (x, y) => [(x - pe[0]) * co + (y - pe[1]) * si, (y - pe[1]) * co - (x - pe[0]) * si]
}

interface Perfil {
  /** Onde o talho começa (px do pé). */
  readonly de: number
  /** A linha do meio, que entorta para o bico, e a meia largura a `u` px do pé. */
  readonly meio: (u: number) => number
  readonly meia: (u: number) => number
}

/** O contorno da estaca, que a casca e o talho dividem: engrossa do pé ao ombro e afina do ombro ao bico. */
function perfilDaEstaca({ comprimento, talho, r, sem }: Estaca): Perfil {
  const de = comprimento - talho
  const torto = (hash(sem, 2, 735) - 0.5) * r * 0.5
  const ate = (u: number): number => limitar01((u - de) / talho)
  return {
    de,
    meio: (u) => torto * ate(u) ** 1.5,
    meia: (u) => (u < de ? r * (NO_PE + (NO_OMBRO - NO_PE) * limitar01(u / de)) : MEIO_BICO + (r * NO_OMBRO - MEIO_BICO) * (1 - ate(u)) ** 0.88),
  }
}

/** Quanto o lado de v positivo da estaca olha para a luz da tela. */
function ladoDaLuz(c: ContextoDoMovel, { rumo }: Estaca): number {
  const luz = luzDoObjeto(c)
  return Math.cos(rumo) * luz[1] - Math.sin(rumo) * luz[0]
}

/**
 * A casca: roliça, com dois sulcos compridos, e mais clara para o bico, que sobe para a luz. Não é a do `porRolico` porque lá a
 * divisa das faces corta seco, e num pau de viés o corte saía pontilhado.
 */
function porCasca(c: ContextoDoMovel, cena: Cena, tons: TonsDaCerca, e: Estaca): void {
  const { pe, bico, comprimento, r, sem } = e
  const daLuz = ladoDaLuz(c, e)
  const { de, meio, meia } = perfilDaEstaca(e)
  const lugar = naEstaca(e)
  const sulcos = [0.3 * hash(sem, 9, 734) - 0.5, 0.3 * hash(sem, 10, 734) + 0.14]
  const forma: Forma = {
    b: [Math.min(pe[0], bico[0]) - r - 1, bico[1], Math.max(pe[0], bico[0]) + r + 1, pe[1] + r + 1],
    d: (x, y) => {
      const [u, v] = lugar(x, y)
      const gasta = 0.55 * ruido(u * 0.13 + sem, v > 0 ? 2.3 : 7.9) * passoSuave(de, de - 5, u)
      // Ela entra um pouco por baixo do talho, que acaba em dentes.
      return Math.max(Math.abs(v - meio(u)) - meia(u) - gasta, -u, u - de - 2.4)
    },
  }
  const textura: Textura = (_u, _v, x, y, _p, s) => {
    const [u, v] = lugar(x, y)
    const l = Math.max(-0.98, Math.min(0.98, (v - meio(u)) / meia(u)))
    let tom = (tons.casca.length - 1) * luzDoRolico(l, daLuz) + 0.8 * ruido(u * 0.06 + sem, 3.1) + 0.5 * ruido(u * 0.34 + sem, v * 0.5)
    for (const sulco of sulcos) {
      const longe = Math.abs(l - sulco - 0.2 * ruido(u * 0.06 + sem, sulco * 9)) * r
      tom -= 1.1 * passoSuave(1.2, 0.2, longe) * passoSuave(-0.4, 0.1, ruido(u * 0.07 + sulco * 31, sem))
    }
    porDegrau(s, tons.casca, tom)
    const k = 0.84 + 0.36 * limitar01(u / comprimento)
    for (let q = 0; q < 3; q += 1) s[q] *= k
  }
  cena.partes.push(c.peca(forma, { classe: 'liso', rgb: tons.casca[2] }, { textura, bisel: 0.7, contorno: 0.16, semente: sem % 97, projeta: { dist: 3.4, forca: 0.5, suave: 1.4 } }))
}

/** O fio da aresta do talho, onde a luz bate inteira. */
const LUZ_DA_ARESTA: Rgb = [0xf2, 0xe8, 0xcc]

/**
 * A ponta talhada a machado, vista de cima: a face da luz e a da sombra, cada uma entrando na casca até onde o golpe pegou, e
 * entre as duas a aresta clara, do ombro ao bico.
 */
function porTalho(c: ContextoDoMovel, cena: Cena, tons: TonsDaCerca, e: Estaca): void {
  const { bico, comprimento, sem } = e
  const daLuz = ladoDaLuz(c, e)
  const lado = daLuz < 0 ? -1 : 1
  const h = (k: number): number => hash(sem, k, 735)
  const { de, meio, meia } = perfilDaEstaca(e)
  const lugar = naEstaca(e)
  const aresta = (h(1) - 0.5) * 0.3
  const funda = [1.4 + 3.6 * h(3), 1.4 + 3.6 * h(4)] as const
  /** De través, em meias larguras: 1 é a beira da luz, -1 a da sombra. */
  const deTraves = (u: number, v: number): number => ((v - meio(u)) / meia(u)) * lado
  const alcance = e.talho + e.r + 6
  const forma: Forma = {
    b: [bico[0] - alcance, bico[1] - alcance, bico[0] + alcance, bico[1] + alcance],
    d: (x, y) => {
      const [u, v] = lugar(x, y)
      const l = deTraves(u, v)
      const naFace = l > aresta ? (l - aresta) / (1 - aresta) : (aresta - l) / (1 + aresta)
      // O golpe entra fundo no meio da face e quase nada na aresta e na beira.
      const entra = de + 1.2 - funda[l > aresta ? 1 : 0] * Math.sin(Math.PI * limitar01(naFace)) ** 0.7 + 1.5 * ruido(v * 0.7, sem + 3)
      return Math.max((Math.abs(l) - 1) * meia(u) * 0.92, u - comprimento, entra - u)
    },
  }
  // Mel, e não creme: clara demais, a ponta lia como giz.
  const naLuz = misturar(tons.topo, tons.escada[3], 0.5)
  const naSombra = misturar(naLuz, misturar(tons.escada[1], tons.escada[2], 0.34), 0.62 + 0.38 * Math.min(1, Math.abs(daLuz) * 1.4))
  const textura: Textura = (_u, _v, x, y, _p, s) => {
    const [u, v] = lugar(x, y)
    const l = deTraves(u, v)
    const f = l > aresta ? 1 : 0
    // Os golpes: um degrau de través a cada três ou quatro px, no passo de cada face.
    const golpe = (u + Math.abs(l) * 2.2) / (3.6 + 1.2 * h(7 + f)) + h(10 + f)
    const k = 0.98 + 0.1 * (hash(Math.floor(golpe), sem + f, 736) - 0.5) - 0.1 * passoSuave(0.72, 1, golpe - Math.floor(golpe)) - 0.1 * passoSuave(0.55, 1, Math.abs(l))
    const fio = passoSuave(1.2, 0.35, Math.abs(l - aresta) * meia(u)) * passoSuave(de - 0.5, de + 2, u)
    const cor = f === 1 ? naLuz : naSombra
    for (let q = 0; q < 3; q += 1) s[q] = cor[q] * k * (1 - fio) + LUZ_DA_ARESTA[q] * fio
  }
  cena.partes.push(c.peca(forma, { classe: 'liso', rgb: tons.topo }, { textura, bisel: 0, contorno: 0.16, semente: sem % 97 }))
}

/**
 * A sombra nova do programa sai da silhueta das peças de alfa 0,6 para cima, esticada do chão até a altura do objeto, como a de
 * um muro. Só o tronco está todo no chão: a estaca vai pelo ar, e com ela na silhueta a sombra nascia grudada no bico. O alfa
 * menor a tira da conta, e a pintura devolve o que ele tirou.
 */
const ALFA_FORA_DA_SILHUETA = 0.59
const foraDaSilhueta = (p: Peca): Peca => ({
  ...p,
  alfa: ALFA_FORA_DA_SILHUETA,
  tex: (u, v, x, y, peca, s, escala) => {
    if (p.tex !== null) p.tex(u, v, x, y, peca, s, escala)
    s[5] /= ALFA_FORA_DA_SILHUETA
  },
})

/** A estaca inteira: a casca, o talho e, em duas de cada três, a corda que a prende ao tronco. */
function porEstaca(c: ContextoDoMovel, cena: Cena, tons: TonsDaCerca, e: Estaca): void {
  const { r, rumo, sem } = e
  const inteira: Cena = { partes: [], sombras: [] }
  porCasca(c, inteira, tons, e)
  porTalho(c, inteira, tons, e)
  if (e.amarrada) {
    const [co, si] = [Math.cos(rumo), Math.sin(rumo)]
    const em = (ao: number, deLado: number): Ponto => [e.cruza[0] + ao * co - deLado * si, e.cruza[1] + ao * si + deLado * co]
    const vira = sem % 2 === 0 ? 1.3 : -1.3
    for (const [i, ao] of [-1.05, 1.05].entries()) porCorda(c, inteira, [em(ao - vira, -r - 0.9), em(ao, 0), em(ao + vira, r + 0.9)], 0.95, rumo + Math.PI / 2, i)
  }
  cena.partes.push(...inteira.partes.map(foraDaSilhueta))
}

const caixaDe = (b: Caixa): Forma => ({ b, d: (x, y) => Math.max(b[0] - x, x - b[2], b[1] - y, y - b[3]) })

/** A cor da sombra que o motor deita no chão, e a força da das estacas no bico (no pé, 7/10 dela). */
const COR_DA_SOMBRA: Rgb = [14, 11, 8]
const FORCA_DA_SOMBRA = 0.5

/**
 * A sombra das estacas no chão: nasce no pé de cada uma e chega ao bico já afastada dele, mais fina e mais macia. É pintada na
 * peça, e não posta em `cena.sombras`: o mapa novo tira essas e projeta a silhueta, que aqui é só o tronco, e a ponta ficava
 * sem sombra nenhuma.
 */
function porSombraDasEstacas(c: ContextoDoMovel, cena: Cena, estacas: readonly Estaca[]): void {
  const [ox, oy] = passoDaSombra(c, ALTURA_DO_BICO * c.g)
  const riscos = estacas.map(({ pe: [x, y], bico, r, talho, comprimento }) => {
    const ate: Ponto = [bico[0] + ox, bico[1] + oy]
    const longe = Math.hypot(ate[0] - x, ate[1] - y)
    return { x, y, ate, longe, ex: (ate[0] - x) / longe, ey: (ate[1] - y) / longe, r, ombro: 1 - talho / comprimento }
  })
  const textura: Textura = (_u, _v, x, y, _p, s) => {
    let k = 0
    for (const o of riscos) {
      const u = (x - o.x) * o.ex + (y - o.y) * o.ey
      const v = Math.abs((y - o.y) * o.ex - (x - o.x) * o.ey)
      if (u < 0 || u > o.longe + 2 || v > o.r + 3) continue
      const t = limitar01(u / o.longe)
      const meia = o.r * (1 - 0.92 * limitar01((t - o.ombro) / (1 - o.ombro)))
      const macia = 0.8 + 1.7 * t
      k = Math.max(k, passoSuave(macia, -macia, v - meia) * passoSuave(o.longe + 1.6, o.longe - 2.4, u) * (0.7 + 0.3 * t))
    }
    s[5] = k * FORCA_DA_SOMBRA
  }
  const xs = riscos.flatMap(({ x, ate }) => [x, ate[0]])
  const ys = riscos.flatMap(({ y, ate }) => [y, ate[1]])
  const caixa: Caixa = [Math.min(...xs) - 8, Math.min(...ys) - 3, Math.max(...xs) + 8, Math.max(...ys) + 3]
  cena.partes.push(foraDaSilhueta(c.peca(caixaDe(caixa), { classe: 'liso', rgb: COR_DA_SOMBRA }, { textura, bisel: 0, contorno: 0, semente: 3 })))
}

/** A terra remexida, da sombra à luz: um nada mais escura que o chão de terra e mais clara que a casca. No tom da casca, o monte lia como a pata da estaca. */
const TERRA_REMEXIDA: readonly Rgb[] = [[0x4e, 0x3e, 0x2c], [0x68, 0x54, 0x3a], [0x82, 0x6a, 0x49], [0x9a, 0x80, 0x59], [0xb2, 0x97, 0x6c]]

/** Pinta em `s` a terra de um ponto e devolve quanto dela há ali (0 = o chão). */
type Terra = (x: number, y: number, s: Float32Array) => number

/**
 * Os montes de terra no pé das estacas, vistos de cima: baixos, largos e emendados por um fio de terra, com os torrões acesos do
 * lado da luz, a beira esfarelada no chão e o escuro da cova onde cada estaca entra. Altos e estreitos, liam como patas.
 */
function terraDosPes(c: ContextoDoMovel, lista: readonly Estaca[], tronco: { readonly y: number; readonly r: number }, miudo: number): Terra {
  const luz = luzDoObjeto(c)
  const beiraDoTronco = tronco.y + tronco.r
  const sombraDoTronco = beiraDoTronco + 1.5 + Math.max(0, passoDaSombra(c, 2 * tronco.r)[1])
  const ry = MONTE.ry * miudo
  const fio = lista.reduce((soma, { pe }) => soma + pe[1], 0) / lista.length
  const montes = lista.map(({ pe: [x, y], rumo, r, sem }) => ({
    x,
    y,
    rx: MONTE.rx * (0.88 + 0.26 * hash(sem, 1, 737)),
    ry: ry * (0.9 + 0.16 * hash(sem, 2, 737)),
    cova: [x + 2.5 * Math.cos(rumo), y + 2.5 * Math.sin(rumo), r * NO_PE] as const,
  }))
  const torrao = (x: number, y: number): number => ruido(x * 0.36 + 7, y * 0.36 + 1) + 0.6 * ruido(x * 0.66 + 2, y * 0.66)
  return (x, y, s) => {
    // O fio que emenda os montes é mais baixo que eles e morre antes da ponta da fila.
    let [dx, dy] = [0, (y - fio - 1.4 * ruido(x * 0.06, 5.3)) / ry]
    let alto = 0.4 - dy * dy - 0.9 * passoSuave(c.hw - 12, c.hw - 1, Math.abs(x))
    let cova = 0
    for (const m of montes) {
      const [u, v] = [(x - m.x) / m.rx, (y - m.y) / m.ry]
      if (Math.abs(u) > 1.4) continue
      cova = Math.max(cova, passoSuave(m.cova[2] + 2.4, m.cova[2] - 0.6, Math.hypot(x - m.cova[0], y - m.cova[1])))
      const h = 1 - u * u - v * v
      if (h <= alto) continue
      alto = h
      dx = u
      dy = v
    }
    const larga = ruido(x * 0.15 + 3, y * 0.15 + 4)
    const beira = alto + 0.34 * larga + 0.2 * ruido(x * 0.55 + 11, y * 0.55)
    if (beira < -0.5) return 0
    const aceso = torrao(x, y) - torrao(x + 1.5 * luz[0], y + 1.5 * luz[1])
    porDegrau(s, TERRA_REMEXIDA, 1.6 + 0.95 * (dx * luz[0] + dy * luz[1]) + 1.15 * aceso + 0.4 * larga - 1.4 * cova - 0.9 * passoSuave(sombraDoTronco, beiraDoTronco, y))
    // O farelo que rolou da beira, cada vez mais ralo.
    const farelo = 0.85 * passoSuave(0.3, 0.5, ruido(x * 0.62 + 31, y * 0.62 + 5)) * passoSuave(-0.5, -0.15, beira)
    return Math.max(passoSuave(-0.02, 0.18, beira), farelo)
  }
}

/** Uma demão da terra dos pés dentro da caixa `b`; `cobre` = quanto dela fica em cada ponto (1 = toda). */
function porTerra(c: ContextoDoMovel, cena: Cena, b: Caixa, terra: Terra, cobre: (x: number, y: number) => number): void {
  const textura: Textura = (_u, _v, x, y, _p, s) => {
    const quanto = cobre(x, y)
    s[5] = quanto <= 0 ? 0 : quanto * terra(x, y, s)
  }
  cena.partes.push(foraDaSilhueta(c.peca(caixaDe(b), { classe: 'liso', rgb: TERRA_REMEXIDA[2] }, { textura, bisel: 0, contorno: 0, semente: 7 })))
}

/** O torrão maior que rolou do monte de cada estaca, para o lado de dentro. */
function porTorrao(c: ContextoDoMovel, cena: Cena, { pe, sem }: Estaca, miudo: number): void {
  const h = (q: number): number => hash(sem, q, 738)
  const r = 1.1 + 0.9 * h(2)
  const x = Math.max(4 - c.hw, Math.min(c.hw - 4, pe[0] + 24 * (h(1) - 0.5)))
  const y = Math.min(c.hh - r - 1, pe[1] + MONTE.ry * miudo * (0.62 + 0.4 * h(3)))
  const rgb = misturar(TERRA_REMEXIDA[2], TERRA_REMEXIDA[4], 0.2 + 0.6 * h(6))
  cena.partes.push(foraDaSilhueta(c.peca(monteSolto(x, y, r * 1.25, r, sem, 0.6), { classe: 'liso', rgb }, { bisel: r * 0.6, contorno: 0.1, semente: 20, projeta: { dist: 0.8, forca: 0.3, suave: 0.6 } })))
}

const estacasInclinadas = aoComprido((c, cena) => {
  cena.corDoPiso = ESCURO_DA_CERCA
  const tons = tonsDaCerca(c.m.madeira)
  const { hw, hh } = c
  const miudo = Math.min(1, hh / MEIA_PEGADA)
  const estacas = estacasDe(c, miudo)
  const tronco = { y: TRONCO.y * miudo, r: TRONCO.r * (0.5 + 0.5 * miudo) }
  const pau = { de: [0.5 - hw, tronco.y - 0.3] as const, ate: [hw - 0.5, tronco.y + 0.5] as const, r: tronco.r, rDaPonta: tronco.r - 0.5, sem: 5 }
  const doTronco = pauRolico(pau)
  cena.sombras.push(contato(doTronco, 0.38), { forma: doTronco, z: tronco.r * 1.9, solta: true, forca: 0.36 })
  porSombraDasEstacas(c, cena, estacas)
  porRolico(c, cena, tons, { ...pau, tom: 0.84 })

  // A terra encosta no tronco e sobe um nada na beira dele.
  const terra = terraDosPes(c, estacas, tronco, miudo)
  const beira = tronco.y + tronco.r - 0.7
  porTerra(c, cena, [0.5 - hw, beira - 2, hw - 0.5, hh - 0.5], terra, (x, y) => passoSuave(-1, 0.8, y - beira + 1.4 * ruido(x * 0.45, 9.1)))
  for (const e of estacas) porTorrao(c, cena, e, miudo)
  for (const e of estacas) porEstaca(c, cena, tons, e)
  // E cobre o pé: é a mesma pintura do monte, então a estaca some nela sem emenda.
  for (const e of estacas) {
    const [[x, y], lugar, perto] = [e.pe, naEstaca(e), e.r + 2.6]
    const b: Caixa = [Math.max(0.5 - hw, x - perto), y - perto, Math.min(hw - 0.5, x + perto), Math.min(hh - 0.5, y + perto)]
    porTerra(c, cena, b, terra, (px, py) => limitar01((1.9 + 1.4 * ruido(px * 0.5 + e.sem, py * 0.5) - lugar(px, py)[0]) / 1.3))
  }
})

// ---------- com vão ----------

/** Quanto da altura sobrou da tora partida. */
const SOBROU = 0.36

const comVao = montadaNaTela((objeto, cena) => {
  cena.corDoPiso = ESCURO_DA_CERCA
  const c = { ...objeto, giro: 0 }
  const tons = tonsDaCerca(c.m.madeira)
  const toras = torasDaPalicada(c)
  const deitada = c.w >= c.h
  // O vão fica um nada antes do meio; numa fila curta demais sobra ao menos uma tora de cada lado.
  const k = Math.max(0, Math.min(toras.length - 2, Math.floor(toras.length * 0.42)))
  const some = Math.min(2, Math.max(1, toras.length - k - 2))
  const [antes, partida, foram, depois] = [toras.slice(0, k), toras[k], toras.slice(k + 1, k + 1 + some), toras.slice(k + 1 + some)]
  sombraDaPalicada(c, cena, antes)
  sombraDaPalicada(c, cena, depois)
  for (const t of foram) porBuraco(c, cena, t.x, t.y + t.face, t.r * 0.98, t.r * 0.74, t.sem)

  // A que caiu: atravessada no vão, atrás das que ficaram, com o corte do topo para cá.
  const [a, b] = [foram[0], foram[foram.length - 1]]
  const [mx, my] = [(a.x + b.x) / 2, (a.y + b.y) / 2 + a.face * 0.4]
  const r = a.r * 0.86
  const [dx, dy] = deitada ? [11, -10] : [8, -16]
  const caida = { de: [mx - dx, my - dy] as const, ate: [mx + dx * 1.6, my + dy * 1.4] as const, r, rDaPonta: r * 0.92, sem: 77 }
  const noChao = pauRolico(caida)
  cena.sombras.push(contato(noChao, 0.34), { forma: noChao, z: r * 1.7 })
  porRolico(c, cena, tons, caida)
  const paraCa = Math.atan2(caida.de[1] - caida.ate[1], caida.de[0] - caida.ate[0])
  porCorteDeQuina(c, cena, tons, caida.de[0] + Math.cos(paraCa) * 3.4, caida.de[1] + Math.sin(paraCa) * 3.4, paraCa, r - 0.2, 8.4, 78, true)

  porFundoDaFila(c, cena, tons, antes)
  porFundoDaFila(c, cena, tons, depois)
  // Na fila em pé a de trás vem antes: a ordem da tela é a da lista.
  for (const t of antes) porToraEmPe(c, cena, tons, t)
  porToco(c, cena, tons, partida)
  for (const t of depois) porToraEmPe(c, cena, tons, t)
  if (antes.length > 1) porTravessa(c, cena, tons, antes)
  if (depois.length > 1) porTravessa(c, cena, tons, depois)
})

/**
 * A boca do toco partido, em raios da tora, da beira esquerda à direita: a madeira rachou de viés, com a farpa comprida de um
 * lado só. De dentes iguais em volta, lia como coroa.
 */
const FARPAS_DO_TOCO: readonly Ponto[] = [[-1, 0.06], [-0.95, -0.7], [-0.74, -1.62], [-0.6, -0.84], [-0.42, -1.16], [-0.28, -0.52], [-0.06, -0.86], [0.12, -0.3], [0.36, -0.58], [0.52, -0.12], [0.8, -0.34], [1, 0.1]]
/** As rachas que descem dos vãos entre as farpas: onde começam e quanto correm (raios da tora). */
const RACHAS_DO_TOCO = [[-0.6, -0.84, 1.15], [-0.28, -0.52, 0.55], [0.12, -0.3, 0.85], [0.52, -0.12, 0.42]] as const
/** A beira da frente, da direita à esquerda: baixa, com dois degraus. */
const BEIRA_DO_TOCO: readonly Ponto[] = [[0.9, 0.44], [0.62, 0.62], [0.5, 0.82], [0.06, 0.9], [-0.1, 0.76], [-0.52, 0.78], [-0.86, 0.48]]

/** O que sobrou da tora partida: um toco baixo de boca rasgada, com a madeira nova por dentro, em fibra, e o fundo escuro. */
function porToco(c: ContextoDoMovel, cena: Cena, tons: TonsDaCerca, t: ToraEmPe): void {
  const y0 = t.y + t.face * (1 - SOBROU)
  const { x: x0, r, sem } = t
  const pe = elipse(x0, t.y + t.face, r * 0.95, r * 0.95)
  cena.sombras.push(contato(pe, 0.34), { forma: pe, z: 24 })
  porFuste(c, cena, tons, { ...t, y: y0, face: t.face * SOBROU })
  const boca = (k: number): Ponto[] => [...FARPAS_DO_TOCO, ...BEIRA_DO_TOCO].map(([u, v]): Ponto => [x0 + u * r * k, y0 + (v < 0 ? v * (0.4 + 0.6 * k) : v * k) * r])
  const fibra: Textura = (_u, _v, x, y, _p, s) => {
    const [l, a] = [(x - x0) / r, (y - y0) / r]
    // Cada farpa é um feixe de fibra num tom, mais escuro para longe da luz; as rachas descem do vão entre elas e somem.
    // De fundo escuro, o toco lia como tora oca; de risco igual de ponta a ponta, como molho de vara.
    let feixe = 0
    let racha = 0
    for (const [u, v, corre] of RACHAS_DO_TOCO) {
      const longe = l - u * 0.86 - 0.1 * ruido(y * 0.16, sem + u * 9)
      if (longe > 0) feixe += 1
      const ao = limitar01((a - v) / corre)
      racha = Math.max(racha, passoSuave(0.13 * (1 - ao), 0.02, Math.abs(longe)) * (1 - ao))
    }
    const cor = misturar(tons.topo, tons.escada[2], limitar01(0.1 + 0.42 * hash(feixe, sem, 723) + 0.45 * passoSuave(-0.5, 0.8, a * 0.5 + 0.7 * l) - 0.9 * ruido(x * 0.8 + sem, y * 0.07)))
    porCor(s, misturar(cor, tons.racha, 0.8 * racha), 0.94)
  }
  cena.partes.push(c.peca(poligono(boca(1)), { classe: 'liso', rgb: tons.casca[1] }, { bisel: 0.7, contorno: 0.24, semente: 9, projeta: { dist: 1.4, forca: 0.36, suave: 0.9 } }))
  cena.partes.push(c.peca(poligono(boca(0.86)), { classe: 'liso', rgb: tons.topo }, { textura: fibra, bisel: 0.4, contorno: 0.16, semente: 10 }))
}

// ---------- com neve ----------

/** Uma tora em cada tantas já perdeu a neve do topo. */
const SEM_NEVE = 5
/** A neve do pé: onde cada monte começa e acaba (fração da fila), quanto sobe na face (px) e a semente dele. */
const MONTES_DO_PE = [[0, 0.46, 8.5, 57], [0.52, 0.68, 4.5, 63], [0.72, 1, 7, 71]] as const

const comNeve = montadaNaTela((objeto, cena) => {
  cena.corDoPiso = ESCURO_DO_FRIO
  const c = { ...objeto, giro: 0 }
  const tons = tonsDaCerca(c.m.madeira)
  const toras = torasDaPalicada(c)
  sombraDaPalicada(c, cena, toras)
  porFundoDaFila(c, cena, tons, toras)
  toras.forEach((t, i) => {
    porToraEmPe(c, cena, tons, { ...t, velho: Math.min(1, t.velho + 0.35) })
    if (i % SEM_NEVE === 2) return
    const cheia = i % 3 === 1 ? 0.74 : 0.9
    porNeveNaPedra(c, cena, monteSolto(t.x - (1 - cheia) * 6, t.y - 0.6 - (1 - cheia) * 6, t.r * cheia, t.r * cheia * 0.96, t.sem, 0.4), 3, 500 + i)
  })
  porTravessa(c, cena, tons, toras)
  if (c.w < c.h) return
  const [a, b] = [toras[0], toras[toras.length - 1]]
  const pe = toras.reduce((soma, t) => soma + t.y + t.face + t.r, 0) / toras.length
  // O que o vento juntou no pé: três montes compridos, com o chão aparecendo entre eles.
  const [de, ate] = [a.x - a.r + 1, b.x + b.r - 1]
  for (const [t0, t1, sobe, sem] of MONTES_DO_PE) porNeveNaPedra(c, cena, monteDoPe(de + (ate - de) * t0, de + (ate - de) * t1, pe - 3.4, sobe, 4.2, sem), 2.4, 540 + sem)
})

export const versoesDoPalicadaDeToras: VersoesDesenhadas = { estacasInclinadas, comVao, comNeve }
