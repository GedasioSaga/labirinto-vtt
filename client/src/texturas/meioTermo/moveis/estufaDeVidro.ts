/**
 * ESTUFA DE VIDRO (14/12/2026, as peças de torre militar em ruína): a casa de plantas, uma abóbada comprida de vidro
 * esverdeado num caixilho de ferro de 6 x 4 painéis, assentada numa base de tijolo escuro com um pilarete em cada quina.
 * Pelo vidro se veem os vultos das plantas, roxas e verdes, em dois canteiros com um corredor no meio, e as três
 * lâmpadas quentes do corredor. Dois painéis junto da cumeeira estão erguidos para entrar ar: por eles as folhas
 * aparecem nítidas, e de um deles já saiu um ramo. Um vidro que se perdeu foi trocado por chapa rebitada.
 *
 * VISTA DE CIMA, um nada de frente e um nada da esquerda, igual nas duas vistas (perfil `EM_PE`). A abóbada é de
 * verdade: cada ponto da tela é levado ao ângulo dele no arco, e de lá saem a altura (que entorta os arcos de ferro para
 * a direita), a luz (a fiada de trás da cumeeira é a mais clara, a da frente fica na sombra), a altura aparente de cada
 * fiada e o quanto o vidro espelha (quanto mais de lado, mais céu e menos planta). À esquerda sobra à vista, espremida,
 * a parede de vidro da ponta, com a porta de chapa e a soleira que corta o muro.
 *
 * COMO O VIDRO DEIXA VER: as folhas são uma lista só. O montador pinta a lista num mapa pequeno (`Jardim`), que o vidro
 * lê borrado e tingido; nos painéis abertos ou sem vidro as mesmas folhas entram como peças, nítidas, no mesmo lugar.
 *
 * Esticada, a estufa ganha ou perde colunas de painéis; as fiadas são sempre quatro. Material: `caixilho` (o ferro). O
 * vidro, o tijolo e as plantas têm cor própria. A versão quebrada está em `versoes/estufaDeVidroVersoes.ts`.
 */
import { hash, type Rgb } from '../../ruido'
import { batida, escorrido, FERRUGEM, luzDeTraves, sujar, tingir as tingirFerro, tonsDe, type EscalaDeTons } from './canhaoColossal'
import { barra, caixa, poligono, type Forma, type Ponto } from './formas'
import { contato, ruido, type Cena, type MaterialDaPeca, type OpcoesDaPeca, type Peca } from './motor'
import type { ContextoDoMovel, MontarMovel } from './contexto'
import { limitar, mancha, pintarPedra, suave, tingir, type TomDaPedra } from './pedraDeMuralha'

// ---------- as medidas, em casas ----------

const LARGURA = 6
const ALTURA = 4
/** A base de tijolo: a faixa de cada lado, a tampa e a face da frente. */
const BASE_DO_LADO = 0.27
const TAMPA_DA_BASE = 0.085
const FACE_DA_BASE = 0.235
const FOLGA = 0.03
const FOLGA_DE_TRAS = 0.07
/** Painéis de través no tamanho de partida. As fiadas são quatro, em ângulos iguais. */
const PASSO_DO_PAINEL = 0.9
/** De onde se olha: quanto valem na tela a profundidade, a altura (para cima) e a altura (para a direita). */
const DEITADO = 0.985
const EM_PE = 0.13
const DE_LADO = 0.15
/** O ângulo que isso dá: o ponto da abóbada virado de frente para quem olha. */
const INCLINA = Math.atan2(EM_PE, DEITADO)
/** A luz de cima à esquerda num ponto da abóbada: quanto vem do cosseno e quanto do seno do ângulo dele. */
const LUZ_DO_COS = 0.6
const LUZ_DO_SEN = -0.39
/** As grossuras do ferro (meia largura): o arco, a terça, a cumeeira, o arco da ponta, o fio do meio do painel e o nó. */
const ARCO = 0.034
const TERCA = 0.027
const CUMEEIRA = 0.05
const PONTA = 0.056
const FIO = 0.0095
const NO = 0.066

// ---------- as cores ----------

const VIDRO_ESCURO: Rgb = [0x5e, 0x59, 0x44]
const VIDRO_CLARO: Rgb = [0xa6, 0xa3, 0x6a]
const CEU: Rgb = [0x93, 0xa0, 0xa8]
const CEU_CLARO: Rgb = [0xbe, 0xc6, 0xbc]
const CEU_ESCURO: Rgb = [0x54, 0x5b, 0x69]
const LIMO: Rgb = [0x55, 0x58, 0x43]
/** A luz das lâmpadas, e o que ela faz nas folhas e no ferro em volta. */
const LAMPADA: Rgb = [0xf0, 0xe0, 0xae]
const CLARAO: Rgb = [0xc4, 0x9c, 0x58]
const TIJOLO: TomDaPedra = { meio: [0x5b, 0x47, 0x52], claro: [0x74, 0x5b, 0x62], escuro: [0x4b, 0x3e, 0x4a] }
const MASSA: Rgb = [0x48, 0x42, 0x4d]
const CAPA: TomDaPedra = { meio: [0x76, 0x73, 0x80], claro: [0x95, 0x93, 0x9d], escuro: [0x5a, 0x57, 0x65] }
/** As duas plantas: a de folha roxa, cor de berinjela, e a verde. */
const ROXA: TomDaPedra = { meio: [0x67, 0x4e, 0x66], claro: [0x93, 0x74, 0x8c], escuro: [0x4a, 0x3c, 0x4f] }
const VERDE: TomDaPedra = { meio: [0x58, 0x68, 0x4a], claro: [0x85, 0x93, 0x66], escuro: [0x3e, 0x4b, 0x3c] }
const PLANTAS: readonly TomDaPedra[] = [ROXA, VERDE]
const TERRA: TomDaPedra = { meio: [0x51, 0x49, 0x4d], claro: [0x63, 0x5a, 0x5b], escuro: [0x46, 0x41, 0x48] }
const CORREDOR: TomDaPedra = { meio: [0x68, 0x63, 0x6b], claro: [0x82, 0x7c, 0x82], escuro: [0x50, 0x4c, 0x58] }
const ESCURO: Rgb = [0x3c, 0x3b, 0x45]

// ---------- as folhas ----------

/** Uma folha: de onde sai, para onde aponta, o tamanho (px), a planta e o tom dela (-1 a 1). */
interface Folha {
  readonly x: number
  readonly y: number
  readonly cos: number
  readonly sen: number
  readonly comprida: number
  readonly larga: number
  /** Quanto a ponta cai para um lado, em px. */
  readonly torta: number
  readonly planta: number
  readonly tom: number
}

/** O último ponto achado numa folha: quanto andou do pé à ponta (0 a 1) e de través (-1 a 1). */
const NA_FOLHA = new Float64Array(2)

/** Acha o ponto (x, y) na folha; devolve se ele está nela. */
function acharNaFolha(f: Folha, x: number, y: number): boolean {
  const dx = x - f.x
  const dy = y - f.y
  const t = (dx * f.cos + dy * f.sen) / f.comprida
  if (t <= 0 || t >= 1) return false
  const meia = f.larga * 4 * t * (1 - t) * (1.25 - 0.5 * t)
  const v = (dy * f.cos - dx * f.sen - f.torta * t * t) / meia
  NA_FOLHA[0] = t
  NA_FOLHA[1] = v
  return v > -1 && v < 1
}

/** O tom da folha no ponto achado: uma banda na luz, a outra na sombra, a nervura clara e a ponta gasta. */
function tomNaFolha(f: Folha): number {
  const v = NA_FOLHA[1]
  // A banda que olha para cima à esquerda pega a luz.
  const daLuz = (f.sen * 0.79 - f.cos * 0.61) * (v > 0 ? -1 : 1)
  const nervura = v > -0.13 && v < 0.13 ? 0.5 : 0
  return f.tom + daLuz * 0.42 + nervura - 0.34 * suave(0.7, 1, NA_FOLHA[0]) - 0.3 * suave(0.3, 0, NA_FOLHA[0])
}

