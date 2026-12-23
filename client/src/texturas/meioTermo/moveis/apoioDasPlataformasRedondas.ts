/**
 * APOIO DAS PLATAFORMAS REDONDAS (22/12/2026, família "Plataformas e fonte redondas" do item 16 do goal): o que a plataforma
 * de anéis, a plataforma alta, o rosto em relevo e a fonte em trevo dividem: o quadro da TELA, o anel de pedras em cunha, a
 * pedra medida num ponto, a face do degrau, o musgo das juntas, a hera que sobe e o manto de neve.
 *
 * Tudo é desenhado NA TELA e devolvido ao objeto (`desenharNaTela`): a luz e o lado em que a face de um degrau aparece são os
 * da tela em qualquer giro, e quem gira é a planta (a boca, a fatia que caiu, a touceira).
 *
 * As pedras são as da ruína (`apoioDaRuinaDePedra.ts`): tampo quase de nível, chanfro em plano, fio claro na quina da luz.
 * Aqui elas não são uma peça cada: o anel inteiro sai de UMA textura, que mede a pedra em que o ponto caiu. Uma peça por
 * pedra custava uma passada por cima da outra, e a plataforma de oito casas passava do orçamento.
 */
import { hash, type Rgb } from '../../ruido'
import { emGrade, type Campo } from '../../../carimbos/pintados/_chaoSujo'
import { folhasDaHaste, haste, porHaste, porHera, tonsDaHera, VERDE_DA_HERA, type FolhaDeHera } from '../../../carimbos/pintados/_hera'
import type { ContextoDoCarimbo } from '../../../carimbos/pintados/pintura'
import type { Caixa, Forma, Ponto } from './formas'
import { contato, ruido, type Cena } from './motor'
import type { ContextoDoMovel } from './contexto'
import { distanciaAoTraco, liso, luzNaCoisa, tingir, type Risco } from './apoioDosLivrosEPapeis'
import { racha } from './apoioDaRuinaDePedra'
import { mancha } from './apoioDosCaixotes'
import type { TonsDaPedra } from './pedraPartida'
import { limitar, vezes } from './apoioDosArcosDePedra'
import { semEstourar } from './apoioDosFardosSacosEVasos'
import { desgirarCena, quartosDoGiro } from './pipaDeitada'
import { TOM_DA_NEVE_NA_SOMBRA } from './bonecoDeNeve'

export const VOLTA = Math.PI * 2

// ---------- o que se mede uma vez ----------

/** Os dois ruídos da pedra: o tremido da mão que a cortou e a mancha larga. */
export interface RuidosDaPedra {
  readonly treme: Campo
  readonly nuvem: Campo
}

/** Folga da malha em volta da peça (px): quem lê a sombra um pouco para fora tem de achar chão. */
const FOLGA_DA_MALHA = 5

const comFolga = ([x0, y0, x1, y1]: Caixa): Caixa => [x0 - FOLGA_DA_MALHA, y0 - FOLGA_DA_MALHA, x1 + FOLGA_DA_MALHA, y1 + FOLGA_DA_MALHA]

/** Os ruídos numa malha: são lisos nesta escala, e contados em cada ponto eram metade do custo de assar. */
export function ruidosDaPedra(b: Caixa, sem: number): RuidosDaPedra {
  const caixa = comFolga(b)
  return { treme: emGrade(caixa, 1.8, (x, y) => ruido(x * 0.17 + sem, y * 0.17)).d, nuvem: emGrade(caixa, 5, (x, y) => ruido(x * 0.058 + sem, y * 0.058)).d }
}

/** Até onde da beira o motor quer a distância exata: a borda mole da sombra mais larga (px). */
const BEIRA_QUE_CONTA = 5

/**
 * A silhueta medida numa malha de `passo` px: a sombra e a quina perguntam por ela umas dez vezes por ponto. Longe da beira
 * o nó mais perto já responde; só junto dela os quatro em volta fazem a média.
 */
