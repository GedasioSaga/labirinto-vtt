/**
 * APOIO DO COURO E DA ALMOFADA (22/12/2026, família "Couro e almofada" do item 16 do goal): o que a poltrona de couro, o
 * sofá de couro e a almofada de chão dividem: a escada de tons, a pele esticada por cima do recheio, o gomo, o braço em
 * rolo, o capitonê, a almofada quadrada, o rasgo, o remendo e o livro largado no assento.
 *
 * Estofado escuro visto de cima vira mancha quando só a beira pega luz. Quem diz "estofado" é o GOMO, e o gomo é um
 * morro: cada peça tem uma ALTURA (px) em cada ponto, e o tom sai da inclinação dela. O tom não é a cor vezes a luz: é
 * uma ESCADA de cinco cores, do vão ao lustre, porque o couro muda de cor quando clareia (o marrom quase preto vai para o
 * castanho, e não para o cinza).
 */
import { hash, misturar, type Rgb } from '../../ruido'
import { caixa, capsula, elipse, poligono, type Caixa, type Forma, type Ponto } from './formas'
import { ruido, type Cena, type OpcoesDaPeca, type Projecao } from './motor'
import type { ContextoDoMovel } from './contexto'
import { porNoLugar, type Lugar, type Por } from './apoioDosCaixotes'
import { claridade, escrita, liso, LUZ_MAXIMA_DO_PAPEL, luzNaCoisa, noLugar, PAPEL, PAPEL_FUNDO, tingir, tira, traco, VERMELHO_DA_FITA, type Risco } from './apoioDosLivrosEPapeis'
import type { Altura } from './apoioDosFardosSacosEVasos'

// ---------- as cores ----------

/** Cinco degraus, do vão que não vê o céu ao lustre do alto do gomo. */
export interface Tons {
  readonly escada: readonly [Rgb, Rgb, Rgb, Rgb, Rgb]
}

/** O couro ainda diz qual é o escuro até onde o motor levanta o pixel escuro demais: sem ele a sombra do verde virava marrom. */
export interface Couro extends Tons {
  readonly fundo: Rgb
}

export const MARROM: Couro = {
  escada: [[0x46, 0x31, 0x29], [0x54, 0x3a, 0x2d], [0x6e, 0x4c, 0x34], [0x98, 0x69, 0x4a], [0xc2, 0x96, 0x6e]],
  fundo: [0x50, 0x39, 0x2d],
}
export const VERDE_GARRAFA: Couro = {
  escada: [[0x34, 0x45, 0x3a], [0x3f, 0x52, 0x44], [0x54, 0x69, 0x55], [0x72, 0x89, 0x70], [0xa0, 0xb4, 0x98]],
  fundo: [0x3a, 0x4b, 0x40],
}
/** O mesmo marrom depois de anos de sol: mais claro, mais seco e menos vivo. */
export const MARROM_GASTO: Couro = {
  escada: [[0x4a, 0x39, 0x30], [0x5c, 0x46, 0x39], [0x7c, 0x5e, 0x48], [0x9e, 0x7c, 0x5e], [0xba, 0x9c, 0x7a]],
  fundo: [0x52, 0x3f, 0x34],
}
/** O pano do remendo e o recheio de crina e estopa que sai do rasgo. */
const REMENDO: Tons = { escada: [[0x52, 0x30, 0x30], [0x64, 0x37, 0x36], [0x7c, 0x40, 0x40], [0x9a, 0x58, 0x52], [0xb0, 0x74, 0x68]] }
const LINHA_DO_REMENDO: Rgb = [0xc8, 0xb0, 0x82]
const ESTOPA: Tons = { escada: [[0x92, 0x7c, 0x56], [0xb4, 0x9e, 0x70], [0xcc, 0xb7, 0x89], [0xd9, 0xc8, 0x9e], [0xe4, 0xd7, 0xb4]] }
/** As tachas do capitonê. */
const LATAO: Rgb = [0xb8, 0x95, 0x52]

const CREME: Rgb = [0xeb, 0xe4, 0xd6]
const vezes = (cor: Rgb, k: number): Rgb => [Math.min(238, cor[0] * k), Math.min(238, cor[1] * k), Math.min(238, cor[2] * k)]

/** A escada de um pano, tirada da cor que o mestre escolheu: ela é o degrau do meio. */
export function tonsDoPano(cor: Rgb): Tons {
  const claro = misturar(vezes(cor, 1.3), misturar(cor, CREME, 0.28), 0.5)
  return { escada: [vezes(cor, 0.56), vezes(cor, 0.78), cor, claro, misturar(claro, CREME, 0.36)] }
}

/** Onde, na escada de luz, fica cada degrau. */
const DEGRAUS = [0, 0.27, 0.54, 0.82, 1.12] as const

function naEscada({ escada }: Tons, t: number, s: Float32Array): void {
  let i = 0
  while (i < 3 && t > DEGRAUS[i + 1]) i += 1
  const k = Math.min(1, Math.max(0, (t - DEGRAUS[i]) / (DEGRAUS[i + 1] - DEGRAUS[i])))
  const [de, ate] = [escada[i], escada[i + 1]]
  for (let j = 0; j < 3; j += 1) s[j] = de[j] + (ate[j] - de[j]) * k
}

// ---------- a pele esticada no recheio ----------

interface Estofado {
  readonly tons: Tons
  /** O alto (px) em cada ponto, no referencial da peça, e o alto do cume. */
  readonly altura: Altura
  readonly topo: number
  readonly sem: number
  /** O tom do chato, na escada de 0 a 1,1. */
  readonly base?: number
  /** A força do clarão macio: o couro tem, o pano quase não. */
  readonly lustre?: number
  /** O que se risca por cima: a costura, o ralado, a borda. */
  readonly riscos?: readonly Risco[]
}