function formaDaFolha(f: Folha): Forma {
  const px = f.x + f.cos * f.comprida - f.sen * f.torta
  const py = f.y + f.sen * f.comprida + f.cos * f.torta
  const m = f.larga * 1.1 + Math.abs(f.torta) * 0.4
  return {
    b: [Math.min(f.x, px) - m, Math.min(f.y, py) - m, Math.max(f.x, px) + m, Math.max(f.y, py) + m],
    d: (x, y) => {
      const dx = x - f.x
      const dy = y - f.y
      const t = limitar((dx * f.cos + dy * f.sen) / f.comprida, 0, 1)
      const v = dy * f.cos - dx * f.sen - f.torta * t * t
      return (v < 0 ? -v : v) - f.larga * 4 * t * (1 - t) * (1.25 - 0.5 * t)
    },
  }
}

function novaFolha(x: number, y: number, angulo: number, comprida: number, larga: number, torta: number, planta: number, tom: number): Folha {
  return { x, y, cos: Math.cos(angulo), sen: Math.sin(angulo), comprida, larga, torta, planta, tom }
}

/** Os jeitos de planta: a de folha larga, a palmeira de folhas compridas e (o que sobra) a moita de folha miúda. */
const FOLHA_LARGA = 0
const PALMEIRA = 1

/**
 * Um pé de planta visto de cima, as folhas de baixo antes. Nenhuma roda é certa: os ângulos e os tamanhos são sorteados,
 * porque folha igual em volta de um ponto vira estrela.
 */
function umaPlanta(folhas: Folha[], x: number, y: number, k: number, planta: number, sal: number): void {
  const sorte = (q: number, de: number): number => hash(sal, q, de)
  const jeito = Math.floor(sorte(1, 701) * 3)
  const quantas = jeito === FOLHA_LARGA ? 9 : jeito === PALMEIRA ? 7 : 24
  for (let n = 0; n < quantas; n += 1) {
    const deCima = n / quantas
    const angulo = (n * 2.4 + (sorte(n, 702) - 0.5) * 1.3) % (Math.PI * 2)
    const torta = (sorte(n, 704) - 0.5) * k
    const tom = -0.5 + deCima * 1.1 + (sorte(n, 705) - 0.5) * 0.5
    if (jeito === FOLHA_LARGA) {
      const comprida = (0.46 - 0.2 * deCima) * (0.75 + 0.5 * sorte(n, 703)) * k
      folhas.push(novaFolha(x + Math.cos(angulo) * 0.05 * k, y + Math.sin(angulo) * 0.05 * k, angulo, comprida, comprida * 0.27, torta * 0.12, planta, tom))
    } else if (jeito === PALMEIRA) {
      const comprida = (0.8 - 0.28 * deCima) * (0.7 + 0.5 * sorte(n, 703)) * k
      folhas.push(novaFolha(x, y, angulo, comprida, (0.05 + 0.02 * sorte(n, 706)) * k, torta * 0.5, planta, tom))
    } else {
      const longe = Math.sqrt(sorte(n, 707)) * 0.34 * k
      const comprida = (0.15 + 0.1 * sorte(n, 703)) * k
      const onde = sorte(n, 708) * Math.PI * 2
      folhas.push(novaFolha(x + Math.cos(onde) * longe, y + Math.sin(onde) * longe, onde + (sorte(n, 709) - 0.5) * 1.6, comprida, comprida * 0.25, 0, planta, tom))
    }
  }
}

// ---------- a estufa em números ----------

type Pintar = (x: number, y: number, s: Float32Array, p: Peca) => void

/** Um painel pela coluna e pela fiada (0 = a de trás, 3 = a da frente). */
export type Painel = readonly [number, number]

/** A estufa sendo montada: a régua, a abóbada, o jardim e o ferro. Tudo em px. */
export interface Estufa {
  readonly c: ContextoDoMovel
  readonly cena: Cena
  /** Px por casa nas grossuras. */
  readonly k: number
  /** Onde a abóbada assenta, à esquerda e à direita, as colunas de painéis e a largura de cada uma. */
  readonly x0: number
  readonly x1: number
  readonly colunas: number
  readonly passo: number
  /** O eixo e o raio da abóbada na tela, e as alturas das cinco linhas de ferro, da beira de trás à da frente. */
  readonly eixo: number
  readonly raio: number
  readonly linhas: readonly number[]
  readonly pe: number
  readonly ferro: EscalaDeTons
  readonly folhas: readonly Folha[]
  readonly jardim: Jardim
  readonly lampadas: readonly Ponto[]
  readonly curva: Curva
  /** Quanto a abóbada entorta para a direita na altura `y` da tela: é a altura dela ali, vista um pouco de lado. */
  readonly desvio: (y: number) => number
  readonly por: (forma: Forma, pintar: Pintar, opcoes?: OpcoesDaPeca) => void
}

/** A curva da abóbada, linha por linha da tela: a mesma conta para todos os pontos da linha, feita uma vez só. */
interface Curva {
  /** A altura da tela em que a tabela começa, e o ângulo, o seno e o cosseno de cada linha. */
  readonly topo: number
  readonly a: Float64Array
  readonly cos: Float64Array
  readonly sen: Float64Array
  /** Quanto a linha entorta para a direita, em px. */
  readonly desvio: Float64Array
}

/** Linhas da tabela por px: bem mais finas que o ponto da imagem a 300%. */
const FINURA = 8

function novaCurva(eixo: number, raio: number): Curva {
  const topo = eixo - raio
  const n = Math.ceil(raio * 2.1 * FINURA)
  const curva: Curva = { topo, a: new Float64Array(n), cos: new Float64Array(n), sen: new Float64Array(n), desvio: new Float64Array(n) }
  for (let i = 0; i < n; i += 1) {
    const a = INCLINA + Math.asin(limitar((topo + i / FINURA - eixo) / raio, -1, 1))
    curva.a[i] = a
    curva.cos[i] = Math.cos(a)
    curva.sen[i] = Math.sin(a)
    curva.desvio[i] = DE_LADO * raio * Math.max(0, Math.cos(a))
  }
  return curva
}

/** A linha da tabela em que cai a altura `y` da tela. */
function linhaDaCurva(curva: Curva, y: number): number {
  const i = ((y - curva.topo) * FINURA + 0.5) | 0
  return i < 0 ? 0 : i < curva.a.length ? i : curva.a.length - 1
}

/** O que se pede de uma estufa. */
interface JeitoDaEstufa {
  readonly acesa: boolean
  /** Os painéis erguidos (só na terceira fiada, que tem a dobradiça na cumeeira) e o ângulo de cada um, em graus. */
  readonly erguidos: readonly { readonly coluna: number; readonly graus: number }[]
  /** Os painéis quebrados: o furo, com as lascas que ficaram presas no caixilho. */
  readonly faltam: readonly Painel[]
  /** O painel que perdeu o vidro e foi tapado com chapa rebitada. */
  readonly chapa: Painel
  /** O arco de ferro que se partiu: entre que colunas e em que fiada. */
  readonly partido?: Painel
  /** Quanta ferrugem no caixilho, de 0 a 1. */
  readonly ferrugem: number
}

const TELA: MaterialDaPeca = { classe: 'liso', rgb: ESCURO }

/** Quantas colunas de painéis cabem no tamanho de agora: o painel guarda a proporção. */
export function colunasDaEstufa(c: ContextoDoMovel): number {
  const k = Math.min(c.w / LARGURA, c.h / ALTURA)
  return Math.max(2, Math.round((c.w - 2 * (FOLGA + BASE_DO_LADO) * k) / ((PASSO_DO_PAINEL * c.h) / ALTURA)))
}