export function naMalha(f: Forma, passo = 1.25): Forma {
  const [x0, y0, x1, y1] = comFolga(f.b)
  const W = Math.ceil((x1 - x0) / passo) + 2
  const H = Math.ceil((y1 - y0) / passo) + 2
  const nos = new Float32Array(W * H)
  for (let j = 0, k = 0; j < H; j += 1) for (let i = 0; i < W; i += 1, k += 1) nos[k] = f.d(x0 + i * passo, y0 + j * passo)
  const longe = BEIRA_QUE_CONTA + 1.5 * passo
  return {
    b: f.b,
    d(x, y) {
      const gx = (x - x0) / passo
      const gy = (y - y0) / passo
      if (gx < 0 || gy < 0 || gx >= W - 1 || gy >= H - 1) return longe
      const i = Math.floor(gx)
      const j = Math.floor(gy)
      const k = j * W + i
      const no = nos[k]
      if (no > longe || no < -longe) return no
      const cima = no + (nos[k + 1] - no) * (gx - i)
      const baixo = nos[k + W] + (nos[k + W + 1] - nos[k + W]) * (gx - i)
      return cima + (baixo - cima) * (gy - j)
    },
  }
}

/** Uma racha: por onde ela corre, meia largura dela na boca (px) e a luz do lábio. */
export interface Racha {
  readonly pontos: readonly Ponto[]
  readonly m: number
  readonly labio: number
}

/** Até onde de uma racha ela ainda pinta, com a folga da malha grossa (px). */
const PERTO_DA_RACHA = 7

/** Várias rachas numa conta só: longe de todas, que é quase a peça inteira, basta ler uma malha grossa. */
export function rachar(rachas: readonly Racha[], luz: Ponto, tons: TonsDaPedra): Risco {
  const xs = rachas.flatMap((r) => r.pontos.map((p) => p[0]))
  const ys = rachas.flatMap((r) => r.pontos.map((p) => p[1]))
  const [x0, y0, x1, y1] = comFolga([Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)])
  const perto = emGrade([x0, y0, x1, y1], 4, (x, y) => Math.min(...rachas.map((r) => distanciaAoTraco(x, y, r.pontos)))).d
  const riscos = rachas.map((r) => racha(r.pontos, luz, tons, r.m, r.labio))
  return (x, y, s, escala) => {
    if (x < x0 || x > x1 || y < y0 || y > y1 || perto(x, y) > PERTO_DA_RACHA) return
    for (const risco of riscos) risco(x, y, s, escala)
  }
}

/** O grão da pedra: um ponto claro ou escuro aqui e ali. O do motor custa quatro contas por ponto, e aqui o tampo é grande. */
export function porGrao(s: Float32Array, x: number, y: number, sem: number): void {
  const qual = hash(Math.floor(x * 1.5), Math.floor(y * 1.5), sem)
  if (qual > 0.94) s[6] = -0.05
  else if (qual < 0.05) s[6] = 0.045
}

// ---------- a tela ----------

/** De onde vem a luz, na tela, em comprimento 1. */
const [DE_X, DE_Y] = luzNaCoisa(0, 0)
export const LUZ_X = DE_X / Math.hypot(DE_X, DE_Y)
export const LUZ_Y = DE_Y / Math.hypot(DE_X, DE_Y)

/** Quanto quem olha para (nx, ny) olha para a luz, de -1 a 1. */
export const virada = (nx: number, ny: number): number => nx * LUZ_X + ny * LUZ_Y

/**
 * Desenha a coisa como ela aparece na tela, com a pegada já girada, e devolve a cena ao objeto. `quartos` é o giro que a
 * planta tem de levar.
 */
export function desenharNaTela(c: ContextoDoMovel, cena: Cena, desenhar: (t: ContextoDoMovel, tela: Cena, quartos: number) => void): void {
  const q = quartosDoGiro(c.giro)
  if (q === 0) {
    desenhar(c, cena, 0)
    return
  }
  const tela: Cena = { partes: [], sombras: [] }
  desenhar(q % 2 === 1 ? { ...c, giro: 0, w: c.h, h: c.w, hw: c.hh, hh: c.hw } : { ...c, giro: 0 }, tela, q)
  cena.corDoPiso = tela.corDoPiso
  desgirarCena(tela, q, cena)
}

// ---------- o anel de pedras ----------

export interface PedraDoAnel {
  /** O tom dela a mais ou a menos, e o quanto puxa para o quente. */
  readonly tom: number
  readonly quente: number
  /** Para onde ela pende: o tom que ganha de um lado e perde do outro, ao longo do anel e de dentro para fora. */
  readonly pendeAoLongo: number
  readonly pendeParaFora: number
}

export interface Anel {
  readonly de: number
  readonly ate: number
  /** O ângulo de cada junta, em ordem; a última é a primeira mais uma volta. */
  readonly juntas: readonly number[]
  readonly pedras: readonly PedraDoAnel[]
  /** Quanto a quina de fora fica para trás da linha, em cada rumo (px): o torto da mão e o canto que saltou. */
  readonly entra: Float32Array
}