/** O passo da diferença que tira a inclinação (px). */
const PASSO = 0.4
/** A luz do motor: a altura dela, a força, e o meio-caminho entre ela e o olho, onde o couro brilha. */
const LUZ_Z = 0.62
const FORCA = 0.9
const MEIO_Z = 0.9
const MEIO_XY = 0.555
/** Daqui para cima, na conta do meio-caminho, começa o clarão: larga e macia, a mancha não vira bola de vidro. */
const CORTE_DO_LUSTRE = 0.93
/** Quanto a luz sobe e desce na escada, e quanto escurece o que está no fundo. */
const GANHO_NO_CLARO = 1.5
const GANHO_NO_ESCURO = 0.86
const PESO_DO_VAO = 0.15
const LUSTRE_DO_COURO = 0.3
const BASE = 0.46

/** O tom de uma coisa estofada em cada ponto: a luz da inclinação, o clarão macio, o vão e a mancha de uso. */
function pele(luz: Ponto, { tons, altura, topo, sem, base = BASE, lustre = LUSTRE_DO_COURO }: Estofado): Risco {
  return (px, py, s, escala) => {
    const h = altura(px, py)
    const gx = (altura(px + PASSO, py) - h) / PASSO
    const gy = (altura(px, py + PASSO) - h) / PASSO
    const n = 1 / Math.sqrt(gx * gx + gy * gy + 1)
    const contra = gx * luz[0] + gy * luz[1]
    const l = FORCA * ((LUZ_Z - contra) * n - LUZ_Z)
    const meio = ((MEIO_Z - MEIO_XY * contra) * n - CORTE_DO_LUSTRE) / (1 - CORTE_DO_LUSTRE)
    const uso = ruido(px * 0.075 + sem * 1.9, py * 0.075) * 0.1 + ruido(px * 0.36 + sem, py * 0.36) * 0.06
    naEscada(tons, base + (l > 0 ? GANHO_NO_CLARO : GANHO_NO_ESCURO) * l + (meio > 0 ? lustre * meio * meio : 0) + PESO_DO_VAO * (h / topo - 0.7) + uso, s)
    if (escala > 1.5) s[3] += ruido(px * 1.5, py * 1.5 + sem) * 0.05
  }
}

/** Põe na cena uma peça estofada. */
export function estofar(c: ContextoDoMovel, por: Por, lugar: Lugar, forma: Forma, q: Estofado, o: OpcoesDaPeca = {}): void {
  const pintar = pele(luzNaCoisa(c.giro, lugar.ang), q)
  const riscos = q.riscos ?? []
  por(forma, liso(q.tons.escada[2]), {
    tabua: 0,
    bisel: 0,
    contorno: 0.2,
    semente: q.sem,
    ...o,
    textura: noLugar(lugar, (px, py, s, escala) => {
      pintar(px, py, s, escala)
      for (const r of riscos) r(px, py, s, escala)
    }),
  })
}

// ---------- as formas cheias ----------

/** Um contorno cheio e o quanto cada ponto está da beira: 0 no meio, 1 nela. */
interface Cheio {
  readonly forma: Forma
  readonly norma: Altura
}

/** `x` elevado a 4, 6 ou 8: a quina mole, média ou firme. */
type Quina = 4 | 6 | 8
function elevado(x: number, n: Quina): number {
  const x2 = x * x
  return n === 4 ? x2 * x2 : n === 6 ? x2 * x2 * x2 : x2 * x2 * x2 * x2
}

/** Raízes quadradas em vez de `Math.pow`: a conta roda uma dúzia de vezes por pixel. */
function normaDe(u: number, v: number, a: number, b: number, n: Quina): number {
  const raiz = Math.sqrt(elevado(u / a, n) + elevado(v / b, n))
  return n === 4 ? Math.sqrt(raiz) : n === 6 ? Math.cbrt(raiz) : Math.sqrt(Math.sqrt(raiz))
}

/** A distância (px) até a beira do cheio, pela inclinação da norma. */
function distanciaDe(u: number, v: number, a: number, b: number, n: Quina): number {
  const k = normaDe(u, v, a, b, n)
  if (k < 0.3) return -0.7 * Math.min(a, b)
  const [x, y] = [u / a, v / b]
  const [ex, ey] = [elevado(x, n) / (x === 0 ? 1 : x), elevado(y, n) / (y === 0 ? 1 : y)]
  const kn = elevado(k, n) / k
  return ((k - 1) * kn) / Math.sqrt((ex * ex) / (a * a) + (ey * ey) / (b * b))
}

/** Uma almofada de meios lados (a, b) em volta da origem. */
function cheio(a: number, b: number, n: Quina = 4): Cheio {
  return { norma: (x, y) => normaDe(x, y, a, b, n), forma: { b: [-a, -b, a, b], d: (x, y) => distanciaDe(x, y, a, b, n) } }
}

/** Um arco: o centro, o raio da linha do meio da faixa e o rumo do meio da peça (rad). */
export interface NoArco {
  readonly cx: number
  readonly cy: number
  readonly r: number
  readonly ang: number
}

const VOLTA = Math.PI * 2
const curta = (a: number): number => a - Math.round(a / VOLTA) * VOLTA