function novaEstufa(c: ContextoDoMovel, cena: Cena, jeito: JeitoDaEstufa): Estufa {
  const k = Math.min(c.w / LARGURA, c.h / ALTURA)
  const x0 = -c.hw + (FOLGA + BASE_DO_LADO) * k
  const x1 = c.hw - (FOLGA + BASE_DO_LADO) * k
  const raio = (c.h - (FOLGA_DE_TRAS + TAMPA_DA_BASE + FACE_DA_BASE + FOLGA) * k) / (1 + DEITADO)
  const eixo = -c.hh + FOLGA_DE_TRAS * k + raio
  const colunas = colunasDaEstufa(c)
  const passo = (x1 - x0) / colunas
  const noArco = (a: number): number => eixo + raio * Math.sin(a - INCLINA)
  const linhas = [eixo - raio, noArco(-Math.PI / 4), noArco(0), noArco(Math.PI / 4), noArco(Math.PI / 2)]
  const curva = novaCurva(eixo, raio)
  const desvio = (y: number): number => curva.desvio[linhaDaCurva(curva, y)]
  const folhas = plantar(k, x0, x1, eixo, raio)
  // As lâmpadas ficam no meio de um painel sim, outro não, sobre o corredor.
  const yDaLampada = eixo + 0.16 * k
  const lampadas = jeito.acesa ? Array.from({ length: Math.ceil(colunas / 2) }, (_, i): Ponto => [x0 + passo * (i * 2 + 0.5) + desvio(yDaLampada), yDaLampada]) : []
  const jardim = pintarJardim(k, x0, x1 + desvio(eixo), linhas[0], linhas[4], eixo, folhas, lampadas)
  cena.corDoPiso = ESCURO
  return {
    c, cena, k, x0, x1, colunas, passo, eixo, raio, linhas, folhas, jardim, lampadas, curva, desvio,
    pe: c.hh - FOLGA * k,
    ferro: tonsDe(c.m.caixilho.rgb),
    por(forma, pintar, opcoes = {}) {
      cena.partes.push(c.peca(forma, TELA, { tabua: 0, bisel: 0, contorno: 0.24, semente: 900 + cena.partes.length, ...opcoes, textura: (_u, _v, x, y, p, s) => pintar(x, y, s, p) }))
    },
  }
}

/** Os dois canteiros: um pé de planta a cada palmo e meio, roxo e verde sem ordem certa. */
function plantar(k: number, x0: number, x1: number, eixo: number, raio: number): Folha[] {
  const folhas: Folha[] = []
  const quantas = Math.max(2, Math.round((x1 - x0) / (0.64 * k)))
  for (const [fila, onde] of [-0.62, 0.58].entries()) {
    for (let i = 0; i < quantas; i += 1) {
      const sal = fila * 100 + i
      const x = x0 + 0.1 * k + ((i + 0.5 + (hash(sal, 1, 711) - 0.5) * 0.4) * (x1 - x0)) / quantas
      const y = eixo + raio * onde + (hash(sal, 2, 712) - 0.5) * 0.4 * k
      umaPlanta(folhas, x, y, k * (0.85 + 0.35 * hash(sal, 3, 713)), hash(sal, 4, 714) < 0.5 ? 0 : 1, sal)
    }
  }
  return folhas
}

// ---------- o jardim visto pelo vidro ----------

/** O que há debaixo do vidro, num mapa de 1 px do protótipo: a cor (3), quanto é folha e quanto da lâmpada chega. */
interface Jardim {
  readonly x0: number
  readonly y0: number
  readonly W: number
  readonly H: number
  readonly px: Float32Array
}

const CANAIS = 5
const TINTA = new Float32Array(3)

/** Quanto da luz das lâmpadas chega ao ponto: 1 debaixo de uma delas. */
function luzDasLampadas(lampadas: readonly Ponto[], x: number, y: number, k: number): number {
  let luz = 0
  for (const [lx, ly] of lampadas) {
    const dx = (x - lx) / (0.6 * k)
    const dy = (y - ly) / (0.6 * k)
    luz += 1 / (1 + (dx * dx + dy * dy) * 1.5) ** 1.5
  }
  return luz > 1 ? 1 : luz
}

function pintarJardim(k: number, x0: number, x1: number, y0: number, y1: number, eixo: number, folhas: readonly Folha[], lampadas: readonly Ponto[]): Jardim {
  const W = Math.ceil(x1 - x0) + 2
  const H = Math.ceil(y1 - y0) + 2
  const px = new Float32Array(W * H * CANAIS)
  const meioCorredor = 0.3 * k
  for (let j = 0; j < H; j += 1) {
    const y = y0 + j
    for (let i = 0; i < W; i += 1) {
      const x = x0 + i
      const o = (j * W + i) * CANAIS
      const doCorredor = Math.abs(y - eixo) - meioCorredor
      if (doCorredor < 0) {
        const laje = (x - x0) / (0.42 * k)
        pintarPedra(TINTA, CORREDOR, ruido(x * 0.12, y * 0.12) * 1.4 + (laje - Math.floor(laje) < 0.06 || doCorredor > -0.05 * k ? -0.9 : 0))
      } else pintarPedra(TINTA, TERRA, ruido(x * 0.2, y * 0.2) * 1.4)
      px[o] = TINTA[0]
      px[o + 1] = TINTA[1]
      px[o + 2] = TINTA[2]
      px[o + 4] = lampadas.length === 0 ? 0 : luzDasLampadas(lampadas, x, y, k)
    }
  }
  for (const f of folhas) {
    const b = formaDaFolha(f).b
    for (let j = Math.max(0, Math.floor(b[1] - y0)); j <= Math.min(H - 1, Math.ceil(b[3] - y0)); j += 1) {
      for (let i = Math.max(0, Math.floor(b[0] - x0)); i <= Math.min(W - 1, Math.ceil(b[2] - x0)); i += 1) {
        if (!acharNaFolha(f, x0 + i, y0 + j)) continue
        const o = (j * W + i) * CANAIS
        pintarPedra(TINTA, PLANTAS[f.planta], tomNaFolha(f))
        px[o] = TINTA[0]
        px[o + 1] = TINTA[1]
        px[o + 2] = TINTA[2]
        px[o + 3] = 1
      }
    }
  }
  return { x0, y0, W, H, px: amaciar(px, W) }
}

/** O mapa sem serrilhado: cada ponto com um pouco dos vizinhos, primeiro de través e depois de alto a baixo. */
function amaciar(px: Float32Array, W: number): Float32Array {
  const meio = new Float32Array(px.length)
  const fim = new Float32Array(px.length)
  const total = px.length
  const linha = W * CANAIS
  for (let o = 0; o < total; o += 1) meio[o] = o < CANAIS || o >= total - CANAIS ? px[o] : px[o] * 0.5 + (px[o - CANAIS] + px[o + CANAIS]) * 0.25
  for (let o = 0; o < total; o += 1) fim[o] = o < linha || o >= total - linha ? meio[o] : meio[o] * 0.5 + (meio[o - linha] + meio[o + linha]) * 0.25
  return fim
}

/** O que o mapa tem no último ponto olhado, entre os quatro vizinhos. */
const VISTO = new Float64Array(CANAIS)
function olharOJardim(j: Jardim, x: number, y: number): void {
  const u = limitar(x - j.x0, 0, j.W - 1.01)
  const v = limitar(y - j.y0, 0, j.H - 1.01)
  const i = u | 0
  const l = v | 0
  const fu = u - i
  const fv = v - l
  const a = (l * j.W + i) * CANAIS
  const b = a + j.W * CANAIS
  const p = (1 - fu) * (1 - fv)
  const q = fu * (1 - fv)
  const r = (1 - fu) * fv
  const t = fu * fv
  for (let c = 0; c < CANAIS; c += 1) VISTO[c] = j.px[a + c] * p + j.px[a + CANAIS + c] * q + j.px[b + c] * r + j.px[b + CANAIS + c] * t
}