export interface PedidoDeAnel {
  readonly de: number
  readonly ate: number
  /** O comprimento de uma pedra no meio do anel (px). */
  readonly pedra: number
  readonly sem: number
  /** De 0 (nova) a 1 (gasta): quantos cantos saltaram e de que tamanho. */
  readonly gasto?: number
  /** O anel de dentro: nenhuma junta cai na linha da junta dele. */
  readonly vizinho?: Anel
  /** Quanto o tom de uma pedra foge do da outra. */
  readonly varia?: number
  /** O quarto de volta da coisa. */
  readonly quartos?: number
  /** O rumo de cada junta, em ordem, quando quem pede já sabe onde elas caem. */
  readonly rumos?: readonly number[]
}

/** Quanto a junta foge do lugar e a que distância da junta do anel vizinho ela para (frações da pedra). */
const FOGE = 0.17
const DESENCONTRO = 0.26
/** Em quantos rumos a quina de fora é guardada. */
const RUMOS = 1024

/**
 * O rumo de (x, y), de -PI a PI: o arco tangente em quatro termos. Erra menos de 0,0003 rad (um vigésimo de px na beira da
 * peça maior) e custa um terço da conta exata, que nestas peças roda uma vez por ponto.
 */
export function rumoDe(y: number, x: number): number {
  const ax = x < 0 ? -x : x
  const ay = y < 0 ? -y : y
  const deitado = ax >= ay
  const t = deitado ? ay / (ax || 1e-9) : ax / ay
  const q = t * t
  let a = t + t * q * (-0.327622764 + q * (0.15931422 - 0.0464964749 * q))
  if (!deitado) a = Math.PI / 2 - a
  if (x < 0) a = Math.PI - a
  return y < 0 ? -a : a
}

/** A volta mais curta entre dois ângulos, com sinal. */
function entreAngulos(a: number, b: number): number {
  const d = a - b
  return d - Math.round(d / VOLTA) * VOLTA
}

export function criarAnel({ de, ate, pedra, sem, gasto = 0, vizinho, varia = 0.34, quartos = 0, rumos }: PedidoDeAnel): Anel {
  const n = rumos?.length ?? Math.max(6, Math.round((VOLTA * (de + ate)) / 2 / pedra))
  const passo = VOLTA / n
  const h = (k: number, j: number): number => hash(k, sem + j, 4901)
  // Girada, a coisa leva as juntas junto: o anel de dentro já vem girado, e a conta é feita antes do giro.
  const giro = (quartos * Math.PI) / 2
  const comeca = h(0, 1) * passo
  const juntas = rumos !== undefined ? [...rumos] : Array.from({ length: n }, (_, k) => {
    const solta = comeca + (k + (h(k, 2) - 0.5) * 2 * FOGE) * passo
    let foge = 0
    for (const j of vizinho?.juntas ?? []) {
      const dela = entreAngulos(solta + giro, j)
      if (Math.abs(dela) < DESENCONTRO * passo) foge = Math.sign(dela || 1) * (DESENCONTRO * passo - Math.abs(dela))
    }
    return solta + foge + giro
  })
  juntas.push(juntas[0] + VOLTA)
  const pedras = Array.from({ length: n }, (_, k): PedraDoAnel => ({
    tom: (h(k, 3) - 0.5) * varia,
    quente: (h(k, 4) - 0.5) * 0.06,
    pendeAoLongo: (h(k, 5) - 0.5) * 0.24,
    pendeParaFora: (h(k, 6) - 0.5) * 0.24,
  }))
  const semQuina: Anel = { de, ate, juntas, pedras, entra: new Float32Array(0) }
  const entra = new Float32Array(RUMOS + 1)
  const salta = (k: number, j: number): number => (h(k, j) < 0.12 + 0.5 * gasto ? 3 + (3 + 3 * gasto) * h(k, j + 1) : 0.8 + 0.9 * h(k, j + 1))
  for (let i = 0; i <= RUMOS; i += 1) {
    const rumo = (i / RUMOS - 0.5) * VOLTA
    acharNoAnel(semQuina, rumo)
    const { k } = NO_ANEL
    const doCanto = Math.min(NO_ANEL.antes, NO_ANEL.depois) * ate
    const canto = salta(k, NO_ANEL.antes < NO_ANEL.depois ? 7 : 9)
    entra[i] = h(k, 11) * (0.9 + gasto) + (doCanto < canto ? (canto - doCanto) * 0.8 : 0) + (0.5 + 0.8 * gasto) * (0.5 + ruido(Math.cos(rumo) * ate * 0.16 + sem, Math.sin(rumo) * ate * 0.16))
  }
  return { ...semQuina, entra }
}