/** A mesma almofada, dobrada pelo arco: `a` corre ao longo dele, `b` atravessa. */
export function cheioNoArco({ cx, cy, r, ang }: NoArco, a: number, b: number, n: Quina = 4): Cheio {
  const u = (x: number, y: number): number => curta(Math.atan2(y - cy, x - cx) - ang) * r
  const v = (x: number, y: number): number => Math.sqrt((x - cx) * (x - cx) + (y - cy) * (y - cy)) - r
  const beira: Ponto[] = []
  for (let i = -6; i <= 6; i += 1) {
    const g = ang + (i * a) / (6 * r)
    for (const raio of [r - b, r + b]) beira.push([cx + raio * Math.cos(g), cy + raio * Math.sin(g)])
  }
  const [xs, ys] = [beira.map((p) => p[0]), beira.map((p) => p[1])]
  const b4: Caixa = [Math.min(...xs) - 0.3, Math.min(...ys) - 0.3, Math.max(...xs) + 0.3, Math.max(...ys) + 0.3]
  return { norma: (x, y) => normaDe(u(x, y), v(x, y), a, b, n), forma: { b: b4, d: (x, y) => distanciaDe(u(x, y), v(x, y), a, b, n) } }
}

/** O rolo de pontas redondas, de pé: meia grossura `m`, meio comprimento `l`. */
function roloDePe(m: number, l: number): Cheio {
  const forma = caixa(-m, -l, m, l, m)
  return { forma, norma: (x, y) => Math.max(0, 1 + forma.d(x, y) / m) }
}

/** O morro do recheio: quase chato no alto, caindo depressa perto da beira. */
export function recheio(norma: Altura, alto: number): Altura {
  return (x, y) => {
    const k = Math.min(0.985, norma(x, y))
    return alto * Math.sqrt(1 - k * k)
  }
}

/** Uma prega na pele: funda em `de` (ou no meio, com `noMeio`), sumindo até `ate`; `m` é a meia largura (px). */
export function prega([ax, ay]: Ponto, [bx, by]: Ponto, m: number, fundo: number, noMeio = false): Altura {
  const [dx, dy] = [bx - ax, by - ay]
  const l2 = dx * dx + dy * dy
  return (x, y) => {
    const [wx, wy] = [x - ax, y - ay]
    const t = (wx * dx + wy * dy) / l2
    if (t <= 0 || t >= 1) return 0
    const fora = wx * dy - wy * dx
    const q = (fora * fora) / (l2 * m * m)
    return q > 7 ? 0 : -fundo * Math.exp(-q) * (noMeio ? 4 * t * (1 - t) : 1 - t)
  }
}

export function somar(...partes: readonly Altura[]): Altura {
  return (x, y) => {
    let soma = 0
    for (const parte of partes) soma += parte(x, y)
    return soma
  }
}

/** A pele frouxa: ondas largas e rasas, que quebram o brilho liso de plástico. */
export function frouxa(sem: number, alto = 1.2): Altura {
  return (x, y) => ruido(x * 0.12 + sem * 1.3, y * 0.12) * alto + ruido(x * 0.31, y * 0.31 + sem) * alto * 0.22
}

/** O afundado de quem senta: o meio, o raio e o fundo (px). */
export function afundado(x0: number, y0: number, raio: number, fundo: number): Altura {
  return (x, y) => {
    const q = ((x - x0) * (x - x0) + (y - y0) * (y - y0)) / (raio * raio)
    return q > 7 ? 0 : -fundo * Math.exp(-q)
  }
}

// ---------- a costura ----------

/** O vivo: o cordão que fecha a almofada na beira, com o sulco da costura logo para dentro dele. */
export function vivo(forma: Forma, recuo = 1.5): Risco {
  return (px, py, s, escala) => {
    const d = forma.d(px, py)
    if (d < -recuo - 1.4) return
    s[3] += 0.1 * traco(d + recuo * 0.5, recuo * 0.4, escala) - 0.24 * traco(d + recuo + 0.2, 0.42, escala)
  }
}

/** Os pontos miúdos ao longo do vivo, um dedo para dentro: só se veem de perto. */
function pontinhos(forma: Forma, a: number, b: number): Risco {
  return (px, py, s, escala) => {
    if (escala < 1.5) return
    const d = forma.d(px, py) + 3
    if (d > 0.8 || d < -0.8) return
    const ao = (Math.abs(px) * b > Math.abs(py) * a ? py : px) / 1.7
    if (ao - Math.floor(ao) < 0.56) s[3] += 0.17 * traco(d, 0.26, escala)
  }
}

/** O arremate do punho: o cordão que contorna a frente do braço rente à beira, e some subindo pelos lados. */
function arremateDoPunho(m: number, l: number): Risco {
  const r = m - 1.5
  return (px, py, s, escala) => {
    const dy = py - (l - m)
    if (dy < -2.4) return
    const d = (dy > 0 ? Math.sqrt(px * px + dy * dy) : Math.abs(px)) - r
    const some = dy > 0 ? 1 : 1 + dy / 2.4
    s[3] += some * (0.12 * traco(d - 0.8, 0.42, escala) - 0.28 * traco(d, 0.42, escala))
  }
}

// ---------- o braço, o assento e o encosto ----------

const SOMBRA_DO_BRACO: Projecao = { dist: 2.6, forca: 0.4, suave: 1.5 }
const SOMBRA_DO_ENCOSTO: Projecao = { dist: 3.8, forca: 0.44, suave: 2 }

interface Braco extends Lugar {
  /** Meia grossura e meio comprimento (px); sem giro, a frente do braço é o lado de baixo. */
  readonly m: number
  readonly l: number
  readonly tons: Tons
  readonly sem: number
  readonly riscos?: readonly Risco[]
}

/** O alto do rolo do braço. */
const ALTO_DO_BRACO = 0.78