/** A luz quente da lâmpada no que está debaixo do vidro: clareia e amarela a cor que está em `s`. */
function aquecer(s: Float32Array, luz: number): void {
  const k = 0.86 + 0.6 * luz
  s[0] = s[0] * k + CLARAO[0] * 0.2 * luz
  s[1] = s[1] * k + CLARAO[1] * 0.2 * luz
  s[2] = s[2] * k + CLARAO[2] * 0.16 * luz
}

// ---------- a abóbada ----------

/** A luz de través de uma barra de ferro, do lado da luz ao da sombra. */
const LUZ_DA_BARRA = luzDeTraves([[-1, 0.3], [-0.62, 0.8], [-0.2, 0.56], [0.35, 0.3], [0.8, 0.1], [1, 0.04]])

/** Como está cada painel: com vidro, erguido (só o vão), quebrado (o furo com as lascas) ou tapado com chapa. */
const SO_O_VAO = 1
const SEM_VIDRO = 2
const DE_CHAPA = 3

/** O pedaço da abóbada entre dois arcos e duas alturas da tela: os lados seguem a curva do ferro. */
function retalho(e: Estufa, de: number, alto: number, ate: number, baixo: number): Forma {
  const { desvio } = e
  return {
    b: [de, alto, ate + desvio(e.eixo), baixo],
    d: (x, y) => {
      const noArco = x - desvio(y)
      return Math.max(de - noArco, noArco - ate, alto - y, y - baixo)
    },
  }
}

/** A abóbada numa peça só: o ferro, o vidro e o que se vê por ele. O vão sem vidro fica furado. */
function abobada(e: Estufa, jeito: JeitoDaEstufa): void {
  const { k, x0, x1, colunas, passo, linhas, ferro, jardim, curva } = e
  const { acesa, ferrugem, partido } = jeito
  const estado = new Uint8Array(colunas * 4)
  estado[jeito.chapa[1] * colunas + jeito.chapa[0]] = DE_CHAPA
  for (const { coluna } of jeito.erguidos) estado[2 * colunas + coluna] = SO_O_VAO
  for (const [coluna, fiada] of jeito.faltam) estado[fiada * colunas + coluna] = SEM_VIDRO
  const vidros = Array.from({ length: colunas * 4 }, (_, painel) => novoVidro(painel))
  const furos = vidros.map((_, painel) => (estado[painel] === SEM_VIDRO ? furoDoVidro(painel, passo, linhas[Math.floor(painel / colunas) + 1] - linhas[Math.floor(painel / colunas)]) : undefined))
  const meiaLinha = [ARCO, TERCA, CUMEEIRA, TERCA, PONTA].map((m) => m * k)
  const [arco, ponta, fio, no] = [ARCO * k, PONTA * k, FIO * k, NO * k]
  const sombra = 0.055 * k

  e.por(retalho(e, x0 - ponta, linhas[0], x1 + ponta, linhas[4] + meiaLinha[4] * 0.4), (x, y, s, p) => {
    const naCurva = linhaDaCurva(curva, y)
    const cos = curva.cos[naCurva]
    const sen = curva.sen[naCurva]
    const deFrente = EM_PE * sen + DEITADO * cos
    const luz = LUZ_DO_COS * cos + LUZ_DO_SEN * sen
    const X = x - curva.desvio[naCurva] - x0
    const fiada = y < linhas[1] ? 0 : y < linhas[2] ? 1 : y < linhas[3] ? 2 : 3
    const coluna = limitar(Math.floor(X / passo), 0, colunas - 1)
    const u = X - coluna * passo
    const daDireita = passo - u
    const doAlto = y - linhas[fiada]
    const doPe = linhas[fiada + 1] - y
    const painel = fiada * colunas + coluna

    // ---- o nó de ferro em cada cruzamento, deitado na curva
    const doArco = u < daDireita ? u : -daDireita
    const daTerca = doAlto < doPe ? doAlto : -doPe
    const qual = doAlto < doPe ? fiada : fiada + 1
    const quina = coluna + (u < daDireita ? 0 : 1)
    if (qual > 0 && qual < 4) {
      const r = Math.sqrt(doArco * doArco + (daTerca / deFrente) ** 2) / no
      if (r < 1) {
        tingirFerro(s, ferro, (r < 0.36 ? 0.62 : r > 0.84 ? 0.2 : 0.42) * (0.5 + 0.7 * luz) - ((doArco + daTerca) / no) * 0.16)
        sujar(s, FERRUGEM, (0.16 + 0.5 * ferrugem) * hash(quina, qual, 721))
        return
      }
    }

    // ---- as barras: os arcos por cima das terças
    const meio = quina === 0 || quina === colunas ? ponta : arco
    const caiu = partido !== undefined && quina === partido[0] && fiada === partido[1] && doAlto > 0.24 * k && doPe > 0.17 * k + 0.1 * u
    const noArco = doArco > -meio && doArco < meio && !caiu
    if (noArco || (daTerca > -meiaLinha[qual] && daTerca < meiaLinha[qual])) {
      if (noArco) pintarBarra(s, ferro, doArco / meio, luz, ferrugem, y * 0.7, x, p)
      else pintarBarra(s, ferro, daTerca / meiaLinha[qual], qual === 4 ? 0.5 : luz, ferrugem, x, y, p)
      if (acesa) {
        olharOJardim(jardim, x, y)
        tingir(s, CLARAO, 0.4 * VISTO[4] * VISTO[4])
      }
      return
    }

    const doFuro = estado[painel] === SO_O_VAO ? -1 : (furos[painel]?.d(u, doAlto) ?? 99)
    if (doFuro < 0) {
      s[5] = 0
      return
    }
    if (estado[painel] === DE_CHAPA) {
      pintarRemendo(s, e, u - arco, daDireita - arco, doAlto - meiaLinha[fiada], doPe - meiaLinha[fiada + 1], luz, x, y, p)
      return
    }
    pintarVidro(s, e, acesa, vidros[painel], u / passo, doAlto / (linhas[fiada + 1] - linhas[fiada]), x, y, naCurva, deFrente)
    // O corte do vidro quebrado pega a luz.
    if (doFuro < 0.018 * k) s[3] += 0.34
    // A sombra do ferro no vidro, à direita e embaixo de cada barra, e o fio fino no meio do painel.
    if (u < meio + sombra && u >= meio) s[3] -= 0.2 * (1 - (u - meio) / sombra)
    if (doAlto < meiaLinha[fiada] + sombra) s[3] -= 0.2 * (1 - Math.max(0, doAlto - meiaLinha[fiada]) / sombra)
    const doFio = u - passo / 2
    if (doFio > -fio && doFio < fio) {
      tingirFerro(s, ferro, (doFio < -fio * 0.2 ? 0.5 : 0.16) * (0.5 + 0.7 * luz))
      s[4] *= 0.2
    } else if (doFio >= fio && doFio < fio + 0.02 * k) s[3] -= 0.12
  }, { contorno: 0.34 })
}

/** Uma barra de ferro: `q` de través (-1 no lado da luz, 1 no da sombra), `luz` a do lugar dela na curva. */
function pintarBarra(s: Float32Array, ferro: EscalaDeTons, q: number, luz: number, ferrugem: number, aoLongo: number, deTraves: number, p: Peca): void {
  tingirFerro(s, ferro, LUZ_DA_BARRA(q) * (0.5 + 0.8 * luz) + ruido(aoLongo * 0.06, deTraves * 0.3) * 0.16)
  const mordida = ruido(aoLongo * 0.09 + 3, deTraves * 0.16 + p.su) + ruido(aoLongo * 0.4, deTraves * 0.4) * 0.3
  sujar(s, FERRUGEM, (0.3 + 0.6 * ferrugem) * suave(0.16 - 0.3 * ferrugem, 0.34 - 0.2 * ferrugem, mordida))
}