/** A pedra em que o rumo cai e quanto falta para as juntas dela (rad). */
export const NO_ANEL = { k: 0, antes: 0, depois: 0 }

export function acharNoAnel({ juntas }: Anel, rumo: number): void {
  const n = juntas.length - 1
  let a = rumo
  while (a < juntas[0]) a += VOLTA
  while (a >= juntas[n]) a -= VOLTA
  let k = Math.floor(((a - juntas[0]) / VOLTA) * n)
  k = k < 0 ? 0 : k >= n ? n - 1 : k
  while (k > 0 && a < juntas[k]) k -= 1
  while (k < n - 1 && a >= juntas[k + 1]) k += 1
  NO_ANEL.k = k
  NO_ANEL.antes = a - juntas[k]
  NO_ANEL.depois = juntas[k + 1] - a
}

/** Quanto a quina de fora do anel fica para trás da linha no rumo pedido (de -PI a PI), em px. */
export function quantoEntra({ entra }: Anel, rumo: number): number {
  const t = (rumo / VOLTA + 0.5) * RUMOS
  const i = t <= 0 ? 0 : t >= RUMOS ? RUMOS - 1 : Math.floor(t)
  return entra[i] + (entra[i + 1] - entra[i]) * (t - i)
}

// ---------- a pedra medida ----------

/** O ponto dentro de uma pedra: px até a beira mais perto, com o canto gasto, e quanto essa beira olha para a luz. */
export const PONTO = { beira: 0, virada: 0 }

/**
 * Mede o ponto numa pedra de quatro lados: `dentro` e `fora` correm no rumo (ux, uy), `antes` e `depois` de través, no
 * sentido em que o ângulo cresce. Lado que não tem beira entra com um número grande.
 */
export function medirPedra(dentro: number, fora: number, antes: number, depois: number, ux: number, uy: number, canto: number): void {
  const noRumo = dentro < fora ? dentro : fora
  const deTraves = antes < depois ? antes : depois
  const a = canto - noRumo
  const b = canto - deTraves
  PONTO.beira = a > 0 && b > 0 ? canto - Math.sqrt(a * a + b * b) : noRumo < deTraves ? noRumo : deTraves
  const doRumo = ux * LUZ_X + uy * LUZ_Y
  const doLado = ux * LUZ_Y - uy * LUZ_X
  PONTO.virada = noRumo < deTraves ? (dentro < fora ? -doRumo : doRumo) : antes < depois ? -doLado : doLado
}

export interface JeitoDaPedra {
  /** A largura do chanfro e meia junta (px). */
  readonly chanfro: number
  readonly junta: number
  /** O quanto a junta escurece (0 = as pedras não têm junta neste lado). */
  readonly escura: number
  /** A luz do fio da quina. */
  readonly fio: number
}

export const JEITO: JeitoDaPedra = { chanfro: 1.9, junta: 0.62, escura: 0.86, fio: 0.13 }
/** A largura do fio da quina (px). */
const FIO = 1

/** O tom do chanfro que olha `v` para a luz: a conta de `tomDoPlano`, resolvida para a queda da pedra talhada. */
export const tomDoChanfro = (v: number): number => -0.085 + 1.325 * v

/** O tom da pedra, como em `porTom` da ruína, sem laço: aqui ele roda uma vez por ponto de uma peça de oito casas. */
function noTom(s: Float32Array, tons: TonsDaPedra, t: number): void {
  const meio = tons[1]
  const ponta = t >= 0 ? tons[2] : tons[0]
  const k = Math.min(1.16, t >= 0 ? t : -t)
  s[0] = meio[0] + (ponta[0] - meio[0]) * k
  s[1] = meio[1] + (ponta[1] - meio[1]) * k
  s[2] = meio[2] + (ponta[2] - meio[2]) * k
}