/** As dobras do couro no rolo: três, cada uma de um lado, nenhuma igual à do outro braço. */
function dobrasDoBraco(m: number, l: number, sem: number): Altura {
  const dobras = Array.from({ length: 3 }, (_, i): Altura => {
    const lado = hash(i, sem, 61) < 0.5 ? -1 : 1
    const y = l * (-0.52 + 0.44 * i + 0.24 * (hash(i, sem, 62) - 0.5))
    return prega([lado * m, y], [-lado * m * (0.1 + 0.6 * hash(i, sem, 63)), y + l * 0.1 * (hash(i, sem, 64) - 0.3)], 0.9, 0.3 + 0.35 * hash(i, sem, 65), true)
  })
  return somar(...dobras)
}

/** O braço: um rolo grosso, com o arremate do punho e as dobras onde o cotovelo encosta. */
export function porBraco(c: ContextoDoMovel, cena: Cena, q: Braco): void {
  const { m, l, sem } = q
  const rolo = roloDePe(m, l)
  const alto = m * ALTO_DO_BRACO
  const altura = somar(recheio(rolo.norma, alto), frouxa(sem, 0.7), dobrasDoBraco(m, l, sem))
  estofar(c, porNoLugar(c, cena, q), q, rolo.forma, { tons: q.tons, altura, topo: alto, sem, riscos: [arremateDoPunho(m, l), ...(q.riscos ?? [])] }, { projeta: SOMBRA_DO_BRACO })
}

interface Assento extends Lugar {
  readonly a: number
  readonly b: number
  readonly alto: number
  readonly tons: Tons
  readonly sem: number
  readonly quina?: Quina
  readonly amassa?: Altura
  readonly riscos?: readonly Risco[]
}

/** As pregas curtas que saem das quatro quinas de uma almofada cheia, cada uma do tamanho que o sorteio der. */
function pregasDasQuinas(a: number, b: number, sem: number): Altura {
  const pregas: Altura[] = []
  for (const [i, [sx, sy]] of ([[-1, -1], [1, -1], [1, 1], [-1, 1]] as const).entries()) {
    const longo = 0.32 + 0.26 * hash(i, sem, 41)
    const torto = 0.24 * (hash(i, sem, 42) - 0.5)
    pregas.push(prega([sx * a * 0.9, sy * b * 0.9], [sx * a * (0.9 - longo + torto), sy * b * (0.9 - longo - torto)], 0.95, 0.9))
  }
  return somar(...pregas)
}

/** Os vincos que o couro guarda de quem senta: um a três, da metade da almofada para a frente, cada um no rumo dele. */
function vincosDeQuemSenta(a: number, b: number, sem: number): Altura {
  const quantos = 1 + Math.floor(hash(0, sem, 46) * 2.99)
  const vincos = Array.from({ length: quantos }, (_, i): Altura => {
    const x = a * (((i + 0.2 + 0.6 * hash(i, sem, 43)) / quantos) * 1.3 - 0.65)
    const y = b * (0.05 + 0.35 * hash(i, sem, 44))
    const longe = b * (0.5 + 0.3 * hash(i, sem, 47))
    return prega([x, y], [x + a * 0.7 * (hash(i, sem, 48) - 0.5), Math.min(b * 0.92, y + longe)], 2, 0.3 + 0.35 * hash(i, sem, 45), true)
  })
  return somar(...vincos)
}

/** A almofada do assento: estufada, com o vivo em volta e as pregas nas quinas. Devolve o alto dela, para o que vai em cima. */
export function porAssento(c: ContextoDoMovel, cena: Cena, q: Assento): Altura {
  const { a, b, alto, sem } = q
  const almofada = cheio(a, b, q.quina ?? 6)
  // O contorno é firme, mas o morro é redondo: as quinas murcham antes do meio dos lados, como em toda almofada cheia.
  const altura = somar(recheio(cheio(a, b, 4).norma, alto), frouxa(sem, 0.8), pregasDasQuinas(a, b, sem), vincosDeQuemSenta(a, b, sem), q.amassa ?? (() => 0))
  estofar(c, porNoLugar(c, cena, q), q, almofada.forma, { tons: q.tons, altura, topo: alto, sem, base: 0.53, riscos: [vivo(almofada.forma), pontinhos(almofada.forma, a, b), ...(q.riscos ?? [])] }, { projeta: { dist: 0.9, forca: 0.3, suave: 0.8 } })
  return altura
}

interface Encosto {
  /** O arco do encosto: o centro, o raio da linha do meio e o rumo do meio dele. */
  readonly arco: NoArco
  /** Quantos gomos, quanto cada um abre (rad) e a meia grossura (px). */
  readonly gomos: number
  readonly passo: number
  readonly m: number
  readonly tons: Tons
  readonly sem: number
  /** O que se risca em cada gomo, pelo número dele. */
  readonly riscos?: (i: number) => readonly Risco[]
}

const ALTO_DO_GOMO = 0.8
const NA_ORIGEM: Lugar = { x: 0, y: 0, ang: 0 }

/** O encosto em arco, de gomos costurados. A sombra dele no assento é uma só: se cada gomo fizesse a sua, liam como telhas. */
export function porEncosto(c: ContextoDoMovel, cena: Cena, { arco, gomos, passo, m, tons, sem, riscos }: Encosto): void {
  const por = porNoLugar(c, cena, NA_ORIGEM)
  const inteiro = cheioNoArco(arco, (gomos * passo * arco.r) / 2, m, 8)
  por(inteiro.forma, liso(tons.escada[0]), { tabua: 0, bisel: 0, contorno: 0, semente: sem, projeta: SOMBRA_DO_ENCOSTO })
  for (let i = 0; i < gomos; i += 1) {
    const gomo = cheioNoArco({ ...arco, ang: arco.ang + (i - (gomos - 1) / 2) * passo }, (passo * arco.r) / 2 + 0.15, m, 4)
    const alto = m * ALTO_DO_GOMO
    estofar(c, por, NA_ORIGEM, gomo.forma, { tons, altura: somar(recheio(gomo.norma, alto), frouxa(sem + i * 7, 0.9)), topo: alto, sem: sem + i, riscos: riscos?.(i) })
  }
}