/** Onde corre o brilho comprido da abóbada, um pouco atrás da cumeeira, em radianos da curva. */
const BRILHO = -0.5

/** O que cada vidro tem de seu. */
interface Vidro {
  readonly sal: number
  /** De que fornada ele é: um mais claro, outro mais verde (-0,5 a 0,5). */
  readonly fornada: number
  /** Quanto assentou torto, em radianos, com o seno e o cosseno: a luz quebra de um vidro para o outro. */
  readonly torto: number
  readonly sen: number
  readonly cos: number
  /** Quanto ele ainda brilha (0,2 a 1): vidro velho embaça. */
  readonly limpo: number
  /** O reflexo atravessado: a inclinação dele (0 = este vidro não tem) e onde começa. */
  readonly atravessado: number
  readonly comeca: number
}

function novoVidro(sal: number): Vidro {
  const torto = (hash(sal, 3, 733) - 0.5) * 0.2
  const jeito = hash(sal, 4, 734)
  return {
    sal, fornada: hash(sal, 1, 731) - 0.5, torto, sen: Math.sin(torto), cos: Math.cos(torto), limpo: 0.2 + 0.8 * hash(sal, 5, 736),
    atravessado: jeito > 0.42 ? jeito : 0, comeca: 0.44 - (hash(sal, 2, 732) - 0.5) * 0.5,
  }
}

/** O vidro de um painel: `u`, `v` = de 0 a 1 no painel, `naCurva` = a linha da tabela da abóbada. */
function pintarVidro(s: Float32Array, e: Estufa, acesa: boolean, vidro: Vidro, u: number, v: number, x: number, y: number, naCurva: number, deFrente: number): void {
  olharOJardim(e.jardim, x, y)
  const daLampada = VISTO[4]
  const folha = VISTO[3]
  const { curva } = e
  const { fornada, torto, limpo, atravessado } = vidro
  const a = curva.a[naCurva]
  const cos = curva.cos[naCurva] * vidro.cos - curva.sen[naCurva] * vidro.sen
  const sen = curva.sen[naCurva] * vidro.cos + curva.cos[naCurva] * vidro.sen
  const luz = LUZ_DO_COS * cos + LUZ_DO_SEN * sen
  const ondula = ruido(x * 0.05 + vidro.sal * 3.1, y * 0.06)
  const claro = limitar((acesa ? 0.14 : -0.04) + 0.5 * luz + 0.5 * daLampada + fornada * 0.22 + ondula * 0.34, 0, 1)
  for (let c = 0; c < 3; c += 1) s[c] = VIDRO_ESCURO[c] + (VIDRO_CLARO[c] - VIDRO_ESCURO[c]) * claro
  s[1] += fornada * 8
  // Sem lâmpada por dentro, o vidro fica da cor do céu fechado.
  if (!acesa) tingir(s, CEU_ESCURO, 0.26)

  // O jardim por trás, mais nítido onde se olha de frente e onde a lâmpada está acesa.
  const vultos = (0.2 + 0.6 * folha) * (0.3 + 0.7 * deFrente) * (acesa ? 1 : 0.86)
  const aquece = 0.8 + 0.6 * daLampada
  for (let c = 0; c < 3; c += 1) s[c] += (VISTO[c] * aquece - s[c]) * vultos

  // De lado, o vidro vira espelho: o céu claro na fiada de trás, o escuro do pátio na da frente.
  const espelha = (1 - deFrente) * (1 - deFrente)
  tingir(s, a < 0 ? CEU : CEU_ESCURO, 0.8 * espelha)
  // O brilho comprido que corre por todos os painéis, atrás da cumeeira: é ele que diz que aquilo é redondo. A beira de
  // cima é seca, a de baixo se desfaz, e um fio de luz corre logo abaixo; no encontro dos vidros ele dá um salto.
  const doBrilho = a + torto * 1.3 + (u - 0.5) * 0.07 - BRILHO
  if (doBrilho > -0.1 && doBrilho < 0.36) {
    const faixa = suave(-0.1, -0.07, doBrilho) * suave(0.2, -0.02, doBrilho) + (doBrilho > 0.25 && doBrilho < 0.29 ? 0.4 : 0)
    tingir(s, CEU_CLARO, 0.56 * limpo * faixa * (0.85 + ondula * 0.8))
  }
  // O reflexo atravessado, só em alguns vidros, cada um com a sua inclinação.
  if (atravessado > 0 && a < 0.8) {
    const faixa = u * (0.5 + 0.5 * atravessado) + v * (0.75 - 0.4 * atravessado) - vidro.comeca
    const larga = 0.34 * atravessado
    if ((faixa > 0 && faixa < larga) || (faixa > larga + 0.08 && faixa < larga + 0.13)) tingir(s, CEU, 0.2)
  }

  // A sujeira desce com a chuva e para na barra de baixo; nos cantos nasce limo.
  const sujo = v + ruido(x * 0.16, y * 0.05 + vidro.sal) * 0.4 + 0.2 * Math.abs(u - 0.5)
  const limpoAte = acesa ? 0.72 : 0.52
  if (sujo > limpoAte) tingir(s, LIMO, 0.6 * suave(limpoAte, 1.1, sujo))
  // A frente da abóbada vira para o chão e escurece.
  s[3] += 0.24 * (luz - 0.5)
  if (daLampada > 0.3) acenderLampada(s, e, x, y, folha, ondula)
  s[4] = acesa ? Math.min(0.9, daLampada * 1.15) : 0
}

/** A lâmpada por trás do vidro sujo: o miolo quase branco que se desfaz num halo, sem contorno nenhum. */
function acenderLampada(s: Float32Array, e: Estufa, x: number, y: number, folha: number, ondula: number): void {
  const { k, lampadas } = e
  for (const [lx, ly] of lampadas) {
    const dx = (x - lx) / k
    const dy = (y - ly) / k
    const longe = Math.sqrt(dx * dx + dy * dy) * (1 + ondula * 0.5)
    if (longe > 0.56) continue
    const halo = 1 - longe / 0.56
    tingir(s, CLARAO, 0.5 * halo * (1 - 0.4 * folha))
    tingir(s, LAMPADA, Math.min(1, 1.5 * halo ** 4.4))
  }
}

/** A chapa rebitada no lugar do vidro; as distâncias são até cada beira do vão. */
function pintarRemendo(s: Float32Array, e: Estufa, esquerda: number, direita: number, alto: number, baixo: number, luz: number, x: number, y: number, p: Peca): void {
  const { k, ferro } = e
  const perto = Math.min(esquerda, direita, alto, baixo)
  let t = 0.2 + 0.3 * luz + batida(x, y, p) * 1.1
  if (perto < 0.03 * k) t += perto === esquerda || perto === alto ? 0.2 : -0.1
  const doRebite = Math.min(aoRebite(esquerda, direita, alto, baixo, k), aoRebite(alto, baixo, esquerda, direita, k))
  if (doRebite < 0.021 * k) t += 0.24
  else if (doRebite < 0.036 * k) t -= 0.1
  tingirFerro(s, ferro, t)
  const molhada = ruido(x * 0.07 + 9, y * 0.03)
  sujar(s, FERRUGEM, 0.6 * escorrido(x * 0.8, y, 0.5 - 0.2 * (alto / (alto + baixo)), p) * suave(-0.3, 0.15, molhada) + 0.34 * suave(0, 0.35, molhada))
  if (alto < 0.05 * k || esquerda < 0.04 * k) s[3] -= 0.14
}