/** Leva a textura ao tom da pedra medida em `PONTO`: o tampo em `t0`, o chanfro, o fio claro da quina e a junta. */
export function pintarPedra(s: Float32Array, tons: TonsDaPedra, junta: Rgb, t0: number, escala: number, j: JeitoDaPedra): void {
  const { beira } = PONTO
  const daQuina = beira - j.chanfro
  if (daQuina >= FIO) {
    noTom(s, tons, t0)
    return
  }
  const doLado = tomDoChanfro(PONTO.virada)
  noTom(s, tons, t0 + (doLado - t0) * limitar(0.5 - daQuina * escala, 0, 1))
  if (daQuina > 0) s[3] += j.fio * (doLado > 1 ? 1 : doLado < 0.3 ? 0.3 : doLado) * (1 - daQuina / FIO)
  tingir(s, junta, j.escura * limitar((j.junta - beira) * escala + 0.5, 0, 1))
  semEstourar(s)
}

const DA_FACE: [number, number, number] = [0, 0, 0]

/** A face a prumo de um degrau, `desce` de 0 (a quina) a 1 (o pé): escura, e menos onde olha para a luz. */
export function pintarFace(s: Float32Array, tons: TonsDaPedra, desce: number, v: number, k: number): void {
  if (k <= 0) return
  const t = limitar(0.52 - 0.52 * v + 0.3 * desce, 0, 1.25)
  for (let i = 0; i < 3; i += 1) DA_FACE[i] = (tons[1][i] + (tons[0][i] - tons[1][i]) * t) * (0.86 - 0.12 * t)
  tingir(s, DA_FACE, k)
}

/** A sombra que uma quina deixa cair, de 1 (junto dela) a 0: some mais depressa no fim. */
export const queda = (cai: number): number => (cai >= 1 ? 1 : cai * (0.62 + 0.38 * cai))

/** Escurece a cor já pintada, sem mexer na luz: a sombra de uma coisa na outra. */
export function sombrear(s: Float32Array, k: number): void {
  if (k <= 0) return
  s[0] *= 1 - k
  s[1] *= 1 - k
  s[2] *= 1 - 0.92 * k
}

// ---------- a terra e o musgo ----------

export const TERRA: Rgb = [0x7d, 0x73, 0x5f]
const MUSGO: Rgb = [0x6f, 0x7d, 0x4b]
const DO_MUSGO: [number, number, number] = [0, 0, 0]

/** Musgo na força `k` (0 a 1), em tufos: na beira dele é mais escuro. */
export function porMusgo(s: Float32Array, x: number, y: number, k: number): void {
  if (k <= 0) return
  const tufo = ruido(x * 0.42, y * 0.42) + 0.5 * ruido(x * 0.95 + 7, y * 0.95)
  for (let i = 0; i < 3; i += 1) DO_MUSGO[i] = MUSGO[i] * (1 + 0.62 * tufo - 0.2 * limitar(1.6 - 2 * k, 0, 1))
  tingir(s, DO_MUSGO, 0.92 * limitar(k * 1.8, 0, 1))
}

// ---------- a hera ----------

/** Uma touceira: de onde ela sai, para onde avança, meia largura da base, até onde vão as hastes e quantas são. */
export interface Touceira {
  readonly x: number
  readonly y: number
  readonly rumo: number
  readonly meia: number
  readonly alcance: number
  readonly hastes: number
  readonly deCima: number
  readonly sem: number
}

/** O comprimento da folha na base e na ponta da haste (px). */
const FOLHA_DA_HERA: readonly [number, number] = [7, 4.4]