// ---------- o capitonê ----------

/**
 * O trilho do estofado inteiriço em U: a meia largura do pedaço reto de trás, o raio das duas quinas, a altura do meio
 * delas, onde o braço acaba e a meia grossura (px).
 */
export interface Trilho {
  readonly reto: number
  readonly r: number
  readonly cy: number
  readonly ate: number
  readonly m: number
}

/** Onde um ponto está no trilho: quanto se andou do meio das costas até ele e quanto ele está para fora da linha do meio. */
interface NoTrilho {
  ao: number
  fora: number
}
const NO_TRILHO: NoTrilho = { ao: 0, fora: 0 }

function medirNoTrilho({ reto, r, cy }: Trilho, x: number, y: number): NoTrilho {
  const dx = Math.abs(x) - reto
  if (y >= cy) {
    NO_TRILHO.ao = reto + (Math.PI / 2) * r + y - cy
    NO_TRILHO.fora = dx - r
  } else if (dx <= 0) {
    NO_TRILHO.ao = reto + dx
    NO_TRILHO.fora = cy - r - y
  } else {
    NO_TRILHO.ao = reto + Math.atan2(dx, cy - y) * r
    NO_TRILHO.fora = Math.sqrt(dx * dx + (cy - y) * (cy - y)) - r
  }
  return NO_TRILHO
}

/** O comprimento de meio trilho, do meio das costas à ponta do braço. */
const meioTrilho = ({ reto, r, cy, ate }: Trilho): number => reto + (Math.PI / 2) * r + ate - cy

/** O ponto do trilho a `ao` px do meio das costas (com lado) e `fora` px para fora. */
function pontoDoTrilho({ reto, r, cy }: Trilho, ao: number, fora: number): Ponto {
  const lado = ao < 0 ? -1 : 1
  const andou = Math.abs(ao)
  const naQuina = (andou - reto) / r
  if (naQuina <= 0) return [lado * andou, cy - r - fora]
  if (naQuina >= Math.PI / 2) return [lado * (reto + r + fora), cy + (naQuina - Math.PI / 2) * r]
  return [lado * (reto + (r + fora) * Math.sin(naQuina)), cy - (r + fora) * Math.cos(naQuina)]
}

function formaDoTrilho(t: Trilho): Cheio {
  const fim = meioTrilho(t)
  const longe = (x: number, y: number): number => {
    const p = medirNoTrilho(t, x, y)
    const passa = p.ao - fim
    return passa > 0 ? Math.sqrt(passa * passa + p.fora * p.fora) : Math.abs(p.fora)
  }
  const largo = t.reto + t.r + t.m
  return { norma: (x, y) => longe(x, y) / t.m, forma: { b: [-largo, t.cy - t.r - t.m, largo, t.ate + t.m], d: (x, y) => longe(x, y) - t.m } }
}

/** O botão fica um pouco para dentro da linha do meio; as pregas do capitonê: a meia largura e o fundo (px). */
const LINHA_DOS_BOTOES = -0.12
const PREGA_LARGA = 0.85
const PREGA_FUNDA = 1.5
const ESTUFA_DO_LOSANGO = 1.1
/** De uma tacha à outra, na volta do punho (rad). */
const PASSO_DAS_TACHAS = 0.51

/**
 * O encosto e os braços num rolo só, de capitonê: uma fila de botões, de cada um uma prega que vai para fora por cima do
 * rolo e duas que descem em V para o assento. É o desenho de losangos do estofado inglês visto do alto. Na frente de cada
 * braço, a meia volta de tachas de latão que arremata o punho.
 */
export function porCapitone(c: ContextoDoMovel, cena: Cena, t: Trilho, tons: Tons, passo: number, sem: number): void {
  const inteiro = formaDoTrilho(t)
  const fim = meioTrilho(t)
  const casas = Math.max(3, Math.round((fim * 2) / passo))
  const p = (fim * 2) / casas
  const { m } = t
  const alto = m * 0.82
  const yb = m * LINHA_DOS_BOTOES
  // Os botões caem em `ao` = (i + 1/2) p a partir da ponta esquerda; pela simetria, a fase é a mesma dos dois lados.
  const fase = casas % 2 === 0 ? p / 2 : 0
  const [vx, vy] = [p / 2, -m - yb]
  const l2 = vx * vx + vy * vy
  const altura: Altura = (x, y) => {
    const k = Math.min(0.985, inteiro.norma(x, y))
    let h = alto * Math.sqrt(1 - k * k * Math.sqrt(k))
    const { ao, fora } = medirNoTrilho(t, x, y)
    if (ao > fim) return h
    const doBotao = ao - fase
    const ds = Math.abs(doBotao - Math.round(doBotao / p) * p)
    const dv = fora - yb
    let longe: number
    if (dv >= 0) longe = ds
    else {
      const g = Math.min(1, Math.max(0, (ds * vx + dv * vy) / l2))
      longe = Math.hypot(ds - vx * g, dv - vy * g)
    }
    const q = longe / PREGA_LARGA
    h += ESTUFA_DO_LOSANGO * (1 - Math.exp((-longe * longe) / 5)) - (q > 2.6 ? 0 : PREGA_FUNDA * Math.exp(-q * q))
    const dd = ds * ds + dv * dv
    return dd > 14 ? h : h - 1.5 * Math.exp(-dd / 2)
  }
  const por = porNoLugar(c, cena, NA_ORIGEM)
  estofar(c, por, NA_ORIGEM, inteiro.forma, { tons, altura: somar(altura, frouxa(sem, 0.5)), topo: alto, sem }, { projeta: SOMBRA_DO_BRACO })
  for (let i = 0; i < casas; i += 1) {
    const ao = (i - (casas - 1) / 2) * p
    if (Math.abs(ao) > fim - 1.5) continue
    const [x, y] = pontoDoTrilho(t, ao, yb)
    por(elipse(x, y, 0.95, 0.95), liso(tons.escada[2]), { tabua: 0, bisel: 0.7, contorno: 0.24, semente: sem + 20 + i })
  }
  for (const lado of [-1, 1]) {
    for (let i = -2; i <= 2; i += 1) {
      const g = Math.PI / 2 + i * PASSO_DAS_TACHAS
      por(elipse(lado * (t.reto + t.r) + m * 0.78 * Math.cos(g), t.ate + m * 0.78 * Math.sin(g), 0.74, 0.74), liso(LATAO), { tabua: 0, bisel: 0.6, contorno: 0.24, semente: sem + 60 + i })
    }
  }
}