/** A distância ao rebite mais perto nas duas carreiras que correm de `a` a `b`, a um dedo das beiras `c` e `d`. */
function aoRebite(a: number, b: number, c: number, d: number, k: number): number {
  const margem = 0.075 * k
  const comprida = a + b - 2 * margem
  const quantos = Math.max(1, Math.round(comprida / (0.21 * k)))
  const aoLongo = limitar(Math.round(((a - margem) / comprida) * quantos), 0, quantos) * (comprida / quantos) + margem
  const daBeira = (c < d ? c : d) - margem
  return Math.sqrt((a - aoLongo) ** 2 + daBeira * daBeira)
}

/**
 * O furo de um vidro quebrado, no espaço do painel (do canto de cima à esquerda, em px): um polígono torto em volta do
 * meio. Duas ou três quinas dele ficam para dentro, e é ali que sobra uma lasca grande presa no caixilho; as outras
 * passam da beira, e ali não sobrou vidro nenhum. Dente igual atrás de dente vira serra.
 */
function furoDoVidro(painel: number, largo: number, alto: number): Forma {
  const quinas = 9
  const lascas = [Math.floor(hash(painel, 1, 741) * 3), 3 + Math.floor(hash(painel, 2, 741) * 3), 6 + Math.floor(hash(painel, 3, 741) * 3)]
  const semUma = hash(painel, 4, 741) < 0.5 ? 1 : -1
  return poligono(Array.from({ length: quinas }, (_, i): Ponto => {
    const naLasca = lascas.indexOf(i)
    const a = ((i + (hash(painel, i, 742) - 0.5) * 0.6) / quinas) * Math.PI * 2
    const [cos, sen] = [Math.cos(a), Math.sin(a)]
    // Até a beira do painel neste rumo.
    const ateABeira = 1 / Math.max(Math.abs(cos) / (largo / 2), Math.abs(sen) / (alto / 2))
    const longe = naLasca >= 0 && naLasca !== semUma ? 0.42 + 0.3 * hash(painel, i, 743) : 0.94 + 0.3 * hash(painel, i, 744)
    return [largo / 2 + cos * ateABeira * longe, alto / 2 + sen * ateABeira * longe]
  }))
}

// ---------- a ponta da abóbada ----------

/** A porta da estufa, na ponta esquerda: meia largura em casas e a altura, em raios da abóbada. */
const MEIA_PORTA = 0.3
const ALTURA_DA_PORTA = 0.68

/** A parede de vidro que fecha a ponta esquerda, espremida porque quase não se vê: montantes de ferro e a porta no meio. */
function pontaDaAbobada(e: Estufa): void {
  const { k, x0, eixo, raio, linhas, ferro, desvio } = e
  const forma: Forma = {
    b: [x0 - 1, linhas[0], x0 + desvio(eixo), linhas[4]],
    d: (x, y) => Math.max(x0 - 1 - x, x - x0 - desvio(y), linhas[0] - y, y - linhas[4]),
  }
  const alto = DE_LADO * raio
  e.por(forma, (x, y, s, p) => {
    // O ponto na parede: a altura dele (0 a 1) e quanto está para trás ou para a frente do meio, em px.
    const z = (x - x0) / alto
    const doMeio = y - eixo + EM_PE * z * raio
    const daPorta = Math.abs(doMeio) - MEIA_PORTA * k
    const montante = (Math.abs(doMeio) - MEIA_PORTA * k) / (0.36 * k)
    const doMontante = Math.abs(montante - Math.round(montante)) * 0.36 * k
    const daTravessa = Math.abs(z - ALTURA_DA_PORTA) * alto
    if (daPorta < -0.03 * k && z < ALTURA_DA_PORTA - 0.06) {
      // A porta é de chapa, com uma almofada funda de cada lado.
      const fundo = Math.abs(doMeio) > 0.05 * k && daPorta < -0.09 * k && z > 0.12 && z < 0.54
      tingirFerro(s, ferro, (fundo ? 0.1 : 0.26) + batida(x, y, p) * 0.8)
      sujar(s, FERRUGEM, 0.5 * suave(0.3, 0, z) * (0.5 + ruido(x * 0.2, y * 0.1)))
      return
    }
    if (doMontante < 0.022 * k || daTravessa < 0.02 * k) {
      tingirFerro(s, ferro, 0.46 + batida(x, y, p) * 0.5)
      sujar(s, FERRUGEM, 0.3 * ruido(y * 0.1, 7) + 0.1)
      return
    }
    olharOJardim(e.jardim, x0 + 0.1 * k, y)
    const claro = limitar(0.1 + 0.5 * VISTO[4] + ruido(x * 0.2, y * 0.06) * 0.4 + (hash(Math.floor(montante), z > ALTURA_DA_PORTA ? 1 : 0, 735) - 0.5) * 0.4, 0, 1)
    for (let c = 0; c < 3; c += 1) s[c] = VIDRO_ESCURO[c] + (VIDRO_CLARO[c] - VIDRO_ESCURO[c]) * claro
    if (e.lampadas.length === 0) tingir(s, CEU_ESCURO, 0.3)
    s[4] = 0.3 * VISTO[4]
  }, { contorno: 0.2 })
}

/** A soleira da porta: duas pedras gastas que cortam o muro da esquerda. */
function soleira(e: Estufa): void {
  const { c, k, x0, eixo } = e
  const fora = -c.hw + FOLGA * k
  const meia = (MEIA_PORTA + 0.06) * k
  const junta = eixo + 0.07 * k
  e.por(caixa(fora - 0.01 * k, eixo - meia, x0, eixo + meia, 1), (x, y, s) => {
    pintarPedra(s, CAPA, mancha(x, y, 51) * 1.2 - 0.3 + (y > junta ? -0.16 : 0.1))
    const gasto = suave(0.24 * k, 0.05 * k, Math.abs(y - eixo - 0.03 * k))
    s[3] += 0.1 * gasto - (Math.abs(y - junta) < 0.012 * k ? 0.26 : 0) - 0.2 * suave(0.07 * k, 0, x0 - x)
  }, { bisel: 1, contorno: 0.36 })
}

// ---------- os vãos e os painéis erguidos ----------

/** O vão aberto: o chão do jardim e as folhas nítidas que passam por ele, com a sombra da beira. */
function vaoAberto(e: Estufa, onde: Painel, acesa: boolean): void {
  const { k, x0, passo, linhas, jardim, folhas, desvio } = e
  const [coluna, fiada] = onde
  const de = x0 + coluna * passo
  const [alto, baixo] = [linhas[fiada], linhas[fiada + 1]]
  const vao = retalho(e, de, alto, de + passo, baixo)
  e.por(vao, (x, y, s) => {
    olharOJardim(jardim, x, y)
    s[0] = VISTO[0]
    s[1] = VISTO[1]
    s[2] = VISTO[2]
    aquecer(s, VISTO[4])
    s[4] = 0.5 * VISTO[4]
  }, { contorno: 0 })
  for (const f of folhas) {
    const inteira = formaDaFolha(f)
    const b: Forma['b'] = [Math.max(inteira.b[0], vao.b[0]), Math.max(inteira.b[1], alto), Math.min(inteira.b[2], vao.b[2]), Math.min(inteira.b[3], baixo)]
    if (b[0] >= b[2] || b[1] >= b[3]) continue
    porFolha(e, f, { b, d: (x, y) => Math.max(inteira.d(x, y), vao.d(x, y)) }, acesa ? 1 : 0)
  }
  // A beira do vão faz sombra para dentro, em cima e à esquerda.
  const fundo = 0.24 * k
  e.por(vao, (x, y, s) => {
    s[0] = ESCURO[0]
    s[1] = ESCURO[1]
    s[2] = ESCURO[2]
    s[5] *= Math.max(suave(fundo, 0.03 * k, x - de - desvio(y)), suave(fundo, 0.03 * k, y - alto)) * 0.55
  }, { contorno: 0 })
}