/** A hera que agarrou a beira: a base escura, as hastes que avançam em leque e as folhas, das escuras para as claras. */
export function porTouceiras(t: ContextoDoMovel, tela: Cena, touceiras: readonly Touceira[]): void {
  const carimbo: ContextoDoCarimbo = { giro: 0, semente: 3, peca: t.peca, g: t.g }
  const pilha: { folha: FolhaDeHera; tom: number; nova: number }[] = []
  for (const q of touceiras) {
    const h = (i: number, k: number): number => hash(i + q.sem * 50, k, 4951)
    const [co, si] = [Math.cos(q.rumo), Math.sin(q.rumo)]
    const no = (ao: number, para: number): Ponto => [q.x - si * ao + co * para, q.y + co * ao + si * para]
    const base = naMalha(mancha(Array.from({ length: 12 }, (_, i): Ponto => {
      const a = (i / 12) * VOLTA
      return no(Math.cos(a) * q.meia * 0.74, 2 + Math.sin(a) * q.meia * (0.2 + 0.1 * h(i, 9)))
    })))
    tela.sombras.push(contato(base, 0.2))
    tela.partes.push(t.peca(base, { classe: 'folha', rgb: VERDE_DA_HERA.escada[0] }, { bisel: 0, contorno: 0, suave: 1, semente: 2, projeta: { dist: 2.6, forca: 0.36, suave: 1.8 } }))
    for (let i = 0; i < q.hastes; i += 1) {
      const ao = ((i + 0.5 + (h(i, 1) - 0.5) * 0.8) / q.hastes) * 2 - 1
      const [x, y] = no(ao * q.meia, 0)
      const rumo = q.rumo + ao * 0.85 + (h(i, 2) - 0.5) * 0.7
      const ramo = haste({ x, y, rumo, comprimento: q.alcance * (0.5 + 0.5 * h(i, 3)) * (1 - 0.35 * ao * ao), vira: (h(i, 4) - 0.5) * 1.1, treme: 0.7, numero: i + q.sem * 40 })
      porHaste(carimbo, tela, ramo, VERDE_DA_HERA.haste, 0.6, 5 + i)
      for (const { folha, ponta } of folhasDaHaste(ramo, { feitio: 'tres', vao: [3.6, 5], tamanho: FOLHA_DA_HERA, abre: 0.95, semente: i + q.sem * 40 })) {
        pilha.push({ folha, tom: 3 - 1.9 * ponta + 1.4 * ruido(folha.x * 0.09, folha.y * 0.09), nova: ponta > 0.8 ? 0.4 : 0 })
      }
    }
    for (let i = 0; i < q.deCima; i += 1) {
      const [x, y] = no((((i + h(i, 5)) / q.deCima) * 2 - 1) * q.meia * 0.94, (h(i, 6) - 0.4) * q.meia * 0.62)
      pilha.push({ folha: { feitio: 'tres', x, y, rumo: VOLTA * h(i, 7), comprimento: FOLHA_DA_HERA[0] * (0.86 + 0.4 * h(i, 8)), semente: 9000 + i + q.sem * 30 }, tom: 3.6 + 1.6 * h(i, 9) + 1.6 * ruido(x * 0.08, y * 0.08), nova: 0 })
    }
  }
  pilha.sort((a, b) => a.tom - b.tom)
  for (const { folha, tom, nova } of pilha) porHera(carimbo, tela, folha, tonsDaHera(VERDE_DA_HERA, Math.round(tom * 2) / 2, nova), { fio: 0.5, alto: 0 })
}

// ---------- a neve ----------

const ALTO_DA_NEVE: Rgb = [0xe2, 0xe8, 0xec]
const BEIRA_DA_NEVE: Rgb = [0xc9, 0xd4, 0xdf]

/**
 * O manto de neve sobre a pedra: `neve` diz quantos px o ponto está para dentro dela (negativo = sem neve). O campo é medido
 * uma vez numa malha, e o alto, a beira que cai e o fio azul do lado da sombra saem todos de uma peça só.
 */
export function porManto(t: ContextoDoMovel, tela: Cena, caixa: Caixa, neve: Campo, grossura: number, sem: number): void {
  const malha = emGrade(caixa, 1.5, (x, y) => -neve(x, y))
  const [cx, cy] = [-LUZ_X * grossura, -LUZ_Y * grossura]
  const forma: Forma = { b: [caixa[0], caixa[1], caixa[2] + cx, caixa[3] + cy], d: (x, y) => Math.min(malha.d(x, y), malha.d(x - cx * 0.5, y - cy * 0.5)) }
  tela.partes.push(
    t.peca(forma, liso(ALTO_DA_NEVE), {
      bisel: 0,
      contorno: 0.05,
      semente: sem,
      projeta: { dist: grossura * 0.9, forca: 0.36, suave: 1.1 },
      textura: (_u, _v, x, y, _p, s, escala) => {
        const d = malha.d(x, y)
        // Do lado da sombra a beira cai: antes do alto vem a faixa meio azul, e depois dela o fio da espessura.
        const caindo = limitar((malha.d(x + cx * 0.45, y + cy * 0.45) + grossura * 0.42) / (grossura * 0.5) + 0.5, 0, 1)
        tingir(s, BEIRA_DA_NEVE, caindo)
        s[3] += ruido(x * 0.09 + sem, y * 0.09 + 9.3) * 0.05 + ruido(x * 0.3, y * 0.3 + sem) * 0.03 - 0.012
        tingir(s, TOM_DA_NEVE_NA_SOMBRA, limitar(d * escala + 0.5, 0, 1))
      },
    }),
  )
}

/** O fundo das juntas: a sombra da pedra, bem mais escura. */
export const corDaJunta = (tons: TonsDaPedra): Rgb => vezes(tons[0], 0.62)