// ---------- a almofada quadrada ----------

/** O contorno da almofada solta: os lados afundam `funda` px no meio e as quatro quinas saem em bico. */
export function quadroDeBicos(a: number, funda: number): Forma {
  const a2 = a * a
  return {
    b: [-a, -a, a, a],
    d(x, y) {
      const [ax, ay] = [Math.abs(x), Math.abs(y)]
      const ladoX = ax - a + funda * (1 - (ay * ay) / a2)
      const ladoY = ay - a + funda * (1 - (ax * ax) / a2)
      // A ponta do bico é costurada, não é faca: perto da diagonal os dois lados se juntam macios.
      const perto = Math.max(0, 1.8 - Math.abs(ladoX - ladoY))
      return Math.max(ladoX, ladoY) + (perto * perto) / 7.2
    },
  }
}

export interface AlmofadaSolta extends Lugar {
  /** O meio lado (px), até o bico. */
  readonly a: number
  readonly tons: Tons
  readonly sem: number
  readonly projeta?: Projecao
  /** O que amassa o recheio além do botão: o livro em cima. */
  readonly amassa?: Altura
  /** Sem botão, a almofada é lisa. */
  readonly botao?: Rgb
}

/** O fio do pano por cima do recheio: a trama miúda e a mancha do uso. */
export function trama(sem: number): Risco {
  return (px, py, s, escala) => {
    s[3] += ruido(px * 0.5 + sem, py * 0.5) * 0.05
    if (escala > 1.5) s[3] += (((Math.floor(px * 1.3) + Math.floor(py * 1.3)) & 1) === 0 ? 0.012 : -0.012) + ruido(px * 1.7, py * 1.7 + sem) * 0.03
  }
}

/** A almofada de pano: fofa no meio, fina nas quinas, com o botão, as quatro pregas e o vivo na beira. */
export function porAlmofada(c: ContextoDoMovel, cena: Cena, q: AlmofadaSolta): void {
  const { a, tons, sem } = q
  const funda = a * 0.11
  const forma = quadroDeBicos(a, funda)
  const alto = a * 0.52
  const bicos = [[-1, -1], [1, -1], [1, 1], [-1, 1]] as const
  const doBotao = q.botao === undefined ? [] : [afundado(0, 0, a * 0.26, a * 0.17), ...bicos.map(([sx, sy], i): Altura => prega([0, 0], [sx * a * (0.62 + 0.1 * (i % 2)), sy * a * (0.66 - 0.08 * (i % 2))], a * 0.075, a * 0.15))]
  const morro: Altura = (x, y) => {
    const u = Math.min(0.985, Math.abs(x) / (a - funda * (1 - (y * y) / (a * a))))
    const v = Math.min(0.985, Math.abs(y) / (a - funda * (1 - (x * x) / (a * a))))
    return alto * Math.sqrt((1 - u * u) * (1 - v * v))
  }
  const altura = somar(morro, frouxa(sem, a * 0.07), ...doBotao, q.amassa ?? (() => 0))
  const por = porNoLugar(c, cena, q)
  estofar(c, por, q, forma, { tons, altura, topo: alto, sem, base: 0.54, lustre: 0.05, riscos: [trama(sem), vivo(forma, a * 0.1)] }, { projeta: q.projeta, contorno: 0.18 })
  if (q.botao !== undefined) por(elipse(0, 0, a * 0.095, a * 0.095), liso(q.botao), { tabua: 0, bisel: a * 0.07, contorno: 0.18, semente: sem + 1, projeta: { dist: 0.5, forca: 0.3, suave: 0.5 } })
}

// ---------- o velho: o ralado, o rasgo e o remendo ----------

/** O tamanho da placa entre as fendas do couro seco (px). */
const PLACA = 2.1

/** O couro ralado onde o corpo encosta (`onde`, de 0 a 1): manchas secas e claras, sem linha certa, e nelas a rede miúda de fendas. */
export function ralado(onde: Altura, cor: Rgb, sem: number, forca = 0.6): Risco {
  return (px, py, s, escala) => {
    const k = onde(px, py)
    if (k <= 0) return
    const quanto = (ruido(px * 0.2 + sem, py * 0.2) + 0.5 * ruido(px * 0.75, py * 0.75 + sem) + 0.1) * 2.6
    if (quanto <= 0) return
    const seco = k * Math.min(1, quanto)
    tingir(s, cor, forca * seco)
    if (escala < 1.5) return
    const [u, v] = [px / PLACA, py / PLACA]
    const [i0, j0] = [Math.floor(u), Math.floor(v)]
    let [perto, segundo] = [9, 9]
    for (let j = j0 - 1; j <= j0 + 1; j += 1) {
      for (let i = i0 - 1; i <= i0 + 1; i += 1) {
        const d = Math.hypot(i + hash(i, j, sem) - u, j + hash(j, i, sem + 1) - v)
        if (d < perto) [perto, segundo] = [d, perto]
        else if (d < segundo) segundo = d
      }
    }
    s[3] -= 0.34 * Math.min(1, seco * 1.6) * traco((segundo - perto) * PLACA * 0.5, 0.16, escala)
  }
}