/** Uma folha nítida, com a luz da lâmpada que chega nela (`quente`, 0 a 1 = quanto dela vale). */
function porFolha(e: Estufa, f: Folha, forma: Forma, quente: number): void {
  e.por(forma, (x, y, s) => {
    if (!acharNaFolha(f, x, y)) NA_FOLHA[1] = 0.99
    pintarPedra(s, PLANTAS[f.planta], 0.3 + tomNaFolha(f) + ruido(x * 0.3, y * 0.3) * 0.4)
    if (quente > 0) {
      olharOJardim(e.jardim, x, y)
      aquecer(s, VISTO[4] * quente)
    }
  }, { contorno: 0.34, projeta: { dist: 0.05 * e.k, forca: 0.3, suave: 0.03 * e.k } })
}

/** O painel erguido, com a dobradiça na cumeeira: o quadro de ferro, o vidro que espelha o céu e as duas hastes. */
function painelErguido(e: Estufa, coluna: number, graus: number): void {
  const { k, x0, passo, eixo, raio, linhas, ferro, desvio } = e
  const de = x0 + coluna * passo + 0.025 * k
  const largo = passo - 0.05 * k
  // A folha do painel gira em volta da cumeeira: a beira solta sobe, recua na tela e anda para a direita.
  const comprida = 2 * raio * Math.sin(Math.PI / 8)
  const angulo = (graus * Math.PI) / 180 - Math.PI / 8
  const alturaSolta = raio + comprida * Math.sin(angulo)
  const solta = eixo + DEITADO * comprida * Math.cos(angulo) - EM_PE * alturaSolta
  const dobra = linhas[2] + 0.02 * k
  const [naDobra, naSolta] = [DE_LADO * raio, DE_LADO * alturaSolta]
  const ladoEsquerdo = (y: number): number => de + naDobra + ((naSolta - naDobra) * (y - dobra)) / (solta - dobra)
  // A sombra dele no vidro: nada na dobradiça, comprida na beira solta.
  const sobe = Math.max(0, alturaSolta - raio * Math.cos(Math.PI / 4))
  const [sx, sy] = [0.2 * sobe, 0.16 * sobe]
  e.por(poligono([[de + naDobra, dobra], [de + naDobra + largo, dobra], [de + naSolta + largo + sx, solta + sy], [de + naSolta + sx, solta + sy]]), (_x, _y, s) => {
    s[0] = ESCURO[0]
    s[1] = ESCURO[1]
    s[2] = ESCURO[2]
  }, { contorno: 0, alfa: 0.36, suave: 0.09 * k })
  for (const x of [0.12 * k, largo - 0.12 * k]) {
    const [ax, bx] = [de + naSolta + x, de + desvio(linhas[3]) + x]
    e.por(barra(ax, solta - 0.04 * k, bx, linhas[3] - 0.01 * k, 0.036 * k), (px, py, s, p) => {
      const noEixo = ax + ((bx - ax) * (py - solta)) / (linhas[3] - solta)
      tingirFerro(s, ferro, 0.56 - ((px - noEixo) / (0.018 * k)) * 0.24 + batida(px, py, p) * 0.5)
      sujar(s, FERRUGEM, 0.2)
    }, { contorno: 0.36 })
  }
  const quadro = 0.04 * k
  e.por(poligono([[de + naDobra, dobra], [de + naDobra + largo, dobra], [de + naSolta + largo, solta], [de + naSolta, solta]]), (x, y, s, p) => {
    const u = (x - ladoEsquerdo(y)) / largo
    const v = (y - dobra) / (solta - dobra)
    const daBeira = Math.min(u * largo, (1 - u) * largo, y - dobra, solta - y)
    if (daBeira < quadro || Math.abs(u - 0.5) * largo < FIO * k) {
      const naLuz = y - dobra < quadro || u * largo < quadro
      tingirFerro(s, ferro, (daBeira > quadro * 0.7 ? 0.2 : naLuz ? 0.74 : 0.46) + batida(x, y, p) * 0.6)
      sujar(s, FERRUGEM, 0.5 * escorrido(x, y, 0.34, p))
      return
    }
    const faixa = u * 0.8 + v * 0.4
    for (let c = 0; c < 3; c += 1) s[c] = VIDRO_CLARO[c] * 0.84 + (CEU[c] - VIDRO_CLARO[c] * 0.84) * (0.52 + ruido(x * 0.05, y * 0.07) * 0.5)
    if (e.lampadas.length === 0) tingir(s, CEU_ESCURO, 0.3)
    s[3] += faixa > 0.4 && faixa < 0.66 ? 0.1 : faixa > 0.74 && faixa < 0.8 ? 0.07 : -0.06
    if (v > 0.8) tingir(s, LIMO, 0.5 * suave(0.8, 1.05, v + ruido(x * 0.2, 3) * 0.2))
  }, { contorno: 0.36, bisel: 0.5 })
}

// ---------- a base de tijolo ----------

/** Um tijolo de cada vez: a cor dele pela casa na parede, e a luz da quina e da massa em volta. */
function tijolo(s: Float32Array, coluna: number, fiada: number, u: number, v: number, mu: number, mv: number, x: number, y: number): void {
  if (u < mu || v < mv) {
    s[0] = MASSA[0]
    s[1] = MASSA[1]
    s[2] = MASSA[2]
    s[3] -= 0.05
    return
  }
  pintarPedra(s, TIJOLO, (hash(coluna, fiada, 751) - 0.5) * 1.4 + mancha(x, y, 31) * 0.5)
  s[3] += v < mv * 2.4 ? 0.1 : v > 0.9 ? -0.09 : 0
}

/** Quanto a sombra anda na tela por px de altura: o rumo das sombras do motor, mais curta. */
const CAI_PARA_O_LADO = 0.2
const CAI_PARA_BAIXO = 0.16

/** Quanto a sombra da ponta da abóbada alcança para a direita na altura `y`: é redonda, porque ela é redonda. */
function alcanceDaSombra(e: Estufa, y: number): number {
  let cos = 1
  for (let i = 0; i < 3; i += 1) {
    const sen = limitar((y - e.eixo - CAI_PARA_BAIXO * e.raio * cos) / (DEITADO * e.raio), -1, 1)
    cos = Math.sqrt(1 - sen * sen)
  }
  return CAI_PARA_O_LADO * e.raio * cos
}