interface Rasgo extends Lugar {
  /** Meio comprimento e meia abertura (px). */
  readonly a: number
  readonly b: number
  readonly tons: Tons
  readonly sem: number
}

/** O avesso cru do couro, que aparece na beira do rasgo. */
const AVESSO: Rgb = [0xae, 0x8a, 0x64]
const PONTAS_DA_BEIRA = 9
/** Quanto a estopa fica para dentro da beira: do lado da luz sobra o vão escuro, que é a sombra do couro em cima dela. */
const FUNDO_DO_RASGO = 0.95

/** Os fios da estopa: riscos curtos, cada chumaço penteado para um lado. */
function fios(sem: number): Risco {
  return (px, py, s, escala) => {
    if (escala < 1.5) return
    const ang = 5 * ruido(px * 0.26 + sem, py * 0.26)
    s[3] += 0.09 * Math.sin((px * Math.cos(ang) + py * Math.sin(ang)) * 4.6 + 5 * ruido(px * 0.7, py * 0.7 + sem))
  }
}

type Bola = readonly [x: number, y: number, r: number]

/** Chumaços de estopa, encostados um no outro: a forma e o alto de cada ponto. */
function chumacos(bolas: readonly Bola[], sem: number): { readonly forma: Forma; readonly altura: Altura } {
  const xs = bolas.flatMap(([x, , r]) => [x - r - 1, x + r + 1])
  const ys = bolas.flatMap(([, y, r]) => [y - r - 1, y + r + 1])
  return {
    forma: {
      b: [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)],
      d: (x, y) => bolas.reduce((menor, [bx, by, r]) => Math.min(menor, Math.hypot(x - bx, y - by) - r), Infinity) + ruido(x * 0.9 + sem, y * 0.9) * 0.7,
    },
    altura: (x, y) => 0.6 * Math.sqrt(bolas.reduce((h, [bx, by, r]) => Math.max(h, r * r - (x - bx) * (x - bx) - (y - by) * (y - by)), 0)) + ruido(x * 0.7 + sem, y * 0.7) * 0.9,
  }
}

/** O rasgo: um corte de beira torta com duas línguas de couro viradas, a estopa estufando lá dentro e um chumaço já do lado de fora. */
export function porRasgo(c: ContextoDoMovel, cena: Cena, q: Rasgo): void {
  const { a, b, sem, tons } = q
  const por = porNoLugar(c, cena, q)
  const abre = (t: number): number => Math.sin(Math.PI * Math.min(0.99, Math.max(0.01, t)))
  const beira = (lado: 1 | -1, folga: number): Ponto[] =>
    Array.from({ length: PONTAS_DA_BEIRA + 1 }, (_, i): Ponto => {
      const t = i / PONTAS_DA_BEIRA
      return [-a + 2 * a * t + 1.3 * (hash(i, sem + lado, 70) - 0.5), lado * (abre(t) * b * (0.66 + 0.52 * hash(i, sem + lado, 71)) + folga * Math.min(1, abre(t) * 3))]
    })
  const buraco = (folga: number): Forma => poligono([...beira(-1, folga), ...beira(1, folga).reverse()])
  por(buraco(0.65), liso(misturar(AVESSO, tons.escada[3], 0.35)), { tabua: 0, bisel: 0.5, contorno: 0.14, semente: sem + 1 })
  por(buraco(0), liso(tons.escada[0]), { tabua: 0, bisel: 0, contorno: 0.1, semente: sem + 2 })
  const quantos = Math.max(4, Math.round(a / (b * 0.6)))
  const dentro = chumacos(
    Array.from({ length: quantos }, (_, i): Bola => [-a + (2 * a * (i + 0.5)) / quantos, b * 0.5 * (hash(i, sem, 72) - 0.5), b * (0.86 + 0.3 * hash(i, sem, 73))]),
    sem,
  )
  const luz = luzNaCoisa(c.giro, q.ang)
  const [vao, fx, fy] = [buraco(-0.2), -luz[0] * FUNDO_DO_RASGO, -luz[1] * FUNDO_DO_RASGO]
  const daEstopa = { tons: ESTOPA, topo: b * 0.8, base: 0.54, lustre: 0, riscos: [fios(sem)] }
  estofar(c, por, q, { b: vao.b, d: (x, y) => Math.max(vao.d(x, y), vao.d(x - fx, y - fy), dentro.forma.d(x, y)) }, { ...daEstopa, altura: dentro.altura, sem: sem + 3 }, { contorno: 0.12 })
  for (const [lado, t] of [[-1, 0.33], [1, 0.72]] as const) {
    const [x, y] = [-a + 2 * a * t, lado * abre(t) * b * 0.92]
    por(poligono([[x - b * 0.66, y], [x + b * 0.5, y - lado * 0.2], [x + b * 0.34 * lado, y + lado * b * 0.86]]), liso(AVESSO), { tabua: 0, bisel: 0.6, contorno: 0.18, semente: sem + 5 + lado, projeta: { dist: 0.7, forca: 0.36, suave: 0.6 } })
  }
  const fora = chumacos([[-a * 0.2, b * 1.02, b * 0.52], [-a * 0.2 + b * 0.62, b * 1.2, b * 0.42], [-a * 0.2 + b * 0.16, b * 1.5, b * 0.34]], sem + 9)
  estofar(c, por, q, fora.forma, { ...daEstopa, topo: b * 0.4, altura: fora.altura, sem: sem + 10 }, { contorno: 0.14, projeta: { dist: 1, forca: 0.38, suave: 0.7 } })
}