/** A base: as duas faixas dos lados, a frente com a tampa de tijolo em pé e os pilaretes de trás. */
function base(e: Estufa): void {
  const { c, k, x0, x1, linhas, pe, eixo, raio } = e
  const fora = c.hw - FOLGA * k
  const atras = eixo - raio * DEITADO
  const frente = linhas[4]
  for (const lado of [-1, 1]) {
    const [a, b] = lado < 0 ? [-fora, x0] : [x1, fora]
    // O tijolo do alto do muro vai atravessado, um do lado do outro.
    e.por(caixa(a, atras, b, frente + 0.02 * k, 0.8), (x, y, s) => {
      const f = y / (0.105 * k)
      const fiada = Math.floor(f)
      tijolo(s, lado * 7, fiada, 1, f - fiada, 0, 0.14, x, y)
      s[3] += 0.1
      if (Math.min(x - a, b - x) < 0.035 * k) s[3] += x < (a + b) / 2 ? 0.08 : -0.1
      // A abóbada faz na faixa da direita uma sombra redonda, como ela; na da esquerda a chuva juntou limo no pé do vidro.
      if (lado > 0) s[3] -= 0.3 * suave(0.02 * k, -0.05 * k, x - x1 - alcanceDaSombra(e, y))
      else if (x0 - x < 0.14 * k) tingir(s, LIMO, 0.4 * suave(0.14 * k, 0.05 * k, x0 - x + ruido(x * 0.1, y * 0.1) * 0.1 * k))
    }, { bisel: 0.8, contorno: 0.34 })
  }
  const tampa = frente + TAMPA_DA_BASE * k
  e.por(caixa(-fora, frente - 0.02 * k, fora, pe, 0.8), (x, y, s) => {
    if (y < tampa) {
      const t = x / (0.1 * k)
      const coluna = Math.floor(t)
      tijolo(s, coluna, 40, t - coluna, (y - frente + 0.02 * k) / (tampa - frente + 0.02 * k), 0.13, 0.04, x, y)
      s[3] += 0.12 - (y < frente + 0.035 * k ? 0.2 : 0)
      return
    }
    const f = (y - tampa) / (0.0785 * k)
    const fiada = Math.floor(f)
    const t = x / (0.2 * k) + (fiada & 1) * 0.5
    const coluna = Math.floor(t)
    tijolo(s, coluna, fiada, t - coluna, f - fiada, 0.07, 0.18, x, y)
    s[3] -= 0.06 + (f < 0.34 ? 0.16 : 0) + 0.1 * suave(1.6, 3, f)
    const limo = ruido(x * 0.05 + 4, y * 0.08) + (f - 1.6) * 0.16
    if (limo > 0.1) tingir(s, LIMO, 0.5 * suave(0.1, 0.34, limo))
  }, { bisel: 0.8, contorno: 0.36 })
  soleira(e)
  for (const lado of [-1, 1]) pilarete(e, lado * (fora - 0.17 * k), atras + 0.12 * k, 0)
}

/** O pilarete da quina: a capa de pedra clara em quatro águas, e a face de tijolo quando ela aparece. */
function pilarete(e: Estufa, x: number, y: number, face: number): void {
  const { k } = e
  const m = 0.185 * k
  if (face > 0) {
    e.por(caixa(x - m * 0.9, y + m * 0.6, x + m * 0.9, e.pe + 0.012 * k, 0.6), (px, py, s) => {
      const f = (py - y) / (0.0785 * k)
      const fiada = Math.floor(f)
      const t = (px - x) / (0.2 * k) + (fiada & 1) * 0.5
      const coluna = Math.floor(t)
      tijolo(s, coluna + 60, fiada, t - coluna, f - fiada, 0.07, 0.18, px, py)
      s[3] += 0.02 - ((px - x) / m) * 0.08 - (py < y + m + 0.05 * k ? 0.16 : 0)
    }, { bisel: 0.8, contorno: 0.36 })
  }
  e.por(caixa(x - m, y - m, x + m, y + m, 1), (px, py, s) => {
    const dx = (px - x) / m
    const dy = (py - y) / m
    pintarPedra(s, CAPA, mancha(px, py, 41) * 1.1 - 0.2)
    const [ax, ay] = [Math.abs(dx), Math.abs(dy)]
    const doMeio = Math.max(ax, ay)
    if (doMeio > 0.8) return
    // Quatro águas: a de trás e a da esquerda na luz, a da direita e a da frente na sombra. O bico está gasto.
    s[3] += doMeio < 0.1 ? 0.16 : ay > ax ? (dy < 0 ? 0.16 : -0.2) : dx < 0 ? 0.24 : -0.12
    if (doMeio > 0.74) s[3] -= 0.16
    else if (Math.abs(ax - ay) < 0.05) s[3] += 0.06
  }, { bisel: 1, contorno: 0.34, projeta: { dist: 0.05 * k, forca: 0.34, suave: 0.03 * k } })
}

// ---------- a estufa inteira ----------

/** Um ramo que saiu pelo vão: a haste pelos `pontos` e as folhas que alternam de lado. */
export function ramo(e: Estufa, pontos: readonly Ponto[], planta: number, sal: number): void {
  const { k } = e
  const haste = PLANTAS[planta]
  for (let i = 1; i < pontos.length; i += 1) {
    const [a, b] = [pontos[i - 1], pontos[i]]
    const rumo = Math.atan2(b[1] - a[1], b[0] - a[0])
    e.por(barra(a[0], a[1], b[0], b[1], 0.024 * k), (x, y, s) => pintarPedra(s, haste, -0.2 + ruido(x * 0.2, y * 0.2)), { contorno: 0.3, projeta: { dist: 0.04 * k, forca: 0.3, suave: 0.03 * k } })
    for (const lado of [-1, 1]) {
      const q = i * 2 + (lado > 0 ? 1 : 0)
      const atras = lado > 0 ? 0.4 : 0
      const comprida = (0.17 + 0.12 * hash(sal, q, 761)) * k
      const f = novaFolha(
        b[0] - (b[0] - a[0]) * atras, b[1] - (b[1] - a[1]) * atras, rumo + lado * (0.7 + 0.5 * hash(sal, q, 762)),
        comprida, comprida * 0.24, (hash(sal, q, 763) - 0.5) * 0.06 * k, planta, hash(sal, q, 764) * 0.5,
      )
      porFolha(e, f, formaDaFolha(f), 0.4)
    }
  }
}

/** A estufa na cena: a sombra, a base, o que se vê pelos vãos, a abóbada e os painéis erguidos. */
export function erguerEstufa(c: ContextoDoMovel, cena: Cena, jeito: JeitoDaEstufa): Estufa {
  const e = novaEstufa(c, cena, jeito)
  const { k, linhas, pe, eixo, raio, x1 } = e
  const fora = c.hw - FOLGA * k
  const muro = caixa(-fora, eixo - raio * DEITADO, fora, pe, 2)
  // A sombra da abóbada no chão sai da ponta direita, redonda; a do muro é curta, em volta.
  const arco = Array.from({ length: 13 }, (_, i): Ponto => {
    const a = (i / 12 - 0.5) * Math.PI
    return [x1 + 0.1 * k + CAI_PARA_O_LADO * 1.5 * raio * Math.cos(a), eixo + raio * (DEITADO * Math.sin(a) + CAI_PARA_BAIXO * Math.cos(a))]
  })
  cena.sombras.push(
    { forma: poligono([...arco, [0, linhas[4]], [0, linhas[0]]]), z: 0.1 * k, forca: 0.22, suave: 0.08 * k },
    { forma: muro, z: 0.36 * k, forca: 0.17, suave: 0.07 * k },
    // O contato é fraco de propósito: a sombra firme do pé é a que a 3/4 em pé acrescenta.
    contato(muro, 0.1),
  )
  base(e)
  pontaDaAbobada(e)
  for (const { coluna } of jeito.erguidos) vaoAberto(e, [coluna, 2], jeito.acesa)
  for (const painel of jeito.faltam) vaoAberto(e, painel, jeito.acesa)
  abobada(e, jeito)
  for (const { coluna, graus } of jeito.erguidos) painelErguido(e, coluna, graus)
  for (const lado of [-1, 1]) pilarete(e, lado * (fora - 0.17 * k), linhas[4] - 0.02 * k, 1)
  return e
}

/** A estufa acesa, a versão de sempre. */
export const montarEstufaDeVidro: MontarMovel = (c, cena) => {
  const colunas = colunasDaEstufa(c)
  const erguidos = [{ coluna: 1, graus: 74 }, { coluna: 3, graus: 50 }].filter(({ coluna }) => coluna < colunas)
  const e = erguerEstufa(c, cena, { acesa: true, erguidos, faltam: [], chapa: [colunas - 1, 3], ferrugem: 0.2 })
  // Um ramo achou a saída pelo painel erguido e cai por cima da terça.
  const { k, x0, passo, linhas, desvio } = e
  const [x, y] = [x0 + passo * 1.36 + desvio(linhas[3]), linhas[3]]
  ramo(e, [[x, y - 0.3 * k], [x + 0.05 * k, y - 0.05 * k], [x - 0.02 * k, y + 0.2 * k], [x + 0.06 * k, y + 0.42 * k]], 0, 1)
}