interface Remendo extends Lugar {
  readonly a: number
  readonly b: number
  readonly sem: number
  /** O alto do que está embaixo, no referencial do móvel: o remendo acompanha o morro. */
  readonly sobre: Altura
}

/** O remendo de pano grosso: um quadrado torto, preso com pontos largos que passam por cima da beira. */
export function porRemendo(c: ContextoDoMovel, cena: Cena, q: Remendo): void {
  const { a, b, sem } = q
  const por = porNoLugar(c, cena, q)
  const torto = (i: number): number => 1.1 * (hash(i, sem, 81) - 0.5)
  const quinas: readonly Ponto[] = [[-a + torto(0), -b + torto(1)], [a + torto(2), -b + torto(3)], [a + torto(4), b + torto(5)], [-a + torto(6), b + torto(7)]]
  const forma = poligono(quinas)
  const [co, si] = [Math.cos(q.ang), Math.sin(q.ang)]
  const altura: Altura = (px, py) => q.sobre(q.x + px * co - py * si, q.y + px * si + py * co) + Math.min(0.8, Math.max(0, -forma.d(px, py)) * 0.7)
  estofar(c, por, q, forma, { tons: REMENDO, altura, topo: 5, sem, base: 0.6, lustre: 0.05, riscos: [trama(sem)] }, { contorno: 0.16, projeta: { dist: 0.7, forca: 0.3, suave: 0.5 } })
  quinas.forEach(([x0, y0], i) => {
    const [x1, y1] = quinas[(i + 1) % 4]
    const l = Math.hypot(x1 - x0, y1 - y0)
    const [nx, ny] = [(y1 - y0) / l, -(x1 - x0) / l]
    const pontos = Math.max(2, Math.round(l / 2.6))
    for (let j = 0; j < pontos; j += 1) {
      const t = (j + 0.5) / pontos
      const [x, y] = [x0 + (x1 - x0) * t, y0 + (y1 - y0) * t]
      const deita = 0.3 * (hash(j, sem + i, 82) - 0.5)
      por(capsula(x - nx * 0.75 - ny * deita, y - ny * 0.75 + nx * deita, x + nx * 0.7 + ny * deita, y + ny * 0.7 - nx * deita, 0.32), liso(LINHA_DO_REMENDO), { tabua: 0, bisel: 0.3, contorno: 0.12, semente: sem + 30 + j, projeta: { dist: 0.4, forca: 0.3, suave: 0.4 } })
    }
  })
}

// ---------- o livro esquecido ----------

/** Meia página (px) e a volta que ela dá perto da dobra. */
const PAGINA = { x: 8.1, y: 6 } as const
const VOLTA_DA_PAGINA = 1.05

/** O livro aberto largado no assento: a capa por baixo, as duas páginas com as linhas do texto, a dobra e a fita. */
export function porLivroLargado(c: ContextoDoMovel, cena: Cena, lugar: Lugar, capa: Rgb, sem: number): void {
  const por = porNoLugar(c, cena, lugar)
  const luz = luzNaCoisa(c.giro, lugar.ang)
  const { x: fx, y: fy } = PAGINA
  por(caixa(-fx - 1, -fy - 0.9, fx + 1, fy + 0.9, 0.9), liso(capa), { tabua: 0, bisel: 0.5, contorno: 0.22, semente: sem, projeta: { dist: 1.8, forca: 0.46, suave: 1.1 } })
  por(caixa(-fx - 0.35, -fy, fx + 0.5, fy, 0.4), liso(PAPEL_FUNDO), { tabua: 0, bisel: 0, contorno: 0.16, semente: sem + 1 })
  const linhas = [escrita({ x0: -fx + 1.3, y0: -fy + 1.8, x1: -1.9, linhas: 5, passo: 2.05, sem, ultima: 0.8, m: 0.4 }), escrita({ x0: 2, y0: -fy + 1.8, x1: fx - 1.3, linhas: 5, passo: 2.05, sem: sem + 2, ultima: 0.5, m: 0.4 })]
  por(caixa(-fx, -fy, fx, fy, 0.5), liso(PAPEL), {
    tabua: 0,
    bisel: 0,
    contorno: 0.14,
    semente: sem + 2,
    projeta: { dist: 0.5, forca: 0.26, suave: 0.4 },
    textura: noLugar(lugar, (px, py, s, escala) => {
      const longe = Math.abs(px)
      const sobe = VOLTA_DA_PAGINA * Math.exp(-longe / 1.8) - 0.03 * longe
      s[3] = Math.min(LUZ_MAXIMA_DO_PAPEL, ruido(px * 0.2 + sem, py * 0.2) * 0.07 + claridade(luz, px < 0 ? -sobe : sobe, 0))
      for (const r of linhas) r(px, py, s, escala)
      tingir(s, PAPEL_FUNDO, 0.7 * Math.exp(-longe / 2))
      s[3] -= 0.44 * Math.exp(-longe * longe) + 0.12 * Math.exp(-longe / 2.4)
    }),
  })
  por(tira([[0.2, -fy + 0.6], [0.35, -1], [0.5, 3], [0.3, fy + 0.4], [1.5, fy + 2.8]], 0.5), liso(VERMELHO_DA_FITA), { tabua: 0, bisel: 0.4, contorno: 0.18, semente: sem + 3, projeta: { dist: 0.6, forca: 0.3, suave: 0.5 } })
}
